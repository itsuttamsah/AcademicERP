import React, { useEffect, useMemo, useState } from 'react';
import NepaliDate from 'nepali-date-converter';
import { Download, Printer, RefreshCw } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

const todayBS = () => {
  try { return new NepaliDate().format('YYYY-MM-DD'); } catch { return '2083-01-01'; }
};

const formatCurrency = (value) => Number(value || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatDate = (value) => value ? String(value).slice(0, 10) : '';

const IncomeRegisterPage = () => {
  const [dateFrom, setDateFrom] = useState(todayBS());
  const [dateTo, setDateTo] = useState(todayBS());
  const [academicYear, setAcademicYear] = useState('');
  const [ledgerId, setLedgerId] = useState('');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [refType, setRefType] = useState('');
  const [academicYears, setAcademicYears] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [years, list, cls, secs] = await Promise.all([
          apiClient.get('/api/academic-years'),
          apiClient.get('/api/ledgers'),
          apiClient.get('/api/classes'),
          apiClient.get('/api/sections'),
        ]);
        const yList = Array.isArray(years) ? years : [];
        setAcademicYears(yList);
        const active = yList.find((year) => Number(year.is_active) === 1);
        if (active) setAcademicYear(String(active.year_name));

        setLedgers((Array.isArray(list) ? list : []).filter((ledger) => ledger.group_type === 'Income'));
        setClasses(cls || []);
        setSections(secs || []);
      } catch (error) {
        console.error('[IncomeRegister] option load error:', error);
      }
    };
    loadOptions();
  }, []);

  const loadReport = async () => {
    if (!dateFrom || !dateTo) return;
    setLoading(true);
    try {
      const query = new URLSearchParams({ from_date: dateFrom, to_date: dateTo });
      if (academicYear) query.set('academic_year', academicYear);
      if (ledgerId) query.set('ledger_id', ledgerId);
      if (classId) query.set('class_id', classId);
      if (sectionId) query.set('section_id', sectionId);
      if (refType) query.set('ref_type', refType);
      const result = await apiClient.get(`/api/income-register?${query}`);
      setRows(Array.isArray(result.rows) ? result.rows : []);
      setSummary(result.summary || null);
    } catch (error) {
      console.error('[IncomeRegister] report load error:', error);
      setRows([]);
      setSummary(null);
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  };

  const sectionOptions = useMemo(() => {
    const filtered = classId ? sections.filter((section) => String(section.class_id) === String(classId)) : sections;
    return [{ value: '', label: 'All Sections' }, ...filtered.map((section) => ({ value: String(section.id), label: section.name }))];
  }, [classId, sections]);

  const exportReport = () => {
    if (!rows.length) return;
    const data = [
      ['Date', 'Voucher No.', 'Source', 'Student', 'Class-Section', 'Income Ledger', 'Gross Amount', 'Return', 'Net Amount', 'Created By'],
      ...rows.map((row) => [
        formatDate(row.date), row.voucher_no || '', row.ref_type, row.student_name || '',
        `${row.class_name || ''}${row.section_name ? `-${row.section_name}` : ''}`,
        row.ledger_name, row.gross_amount, row.return_amount, row.net_amount, row.created_by || '',
      ]),
      ['TOTAL', '', '', '', '', '', summary?.gross_income || 0, summary?.returns || 0, summary?.net_income || 0, ''],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(data);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Income Register');
    XLSX.writeFile(book, 'Income_Register.xlsx');
  };

  return (
    <div className="module-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: 'var(--page-padding)' }}>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap', padding: '12px 16px', marginBottom: '14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
        <div style={{ width: 165 }}><label className="report-filter-label">Date From</label><NepaliDatePicker value={dateFrom} onChange={setDateFrom} /></div>
        <div style={{ width: 165 }}><label className="report-filter-label">Date To</label><NepaliDatePicker value={dateTo} onChange={setDateTo} /></div>
        <div style={{ width: 145 }}><label className="report-filter-label">Academic Year</label><SearchableSelect options={[{ value: '', label: 'All Years' }, ...academicYears.map((year) => ({ value: String(year.year_name), label: year.year_name }))]} value={academicYear} onChange={setAcademicYear} placeholder="All Years" /></div>
        <div style={{ width: 190 }}><label className="report-filter-label">Income Ledger</label><SearchableSelect options={[{ value: '', label: 'All Income Ledgers' }, ...ledgers.map((ledger) => ({ value: String(ledger.id), label: ledger.name }))]} value={ledgerId} onChange={setLedgerId} placeholder="All Income Ledgers" /></div>
        <div style={{ width: 150 }}><label className="report-filter-label">Class</label><SearchableSelect options={[{ value: '', label: 'All Classes' }, ...classes.map((item) => ({ value: String(item.id), label: item.name }))]} value={classId} onChange={(value) => { setClassId(value); setSectionId(''); }} placeholder="All Classes" /></div>
        <div style={{ width: 145 }}><label className="report-filter-label">Section</label><SearchableSelect options={sectionOptions} value={sectionId} onChange={setSectionId} placeholder="All Sections" /></div>
        <div style={{ width: 125 }}><label className="report-filter-label">Source</label><SearchableSelect options={[{ value: '', label: 'All Sources' }, { value: 'bill', label: 'Bill' }, { value: 'fee_return', label: 'Return' }]} value={refType} onChange={setRefType} placeholder="All Sources" /></div>
        <button type="button" className="btn btn-success" onClick={loadReport} disabled={loading}><RefreshCw size={14} className={loading ? 'spin-anim' : ''} /> {loading ? 'Loading...' : 'Load'}</button>
        <Button type="button" variant="outline" title="Export to Excel" onClick={exportReport} disabled={!rows.length}><Download size={14} /></Button>
        <Button type="button" variant="outline" title="Print" onClick={() => window.print()} disabled={!rows.length}><Printer size={14} /></Button>
      </div>

      {summary && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(130px, 1fr))', gap: '10px', marginBottom: '14px' }}>
        {[['Gross Income', summary.gross_income, '#0f766e'], ['Discounts', summary.discounts, '#b45309'], ['Returns', summary.returns, '#b91c1c'], ['Net Income', summary.net_income, '#1d4ed8'], ['Collected', summary.collected, '#475569']].map(([label, value, color]) => <div key={label} style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: `4px solid ${color}`, padding: '10px 12px' }}><div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>{label}</div><div style={{ marginTop: '4px', fontSize: '17px', fontWeight: 700, color }}>{value == null ? 'N/A' : formatCurrency(value)}</div></div>)}
      </div>}

      <div className="data-table-wrap" style={{ flex: 1, minHeight: 0 }}>
        <div className="data-table-container sticky-thead-plain sticky-scroll-plain" style={{ height: '100%', overflow: 'auto', background: '#fff', border: '1px solid #cbd5e1' }}>
          <table className="data-table" style={{ minWidth: '1100px' }}>
            <thead><tr><th>Date</th><th>Voucher No.</th><th>Source</th><th>Student</th><th>Class-Section</th><th>Income Ledger</th><th style={{ textAlign: 'right' }}>Gross Income</th><th style={{ textAlign: 'right' }}>Return</th><th style={{ textAlign: 'right' }}>Net Amount</th><th>Created By</th></tr></thead>
            <tbody>
              {!loaded && <tr><td colSpan="10" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>Choose filters and click Load.</td></tr>}
              {loaded && !rows.length && <tr><td colSpan="10" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>No income entries found.</td></tr>}
              {rows.map((row) => <tr key={`${row.id}-${row.ref_id}`}><td>{formatDate(row.date)}</td><td>{row.voucher_no || '-'}</td><td style={{ textTransform: 'capitalize' }}>{String(row.ref_type || '').replace('_', ' ')}</td><td>{row.student_name || 'Unassigned'}</td><td>{row.class_name || '-'}{row.section_name ? `-${row.section_name}` : ''}</td><td>{row.ledger_name}</td><td style={{ textAlign: 'right' }}>{formatCurrency(row.gross_amount > 0 ? row.gross_amount : 0)}</td><td style={{ textAlign: 'right', color: row.return_amount ? '#b91c1c' : undefined }}>{formatCurrency(row.return_amount)}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(row.net_amount)}</td><td>{row.created_by || '-'}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default IncomeRegisterPage;
