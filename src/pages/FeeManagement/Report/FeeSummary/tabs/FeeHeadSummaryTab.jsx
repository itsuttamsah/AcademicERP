import React, { useState, useEffect, useMemo } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { Download, Printer } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import AlertModal from '@/components/AlertModal';

const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
  'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
  'Poush', 'Magh', 'Falgun', 'Chaitra'
];

const FeeHeadSummaryTab = () => {
  const [fromMonth, setFromMonth] = useState('');
  const [toMonth, setToMonth] = useState('');
  const [studentStatus, setStudentStatus] = useState('active');
  const [selectedFeeItem, setSelectedFeeItem] = useState('');
  const [feeItemOptions, setFeeItemOptions] = useState([]);
  const [data, setData] = useState([]);
  const [reportType, setReportType] = useState('class-breakdown');
  const [loading, setLoading] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'warning', title: '', message: '' });

  // Fetch list of fee items for dropdown
  useEffect(() => {
    const fetchFeeItems = async () => {
      try {
        const items = await apiClient.get('/api/fee-items');
        const options = (items || []).map(item => ({
          value: String(item.id),
          label: item.fee_head_name
        }));
        setFeeItemOptions(options);
        if (options.length > 0) setSelectedFeeItem(options[0].value);
      } catch (err) {
        console.error('Failed to fetch fee items:', err);
      }
    };
    fetchFeeItems();
  }, []);

  const fetchFeeHeadSummary = async () => {
    if (!fromMonth || !toMonth) {
      setAlertModal({ show: true, type: 'warning', title: 'Selection Required', message: 'Please select From Month and To Month.' });
      return;
    }
    setLoading(true);
    try {
      const fromIdx = NEPALI_MONTHS.indexOf(fromMonth) + 1;
      const toIdx = NEPALI_MONTHS.indexOf(toMonth) + 1;

      const result = await apiClient.get(
        `/api/fee-summary/fee-head?fromMonth=${fromIdx}&toMonth=${toIdx}&feeItemId=${selectedFeeItem || 'all'}&studentStatus=${studentStatus}`
      );
      setReportType(result.type || 'class-breakdown');
      setData(result.data || []);
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const monthOptions = NEPALI_MONTHS.map(m => ({ value: m, label: m }));

  const totals = useMemo(() => {
    return data.reduce((acc, curr) => {
      acc.totalStudent += Number(curr.total_student) || 0;
      acc.expectedAmount += Number(curr.expected_amount) || 0;
      acc.totalDiscount += Number(curr.total_discount) || 0;
      acc.netAmount += Number(curr.net_amount) || 0;
      acc.totalCollected += Number(curr.total_collected) || 0;
      acc.remBalance += Number(curr.rem_balance ?? (curr.expected_amount - curr.total_discount - curr.total_collected)) || 0;
      return acc;
    }, { totalStudent: 0, expectedAmount: 0, totalDiscount: 0, netAmount: 0, totalCollected: 0, remBalance: 0 });
  }, [data]);

  const formatCurrency = (val) => Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <AlertModal {...alertModal} onClose={() => setAlertModal(prev => ({ ...prev, show: false }))} />
      
      {/* ── Filter Bar (2 Rows) ─────────────────────────────────── */}
      <div style={{ marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px' }}>
        
        {/* Row 1 — Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '170px 170px 170px 200px', gap: '16px', marginBottom: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            From Month<span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            To Month<span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Student Status<span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Fee Item<span style={{ color: '#dc2626' }}>*</span>
          </label>
        </div>

        {/* Row 2 — Fields + Load Button + Icons */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 170 }}>
              <SearchableSelect options={monthOptions} value={fromMonth} onChange={setFromMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 170 }}>
              <SearchableSelect options={monthOptions} value={toMonth} onChange={setToMonth} placeholder="Select Month" />
            </div>

            <div style={{ width: 170 }}>
              <SearchableSelect 
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'active', label: 'Active' },
                  { value: 'left', label: 'Left' }
                ]} 
                value={studentStatus} 
                onChange={setStudentStatus} 
                placeholder="Select Status" 
              />
            </div>

            <div style={{ width: 200 }}>
              <SearchableSelect options={feeItemOptions} value={selectedFeeItem} onChange={setSelectedFeeItem} placeholder="Select Fee Item" />
            </div>

            <button 
              type="button"
              onClick={fetchFeeHeadSummary}
              style={{
                padding: '0 24px',
                backgroundColor: '#0096ab',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                height: '36px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              Load
            </button>
          </div>

          {/* Action Icons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              title="Download Excel"
              onClick={() => {
                if (data.length === 0) return;
                const wsData = [
                  ['S.No', 'Classes', 'Section', 'Total Student', 'Total Amount (Dr.)', 'Dis. Amount', 'Credit (Paid)', 'Rem. Balance', 'Upto Month'],
                  ...data.map((r, i) => [
                    i + 1,
                    r.class_name,
                    r.section_name,
                    r.total_student,
                    r.expected_amount,
                    r.total_discount,
                    r.total_collected,
                    r.rem_balance,
                    r.upto_month || toMonth
                  ]),
                  ['TOTAL', '', '', totals.totalStudent, totals.expectedAmount, totals.totalDiscount, totals.totalCollected, totals.remBalance, toMonth]
                ];
                const ws = XLSX.utils.aoa_to_sheet(wsData);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'FeeHeadSummary');
                XLSX.writeFile(wb, 'Fee_Head_Summary.xlsx');
              }}
              style={{
                width: '36px',
                height: '36px',
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <Download size={16} />
            </button>

            <button
              type="button"
              title="Print"
              onClick={() => window.print()}
              style={{
                width: '36px',
                height: '36px',
                background: '#fff',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <Printer size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Table View ────────────────────────────────────────── */}
      {loading ? (
        <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          Loading fee head summary...
        </div>
      ) : (
        <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', background: '#fff', border: '1.5px solid #b0bec5', borderRadius: '4px' }}>
            <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '950px', borderCollapse: 'collapse', fontSize: '12.5px', background: '#fff' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                <tr style={{ background: '#eaeff2', color: '#334155' }}>
                  <th style={{ padding: '10px 8px', border: '1px solid #b0bec5', textAlign: 'center', width: '50px', fontWeight: 700 }}>S.No</th>
                  <th style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'left', fontWeight: 700 }}>Classes</th>
                  <th style={{ padding: '10px 10px', border: '1px solid #b0bec5', textAlign: 'center', width: '90px', fontWeight: 700 }}>Section</th>
                  <th style={{ padding: '10px 12px', border: '1px solid #b0bec5', textAlign: 'center', width: '110px', fontWeight: 700 }}>Total Student</th>
                  <th style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: 700 }}>Total Amount (Dr.)</th>
                  <th style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: 700 }}>Dis. Amount</th>
                  <th style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: 700 }}>Credit (Paid)</th>
                  <th style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: 700 }}>Rem. Balance</th>
                  <th style={{ padding: '10px 12px', border: '1px solid #b0bec5', textAlign: 'center', width: '110px', fontWeight: 700 }}>Upto Month</th>
                </tr>
              </thead>
              <tbody>
                {data.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8', fontSize: '13px' }}>
                      No data found for the selected fee item and month range.
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => (
                    <tr key={row.class_id || index} style={{ borderBottom: '1px solid #cfd8dc' }}>
                      <td style={{ padding: '9px 8px', border: '1px solid #cfd8dc', textAlign: 'center', fontWeight: '700', color: '#0f172a' }}>
                        {index + 1}
                      </td>
                      <td style={{ padding: '9px 14px', border: '1px solid #cfd8dc', fontWeight: '700', color: '#0f172a' }}>
                        {row.class_name}
                      </td>
                      <td style={{ padding: '9px 10px', border: '1px solid #cfd8dc', textAlign: 'center', fontWeight: '700', color: '#0f172a' }}>
                        {row.section_name}
                      </td>
                      <td style={{ padding: '9px 12px', border: '1px solid #cfd8dc', textAlign: 'center', fontWeight: '700', color: '#0f172a' }}>
                        {row.total_student}
                      </td>
                      <td style={{ padding: '9px 14px', border: '1px solid #cfd8dc', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                        {formatCurrency(row.expected_amount)}
                      </td>
                      <td style={{ padding: '9px 14px', border: '1px solid #cfd8dc', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                        {formatCurrency(row.total_discount)}
                      </td>
                      <td style={{ padding: '9px 14px', border: '1px solid #cfd8dc', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                        {formatCurrency(row.total_collected)}
                      </td>
                      <td style={{ padding: '9px 14px', border: '1px solid #cfd8dc', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                        {formatCurrency(row.rem_balance)}
                      </td>
                      <td style={{ padding: '9px 12px', border: '1px solid #cfd8dc', textAlign: 'center', fontWeight: '700', color: '#0f172a' }}>
                        {row.upto_month || toMonth}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.length > 0 && (
                <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                  <tr style={{ background: '#eaeff2', borderTop: '2px solid #b0bec5' }}>
                    <td style={{ padding: '10px 8px', border: '1px solid #b0bec5' }}></td>
                    <td colSpan="2" style={{ padding: '10px 14px', border: '1px solid #b0bec5', fontWeight: '800', color: '#0088cc', fontSize: '13px', textAlign: 'center' }}>
                      TOTAL
                    </td>
                    <td style={{ padding: '10px 12px', border: '1px solid #b0bec5', textAlign: 'center', fontWeight: '700', color: '#0088cc' }}>
                      {totals.totalStudent}
                    </td>
                    <td style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: '700', color: '#0088cc' }}>
                      {formatCurrency(totals.expectedAmount)}
                    </td>
                    <td style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: '700', color: '#0088cc' }}>
                      {formatCurrency(totals.totalDiscount)}
                    </td>
                    <td style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: '700', color: '#0088cc' }}>
                      {formatCurrency(totals.totalCollected)}
                    </td>
                    <td style={{ padding: '10px 14px', border: '1px solid #b0bec5', textAlign: 'right', fontWeight: '700', color: '#0088cc' }}>
                      {formatCurrency(totals.remBalance)}
                    </td>
                    <td style={{ padding: '10px 12px', border: '1px solid #b0bec5', textAlign: 'center', fontWeight: '700', color: '#0088cc' }}>
                      {toMonth || 'Baishakh'}
                    </td>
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

export default FeeHeadSummaryTab;
