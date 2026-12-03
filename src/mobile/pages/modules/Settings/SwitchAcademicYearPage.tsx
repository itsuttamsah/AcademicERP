import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { MobilePageHeader } from '../../../components';
import { useSchedule } from '../../../../context/ScheduleContext';

const SwitchAcademicYearPage: React.FC = () => {
  const navigate = useNavigate();
  const { academicYears, activeYear, setActiveYear } = useSchedule() as any;
  const [selectedYear, setSelectedYear] = useState<string>(activeYear || '');
  const [switchedToast, setSwitchedToast] = useState(false);

  const sortedYears = useMemo(() => {
    return [...(academicYears || [])].sort((a, b) => {
      const aYear = Number(String(a.year_name || '').match(/\d+/)?.[0] || 0);
      const bYear = Number(String(b.year_name || '').match(/\d+/)?.[0] || 0);
      return bYear - aYear;
    });
  }, [academicYears]);

  const handleSelect = (yearName: string) => {
    setSelectedYear(yearName);
    setActiveYear(yearName);
    setSwitchedToast(true);
    setTimeout(() => {
      setSwitchedToast(false);
      navigate('/mobile-app/dashboard');
    }, 1200);
  };

  return (
    <div
      className="mob-dash mob-switch-year-page"
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#fff' }}
    >
      <MobilePageHeader
        title="Switch Academic Year"
        subtitle={activeYear ? `Active Session: ${activeYear}` : 'Select active academic session'}
        onBack={() => navigate('/mobile-app/dashboard')}
      />

      <div style={{ flex: 1, padding: '24px 16px 28px', overflowY: 'auto' }}>
        
        {/* Available Sessions Header */}
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: '#64748b',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: 16,
            paddingLeft: 4,
          }}
        >
          Available Sessions ({sortedYears.length})
        </div>

        {/* Sessions list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
          {sortedYears.map((year: any) => {
            const yearName = year.year_name || year.name;
            const isCurrentActive = yearName === activeYear;

            return (
              <div
                key={year.id || yearName}
                onClick={() => handleSelect(yearName)}
                style={{
                  background: isCurrentActive ? '#e8f4f8' : '#fffbeb',
                  borderRadius: 20,
                  border: isCurrentActive ? '1.5px solid var(--primary)' : '1.5px solid #e2a04e',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  boxShadow: isCurrentActive 
                    ? '0 4px 14px rgba(5, 131, 173, 0.12)' 
                    : '0 4px 14px rgba(226, 160, 78, 0.08)',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'scale(1.01)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: isCurrentActive ? '#0583ad22' : '#e2a04e22',
                      color: isCurrentActive ? 'var(--primary)' : '#c27d25',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Calendar size={22} />
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: isCurrentActive ? 'var(--primary)' : '#a15e03',
                      }}
                    >
                      {yearName}
                    </div>
                    <div style={{ fontSize: 12, color: '#526773', fontWeight: 600, marginTop: 3 }}>
                      {isCurrentActive 
                        ? 'Current active session' 
                        : 'Inactive Session: User can only read the data.'}
                    </div>
                  </div>
                </div>

                {/* Right Side Check Circle badge */}
                {isCurrentActive && (
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 6px rgba(5,131,173,0.18)',
                      flexShrink: 0,
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Switched Toast Success banner */}
        {switchedToast && (
          <div
            style={{
              position: 'fixed',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '12px 18px',
              borderRadius: 8,
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#16a34a',
              fontSize: 13.5,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 4px 16px rgba(22, 163, 74, 0.18)',
              zIndex: 9999,
              animation: 'mob-toast-in 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <CheckCircle2 size={18} /> Switched session to {selectedYear}!
          </div>
        )}
      </div>
    </div>
  );
};

export default SwitchAcademicYearPage;