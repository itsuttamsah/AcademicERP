import React, { useState, useEffect } from 'react';
import { Printer, Download, X } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import API_URL from '@/config/api';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { billTemplates } from '@/Templates/Bill';
import Button from '@/components/ui/Button';
import apiClient from '@/utils/apiClient';

const MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
  'Bhadra', 'Ashwin', 'Kartik', 'Mangsir',
  'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const CLASS_ORDER = [
  'Play Group', 'PG', 'Nursery', 'N.K.G', 'NKG', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'
];

const getClassIndex = (name) => {
  if (!name) return 99;
  const cleanName = String(name).trim();
  const idx = CLASS_ORDER.findIndex(o => o.toLowerCase() === cleanName.toLowerCase());
  if (idx !== -1) return idx;
  const num = parseInt(cleanName.replace(/\D/g, ''), 10);
  return isNaN(num) ? 99 : 50 + num;
};

const BillPrintPage = () => {
  const { schoolInfo, activeYear } = useSchedule();

  const [classSections, setClassSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('4in1');
  const [groupWisePrintEnabled, setGroupWisePrintEnabled] = useState(false);
  const [billConfig, setBillConfig] = useState(null);
  const showGroupWisePrintToggle = billConfig?.enable_group_bill_generation === true;

  const [bills, setBills] = useState([]);
  const [selectedBillIds, setSelectedBillIds] = useState([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [alertModal, setAlertModal] = useState({ show: false, title: '', message: '', type: 'danger' });

  // Load Bill Config from backend API
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const data = await apiClient.get('/api/bill-setup-config');
        if (data) {
          setBillConfig(data);
          setGroupWisePrintEnabled(data?.group_wise_bill_print === true);
          
          // Map backend config 'print_template' to frontend template id
          if (data?.print_template === 'Compact') setSelectedTemplateId('4in1');
          else if (data?.print_template === 'Standard') setSelectedTemplateId('normal');
        } else {
          console.warn('Bill config not found, using defaults');
        }
      } catch (e) {
        console.error('Failed to load bill config', e);
      }
    };
    fetchConfig();
  }, []);

  // Load combined Class-Section options (matching Bill Generate)
  useEffect(() => {
    const loadClasses = async () => {
      try {
        const [classesArr, sectionsArr] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => [])
        ]);

        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          return getClassIndex(a.name) - getClassIndex(b.name);
        });
        const combined = [];
        sorted.forEach(c => {
          const secs = (Array.isArray(sectionsArr) ? sectionsArr : []).filter(sa => sa.class_id === c.id);
          if (secs.length > 0) {
            secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }));
          } else {
            combined.push({ value: `${c.id}_`, label: c.name });
          }
        });
        setClassSections(combined);
      } catch (err) {
        console.error('Failed to load class sections', err);
      }
    };
    loadClasses();
  }, []);

  const toggleBill = (billId) => {
    setSelectedBillIds(prev => prev.includes(billId) ? prev.filter(id => id !== billId) : [...prev, billId]);
  };
  const toggleAll = () => {
    setSelectedBillIds(prev => prev.length === bills.length ? [] : bills.map(b => b.bill_id));
  };

  const handleGenerate = async () => {
    if (!selectedClassId) {
      setAlertModal({
        show: true,
        title: 'Selection Required',
        message: 'Please select Class-Section before generating bills.',
        type: 'warning'
      });
      return;
    }
    if (!selectedMonth) {
      setAlertModal({
        show: true,
        title: 'Selection Required',
        message: 'Please select Month before generating bills.',
        type: 'warning'
      });
      return;
    }

    setGenerating(true);
    try {
      const [cId, sId] = selectedClassId.split('_');
      const params = new URLSearchParams();
      if (activeYear) params.append('academic_year', activeYear);
      if (cId) params.append('class_id', cId);
      if (sId && sId !== 'null' && sId !== '') params.append('section_id', sId);
      if (selectedMonth) {
        params.append('from_month', selectedMonth);
        params.append('to_month', selectedMonth);
      }
      if (groupWisePrintEnabled) {
        params.append('groupwise', '1');
      }

      const data = await apiClient.get(`/api/billing/search?${params.toString()}`);
      if (!Array.isArray(data)) throw new Error('Failed to fetch bills');
      
      setBills(data);
      setHasSearched(true);
      setSelectedBillIds(data.map(b => b.bill_id));

      if (data.length === 0) {
        setAlertModal({
          show: true,
          title: 'Bills Not Generated',
          message: 'Bills for the selected month/filters have not been generated yet. Please generate bills first in the "Bill Generate" menu.',
          type: 'warning'
        });
        setGenerating(false);
        return;
      }

      const template = billTemplates.find(t => t.templateMeta.id === selectedTemplateId) || billTemplates[0];

      const formattedSchoolInfo = {
        name: schoolInfo?.name || schoolInfo?.school_name || schoolInfo?.displayName || '',
        address: schoolInfo?.address || '',
        phone: schoolInfo?.phone || schoolInfo?.contact || '',
        logo: schoolInfo?.document_logo || schoolInfo?.logo || '',
        baseUrl: API_URL
      };
      const htmlContent = template.buildHTML({ bills: data, schoolInfo: formattedSchoolInfo, config: billConfig || {} });

      const worker = html2pdf().from(htmlContent).set({
        margin: 0,
        filename: `Bills_${new Date().getTime()}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css'] }
      });

      const pdfBlob = await worker.output('blob');
      setPdfUrl(URL.createObjectURL(pdfBlob));
      setShowPreview(true);
    } catch (err) {
      console.error('PDF generation error:', err);
      setAlertModal({ show: true, title: 'Generation Error', message: err.message || 'Failed to generate PDF.', type: 'danger' });
    } finally {
      setGenerating(false);
    }
  };

  const closePdf = () => {
    setShowPreview(false);
    if (pdfUrl && pdfUrl.startsWith('blob:')) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
  };

  const previewBtnStyle = {
    display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 14px',
    borderRadius: '4px', border: 'none', color: '#fff', fontSize: '12.5px',
    fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s'
  };

  return (
    <div className="module-container">
      <AlertModal
        show={alertModal.show} title={alertModal.title} message={alertModal.message} type={alertModal.type}
        onClose={() => setAlertModal({ ...alertModal, show: false })}
      />

      {/* Filters Area — 2 Rows layout */}
      <div style={{ position: 'sticky', top: 'var(--header-total)', zIndex: 10, background: 'var(--white)', borderBottom: '1px solid #e2e8f0', padding: '16px 20px' }}>

        {/* Row 1: Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 250px 250px', gap: '20px', marginBottom: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-dark)' }}>Class-Section</label>
          <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-dark)' }}>Month</label>
          <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-dark)' }}>Select Report</label>
          <div></div>
        </div>

        {/* Row 2: Fields & Action Button */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 250px 250px', gap: '20px', alignItems: 'center' }}>
          <div>
            <SearchableSelect
              options={classSections}
              value={selectedClassId}
              onChange={setSelectedClassId}
              placeholder="Select Class - Section"
              menuPortalTarget={document.body}
            />
          </div>
          <div>
            <SearchableSelect
              options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
              value={selectedMonth}
              onChange={setSelectedMonth}
              placeholder="Select Month"
              menuPortalTarget={document.body}
            />
          </div>
          <div style={{ width: '250px' }}>
            <SearchableSelect
              options={billTemplates.map(t => ({ value: t.templateMeta.id, label: t.templateMeta.label }))}
              value={selectedTemplateId}
              onChange={setSelectedTemplateId}
              placeholder="Select Template"
              menuPortalTarget={document.body}
              hideSearch={true}
            />
          </div>
          <div style={{ width: '250px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '600', color: showGroupWisePrintToggle ? '#334155' : '#94a3b8', cursor: showGroupWisePrintToggle ? 'pointer' : 'not-allowed' }}>
              <input
                type="checkbox"
                checked={groupWisePrintEnabled}
                disabled={!showGroupWisePrintToggle}
                onChange={(e) => setGroupWisePrintEnabled(e.target.checked)}
                style={{ accentColor: '#0583ad' }}
              />
              Print Bill GroupWise
            </label>
            <Button
              variant="primary"
              onClick={handleGenerate}
              disabled={generating}
              style={{ width: '250px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: '#0583ad', border: 'none', borderRadius: '4px', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              <Printer size={14} />
              {generating ? 'Generating...' : 'Generate Bill'}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content Area: Inline PDF Preview or Table Result */}
      <div style={{ padding: '20px' }}>
        {showPreview && pdfUrl && (
          <div style={{ background: '#1e293b', borderRadius: '8px', overflow: 'hidden', display: 'flex', flexDirection: 'column', marginBottom: '20px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' }}>
            <div style={{ background: '#0f172a', color: '#fff', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div onClick={closePdf} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }}>
                  <X size={16} />
                </div>
                <span style={{ fontWeight: '600', fontSize: '15px' }}>Bill PDF Preview</span>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => { const a = document.createElement('a'); a.href = pdfUrl; a.download = `Bills_${Date.now()}.pdf`; a.click(); }}
                  style={{ ...previewBtnStyle, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  <Download size={14} /> Download PDF
                </button>
                <button onClick={() => window.open(pdfUrl, '_blank')} style={{ ...previewBtnStyle, background: '#0ea5e9' }}>
                  <Printer size={14} /> Print Now
                </button>
              </div>
            </div>
            <div style={{ height: '75vh', background: '#334155' }}>
              <iframe src={pdfUrl} style={{ width: '100%', height: '100%', border: 'none' }} title="Bill PDF View" />
            </div>
          </div>
        )}

        {hasSearched && !searching && bills.length > 0 && !showPreview && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', color: '#334155' }}>
                {bills.length} bill(s) found {selectedBillIds.length > 0 ? `— ${selectedBillIds.length} selected` : ''}
              </h4>
              <span style={{ fontSize: '12px', color: '#64748b' }}>Select students below to print specific bills</span>
            </div>

            <div className="data-table-wrap" style={{ padding: 0, maxHeight: '400px', overflowY: 'auto' }}>
              <table className="data-table">
                <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                  <tr>
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <input type="checkbox" checked={selectedBillIds.length === bills.length && bills.length > 0} onChange={toggleAll} style={{ accentColor: '#0583ad' }} />
                    </th>
                    <th style={{ width: '60px', textAlign: 'center' }}>S.NO.</th>
                    <th>STUDENT NAME</th>
                    <th>ROLL NO.</th>
                    <th>CLASS/SEC.</th>
                    <th>BILL NO.</th>
                    <th>MONTH</th>
                    <th style={{ textAlign: 'right' }}>NET PAYABLE</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b, idx) => (
                    <tr key={b.bill_id} style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                      <td style={{ textAlign: 'center' }}>
                        <input type="checkbox" checked={selectedBillIds.includes(b.bill_id)} onChange={() => toggleBill(b.bill_id)} style={{ accentColor: '#0583ad' }} />
                      </td>
                      <td style={{ textAlign: 'center' }}>{b.bill_sequence_no ?? idx + 1}</td>
                      <td>{b.student?.name}</td>
                      <td>{b.student?.roll_no || '—'}</td>
                      <td>{b.student?.class_name || ''}{b.student?.section_name ? ` - ${b.student?.section_name}` : ''}</td>
                      <td style={{ fontSize: '12px', color: '#64748b' }}>{b.bill_no}</td>
                      <td>{MONTHS[b.billing_month - 1] || b.billing_month}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{b.net_payable.toLocaleString()}</td>
                      <td style={{ textTransform: 'capitalize' }}>{b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {hasSearched && !searching && bills.length === 0 && !showPreview && (
          <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8' }}>No bills found matching those filters.</div>
        )}

        {searching && (
          <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>Searching database...</div>
        )}

        {!hasSearched && !showPreview && (
          <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8' }}>Use the filters above and click Generate.</div>
        )}
      </div>
    </div>
  );
};

export default BillPrintPage;