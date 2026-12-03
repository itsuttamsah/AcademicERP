import React, { useEffect, useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Calendar } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import { MobilePageHeader } from '../../../components';
import { Spinner } from '../../../../components/ui/Spinner';

interface AttendanceStats {
  date: string;
  present: number;
  absent: number;
  leave: number;
  total: number;
}

interface BulkClassStat {
  classId: number;
  className: string;
  sectionId: number | null;
  sectionName: string | null;
  present: number;
  absent: number;
  total: number;
  rate: number | null;
}

interface WeekData {
  date: string;
  dayName: string;
  present: number;
  absent: number;
  leave: number;
  total: number;
}

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

const getYesterdayBs = () => {
  const t = new NepaliDate();
  t.setDate(t.getDate() - 1);
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

const getPastWeekDates = () => {
  const dates: { date: string; dayName: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const t = new NepaliDate();
    t.setDate(t.getDate() - i);
    const dateStr = `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    dates.push({
      date: dateStr,
      dayName: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getDay()],
    });
  }
  return dates;
};

const AttendanceSummaryDashboard: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [todayStats, setTodayStats] = useState<AttendanceStats | null>(null);
  const [yesterdayStats, setYesterdayStats] = useState<AttendanceStats | null>(null);
  const [weekData, setWeekData] = useState<WeekData[]>([]);
  const [dailyClassStats, setDailyClassStats] = useState<BulkClassStat[]>([]);
  const [loading, setLoading] = useState(true);

  const authH = () => ({ Authorization: `Bearer ${token}` });

  // Fetch attendance summary for a specific date
  const fetchAttendanceSummary = async (date: string): Promise<AttendanceStats | null> => {
    try {
      const url = `${API_URL}/api/attendance/summary?date=${date}${activeYear ? `&academic_year=${activeYear}` : ''}`;
      const res = await fetch(url, { headers: authH() });
      // If endpoint doesn't exist or fails, return null gracefully
      if (!res.ok) return null;
      const data = await res.json();
      return data || null;
    } catch (err) {
      console.error('Error fetching attendance summary:', err);
      return null;
    }
  };

  useEffect(() => {
    if (!token) return;

    const loadData = async () => {
      setLoading(true);
      const todayBs = getTodayBs();
      const yesterdayBs = getYesterdayBs();
      const weekDates = getPastWeekDates();

      // Fetch today and yesterday data + daily class detail in parallel
      const [today, yesterday, detailRes] = await Promise.all([
        fetchAttendanceSummary(todayBs),
        fetchAttendanceSummary(yesterdayBs),
        fetch(
          `${API_URL}/api/attendance/dashboard-date?date=${todayBs}${activeYear ? `&academic_year=${activeYear}` : ''}`,
          { headers: authH() }
        ).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      setTodayStats(today);
      setYesterdayStats(yesterday);

      // Prefer bulkStats (bulk class attendance); fall back to classStats (individual records)
      if (detailRes) {
        const bulk: BulkClassStat[] = Array.isArray(detailRes.bulkStats) && detailRes.bulkStats.length > 0
          ? detailRes.bulkStats
          : Array.isArray(detailRes.classStats)
            ? detailRes.classStats.map((c: any) => ({
                classId: c.classId,
                className: c.className,
                sectionId: null,
                sectionName: null,
                present: c.present,
                absent: c.absent,
                total: c.total,
                rate: c.rate ?? null,
              }))
            : [];
        setDailyClassStats(bulk);
      }

      // Fetch week data
      const weekPromises = weekDates.map(async (d) => {
        const stats = await fetchAttendanceSummary(d.date);
        return {
          ...d,
          present: stats?.present || 0,
          absent: stats?.absent || 0,
          leave: stats?.leave || 0,
          total: stats?.total || 0,
        };
      });

      const week = await Promise.all(weekPromises);
      setWeekData(week);

      setLoading(false);
    };

    loadData();
  }, [token, activeYear]);

  const getPercentage = (value: number, total: number) => {
    if (total === 0) return 0;
    return Math.round((value / total) * 100);
  };

  const todayPercentage = todayStats ? getPercentage(todayStats.present, todayStats.total) : 0;
  const yesterdayPercentage = yesterdayStats ? getPercentage(yesterdayStats.present, yesterdayStats.total) : 0;
  const percentageChange = todayPercentage - yesterdayPercentage;

  const maxTotal = Math.max(...weekData.map((d) => d.total), 1);

  return (
    <div className="mob-dash attendance-summary" style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc' }}>
      <style>{`
        .attendance-summary {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
        }

        .attendance-summary .stat-card {
          background: white;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .attendance-summary .stat-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
        }

        .attendance-summary .stat-card-title {
          font-size: 14px;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .attendance-summary .stat-value {
          font-size: 28px;
          font-weight: 700;
          color: var(--primary);
          margin: 8px 0;
        }

        .attendance-summary .stat-badges {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 8px;
          margin-top: 12px;
        }

        .attendance-summary .badge {
          padding: 8px;
          border-radius: 8px;
          text-align: center;
          font-size: 12px;
          font-weight: 600;
        }

        .attendance-summary .badge-present {
          background: #dcfce7;
          color: #15803d;
        }

        .attendance-summary .badge-absent {
          background: #fee2e2;
          color: #991b1b;
        }

        .attendance-summary .badge-leave {
          background: #fef3c7;
          color: #92400e;
        }

        .attendance-summary .comparison {
          display: flex;
          gap: 8px;
          align-items: center;
          font-size: 12px;
          margin-top: 12px;
        }

        .attendance-summary .change-positive {
          color: #15803d;
        }

        .attendance-summary .change-negative {
          color: #991b1b;
        }

        .attendance-summary .week-chart {
          background: white;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .attendance-summary .week-chart-title {
          font-size: 14px;
          font-weight: 600;
          color: #0f172a;
          margin-bottom: 16px;
        }

        .attendance-summary .chart-bars {
          display: flex;
          align-items: flex-end;
          justify-content: space-around;
          gap: 4px;
          height: 180px;
        }

        .attendance-summary .chart-bar {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }

        .attendance-summary .bar-container {
          width: 100%;
          height: 160px;
          background: #f1f5f9;
          border-radius: 6px;
          position: relative;
          display: flex;
          flex-direction: column-reverse;
          overflow: hidden;
        }

        .attendance-summary .bar-segment {
          width: 100%;
          display: flex;
          flex-direction: column;
        }

        .attendance-summary .bar-present {
          background: #15803d;
        }

        .attendance-summary .bar-absent {
          background: #dc2626;
        }

        .attendance-summary .bar-leave {
          background: #f59e0b;
        }

        .attendance-summary .bar-label {
          font-size: 10px;
          font-weight: 600;
          color: #64748b;
          text-align: center;
          margin-top: 4px;
        }

        .attendance-summary .comparison-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #e2e8f0;
        }

        .attendance-summary .comparison-row:last-child {
          border-bottom: none;
        }

        .attendance-summary .loading {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #64748b;
        }

        /* Class-wise summary panel */
        .attendance-summary .class-summary-card {
          background: white;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .attendance-summary .class-row {
          display: flex;
          align-items: center;
          padding: 10px 0;
          border-bottom: 1px solid #f1f5f9;
          gap: 10px;
        }

        .attendance-summary .class-row:last-child {
          border-bottom: none;
        }

        .attendance-summary .class-name {
          flex: 1;
          min-width: 0;
        }

        .attendance-summary .class-name-label {
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .attendance-summary .class-name-sub {
          font-size: 11px;
          color: #64748b;
          margin-top: 1px;
        }

        .attendance-summary .class-bar-wrap {
          flex: 2;
          height: 8px;
          background: #f1f5f9;
          border-radius: 99px;
          overflow: hidden;
        }

        .attendance-summary .class-bar-fill {
          height: 100%;
          border-radius: 99px;
          transition: width 0.4s ease;
        }

        .attendance-summary .class-rate {
          width: 40px;
          text-align: right;
          font-size: 12px;
          font-weight: 700;
          flex-shrink: 0;
        }

        .attendance-summary .class-counts {
          font-size: 11px;
          color: #64748b;
          white-space: nowrap;
          flex-shrink: 0;
        }
      `}</style>

      <MobilePageHeader title="Attendance Summary" />

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
        {loading && (
          <Spinner size="sm" text="Loading attendance data..." container />
        )}

        {!loading && !todayStats && !yesterdayStats && weekData.length === 0 && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: '#64748b',
            textAlign: 'center',
            padding: '20px'
          }}>
            <p style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
              Attendance Summary Data Not Available
            </p>
            <p style={{ fontSize: '13px', color: '#94a3b8' }}>
              This feature requires backend support to calculate attendance summaries across all classes.
            </p>
            <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '12px' }}>
              Please ensure the attendance summary API endpoint is configured in the backend.
            </p>
          </div>
        )}

        {!loading && (todayStats || yesterdayStats || weekData.length > 0) && (
          <>
            {/* Today's Summary Card */}
            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Today's Attendance</span>
                <Calendar size={16} style={{ color: '#64748b' }} />
              </div>
              {todayStats ? (
                <>
                  <div className="stat-value">{todayPercentage}%</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>
                    {todayStats.present} out of {todayStats.total} students present
                  </div>
                  <div className="stat-badges">
                    <div className="badge badge-present">
                      <div style={{ fontSize: '16px', fontWeight: '700' }}>{todayStats.present}</div>
                      <div>Present</div>
                    </div>
                    <div className="badge badge-absent">
                      <div style={{ fontSize: '16px', fontWeight: '700' }}>{todayStats.absent}</div>
                      <div>Absent</div>
                    </div>
                    <div className="badge badge-leave">
                      <div style={{ fontSize: '16px', fontWeight: '700' }}>{todayStats.leave}</div>
                      <div>Leave</div>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ color: '#64748b', fontSize: '13px' }}>No data available</div>
              )}
            </div>

            {/* Comparison Card */}
            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Today vs Yesterday</span>
              </div>
              {todayStats && yesterdayStats ? (
                <>
                  <div style={{ display: 'flex', gap: '16px', marginBottom: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Today</div>
                      <div className="stat-value" style={{ marginTop: 0 }}>{todayPercentage}%</div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Yesterday</div>
                      <div className="stat-value" style={{ marginTop: 0 }}>{yesterdayPercentage}%</div>
                    </div>
                  </div>
                  <div className={`comparison ${percentageChange >= 0 ? 'change-positive' : 'change-negative'}`}>
                    {percentageChange >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span>{Math.abs(percentageChange)}% {percentageChange >= 0 ? 'increase' : 'decrease'}</span>
                  </div>
                </>
              ) : (
                <div style={{ color: '#64748b', fontSize: '13px' }}>No data available</div>
              )}
            </div>

            {/* Weekly Chart */}
            <div className="week-chart">
              <div className="week-chart-title">Weekly Attendance</div>
              <div className="chart-bars">
                {weekData.map((day, idx) => {
                  const presentPercent = day.total > 0 ? (day.present / day.total) * 100 : 0;
                  const absentPercent = day.total > 0 ? (day.absent / day.total) * 100 : 0;
                  const leavePercent = day.total > 0 ? (day.leave / day.total) * 100 : 0;

                  return (
                    <div key={idx} className="chart-bar">
                      <div className="bar-container">
                        {presentPercent > 0 && (
                          <div
                            className="bar-segment bar-present"
                            style={{ height: `${presentPercent}%` }}
                          />
                        )}
                        {absentPercent > 0 && (
                          <div
                            className="bar-segment bar-absent"
                            style={{ height: `${absentPercent}%` }}
                          />
                        )}
                        {leavePercent > 0 && (
                          <div
                            className="bar-segment bar-leave"
                            style={{ height: `${leavePercent}%` }}
                          />
                        )}
                      </div>
                      <div className="bar-label">{day.dayName}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Detailed Weekly Breakdown */}
            <div className="stat-card">
              <div className="stat-card-title" style={{ marginBottom: '12px' }}>Weekly Breakdown</div>
              {weekData.map((day, idx) => {
                const percentage = day.total > 0 ? Math.round((day.present / day.total) * 100) : 0;
                return (
                  <div key={idx} className="comparison-row">
                    <span style={{ fontSize: '13px', fontWeight: '500', color: '#0f172a' }}>
                      {day.dayName}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--primary)' }}>
                      {percentage}% ({day.present}/{day.total})
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Class-wise Attendance Summary (Today) — coordinator-only */}
            {dailyClassStats.length > 0 && (
              <div className="class-summary-card">
                <div
                  className="stat-card-title"
                  style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <span>Class-wise Attendance (Today)</span>
                </div>

                {dailyClassStats.map((cls, idx) => {
                  const rate = cls.rate != null
                    ? Math.round(cls.rate)
                    : cls.total > 0
                      ? Math.round((cls.present / cls.total) * 100)
                      : 0;
                  const barColor =
                    rate >= 80 ? '#15803d' :
                    rate >= 60 ? '#d97706' :
                    '#dc2626';

                  return (
                    <div key={idx} className="class-row">
                      <div className="class-name">
                        <div className="class-name-label">
                          {cls.className}
                          {cls.sectionName ? ` — ${cls.sectionName}` : ''}
                        </div>
                        <div className="class-name-sub">
                          P: {cls.present} &nbsp;A: {cls.absent} &nbsp;Total: {cls.total}
                        </div>
                      </div>
                      <div className="class-bar-wrap">
                        <div
                          className="class-bar-fill"
                          style={{ width: `${rate}%`, background: barColor }}
                        />
                      </div>
                      <div className="class-rate" style={{ color: barColor }}>
                        {rate}%
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AttendanceSummaryDashboard;
