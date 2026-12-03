import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, CheckCircle, AlertCircle, Settings, Save, Sparkles } from 'lucide-react';
import JoditEditor from 'jodit-react';
import API_URL from '../../../config/api';
import ConfirmModal from '../../../components/ConfirmModal';
import { useMinimalEditorConfig } from '../../../utils/editorConfig';
import Button from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';

const ConfigCard = ({ title, children }) => (
  <div style={{ border: '1.5px solid #dce8e8', borderRadius: '4px', background: '#fff', display: 'flex', flexDirection: 'column', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
    <div style={{ background: '#eef6f6', padding: '12px 16px', borderBottom: '1.5px solid #dce8e8', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#0583ad', margin: 0, textTransform: 'uppercase' }}>{title}</h3>
    </div>
    <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {children}
    </div>
  </div>
);

const EmailSetup = () => {
  const navigate = useNavigate();
  const [template, setTemplate] = useState({
    auto_reply_subject: 'Thank you for contacting us',
    auto_reply_heading: 'Namaste, [Name]!',
    auto_reply_body: 'Thank you for reaching out to us. We have received your message and will get back to you as soon as possible.'
  });
  const [commSmtp, setCommSmtp] = useState(null);
  const [templatesList, setTemplatesList] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingAsComm, setSavingAsComm] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const editor = useRef(null);
  const editorConfig = useMinimalEditorConfig('Write your thank-you message here...', 250);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
    try {
      const [wsRes, csRes, tplRes] = await Promise.all([
        fetch(`${API_URL}/api/website/settings`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/api/comm-settings`,    { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/api/comm-templates?type=email`, { headers: { 'Authorization': `Bearer ${token}` } }),
      ]);
      if (wsRes.ok) {
        const data = await wsRes.json();
        setTemplate({
          auto_reply_subject: data.auto_reply_subject || 'Thank you for contacting us',
          auto_reply_heading: data.auto_reply_heading || 'Namaste, [Name]!',
          auto_reply_body:    data.auto_reply_body    || 'Thank you for reaching out to us. We have received your message and will get back to you as soon as possible.'
        });
      }
      if (csRes.ok) setCommSmtp(await csRes.json());
      if (tplRes.ok) setTemplatesList(await tplRes.json());
    } catch (err) {
      console.error('Failed to load email settings', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadTemplate = (tplId) => {
    setSelectedTemplateId(tplId);
    if (!tplId) return;
    const tpl = templatesList.find(t => String(t.id) === String(tplId));
    if (tpl) {
      setTemplate({
        auto_reply_subject: tpl.subject || '',
        auto_reply_heading: 'Namaste, [Name]!',
        auto_reply_body: tpl.body || ''
      });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(template)
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Saved', message: 'Auto-reply template saved successfully!' });
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to save template.' });
      }
    } catch {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsCommTemplate = async () => {
    const tplName = prompt("Enter a name for this new Communication Template:", "Website Auto-Reply Template");
    if (!tplName) return;

    setSavingAsComm(true);
    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/comm-templates`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: tplName,
          type: 'email',
          subject: template.auto_reply_subject,
          body: template.auto_reply_body
        })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Template Saved', message: 'Successfully added template to Communication Templates!' });
        // Refresh templates list
        const tplRes = await fetch(`${API_URL}/api/comm-templates?type=email`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (tplRes.ok) setTemplatesList(await tplRes.json());
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to save template.' });
      }
    } catch {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error.' });
    } finally {
      setSavingAsComm(false);
    }
  };

  if (loading) {
    return (
      <div className="module-container">
        <Spinner text="Loading email configuration..." container />
      </div>
    );
  }

  const smtpConfigured = commSmtp && commSmtp.email_enabled && commSmtp.smtp_host;
  const smtpUser = commSmtp?.from_email || commSmtp?.smtp_username || '—';
  const smtpHost = commSmtp?.smtp_host || '';

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#1e293b', margin: 0 }}>Shared Email Setup</h3>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
          Configure your visitor auto-reply template. SMTP delivery settings are fully unified with Communication Setup.
        </p>
      </div>

      {/* ── SMTP STATUS BANNER ─────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 18px', borderRadius: '4px', marginBottom: '20px',
        border: `1.5px solid ${smtpConfigured ? '#bbf7d0' : '#fecaca'}`,
        background: smtpConfigured ? '#f0fdf4' : '#fff5f5'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {smtpConfigured
            ? <CheckCircle size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
            : <AlertCircle  size={20} style={{ color: '#dc2626', flexShrink: 0 }} />
          }
          <div>
            <p style={{ margin: 0, fontWeight: '700', fontSize: '13px', color: smtpConfigured ? '#15803d' : '#b91c1c' }}>
              {smtpConfigured ? 'SMTP Connected — Email Delivery Ready' : "SMTP Not Configured — Emails Won't Send"}
            </p>
            {smtpConfigured
              ? <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#166534' }}>
                  Using <strong>{smtpUser}</strong> via <strong>{smtpHost}</strong>
                </p>
              : <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#991b1b' }}>
                  Go to <strong>Communication → Setup → Email Configuration</strong> to add your SMTP credentials.
                </p>
              }
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/communication/setup/email', { state: { tab: 'email' } })}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            padding: '6px 14px', borderRadius: '3px', fontSize: '12px', fontWeight: '700',
            background: smtpConfigured ? '#dcfce7' : '#fee2e2',
            color: smtpConfigured ? '#166534' : '#991b1b',
            border: `1px solid ${smtpConfigured ? '#86efac' : '#fca5a5'}`,
            whiteSpace: 'nowrap', cursor: 'pointer'
          }}
        >
          <Settings size={13} />
          Configure SMTP
        </button>
      </div>

      {/* ── INFO TIP ──────────────────────────────────────────────────── */}
      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '12px 16px', borderRadius: '4px', marginBottom: '20px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <Info size={18} style={{ color: '#2563eb', marginTop: '2px', flexShrink: 0 }} />
        <div>
          <p style={{ margin: 0, fontSize: '13px', color: '#1e40af', fontWeight: '600' }}>Auto-Reply Templates Integration</p>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#1e40af' }}>
            This template is automatically sent to visitors who fill in your website's contact form.
            You can load any pre-existing email template from the shared Communication Templates, or save this custom reply back as a Communication template.
          </p>
        </div>
      </div>

      {/* ── TEMPLATE LOAD SELECTOR ────────────────────────────────────────── */}
      <div style={{ marginBottom: '20px', padding: '15px', background: '#fff', border: '1.5px solid var(--gray-border)', borderRadius: '4px' }}>
        <label style={labelStyle}>Load from Shared Communication Templates</label>
        <select
          value={selectedTemplateId}
          onChange={e => handleLoadTemplate(e.target.value)}
          style={{ ...inputStyle, width: '100%', height: '36px' }}
        >
          <option value="">-- Select an email template to import subject & body --</option>
          {templatesList.map(t => (
            <option key={t.id} value={t.id}>{t.name} (Subject: {t.subject})</option>
          ))}
        </select>
      </div>

      {/* ── TEMPLATE FORM ─────────────────────────────────────────────── */}
      <ConfigCard title="Visitor Auto-Reply Design">
        <div>
          <label style={labelStyle}>EMAIL SUBJECT</label>
          <input
            type="text"
            value={template.auto_reply_subject}
            onChange={e => setTemplate({ ...template, auto_reply_subject: e.target.value })}
            style={inputStyle}
            placeholder="Thank you for contacting us"
          />
        </div>
        <div>
          <label style={labelStyle}>WELCOME HEADING</label>
          <input
            type="text"
            value={template.auto_reply_heading}
            onChange={e => setTemplate({ ...template, auto_reply_heading: e.target.value })}
            style={inputStyle}
            placeholder="Namaste, [Name]!"
          />
        </div>
        <div>
          <label style={labelStyle}>MESSAGE BODY</label>
          <div style={{ border: '1px solid var(--gray-border)', borderRadius: '2px', overflow: 'hidden' }}>
            <JoditEditor
              ref={editor}
              value={template.auto_reply_body}
              config={editorConfig}
              onBlur={newContent => setTemplate({ ...template, auto_reply_body: newContent })}
            />
          </div>
          <p style={{ margin: '8px 0 0 0', fontSize: '11px', color: '#64748b' }}>
            Tip: Use <strong>[Name]</strong> for visitor name and <strong>[SchoolName]</strong> for your school name.
          </p>
        </div>
      </ConfigCard>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', paddingBottom: '24px' }}>
        <Button
          variant="primary"
          size="md"
          icon={Save}
          onClick={handleSave}
          disabled={saving || !smtpConfigured}
          title={!smtpConfigured ? 'Configure SMTP first in Communication → Setup' : ''}
        >
          {saving ? 'Saving...' : 'Save Template'}
        </Button>

        <Button
          variant="secondary"
          size="md"
          icon={Sparkles}
          onClick={handleSaveAsCommTemplate}
          disabled={savingAsComm || !template.auto_reply_subject || !template.auto_reply_body}
          style={{ background: '#0f766e', borderColor: '#0f766e', color: '#fff' }}
        >
          {savingAsComm ? 'Saving to Comm...' : 'Save as Comm Template'}
        </Button>
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={() => setModal({ ...modal, show: false })}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel="Okay"
      />
    </div>
  );
};

const labelStyle = { fontSize: '11px', color: '#475569', fontWeight: '800', display: 'block', marginBottom: '6px', textTransform: 'uppercase' };
const inputStyle = { width: '100%', height: '32px', border: '1px solid var(--gray-border)', borderRadius: '2px', padding: '0 10px', fontSize: '13px', color: '#334155', outline: 'none', background: '#fff', boxSizing: 'border-box' };
const btnSaveStyle = { height: '38px', padding: '0 24px', backgroundColor: '#0583ad', color: '#fff', border: 'none', borderRadius: '2px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', fontSize: '14px', transition: '0.3s' };

export default EmailSetup;
