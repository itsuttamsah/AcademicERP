import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Download, Printer } from 'lucide-react';
import * as XLSX from '@e965/xlsx';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import PrintLetterhead from './PrintLetterhead';

const BS_MONTHS = [
  { value: '', label: 'Full Academic Year' },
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

const ClassSummaryTab = ({ classes, activeYear, schoolInfo }) => {
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [rows, setRows]                   = useState([]);
  const [loading, setLoading]             = useState(false);
  const [search, setSearch]               = useState('');

  const classOptions = useMemo(() => [
    { value: '', label: 'All Classes' },
    ...classes.map(c => ({ value: String(c.id), label: c.name })),
  ], [classes]);

  const fetchSummary = useCallback(async () => {
    if (!activeYear) return;
    setLoading(true);
    try {
      const data = await apiClient.get('/api/attendance/reports/class-summary', {
        params: {
          academic_year: activeYear,
          ...(selectedClass ? { class_id: selectedClass } : {}),
          ...(selectedMonth ? { month: selectedMonth } : {}),
        },
      });
      setRows(data || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeYear, selectedClass, selectedMonth]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleReset = () => {
    setSelectedClass('');
    setSelectedMonth('');
    setSearch('');
  };

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase().trim();
    return rows.filter(r =>
      (r.class_name && r.class_name.toLowerCase().includes(q)) ||
      (r.section_name && r.section_name.toLowerCase().includes(q))
    );
  }, [rows, search]);

  // Aggregate calculations
  const totals = useMemo(() => {
    let enrolled = 0;
    let present = 0;
    let absent = 0;
    let leave = 0;
    let totalDays = 0;

    filteredRows.forEach(r => {
      enrolled += Number(r.student_count) || 0;
      present += Number(r.present) || 0;
      absent += Number(r.absent) || 0;
      leave += Number(r.leave) || 0;
      totalDays += Number(r.total) || 0;
    });

    const avgRate = totalDays > 0 ? Number(((present / totalDays) * 100).toFixed(1)) : null;
    return { enrolled, present, absent, leave, totalDays, avgRate };
  }, [filteredRows]);

  const exportXlsx = () => {
    if (!filteredRows.length) return;
    const monthLabel = BS_MONTHS.find(m => m.value === selectedMonth)?.label || 'Full Year';
    const data = filteredRows.map((r, i) => ({
      'S.N': i + 1,
      Class: r.class_name,
      Section: r.section_name || '—',
      'Enrolled Students': r.student_count || 0,
      'Total Present': r.present || 0,
      'Total Absent': r.absent || 0,
      'Total Leave': r.leave || 0,
      'Total Days Recorded': r.total || 0,
      'Attendance Rate %': r.rate != null ? `${r.rate}%` : '—',
    }));

    // Add totals row
    data.push({
      'S.N': 'TOTAL',
      Class: 'All Classes',
      Section: '—',
      'Enrolled Students': totals.enrolled,
      'Total Present': totals.present,
      'Total Absent': totals.absent,
      'Total Leave': totals.leave,
      'Total Days Recorded': totals.totalDays,
      'Attendance Rate %': totals.avgRate != null ? `${totals.avgRate}%` : '—',
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Class Summary');
    XLSX.writeFile(wb, `Class_Attendance_Summary_${activeYear}_${monthLabel}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  const monthName = BS_MONTHS.find(m => m.value === selectedMonth)?.label || 'Academic Year';

  return (
    <div className="attendance-report-tab-pane">
      {/* ── Printable Letterhead Header (visible on print only) ── */}
      <PrintLetterhead
        schoolInfo={schoolInfo}
        title="CLASS-WISE ATTENDANCE SUMMARY REPORT"
        subtitle={`Academic Year: ${activeYear} | Period: ${monthName}`}
        signatures={['Prepared By', 'Checked By', 'Principal']}
      />

      {/* ── Filters (screen only) ── */}
      <div className="analysis-filter-bar no-print">
        <div className="analysis-filter-group">
          <label>CLASS</label>
          <SearchableSelect
            options={classOptions}
            value={selectedClass}
            onChange={setSelectedClass}
            placeholder="All Classes"
          />
        </div>

        <div className="analysis-filter-group" style={{ minWidth: 180 }}>
          <label>MONTH / PERIOD</label>
          <SearchableSelect
            options={BS_MONTHS}
            value={selectedMonth}
            onChange={setSelectedMonth}
            placeholder="Full Academic Year"
            hideSearch={true}
          />
        </div>

        <button
          type="button"
          className="btn-save"
          onClick={fetchSummary}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Apply'}
        </button>

        {(selectedClass || selectedMonth) && (
          <button type="button" className="btn-reset" onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      {/* ── Metric Summary Bar (screen only) ── */}
      <div className="report-summary-chips no-print" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px', marginBottom: '14px' }}>
        <div className="report-stat-chip">
          <span>Total Classes:</span> <strong>{filteredRows.length}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Enrolled Students:</span> <strong>{totals.enrolled}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Total Present:</span> <strong style={{ color: '#16a34a' }}>{totals.present}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Total Absent:</span> <strong style={{ color: '#dc2626' }}>{totals.absent}</strong>
        </div>
        <div className="report-stat-chip">
          <span>Average Attendance:</span> <strong style={{ color: '#0583ad' }}>{fmtPct(totals.avgRate)}</strong>
        </div>
      </div>

      {/* ── Action Bar (Search + Export Buttons) ── */}
      <div className="report-action-bar no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by class or section"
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
                <Printer size={14} /> Print / PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Data Table ── */}
      <div className="data-table-wrap">
        <div className="data-table-container" style={{ maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
          <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>S.N</th>
                <th style={{ textAlign: 'left', minWidth: 140 }}>CLASS NAME</th>
                <th style={{ minWidth: 100 }}>SECTION</th>
                <th style={{ textAlign: 'center', minWidth: 110 }}>STUDENTS</th>
                <th style={{ textAlign: 'center', minWidth: 100 }}>TOTAL PRESENT</th>
                <th style={{ textAlign: 'center', minWidth: 100 }}>TOTAL ABSENT</th>
                <th style={{ textAlign: 'center', minWidth: 90 }}>LEAVE</th>
                <th style={{ textAlign: 'center', minWidth: 110 }}>RECORDED DAYS</th>
                <th style={{ textAlign: 'center', minWidth: 100 }}>RATE %</th>
                <th style={{ textAlign: 'center', minWidth: 90 }}>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                    Loading class attendance summary…
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                    {search ? 'No classes match your search query.' : 'No attendance data found for the selected period.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((r, i) => {
                  const rateClass = getRateClass(r.rate);
                  return (
                    <tr key={`${r.class_id}-${r.section_id || 'null'}`}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
                      <td style={{ fontWeight: 600, color: '#1e293b' }}>{r.class_name}</td>
                      <td style={{ color: '#64748b' }}>{r.section_name || '—'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 600, color: '#334155' }}>{r.student_count || 0}</td>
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
            {filteredRows.length > 0 && (
              <tfoot>
                <tr>
                  <th style={{ textAlign: 'center' }}>TOTAL</th>
                  <th style={{ textAlign: 'left' }}>{filteredRows.length} Classes</th>
                  <th style={{ textAlign: 'center' }}>—</th>
                  <th style={{ textAlign: 'center' }}>{totals.enrolled}</th>
                  <th style={{ textAlign: 'center', color: '#16a34a' }}>{totals.present}</th>
                  <th style={{ textAlign: 'center', color: '#dc2626' }}>{totals.absent}</th>
                  <th style={{ textAlign: 'center', color: '#d97706' }}>{totals.leave}</th>
                  <th style={{ textAlign: 'center' }}>{totals.totalDays}</th>
                  <th style={{ textAlign: 'center', color: '#0583ad' }}>{fmtPct(totals.avgRate)}</th>
                  <th style={{ textAlign: 'center' }}>—</th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default ClassSummaryTab;
