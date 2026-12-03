import React, { useState, useMemo } from 'react';
import { RefreshCw, Download, Printer } from 'lucide-react';
import { exportToExcel } from '@/utils/exportUtils';
import { printData } from '@/utils/printUtils';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import './ManualBilling.css';

const COLUMNS = [
  { key: 'billing_type', label: 'Bill Type', width: 120 },
  { key: 'bill_no', label: 'Bill No.', width: 100 },
  { key: 'bill_date', label: 'Date', width: 100 },
  { key: 'registration_no', label: 'Reg.No.', width: 90 },
  { key: 'roll_no', label: 'Roll No.', width: 85 },
  { key: 'name', label: 'Name', width: 180 },
  { key: 'class_name', label: 'Class', width: 100 },
  { key: 'section_name', label: 'Section', width: 90 },
  { key: 'fee_name', label: 'FeeItem', width: 130 },
  { key: 'qty', label: 'Qty', width: 70, numeric: true },
  { key: 'rate', label: 'Rate', width: 100, numeric: true },
  { key: 'dis_amt', label: 'DiscountAmt', width: 120, numeric: true },
  { key: 'receivable', label: 'ReceivableAmt', width: 110, numeric: true },
  { key: 'for_month', label: 'ForMonth', width: 110 },
  { key: 'remarks', label: 'Remarks', width: 160 },
  { key: 'ref_no', label: 'RefNo', width: 110 },
  { key: 'academic_year', label: 'AcademicYear', width: 110 },
  { key: 'created_by_name', label: 'UserName', width: 120 },
  { key: 'created_at', label: 'LogDateTime', width: 160 },
  { key: 'is_cancelled', label: 'Is Cancel', width: 90 }
];

const fmt = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ReportTab = () => {
  const { activeYear: scheduleYear, selectedYearObj } = useSchedule();
  const activeYear = scheduleYear || selectedYearObj?.year_name || localStorage.getItem('academic_year') || '2083';
  const [dateFrom, setDateFrom] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [dateTo, setDateTo] = useState(new NepaliDate().format('YYYY-MM-DD'));
  const [search, setSearch] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);

  const handleLoad = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.append('academic_year', activeYear);
      if (dateFrom) qs.append('date_from', dateFrom);
      if (dateTo) qs.append('date_to', dateTo);
      if (search) qs.append('search', search);

      const data = await apiClient.get(`/api/manual-billing?${qs.toString()}`);
      
      const flatRows = [];
      for (const bill of (Array.isArray(data) ? data : [])) {
        for (const item of (bill.items || [])) {
          flatRows.push({
            ...bill,
            fee_name: item.fee_name,
            qty: item.qty,
            rate: item.rate,
            dis_amt: item.dis_amt,
            receivable: item.receivable,
            registration_no: bill.is_other ? '' : bill.registration_no,
            roll_no: bill.is_other ? '' : bill.roll_no,
            class_name: bill.is_other ? bill.other_class_sec : bill.class_name,
            section_name: bill.is_other ? '' : bill.section_name,
            created_at: new Date(bill.created_at).toLocaleString(),
            is_cancelled: bill.is_cancelled ? 'Yes' : 'No'
          });
        }
      }
      setRows(flatRows);
      setLoaded(true);
    } catch (err) {
      console.error('[ManualBilling] Report fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const totals = useMemo(() => ({
    qty: rows.reduce((s, r) => s + Number(r.qty || 0), 0),
    rate: rows.reduce((s, r) => s + Number(r.rate || 0), 0),
    dis_amt: rows.reduce((s, r) => s + Number(r.dis_amt || 0), 0),
    receivable: rows.reduce((s, r) => s + Number(r.receivable || 0), 0)
  }), [rows]);

  return (
    <div className="mb-tab mb-report-tab">
      <div className="mb-report-toprow">
        <div className="mb-field-group">
          <label>Date From</label>
          <NepaliDatePicker value={dateFrom} onChange={setDateFrom} />
        </div>
        <div className="mb-field-group">
          <label>Date To</label>
          <NepaliDatePicker value={dateTo} onChange={setDateTo} />
        </div>
        <div className="mb-field-group mb-report-search-group">
          <label>Search</label>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." />
        </div>
        <button className="btn btn-success mb-load-btn" onClick={handleLoad} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spinning' : ''} /> {loading ? 'Loading...' : 'Load'}
        </button>

        <div className="mb-report-icon-actions">
          <button className="mb-icon-btn" title="Export" onClick={() => exportToExcel(rows, COLUMNS, 'Manual_Billing_Report')}>
            <Download size={16} />
          </button>
          <button className="mb-icon-btn" title="Print" onClick={() => printData(rows, COLUMNS, 'Manual Billing Report')}>
            <Printer size={16} />
          </button>
        </div>
      </div>

      <div className="mb-report-grid-wrapper">
        <table className="mb-report-grid">
          <thead>
            <tr>
              {COLUMNS.map(col => (
                <th key={col.key} style={{ minWidth: col.width }}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!loaded || rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="mb-report-no-rows">
                  {!loaded ? 'Click Load to view report' : 'No records match the current filters.'}
                </td>
              </tr>
            ) : rows.map((row, idx) => (
              <tr key={idx}>
                {COLUMNS.map(col => (
                  <td key={col.key} className={col.numeric ? 'mb-td-right' : ''}>
                    {col.numeric ? fmt(row[col.key]) : (row[col.key] || '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {loaded && rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={9} className="mb-report-total-label">Total {'=>'}</td>
                <td className="mb-td-right mb-total-val">{fmt(totals.qty)}</td>
                <td className="mb-td-right mb-total-val">{fmt(totals.rate)}</td>
                <td className="mb-td-right mb-total-val">{fmt(totals.dis_amt)}</td>
                <td className="mb-td-right mb-total-val">{fmt(totals.receivable)}</td>
                <td colSpan={7}></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default ReportTab;
