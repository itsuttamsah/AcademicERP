import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MobilePageHeader } from '../../../components';
import { useSchedule } from '../../../../context/ScheduleContext';

const AcademicYearPage: React.FC = () => {
  const navigate = useNavigate();
  const { academicYears, activeYear, setActiveYear } = useSchedule() as any;
  const [selectedYear, setSelectedYear] = useState<string>(activeYear || '');

  const sortedYears = useMemo(() => {
    return [...(academicYears || [])].sort((a, b) => {
      const aYear = Number(String(a.year_name || '').match(/\d+/)?.[0] || 0);
      const bYear = Number(String(b.year_name || '').match(/\d+/)?.[0] || 0);
      return aYear - bYear;
    });
  }, [academicYears]);

  const handleSelect = (yearName: string) => {
    setSelectedYear(yearName);
    setActiveYear(yearName);
    navigate('/mobile-app/dashboard');
  };

  return (
    <div
      className="mob-dash ay-page"
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc' }}
    >
      <style>{`
        .ay-page {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }

        .ay-page .ay-body {
          flex: 1;
          padding: 24px 20px;
          overflow-y: auto;
        }

        .ay-page .ay-year-row {
          display: flex;
          flex-wrap: wrap;
          gap: 28px;
          row-gap: 20px;
        }

        .ay-page .ay-year-item {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          user-select: none;
        }

        .ay-page .ay-checkbox {
          width: 22px;
          height: 22px;
          border-radius: 5px;
          border: 2px solid #b0b8c1;
          background: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: border-color 0.2s;
        }

        .ay-page .ay-checkbox.checked {
          border-color: #1387ad;
        }

        .ay-page .ay-year-label {
          font-size: 17px;
          font-weight: 600;
          color: #444;
        }
      `}</style>

      <MobilePageHeader
        title="Academic Year"
        subtitle={activeYear ? `Current: ${activeYear}` : undefined}
        onBack={() => navigate('/mobile-app/dashboard')}
      />

      <div className="ay-body">
        <div className="ay-year-row">
          {sortedYears.map((year: any) => {
            const isSelected = year.year_name === selectedYear;

            return (
              <div
                key={year.id || year.year_name}
                className="ay-year-item"
                onClick={() => handleSelect(year.year_name)}
              >
                <span className={`ay-checkbox${isSelected ? ' checked' : ''}`}>
                  {isSelected && (
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                      <polyline
                        points="2,7 5.5,10.5 11,3"
                        stroke="#1387ad"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
                <span className="ay-year-label">{year.year_name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AcademicYearPage;
