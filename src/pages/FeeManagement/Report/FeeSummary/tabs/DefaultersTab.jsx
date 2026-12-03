import React, { useState, useEffect, useMemo } from 'react';
import NepaliDate from 'nepali-date-converter';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { Download, Printer, Phone } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import AlertModal from '@/components/AlertModal';

const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
  'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
  'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const CLASS_ORDER = [
  'Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'
];

const DefaultersTab = () => {
  const [fromMonth, setFromMonth] = useState('Baishakh');
  const [toMonth, setToMonth] = useState('');
  const [classSectionOptions, setClassSectionOptions] = useState([{ value: '', label: 'All Classes' }]);
  const [classSection, setClassSection] = useState('');
  const [minAmount, setMinAmount] = useState('1');
  const [studentStatus, setStudentStatus] = useState('active');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'warning', title: '', message: '' });

  useEffect(() => {
    // Default "To Month" to the current Nepali month so a first-time load
    // shows something sensible without requiring the user to pick twice.
    try {
      const nowMonth = new NepaliDate().getMonth(); // 0-indexed
      setToMonth(NEPALI_MONTHS[nowMonth]);
    } catch {
      setToMonth('Chaitra');
    }
  }, []);

  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [classesArr, sectionAssigns] = await Promise.all([
          apiClient.get('/api/classes').catch(() => null),
          apiClient.get('/api/sections/assignments').catch(() => null),
        ]);
        if (classesArr && sectionAssigns) {
          const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
            const ai = CLASS_ORDER.indexOf(a.name);
            const bi = CLASS_ORDER.indexOf(b.name);
            return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
          });
          const combined = [{ value: '', label: 'All Classes' }];
          sorted.forEach(c => {
            const secs = (Array.isArray(sectionAssigns) ? sectionAssigns : []).filter(sa => sa.class_id === c.id);
            if (secs.length > 0) {
              secs.forEach(sa => combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name}-${sa.section_name}` }));
            } else {
              combined.push({ value: `${c.id}_`, label: c.name });
            }
          });
          setClassSectionOptions(combined);
        }
      } catch (err) {
        console.error('Failed to fetch class/section list:', err);
      }
    };
    fetchDropdowns();
  }, []);

  const fetchDefaulters = async () => {
    if (!fromMonth || !toMonth) {
      setAlertModal({ show: true, type: 'warning', title: 'Selection Required', message: 'Please select From Month and To Month.' });
      return;
    }
    setLoading(true);
    try {
      const fromIdx = NEPALI_MONTHS.indexOf(fromMonth) + 1;
      const toIdx = NEPALI_MONTHS.indexOf(toMonth) + 1;
      const qs = new URLSearchParams();
      qs.append('fromMonth', fromIdx);
      qs.append('toMonth', toIdx);
      qs.append('studentStatus', studentStatus);
      qs.append('minAmount', minAmount || '1');
      if (classSection) {
        const [cId, sId] = classSection.split('_');
        if (cId) qs.append('classId', cId);
        if (sId) qs.append('sectionId', sId);
      }

      const result = await apiClient.get(`/api/fee-summary/defaulters?${qs.toString()}`);
      setData(result || []);
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  };

  const monthOptions = NEPALI_MONTHS.map(m => ({ value: m, label: m }));

  const totals = useMemo(() => data.reduce((acc, r) => {
    acc.expected += Number(r.expected_fees) || 0;
    acc.discount += Number(r.discount_given) || 0;
    acc.collected += Number(r.total_collected) || 0;
    acc.outstanding += Number(r.outstanding) || 0;
    return acc;
  }, { expected: 0, discount: 0, collected: 0, outstanding: 0 }), [data]);

  const formatCurrency = (val) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatDate = (val) => val ? String(val).slice(0, 10) : 'Never Paid';

  const handleExport = () => {
    if (data.length === 0) return;
    const wsData = [
      ['S.No', 'Student', 'Class-Section', 'Father Name', 'Contact', 'Expected Fees', 'Discount', 'Collected', 'Outstanding', 'Last Payment'],
      ...data.map((r, i) => [
        i + 1, r.student_name, `${r.class_name || ''}-${r.section_name || ''}`, r.father_name || '', r.contact_no || '',
        r.expected_fees, r.discount_given, r.total_collected, r.outstanding, formatDate(r.last_payment_date),
      ]),
      ['', '', '', '', 'TOTAL', totals.expected, totals.discount, totals.collected, totals.outstanding, ''],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Defaulters');
    XLSX.writeFile(wb, 'Fee_Defaulters_List.xlsx');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <AlertModal {...alertModal} onClose={() => setAlertModal(prev => ({ ...prev, show: false }))} />

      {/* ── Filter Bar ───────────────────────────────────────────── */}
      <div style={{ marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px' }}>
        {/* Row 1 — Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '150px 150px 190px 150px 150px', gap: '16px', marginBottom: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            From Month <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            To Month <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Class
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Student Status
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Min. Outstanding
          </label>
        </div>

        {/* Row 2 — Fields + Load Button + Icons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 150 }}>
              <SearchableSelect options={monthOptions} value={fromMonth} onChange={setFromMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 150 }}>
              <SearchableSelect options={monthOptions} value={toMonth} onChange={setToMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 190 }}>
              <SearchableSelect options={classSectionOptions} value={classSection} onChange={setClassSection} placeholder="All Classes" />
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

            <input
              type="number"
              value={minAmount}
              onChange={e => setMinAmount(e.target.value)}
              placeholder="1"
              style={{
                width: 150, height: '36px', padding: '0 12px', border: '1px solid #cbd5e1',
                borderRadius: '4px', fontSize: '13px', boxSizing: 'border-box',
              }}
            />

            <button
              type="button"
              onClick={fetchDefaulters}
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
          Loading defaulters list...
        </div>
      ) : (
        <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', overscrollBehavior: 'contain', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '2px' }}>
            <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '1100px', borderCollapse: 'collapse', fontSize: '13px', background: '#fff' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                <tr style={{ background: '#e2e8f0', height: '40px' }}>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '60px' }}>S.No</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Student</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '110px' }}>Class-Sec</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Father Name</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '130px' }}>Contact</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Expected</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Discount</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Collected</th>
                  <th style={{ background: '#e2e8f0', color: '#dc2626', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Outstanding</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '120px' }}>Last Payment</th>
                </tr>
              </thead>
              <tbody>
                {!loaded ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      Choose a month range and click Load.
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      No defaulters found for the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => (
                    <tr key={row.student_id} style={{ height: '42px' }}>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{index + 1}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>
                        {row.student_name}
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 400 }}>{row.registration_no}</div>
                      </td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{row.class_name || '—'}-{row.section_name || '—'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.father_name || '—'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>
                        {row.contact_no ? (
                          <a href={`tel:${row.contact_no}`} style={{ color: '#0096ab', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Phone size={12} />{row.contact_no}
                          </a>
                        ) : '—'}
                      </td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.expected_fees)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.discount_given)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.total_collected)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#dc2626', fontSize: '13px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(row.outstanding)}</td>
                      <td style={{ padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', color: row.last_payment_date ? '#1e293b' : '#94a3b8', fontSize: '12.5px', textAlign: 'center', fontWeight: 600 }}>{formatDate(row.last_payment_date)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.length > 0 && (
                <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                  <tr style={{ background: '#e2e8f0', height: '40px' }}>
                    <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                    <td colSpan="4" style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'left' }}>TOTAL — {data.length} Defaulter{data.length === 1 ? '' : 's'}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.expected)}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.discount)}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.collected)}</td>
                    <td style={{ background: '#e2e8f0', color: '#dc2626', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.outstanding)}</td>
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

export default DefaultersTab;
