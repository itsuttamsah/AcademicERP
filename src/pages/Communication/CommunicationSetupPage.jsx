import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Mail, MessageSquare, Eye, EyeOff, Save, Send,
  CheckCircle, ShieldCheck, Info, Bell, Settings,
} from 'lucide-react';
import API_URL from '../../config/api';
import AlertModal from '../../components/AlertModal';
import TabNavigation from '../../components/TabNavigation';
import Button from '../../components/ui/Button';

// ── Constants ──────────────────────────────────────────────────────────────────
const TABS = [
  { label: 'GENERAL',       path: '/communication/setup' },
  { label: 'EMAIL',         path: '/communication/setup/email' },
  { label: 'SMS',           path: '/communication/setup/sms' },
  { label: 'NOTIFICATIONS', path: '/communication/setup/notifications' },
  { label: 'PERMISSIONS',   path: '/communication/setup/permissions' },
];

const SUB_TABS = [
  { key: 'general',       label: 'General Settings',       path: '/communication/setup' },
  { key: 'email',         label: 'Email Configuration',    path: '/communication/setup/email' },
  { key: 'sms',           label: 'SMS Configuration',      path: '/communication/setup/sms' },
  { key: 'notifications', label: 'Notification Settings',  path: '/communication/setup/notifications' },
  { key: 'permissions',   label: 'Permissions',            path: '/communication/setup/permissions' },
];

const SMS_PRESET_LABELS = {
  sparrow_sms: 'Sparrow SMS',
  custom: 'Custom Gateway',
};

