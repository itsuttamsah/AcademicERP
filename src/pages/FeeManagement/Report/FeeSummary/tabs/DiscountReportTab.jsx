import React, { useState, useEffect, useMemo } from 'react';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { Download, Printer } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import AlertModal from '@/components/AlertModal';

const todayBS = () => {
  try { return new NepaliDate().format('YYYY-MM-DD'); } catch { return '2083-01-01'; }
};

const CLASS_ORDER = [
  'Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'
];

const DiscountReportTab = () => {
  const [dateFrom, setDateFrom] = useState(todayBS());
  const [dateTo, setDateTo] = useState(todayBS());
  const [classId, setClassId] = useState('');
  const [classOptions, setClassOptions] = useState([{ value: '', label: 'All Classes' }]);
  const [studentStatus, setStudentStatus] = useState('active');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'warning', title: '', message: '' });

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const classesArr = await apiClient.get('/api/classes');
        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          const ai = CLASS_ORDER.indexOf(a.name);
          const bi = CLASS_ORDER.indexOf(b.name);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
        setClassOptions([{ value: '', label: 'All Classes' }, ...sorted.map(c => ({ value: String(c.id), label: c.name }))]);
      } catch (err) {
        console.error('Failed to fetch classes:', err);
      }
    };
    fetchClasses();
  }, []);

  const fetchDiscounts = async () => {
    if (!dateFrom || !dateTo) {
      setAlertModal({ show: true, type: 'warning', title: 'Selection Required', message: 'Please select Date From and Date To.' });
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.append('dateFrom', dateFrom);
      qs.append('dateTo', dateTo);
      qs.append('studentStatus', studentStatus);
      if (classId) qs.append('classId', classId);

      const result = await apiClient.get(`/api/fee-summary/discounts?${qs.toString()}`);
      setData(result || []);
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  };

  const totals = useMemo(() => data.reduce((acc, r) => acc + (Number(r.amount) || 0), 0), [data]);
  const uniqueStudents = useMemo(() => new Set(data.map(r => r.student_id)).size, [data]);

  const formatCurrency = (val) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleExport = () => {
    if (data.length === 0) return;
    const wsData = [
      ['Date', 'Receipt No.', 'Student', 'Class-Section', 'Fee Item', 'Discount Amount', 'Remarks'],
      ...data.map(r => [r.date, r.receipt_no, r.student_name, `${r.class_name || ''}-${r.section_name || ''}`, r.item_name, r.amount, r.remarks || '']),
      ['', '', '', '', '', totals, ''],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Concessions');
    XLSX.writeFile(wb, 'Concessions_Discount_Report.xlsx');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <AlertModal {...alertModal} onClose={() => setAlertModal(prev => ({ ...prev, show: false }))} />

      {/* ── Filter Bar ───────────────────────────────────────────── */}
      <div style={{ marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px' }}>
        {/* Row 1 — Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '180px 180px 190px 150px', gap: '16px', marginBottom: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Date From <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Date To <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Class
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Student Status
          </label>
        </div>

        {/* Row 2 — Fields + Load Button + Icons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 180 }}>
              <NepaliDatePicker value={dateFrom} onChange={setDateFrom} />
            </div>

            <div style={{ width: 180 }}>
              <NepaliDatePicker value={dateTo} onChange={setDateTo} />
            </div>

            <div style={{ width: 190 }}>
              <SearchableSelect options={classOptions} value={classId} onChange={setClassId} placeholder="All Classes" />
            </div>

            <div style={{ width: 150 }}>
              <SearchableSelect
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'left', label: 'Left' },
                  { value: 'all', label: 'All' },
                ]}
                value={studentStatus}
                onChange={setStudentStatus}
                placeholder="Select Status"
              />
            </div>

            <button
              type="button"
              onClick={fetchDiscounts}
              style={{
                padding: '0 22px', backgroundColor: '#0096ab', color: '#fff', border: 'none',
                borderRadius: '4px', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
                height: '36px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              Load
            </button>
          </div>

          {/* Action icons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              title="Download Excel"
              onClick={handleExport}
              style={{
                width: '36px', height: '36px', background: '#fff', border: '1px solid #cbd5e1',
                borderRadius: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                color: '#475569', cursor: 'pointer',
              }}
            >
              <Download size={16} />
            </button>

            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              style={{
                width: '36px', height: '36px', background: '#fff', border: '1px solid #cbd5e1',
                borderRadius: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                color: '#475569', cursor: 'pointer',
              }}
            >
              <Printer size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Table */}
      {loading ? (
        <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          Loading concessions...
        </div>
      ) : (
        <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', overscrollBehavior: 'contain', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '2px' }}>
            <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '950px', borderCollapse: 'collapse', fontSize: '13px', background: '#fff' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                <tr style={{ background: '#e2e8f0', height: '40px' }}>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '60px' }}>S.No</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left', width: '110px' }}>Date</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left', width: '120px' }}>Receipt No.</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Student</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '110px' }}>Class-Sec</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Fee Item</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right', width: '140px' }}>Discount Amount</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {!loaded ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      Choose a date range and click Load.
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      No concessions or discounts found in this range.
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => (
                    <tr key={`${row.credit_id}-${row.item_name}-${index}`} style={{ height: '42px' }}>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{index + 1}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{String(row.date).slice(0, 10)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.receipt_no || '—'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>
                        {row.student_name}
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 400 }}>{row.registration_no}</div>
                      </td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{row.class_name || '—'}-{row.section_name || '—'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.item_name}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#0096ab', fontSize: '13px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(row.amount)}</td>
                      <td style={{ padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', color: '#64748b', fontSize: '12.5px' }}>{row.remarks || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.length > 0 && (
                <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                  <tr style={{ background: '#e2e8f0', height: '40px' }}>
                    <td colSpan="6" style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'left' }}>
                      TOTAL — {data.length} entries across {uniqueStudents} student{uniqueStudents === 1 ? '' : 's'}
                    </td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals)}</td>
                    <td style={{ background: '#e2e8f0', borderRight: 'none', borderTop: '1px solid #cbd5e1' }}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiscountReportTab;
