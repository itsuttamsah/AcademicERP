import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Download, Printer } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import PrintLetterhead from './PrintLetterhead';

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

const fmtPct = (v) => (v == null || isNaN(v) ? '—' : `${Number(v).toFixed(1)}%`);

const getRateClass = (r) => {
  if (r == null || isNaN(r)) return '';
  if (r >= 85) return 'good';
  if (r >= 70) return 'warn';
  return 'poor';
};

const SectionRegisterTab = ({ classes, assignedSections, activeYear, schoolInfo }) => {
  const [selectedClass, setSelectedClass]     = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedMonth, setSelectedMonth]     = useState('01');
  const [students, setStudents]               = useState([]);
  const [loading, setLoading]                 = useState(false);
  const [search, setSearch]                   = useState('');
  const [fetched, setFetched]                 = useState(false);

  const classOptions = useMemo(() =>
    classes.map(c => ({ value: String(c.id), label: c.name })),
    [classes]
  );

  const sectionOptions = useMemo(() => {
    if (!selectedClass) return [];
    return assignedSections
      .filter(s => String(s.class_id) === String(selectedClass))
      .map(s => ({ value: String(s.section_id), label: s.sectionName || s.section_name }));
  }, [assignedSections, selectedClass]);

  const fetchRegister = useCallback(async () => {
    if (!selectedClass || !activeYear || !selectedMonth) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/reports/monthly-register', {
        params: {
          class_id: selectedClass,
          academic_year: activeYear,
          month: selectedMonth,
          ...(selectedSection ? { section_id: selectedSection } : {}),
        },
      });
      setStudents(data?.students || []);
      setFetched(true);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedClass, selectedSection, activeYear, selectedMonth]);

  useEffect(() => {
    if (selectedClass) {
      fetchRegister();
    } else {
      setStudents([]);
      setFetched(false);
    }
  }, [fetchRegister, selectedClass]);

  const handleReset = () => {
    setSelectedClass('');
    setSelectedSection('');
    setSelectedMonth('01');
    setSearch('');
    setStudents([]);
    setFetched(false);
  };

  const filteredStudents = useMemo(() => {
    if (!search.trim()) return students;
    const q = search.toLowerCase().trim();
    return students.filter(s =>
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.roll_no != null && String(s.roll_no).includes(q)) ||
      (s.registration_no && String(s.registration_no).toLowerCase().includes(q))
    );
  }, [students, search]);

  // Determine active days in the month (find max day present across students, default 32)
  const daysList = useMemo(() => {
    let maxDay = 31;
    students.forEach(s => {
      Object.keys(s.days || {}).forEach(d => {
        const num = Number(d);
        if (num > maxDay) maxDay = num;
      });
    });
    return Array.from({ length: Math.min(32, Math.max(30, maxDay)) }, (_, i) => i + 1);
  }, [students]);

  // Calculate daily present & absent totals across students
  const dailySummary = useMemo(() => {
    const presentCount = {};
    const absentCount = {};
    const leaveCount = {};

    daysList.forEach(d => {
      presentCount[d] = 0;
      absentCount[d] = 0;
      leaveCount[d] = 0;
    });

    filteredStudents.forEach(s => {
      daysList.forEach(d => {
        const status = s.days?.[String(d)];
        if (status === 'P') presentCount[d]++;
        else if (status === 'A') absentCount[d]++;
        else if (status === 'L') leaveCount[d]++;
      });
    });

    return { presentCount, absentCount, leaveCount };
  }, [filteredStudents, daysList]);

  // Class aggregates
  const classStats = useMemo(() => {
    let totalP = 0;
    let totalA = 0;
    let totalL = 0;
    let totalDays = 0;

    filteredStudents.forEach(s => {
      totalP += Number(s.present) || 0;
      totalA += Number(s.absent) || 0;
      totalL += Number(s.leave) || 0;
      totalDays += Number(s.total) || 0;
    });

    const avgRate = totalDays > 0 ? Number(((totalP / totalDays) * 100).toFixed(1)) : null;
    return { totalP, totalA, totalL, totalDays, avgRate };
  }, [filteredStudents]);

  const selectedClassName = classes.find(c => String(c.id) === String(selectedClass))?.name || 'Class';
  const selectedSectionName = sectionOptions.find(s => String(s.value) === String(selectedSection))?.label || 'All Sections';
  const monthLabel = BS_MONTHS.find(m => m.value === selectedMonth)?.label || 'Month';

  const exportXlsx = () => {
    if (!filteredStudents.length) return;

    // Header row
    const headers = ['Roll', 'Regd No', 'Student Name', ...daysList.map(d => `Day ${d}`), 'Total P', 'Total A', 'Total L', 'Total Days', 'Rate %'];

    const dataRows = filteredStudents.map(s => {
      const rate = s.total > 0 ? ((s.present / s.total) * 100).toFixed(1) : '—';
      return [
        s.roll_no ?? '',
        s.registration_no || '',
        s.name,
        ...daysList.map(d => s.days?.[String(d)] || '—'),
        s.present,
        s.absent,
        s.leave,
        s.total,
        rate !== '—' ? `${rate}%` : '—',
      ];
    });

    // Add daily present footer row
    dataRows.push([
      'TOTAL P', '', 'Daily Total Present',
      ...daysList.map(d => dailySummary.presentCount[d] || 0),
      classStats.totalP, classStats.totalA, classStats.totalL, classStats.totalDays,
      classStats.avgRate != null ? `${classStats.avgRate}%` : '—',
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Register');
    XLSX.writeFile(wb, `Attendance_Register_${selectedClassName}_${selectedSectionName}_${monthLabel}_${activeYear}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="attendance-report-tab-pane">
      {/* ── Printable Letterhead Header ── */}
      <PrintLetterhead
        schoolInfo={schoolInfo}
        title="STUDENT MONTHLY ATTENDANCE REGISTER"
        subtitle={`Class: ${selectedClassName} | Section: ${selectedSectionName} | Month: ${monthLabel} ${activeYear} BS`}
        signatures={['Class Teacher', 'Exam In-Charge', 'Principal']}
      />

      {/* ── Filters ── */}
      <div className="analysis-filter-bar no-print">
        <div className="analysis-filter-group">
          <label>CLASS <span className="req">*</span></label>
          <SearchableSelect
            options={classOptions}
            value={selectedClass}
            onChange={v => { setSelectedClass(v); setSelectedSection(''); }}
            placeholder="Select Class"
          />
        </div>

        <div className="analysis-filter-group">
          <label>SECTION</label>
          <SearchableSelect
            options={sectionOptions}
            value={selectedSection}
            onChange={setSelectedSection}
            placeholder="All Sections"
          />
        </div>

        <div className="analysis-filter-group" style={{ minWidth: 170 }}>
          <label>MONTH <span className="req">*</span></label>
          <SearchableSelect
            options={BS_MONTHS}
            value={selectedMonth}
            onChange={setSelectedMonth}
            placeholder="Select Month"
            hideSearch={true}
          />
        </div>

        <button
          type="button"
          className="btn-save"
          onClick={fetchRegister}
          disabled={!selectedClass || loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>

        {(selectedClass || selectedSection || selectedMonth !== '01') && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Register Metrics Summary (screen only) ── */}
      {fetched && filteredStudents.length > 0 && (
        <div className="report-summary-chips no-print" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px', marginBottom: '14px' }}>
          <div className="report-stat-chip">
            <span>Students in Register:</span> <strong>{filteredStudents.length}</strong>
          </div>
          <div className="report-stat-chip">
            <span>Month Present:</span> <strong style={{ color: '#16a34a' }}>{classStats.totalP}</strong>
          </div>
          <div className="report-stat-chip">
            <span>Month Absent:</span> <strong style={{ color: '#dc2626' }}>{classStats.totalA}</strong>
          </div>
          <div className="report-stat-chip">
            <span>Class Rate:</span> <strong style={{ color: '#0583ad' }}>{fmtPct(classStats.avgRate)}</strong>
          </div>
        </div>
      )}

      {/* ── Action Bar ── */}
      <div className="report-action-bar no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px', marginTop: '14px', flexWrap: 'wrap' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search student, roll, or regd no"
            value={search}
            onChange={e => setSearch(e.target.value)}
            disabled={students.length === 0}
          />
          <div className="tbl-search-icon"><Search size={16} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {filteredStudents.length > 0 && (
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
                <Printer size={14} /> Print Register
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Data Table (Day-by-Day Grid) ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 280px)', overflowX: 'auto', overflowY: 'auto' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0, minWidth: '1200px' }}>
            <thead>
              <tr>
                <th className="frozen-col" style={{ width: 45, textAlign: 'center', position: 'sticky', top: 0, left: 0, zIndex: 30, background: 'var(--gray-header)' }}>ROLL</th>
                <th className="frozen-col" style={{ width: 85, position: 'sticky', top: 0, left: 45, zIndex: 30, background: 'var(--gray-header)' }}>REGD NO</th>
                <th className="frozen-col" style={{ minWidth: 150, textAlign: 'left', position: 'sticky', top: 0, left: 130, zIndex: 30, background: 'var(--gray-header)', borderRight: '2px solid #cbd5e1' }}>
                  STUDENT NAME
                </th>
                {daysList.map(d => (
                  <th key={d} style={{ width: 28, minWidth: 28, maxWidth: 28, textAlign: 'center', padding: '6px 2px', fontSize: 10 }}>
                    {d}
                  </th>
                ))}
                <th style={{ textAlign: 'center', minWidth: 50, color: '#16a34a' }}>P</th>
                <th style={{ textAlign: 'center', minWidth: 50, color: '#dc2626' }}>A</th>
                <th style={{ textAlign: 'center', minWidth: 45, color: '#d97706' }}>L</th>
                <th style={{ textAlign: 'center', minWidth: 55 }}>TOTAL</th>
                <th style={{ textAlign: 'center', minWidth: 65 }}>RATE %</th>
              </tr>
            </thead>
            <tbody>
              {!selectedClass ? (
                <tr>
                  <td colSpan={3 + daysList.length + 5} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Select a class and month to generate the monthly attendance register sheet.
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={3 + daysList.length + 5} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Loading monthly register data…
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={3 + daysList.length + 5} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                    {search ? 'No students match your search filter.' : 'No attendance recorded for this class/section in the selected month.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map(s => {
                  const rate = s.total > 0 ? (s.present / s.total) * 100 : null;
                  return (
                    <tr key={s.student_id}>
                      <td style={{ textAlign: 'center', fontWeight: 600, color: '#475569', position: 'sticky', left: 0, zIndex: 2, background: '#fff' }}>
                        {s.roll_no ?? '—'}
                      </td>
                      <td style={{ color: '#64748b', fontSize: 12, position: 'sticky', left: 45, zIndex: 2, background: '#fff', whiteSpace: 'nowrap' }}>
                        {s.registration_no || '—'}
                      </td>
                      <td style={{ fontWeight: 600, color: '#1e293b', position: 'sticky', left: 130, zIndex: 2, background: '#fff', borderRight: '2px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                        {s.name}
                      </td>
                      {daysList.map(d => {
                        const status = s.days?.[String(d)];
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
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#16a34a' }}>{s.present}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#dc2626' }}>{s.absent}</td>
                      <td style={{ textAlign: 'center', fontWeight: 600, color: '#d97706' }}>{s.leave}</td>
                      <td style={{ textAlign: 'center', color: '#475569' }}>{s.total}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`ana-rate-tag ${getRateClass(rate)}`}>
                          {fmtPct(rate)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredStudents.length > 0 && (
              <tfoot>
                <tr>
                  <th style={{ textAlign: 'center', position: 'sticky', left: 0, zIndex: 3, background: 'var(--gray-header)' }}>P</th>
                  <th style={{ position: 'sticky', left: 45, zIndex: 3, background: 'var(--gray-header)' }}>—</th>
                  <th style={{ textAlign: 'left', position: 'sticky', left: 130, zIndex: 3, background: 'var(--gray-header)', borderRight: '2px solid #cbd5e1' }}>
                    DAILY TOTAL PRESENT
                  </th>
                  {daysList.map(d => (
                    <th key={d} style={{ textAlign: 'center', padding: '6px 2px', color: '#16a34a', fontSize: 11 }}>
                      {dailySummary.presentCount[d] || 0}
                    </th>
                  ))}
                  <th style={{ textAlign: 'center', color: '#16a34a' }}>{classStats.totalP}</th>
                  <th style={{ textAlign: 'center', color: '#dc2626' }}>{classStats.totalA}</th>
                  <th style={{ textAlign: 'center', color: '#d97706' }}>{classStats.totalL}</th>
                  <th style={{ textAlign: 'center' }}>{classStats.totalDays}</th>
                  <th style={{ textAlign: 'center', color: '#0583ad' }}>{fmtPct(classStats.avgRate)}</th>
                </tr>
                <tr>
                  <th style={{ textAlign: 'center', position: 'sticky', left: 0, zIndex: 3, background: 'var(--gray-header)' }}>A</th>
                  <th style={{ position: 'sticky', left: 45, zIndex: 3, background: 'var(--gray-header)' }}>—</th>
                  <th style={{ textAlign: 'left', position: 'sticky', left: 130, zIndex: 3, background: 'var(--gray-header)', borderRight: '2px solid #cbd5e1' }}>
                    DAILY TOTAL ABSENT
                  </th>
                  {daysList.map(d => (
                    <th key={d} style={{ textAlign: 'center', padding: '6px 2px', color: '#dc2626', fontSize: 11 }}>
                      {dailySummary.absentCount[d] || 0}
                    </th>
                  ))}
                  <th colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                    Class Size: {filteredStudents.length} Students
                  </th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default SectionRegisterTab;
