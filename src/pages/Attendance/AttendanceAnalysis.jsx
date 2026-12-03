import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LabelList,
} from 'recharts';
import { Search, Download, RefreshCw } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import { useSchedule } from '@/context/ScheduleContext';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import './AttendanceAnalysis.css';

/* ─── constants ─────────────────────────────────────────────────────────── */
const MONTH_NAMES = {
  '01': 'Baishakh', '02': 'Jestha', '03': 'Ashadh', '04': 'Shrawan', '05': 'Bhadra', '06': 'Ashwin',
  '07': 'Kartik',   '08': 'Mangsir', '09': 'Poush',  '10': 'Magh',   '11': 'Falgun',  '12': 'Chaitra',
};
const ALL_MONTHS = Object.entries(MONTH_NAMES).map(([v, l]) => ({ value: v, label: l }));

const fmtPct = v => (v == null || isNaN(v) ? '—' : `${Number(v).toFixed(1)}%`);

const getRateClass = (r) => {
  if (r == null || isNaN(r)) return '';
  if (r >= 85) return 'good';
  if (r >= 70) return 'warn';
  return 'poor';
};

const TABS = [
  { id: 'student-report', label: 'STUDENT REPORT' },
  { id: 'low-attendance', label: 'LOW ATTENDANCE' },
  { id: 'month-compare',  label: 'MONTH COMPARISON' },
  { id: 'top-absentees',  label: 'TOP ABSENTEES' },
  { id: 'day-of-week',    label: 'DAY-OF-WEEK' },
];

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 1 – STUDENT REPORT
═══════════════════════════════════════════════════════════════════════════ */
const StudentReport = ({ classes, assignedSections, activeYear }) => {
  const [cls, setCls]         = useState('');
  const [sec, setSec]         = useState('');
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch]   = useState('');

  const classOpts = useMemo(() => classes.map(c => ({ value: String(c.id), label: c.name })), [classes]);
  const secOpts   = useMemo(() => cls
    ? assignedSections.filter(s => String(s.class_id) === cls).map(s => ({ value: String(s.section_id), label: s.sectionName || s.section_name }))
    : [], [assignedSections, cls]);

  const months = useMemo(() => {
    const set = new Set();
    rows.forEach(r => Object.keys(r.months || {}).forEach(m => set.add(m)));
    return [...set].sort();
  }, [rows]);

  const fetch_ = useCallback(async () => {
    if (!cls || !activeYear) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/analysis/student-report', {
        params: { class_id: cls, academic_year: activeYear, ...(sec ? { section_id: sec } : {}) },
      });
      setRows(data || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [cls, sec, activeYear]);

  useEffect(() => {
    if (cls && activeYear) {
      fetch_();
    } else {
      setRows([]);
    }
  }, [fetch_, cls, activeYear]);

  const handleReset = () => {
    setCls('');
    setSec('');
    setSearch('');
    setRows([]);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase().trim();
    return rows.filter(r =>
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.roll_no != null && String(r.roll_no).includes(q)) ||
      (r.registration_no && String(r.registration_no).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const exportXlsx = () => {
    if (!filtered.length) return;
    const monthHeaders = months.map(m => MONTH_NAMES[m] || m);
    const header = ['Roll No', 'Regd No', 'Name', ...monthHeaders.flatMap(m => [`${m} P`, `${m} A`, `${m} Total`]), 'Total P', 'Total A', 'Total Days', 'Rate %'];
    const data = [header, ...filtered.map(r => [
      r.roll_no, r.registration_no, r.name,
      ...months.flatMap(m => [r.months[m]?.present ?? 0, r.months[m]?.absent ?? 0, r.months[m]?.total ?? 0]),
      r.totals.present, r.totals.absent, r.totals.total,
      r.totals.total ? ((r.totals.present / r.totals.total) * 100).toFixed(1) : '—',
    ])];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(data), 'Student Report');
    XLSX.writeFile(wb, `Student_Attendance_Report_${activeYear}.xlsx`);
  };

  return (
    <div>
      {/* ── Filters ── */}
      <div className="analysis-filter-bar">
        <div className="analysis-filter-group">
          <label>CLASS <span className="req">*</span></label>
          <SearchableSelect
            options={classOpts}
            value={cls}
            onChange={v => { setCls(v); setSec(''); }}
            placeholder="Select Class"
          />
        </div>
        <div className="analysis-filter-group">
          <label>SECTION</label>
          <SearchableSelect
            options={secOpts}
            value={sec}
            onChange={setSec}
            placeholder="All Sections"
          />
        </div>
        <button
          type="button"
          className="btn-save"
          onClick={fetch_}
          disabled={!cls || loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>
        {(cls || sec) && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Search + Action Bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', marginTop: '16px', flexWrap: 'wrap' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by name, regd no or roll no"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={rows.length === 0}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        {rows.length > 0 && (
          <button
            type="button"
            className="btn-reset"
            onClick={exportXlsx}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={14} /> Export Excel
          </button>
        )}
      </div>

      {/* ── Table ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 270px)', overflowY: 'auto' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ minWidth: 60, textAlign: 'center' }}>ROLL NO</th>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ minWidth: 100 }}>REGD NO</th>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ minWidth: 180, textAlign: 'left' }}>STUDENT NAME</th>
                {months.map(m => (
                  <th key={m} colSpan={2} style={{ textAlign: 'center' }}>
                    {(MONTH_NAMES[m] || m).toUpperCase()}
                  </th>
                ))}
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ textAlign: 'center', minWidth: 70 }}>TOTAL P</th>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ textAlign: 'center', minWidth: 70 }}>TOTAL A</th>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ textAlign: 'center', minWidth: 75 }}>TOTAL DAYS</th>
                <th rowSpan={months.length > 0 ? 2 : 1} style={{ textAlign: 'center', minWidth: 80 }}>RATE %</th>
              </tr>
              {months.length > 0 && (
                <tr className="ana-sub-header">
                  {months.map(m => (
                    <React.Fragment key={m}>
                      <th>P</th>
                      <th>A</th>
                    </React.Fragment>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {!cls ? (
                <tr>
                  <td colSpan={4 + months.length * 2 + 4} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Select a class and click Apply to load the attendance report.
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={4 + months.length * 2 + 4} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Loading student attendance report…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4 + months.length * 2 + 4} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                    {search ? 'No students match your search filter.' : 'No attendance data recorded for this class in this academic year.'}
                  </td>
                </tr>
              ) : filtered.map(r => {
                const rate = r.totals?.total ? (r.totals.present / r.totals.total) * 100 : null;
                const rateClass = getRateClass(rate);
                return (
                  <tr key={r.student_id}>
                    <td style={{ textAlign: 'center', fontWeight: 600, color: '#475569' }}>{r.roll_no ?? '—'}</td>
                    <td style={{ color: '#64748b' }}>{r.registration_no || '—'}</td>
                    <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.name}</td>
                    {months.map(m => (
                      <React.Fragment key={m}>
                        <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 600 }}>{r.months[m]?.present ?? '—'}</td>
                        <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>{r.months[m]?.absent  ?? '—'}</td>
                      </React.Fragment>
                    ))}
                    <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 700 }}>{r.totals?.present ?? 0}</td>
                    <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 700 }}>{r.totals?.absent ?? 0}</td>
                    <td style={{ textAlign: 'center', color: '#475569' }}>{r.totals?.total ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`ana-rate-tag ${rateClass}`}>
                        {fmtPct(rate)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 2 – LOW ATTENDANCE ALERTS
═══════════════════════════════════════════════════════════════════════════ */
const LowAttendance = ({ classes, assignedSections, activeYear }) => {
  const [cls, setCls]             = useState('');
  const [sec, setSec]             = useState('');
  const [threshold, setThreshold] = useState(75);
  const [rows, setRows]           = useState([]);
  const [loading, setLoading]     = useState(false);
  const [fetched, setFetched]     = useState(false);
  const [search, setSearch]       = useState('');

  const classOpts = useMemo(() => classes.map(c => ({ value: String(c.id), label: c.name })), [classes]);
  const secOpts   = useMemo(() => cls
    ? assignedSections.filter(s => String(s.class_id) === cls).map(s => ({ value: String(s.section_id), label: s.sectionName || s.section_name }))
    : [], [assignedSections, cls]);

  const fetch_ = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/analysis/low-attendance', {
        params: { academic_year: activeYear, threshold, ...(cls ? { class_id: cls } : {}) , ...(sec ? { section_id: sec } : {}) },
      });
      setRows(data || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
      setFetched(true);
    }
  }, [cls, sec, activeYear, threshold]);

  useEffect(() => {
    fetch_();
  }, [fetch_]);

  const handleReset = () => {
    setCls('');
    setSec('');
    setThreshold(75);
    setSearch('');
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase().trim();
    return rows.filter(r =>
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.roll_no != null && String(r.roll_no).includes(q)) ||
      (r.registration_no && String(r.registration_no).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const exportXlsx = () => {
    if (!filtered.length) return;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(filtered.map(r => ({
      'Roll No': r.roll_no, 'Regd No': r.registration_no, Name: r.name,
      Class: r.class_name, Section: r.section_name || '',
      Present: r.present, Absent: r.absent, Total: r.total, 'Rate %': r.rate,
    })));
    XLSX.utils.book_append_sheet(wb, ws, 'Low Attendance');
    XLSX.writeFile(wb, `Low_Attendance_${activeYear}_Under_${threshold}pct.xlsx`);
  };

  return (
    <div>
      {/* ── Filters ── */}
      <div className="analysis-filter-bar">
        <div className="analysis-filter-group">
          <label>CLASS</label>
          <SearchableSelect
            options={classOpts}
            value={cls}
            onChange={v => { setCls(v); setSec(''); }}
            placeholder="All Classes"
          />
        </div>
        <div className="analysis-filter-group">
          <label>SECTION</label>
          <SearchableSelect
            options={secOpts}
            value={sec}
            onChange={setSec}
            placeholder="All Sections"
          />
        </div>
        <div className="analysis-filter-group" style={{ maxWidth: 120 }}>
          <label>THRESHOLD %</label>
          <input
            type="number"
            className="analysis-input"
            min={1}
            max={100}
            value={threshold}
            onChange={e => setThreshold(Number(e.target.value))}
          />
        </div>
        <button
          type="button"
          className="btn-save"
          onClick={fetch_}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>
        {(cls || sec || threshold !== 75) && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Search + Action Bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', marginTop: '16px', flexWrap: 'wrap' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by name, regd no or roll no"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={rows.length === 0}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        {rows.length > 0 && (
          <button
            type="button"
            className="btn-reset"
            onClick={exportXlsx}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={14} /> Export Excel
          </button>
        )}
      </div>

      {/* ── Status Banner (Inline) ── */}
      {fetched && (
        <div style={{
          padding: '8px 12px',
          borderRadius: '4px',
          fontSize: '12.5px',
          fontWeight: '500',
          marginBottom: '12px',
          background: rows.length === 0 ? '#f0fdf4' : '#fffbeb',
          border: `1px solid ${rows.length === 0 ? '#bbf7d0' : '#fde68a'}`,
          color: rows.length === 0 ? '#15803d' : '#92400e',
        }}>
          {rows.length === 0
            ? `No students found below ${threshold}% attendance for the selected filters.`
            : `Showing ${rows.length} student${rows.length !== 1 ? 's' : ''} with attendance below ${threshold}%.`}
        </div>
      )}

      {/* ── Table ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 270px)', overflowY: 'auto' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                <th style={{ width: 80, textAlign: 'center' }}>ROLL NO</th>
                <th style={{ width: 110 }}>REGD NO</th>
                <th style={{ textAlign: 'left' }}>STUDENT NAME</th>
                <th>CLASS</th>
                <th>SECTION</th>
                <th style={{ textAlign: 'center', width: 85 }}>PRESENT</th>
                <th style={{ textAlign: 'center', width: 85 }}>ABSENT</th>
                <th style={{ textAlign: 'center', width: 85 }}>TOTAL</th>
                <th style={{ textAlign: 'center', width: 90 }}>RATE %</th>
              </tr>
            </thead>
            <tbody>
              {!fetched || loading ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Loading low attendance records…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                    {search ? 'No students match your search filter.' : `No students found below ${threshold}% attendance.`}
                  </td>
                </tr>
              ) : filtered.map((r, i) => {
                const rowClass = r.rate < 60 ? 'ana-row-critical' : r.rate < 75 ? 'ana-row-warning' : '';
                const rateClass = getRateClass(r.rate);
                return (
                  <tr key={r.student_id} className={rowClass}>
                    <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                    <td style={{ textAlign: 'center', fontWeight: 600, color: '#334155' }}>{r.roll_no ?? '—'}</td>
                    <td style={{ color: '#64748b' }}>{r.registration_no || '—'}</td>
                    <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.name}</td>
                    <td style={{ color: '#334155' }}>{r.class_name}</td>
                    <td style={{ color: '#64748b' }}>{r.section_name || '—'}</td>
                    <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 600 }}>{r.present}</td>
                    <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>{r.absent}</td>
                    <td style={{ textAlign: 'center', color: '#475569' }}>{r.total}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`ana-rate-tag ${rateClass}`}>
                        {fmtPct(r.rate)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 3 – MONTH-OVER-MONTH COMPARISON
═══════════════════════════════════════════════════════════════════════════ */
const MonthComparison = ({ activeYear }) => {
  const [monthA, setMonthA] = useState('01');
  const [monthB, setMonthB] = useState('02');
  const [data, setData]     = useState([]);
  const [loading, setLoading] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      const result = await apiClient.get('/api/attendance/analysis/month-comparison', {
        params: { academic_year: activeYear, month_a: monthA, month_b: monthB },
      });
      setData(result || []);
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [activeYear, monthA, monthB]);

  useEffect(() => {
    fetch_();
  }, [fetch_]);

  const labelA = MONTH_NAMES[monthA] || monthA;
  const labelB = MONTH_NAMES[monthB] || monthB;

  return (
    <div>
      {/* ── Filters ── */}
      <div className="analysis-filter-bar">
        <div className="analysis-filter-group" style={{ minWidth: 170 }}>
          <label>FIRST MONTH</label>
          <SearchableSelect
            options={ALL_MONTHS}
            value={monthA}
            onChange={setMonthA}
            placeholder="First Month"
            hideSearch={true}
          />
        </div>
        <div className="analysis-filter-group" style={{ minWidth: 170 }}>
          <label>SECOND MONTH</label>
          <SearchableSelect
            options={ALL_MONTHS}
            value={monthB}
            onChange={setMonthB}
            placeholder="Second Month"
            hideSearch={true}
          />
        </div>
        <button
          type="button"
          className="btn-save"
          onClick={fetch_}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Compare'}
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          Generating month-over-month comparison…
        </div>
      ) : data.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          No comparison data found for {labelA} and {labelB}.
        </div>
      ) : (
        <>
          {/* Chart Wrapper */}
          <div className="ana-chart-wrapper">
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 12 }}>
              CLASS-WISE ATTENDANCE RATE: {labelA.toUpperCase()} VS {labelB.toUpperCase()}
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={data} margin={{ top: 16, right: 24, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="class_name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name]}
                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px' }}
                />
                <Legend wrapperStyle={{ paddingTop: 8, fontSize: 12 }} />
                <Bar dataKey="month_a" name={labelA} fill="#0583ad" radius={[3, 3, 0, 0]}>
                  <LabelList dataKey="month_a" position="top" formatter={v => (v ? `${v}%` : '')} style={{ fontSize: 10, fill: '#475569', fontWeight: 600 }} />
                </Bar>
                <Bar dataKey="month_b" name={labelB} fill="#0a2f4b" radius={[3, 3, 0, 0]}>
                  <LabelList dataKey="month_b" position="top" formatter={v => (v ? `${v}%` : '')} style={{ fontSize: 10, fill: '#475569', fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Table */}
          <div className="data-table-wrap" style={{ marginTop: 16 }}>
            <div className="data-table-container">
              <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                <thead>
                  <tr>
                    <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                    <th style={{ textAlign: 'left' }}>CLASS</th>
                    <th style={{ textAlign: 'center', minWidth: 120 }}>{labelA.toUpperCase()} RATE</th>
                    <th style={{ textAlign: 'center', minWidth: 120 }}>{labelB.toUpperCase()} RATE</th>
                    <th style={{ textAlign: 'center', minWidth: 120 }}>VARIANCE</th>
                    <th style={{ textAlign: 'center', minWidth: 100 }}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item, idx) => {
                    const rateA = item.month_a != null ? Number(item.month_a) : null;
                    const rateB = item.month_b != null ? Number(item.month_b) : null;
                    const diff  = (rateA != null && rateB != null) ? Number((rateB - rateA).toFixed(1)) : null;

                    return (
                      <tr key={item.class_name}>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, color: '#1e293b' }}>{item.class_name}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`ana-rate-tag ${getRateClass(rateA)}`}>
                            {fmtPct(rateA)}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`ana-rate-tag ${getRateClass(rateB)}`}>
                            {fmtPct(rateB)}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>
                          {diff == null ? (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          ) : diff > 0 ? (
                            <span style={{ color: '#16a34a' }}>+{diff}%</span>
                          ) : diff < 0 ? (
                            <span style={{ color: '#dc2626' }}>{diff}%</span>
                          ) : (
                            <span style={{ color: '#64748b' }}>0.0%</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', fontSize: 12, fontWeight: 600 }}>
                          {diff == null ? (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          ) : diff > 0 ? (
                            <span style={{ color: '#16a34a' }}>Improved</span>
                          ) : diff < 0 ? (
                            <span style={{ color: '#dc2626' }}>Declined</span>
                          ) : (
                            <span style={{ color: '#64748b' }}>Same</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 4 – TOP ABSENTEES
═══════════════════════════════════════════════════════════════════════════ */
const TopAbsentees = ({ classes, activeYear }) => {
  const [cls, setCls]         = useState('');
  const [limit, setLimit]     = useState(20);
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(false);

  const classOpts = useMemo(() => classes.map(c => ({ value: String(c.id), label: c.name })), [classes]);

  const fetch_ = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/analysis/top-absentees', {
        params: { academic_year: activeYear, limit, ...(cls ? { class_id: cls } : {}) },
      });
      setRows(data || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeYear, cls, limit]);

  useEffect(() => {
    fetch_();
  }, [fetch_]);

  const exportXlsx = () => {
    if (!rows.length) return;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.map((r, i) => ({
      Rank: i + 1, 'Roll No': r.roll_no, 'Regd No': r.registration_no,
      Name: r.name, Class: r.class_name, 'Absent Days': r.absent_days,
    })));
    XLSX.utils.book_append_sheet(wb, ws, 'Top Absentees');
    XLSX.writeFile(wb, `Top_Absentees_${activeYear}.xlsx`);
  };

  const maxAbsent = rows[0]?.absent_days || 1;

  return (
    <div>
      {/* ── Filters ── */}
      <div className="analysis-filter-bar">
        <div className="analysis-filter-group">
          <label>CLASS</label>
          <SearchableSelect options={classOpts} value={cls} onChange={setCls} placeholder="All Classes" />
        </div>
        <div className="analysis-filter-group" style={{ maxWidth: 120 }}>
          <label>TOP COUNT</label>
          <input
            type="number"
            className="analysis-input"
            min={5}
            max={100}
            value={limit}
            onChange={e => setLimit(Number(e.target.value))}
          />
        </div>
        <button
          type="button"
          className="btn-save"
          onClick={fetch_}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>
        {cls && (
          <button type="button" className="btn-reset" onClick={() => setCls('')}>
            Reset
          </button>
        )}
      </div>

      {/* ── Action Bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: '14px', marginTop: '16px' }}>
        {rows.length > 0 && (
          <button
            type="button"
            className="btn-reset"
            onClick={exportXlsx}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={14} /> Export Excel
          </button>
        )}
      </div>

      {/* ── Table ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 270px)', overflowY: 'auto' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th style={{ width: 60, textAlign: 'center' }}>RANK</th>
                <th style={{ textAlign: 'left' }}>STUDENT NAME</th>
                <th style={{ width: 110 }}>REGD NO</th>
                <th style={{ width: 80, textAlign: 'center' }}>ROLL NO</th>
                <th style={{ width: 130 }}>CLASS</th>
                <th style={{ width: 110, textAlign: 'center' }}>ABSENT DAYS</th>
                <th style={{ minWidth: 200 }}>ABSENCE RATIO</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Loading top absentees…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                    No absence records found.
                  </td>
                </tr>
              ) : rows.map((r, i) => {
                const barPct = Math.round((r.absent_days / maxAbsent) * 100);
                const barColor = i < 3 ? '#dc2626' : '#ea580c';

                return (
                  <tr key={r.student_id}>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: i < 3 ? '#dc2626' : '#64748b' }}>
                      {i + 1}
                    </td>
                    <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.name}</td>
                    <td style={{ color: '#64748b' }}>{r.registration_no || '—'}</td>
                    <td style={{ textAlign: 'center', color: '#475569' }}>{r.roll_no ?? '—'}</td>
                    <td style={{ color: '#334155' }}>{r.class_name}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700, color: '#dc2626', fontSize: 14 }}>
                      {r.absent_days}
                    </td>
                    <td>
                      <div className="ana-rank-bar-bg" title={`${barPct}% of peak absence`}>
                        <div
                          className="ana-rank-bar-fill"
                          style={{
                            width: `${barPct}%`,
                            background: barColor,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   TAB 5 – DAY OF WEEK ANALYSIS
═══════════════════════════════════════════════════════════════════════════ */
const DAY_ORDER = { Sunday: 1, Monday: 2, Tuesday: 3, Wednesday: 4, Thursday: 5, Friday: 6, Saturday: 7 };
const DAY_COLOR = {
  Sunday: '#64748b',
  Monday: '#0583ad',
  Tuesday: '#0284c7',
  Wednesday: '#16a34a',
  Thursday: '#d97706',
  Friday: '#dc2626',
  Saturday: '#8b5cf6',
};

const DayOfWeek = ({ classes, activeYear }) => {
  const [cls, setCls]         = useState('');
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(false);

  const classOpts = useMemo(() => classes.map(c => ({ value: String(c.id), label: c.name })), [classes]);

  const fetch_ = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      const raw = await apiClient.get('/api/attendance/analysis/day-of-week', {
        params: { academic_year: activeYear, ...(cls ? { class_id: cls } : {}) },
      });
      setData((raw || []).sort((a, b) => (DAY_ORDER[a.day_name] || 99) - (DAY_ORDER[b.day_name] || 99)));
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [activeYear, cls]);

  useEffect(() => {
    fetch_();
  }, [fetch_]);

  const totalAbsences = useMemo(() => data.reduce((sum, d) => sum + (Number(d.absent_count) || 0), 0), [data]);

  return (
    <div>
      {/* ── Filters ── */}
      <div className="analysis-filter-bar">
        <div className="analysis-filter-group">
          <label>CLASS</label>
          <SearchableSelect options={classOpts} value={cls} onChange={setCls} placeholder="All Classes" />
        </div>
        <button
          type="button"
          className="btn-save"
          onClick={fetch_}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>
        {cls && (
          <button type="button" className="btn-reset" onClick={() => setCls('')}>
            Reset
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          Analyzing day-of-week absences…
        </div>
      ) : data.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          No absence records found for the selected parameters.
        </div>
      ) : (
        <div className="ana-dow-row">
          {/* Bar Chart Panel */}
          <div className="ana-dow-panel">
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 12 }}>
              ABSENCE FREQUENCY BY WEEKDAY
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day_name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v) => [`${v} absences`, 'Total']}
                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px' }}
                />
                <Bar dataKey="absent_count" name="Absences" radius={[4, 4, 0, 0]}>
                  {data.map(d => <Cell key={d.day_name} fill={DAY_COLOR[d.day_name] || '#0583ad'} />)}
                  <LabelList dataKey="absent_count" position="top" style={{ fontSize: 11, fontWeight: 700, fill: '#334155' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Pie Chart & Breakdown Panel */}
          <div className="ana-dow-panel">
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 12 }}>
              DISTRIBUTION
            </div>
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="absent_count"
                  nameKey="day_name"
                  cx="50%"
                  cy="50%"
                  outerRadius={75}
                  innerRadius={42}
                  paddingAngle={2}
                >
                  {data.map(d => <Cell key={d.day_name} fill={DAY_COLOR[d.day_name] || '#0583ad'} />)}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [`${v} (${totalAbsences ? ((v / totalAbsences) * 100).toFixed(1) : 0}%)`, name]}
                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px' }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Breakdown List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
              {data.map(d => {
                const count = Number(d.absent_count) || 0;
                const pct = totalAbsences ? ((count / totalAbsences) * 100).toFixed(1) : 0;
                return (
                  <div key={d.day_name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#334155' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: DAY_COLOR[d.day_name] || '#64748b', display: 'inline-block' }} />
                      <span>{d.day_name}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <span style={{ color: '#64748b' }}>{pct}%</span>
                      <strong style={{ color: '#1e293b', minWidth: 26, textAlign: 'right' }}>{count}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   ROOT COMPONENT
═══════════════════════════════════════════════════════════════════════════ */
const AttendanceAnalysis = () => {
  const { classes, assignedSections, activeYear } = useSchedule();
  const [activeTab, setActiveTab] = useState('student-report');

  return (
    <div className="attendance-analysis-page">
      {/* ── Standard Medhavan Tab Navigation (matching project) ── */}
      <div className="tab-nav">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            className={`tab-nav-link${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Standard Tab Content Padding (no card wrapper) ── */}
      <div className="sub-tab-content" style={{ padding: '16px 20px 20px 20px', paddingTop: '14px' }}>
        {activeTab === 'student-report' && (
          <StudentReport classes={classes} assignedSections={assignedSections} activeYear={activeYear} />
        )}
        {activeTab === 'low-attendance' && (
          <LowAttendance classes={classes} assignedSections={assignedSections} activeYear={activeYear} />
        )}
        {activeTab === 'month-compare' && (
          <MonthComparison activeYear={activeYear} />
        )}
        {activeTab === 'top-absentees' && (
          <TopAbsentees classes={classes} activeYear={activeYear} />
        )}
        {activeTab === 'day-of-week' && (
          <DayOfWeek classes={classes} activeYear={activeYear} />
        )}
      </div>
    </div>
  );
};

export default AttendanceAnalysis;
