import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Check, Save, Sparkles } from 'lucide-react';
import { MobilePageHeader } from '../../../components';
import NepaliDate from 'nepali-date-converter';

const FORMAT_OPTIONS = [
  { id: 'YYYY-MM-DD', label: 'YYYY-MM-DD', example: '2083-05-12' },
  { id: 'DD-MM-YYYY', label: 'DD-MM-YYYY', example: '12-05-2083' },
  { id: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: '05/12/2083' },
  { id: 'YYYY/MM/DD', label: 'YYYY/MM/DD', example: '2083/05/12' },
  { id: 'DD Month YYYY', label: 'DD Month YYYY', example: '12 Bhadra 2083' },
];

const STYLE_OPTIONS = [
  { id: 'B.S.', label: 'B.S. (Bikram Sambat)', desc: 'Official Nepali calendar date style' },
  { id: 'A.D.', label: 'A.D. (Gregorian)', desc: 'International standard calendar' },
];

const DateFormatPage: React.FC = () => {
  const navigate = useNavigate();
  const [dateStyle, setDateStyle] = useState<string>(() => localStorage.getItem('mob_date_style') || 'B.S.');
  const [dateFormat, setDateFormat] = useState<string>(() => localStorage.getItem('mob_date_format') || 'YYYY-MM-DD');
  const [savedToast, setSavedToast] = useState(false);

  const getLivePreview = (style: string, fmt: string) => {
    try {
      if (style === 'B.S.') {
        const nd = new NepaliDate();
        const y = String(nd.getYear());
        const m = String(nd.getMonth() + 1).padStart(2, '0');
        const d = String(nd.getDate()).padStart(2, '0');
        const mName = nd.format('MMMM');
        if (fmt === 'DD-MM-YYYY') return `${d}-${m}-${y} B.S.`;
        if (fmt === 'MM/DD/YYYY') return `${m}/${d}/${y} B.S.`;
        if (fmt === 'YYYY/MM/DD') return `${y}/${m}/${d} B.S.`;
        if (fmt === 'DD Month YYYY') return `${d} ${mName} ${y} B.S.`;
        return `${y}-${m}-${d} B.S.`;
      } else {
        const now = new Date();
        const y = String(now.getFullYear());
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const mName = now.toLocaleString('en-US', { month: 'long' });
        if (fmt === 'DD-MM-YYYY') return `${d}-${m}-${y} A.D.`;
        if (fmt === 'MM/DD/YYYY') return `${m}/${d}/${y} A.D.`;
        if (fmt === 'YYYY/MM/DD') return `${y}/${m}/${d} A.D.`;
        if (fmt === 'DD Month YYYY') return `${d} ${mName} ${y} A.D.`;
        return `${y}-${m}-${d} A.D.`;
      }
    } catch {
      return style === 'B.S.' ? '2083-05-12 B.S.' : '2026-08-27 A.D.';
    }
  };

  const handleSave = () => {
    localStorage.setItem('mob_date_style', dateStyle);
    localStorage.setItem('mob_date_format', dateFormat);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      navigate('/mobile-app/dashboard');
    }, 1000);
  };

  return (
    <div className="mob-dash mob-date-format-page" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#f8fafc' }}>
      <MobilePageHeader
        title="Date Format"
        subtitle="Configure calendar & date representations"
        onBack={() => navigate('/mobile-app/dashboard')}
      />

      <div style={{ flex: 1, padding: '16px 16px 24px', overflowY: 'auto' }}>
        {/* Live Preview Banner */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0e7c86 0%, #0891b2 100%)',
            borderRadius: 16,
            padding: '16px 18px',
            color: '#fff',
            marginBottom: 20,
            boxShadow: '0 4px 12px rgba(14, 124, 134, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.9, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>
            <Sparkles size={14} /> Live Date Preview
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6, letterSpacing: '0.02em' }}>
            {getLivePreview(dateStyle, dateFormat)}
          </div>
          <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
            Applied across attendance, exam schedules & student records
          </div>
        </div>

        {/* Calendar Style Selector */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, paddingLeft: 4 }}>
            Primary Calendar System
          </div>
          <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            {STYLE_OPTIONS.map((style, index) => {
              const isSelected = dateStyle === style.id;
              return (
                <div
                  key={style.id}
                  onClick={() => setDateStyle(style.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 16px',
                    cursor: 'pointer',
                    borderBottom: index < STYLE_OPTIONS.length - 1 ? '1px solid #f1f5f9' : 'none',
                    background: isSelected ? '#f0fdfa' : '#fff',
                    transition: 'background 0.15s ease'
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: isSelected ? '#0f766e' : '#1e293b' }}>
                      {style.label}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{style.desc}</div>
                  </div>
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: `2px solid ${isSelected ? '#0e7c86' : '#cbd5e1'}`,
                      background: isSelected ? '#0e7c86' : '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      flexShrink: 0
                    }}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Date Format Format List */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, paddingLeft: 4 }}>
            Date Display Pattern
          </div>
          <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            {FORMAT_OPTIONS.map((opt, index) => {
              const isSelected = dateFormat === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() => setDateFormat(opt.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 16px',
                    cursor: 'pointer',
                    borderBottom: index < FORMAT_OPTIONS.length - 1 ? '1px solid #f1f5f9' : 'none',
                    background: isSelected ? '#f0fdfa' : '#fff',
                    transition: 'background 0.15s ease'
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: isSelected ? '#0f766e' : '#1e293b' }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>Example: {opt.example}</div>
                  </div>
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: `2px solid ${isSelected ? '#0e7c86' : '#cbd5e1'}`,
                      background: isSelected ? '#0e7c86' : '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      flexShrink: 0
                    }}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSave}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '14px',
            borderRadius: 14,
            border: 'none',
            background: 'var(--mob-primary, #0e7c86)',
            color: '#fff',
            fontSize: 15,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(14, 124, 134, 0.25)',
            transition: 'opacity 0.15s'
          }}
        >
          <Save size={18} /> Save Date Format
        </button>

        {savedToast && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#16a34a',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <Check size={16} /> Date format preferences updated!
          </div>
        )}
      </div>
    </div>
  );
};

export default DateFormatPage;