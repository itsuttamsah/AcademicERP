import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Download, Printer, User, Phone, BookOpen, AlertCircle } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import PrintLetterhead from './PrintLetterhead';

const MONTH_NAMES = {
  '01': 'Baishakh', '02': 'Jestha', '03': 'Ashadh', '04': 'Shrawan', '05': 'Bhadra', '06': 'Ashwin',
  '07': 'Kartik',   '08': 'Mangsir', '09': 'Poush',  '10': 'Magh',   '11': 'Falgun',  '12': 'Chaitra',
};

const BS_MONTH_OPTIONS = [
  { value: '', label: 'All Months (Full Year)' },
  ...Object.entries(MONTH_NAMES).map(([val, label]) => ({ value: val, label })),
];

const fmtPct = (v) => (v == null || isNaN(v) ? '—' : `${Number(v).toFixed(1)}%`);

const getRateClass = (r) => {
  if (r == null || isNaN(r)) return '';
  if (r >= 85) return 'good';
  if (r >= 70) return 'warn';
  return 'poor';
};

const StudentStatementTab = ({ classes, assignedSections, students, activeYear, schoolInfo }) => {
  const [selectedClass, setSelectedClass]     = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedMonth, setSelectedMonth]     = useState('');
  const [reportData, setReportData]           = useState(null);
  const [loading, setLoading]                 = useState(false);
  const [fetched, setFetched]                 = useState(false);

  // Class options
  const classOptions = useMemo(() =>
    classes.map(c => ({ value: String(c.id), label: c.name })),
    [classes]
  );

  // Section options
  const sectionOptions = useMemo(() => {
    if (!selectedClass) return [];
    return assignedSections
      .filter(s => String(s.class_id) === String(selectedClass))
      .map(s => ({ value: String(s.section_id), label: s.sectionName || s.section_name }));
  }, [assignedSections, selectedClass]);

  // Student options filtered by Class & Section
  const studentOptions = useMemo(() => {
    if (!selectedClass) return [];
    return students
      .filter(s => {
        const matchesClass = String(s.class_id) === String(selectedClass);
        if (!selectedSection) return matchesClass;
        return matchesClass && String(s.section_id) === String(selectedSection);
      })
      .map(s => {
        const name = [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ');
        const roll = s.roll_no ? `(Roll: ${s.roll_no})` : '';
        const reg = s.registration_no ? `[${s.registration_no}]` : '';
        return {
          value: String(s.id),
          label: `${name} ${roll} ${reg}`.trim(),
        };
      });
  }, [students, selectedClass, selectedSection]);

  const fetchStatement = useCallback(async () => {
    if (!selectedStudent || !activeYear) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/reports/student-statement', {
        params: {
          student_id: selectedStudent,
          academic_year: activeYear,
          ...(selectedMonth ? { month: selectedMonth } : {}),
        },
      });
      setReportData(data);
      setFetched(true);
    } catch {
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStudent, activeYear, selectedMonth]);

  useEffect(() => {
    if (selectedStudent) {
      fetchStatement();
    } else {
      setReportData(null);
      setFetched(false);
    }
  }, [fetchStatement, selectedStudent]);

  const handleReset = () => {
    setSelectedClass('');
    setSelectedSection('');
    setSelectedStudent('');
    setSelectedMonth('');
    setReportData(null);
    setFetched(false);
  };

  const exportXlsx = () => {
    if (!reportData) return;
    const { student, overall, monthly, absence_logs } = reportData;

    const wb = XLSX.utils.book_new();

    // Sheet 1: Monthly Summary
    const summaryData = [
      ['STUDENT ATTENDANCE STATEMENT', ''],
      ['Student Name', student.name],
      ['Roll No', student.roll_no || '—'],
      ['Registration No', student.registration_no || '—'],
      ['Class & Section', `${student.class_name || ''} - ${student.section_name || ''}`],
      ['Academic Year', activeYear],
      ['Total Present Days', overall.present],
      ['Total Absent Days', overall.absent],
      ['Total Leave Days', overall.leave],
      ['Total Recorded Days', overall.total],
      ['Overall Attendance %', overall.rate != null ? `${overall.rate}%` : '—'],
      [],
      ['MONTHLY BREAKDOWN', '', '', '', ''],
      ['Month', 'Present', 'Absent', 'Leave', 'Total Days', 'Rate %'],
      ...monthly.map(m => [
        MONTH_NAMES[m.month_no] || m.month_no,
        m.present,
        m.absent,
        m.leave,
        m.total,
        m.rate != null ? `${m.rate}%` : '—',
      ]),
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Attendance Summary');

    // Sheet 2: Absence Log
    if (absence_logs && absence_logs.length > 0) {
      const logHeaders = ['Date (BS)', 'Day of Week', 'Status', 'Remarks'];
      const logRows = absence_logs.map(log => [
        log.attendance_date,
        log.day_name || '—',
        log.status === 'A' ? 'Absent' : 'Leave',
        log.remarks || '—',
      ]);
      const wsLogs = XLSX.utils.aoa_to_sheet([logHeaders, ...logRows]);
      XLSX.utils.book_append_sheet(wb, wsLogs, 'Absence & Leave Log');
    }

    XLSX.writeFile(wb, `Attendance_Statement_${student.name.replace(/\s+/g, '_')}_${activeYear}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  const student = reportData?.student;
  const overall = reportData?.overall;
  const monthly = reportData?.monthly || [];
  const absenceLogs = reportData?.absence_logs || [];

  return (
    <div className="attendance-report-tab-pane">
      {/* ── Printable Letterhead ── */}
      {student && (
        <PrintLetterhead
          schoolInfo={schoolInfo}
          title="STUDENT ATTENDANCE STATEMENT"
          subtitle={`Student: ${student.name} (Roll: ${student.roll_no || '—'} | Reg: ${student.registration_no || '—'}) | Class: ${student.class_name} ${student.section_name || ''} | Year: ${activeYear} BS`}
          signatures={['Class Teacher', 'Exam Controller', 'Principal']}
        />
      )}

      {/* ── Filters ── */}
      <div className="analysis-filter-bar no-print">
        <div className="analysis-filter-group">
          <label>CLASS <span className="req">*</span></label>
          <SearchableSelect
            options={classOptions}
            value={selectedClass}
            onChange={v => { setSelectedClass(v); setSelectedSection(''); setSelectedStudent(''); }}
            placeholder="Select Class"
          />
        </div>

        <div className="analysis-filter-group">
          <label>SECTION</label>
          <SearchableSelect
            options={sectionOptions}
            value={selectedSection}
            onChange={v => { setSelectedSection(v); setSelectedStudent(''); }}
            placeholder="All Sections"
          />
        </div>

        <div className="analysis-filter-group" style={{ minWidth: 240 }}>
          <label>STUDENT <span className="req">*</span></label>
          <SearchableSelect
            options={studentOptions}
            value={selectedStudent}
            onChange={setSelectedStudent}
            placeholder={selectedClass ? "Select Student" : "Select Class First"}
            disabled={!selectedClass}
          />
        </div>

        <div className="analysis-filter-group" style={{ minWidth: 170 }}>
          <label>PERIOD / MONTH</label>
          <SearchableSelect
            options={BS_MONTH_OPTIONS}
            value={selectedMonth}
            onChange={setSelectedMonth}
            placeholder="All Months (Full Year)"
            hideSearch={true}
          />
        </div>

        <button
          type="button"
          className="btn-save"
          onClick={fetchStatement}
          disabled={!selectedStudent || loading}
        >
          {loading ? 'Loading…' : 'Generate'}
        </button>

        {(selectedClass || selectedStudent || selectedMonth) && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Content View ── */}
      {!selectedStudent ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          Select a student from the filter above to generate their detailed attendance statement.
        </div>
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
          Loading student attendance statement…
        </div>
      ) : !reportData ? (
        <div style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
          No attendance records found for this student in academic year {activeYear}.
        </div>
      ) : (
        <div style={{ marginTop: '16px' }}>
          {/* ── Student Profile Header Banner ── */}
          <div style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '4px',
            padding: '12px 16px',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b' }}>
                {student.name}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <span><strong>Roll No:</strong> {student.roll_no || '—'}</span>
                <span><strong>Regd No:</strong> {student.registration_no || '—'}</span>
                <span><strong>Class:</strong> {student.class_name} {student.section_name ? `(${student.section_name})` : ''}</span>
                {student.guardian_name && <span><strong>Guardian:</strong> {student.guardian_name}</span>}
                {student.guardian_contact && <span><strong>Contact:</strong> {student.guardian_contact}</span>}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }} className="no-print">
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
                <Printer size={14} /> Print Statement
              </button>
            </div>
          </div>

          {/* ── Overall Metric Chips ── */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <div className="report-stat-chip">
              <span>Total Recorded Days:</span> <strong>{overall.total}</strong>
            </div>
            <div className="report-stat-chip">
              <span>Total Present:</span> <strong style={{ color: '#16a34a' }}>{overall.present}</strong>
            </div>
            <div className="report-stat-chip">
              <span>Total Absent:</span> <strong style={{ color: '#dc2626' }}>{overall.absent}</strong>
            </div>
            <div className="report-stat-chip">
              <span>Total Leave:</span> <strong style={{ color: '#d97706' }}>{overall.leave}</strong>
            </div>
            <div className="report-stat-chip">
              <span>Overall Rate:</span> <strong style={{ color: '#0583ad' }}>{fmtPct(overall.rate)}</strong>
            </div>
          </div>

          {/* ── Monthly Breakdown Table ── */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 8 }}>
              MONTH-BY-MONTH ATTENDANCE SUMMARY
            </div>
            <div className="data-table-wrap">
              <div className="data-table-container">
                <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                      <th style={{ textAlign: 'left', minWidth: 140 }}>MONTH</th>
                      <th style={{ textAlign: 'center', minWidth: 90 }}>PRESENT</th>
                      <th style={{ textAlign: 'center', minWidth: 90 }}>ABSENT</th>
                      <th style={{ textAlign: 'center', minWidth: 90 }}>LEAVE</th>
                      <th style={{ textAlign: 'center', minWidth: 100 }}>TOTAL DAYS</th>
                      <th style={{ textAlign: 'center', minWidth: 100 }}>RATE %</th>
                      <th style={{ textAlign: 'center', minWidth: 100 }}>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthly.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                          No monthly records logged for this period.
                        </td>
                      </tr>
                    ) : (
                      monthly.map((m, i) => (
                        <tr key={m.month_no}>
                          <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>{MONTH_NAMES[m.month_no] || m.month_no}</td>
                          <td style={{ textAlign: 'center', color: '#16a34a', fontWeight: 600 }}>{m.present}</td>
                          <td style={{ textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>{m.absent}</td>
                          <td style={{ textAlign: 'center', color: '#d97706', fontWeight: 600 }}>{m.leave}</td>
                          <td style={{ textAlign: 'center', color: '#475569' }}>{m.total}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={`ana-rate-tag ${getRateClass(m.rate)}`}>
                              {fmtPct(m.rate)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center', fontSize: 12, fontWeight: 600 }}>
                            {m.rate == null ? (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            ) : m.rate >= 85 ? (
                              <span style={{ color: '#16a34a' }}>Good</span>
                            ) : m.rate >= 70 ? (
                              <span style={{ color: '#d97706' }}>Average</span>
                            ) : (
                              <span style={{ color: '#dc2626' }}>Poor</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {monthly.length > 0 && (
                    <tfoot>
                      <tr>
                        <th style={{ textAlign: 'center' }}>TOTAL</th>
                        <th style={{ textAlign: 'left' }}>Full Period</th>
                        <th style={{ textAlign: 'center', color: '#16a34a' }}>{overall.present}</th>
                        <th style={{ textAlign: 'center', color: '#dc2626' }}>{overall.absent}</th>
                        <th style={{ textAlign: 'center', color: '#d97706' }}>{overall.leave}</th>
                        <th style={{ textAlign: 'center' }}>{overall.total}</th>
                        <th style={{ textAlign: 'center', color: '#0583ad' }}>{fmtPct(overall.rate)}</th>
                        <th style={{ textAlign: 'center' }}>—</th>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>

          {/* ── Chronological Absence & Leave Log Table ── */}
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b', marginBottom: 8, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>DETAILED ABSENCE &amp; LEAVE LOG</span>
              <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '400' }}>
                ({absenceLogs.length} instance{absenceLogs.length !== 1 ? 's' : ''})
              </span>
            </div>
            <div className="data-table-wrap">
              <div className="data-table-container" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                      <th style={{ width: 120 }}>DATE (BS)</th>
                      <th style={{ width: 110 }}>DAY OF WEEK</th>
                      <th style={{ width: 100, textAlign: 'center' }}>STATUS</th>
                      <th style={{ textAlign: 'left' }}>REMARKS / REASON</th>
                    </tr>
                  </thead>
                  <tbody>
                    {absenceLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: '#16a34a', fontWeight: '500' }}>
                          ✓ Perfect attendance record! No absences or leaves logged for this student.
                        </td>
                      </tr>
                    ) : (
                      absenceLogs.map((log, i) => (
                        <tr key={i} className={log.status === 'A' ? 'ana-row-critical' : 'ana-row-warning'}>
                          <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>{log.attendance_date}</td>
                          <td style={{ color: '#475569' }}>{log.day_name || '—'}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '700',
                              backgroundColor: log.status === 'A' ? '#fee2e2' : '#fef9c3',
                              color: log.status === 'A' ? '#dc2626' : '#a16207',
                            }}>
                              {log.status === 'A' ? 'ABSENT' : 'LEAVE'}
                            </span>
                          </td>
                          <td style={{ color: '#334155' }}>
                            {log.remarks || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No remarks recorded</span>}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentStatementTab;
