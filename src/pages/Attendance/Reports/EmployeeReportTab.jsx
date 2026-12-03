import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Download, Printer } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import PrintLetterhead from './PrintLetterhead';

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

const BS_MONTHS = [
  { value: '01', label: 'Baishakh' },
  { value: '02', label: 'Jestha' },
  { value: '03', label: 'Ashadh' },
  { value: '04', label: 'Shrawan' },
  { value: '05', label: 'Bhadra' },
  { value: '06', label: 'Ashwin' },
  { value: '07', label: 'Kartik' },
  { value: '08', label: 'Mangsir' },
  { value: '09', label: 'Poush' },
  { value: '10', label: 'Magh' },
  { value: '11', label: 'Falgun' },
  { value: '12', label: 'Chaitra' },
];

const REPORT_TYPES = [
  { value: 'monthly', label: 'Monthly Register (1..32)' },
  { value: 'summary', label: 'Attendance Summary' },
  { value: 'daily', label: 'Daily Attendance Roster' },
];

const fmtPct = (v) => (v == null || isNaN(v) ? '—' : `${Number(v).toFixed(1)}%`);

const getRateClass = (r) => {
  if (r == null || isNaN(r)) return '';
  if (r >= 85) return 'good';
  if (r >= 70) return 'warn';
  return 'poor';
};

