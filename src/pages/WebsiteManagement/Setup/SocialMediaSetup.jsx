import React, { useState, useEffect } from 'react';
import { Trash2, Globe, Plus, ExternalLink, Check, RefreshCw } from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import SearchableSelect from '../../../components/SearchableSelect';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

// High-fidelity SVG platform brand icons
const PLATFORM_ICONS = {
  Facebook: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  ),
  Instagram: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  ),
  YouTube: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  ),
  Twitter: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  ),
  LinkedIn: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  ),
  WhatsApp: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
    </svg>
  ),
  TikTok: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
    </svg>
  ),
  Telegram: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
    </svg>
  ),
  Website: (
    <Globe size={16} />
  )
};

const PLATFORMS = [
  { value: 'Facebook', label: 'Facebook', color: '#1877F2', prefix: 'https://facebook.com/' },
  { value: 'Instagram', label: 'Instagram', color: '#E4405F', prefix: 'https://instagram.com/' },
  { value: 'YouTube', label: 'YouTube', color: '#FF0000', prefix: 'https://youtube.com/@' },
  { value: 'Twitter', label: 'X (Twitter)', color: '#000000', prefix: 'https://x.com/' },
  { value: 'LinkedIn', label: 'LinkedIn', color: '#0A66C2', prefix: 'https://linkedin.com/school/' },
  { value: 'WhatsApp', label: 'WhatsApp Channel', color: '#25D366', prefix: 'https://wa.me/' },
  { value: 'TikTok', label: 'TikTok', color: '#000000', prefix: 'https://tiktok.com/@' },
  { value: 'Telegram', label: 'Telegram', color: '#229ED9', prefix: 'https://t.me/' },
  { value: 'Website', label: 'Website / Other', color: '#0583ad', prefix: 'https://' },
];

