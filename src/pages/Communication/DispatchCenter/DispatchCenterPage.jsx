import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send, Mail, MessageSquare, Bell, FileText, Calendar,
  Users, User, BookOpen, CheckCircle, AlertTriangle, Info,
  Clock, RotateCcw, ChevronRight, ChevronLeft, Eye,
  Megaphone, CreditCard, CalendarDays, BarChart2, Settings,
} from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import SearchableSelect from '../../../components/SearchableSelect';
import { getAuthToken } from '../../../utils/authUtils';
import './DispatchCenter.css';

// ─── Auth helper ──────────────────────────────────────────────────────────────
const authH = () => {
  const t = getAuthToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
};

// ─── Dispatch types config ────────────────────────────────────────────────────
const DISPATCH_TYPES = [
  {
    key: 'notice',
    label: 'Notice',
    desc: 'General school notice',
    icon: Megaphone,
    iconBg: '#dbeafe',
    iconColor: '#1d4ed8',
    channels: ['email', 'sms'],
    audiences: ['All Parents', 'All Teachers', 'All Staff', 'All Students'],
  },
  {
    key: 'fee',
    label: 'Fee Bill',
    desc: 'Fee dues & billing info',
    icon: CreditCard,
    iconBg: '#fef3c7',
    iconColor: '#b45309',
    channels: ['email', 'sms'],
    audiences: ['All Parents', 'Class Parents', 'Individual Parent'],
  },
  {
    key: 'schedule',
    label: 'Schedule',
    desc: 'Class / routine schedule',
    icon: Calendar,
    iconBg: '#ede9fe',
    iconColor: '#6d28d9',
    channels: ['email'],
    audiences: ['All Teachers', 'Class Teachers', 'All Students', 'Class Students'],
  },
  {
    key: 'exam',
    label: 'Exam Schedule',
    desc: 'Upcoming exam timetable',
    icon: BookOpen,
    iconBg: '#fee2e2',
    iconColor: '#dc2626',
    channels: ['email', 'sms'],
    audiences: ['All Parents', 'All Students', 'All Teachers', 'Class Parents'],
  },
  {
    key: 'attendance',
    label: 'Attendance Alert',
    desc: 'Absence notification to parents',
    icon: CalendarDays,
    iconBg: '#ecfdf5',
    iconColor: '#15803d',
    channels: ['email', 'sms'],
    audiences: ['All Parents', 'Class Parents', 'Individual Parent'],
  },
  {
    key: 'custom',
    label: 'Custom Message',
    desc: 'Free-form broadcast',
    icon: Send,
    iconBg: '#f1f5f9',
    iconColor: '#475569',
    channels: ['email', 'sms'],
    audiences: ['All Parents', 'All Teachers', 'All Staff', 'All Students', 'Class Group'],
  },
];

// ─── Steps ────────────────────────────────────────────────────────────────────
const STEPS = [
  { label: 'Message Type' },
  { label: 'Recipients' },
  { label: 'Compose' },
  { label: 'Review & Send' },
];

// ─── timeAgo helper ────────────────────────────────────────────────────────────
const timeAgo = (iso) => {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
};

