import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import API_URL from '../../../config/api.js';
import { Spinner } from '@/components/ui/Spinner';
import { useTeacher } from '../../context/TeacherContext';

const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const RoutineTab: React.FC = () => {
  const { token } = useTeacher();
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/teacher-portal/my-schedule`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.ok ? r.json() : null)
      .then(data => setSchedule(data))
      .finally(() => setLoading(false));
  }, [token]);

  // Extract unique periods across the whole week
  const uniquePeriodsMap = new Map();
  (schedule?.entries || []).forEach((e: any) => {
    // using period_name which we fixed in backend to be the period_no
    if (!uniquePeriodsMap.has(e.period_name)) {
      uniquePeriodsMap.set(e.period_name, {
        period_name: e.period_name,
        start_time: e.start_time,
        end_time: e.end_time,
      });
    }
  });

  const periods = Array.from(uniquePeriodsMap.values()).sort((a: any, b: any) => {
    return parseInt(a.period_name) - parseInt(b.period_name);
  });

  // Determine active days (days that have at least one period assigned)
  const byDay: Record<string, any[]> = {};
  (schedule?.entries || []).forEach((e: any) => {
    if (!byDay[e.day_name]) byDay[e.day_name] = [];
    byDay[e.day_name].push(e);
  });
  
  const activeDays = DAYS.filter(d => byDay[d]?.length > 0);

  return (
    <div style={{ padding: '20px' }}>
      {loading ? (
        <Spinner container text="Loading schedule..." />
      ) : activeDays.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
          <Clock size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p style={{ margin: 0, fontWeight: 500 }}>No routine assigned yet</p>
          <p style={{ margin: '0.5rem 0 0', fontSize: '0.875rem' }}>Contact your administrator to assign your timetable.</p>
        </div>
      ) : (
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          
          {/* Header area resembling the image */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '3px' }}>
                <div style={{ width: '4px', height: '16px', background: '#0d9488', borderRadius: '2px' }}></div>
                <div style={{ width: '4px', height: '20px', background: '#0d9488', borderRadius: '2px' }}></div>
                <div style={{ width: '4px', height: '16px', background: '#0d9488', borderRadius: '2px' }}></div>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#0d9488' }}>My Weekly Schedule</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', fontSize: '13px', color: '#475569', fontWeight: 500 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#0d9488' }}></div>
                Lectures
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#e2e8f0' }}></div>
                Free Periods
              </div>
            </div>
          </div>

          {/* Timetable grid */}
          <div className="data-table-wrap">
            <div className="data-table-container">
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', minWidth: '800px' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'center', width: '120px' }}>Day</th>
                    {periods.map((p, i) => (
                      <th key={i} style={{ textAlign: 'center', minWidth: '140px' }}>
                        <div style={{ color: '#0d9488', fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>
                          Period {p.period_name}
                        </div>
                        <div style={{ color: '#64748b', fontSize: '12px', fontWeight: 500 }}>
                          {p.start_time ? p.start_time.substring(0, 5) : '--:--'} - {p.end_time ? p.end_time.substring(0, 5) : '--:--'}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeDays.map((day, rowIndex) => (
                    <tr key={day}>
                      <td style={{ textAlign: 'center', color: '#0d9488', fontWeight: 700, fontSize: '13px', textTransform: 'uppercase', verticalAlign: 'middle', background: '#fff' }}>
                        {day}
                      </td>
                      {periods.map((p, colIndex) => {
                        // Find if there's a class for this day and period
                        const entry = byDay[day]?.find((e: any) => e.period_name === p.period_name);
                        
                        return (
                          <td 
                            key={colIndex} 
                            style={{ 
                              textAlign: 'center', 
                              verticalAlign: 'middle',
                              background: entry ? '#f0fdfa' : '#ffffff',
                              borderLeft: '1px solid #e2e8f0',
                            }}
                          >
                            {entry ? (
                              <div>
                                <div style={{ color: '#0d9488', fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>
                                  {entry.class_name}{entry.section_name ? `-${entry.section_name}` : ''}
                                </div>
                                <div style={{ color: '#4cc9c0', fontSize: '13px', fontWeight: 500 }}>
                                  ({entry.subject || 'N/A'})
                                </div>
                              </div>
                            ) : (
                              <div style={{ color: '#cbd5e1', fontSize: '15px', fontWeight: 600 }}>
                                —
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutineTab;
