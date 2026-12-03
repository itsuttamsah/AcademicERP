import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, ArrowLeft, ShieldAlert, Eye } from 'lucide-react';
import { useSchedule } from '../../../context/ScheduleContext';

const AcademicYearPickerPage: React.FC = () => {
  const navigate = useNavigate();
  const { academicYears, activeYear, setActiveYear, selectedYearObj, isReadOnly } = useSchedule() as any;
  const [selectedYear, setSelectedYear] = useState<string>(activeYear || '');

  const sortedYears = useMemo(() => {
    return [...(academicYears || [])].sort((a, b) => {
      const aYear = Number(String(a.year_name || '').match(/\d+/)?.[0] || 0);
      const bYear = Number(String(b.year_name || '').match(/\d+/)?.[0] || 0);
      return aYear - bYear;
    });
  }, [academicYears]);

  const activeYearObj = sortedYears.find((y: any) => y.year_name === activeYear) || null;

  const canModifyActiveYear = !isReadOnly && !!selectedYear && selectedYear === (activeYearObj?.year_name || activeYear);

  const handleSave = () => {
    if (!selectedYear) return;
    setActiveYear(selectedYear);
    navigate(-1);
  };

  const selectedYearDetails = sortedYears.find((y: any) => y.year_name === selectedYear) || null;
  const isSelectedPreviousYear = !!selectedYearDetails && selectedYearDetails.year_name !== (activeYearObj?.year_name || activeYear)
    && (selectedYearDetails.is_active !== 1 && selectedYearDetails.is_active !== true);

  return (
    <div style={{ maxWidth: 760, margin: '24px auto', padding: '0 20px 32px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          style={{
            width: 40,
            height: 40,
            border: '1px solid #dbe3ef',
            borderRadius: 10,
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={18} color="#334155" />
        </button>
        <div>
          <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
            Session
          </div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#0f172a' }}>Academic Year</h2>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 18, padding: 20, boxShadow: '0 10px 20px rgba(15, 23, 42, 0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, color: '#0f172a' }}>
          <CalendarRange size={22} color="#0f766e" />
          <strong style={{ fontSize: 15 }}>Choose the academic year</strong>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          {sortedYears.map((year: any) => {
            const isActive = year.year_name === activeYear;
            const isSelected = year.year_name === selectedYear;
            const isReadOnlyYear = !(year.is_active === 1 || year.is_active === true) || year.is_closed === 1;

            return (
              <label
                key={year.id || year.year_name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '14px 16px',
                  borderRadius: 14,
                  border: isSelected ? '1.5px solid #0f766e' : '1px solid #dfe7ee',
                  background: isSelected ? '#f0fdfa' : '#fff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <input
                    type="radio"
                    name="academic-year"
                    value={year.year_name}
                    checked={isSelected}
                    onChange={() => setSelectedYear(year.year_name)}
                    style={{ width: 18, height: 18, accentColor: '#0f766e' }}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: '#0f172a' }}>{year.year_name}</div>
                    {year.fiscal_year && (
                      <div style={{ fontSize: 12, color: '#64748b' }}>{year.fiscal_year}</div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {isActive && (
                    <span style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '4px 8px' }}>
                      Active
                    </span>
                  )}
                  {isReadOnlyYear && !isActive && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f8fafc', color: '#475569', border: '1px solid #dfe7ee', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '4px 8px' }}>
                      <Eye size={12} /> Read Only
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        <div style={{ marginTop: 22, padding: '14px 16px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#334155', marginBottom: 8 }}>
            {isSelectedPreviousYear ? <ShieldAlert size={16} color="#f59e0b" /> : <CalendarRange size={16} color="#0f766e" />}
            {isSelectedPreviousYear ? 'Previous academic year selected' : 'Current active year selected'}
          </div>
          <div style={{ color: '#475569', fontSize: 13, lineHeight: 1.6 }}>
            {isSelectedPreviousYear
              ? 'This year is read-only. You can view the data, but no changes can be saved.'
              : 'This is the running academic year controlled by the admin. Changes are allowed here.'}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20, gap: 12 }}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{ background: '#fff', border: '1px solid #dbe3ef', color: '#334155', borderRadius: 10, padding: '10px 16px', fontWeight: 700, cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!selectedYear}
            style={{
              background: selectedYear ? '#0f766e' : '#cbd5e1',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '10px 18px',
              fontWeight: 800,
              cursor: selectedYear ? 'pointer' : 'not-allowed',
            }}
          >
            Use This Year
          </button>
        </div>
      </div>
    </div>
  );
};

export default AcademicYearPickerPage;
