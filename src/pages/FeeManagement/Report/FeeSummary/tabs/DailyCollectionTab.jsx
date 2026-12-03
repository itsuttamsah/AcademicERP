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

const DailyCollectionTab = () => {
  const [dateFrom, setDateFrom] = useState(todayBS());
  const [dateTo, setDateTo] = useState(todayBS());
  const [accountant, setAccountant] = useState('');
  const [accountantOptions, setAccountantOptions] = useState([{ value: '', label: 'All Accountants' }]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'warning', title: '', message: '' });

  // fee_ledger_credits.created_by stores a plain display name, not an
  // employee id — so (like the Ledger page's own Collection Report tab)
  // the filter list is derived from active teachers' names, not their ids.
  useEffect(() => {
    const fetchAccountants = async () => {
      try {
        const list = await apiClient.get('/api/teachers?status=active');
        const names = Array.from(new Set(
          (list || []).map(e => `${e.first_name || ''} ${e.last_name || ''}`.trim()).filter(Boolean)
        ));
        setAccountantOptions([{ value: '', label: 'All Accountants' }, ...names.map(n => ({ value: n, label: n }))]);
      } catch (err) {
        console.error('Failed to fetch accountants:', err);
      }
    };
    fetchAccountants();
  }, []);

  const fetchCollection = async () => {
    if (!dateFrom || !dateTo) {
      setAlertModal({ show: true, type: 'warning', title: 'Selection Required', message: 'Please select Date From and Date To.' });
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.append('date_from', dateFrom);
      qs.append('date_to', dateTo);
      if (accountant) qs.append('created_by', accountant);

      const result = await apiClient.get(`/api/fee-ledger/reports/collection-summary?${qs.toString()}`);
      setData((Array.isArray(result) ? result : []).map(r => ({
        ...r,
        cash_total: Number(r.cash_total || 0),
        bank_total: Number(r.bank_total || 0),
        discount_total: Number(r.discount_total || 0),
        receipt_count: Number(r.receipt_count || 0),
        total_collected: Number(r.cash_total || 0) + Number(r.bank_total || 0),
      })));
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  };

  const totals = useMemo(() => data.reduce((acc, r) => {
    acc.cash += r.cash_total;
    acc.bank += r.bank_total;
    acc.discount += r.discount_total;
    acc.receipts += r.receipt_count;
    acc.collected += r.total_collected;
    return acc;
  }, { cash: 0, bank: 0, discount: 0, receipts: 0, collected: 0 }), [data]);

  const formatCurrency = (val) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleExport = () => {
    if (data.length === 0) return;
    const wsData = [
      ['Date', 'Accountant', 'Cash', 'Bank', 'Discount', 'Receipts', 'Total Collected'],
      ...data.map(r => [r.date, r.created_by || '', r.cash_total, r.bank_total, r.discount_total, r.receipt_count, r.total_collected]),
      ['TOTAL', '', totals.cash, totals.bank, totals.discount, totals.receipts, totals.collected],
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DailyCollection');
    XLSX.writeFile(wb, 'Daily_Collection_Summary.xlsx');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <AlertModal {...alertModal} onClose={() => setAlertModal(prev => ({ ...prev, show: false }))} />

      {/* ── Filter Bar ───────────────────────────────────────────── */}
      <div style={{ marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '12px 16px' }}>
        {/* Row 1 — Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: '180px 180px 220px', gap: '16px', marginBottom: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Date From <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Date To <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
            Accountant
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

            <div style={{ width: 220 }}>
              <SearchableSelect options={accountantOptions} value={accountant} onChange={setAccountant} placeholder="All Accountants" />
            </div>

            <button
              type="button"
              onClick={fetchCollection}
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
          Loading daily collection...
        </div>
      ) : (
        <div className="data-table-wrap" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="data-table-container" style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', overscrollBehavior: 'contain', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '2px' }}>
            <table className="exact-ledger-table data-table" style={{ width: '100%', minWidth: '850px', borderCollapse: 'collapse', fontSize: '13px', background: '#fff' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                <tr style={{ background: '#e2e8f0', height: '40px' }}>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '60px' }}>S.No</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left', width: '130px' }}>Date</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>Accountant</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Cash</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Bank</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Discount</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', textAlign: 'center', width: '100px' }}>Receipts</th>
                  <th style={{ background: '#e2e8f0', color: '#475569', fontWeight: 700, fontSize: '12px', padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', textAlign: 'right' }}>Total Collected</th>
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
                      No collections found in this range.
                    </td>
                  </tr>
                ) : (
                  data.map((row, index) => (
                    <tr key={`${row.date}-${row.created_by}-${index}`} style={{ height: '42px' }}>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{index + 1}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.date}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', fontWeight: 600 }}>{row.created_by || '—'}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.cash_total)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.bank_total)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.discount_total)}</td>
                      <td style={{ padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'center', fontWeight: 600 }}>{row.receipt_count}</td>
                      <td style={{ padding: '10px 16px', borderRight: 'none', borderBottom: '1px solid #cbd5e1', color: '#1e293b', fontSize: '13px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(row.total_collected)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {data.length > 0 && (
                <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                  <tr style={{ background: '#e2e8f0', height: '40px' }}>
                    <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'left' }}>TOTAL</td>
                    <td style={{ background: '#e2e8f0', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1' }}></td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.cash)}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.bank)}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.discount)}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: '1px solid #cbd5e1', borderTop: '1px solid #cbd5e1', textAlign: 'center' }}>{totals.receipts}</td>
                    <td style={{ background: '#e2e8f0', color: '#0583ad', fontWeight: 700, fontSize: '13px', padding: '10px 16px', borderRight: 'none', borderTop: '1px solid #cbd5e1', textAlign: 'right' }}>{formatCurrency(totals.collected)}</td>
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

export default DailyCollectionTab;
