import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, Image as ImageIcon } from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import { useHeroEditorConfig } from '../../../utils/editorConfig';
import Button from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';

// Exact Card Design from Exam Setup's General Configuration
const ConfigCard = ({ title, children, style = {} }) => (
  <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden', ...style }}>
    {title && (
      <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
        <h4 style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: '#334155', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{title}</h4>
      </div>
    )}
    <div style={{ padding: '16px' }}>{children}</div>
  </div>
);

const HeaderDetailsSetup = () => {
  const [settings, setSettings] = useState({
    website_logo: '',
    website_slogan: '',
    website_hero_subtitle: '',
    slogan_font: 'Poppins',
    subtitle_font: 'Poppins',
    subtitle_align: 'center',
    subtitle_line_height: '1.1',
    subtitle_letter_spacing: '0',
    subtitle_font_size: '64'
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const joditConfig = useHeroEditorConfig('Enter the bold main slogan text here...', 300);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings?t=${Date.now()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setSettings({
          website_logo: data.website_logo || '',
          website_slogan: data.website_slogan || '',
          website_hero_subtitle: data.website_hero_subtitle || '',
          slogan_font: data.slogan_font || 'Poppins',
          subtitle_font: data.subtitle_font || 'Poppins',
          subtitle_align: data.subtitle_align || 'center',
          subtitle_line_height: data.subtitle_line_height || '1.1',
          subtitle_letter_spacing: data.subtitle_letter_spacing || '0',
          subtitle_font_size: data.subtitle_font_size || '64'
        });
        if (data.website_logo) setLogoPreview(`${API_URL}${data.website_logo}`);
      }
    } catch (err) {
      console.error("Failed to fetch settings", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      let currentLogoUrl = settings.website_logo;
      if (logoFile) {
        const logoData = new FormData();
        logoData.append('image', logoFile);
        const uploadRes = await fetch(`${API_URL}/api/website/settings/upload`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: logoData
        });
        if (uploadRes.ok) {
          const uploadResult = await uploadRes.json();
          currentLogoUrl = uploadResult.url;
        }
      }
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, website_logo: currentLogoUrl })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Header details published!' });
        setLogoFile(null);
        fetchSettings();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner text="Loading header configuration..." container />;

  const fontOptions = [
    { value: 'Poppins', label: 'Poppins' },
    { value: 'Inter', label: 'Inter' },
    { value: 'Outfit', label: 'Outfit' },
    { value: 'Roboto', label: 'Roboto' },
    { value: 'Playfair Display', label: 'Playfair Display' },
    { value: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari' },
  ];

  const alignOptions = [
    { value: 'left', label: 'Align Left' },
    { value: 'center', label: 'Align Center' },
    { value: 'right', label: 'Align Right' },
  ];

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Header & Identity Setup</h3>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '20px', marginBottom: '20px' }}>
        
        <ConfigCard title="Institution Logo">
          <div style={{ 
            border: '1.5px solid #dce8e8', 
            padding: '20px', 
            textAlign: 'center', 
            borderRadius: '4px', 
            position: 'relative', 
            height: '220px', 
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden'
          }}>
            {logoPreview ? (
              <img src={logoPreview} alt="Logo" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
            ) : (
              <div style={{ color: '#94a3b8' }}>
                <p style={{ fontSize: '12px', fontWeight: '700' }}>CLICK TO UPLOAD LOGO</p>
                <p style={{ fontSize: '10px' }}>Transparent PNG recommended</p>
              </div>
            )}
            <input type="file" onChange={handleLogoChange} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
          </div>
        </ConfigCard>

        <ConfigCard title="Hero Section Branding">
          <div>
            <label style={labelStyle}>MAIN MOTTO (QUOTES)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
              <input type="text" value={settings.website_slogan} onChange={e => setSettings({...settings, website_slogan: e.target.value})} style={inputStyle} placeholder="e.g. Dream. Believe. Achieve." />
              <SearchableSelect options={fontOptions} value={settings.slogan_font} onChange={v => setSettings({...settings, slogan_font: v})} hideSearch={true} menuPortalTarget={document.body} />
            </div>
          </div>

          <div style={{ marginTop: '10px' }}>
            <label style={labelStyle}>BOLD SLOGAN (TITLE)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr', gap: '8px', marginBottom: '10px' }}>
              <SearchableSelect options={fontOptions} value={settings.subtitle_font} onChange={v => setSettings({...settings, subtitle_font: v})} hideSearch={true} menuPortalTarget={document.body} />
              <SearchableSelect options={alignOptions} value={settings.subtitle_align} onChange={v => setSettings({...settings, subtitle_align: v})} hideSearch={true} menuPortalTarget={document.body} />
              <input type="number" step="0.1" value={settings.subtitle_line_height} onChange={e => setSettings({...settings, subtitle_line_height: e.target.value})} style={inputStyle} placeholder="Line Gap" title="Line Height (e.g. 1.1)" />
              <input type="number" step="1" value={settings.subtitle_letter_spacing} onChange={e => setSettings({...settings, subtitle_letter_spacing: e.target.value})} style={inputStyle} placeholder="Letter Gap" title="Letter Spacing (px)" />
              <input type="number" step="1" value={settings.subtitle_font_size} onChange={e => setSettings({...settings, subtitle_font_size: e.target.value})} style={inputStyle} placeholder="Font Size" title="Base Font Size (px)" />
            </div>
            <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
              <JoditEditor
                value={settings.website_hero_subtitle}
                config={joditConfig}
                onBlur={newContent => setSettings({ ...settings, website_hero_subtitle: newContent })}
              />
            </div>
          </div>
        </ConfigCard>

      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', paddingBottom: '24px' }}>
        <Button variant="outline" size="md" onClick={() => fetchSettings()}>Reset All</Button>
        <Button variant="primary" size="md" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Header'}</Button>
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal({ ...modal, show: false })} onConfirm={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" />
    </div>
  );
};

const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff' };
const btnSaveStyle = { height: '38px', padding: '0 34px', backgroundColor: '#0583ad', color: '#fff', border: 'none', borderRadius: '2px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', fontSize: '14px', transition: '0.3s' };
const btnResetStyle = { height: '38px', padding: '0 34px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid var(--gray-border)', borderRadius: '2px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', fontSize: '14px', transition: '0.3s' };

export default HeaderDetailsSetup;