const EmployeeReportTab = ({ activeYear, schoolInfo }) => {
  const [reportType, setReportType]         = useState('monthly'); // 'monthly' | 'summary' | 'daily'
  const [selectedDept, setSelectedDept]     = useState('all');
  const [selectedShift, setSelectedShift]   = useState('');
  const [selectedMonth, setSelectedMonth]   = useState('01');
  const [selectedDate, setSelectedDate]     = useState(() => getTodayBs());
  const [departments, setDepartments]       = useState([]);
  const [shifts, setShifts]                 = useState([]);
  const [rows, setRows]                     = useState([]);
  const [loading, setLoading]               = useState(false);
  const [search, setSearch]                 = useState('');

  // Fetch departments and shifts on mount
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [deptRes, shiftRes] = await Promise.all([
          apiClient.get('/api/teacher-quotas/departments').catch(() => []),
          apiClient.get('/api/class-shifts').catch(() => []),
        ]);
        setDepartments(deptRes || []);
        setShifts(shiftRes || []);
      } catch {
        // Safe ignore
      }
    };
    loadMetadata();
  }, []);

  const deptOptions = useMemo(() => [
    { value: 'all', label: 'All Departments' },
    ...departments.map(d => ({ value: d, label: d })),
  ], [departments]);

  const shiftOptions = useMemo(() => [
    { value: '', label: 'All Shifts' },
    ...shifts.map(s => ({ value: String(s.id), label: s.name })),
  ], [shifts]);

  const fetchReport = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      let data = [];
      if (reportType === 'monthly') {
        data = await apiClient.get('/api/attendance/reports/employee-monthly-register', {
          params: {
            year: activeYear,
            month: selectedMonth,
            department: selectedDept !== 'all' ? selectedDept : undefined,
            shift_id: selectedShift || undefined,
          },
        });
      } else if (reportType === 'summary') {
        data = await apiClient.get('/api/attendance/reports/employee-summary', {
          params: {
            year: activeYear,
            month: selectedMonth,
            department: selectedDept !== 'all' ? selectedDept : undefined,
            shift_id: selectedShift || undefined,
          },
        });
      } else if (reportType === 'daily') {
        data = await apiClient.get('/api/attendance/reports/employee-daily-register', {
          params: {
            date: selectedDate,
            department: selectedDept !== 'all' ? selectedDept : undefined,
            shift_id: selectedShift || undefined,
          },
        });
      }
      setRows(data || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [reportType, activeYear, selectedMonth, selectedDate, selectedDept, selectedShift]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleReset = () => {
    setSelectedDept('all');
    setSelectedShift('');
    setSelectedMonth('01');
    setSelectedDate(getTodayBs());
    setSearch('');
  };

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase().trim();
    return rows.filter(r =>
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.code && String(r.code).toLowerCase().includes(q)) ||
      (r.department && r.department.toLowerCase().includes(q)) ||
      (r.designation && r.designation.toLowerCase().includes(q))
    );
  }, [rows, search]);

  // Days list 1..32 for monthly register mode
  const daysList = useMemo(() => {
    if (reportType !== 'monthly') return [];
    let maxDay = 31;
    rows.forEach(r => {
      Object.keys(r.days || {}).forEach(d => {
        const num = Number(d);
        if (num > maxDay) maxDay = num;
      });
    });
    return Array.from({ length: Math.min(32, Math.max(30, maxDay)) }, (_, i) => i + 1);
  }, [reportType, rows]);

  // Aggregates for summary / daily
  const totals = useMemo(() => {
    if (reportType === 'daily') {
      const present = filteredRows.filter(r => r.status === 'P').length;
      const absent = filteredRows.filter(r => r.status === 'A').length;
      const leave = filteredRows.filter(r => r.status === 'L').length;
      const notMarked = filteredRows.filter(r => r.status === 'Not Marked').length;
      return { present, absent, leave, notMarked, total: filteredRows.length };
    }

    let present = 0;
    let absent = 0;
    let leave = 0;
    let totalDays = 0;

    filteredRows.forEach(r => {
      present += Number(r.present) || 0;
      absent += Number(r.absent) || 0;
      leave += Number(r.leave) || 0;
      totalDays += Number(r.total) || 0;
    });

    const avgRate = totalDays > 0 ? Number(((present / totalDays) * 100).toFixed(1)) : null;
    return { present, absent, leave, totalDays, avgRate };
  }, [reportType, filteredRows]);

  const monthLabel = BS_MONTHS.find(m => m.value === selectedMonth)?.label || 'Month';

  const exportXlsx = () => {
    if (!filteredRows.length) return;
    const wb = XLSX.utils.book_new();

    if (reportType === 'daily') {
      const data = filteredRows.map((r, i) => ({
        'S.N': i + 1,
        'Staff Name': r.name,
        'Emp Code': r.code || '—',
        Department: r.department || '—',
        Designation: r.designation || '—',
        Status: r.status,
        'Time In': r.time_in || '—',
        Remarks: r.remarks || '',
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Daily Attendance');
      XLSX.writeFile(wb, `Employee_Daily_Attendance_${selectedDate}.xlsx`);
    } else if (reportType === 'monthly') {
      const headers = ['S.N', 'Staff Name', 'Code', 'Department', ...daysList.map(d => `Day ${d}`), 'Total P', 'Total A', 'Total L', 'Total Days', 'Rate %'];
      const dataRows = filteredRows.map((r, i) => [
        i + 1,
        r.name,
        r.code || '—',
        r.department || '—',
        ...daysList.map(d => r.days?.[String(d)] || '—'),
        r.present,
        r.absent,
        r.leave,
        r.total,
        r.rate != null ? `${r.rate}%` : '—',
      ]);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
      XLSX.utils.book_append_sheet(wb, ws, 'Monthly Staff Register');
      XLSX.writeFile(wb, `Employee_Monthly_Register_${monthLabel}_${activeYear}.xlsx`);
    } else {
      const data = filteredRows.map((r, i) => ({
        'S.N': i + 1,
        'Staff Name': r.name,
        'Emp Code': r.code || '—',
        Department: r.department || '—',
        Designation: r.designation || '—',
        'Present Days': r.present || 0,
        'Absent Days': r.absent || 0,
        'Leave Days': r.leave || 0,
        'Total Recorded Days': r.total || 0,
        'Attendance Rate %': r.rate != null ? `${r.rate}%` : '—',
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Staff Summary');
      XLSX.writeFile(wb, `Employee_Attendance_Summary_${monthLabel}_${activeYear}.xlsx`);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const reportTitle =
    reportType === 'daily'
      ? 'EMPLOYEE DAILY ATTENDANCE REGISTER'
      : reportType === 'monthly'
      ? 'EMPLOYEE MONTHLY ATTENDANCE REGISTER'
      : 'EMPLOYEE ATTENDANCE PERIODIC SUMMARY';

  const reportSubtitle =
    reportType === 'daily'
      ? `Date: ${selectedDate} BS | Department: ${selectedDept === 'all' ? 'All Departments' : selectedDept}`
      : `Month: ${monthLabel} ${activeYear} BS | Department: ${selectedDept === 'all' ? 'All Departments' : selectedDept}`;

  return (
    <div className="attendance-report-tab-pane">
      {/* ── Printable Letterhead ── */}
      <PrintLetterhead
        schoolInfo={schoolInfo}
        title={reportTitle}
        subtitle={reportSubtitle}
        signatures={['Prepared By (HR)', 'Admin Officer', 'Principal']}
      />

      {/* ── Filters ── */}
      <div className="analysis-filter-bar no-print">
        <div className="analysis-filter-group" style={{ minWidth: 200 }}>
          <label>REPORT MODE</label>
          <SearchableSelect
            options={REPORT_TYPES}
            value={reportType}
            onChange={v => { setReportType(v); setRows([]); }}
            hideSearch={true}
          />
        </div>

        <div className="analysis-filter-group">
          <label>DEPARTMENT</label>
          <SearchableSelect
            options={deptOptions}
            value={selectedDept}
            onChange={setSelectedDept}
            placeholder="All Departments"
          />
        </div>

        <div className="analysis-filter-group" style={{ maxWidth: 170 }}>
          <label>SHIFT</label>
          <SearchableSelect
            options={shiftOptions}
            value={selectedShift}
            onChange={setSelectedShift}
            placeholder="All Shifts"
          />
        </div>

        {reportType === 'daily' ? (
          <div className="analysis-filter-group" style={{ maxWidth: 180 }}>
            <label>DATE (BS)</label>
            <NepaliDatePicker
              value={selectedDate}
              onChange={setSelectedDate}
            />
          </div>
        ) : (
          <div className="analysis-filter-group" style={{ minWidth: 160 }}>
            <label>MONTH</label>
            <SearchableSelect
              options={BS_MONTHS}
              value={selectedMonth}
              onChange={setSelectedMonth}
              placeholder="Select Month"
              hideSearch={true}
            />
          </div>
        )}

        <button
          type="button"
          className="btn-save"
          onClick={fetchReport}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>

        {(selectedDept !== 'all' || selectedShift || selectedMonth !== '01') && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Metric Summary Chips (screen only) ── */}
      <div className="report-summary-chips no-print" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px', marginBottom: '14px' }}>
        <div className="report-stat-chip">
          <span>Total Staff:</span> <strong>{filteredRows.length}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Present:</span> <strong style={{ color: '#16a34a' }}>{totals.present}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Absent:</span> <strong style={{ color: '#dc2626' }}>{totals.absent}</strong>
        </div>
        <div className="report-stat-chip">
          <span>On Leave:</span> <strong style={{ color: '#d97706' }}>{totals.leave}</strong>
        </div>
        {reportType !== 'daily' && (
          <div className="report-stat-chip">
            <span>Overall Rate:</span> <strong style={{ color: '#0583ad' }}>{fmtPct(totals.avgRate)}</strong>
          </div>
        )}
      </div>

      {/* ── Action Bar ── */}
      <div className="report-action-bar no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search staff name, code, or department"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={rows.length === 0}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {filteredRows.length > 0 && (
            <>
              <button
                type="button"
                className="btn-reset"
                onClick={exportXlsx}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Download size={14} /> Export Excel
              </button>
              <button
                type="button"
                className="btn-reset"
                onClick={handlePrint}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Printer size={14} /> Print Report
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Data Table ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 280px)', overflowX: 'auto', overflowY: 'auto' }}>
          {reportType === 'daily' ? (
            /* 1. DAILY ROSTER TABLE */
            <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                  <th style={{ textAlign: 'left', minWidth: 160 }}>STAFF NAME</th>
                  <th style={{ width: 100 }}>EMP CODE</th>
                  <th style={{ minWidth: 130 }}>DEPARTMENT</th>
                  <th style={{ minWidth: 120 }}>DESIGNATION</th>
                  <th style={{ textAlign: 'center', width: 90 }}>STATUS</th>
                  <th style={{ textAlign: 'center', width: 90 }}>TIME IN</th>
                  <th style={{ textAlign: 'left' }}>REMARKS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                      Loading daily employee attendance…
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                      No staff records found for the selected date.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, i) => (
                    <tr key={r.teacher_id}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                      <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.name}</td>
                      <td style={{ color: '#64748b' }}>{r.code || '—'}</td>
                      <td style={{ color: '#334155' }}>{r.department || 'General'}</td>
                      <td style={{ color: '#64748b' }}>{r.designation || 'Staff'}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: '700',
                          backgroundColor:
                            r.status === 'P' ? '#dcfce7' :
                            r.status === 'A' ? '#fee2e2' :
                            r.status === 'L' ? '#fef9c3' : '#f1f5f9',
                          color:
                            r.status === 'P' ? '#15803d' :
                            r.status === 'A' ? '#dc2626' :
                            r.status === 'L' ? '#a16207' : '#64748b',
                        }}>
                          {r.status === 'P' ? 'PRESENT' : r.status === 'A' ? 'ABSENT' : r.status === 'L' ? 'LEAVE' : 'NOT MARKED'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center', color: '#475569', fontSize: 12 }}>
                        {r.time_in || '—'}
                      </td>
                      <td style={{ color: '#64748b', fontSize: 12 }}>
                        {r.remarks || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : reportType === 'monthly' ? (
            /* 2. MONTHLY DAY-BY-DAY REGISTER TABLE */
            <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0, minWidth: '1200px' }}>
              <thead>
                <tr>
                  <th className="frozen-col" style={{ width: 45, textAlign: 'center', position: 'sticky', top: 0, left: 0, zIndex: 30, background: 'var(--gray-header)' }}>S.N</th>
                  <th className="frozen-col" style={{ minWidth: 150, textAlign: 'left', position: 'sticky', top: 0, left: 45, zIndex: 30, background: 'var(--gray-header)' }}>STAFF NAME</th>
                  <th className="frozen-col" style={{ width: 85, position: 'sticky', top: 0, left: 195, zIndex: 30, background: 'var(--gray-header)' }}>CODE</th>
                  <th className="frozen-col" style={{ minWidth: 110, position: 'sticky', top: 0, left: 280, zIndex: 30, background: 'var(--gray-header)', borderRight: '2px solid #cbd5e1' }}>DEPARTMENT</th>
                  {daysList.map(d => (
                    <th key={d} style={{ width: 28, minWidth: 28, maxWidth: 28, textAlign: 'center', padding: '6px 2px', fontSize: 10 }}>
                      {d}
                    </th>
                  ))}
                  <th style={{ textAlign: 'center', minWidth: 45, color: '#16a34a' }}>P</th>
                  <th style={{ textAlign: 'center', minWidth: 45, color: '#dc2626' }}>A</th>
                  <th style={{ textAlign: 'center', minWidth: 45, color: '#d97706' }}>L</th>
                  <th style={{ textAlign: 'center', minWidth: 55 }}>TOTAL</th>
                  <th style={{ textAlign: 'center', minWidth: 65 }}>RATE %</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4 + daysList.length + 5} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                      Loading monthly staff attendance register…
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={4 + daysList.length + 5} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                      No employee attendance data found for {monthLabel} {activeYear}.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, i) => {
                    const rateClass = getRateClass(r.rate);
                    return (
                      <tr key={r.id}>
                        <td style={{ textAlign: 'center', color: '#64748b', position: 'sticky', left: 0, zIndex: 2, background: '#fff' }}>
                          {i + 1}
                        </td>
                        <td style={{ fontWeight: 600, color: '#1e293b', position: 'sticky', left: 45, zIndex: 2, background: '#fff', whiteSpace: 'nowrap' }}>
                          {r.name}
                        </td>
                        <td style={{ color: '#64748b', position: 'sticky', left: 195, zIndex: 2, background: '#fff', whiteSpace: 'nowrap' }}>
                          {r.code || '—'}
                        </td>
                        <td style={{ color: '#475569', position: 'sticky', left: 280, zIndex: 2, background: '#fff', borderRight: '2px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                          {r.department || '—'}
                        </td>
                        {daysList.map(d => {
                          const status = r.days?.[String(d)];
                          const color = status === 'P' ? '#16a34a' : status === 'A' ? '#dc2626' : status === 'L' ? '#d97706' : '#cbd5e1';
                          const bg = status === 'P' ? '#f0fdf4' : status === 'A' ? '#fef2f2' : status === 'L' ? '#fffbeb' : '#ffffff';
                          return (
                            <td
                              key={d}
                              style={{
                                textAlign: 'center',
                                padding: '6px 2px',
                                fontWeight: 700,
                                fontSize: 11,
                                color,
                                backgroundColor: bg,
                              }}
                            >
                              {status || '·'}
                            </td>
                          );
                        })}
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#16a34a' }}>{r.present}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#dc2626' }}>{r.absent}</td>
                        <td style={{ textAlign: 'center', fontWeight: 600, color: '#d97706' }}>{r.leave}</td>
                        <td style={{ textAlign: 'center', color: '#475569' }}>{r.total}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`ana-rate-tag ${rateClass}`}>
                            {fmtPct(r.rate)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            /* 3. PERIODIC SUMMARY TABLE */
            <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                  <th style={{ textAlign: 'left', minWidth: 160 }}>STAFF NAME</th>
                  <th style={{ width: 100 }}>CODE</th>
                  <th style={{ minWidth: 140 }}>DEPARTMENT</th>
                  <th style={{ minWidth: 120 }}>DESIGNATION</th>
                  <th style={{ textAlign: 'center', minWidth: 90 }}>PRESENT</th>
                  <th style={{ textAlign: 'center', minWidth: 90 }}>ABSENT</th>
                  <th style={{ textAlign: 'center', minWidth: 90 }}>LEAVE</th>
                  <th style={{ textAlign: 'center', minWidth: 100 }}>TOTAL DAYS</th>
                  <th style={{ textAlign: 'center', minWidth: 100 }}>RATE %</th>
                  <th style={{ textAlign: 'center', minWidth: 90 }}>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                      Loading employee attendance summary…
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                      No attendance summary records found for this period.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, i) => {
                    const rateClass = getRateClass(r.rate);
                    return (
                      <tr key={r.teacher_id}>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                        <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.name}</td>
                        <td style={{ color: '#64748b' }}>{r.code || '—'}</td>
                        <td style={{ color: '#334155' }}>{r.department || 'General'}</td>
                        <td style={{ color: '#64748b' }}>{r.designation || 'Staff'}</td>
                        <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 600 }}>{r.present || 0}</td>
                        <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>{r.absent || 0}</td>
                        <td style={{ textAlign: 'center', color: '#d97706', fontWeight: 600 }}>{r.leave || 0}</td>
                        <td style={{ textAlign: 'center', color: '#475569' }}>{r.total || 0}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`ana-rate-tag ${rateClass}`}>
                            {fmtPct(r.rate)}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontSize: 12, fontWeight: 600 }}>
                          {r.rate == null ? (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          ) : r.rate >= 85 ? (
                            <span style={{ color: '#16a34a' }}>Good</span>
                          ) : r.rate >= 70 ? (
                            <span style={{ color: '#d97706' }}>Average</span>
                          ) : (
                            <span style={{ color: '#dc2626' }}>Poor</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeReportTab;
