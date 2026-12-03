import React, { useState, useEffect } from 'react';
import { useSchedule } from '../../../context/ScheduleContext';
import SearchableSelect from '../../../components/SearchableSelect';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import Button from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';

// Exact Card Design from Exam Setup's General Configuration
const ConfigCard = ({ title, children }) => (
  <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
    <div style={{ background: '#eef6f6', padding: '12px 16px', borderBottom: '1.5px solid #dce8e8', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0583ad', margin: 0, textTransform: 'uppercase' }}>{title}</h3>
    </div>
    <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {children}
    </div>
  </div>
);

const ThemeSetup = () => {
  const [theme, setTheme] = useState({
    primary_color: '#b11c1c',
    secondary_color: '#1e293b',
    third_color: '#f8fafc',
    fourth_color: '#ffffff',
    fifth_color: '#000000',
    heading_font: 'Outfit',
    body_font: 'Inter',
    border_radius: '8px',
    sticky_header: true,
    top_bar_visible: true,
    container_width: 'wide',
    button_hover_effect: 'lift',
    card_shadow: 'subtle'
  });
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  useEffect(() => {
    fetchTheme();
  }, []);

  const fetchTheme = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setTheme({
          ...theme,
          ...data
        });
      }
    } catch (err) {
      console.error("Failed to fetch theme", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(theme)
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Theme configuration published!' });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner text="Loading theme configuration..." container />;

  const fontOptions = [
    { value: 'Outfit', label: 'Outfit (Modern)' },
    { value: 'Playfair Display', label: 'Playfair Display (Elegant)' },
    { value: 'Poppins', label: 'Poppins (Clean)' },
    { value: 'Roboto', label: 'Roboto (Classic)' },
    { value: 'Inter', label: 'Inter (Optimized)' },
  ];

  const radiusOptions = [
    { value: '0px', label: 'Sharp (Classic)' },
    { value: '4px', label: 'Slightly Rounded' },
    { value: '12px', label: 'Soft Rounded (Premium)' },
    { value: '30px', label: 'Full Rounded (Bubbles)' },
  ];

  const layoutOptions = [
    { value: 'wide', label: 'Full Width (Edge-to-Edge)' },
    { value: 'boxed', label: 'Boxed (Centered)' },
  ];

  const hoverOptions = [
    { value: 'lift', label: 'Lift Up (3D)' },
    { value: 'glow', label: 'Outer Glow' },
    { value: 'none', label: 'Simple' },
  ];

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Advanced Theme Configuration</h3>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '20px' }}>
        
        <ConfigCard title="Color Palette System">
          {[
            { key: 'primary_color', label: 'Primary Color' },
            { key: 'secondary_color', label: 'Secondary Color' },
            { key: 'third_color', label: 'Accent Color' },
          ].map(col => (
            <div key={col.key}>
              <label style={labelStyle}>{col.label}</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input type="color" value={theme[col.key]} onChange={e => setTheme({...theme, [col.key]: e.target.value})} style={{ width: '45px', height: '32px', padding: 0, border: '1px solid var(--gray-border)', borderRadius: '2px', cursor: 'pointer' }} />
                <input type="text" value={theme[col.key]} onChange={e => setTheme({...theme, [col.key]: e.target.value})} style={inputStyle} />
              </div>
            </div>
          ))}
        </ConfigCard>

        <ConfigCard title="Typography & Shapes">
          <div>
            <label style={labelStyle}>Heading Font</label>
            <SearchableSelect options={fontOptions} value={theme.heading_font} onChange={v => setTheme({...theme, heading_font: v})} hideSearch={true} menuPortalTarget={document.body} />
          </div>
          <div>
            <label style={labelStyle}>Global Border Radius</label>
            <SearchableSelect options={radiusOptions} value={theme.border_radius} onChange={v => setTheme({...theme, border_radius: v})} hideSearch={true} menuPortalTarget={document.body} />
          </div>
        </ConfigCard>

        <ConfigCard title="Layout & Interactions">
          <div>
            <label style={labelStyle}>Container Layout</label>
            <SearchableSelect options={layoutOptions} value={theme.container_width} onChange={v => setTheme({...theme, container_width: v})} hideSearch={true} menuPortalTarget={document.body} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px' }}>
             <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>Sticky Navigation</span>
             <div onClick={() => setTheme({...theme, sticky_header: !theme.sticky_header})} style={{ ...toggleContainerStyle, background: theme.sticky_header ? '#0583ad' : '#cbd5e1' }}>
                <div style={{ ...toggleHandleStyle, left: theme.sticky_header ? '36px' : '4px' }} />
                <span style={{ ...toggleTextStyle, color: theme.sticky_header ? '#fff' : '#64748b', left: theme.sticky_header ? '8px' : '32px' }}>{theme.sticky_header ? "YES" : "NO"}</span>
             </div>
          </div>
        </ConfigCard>

      </div>

      {/* Preview Section */}
      <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: theme.fourth_color, padding: '24px 20px', textAlign: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontFamily: theme.heading_font, color: theme.fifth_color, marginBottom: '10px', fontSize: '20px' }}>Theme Preview</h2>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button style={{ height: '34px', padding: '0 18px', background: theme.primary_color, color: '#fff', border: 'none', borderRadius: theme.border_radius, fontWeight: '600', fontSize: '13px', cursor: 'pointer' }}>Primary Button</button>
            <button style={{ height: '34px', padding: '0 18px', border: `1.5px solid ${theme.secondary_color}`, color: theme.secondary_color, background: 'transparent', borderRadius: theme.border_radius, fontWeight: '600', fontSize: '13px', cursor: 'pointer' }}>Secondary Outline</button>
          </div>
      </div>

      {/* Global Actions */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '16px', paddingBottom: '24px' }}>
        <Button variant="outline" size="md" onClick={() => fetchTheme()}>Reset All</Button>
        <Button variant="primary" size="md" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Theme'}</Button>
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" />
    </div>
  );
};

const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff' };
const btnSaveStyle = { height: '38px', padding: '0 24px', backgroundColor: '#0583ad', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', fontSize: '14px' };
const btnResetStyle = { height: '38px', padding: '0 24px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid var(--gray-border)', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', fontSize: '14px' };
const toggleContainerStyle = { display: 'inline-flex', alignItems: 'center', borderRadius: '20px', width: '62px', height: '28px', position: 'relative', flexShrink: 0, cursor: 'pointer', transition: 'background 0.3s' };
const toggleHandleStyle = { position: 'absolute', width: '22px', height: '22px', background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.3s' };
const toggleTextStyle = { fontSize: '10px', fontWeight: '900', position: 'absolute', userSelect: 'none', letterSpacing: '0.5px' };

export default ThemeSetup;