const SocialMediaSetup = () => {
  const [socialLinks, setSocialLinks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings?t=${Date.now()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        let links = [];
        if (Array.isArray(data.social_links)) {
          links = data.social_links;
        } else if (typeof data.social_links === 'string' && data.social_links.trim()) {
          try {
            links = JSON.parse(data.social_links);
          } catch (e) {
            links = [];
          }
        }
        
        // If still empty, provide pre-filled common channels for quick convenience
        if (!links || links.length === 0) {
          links = [
            { platform: 'Facebook', url: '', visible: true },
            { platform: 'YouTube', url: '', visible: true },
            { platform: 'Instagram', url: '', visible: true }
          ];
        }
        setSocialLinks(links);
      }
    } catch (err) {
      console.error("Failed to fetch social links", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`, 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ 
          social_links: JSON.stringify(socialLinks) 
        })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Social media links published successfully!' });
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to update social links.' });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally {
      setSaving(false);
    }
  };

  const addSocialRow = () => {
    // Choose the first unused platform if available
    const existing = socialLinks.map(s => s.platform);
    const unused = PLATFORMS.find(p => !existing.includes(p.value));
    const nextPlatform = unused ? unused.value : 'Facebook';
    setSocialLinks([...socialLinks, { platform: nextPlatform, url: '', visible: true }]);
  };

  const setSocialValue = (index, field, value) => {
    const updated = [...socialLinks];
    updated[index] = { ...updated[index], [field]: value };
    setSocialLinks(updated);
  };

  const deleteSocialRow = (index) => {
    setSocialLinks(socialLinks.filter((_, i) => i !== index));
  };

  if (loading) {
    return <Spinner text="Loading social media channels..." container />;
  }

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      {/* Top Banner */}
      <div style={{ 
        background: '#f0fdfa', 
        border: '1px solid #99f6e4', 
        borderRadius: '8px', 
        padding: '16px 20px', 
        marginBottom: '20px', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '15px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ background: '#0d9488', color: '#fff', padding: '10px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Globe size={22} />
          </div>
          <div>
            <h4 style={{ margin: '0 0 3px', color: '#0f766e', fontWeight: '800', fontSize: '15px' }}>
              Social Media & Official Channels
            </h4>
            <p style={{ margin: 0, color: '#14b8a6', fontSize: '13px' }}>
              Connect your website's header, footer, and contact sections with official verified social accounts.
            </p>
          </div>
        </div>

        <button 
          type="button" 
          onClick={addSocialRow} 
          className="btn btn-outline"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '13px', background: '#fff' }}
        >
          <Plus size={16} /> Add Channel
        </button>
      </div>

      {/* Main Table Card */}
      <div style={{ 
        background: '#fff', 
        borderRadius: '8px', 
        border: '1px solid #e2e8f0', 
        overflow: 'hidden', 
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)' 
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ ...thStyle, width: '60px', textAlign: 'center' }}>#</th>
                <th style={{ ...thStyle, width: '220px' }}>PLATFORM</th>
                <th style={{ ...thStyle, width: '70px', textAlign: 'center' }}>ICON</th>
                <th style={{ ...thStyle }}>PROFILE / CHANNEL URL</th>
                <th style={{ ...thStyle, width: '120px', textAlign: 'center' }}>VISIBILITY</th>
                <th style={{ ...thStyle, width: '80px', textAlign: 'center' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {socialLinks.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
                    <Globe size={36} style={{ margin: '0 auto 10px', opacity: 0.3, display: 'block' }} />
                    <p style={{ margin: 0, fontWeight: '600' }}>No social channels added yet.</p>
                    <button 
                      type="button" 
                      onClick={addSocialRow} 
                      className="btn btn-primary"
                      style={{ marginTop: '12px', fontSize: '12px' }}
                    >
                      + Add First Channel
                    </button>
                  </td>
                </tr>
              ) : (
                socialLinks.map((social, index) => {
                  const pInfo = PLATFORMS.find(p => p.value === social.platform) || {
                    value: social.platform,
                    label: social.platform,
                    color: '#0583ad',
                    prefix: 'https://'
                  };
                  const iconElement = PLATFORM_ICONS[social.platform] || PLATFORM_ICONS.Website;

                  return (
                    <tr 
                      key={index} 
                      style={{ 
                        borderBottom: '1px solid #f1f5f9',
                        transition: 'background 0.15s ease'
                      }}
                    >
                      <td style={{ padding: '12px', textAlign: 'center', fontWeight: '700', color: '#64748b' }}>
                        {index + 1}
                      </td>

                      {/* Platform Select */}
                      <td style={{ padding: '12px' }}>
                        <SearchableSelect 
                          options={PLATFORMS} 
                          value={social.platform} 
                          onChange={v => setSocialValue(index, 'platform', v)} 
                          hideSearch={true} 
                          menuPortalTarget={document.body} 
                          style={{ height: '36px' }}
                        />
                      </td>

                      {/* Icon preview */}
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <div 
                          style={{ 
                            width: '32px', 
                            height: '32px', 
                            background: pInfo.color, 
                            borderRadius: '8px', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            color: '#fff', 
                            margin: '0 auto',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                          }}
                          title={pInfo.label}
                        >
                          {iconElement}
                        </div>
                      </td>

                      {/* Profile URL with Test Button */}
                      <td style={{ padding: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input 
                            type="text" 
                            value={social.url} 
                            onChange={e => setSocialValue(index, 'url', e.target.value)} 
                            placeholder={pInfo.prefix ? `e.g. ${pInfo.prefix}yourpage` : 'https://...'} 
                            style={{ 
                              height: '36px', 
                              flex: 1,
                              border: '1px solid #cbd5e1', 
                              borderRadius: '6px', 
                              padding: '0 12px', 
                              fontSize: '13px', 
                              outline: 'none', 
                              color: '#1e293b',
                              background: '#fff'
                            }} 
                          />
                          {social.url && (
                            <a
                              href={social.url.startsWith('http') ? social.url : `https://${social.url}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                width: '36px',
                                height: '36px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                background: '#f8fafc',
                                color: '#0583ad',
                                flexShrink: 0
                              }}
                              title="Test link (open in new tab)"
                            >
                              <ExternalLink size={15} />
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Visibility Toggle */}
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <label className="premium-toggle" style={{ margin: '0 auto', display: 'inline-flex' }}>
                          <input 
                            type="checkbox" 
                            checked={social.visible !== false} 
                            onChange={e => setSocialValue(index, 'visible', e.target.checked)} 
                          />
                          <span className="slider"></span>
                        </label>
                      </td>

                      {/* Delete Action */}
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <button 
                          type="button"
                          onClick={() => deleteSocialRow(index)} 
                          style={{ 
                            background: '#fee2e2', 
                            border: 'none', 
                            color: '#dc2626', 
                            borderRadius: '6px',
                            cursor: 'pointer', 
                            width: '32px',
                            height: '32px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.15s ease'
                          }}
                          title="Remove channel"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Footer */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', paddingBottom: '24px' }}>
        <Button variant="outline" size="md" onClick={fetchSettings}>
          Reset
        </Button>
        <Button 
          variant="primary" 
          size="md"
          onClick={handleSave} 
          disabled={saving} 
        >
          {saving ? 'Publishing...' : 'Publish Changes'}
        </Button>
      </div>

      <AlertModal 
        show={modal.show} 
        onClose={() => setModal({ ...modal, show: false })} 
        title={modal.title} 
        message={modal.message} 
        type={modal.type} 
      />
    </div>
  );
};

const thStyle = { 
  padding: '12px 14px', 
  textAlign: 'left', 
  color: '#475569', 
  fontWeight: '700', 
  fontSize: '11px', 
  textTransform: 'uppercase', 
  letterSpacing: '0.5px' 
};

export default SocialMediaSetup;
