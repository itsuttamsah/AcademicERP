import React, { useState, useEffect, useRef } from 'react';
import { Save, RefreshCw, Plus, Trash2, Image as ImageIcon, Globe } from 'lucide-react';
import { useSchedule } from '../../../context/ScheduleContext';
import SearchableSelect from '../../../components/SearchableSelect';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { useMinimalEditorConfig } from '../../../utils/editorConfig';
import Button from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';

const PLATFORM_ICONS = {
  Facebook: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  ),
  Instagram: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  ),
  YouTube: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  ),
  Twitter: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  ),
  LinkedIn: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  ),
  WhatsApp: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
    </svg>
  ),
  Gmail: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L12 9.545l8.073-6.052C21.691 2.279 24 3.434 24 5.457z"/>
    </svg>
  ),
  TikTok: (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
    </svg>
  ),
  Website: (
    <Globe size={15} />
  )
};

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

const FooterSetup = () => {
  const { classes = [] } = useSchedule();
  const [footer, setFooter] = useState({
    footer_about: '',
    footer_address: '',
    footer_phone: '',
    footer_email: '',
    copyright_text: '',
    footer_col1_title: 'Quick Links',
    footer_col2_title: 'Resources',
    footer_col1_links: '[]',
    footer_col2_links: '[]',
    social_links: '[]',
    footer_logo: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const editor = useRef(null);

  const editorConfig = useMinimalEditorConfig('About institutional summary...', 150);

  const platforms = [
    { value: 'Facebook', label: 'Facebook', icon: 'fa-facebook-f', color: '#1877F2' },
    { value: 'Instagram', label: 'Instagram', icon: 'fa-instagram', color: '#E4405F' },
    { value: 'YouTube', label: 'YouTube', icon: 'fa-youtube', color: '#FF0000' },
    { value: 'Twitter', label: 'Twitter', icon: 'fa-x-twitter', color: '#000000' },
    { value: 'LinkedIn', label: 'LinkedIn', icon: 'fa-linkedin-in', color: '#0A66C2' },
    { value: 'WhatsApp', label: 'WhatsApp', icon: 'fa-whatsapp', color: '#25D366' },
    { value: 'Gmail', label: 'Gmail', icon: 'fa-envelope', color: '#DB4437' },
    { value: 'TikTok', label: 'TikTok', icon: 'fa-tiktok', color: '#000000' },
  ];

  const availablePages = [
    { label: 'Home', path: '/' },
    { label: 'About Us', path: '/about/about-us' },
    { label: 'Vision & Mission', path: '/about/vision' },
    { label: 'Message', path: '/about/message' },
    { label: 'Our Team', path: '/about/team' },
    { label: 'Committee Member', path: '/about/committee' },
    { label: 'Admission', path: '/academic/admission' },
    { label: 'Gallery', path: '/media/gallery' },
    { label: 'Notice Board', path: '/engagement/notice' },
    { label: 'Rules & Regs', path: '/academic/rules' },
    { label: 'Facilities', path: '/academic/facilities' },
    { label: 'Contact', path: '/engagement/contact' },
    { label: 'Alumni Record', path: '/achievements/alumni' },
    { label: 'Merit Achievers', path: '/achievements/merit' },
    { label: 'Downloads', path: '/achievements/downloads' }
  ];

  useEffect(() => {
    fetchFooter();
  }, []);

  const fetchFooter = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setFooter({
          ...footer,
          ...data,
          social_links: data.social_links || '[]'
        });
        if (data.footer_logo) setLogoPreview(`${API_URL}${data.footer_logo}`);
      }
    } catch (err) {
      console.error("Failed to fetch footer settings", err);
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
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token');
      let currentLogoUrl = footer.footer_logo;
      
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
        body: JSON.stringify({ ...footer, footer_logo: currentLogoUrl })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Footer configuration published!' });
        setLogoFile(null);
        fetchFooter();
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const addSocialRow = () => {
    const current = JSON.parse(footer.social_links || '[]');
    const newLinks = [...current, { platform: 'Facebook', url: '', visible: true }];
    setFooter({ ...footer, social_links: JSON.stringify(newLinks) });
  };

  const setSocialValue = (index, field, value) => {
    const current = JSON.parse(footer.social_links || '[]');
    current[index][field] = value;
    setFooter({ ...footer, social_links: JSON.stringify(current) });
  };

  const deleteSocialRow = (index) => {
    const current = JSON.parse(footer.social_links || '[]');
    const newLinks = current.filter((_, i) => i !== index);
    setFooter({ ...footer, social_links: JSON.stringify(newLinks) });
  };

  const toggleLink = (columnKey, page) => {
    const currentLinks = JSON.parse(footer[columnKey] || '[]');
    const exists = currentLinks.find(l => l.path === page.path);
    let newLinks = exists ? currentLinks.filter(l => l.path !== page.path) : [...currentLinks, page].slice(0, 8);
    setFooter({ ...footer, [columnKey]: JSON.stringify(newLinks) });
  };

  if (loading) return <Spinner text="Loading footer configuration..." container />;

  const socialLinksArray = Array.isArray(footer.social_links)
    ? footer.social_links
    : (() => { try { return JSON.parse(footer.social_links || '[]'); } catch { return []; } })();

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Website Footer Configuration</h3>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        
        <ConfigCard title="Institutional Branding">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
            <div>
              <label style={labelStyle}>FOOTER LOGO</label>
              <div style={{ 
                border: '1.5px solid #dce8e8', 
                padding: '10px', 
                textAlign: 'center', 
                borderRadius: '4px', 
                position: 'relative', 
                height: '140px', 
                background: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden'
              }}>
                {logoPreview ? (
                  <img src={logoPreview} alt="Footer Logo" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                ) : (
                  <div style={{ color: '#94a3b8' }}>
                    <ImageIcon size={24} style={{ margin: '0 auto 5px', display: 'block' }} />
                    <p style={{ fontSize: '9px', fontWeight: '700' }}>UPLOAD LOGO</p>
                  </div>
                )}
                <input type="file" onChange={handleLogoChange} accept="image/*" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
              </div>
            </div>
            <div>
              <label style={labelStyle}>ABOUT US SUMMARY (Visible if no logo)</label>
              <div style={{ border: '1px solid var(--gray-border)', borderRadius: '4px', overflow: 'hidden' }}>
                <JoditEditor
                  ref={editor}
                  value={footer.footer_about}
                  config={editorConfig}
                  onBlur={newContent => setFooter({ ...footer, footer_about: newContent })}
                />
              </div>
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>PUBLIC EMAIL</label>
              <input type="text" value={footer.footer_email} onChange={e => setFooter({...footer, footer_email: e.target.value})} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>PUBLIC PHONE</label>
              <input type="text" value={footer.footer_phone} onChange={e => setFooter({...footer, footer_phone: e.target.value})} style={inputStyle} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>COPYRIGHT FOOTER NOTICE</label>
            <input type="text" value={footer.copyright_text} onChange={e => setFooter({...footer, copyright_text: e.target.value})} style={inputStyle} />
          </div>
        </ConfigCard>

        <ConfigCard title="Navigation Columns">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div>
              <label style={labelStyle}>COLUMN 1 TITLE</label>
              <input type="text" value={footer.footer_col1_title} onChange={e => setFooter({...footer, footer_col1_title: e.target.value})} style={inputStyle} />
              <div style={{ marginTop: '12px', border: '1.5px solid #dce8e8', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ maxHeight: '180px', overflowY: 'auto', background: '#fff', padding: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {availablePages.map(p => {
                    const active = JSON.parse(footer.footer_col1_links || '[]').find(l => l.path === p.path);
                    return (
                      <span key={p.path} onClick={() => toggleLink('footer_col1_links', p)} style={{
                        padding: '4px 10px', fontSize: '11px', borderRadius: '2px', cursor: 'pointer', fontWeight: '700',
                        background: active ? '#0583ad' : '#fff', color: active ? '#fff' : '#64748b', border: '1.5px solid #0583ad'
                      }}>{p.label}</span>
                    )
                  })}
                </div>
              </div>
            </div>
            <div>
              <label style={labelStyle}>COLUMN 2 TITLE</label>
              <input type="text" value={footer.footer_col2_title} onChange={e => setFooter({...footer, footer_col2_title: e.target.value})} style={inputStyle} />
              <div style={{ marginTop: '12px', border: '1.5px solid #dce8e8', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ maxHeight: '180px', overflowY: 'auto', background: '#fff', padding: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {availablePages.map(p => {
                    const active = JSON.parse(footer.footer_col2_links || '[]').find(l => l.path === p.path);
                    return (
                      <span key={p.path} onClick={() => toggleLink('footer_col2_links', p)} style={{
                        padding: '4px 10px', fontSize: '11px', borderRadius: '2px', cursor: 'pointer', fontWeight: '700',
                        background: active ? '#1e293b' : '#fff', color: active ? '#fff' : '#64748b', border: '1.5px solid #1e293b'
                      }}>{p.label}</span>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </ConfigCard>

      </div>

      <ConfigCard title="Social Connectivity">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
          <Button variant="outline" size="sm" onClick={addSocialRow} icon={Plus}>
            Add Channel
          </Button>
        </div>
        <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                <th style={thStyle}>S.NO</th>
                <th style={thStyle}>PLATFORM</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>ICON</th>
                <th style={thStyle}>PROFILE URL</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>VISIBILITY</th>
                <th style={{ ...thStyle, textAlign: 'center' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {socialLinksArray.map((social, index) => {
                const pInfo = platforms.find(p => p.value === social.platform) || platforms[0];
                return (
                  <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: '#334155' }}>{index + 1}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <SearchableSelect options={platforms} value={social.platform} onChange={v => setSocialValue(index, 'platform', v)} hideSearch={true} menuPortalTarget={document.body} />
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <div style={{ width: '28px', height: '28px', background: pInfo.color, borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', margin: '0 auto', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        {PLATFORM_ICONS[social.platform] || PLATFORM_ICONS.Website}
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <input type="text" style={inputStyle} value={social.url} onChange={e => setSocialValue(index, 'url', e.target.value)} placeholder="https://" />
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <label className="premium-toggle" style={{ margin: '0 auto', display: 'inline-flex' }}>
                        <input 
                          type="checkbox" 
                          checked={social.visible !== false} 
                          onChange={() => setSocialValue(index, 'visible', !social.visible)} 
                        />
                        <span className="slider"></span>
                      </label>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                      <button 
                        type="button"
                        onClick={() => deleteSocialRow(index)} 
                        style={{ background: '#fee2e2', border: 'none', color: '#dc2626', borderRadius: '4px', width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                        title="Remove channel"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ConfigCard>

      {/* Global Actions at the bottom */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', paddingBottom: '24px' }}>
        <Button variant="outline" size="md" onClick={() => fetchFooter()} disabled={loading}>
          Reset All
        </Button>
        <Button variant="primary" size="md" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Footer'}
        </Button>
      </div>

      <AlertModal show={modal.show} onClose={() => setModal({ ...modal, show: false })} title={modal.title} message={modal.message} type={modal.type} />
    </div>
  );
};

const thStyle = { padding: '10px 12px', textAlign: 'left', color: '#475569', fontWeight: '700', borderBottom: '1.5px solid #dce8e8', fontSize: '11px', textTransform: 'uppercase' };
const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff' };

const btnSaveStyle = { height: '38px', padding: '0 24px', backgroundColor: '#0583ad', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', fontSize: '14px' };
const btnResetStyle = { height: '38px', padding: '0 24px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid var(--gray-border)', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', fontSize: '14px' };

const toggleContainerStyle = { display: 'inline-flex', alignItems: 'center', borderRadius: '20px', width: '62px', height: '28px', position: 'relative', flexShrink: 0, cursor: 'pointer', transition: 'background 0.3s' };
const toggleHandleStyle = { position: 'absolute', width: '22px', height: '22px', background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.3s' };
const toggleTextStyle = { fontSize: '10px', fontWeight: '900', position: 'absolute', userSelect: 'none', letterSpacing: '0.5px' };

export default FooterSetup;