// ═══════════════════════════════════════════════════════════════════════════════
const DispatchCenterPage = () => {
  const navigate = useNavigate();
  // ── Channel status (loaded from setup) ──────────────────────────────────────
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [smsEnabled, setSmsEnabled]     = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);

  // ── Stats ────────────────────────────────────────────────────────────────────
  const [stats, setStats] = useState({ totalSent: 0, emailSent: 0, smsSent: 0, failed: 0 });

  // ── Log ──────────────────────────────────────────────────────────────────────
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [logTab, setLogTab] = useState('all'); // all | email | sms

  // ── Form state ───────────────────────────────────────────────────────────────
  const [step, setStep] = useState(0);
  const [dispatchType, setDispatchType] = useState(null); // DISPATCH_TYPES key
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [selectedAudience, setSelectedAudience] = useState('');
  const [classId, setClassId]       = useState('');
  const [sectionId, setSectionId]   = useState('');
  const [classes, setClasses]       = useState([]);
  const [sections, setSections]     = useState([]);
  const [subject, setSubject]       = useState('');
  const [body, setBody]             = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [templates, setTemplates]   = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // ── UI state ─────────────────────────────────────────────────────────────────
  const [sending, setSending]       = useState(false);
  const [sendResult, setSendResult] = useState(null); // { sent, failed, channels }
  const [error, setError]           = useState('');
  const [alert, setAlert]           = useState({ show: false, title: '', message: '', type: 'success' });

  const showAlert = (title, message, type = 'success') =>
    setAlert({ show: true, title, message, type });

  // ── Load channel settings ─────────────────────────────────────────────────────
  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/comm-settings`, { headers: authH() });
      if (res.ok) {
        const d = await res.json();
        setEmailEnabled(!!d.email_enabled);
        setSmsEnabled(!!d.sms_enabled);
      }
    } catch (e) {
      console.error('[DispatchCenter] settings error:', e);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  // ── Load classes ──────────────────────────────────────────────────────────────
  const loadClasses = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/classes`, { headers: authH() });
      if (res.ok) setClasses(await res.json());
    } catch (e) { /* silent */ }
  }, []);

  // ── Load sections when class changes ─────────────────────────────────────────
  const loadSections = useCallback(async (cId) => {
    if (!cId) { setSections([]); return; }
    try {
      const res = await fetch(`${API_URL}/api/sections?class_id=${cId}`, { headers: authH() });
      if (res.ok) setSections(await res.json());
    } catch (e) { /* silent */ }
  }, []);

  // ── Load send logs ────────────────────────────────────────────────────────────
  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch(`${API_URL}/api/dispatch/logs?limit=30`, { headers: authH() });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        setStats({
          totalSent: data.total_sent ?? 0,
          emailSent: data.email_sent ?? 0,
          smsSent:   data.sms_sent   ?? 0,
          failed:    data.failed     ?? 0,
        });
      }
    } catch (e) {
      console.error('[DispatchCenter] log error:', e);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  // ── Load templates ────────────────────────────────────────────────────────────
  const loadTemplates = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/comm-templates`, { headers: authH() });
      if (res.ok) {
        const data = await res.json();
        setTemplates(Array.isArray(data) ? data : []);
      }
    } catch (e) { /* silent */ }
  }, []);

  useEffect(() => {
    loadSettings();
    loadClasses();
    loadLogs();
    loadTemplates();
  }, [loadSettings, loadClasses, loadLogs, loadTemplates]);

  useEffect(() => {
    loadSections(classId);
    setSectionId('');
  }, [classId, loadSections]);

  // ── Derived ───────────────────────────────────────────────────────────────────
  const typeConfig = DISPATCH_TYPES.find(t => t.key === dispatchType);
  const needsClassPicker = selectedAudience?.includes('Class');
  const needsIndividual  = selectedAudience?.includes('Individual');

  // ── Step validation ───────────────────────────────────────────────────────────
  const canProceed = () => {
    if (step === 0) return !!dispatchType;
    if (step === 1) return selectedChannels.length > 0 && !!selectedAudience;
    if (step === 2) return subject.trim().length > 0 && body.trim().length > 0;
    return true;
  };

  // ── Reset form ────────────────────────────────────────────────────────────────
  const resetForm = () => {
    setStep(0);
    setDispatchType(null);
    setSelectedChannels([]);
    setSelectedAudience('');
    setClassId('');
    setSectionId('');
    setSubject('');
    setBody('');
    setAttachmentUrl('');
    setSendResult(null);
    setError('');
  };

  // ── Send dispatch ─────────────────────────────────────────────────────────────
  const handleSend = async () => {
    setError('');
    setSending(true);
    try {
      const payload = {
        dispatch_type: dispatchType,
        channels: selectedChannels,
        audience: selectedAudience,
        class_id: classId || null,
        section_id: sectionId || null,
        subject: subject.trim(),
        body: body.trim(),
        attachment_url: attachmentUrl || null,
      };

      const res = await fetch(`${API_URL}/api/dispatch/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authH() },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.error || 'Failed to send dispatch');

      setSendResult({
        sent: data.sent ?? 0,
        failed: data.failed ?? 0,
        channels: selectedChannels,
      });
      loadLogs(); // refresh log
    } catch (err) {
      setError(err.message || 'Unexpected error during dispatch.');
    } finally {
      setSending(false);
    }
  };

  // ── Toggle channel ────────────────────────────────────────────────────────────
  const toggleChannel = (ch) => {
    setSelectedChannels(prev =>
      prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]
    );
  };

  // ── Filtered logs ─────────────────────────────────────────────────────────────
  const filteredLogs = logs.filter(l => {
    if (logTab === 'email') return l.channels?.includes('email');
    if (logTab === 'sms')   return l.channels?.includes('sms');
    return true;
  });

  // ══════════════════════════════════════════════════════════════════════════════
  return (
    <div className="dc-page">

      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="dc-header">
        <div className="dc-header-left">
          <h1>Dispatch Center</h1>
          <p>Send notices, fee bills, schedules, and alerts to parents, teachers & staff via Email or SMS.</p>
        </div>
        <div className="dc-header-badges">
          {loadingSettings ? null : (
            <>
              <span className={`dc-header-badge ${emailEnabled ? 'email-active' : 'inactive'}`}>
                <Mail size={12} />
                Email {emailEnabled ? 'Active' : 'Inactive'}
              </span>
              <span className={`dc-header-badge ${smsEnabled ? 'sms-active' : 'inactive'}`}>
                <MessageSquare size={12} />
                SMS {smsEnabled ? 'Active' : 'Inactive'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── Stats Row ─────────────────────────────────────────────────────────── */}
      <div className="dc-stats-row">
        {[
          { label: 'Total Dispatched',   value: stats.totalSent, iconBg: '#e0f2f8', iconColor: '#0583ad', Icon: Send },
          { label: 'Via Email',          value: stats.emailSent, iconBg: '#dbeafe', iconColor: '#1d4ed8', Icon: Mail },
          { label: 'Via SMS',            value: stats.smsSent,   iconBg: '#ecfdf5', iconColor: '#15803d', Icon: MessageSquare },
          { label: 'Failed / Partial',   value: stats.failed,    iconBg: '#fee2e2', iconColor: '#dc2626', Icon: AlertTriangle },
        ].map(({ label, value, iconBg, iconColor, Icon }) => (
          <div className="dc-stat-card" key={label}>
            <div className="dc-stat-icon" style={{ background: iconBg }}>
              <Icon size={20} color={iconColor} />
            </div>
            <div className="dc-stat-text">
              <div className="dc-stat-value">{value}</div>
              <div className="dc-stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Two-column layout ─────────────────────────────────────────────────── */}
      <div className="dc-layout">

        {/* ── LEFT: Compose Form ──────────────────────────────────────────────── */}
        <div className="dc-panel">
          <div className="dc-panel-header">
            <h2><Send size={15} color="var(--primary,#0583ad)" /> New Dispatch</h2>
            {step > 0 && !sendResult && (
              <button className="dc-btn dc-btn-secondary dc-btn-sm" onClick={resetForm}>
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
          <div className="dc-panel-body">

            {/* Success result */}
            {sendResult ? (
              <div>
                <div className="dc-success-banner">
                  <CheckCircle size={32} color="#16a34a" style={{ flexShrink: 0 }} />
                  <div className="dc-success-text">
                    <h3>Dispatch Sent Successfully!</h3>
                    <p>
                      Delivered to <strong>{sendResult.sent}</strong> recipients
                      via <strong>{sendResult.channels.join(' & ')}</strong>.
                      {sendResult.failed > 0 && ` ${sendResult.failed} delivery failure(s).`}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                  <button className="dc-btn dc-btn-primary" onClick={resetForm}>
                    <Send size={14} /> New Dispatch
                  </button>
                  <button className="dc-btn dc-btn-secondary" onClick={() => setStep(0)}>
                    <Eye size={14} /> View Logs Below
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Step Indicator */}
                <div className="dc-steps">
                  {STEPS.map((s, i) => (
                    <React.Fragment key={i}>
                      <div className={`dc-step ${i === step ? 'active' : i < step ? 'done' : ''}`}>
                        <div className="dc-step-circle">
                          {i < step ? <CheckCircle size={13} /> : i + 1}
                        </div>
                        <span className="dc-step-label">{s.label}</span>
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className={`dc-step-connector ${i < step ? 'done' : ''}`} />
                      )}
                    </React.Fragment>
                  ))}
                </div>

                {error && (
                  <div className="dc-error">
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    {error}
                  </div>
                )}

                {/* ── STEP 0: Message Type ──────────────────────────────────── */}
                {step === 0 && (
                  <div>
                    <div className="dc-label" style={{ marginBottom: 14 }}>
                      Select Message Type <span className="dc-required">*</span>
                    </div>
                    <div className="dc-type-grid">
                      {DISPATCH_TYPES.map(t => {
                        const Icon = t.icon;
                        return (
                          <div
                            key={t.key}
                            className={`dc-type-card ${dispatchType === t.key ? 'selected' : ''}`}
                            onClick={() => setDispatchType(t.key)}
                          >
                            <div className="dc-type-card-icon" style={{ background: t.iconBg }}>
                              <Icon size={22} color={t.iconColor} />
                            </div>
                            <div className="dc-type-card-label">{t.label}</div>
                            <div className="dc-type-card-desc">{t.desc}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── STEP 1: Recipients ────────────────────────────────────── */}
                {step === 1 && typeConfig && (
                  <div>
                    {/* Channel selection */}
                    <div className="dc-field">
                      <label className="dc-label">
                        Delivery Channel <span className="dc-required">*</span>
                      </label>
                      <div className="dc-channel-row">
                        {['email', 'sms'].map(ch => {
                          const available = typeConfig.channels.includes(ch);
                          const enabled   = ch === 'email' ? emailEnabled : smsEnabled;
                          const isActive  = selectedChannels.includes(ch);
                          const Icon      = ch === 'email' ? Mail : MessageSquare;
                          return (
                            <button
                              key={ch}
                              className={`dc-channel-btn ${isActive ? `active ${ch}` : ''} ${(!available || !enabled) ? 'disabled-channel' : ''}`}
                              onClick={() => available && enabled && toggleChannel(ch)}
                              title={!enabled ? `${ch.toUpperCase()} not configured in Setup` : ''}
                            >
                              <Icon size={15} />
                              {ch === 'email' ? 'Email (SMTP)' : 'SMS'}
                              {!enabled && <span style={{ fontSize: 10, opacity: 0.7 }}>(not configured)</span>}
                            </button>
                          );
                        })}
                      </div>
                      {(!emailEnabled && !smsEnabled) && (
                        <div className="dc-warn">
                          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                          No channels configured. Go to <strong>Communication → Setup</strong> to enable Email or SMS.
                        </div>
                      )}
                    </div>

                    <hr className="dc-divider" />

                    {/* Audience selection */}
                    <div className="dc-field">
                      <label className="dc-label">
                        Target Audience <span className="dc-required">*</span>
                      </label>
                      <div className="dc-audience-grid">
                        {typeConfig.audiences.map(aud => (
                          <button
                            key={aud}
                            className={`dc-audience-pill ${selectedAudience === aud ? 'selected' : ''}`}
                            onClick={() => { setSelectedAudience(aud); setClassId(''); setSectionId(''); }}
                          >
                            {aud.includes('Parent') ? <Users size={13} /> :
                             aud.includes('Teacher') ? <User size={13} /> :
                             aud.includes('Student') ? <BookOpen size={13} /> :
                             <Users size={13} />}
                            {aud}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Class picker for class-specific audiences */}
                    {needsClassPicker && (
                      <div className="dc-field-row" style={{ marginTop: 14 }}>
                        <div className="dc-field">
                          <label className="dc-label">Class <span className="dc-required">*</span></label>
                          <SearchableSelect
                            options={classes.map(c => ({ value: String(c.id), label: c.name || c.class_name }))}
                            value={classId}
                            onChange={setClassId}
                            placeholder="Select class..."
                          />
                        </div>
                        {sections.length > 0 && (
                          <div className="dc-field">
                            <label className="dc-label">Section <span style={{ color: '#8a9aa3', fontWeight: 400 }}>(Optional)</span></label>
                            <SearchableSelect
                              options={sections.map(s => ({ value: String(s.id), label: s.name || s.section_name }))}
                              value={sectionId}
                              onChange={setSectionId}
                              placeholder="All sections"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {selectedAudience && selectedChannels.length > 0 && (
                      <div style={{ marginTop: 10 }}>
                        <span className="dc-recipient-count">
                          <Users size={12} />
                          Recipients: {selectedAudience}
                          {classId ? ` · Class ${classes.find(c => String(c.id) === classId)?.name || ''}` : ''}
                          {selectedChannels.map(ch => ` · ${ch === 'email' ? '📧 Email' : '📱 SMS'}`).join('')}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STEP 2: Compose ───────────────────────────────────────── */}
                {step === 2 && (
                  <div>
                    {templates.length > 0 && (
                      <div className="dc-field">
                        <label className="dc-label">Load from Template <span style={{ color: '#8a9aa3', fontWeight: 400 }}>(Optional)</span></label>
                        <SearchableSelect
                          options={[
                            { value: '', label: '— Choose a saved template —' },
                            ...templates.map(t => ({
                              value: String(t.id),
                              label: `${t.name} (${String(t.type || '').toUpperCase()})`,
                            })),
                          ]}
                          value={selectedTemplateId}
                          onChange={(val) => {
                            setSelectedTemplateId(val || '');
                            const tpl = templates.find(t => String(t.id) === String(val));
                            if (tpl) {
                              if (tpl.subject) setSubject(tpl.subject);
                              if (tpl.body) setBody(tpl.body);
                            }
                          }}
                          placeholder="Search templates..."
                        />
                      </div>
                    )}

                    <div className="dc-field">
                      <label className="dc-label">Subject / Title <span className="dc-required">*</span></label>
                      <input
                        className="dc-input"
                        type="text"
                        placeholder={
                          dispatchType === 'fee'        ? 'e.g. Fee Due Reminder — Term 2' :
                          dispatchType === 'notice'     ? 'e.g. School Closed — National Holiday' :
                          dispatchType === 'schedule'   ? 'e.g. Class Routine — Grade 8' :
                          dispatchType === 'exam'       ? 'e.g. Final Exam Schedule 2081' :
                          dispatchType === 'attendance' ? 'e.g. Absence Alert' :
                          'Enter message subject...'
                        }
                        value={subject}
                        onChange={e => setSubject(e.target.value)}
                      />
                    </div>

                    <div className="dc-field">
                      <label className="dc-label">Message Body <span className="dc-required">*</span></label>
                      <textarea
                        className="dc-textarea"
                        rows={6}
                        placeholder={
                          dispatchType === 'fee'
                            ? 'Dear Parent,\n\nThis is a reminder that fees for Term 2 are due by [date]. Please visit the school office or pay online.\n\nRegards,\n[School Name]'
                            : dispatchType === 'notice'
                            ? 'Dear Parent/Guardian,\n\nPlease be informed that...\n\nRegards,\n[School Name]'
                            : 'Write your message here...'
                        }
                        value={body}
                        onChange={e => setBody(e.target.value)}
                      />
                      <span className="dc-hint">
                        For SMS: keep under 160 characters for single-part delivery. Current: {body.length} chars.
                      </span>
                    </div>

                    {selectedChannels.includes('email') && (
                      <div className="dc-field">
                        <label className="dc-label">Attachment URL <span style={{ color: '#8a9aa3', fontWeight: 400 }}>(Optional · Email only)</span></label>
                        <input
                          className="dc-input"
                          type="text"
                          placeholder="https://... or /uploads/..."
                          value={attachmentUrl}
                          onChange={e => setAttachmentUrl(e.target.value)}
                        />
                        <span className="dc-hint">Paste a public URL or a server file path.</span>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STEP 3: Review & Send ─────────────────────────────────── */}
                {step === 3 && typeConfig && (
                  <div>
                    <div className="dc-preview-box">
                      <div className="dc-preview-title">Dispatch Summary</div>
                      {[
                        { k: 'Type',       v: typeConfig.label },
                        { k: 'Audience',   v: selectedAudience },
                        { k: 'Channels',   v: selectedChannels.map(c => c === 'email' ? '📧 Email' : '📱 SMS').join(' + ') || '—' },
                        { k: 'Subject',    v: subject },
                        { k: 'Body',       v: body.length > 80 ? body.slice(0, 80) + '…' : body },
                        { k: 'Attachment', v: attachmentUrl || 'None' },
                      ].map(({ k, v }) => (
                        <div className="dc-preview-row" key={k}>
                          <span className="dc-preview-key">{k}</span>
                          <span className="dc-preview-val">{v}</span>
                        </div>
                      ))}
                    </div>

                    <div className="dc-warn">
                      <Info size={14} style={{ flexShrink: 0 }} />
                      This will immediately send {selectedChannels.includes('email') ? 'emails' : ''}
                      {selectedChannels.length > 1 ? ' and ' : ''}
                      {selectedChannels.includes('sms') ? 'SMS messages' : ''} to <strong>{selectedAudience}</strong>.
                      Please review carefully before sending.
                    </div>
                  </div>
                )}

                {/* ── Navigation Buttons ────────────────────────────────────── */}
                <div className="dc-action-row">
                  <div>
                    {step > 0 && (
                      <button className="dc-btn dc-btn-secondary" onClick={() => { setStep(s => s - 1); setError(''); }}>
                        <ChevronLeft size={15} /> Back
                      </button>
                    )}
                  </div>
                  <div className="dc-action-row-right">
                    {step < STEPS.length - 1 ? (
                      <button
                        className="dc-btn dc-btn-primary"
                        disabled={!canProceed()}
                        onClick={() => { setError(''); setStep(s => s + 1); }}
                      >
                        Next <ChevronRight size={15} />
                      </button>
                    ) : (
                      <button
                        className="dc-btn dc-btn-primary"
                        disabled={sending}
                        onClick={handleSend}
                        style={{ minWidth: 130 }}
                      >
                        {sending ? (
                          <>
                            <svg style={{ animation: 'spin 0.8s linear infinite' }} xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                            Sending...
                          </>
                        ) : (
                          <><Send size={14} /> Send Now</>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── RIGHT: Sidebar ──────────────────────────────────────────────────── */}
        <div>

          {/* Channel status */}
          <div className="dc-panel" style={{ marginBottom: 16 }}>
            <div className="dc-panel-header">
              <h2><Settings size={14} color="var(--primary,#0583ad)" /> Channel Status</h2>
              <a
                href="/communication/setup/email"
                style={{ fontSize: 12, color: 'var(--primary,#0583ad)', fontWeight: 600, textDecoration: 'none' }}
                onClick={e => { e.preventDefault(); navigate('/communication/setup/email', { state: { tab: 'email' } }); }}
              >
                Configure →
              </a>
            </div>
            <div className="dc-panel-body" style={{ padding: 0 }}>
              <div className="dc-channel-status">
                <div className="dc-channel-status-row">
                  <span className="dc-channel-status-name"><Mail size={14} color="var(--primary,#0583ad)" /> Email (SMTP)</span>
                  <span className={`dc-status-pill ${emailEnabled ? 'on' : 'off'}`}>{emailEnabled ? 'ACTIVE' : 'OFF'}</span>
                </div>
                <div className="dc-channel-status-row">
                  <span className="dc-channel-status-name"><MessageSquare size={14} color="#16a34a" /> SMS Gateway</span>
                  <span className={`dc-status-pill ${smsEnabled ? 'on' : 'off'}`}>{smsEnabled ? 'ACTIVE' : 'OFF'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick guide */}
          <div className="dc-panel">
            <div className="dc-panel-header">
              <h2><Info size={14} color="var(--primary,#0583ad)" /> Quick Guide</h2>
            </div>
            <div className="dc-panel-body" style={{ padding: '14px 16px' }}>
              {[
                { icon: Megaphone, color: '#1d4ed8', label: 'Notice', desc: 'Official announcements' },
                { icon: CreditCard, color: '#b45309', label: 'Fee Bill', desc: 'Fee reminders to parents' },
                { icon: Calendar, color: '#6d28d9', label: 'Schedule', desc: 'Routine to teachers/students' },
                { icon: BookOpen, color: '#dc2626', label: 'Exam Schedule', desc: 'Timetable to all parties' },
                { icon: CalendarDays, color: '#15803d', label: 'Attendance Alert', desc: 'Absence SMS to parents' },
                { icon: Send, color: '#475569', label: 'Custom', desc: 'Any free-form broadcast' },
              ].map(({ icon: Icon, color, label, desc }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: '1px solid #f0f4f7' }}>
                  <Icon size={14} color={color} style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--secondary,#0a2f4b)' }}>{label}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-light,#8a9aa3)' }}>{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Send Log ──────────────────────────────────────────────────────────── */}
      <div className="dc-panel" style={{ marginTop: 20 }}>
        <div className="dc-panel-header">
          <h2><BarChart2 size={14} color="var(--primary,#0583ad)" /> Dispatch History</h2>
          <button className="dc-btn dc-btn-secondary dc-btn-sm" onClick={loadLogs}>
            <RotateCcw size={13} /> Refresh
          </button>
        </div>
        <div className="dc-panel-body" style={{ padding: 0 }}>
          <div style={{ padding: '12px 16px 0' }}>
            <div className="dc-tabs">
              {[['all', 'All'], ['email', 'Email'], ['sms', 'SMS']].map(([k, l]) => (
                <button key={k} className={`dc-tab ${logTab === k ? 'active' : ''}`} onClick={() => setLogTab(k)}>{l}</button>
              ))}
            </div>
          </div>

          {loadingLogs ? (
            <div className="dc-loading">
              <svg style={{ animation: 'spin 0.8s linear infinite' }} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
              Loading dispatch history...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="dc-empty">No dispatch records yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="dc-log-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Subject</th>
                    <th>Audience</th>
                    <th>Channel</th>
                    <th>Sent</th>
                    <th>Failed</th>
                    <th>Status</th>
                    <th>Sent At</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log, i) => (
                    <tr key={log.id || i}>
                      <td>
                        <span className={`dc-badge-type ${log.dispatch_type || 'custom'}`}>
                          {(log.dispatch_type || 'custom').charAt(0).toUpperCase() + (log.dispatch_type || 'custom').slice(1)}
                        </span>
                      </td>
                      <td style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.subject || '—'}
                      </td>
                      <td>{log.audience || '—'}</td>
                      <td>
                        {log.channels?.map(ch => (
                          <span key={ch} className={ch === 'email' ? 'dc-ch-email' : 'dc-ch-sms'} style={{ marginRight: 6 }}>
                            {ch === 'email' ? <Mail size={11} /> : <MessageSquare size={11} />}
                            {ch.toUpperCase()}
                          </span>
                        ))}
                      </td>
                      <td style={{ fontWeight: 700, color: '#15803d' }}>{log.sent ?? 0}</td>
                      <td style={{ fontWeight: 700, color: log.failed > 0 ? '#dc2626' : '#94a3b8' }}>{log.failed ?? 0}</td>
                      <td>
                        <span className={`dc-badge ${log.status || 'pending'}`}>
                          {(log.status || 'pending').charAt(0).toUpperCase() + (log.status || 'pending').slice(1)}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-light,#8a9aa3)', fontSize: 12 }}>
                        <Clock size={11} style={{ marginRight: 3 }} />
                        {timeAgo(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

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

export default DispatchCenterPage;
