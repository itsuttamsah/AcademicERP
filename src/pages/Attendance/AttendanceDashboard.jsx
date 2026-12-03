import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart2, RefreshCw, X, TrendingUp, Users, CheckCircle, XCircle,
  ChevronRight, Calendar, AlertCircle, Layers, Clock, BookOpen,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import './AttendanceDashboard.css';

/* ─── helpers ────────────────────────────────────────────────────────────── */
const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

const MONTH_NAMES = [
  '', 'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

const fmtPct = (v) => (v === null || v === undefined ? '—' : `${Number(v).toFixed(1)}%`);

const statusColor = (rate) => {
  if (rate === null || rate === undefined) return '#94a3b8';
  if (rate >= 85) return '#10b981';
  if (rate >= 70) return '#f59e0b';
  return '#ef4444';
};

/* ─── KPI Card ───────────────────────────────────────────────────────────── */
const KpiCard = ({ icon: Icon, label, value, sub, color, delay }) => (
  <div className="atd-kpi-card" style={{ '--delay': `${delay}ms`, '--accent': color }}>
    <div className="atd-kpi-icon" style={{ background: `${color}22`, color }}>
      <Icon size={22} />
    </div>
    <div className="atd-kpi-body">
      <span className="atd-kpi-value">{value}</span>
      <span className="atd-kpi-label">{label}</span>
      {sub && <span className="atd-kpi-sub">{sub}</span>}
    </div>
    <div className="atd-kpi-bar" style={{ background: `${color}22` }}>
      <div className="atd-kpi-bar-fill" style={{ background: color }} />
    </div>
  </div>
);

/* ─── Class Card ─────────────────────────────────────────────────────────── */
const ClassCard = ({ cls, onClick }) => {
  const rate = cls.rate !== undefined ? cls.rate : (cls.total ? (cls.present / cls.total) * 100 : null);
  const color = statusColor(rate);
  return (
    <div className="atd-class-card" onClick={() => onClick(cls)} title="Click for details">
      <div className="atd-class-card-header">
        <span className="atd-class-name">{cls.className}</span>
        <ChevronRight size={15} className="atd-card-arrow" />
      </div>

      {/* SVG progress ring */}
      <div className="atd-ring-wrap">
        <svg viewBox="0 0 60 60" className="atd-ring-svg">
          <circle cx="30" cy="30" r="24" fill="none" stroke="#e2e8f0" strokeWidth="5" />
          <circle
            cx="30" cy="30" r="24"
            fill="none" stroke={color} strokeWidth="5"
            strokeDasharray={`${2 * Math.PI * 24}`}
            strokeDashoffset={rate !== null ? `${2 * Math.PI * 24 * (1 - rate / 100)}` : `${2 * Math.PI * 24}`}
            strokeLinecap="round"
            style={{ transform: 'rotate(-90deg)', transformOrigin: 'center', transition: 'stroke-dashoffset 0.8s ease' }}
          />
        </svg>
        <span className="atd-ring-pct" style={{ color }}>{rate !== null ? fmtPct(rate) : '—'}</span>
      </div>

      <div className="atd-class-stats">
        <div className="atd-stat">
          <span className="atd-stat-dot" style={{ background: '#10b981' }} />
          <span>{cls.present ?? 0}</span>
        </div>
        <div className="atd-stat">
          <span className="atd-stat-dot" style={{ background: '#ef4444' }} />
          <span>{cls.absent ?? 0}</span>
        </div>
        <div className="atd-stat">
          <Users size={11} />
          <span>{cls.total ?? 0}</span>
        </div>
      </div>

      <div className="atd-mini-bar">
        {cls.total > 0 && (
          <>
            <div style={{ width: `${(cls.present / cls.total) * 100}%`, background: '#10b981' }} />
            <div style={{ width: `${(cls.absent  / cls.total) * 100}%`, background: '#ef4444' }} />
          </>
        )}
      </div>
    </div>
  );
};

/* ─── Class Detail Drawer ────────────────────────────────────────────────── */
const ClassDetailDrawer = ({ cls, selectedDate, activeYear, onClose }) => {
  const [tab, setTab]       = useState('table');
  const [detail, setDetail] = useState({});
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    if (!cls) return;
    setLoading(true);
    apiClient.get('/api/attendance/class-detail', {
      params: {
        class_id: cls.classId,
        academic_year: activeYear,
        ...(selectedDate ? { start_date: selectedDate, end_date: selectedDate } : {}),
      },
    })
      .then(data => {
        setDetail(data);
        setStudents(Object.entries(data).map(([sid, info]) => ({
          studentId: sid,
          present: info.aggregates?.present ?? 0,
          absent:  info.aggregates?.absent  ?? 0,
          leave:   info.aggregates?.leave   ?? 0,
          total:   info.aggregates?.total   ?? 0,
        })));
      })
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [cls, selectedDate, activeYear]);

  const chartData = useMemo(() => {
    const dateMap = {};
    Object.values(detail).forEach(info => {
      Object.entries(info.dates || {}).forEach(([date, d]) => {
        if (!dateMap[date]) dateMap[date] = { date, present: 0, absent: 0, leave: 0 };
        if (d.status === 'P') dateMap[date].present++;
        else if (d.status === 'A') dateMap[date].absent++;
        else if (d.status === 'L') dateMap[date].leave++;
      });
    });
    return Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));
  }, [detail]);

  if (!cls) return null;

  return (
    <div className="atd-drawer-overlay" onClick={onClose}>
      <div className="atd-drawer" onClick={e => e.stopPropagation()}>
        <div className="atd-drawer-header">
          <div>
            <h3>{cls.className}</h3>
            <span className="atd-drawer-sub">{selectedDate ? `Date: ${selectedDate}` : activeYear}</span>
          </div>
          <button className="atd-drawer-close" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="atd-drawer-summary">
          {[
            { label: 'Rate',    value: fmtPct(cls.rate ?? (cls.total ? cls.present/cls.total*100 : null)), color: statusColor(cls.rate) },
            { label: 'Present', value: cls.present ?? 0, color: '#10b981' },
            { label: 'Absent',  value: cls.absent  ?? 0, color: '#ef4444' },
            { label: 'Total',   value: cls.total   ?? 0, color: '#6366f1' },
          ].map(s => (
            <div key={s.label} className="atd-drawer-stat">
              <span style={{ color: s.color, fontWeight: 700, fontSize: 20 }}>{s.value}</span>
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        <div className="atd-drawer-tabs">
          <button className={tab === 'table' ? 'active' : ''} onClick={() => setTab('table')}>Table</button>
          <button className={tab === 'chart' ? 'active' : ''} onClick={() => setTab('chart')}>Chart</button>
        </div>

        <div className="atd-drawer-body">
          {loading ? (
            <div className="atd-drawer-loading"><div className="atd-spinner" /><span>Loading…</span></div>
          ) : tab === 'table' ? (
            <div className="data-table-wrap" style={{ marginTop: 0 }}>
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Student ID</th>
                      <th style={{ textAlign: 'center' }}>P</th>
                      <th style={{ textAlign: 'center' }}>A</th>
                      <th style={{ textAlign: 'center' }}>L</th>
                      <th style={{ textAlign: 'center' }}>Total</th>
                      <th style={{ textAlign: 'center' }}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.length === 0
                      ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>No records.</td></tr>
                      : students.map(s => {
                          const r = s.total ? (s.present / s.total) * 100 : null;
                          return (
                            <tr key={s.studentId}>
                              <td>{s.studentId}</td>
                              <td style={{ textAlign: 'center', color: '#10b981', fontWeight: 600 }}>{s.present}</td>
                              <td style={{ textAlign: 'center', color: '#ef4444', fontWeight: 600 }}>{s.absent}</td>
                              <td style={{ textAlign: 'center', color: '#f59e0b', fontWeight: 600 }}>{s.leave}</td>
                              <td style={{ textAlign: 'center' }}>{s.total}</td>
                              <td style={{ textAlign: 'center', fontWeight: 700, color: statusColor(r) }}>{fmtPct(r)}</td>
                            </tr>
                          );
                        })
                    }
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            chartData.length === 0
              ? <div style={{ textAlign: 'center', padding: 48, color: '#94a3b8' }}>No data.</div>
              : <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} angle={-40} textAnchor="end" />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="present" stackId="a" fill="#10b981" name="Present" />
                    <Bar dataKey="absent"  stackId="a" fill="#ef4444" name="Absent" />
                    <Bar dataKey="leave"   stackId="a" fill="#f59e0b" name="Leave" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN DASHBOARD
═══════════════════════════════════════════════════════════════════════════ */
const AttendanceDashboard = () => {
  const { activeYear, academicYears } = useSchedule();

  const [selectedDate, setSelectedDate] = useState(() => getTodayBs());
  const [dayData,  setDayData]  = useState(null);
  const [yearData, setYearData] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [drawerClass, setDrawerClass] = useState(null);

  // Derive academic year from date (month ≥ 1 → same year; here we use activeYear from context)
  const academicYear = activeYear || (academicYears[0]?.year_name ?? '');

  /* ── Fetch daily data ─────────────────────────────────────── */
  const fetchDay = useCallback(async (date) => {
    if (!date) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.get('/api/attendance/dashboard-date', {
        params: { date, ...(academicYear ? { academic_year: academicYear } : {}) },
      });
      setDayData(data);
    } catch {
      setError('Could not load data for this date. Please try again.');
      setDayData(null);
    } finally {
      setLoading(false);
    }
  }, [academicYear]);

  /* ── Fetch yearly trend (background) ─────────────────────── */
  const fetchYear = useCallback(async (year) => {
    if (!year) return;
    try {
      const data = await apiClient.get('/api/attendance/dashboard-summary', { params: { academic_year: year } });
      setYearData(data);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { fetchDay(selectedDate); }, [selectedDate, fetchDay]);
  useEffect(() => { fetchYear(academicYear); }, [academicYear, fetchYear]);

  /* ── Monthly trend ────────────────────────────────────────── */
  const trendData = useMemo(
    () => (yearData?.trend ?? []).map(t => ({
      ...t,
      monthName: MONTH_NAMES[parseInt(t.month, 10)] || t.month,
    })),
    [yearData]
  );

  /* ── KPI values ───────────────────────────────────────────── */
  const totalPresent  = dayData?.totalPresent  ?? 0;
  const totalAbsent   = dayData?.totalAbsent   ?? 0;
  const totalLeave    = dayData?.totalLeave    ?? 0;
  const totalStudents = dayData?.totalStudents ?? 0;
  const dayRate       = totalStudents ? (totalPresent / totalStudents) * 100 : null;

  const classStats    = dayData?.classStats  ?? [];
  const bulkStats     = dayData?.bulkStats   ?? [];

  const bulkTotals = useMemo(() => {
    let total = 0;
    let present = 0;
    let absent = 0;
    bulkStats.forEach(b => {
      total += (b.total ?? 0);
      present += (b.present ?? 0);
      absent += (b.absent ?? 0);
    });
    const rate = total ? (present / total) * 100 : null;
    return { total, present, absent, rate };
  }, [bulkStats]);

  const isToday = selectedDate === getTodayBs();

  return (
    <div className="atd-root">

      {/* ── HEADER ───────────────────────────────────────────── */}
      <div className="atd-header">
        <div className="atd-header-left">
          <div className="atd-header-icon"><BarChart2 size={20} /></div>
          <div>
            <h1 className="atd-title">Attendance Dashboard</h1>
            <p className="atd-sub">
              {isToday ? 'Today\'s attendance overview' : `Attendance for ${selectedDate}`}
            </p>
          </div>
        </div>

        <div className="atd-header-right">
          {/* Date picker */}
          <div className="atd-date-picker-wrap">
            <NepaliDatePicker
              value={selectedDate}
              onChange={val => val && setSelectedDate(val)}
              placeholder="Select date"
            />
          </div>

          {/* Today shortcut */}
          {!isToday && (
            <button
              className="atd-today-btn"
              onClick={() => setSelectedDate(getTodayBs())}
              title="Go to today"
            >
              <Clock size={13} /> Today
            </button>
          )}

          {/* Refresh */}
          <button
            className="atd-refresh-btn"
            onClick={() => fetchDay(selectedDate)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin-anim' : ''} />
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* ── ERROR ────────────────────────────────────────────── */}
      {error && (
        <div className="atd-error-banner"><AlertCircle size={16} />{error}</div>
      )}

      {/* ── DATE BADGE ───────────────────────────────────────── */}
      <div className="atd-date-badge">
        <Calendar size={13} />
        <span>{isToday ? 'Today — ' : ''}{selectedDate}</span>
        {academicYear && <span className="atd-date-badge-year">Academic Year: {academicYear}</span>}
      </div>

      {/* ── BULK CLASS ATTENDANCE (TOP) ───────────────────────── */}
      <div className="atd-section-card">
        <div className="atd-section-title">
          <BookOpen size={16} />
          Bulk Class Attendance — {selectedDate}
          <span className="atd-section-badge">{bulkStats.length} entries</span>
        </div>

        {/* Bulk KPI Strip */}
        <div className="atd-kpi-strip">
          <KpiCard
            icon={TrendingUp}
            label="Attendance Rate"
            value={loading ? '…' : fmtPct(bulkTotals.rate)}
            sub="Bulk Present Rate"
            color={statusColor(bulkTotals.rate)}
            delay={0}
          />
          <KpiCard
            icon={CheckCircle}
            label="Present"
            value={loading ? '…' : bulkTotals.present.toLocaleString()}
            sub="Total present in bulk"
            color="#10b981"
            delay={80}
          />
          <KpiCard
            icon={XCircle}
            label="Absent"
            value={loading ? '…' : bulkTotals.absent.toLocaleString()}
            sub="Total absent in bulk"
            color="#ef4444"
            delay={160}
          />
          <KpiCard
            icon={Users}
            label="Total"
            value={loading ? '…' : bulkTotals.total.toLocaleString()}
            sub="Total bulk students"
            color="#6366f1"
            delay={240}
          />
        </div>

        {loading ? (
          <div className="atd-grid-skeleton">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="atd-skeleton-card" style={{ '--i': i }} />
            ))}
          </div>
        ) : bulkStats.length === 0 ? (
          <div className="atd-empty-state">
            <BookOpen size={36} />
            <p>No bulk attendance for {selectedDate}.</p>
            <span>Use the Bulk Class Attendance tab to record class-level counts.</span>
          </div>
        ) : (
          <div className="data-table-wrap" style={{ marginTop: 0 }}>
            <div className="data-table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Section</th>
                    <th style={{ textAlign: 'center' }}>Present</th>
                    <th style={{ textAlign: 'center' }}>Absent</th>
                    <th style={{ textAlign: 'center' }}>Total</th>
                    <th style={{ textAlign: 'center' }}>Rate</th>
                    <th style={{ minWidth: 140 }}>Bar</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkStats.map((b, i) => {
                    const barPct = b.total ? (b.present / b.total) * 100 : 0;
                    return (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{b.className}</td>
                        <td style={{ color: '#64748b' }}>{b.sectionName || '—'}</td>
                        <td style={{ textAlign: 'center', color: '#10b981', fontWeight: 700 }}>{b.present}</td>
                        <td style={{ textAlign: 'center', color: '#ef4444', fontWeight: 700 }}>{b.absent}</td>
                        <td style={{ textAlign: 'center' }}>{b.total}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: statusColor(b.rate) }}>
                          {fmtPct(b.rate)}
                        </td>
                        <td>
                          <div className="atd-bulk-bar-bg">
                            <div
                              className="atd-bulk-bar-fill"
                              style={{ width: `${barPct}%`, background: statusColor(b.rate) }}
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
        )}
      </div>

      {/* ── CLASS CARDS GRID (INDIVIDUAL RECORDS BELOW) ────────── */}
      <div className="atd-section-card">
        <div className="atd-section-title">
          <Users size={16} />
          Class Attendance — {selectedDate}
          <span className="atd-section-badge">{classStats.length} classes</span>
        </div>

        {/* Individual KPI Strip */}
        <div className="atd-kpi-strip">
          <KpiCard
            icon={TrendingUp}
            label="Attendance Rate"
            value={loading ? '…' : fmtPct(dayRate)}
            sub={`For ${isToday ? 'today' : selectedDate}`}
            color={statusColor(dayRate)}
            delay={0}
          />
          <KpiCard
            icon={CheckCircle}
            label="Present"
            value={loading ? '…' : totalPresent.toLocaleString()}
            sub="Students present today"
            color="#10b981"
            delay={80}
          />
          <KpiCard
            icon={XCircle}
            label="Absent"
            value={loading ? '…' : totalAbsent.toLocaleString()}
            sub="Students absent today"
            color="#ef4444"
            delay={160}
          />
          <KpiCard
            icon={Layers}
            label="On Leave"
            value={loading ? '…' : totalLeave.toLocaleString()}
            sub={`Total: ${totalStudents} records`}
            color="#f59e0b"
            delay={240}
          />
        </div>

        {loading ? (
          <div className="atd-grid-skeleton">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="atd-skeleton-card" style={{ '--i': i }} />
            ))}
          </div>
        ) : classStats.length === 0 ? (
          <div className="atd-empty-state">
            <BarChart2 size={40} />
            <p>No attendance recorded for {selectedDate}.</p>
            <span>Mark attendance in the Student Attendance tab first.</span>
          </div>
        ) : (
          <div className="atd-class-grid">
            {classStats.map(cls => (
              <ClassCard key={cls.classId} cls={cls} onClick={setDrawerClass} />
            ))}
          </div>
        )}
      </div>

      {/* ── MONTHLY TREND ─────────────────────────────────────── */}
      {trendData.length > 0 && (
        <div className="atd-section-card">
          <div className="atd-section-title">
            <TrendingUp size={16} />
            Monthly Trend — {academicYear}
            <span className="atd-section-badge">Year-to-date</span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="monthName" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={v => `${v.toFixed(0)}%`} domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip formatter={v => `${Number(v).toFixed(1)}%`} />
              <Area type="monotone" dataKey="rate" stroke="#10b981" fill="url(#presentGrad)"
                name="Attendance %" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── LEGEND ───────────────────────────────────────────── */}
      <div className="atd-legend">
        <span className="atd-legend-item" style={{ '--c': '#10b981' }}>≥85% Good</span>
        <span className="atd-legend-item" style={{ '--c': '#f59e0b' }}>70–84% Average</span>
        <span className="atd-legend-item" style={{ '--c': '#ef4444' }}>{'<70% Poor'}</span>
      </div>

      {/* ── DRAWER ──────────────────────────────────────────── */}
      {drawerClass && (
        <ClassDetailDrawer
          cls={drawerClass}
          selectedDate={selectedDate}
          activeYear={academicYear}
          onClose={() => setDrawerClass(null)}
        />
      )}
    </div>
  );
};

export default AttendanceDashboard;