const getAuthHeader = () => {
  const token = localStorage.getItem('erp_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// ── Toggle Switch (project style) ─────────────────────────────────────────────
const Toggle = ({ value, onChange, disabled }) => (
  <div
    onClick={() => !disabled && onChange()}
    style={{
      display: 'inline-flex', alignItems: 'center',
      borderRadius: '20px', width: '62px', height: '28px',
      position: 'relative', flexShrink: 0,
      background: value ? 'var(--primary)' : '#cbd5e1',
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'background 0.3s', opacity: disabled ? 0.6 : 1,
    }}
  >
    <div style={{
      position: 'absolute', width: '22px', height: '22px',
      background: '#fff', borderRadius: '50%',
      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      left: value ? '36px' : '4px', transition: 'left 0.3s',
    }} />
    <span style={{
      fontSize: '10px', fontWeight: '900', position: 'absolute',
      color: value ? '#fff' : '#64748b',
      left: value ? '8px' : '30px',
      userSelect: 'none', letterSpacing: '0.5px',
    }}>
      {value ? 'YES' : 'NO'}
    </span>
  </div>
);

// ── Main Component ─────────────────────────────────────────────────────────────
const CommunicationSetupPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const getTabFromLocation = useCallback((loc) => {
    if (loc?.state?.tab) return loc.state.tab;
    const path = (loc?.pathname || '').toLowerCase();
    if (path.endsWith('/email') || path.includes('/setup/email')) return 'email';
    if (path.endsWith('/sms') || path.includes('/setup/sms')) return 'sms';
    if (path.endsWith('/notifications') || path.includes('/setup/notifications')) return 'notifications';
    if (path.endsWith('/permissions') || path.includes('/setup/permissions')) return 'permissions';
    return 'general';
  }, []);

  // ── Active sub-tab ─────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState(() => getTabFromLocation(location));

  useEffect(() => {
    setActiveTab(getTabFromLocation(location));
  }, [location, getTabFromLocation]);

  // ── Email state ────────────────────────────────────────────────────────────
  const [emailEnabled,     setEmailEnabled]     = useState(false);
  const [smtpHost,         setSmtpHost]         = useState('');
  const [smtpPort,         setSmtpPort]         = useState(587);
  const [smtpSecure,       setSmtpSecure]       = useState(false);
  const [smtpUsername,     setSmtpUsername]     = useState('');
  const [smtpPassword,     setSmtpPassword]     = useState('');
  const [hasSmtpPassword,  setHasSmtpPassword]  = useState(false);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [fromEmail,        setFromEmail]        = useState('');
  const [fromName,         setFromName]         = useState('');

  // ── Incoming Mail (IMAP) — feeds the SchoolMailBox inbox ─────────────────
  const [imapEnabled,      setImapEnabled]      = useState(false);
  const [imapHost,         setImapHost]         = useState('');
  const [imapPort,         setImapPort]         = useState(993);
  const [imapSecure,       setImapSecure]       = useState(true);
  const [imapUsername,     setImapUsername]     = useState('');
  const [imapPassword,     setImapPassword]     = useState('');
  const [hasImapPassword,  setHasImapPassword]  = useState(false);
  const [showImapPassword, setShowImapPassword] = useState(false);
  const [imapTesting,      setImapTesting]      = useState(false);

  // ── SMS state ──────────────────────────────────────────────────────────────
  const [smsEnabled,        setSmsEnabled]        = useState(false);
  const [smsProvider,       setSmsProvider]       = useState('custom');
  const [smsApiUrl,         setSmsApiUrl]         = useState('');
  const [smsHttpMethod,     setSmsHttpMethod]     = useState('POST');
  const [smsPayloadTemplate, setSmsPayloadTemplate] = useState('');
  const [smsApiKey,         setSmsApiKey]         = useState('');
  const [hasSmsApiKey,      setHasSmsApiKey]      = useState(false);
  const [showSmsApiKey,     setShowSmsApiKey]     = useState(false);
  const [smsApiSecret,      setSmsApiSecret]      = useState('');
  const [hasSmsApiSecret,   setHasSmsApiSecret]   = useState(false);
  const [showSmsApiSecret,  setShowSmsApiSecret]  = useState(false);
  const [smsSenderId,       setSmsSenderId]       = useState('');
  const [smsPresets,        setSmsPresets]        = useState([]);

  // ── General state ──────────────────────────────────────────────────────────
  const [prefLang, setPrefLang] = useState('English');
  const [timeZone, setTimeZone] = useState('Asia/Kathmandu (UTC+05:45)');

  // ── Notification state ─────────────────────────────────────────────────────
  const [pushNotif,  setPushNotif]  = useState(() => localStorage.getItem('erp_push_notif_enabled') !== 'false');
  const [notifSound, setNotifSound] = useState(() => localStorage.getItem('erp_notif_sound_enabled') !== 'false');
  const [notifFreq,  setNotifFreq]  = useState('instant');

  // ── Permissions state ──────────────────────────────────────────────────────
  const [studentMessaging, setStudentMessaging] = useState(true);
  const [parentComm,       setParentComm]       = useState(true);
  const [groupCreation,    setGroupCreation]    = useState(true);
  const [attachmentLimit,  setAttachmentLimit]  = useState(10);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [loading,      setLoading]      = useState(true);
  const [emailSaving,  setEmailSaving]  = useState(false);
  const [smsSaving,    setSmsSaving]    = useState(false);
  const [testEmailTo,  setTestEmailTo]  = useState('');
  const [testSmsTo,    setTestSmsTo]    = useState('');
  const [testSending,  setTestSending]  = useState(false);

  // ── AlertModal state ───────────────────────────────────────────────────────
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const showAlert = (title, message, type = 'success') =>
    setAlert({ show: true, title, message, type });

  // ── Load settings ──────────────────────────────────────────────────────────
  const loadSettings = useCallback(async () => {
    try {
      const [settingsRes, presetsRes] = await Promise.all([
        fetch(`${API_URL}/api/comm-settings`,             { headers: getAuthHeader() }),
        fetch(`${API_URL}/api/comm-settings/sms-presets`, { headers: getAuthHeader() }),
      ]);

      if (settingsRes.ok) {
        const d = await settingsRes.json();
        setEmailEnabled(!!d.email_enabled);
        setSmtpHost(d.smtp_host || '');
        setSmtpPort(d.smtp_port || 587);
        setSmtpSecure(!!d.smtp_secure);
        setSmtpUsername(d.smtp_username || '');
        setHasSmtpPassword(!!d.has_smtp_password);
        setFromEmail(d.from_email || '');
        setFromName(d.from_name || '');
        setImapEnabled(!!d.imap_enabled);
        setImapHost(d.imap_host || '');
        setImapPort(d.imap_port || 993);
        setImapSecure(d.imap_secure !== false);
        setImapUsername(d.imap_username || '');
        setHasImapPassword(!!d.has_imap_password);
        setSmsEnabled(!!d.sms_enabled);
        setSmsProvider(d.sms_provider || 'custom');
        setSmsApiUrl(d.sms_api_url || '');
        setSmsHttpMethod(d.sms_http_method || 'POST');
        setSmsPayloadTemplate(d.sms_payload_template || '');
        setHasSmsApiKey(!!d.has_sms_api_key);
        setHasSmsApiSecret(!!d.has_sms_api_secret);
        setSmsSenderId(d.sms_sender_id || '');
      }
      if (presetsRes.ok) setSmsPresets(await presetsRes.json());
    } catch (err) {
      console.error('Failed to load communication settings', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  // ── Apply SMS preset ───────────────────────────────────────────────────────
  const applyPreset = (preset) => {
    setSmsProvider(preset.key);
    setSmsApiUrl(preset.sms_api_url || '');
    setSmsHttpMethod(preset.sms_http_method || 'POST');
    setSmsPayloadTemplate(preset.sms_payload_template || '');
  };

  // ── Save Email ─────────────────────────────────────────────────────────────
  const saveEmail = async (e) => {
    e.preventDefault();
    setEmailSaving(true);
    try {
      const payload = {
        email_enabled: emailEnabled,
        smtp_host: smtpHost,
        smtp_port: Number(smtpPort) || 587,
        smtp_secure: smtpSecure,
        smtp_username: smtpUsername,
        from_email: fromEmail,
        from_name: fromName,
        imap_enabled: imapEnabled,
        imap_host: imapHost,
        imap_port: Number(imapPort) || 993,
        imap_secure: imapSecure,
        imap_username: imapUsername,
      };
      if (smtpPassword) payload.smtp_password = smtpPassword;
      if (imapPassword) payload.imap_password = imapPassword;

      const res  = await fetch(`${API_URL}/api/comm-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');

      showAlert('Email Settings Saved', 'Your outgoing (SMTP) and incoming (IMAP) mail configuration has been saved successfully.', 'success');
      if (smtpPassword) { setHasSmtpPassword(true); setSmtpPassword(''); }
      if (imapPassword) { setHasImapPassword(true); setImapPassword(''); }
    } catch (err) {
      showAlert('Save Failed', err.message || 'Failed to save email settings', 'error');
    } finally {
      setEmailSaving(false);
    }
  };

  // ── Save SMS ───────────────────────────────────────────────────────────────
  const saveSms = async (e) => {
    e.preventDefault();
    setSmsSaving(true);
    try {
      const payload = {
        sms_enabled: smsEnabled,
        sms_provider: smsProvider,
        sms_api_url: smsApiUrl,
        sms_http_method: smsHttpMethod,
        sms_payload_template: smsPayloadTemplate,
        sms_sender_id: smsSenderId,
      };
      if (smsApiKey)    payload.sms_api_key    = smsApiKey;
      if (smsApiSecret) payload.sms_api_secret = smsApiSecret;

      const res  = await fetch(`${API_URL}/api/comm-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');

      showAlert('SMS Settings Saved', 'Your SMS gateway configuration has been saved successfully.', 'success');
      if (smsApiKey)    { setHasSmsApiKey(true);    setSmsApiKey(''); }
      if (smsApiSecret) { setHasSmsApiSecret(true); setSmsApiSecret(''); }
    } catch (err) {
      showAlert('Save Failed', err.message || 'Failed to save SMS settings', 'error');
    } finally {
      setSmsSaving(false);
    }
  };

  // ── Send test email ────────────────────────────────────────────────────────
  const sendTestEmail = async () => {
    if (!testEmailTo) return;
    setTestSending(true);
    try {
      const res  = await fetch(`${API_URL}/api/comm-settings/test-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({ to: testEmailTo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test email');
      showAlert('Test Email Sent', data.message || `Test email sent to ${testEmailTo}`, 'success');
    } catch (err) {
      showAlert('Test Failed', err.message, 'error');
    } finally {
      setTestSending(false);
    }
  };

  // ── Test IMAP (incoming mail) connection ─────────────────────────────────
  const testImapConnection = async () => {
    setImapTesting(true);
    try {
      const res  = await fetch(`${API_URL}/api/comm-settings/test-imap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to connect');
      showAlert('IMAP Connection Successful', data.message || 'Connected to the incoming mail server successfully.', 'success');
    } catch (err) {
      showAlert('Connection Failed', err.message || 'Failed to connect to the IMAP server', 'error');
    } finally {
      setImapTesting(false);
    }
  };

  // ── Send test SMS ──────────────────────────────────────────────────────────
  const sendTestSms = async () => {
    if (!testSmsTo) return;
    setTestSending(true);
    try {
      const res  = await fetch(`${API_URL}/api/comm-settings/test-sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({ phone: testSmsTo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test SMS');
      showAlert('Test SMS Sent', data.message || `Test SMS sent to ${testSmsTo}`, 'success');
    } catch (err) {
      showAlert('Test Failed', err.message, 'error');
    } finally {
      setTestSending(false);
    }
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="module-container">
        <p style={{ color: '#94a3b8', fontSize: '13px', padding: '20px' }}>
          Loading communication settings...
        </p>
      </div>
    );
  }


  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="module-container">

      {/* ── Tab Navigation — project standard ─────────────────────────── */}
      <div className="tab-nav">
        {SUB_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            className={`tab-nav-link${activeTab === t.key ? ' active' : ''}`}
            onClick={() => {
              setActiveTab(t.key);
              navigate(t.path, { state: { tab: t.key } });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Content Area ────────────────────────────────────────────────── */}
      <div className="sub-tab-content">

        {/* ════════ TAB: GENERAL ════════════════════════════════════════ */}
        {activeTab === 'general' && (
          <div className="form-section">
            <div style={{ marginBottom: '18px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                General Communication Settings
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                Configure the default language and timezone for all outgoing communications.
              </p>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Default Communication Language</label>
                <select value={prefLang} onChange={e => setPrefLang(e.target.value)}>
                  <option value="English">English</option>
                  <option value="Nepali">Nepali</option>
                  <option value="Bilingual">Bilingual (English + Nepali)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Time Zone</label>
                <input type="text" value={timeZone} onChange={e => setTimeZone(e.target.value)} readOnly />
              </div>
            </div>
          </div>
        )}

        {/* ════════ TAB: EMAIL ══════════════════════════════════════════ */}
        {activeTab === 'email' && (
          <form onSubmit={saveEmail}>
            <div className="form-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                    Email (SMTP) Configuration
                  </h3>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                    Works with any standard SMTP provider — Gmail, Outlook, SendGrid, or your own mail server.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
                    {emailEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <Toggle value={emailEnabled} onChange={() => setEmailEnabled(v => !v)} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>SMTP Host</label>
                  <input type="text" placeholder="smtp.yourdomain.com" value={smtpHost}
                    onChange={e => setSmtpHost(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>SMTP Port <span style={{ color: '#94a3b8', fontWeight: 400 }}>(587 or 465)</span></label>
                  <input type="number" placeholder="587" value={smtpPort}
                    onChange={e => setSmtpPort(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>SMTP Username</label>
                  <input type="text" placeholder="noreply@yourschool.edu.np" value={smtpUsername}
                    onChange={e => setSmtpUsername(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>SMTP Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showSmtpPassword ? 'text' : 'password'}
                      placeholder={hasSmtpPassword ? '•••••••• (unchanged)' : 'Enter password'}
                      value={smtpPassword}
                      onChange={e => setSmtpPassword(e.target.value)}
                      style={{ paddingRight: '40px' }}
                    />
                    <button type="button" onClick={() => setShowSmtpPassword(v => !v)}
                      style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                      {showSmtpPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {hasSmtpPassword && !smtpPassword && (
                    <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <CheckCircle size={12} /> Password is set — leave blank to keep it
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label>From Name</label>
                  <input type="text" placeholder="Your School Name" value={fromName}
                    onChange={e => setFromName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>From Email</label>
                  <input type="email" placeholder="noreply@yourschool.edu.np" value={fromEmail}
                    onChange={e => setFromEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Use SSL (port 465)</label>
                  <div style={{ paddingTop: '6px' }}>
                    <Toggle value={smtpSecure} onChange={() => setSmtpSecure(v => !v)} />
                  </div>
                </div>
              </div>
            </div>

            {/* ── Incoming Mail (IMAP) — SchoolMailBox auto-import ────────── */}
            <div className="form-section" style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                    Incoming Mail (IMAP)
                  </h3>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                    When someone emails the school's address, it's pulled in automatically and appears in the SchoolMailBox Inbox — checked every 2 minutes.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
                    {imapEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <Toggle value={imapEnabled} onChange={() => setImapEnabled(v => !v)} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>IMAP Host</label>
                  <input type="text" placeholder="imap.yourdomain.com" value={imapHost}
                    onChange={e => setImapHost(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>IMAP Port <span style={{ color: '#94a3b8', fontWeight: 400 }}>(993 or 143)</span></label>
                  <input type="number" placeholder="993" value={imapPort}
                    onChange={e => setImapPort(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>IMAP Username</label>
                  <input type="text" placeholder="info@yourschool.edu.np" value={imapUsername}
                    onChange={e => setImapUsername(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>IMAP Password</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showImapPassword ? 'text' : 'password'}
                      placeholder={hasImapPassword ? '•••••••• (unchanged)' : 'Enter password'}
                      value={imapPassword}
                      onChange={e => setImapPassword(e.target.value)}
                      style={{ paddingRight: '40px' }}
                    />
                    <button type="button" onClick={() => setShowImapPassword(v => !v)}
                      style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                      {showImapPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {hasImapPassword && !imapPassword && (
                    <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <CheckCircle size={12} /> Password is set — leave blank to keep it
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label>Use SSL/TLS (port 993)</label>
                  <div style={{ paddingTop: '6px' }}>
                    <Toggle value={imapSecure} onChange={() => setImapSecure(v => !v)} />
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '10px' }}>
                <Button
                  type="button"
                  variant="outline"
                  icon={ShieldCheck}
                  onClick={testImapConnection}
                  disabled={imapTesting || !imapHost || !imapUsername}
                >
                  {imapTesting ? 'Testing Connection...' : 'Test IMAP Connection'}
                </Button>
                <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '10px' }}>
                  Same account as SMTP above usually works — most providers (Gmail, Outlook, cPanel, etc.) support both.
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="form-btn-row" style={{ marginTop: '4px' }}>
              <Button type="submit" variant="primary" icon={Save} disabled={emailSaving}>
                {emailSaving ? 'Saving...' : 'Save Email Settings'}
              </Button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                <input
                  type="email"
                  placeholder="Send test to (email)..."
                  value={testEmailTo}
                  onChange={e => setTestEmailTo(e.target.value)}
                  style={{ height: '34px', padding: '0 10px', border: '1px solid #cbd5e1', borderRadius: '2px', fontSize: '13px', width: '220px', outline: 'none' }}
                />
                <Button
                  type="button"
                  variant="outline"
                  icon={Send}
                  onClick={sendTestEmail}
                  disabled={testSending || !testEmailTo}
                >
                  {testSending ? 'Sending...' : 'Send Test'}
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* ════════ TAB: SMS ════════════════════════════════════════════ */}
        {activeTab === 'sms' && (
          <form onSubmit={saveSms}>
            <div className="form-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                    SMS Gateway Configuration
                  </h3>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                    Works with any HTTP-based SMS provider. Pick a preset or configure a custom gateway.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
                    {smsEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <Toggle value={smsEnabled} onChange={() => setSmsEnabled(v => !v)} />
                </div>
              </div>

              {/* Preset Pills */}
              {smsPresets.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
                  {smsPresets.map(p => (
                    <button key={p.key} type="button"
                      className={`btn ${smsProvider === p.key ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '4px 14px', fontSize: '12px', height: '30px' }}
                      onClick={() => applyPreset(p)}>
                      {SMS_PRESET_LABELS[p.key] || p.key}
                    </button>
                  ))}
                </div>
              )}

              <div className="form-row">
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Gateway API URL</label>
                  <input type="text" placeholder="https://api.yourgateway.com/v2/sms/" value={smsApiUrl}
                    onChange={e => setSmsApiUrl(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>HTTP Method</label>
                  <select value={smsHttpMethod} onChange={e => setSmsHttpMethod(e.target.value)}>
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Sender ID</label>
                  <input type="text" placeholder="Your approved sender name" value={smsSenderId}
                    onChange={e => setSmsSenderId(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>API Key / Token</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input type={showSmsApiKey ? 'text' : 'password'}
                      placeholder={hasSmsApiKey ? '•••••••• (unchanged)' : 'Enter API key'}
                      value={smsApiKey} onChange={e => setSmsApiKey(e.target.value)}
                      style={{ paddingRight: '40px' }} />
                    <button type="button" onClick={() => setShowSmsApiKey(v => !v)}
                      style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                      {showSmsApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {hasSmsApiKey && !smsApiKey && (
                    <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <CheckCircle size={12} /> Key is set — leave blank to keep it
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label>API Secret <span style={{ color: '#94a3b8', fontWeight: 400 }}>(if required)</span></label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input type={showSmsApiSecret ? 'text' : 'password'}
                      placeholder={hasSmsApiSecret ? '•••••••• (unchanged)' : 'Optional'}
                      value={smsApiSecret} onChange={e => setSmsApiSecret(e.target.value)}
                      style={{ paddingRight: '40px' }} />
                    <button type="button" onClick={() => setShowSmsApiSecret(v => !v)}
                      style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                      {showSmsApiSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {hasSmsApiSecret && !smsApiSecret && (
                    <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                      <CheckCircle size={12} /> Secret is set — leave blank to keep it
                    </span>
                  )}
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Payload Template</label>
                  <textarea
                    rows={3}
                    placeholder="token={api_key}&from={sender_id}&to={phone}&text={message}"
                    value={smsPayloadTemplate}
                    onChange={e => setSmsPayloadTemplate(e.target.value)}
                    style={{ padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '12.5px', fontFamily: 'monospace', resize: 'vertical', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                  />
                  <span style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>
                    Placeholders: <code>{'{api_key}'}</code>, <code>{'{api_secret}'}</code>, <code>{'{sender_id}'}</code>, <code>{'{phone}'}</code>, <code>{'{message}'}</code>
                  </span>
                </div>
              </div>

              {/* Security note */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', background: '#f8fafc', borderRadius: '4px', padding: '10px 12px', marginTop: '12px' }}>
                <Info size={14} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.5 }}>
                  Credentials are encrypted before being stored and are never sent back to the browser in plain text.
                </span>
              </div>
            </div>

            <div className="form-btn-row" style={{ marginTop: '4px' }}>
              <Button type="submit" variant="primary" icon={Save} disabled={smsSaving}>
                {smsSaving ? 'Saving...' : 'Save SMS Settings'}
              </Button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                <input
                  type="tel"
                  placeholder="Send test to (98XXXXXXXX)..."
                  value={testSmsTo}
                  onChange={e => setTestSmsTo(e.target.value)}
                  style={{ height: '34px', padding: '0 10px', border: '1px solid #cbd5e1', borderRadius: '2px', fontSize: '13px', width: '220px', outline: 'none' }}
                />
                <Button
                  type="button"
                  variant="outline"
                  icon={Send}
                  onClick={sendTestSms}
                  disabled={testSending || !testSmsTo}
                >
                  {testSending ? 'Sending...' : 'Send Test'}
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* ════════ TAB: NOTIFICATIONS ══════════════════════════════════ */}
        {activeTab === 'notifications' && (
          <div className="form-section">
            <div style={{ marginBottom: '18px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                Notification Preferences
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                Control how and when push notifications are delivered to users.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '4px', background: '#fafbfc' }}>
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#1e293b' }}>In-App Push Notifications</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Show real-time notification banners inside the ERP</div>
                </div>
                <Toggle value={pushNotif} onChange={() => setPushNotif(v => !v)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '4px', background: '#fafbfc' }}>
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#1e293b' }}>Notification Sound</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Play an audio cue when a new notification arrives</div>
                </div>
                <Toggle value={notifSound} onChange={() => setNotifSound(v => !v)} />
              </div>
              <div className="form-row">
                <div className="form-group" style={{ maxWidth: '300px' }}>
                  <label>Notification Frequency</label>
                  <select value={notifFreq} onChange={e => setNotifFreq(e.target.value)}>
                    <option value="instant">Real-Time Instant</option>
                    <option value="hourly">Hourly Digest</option>
                    <option value="daily">Daily Summary</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="form-btn-row" style={{ marginTop: '20px' }}>
              <Button
                variant="primary"
                icon={Save}
                onClick={() => {
                  localStorage.setItem('erp_push_notif_enabled', String(pushNotif));
                  localStorage.setItem('erp_notif_sound_enabled', String(notifSound));
                  showAlert('Notification Settings Saved', 'Your notification preferences have been updated.', 'success');
                }}
              >
                Save Preferences
              </Button>
            </div>
          </div>
        )}

        {/* ════════ TAB: PERMISSIONS ════════════════════════════════════ */}
        {activeTab === 'permissions' && (
          <div className="form-section">
            <div style={{ marginBottom: '18px' }}>
              <h3 style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                Messaging &amp; Access Permissions
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0' }}>
                Define who can send messages, create groups, and receive communications.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[
                { label: 'Students can message teachers directly', desc: 'Allow student-to-teacher direct messaging through the ERP', value: studentMessaging, set: setStudentMessaging },
                { label: 'Parents receive direct remarks & school mail', desc: 'Enable direct communication channels to parents/guardians', value: parentComm, set: setParentComm },
                { label: 'Faculty can create custom group chats', desc: 'Allow teachers and admin staff to create group message threads', value: groupCreation, set: setGroupCreation },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', border: '1px solid #e2e8f0', borderRadius: '4px', background: '#fafbfc' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#1e293b' }}>{item.label}</div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{item.desc}</div>
                  </div>
                  <Toggle value={item.value} onChange={() => item.set(v => !v)} />
                </div>
              ))}
              <div className="form-row" style={{ marginTop: '8px' }}>
                <div className="form-group" style={{ maxWidth: '220px' }}>
                  <label>Max Attachment Size (MB)</label>
                  <input type="number" value={attachmentLimit}
                    onChange={e => setAttachmentLimit(Number(e.target.value))} min={1} max={50} />
                </div>
              </div>
            </div>
            <div className="form-btn-row" style={{ marginTop: '20px' }}>
              <Button
                variant="primary"
                icon={Save}
                onClick={() => showAlert('Permissions Saved', 'Communication permission settings have been updated.', 'success')}
              >
                Save Permissions
              </Button>
            </div>
          </div>
        )}

      </div>{/* /sub-tab-content */}

      {/* ── Alert Modal ────────────────────────────────────────────────────── */}
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(a => ({ ...a, show: false }))}
      />
    </div>
  );
};

export default CommunicationSetupPage;
