import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail, Inbox, Send, FileEdit, Trash2, Edit3, Search, Paperclip,
  Star, X, RotateCcw, Reply, User, Users, Building, FileText, AtSign
} from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import SearchableSelect from '../../../components/SearchableSelect';
import { getSocket } from '../../../utils/socket';
import { getAuthToken } from '../../../utils/authUtils';
import { Spinner } from '../../../components/ui/Spinner';
import './SchoolMailBox.css';

const CUSTOM_RECIPIENT_TYPE = 'Custom / External Email';

const RECIPIENT_TYPES = [
  'Individual Student',
  'Individual Teacher',
  'Class / Section',
  'Department',
  'Entire Institution',
  CUSTOM_RECIPIENT_TYPE,
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Deterministic pastel-on-solid avatar color per name, matching Gmail's
// colored-initial avatars for senders/recipients without a photo.
const AVATAR_COLORS = ['#1a73e8', '#d93025', '#f9ab00', '#188038', '#8430ce', '#e52592', '#12a4af', '#e8710a'];
const getAvatarColor = (name) => {
  const str = (name || '?').trim();
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};
const getInitial = (name) => (name || '?').trim().charAt(0).toUpperCase() || '?';

// Gmail-style "type an email, hit Enter/comma to make a chip" input.
// `emails` is the committed array; typing + Enter/comma/blur commits the
// current draft as one or more chips, Backspace on an empty draft pops
// the last chip.
const EmailChipsInput = ({ emails, onChange, placeholder }) => {
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);

  const commit = (raw) => {
    const parts = raw.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...emails];
    parts.forEach(p => { if (!next.includes(p)) next.push(p); });
    onChange(next);
    setDraft('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && !draft && emails.length > 0) {
      onChange(emails.slice(0, -1));
    }
  };

  const removeAt = (idx) => onChange(emails.filter((_, i) => i !== idx));

  return (
    <div className="mb-chip-input" onClick={() => inputRef.current?.focus()}>
      {emails.map((email, idx) => (
        <span key={`${email}-${idx}`} className={`mb-chip ${EMAIL_RE.test(email) ? '' : 'mb-chip-invalid'}`}>
          {email}
          <button type="button" onClick={(e) => { e.stopPropagation(); removeAt(idx); }} aria-label={`Remove ${email}`}>
            <X size={11} />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => { if (draft.trim()) commit(draft); }}
        placeholder={emails.length ? '' : placeholder}
      />
    </div>
  );
};

const FOLDERS = [
  { key: 'inbox', label: 'Inbox', icon: Inbox },
  { key: 'sent', label: 'Sent', icon: Send },
  { key: 'drafts', label: 'Drafts', icon: FileEdit },
  { key: 'trash', label: 'Trash', icon: Trash2 },
];

const getAuthHeader = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const emptyCompose = {
  id: null,
  recipient_type: 'Individual Student',
  recipient_id: '',
  recipient_name: '',
  custom_emails_input: [], // array of committed email chips; parsed straight into the payload on submit
  subject: '',
  body: '',
  attachment_url: '',
  parent_mail_id: null,
};

const SchoolMailBoxPage = () => {
  // ── State ─────────────────────────────────────────────────────────────────
  const [folder, setFolder] = useState('inbox');
  const [mails, setMails] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeMailId, setActiveMailId] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [search, setSearch] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);

  const [recipientsData, setRecipientsData] = useState({ students: [], teachers: [], classes: [], departments: [], institution: [] });

  const [showCompose, setShowCompose] = useState(false);
  const [compose, setCompose] = useState(emptyCompose);
  const [sending, setSending] = useState(false);
  const [composeError, setComposeError] = useState('');

  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ show: false, id: null });
  const [confirmPurge, setConfirmPurge] = useState({ show: false, id: null });
  const fileInputRef = useRef(null);

  const showAlert = (title, message, type = 'success') => setAlert({ show: true, title, message, type });

  // ── Fetch mail list for the active folder ────────────────────────────────
  const fetchMails = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({ folder });
      if (search) params.set('search', search);
      if (starredOnly) params.set('starred', 'true');

      const res = await fetch(`${API_URL}/api/mailbox?${params}`, { headers: getAuthHeader() });
      if (!res.ok) throw new Error('Failed to load mail');
      const data = await res.json();
      setMails(data.mails || []);
      setUnreadCount(data.unread_count || 0);

      // Keep selection valid, or select the first mail in the list
      setActiveMailId(prev => {
        if (prev && data.mails.some(m => m.id === prev)) return prev;
        return data.mails.length > 0 ? data.mails[0].id : null;
      });
    } catch (err) {
      console.error('[Mailbox] fetchMails error:', err);
    } finally {
      setLoadingList(false);
    }
  }, [folder, search, starredOnly]);

  useEffect(() => { fetchMails(); }, [fetchMails]);

  // ── Real-time: someone emailed the school — pull it straight into Inbox ──
  useEffect(() => {
    const socket = getSocket();
    const handleNewMail = () => {
      if (folder === 'inbox') fetchMails();
      else setUnreadCount(prev => prev + 1); // still bump the badge even if viewing another folder
    };
    socket.on('mail:new', handleNewMail);
    return () => { socket.off('mail:new', handleNewMail); };
  }, [folder, fetchMails]);

  const activeMail = mails.find(m => m.id === activeMailId) || null;

  // Mark-as-read locally once the backend confirms it (GET /:id marks it server-side)
  useEffect(() => {
    if (!activeMail || folder !== 'inbox' || activeMail.is_read) return;
    (async () => {
      try {
        await fetch(`${API_URL}/api/mailbox/${activeMail.id}`, { headers: getAuthHeader() });
        setMails(prev => prev.map(m => m.id === activeMail.id ? { ...m, is_read: 1 } : m));
        setUnreadCount(c => Math.max(0, c - 1));
      } catch (err) {
        console.error('[Mailbox] mark-read error:', err);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMail?.id]);

  // ── Load recipients for the compose modal ───────────────────────────────
  const loadRecipients = async () => {
    try {
      const res = await fetch(`${API_URL}/api/mailbox/recipients`, { headers: getAuthHeader() });
      if (res.ok) setRecipientsData(await res.json());
    } catch (err) {
      console.error('[Mailbox] loadRecipients error:', err);
    }
  };

  const openCompose = (prefill = emptyCompose) => {
    loadRecipients();
    setCompose(prefill);
    setComposeError('');
    setShowCompose(true);
  };

  const openReply = (mail) => {
    // Reply should go to whichever party isn't the viewer: for a mail you
    // sent, that's the original recipient (so replying continues the same
    // conversation, including a Custom/External address); for a mail you
    // received, that's the original sender.
    const replyToOriginalRecipient = folder === 'sent';
    const subject = mail.subject?.startsWith('Re: ') ? mail.subject : `Re: ${mail.subject}`;

    if (replyToOriginalRecipient) {
      openCompose({
        id: null,
        recipient_type: mail.recipient_type || 'Individual Student',
        recipient_id: mail.recipient_id || '',
        recipient_name: mail.recipient_type === CUSTOM_RECIPIENT_TYPE ? '' : (mail.recipient_name || ''),
        custom_emails_input: Array.isArray(mail.custom_emails) ? mail.custom_emails : [],
        subject,
        body: '',
        attachment_url: '',
        parent_mail_id: mail.id,
      });
    } else {
      openCompose({
        id: null,
        recipient_type: 'Individual Student',
        recipient_id: '',
        recipient_name: mail.sender_name,
        custom_emails_input: [],
        subject,
        body: '',
        attachment_url: '',
        parent_mail_id: mail.id,
      });
    }
  };

  const openEditDraft = (mail) => {
    openCompose({
      id: mail.id,
      recipient_type: mail.recipient_type,
      recipient_id: mail.recipient_id,
      recipient_name: mail.recipient_name,
      custom_emails_input: Array.isArray(mail.custom_emails) ? mail.custom_emails : [],
      subject: mail.subject,
      body: mail.body,
      attachment_url: mail.attachment_url || '',
      parent_mail_id: mail.parent_mail_id,
    });
  };

  // ── Attachment upload ─────────────────────────────────────────────────────
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_URL}/api/mailbox/upload`, {
        method: 'POST',
        headers: getAuthHeader(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setCompose(c => ({ ...c, attachment_url: data.url }));
    } catch (err) {
      showAlert('Error', err.message || 'File upload failed', 'error');
    }
  };

  // ── Send / Save draft ────────────────────────────────────────────────────

  const submitCompose = async (asDraft) => {
    const isCustomType = compose.recipient_type === CUSTOM_RECIPIENT_TYPE;
    const customEmails = compose.custom_emails_input;

    if (!asDraft) {
      if (isCustomType) {
        if (customEmails.length === 0) { setComposeError('At least one email address is required'); return; }
        const bad = customEmails.find(e => !EMAIL_RE.test(e));
        if (bad) { setComposeError(`Invalid email address: ${bad}`); return; }
      } else {
        const recipientName =
          compose.recipient_name ||
          (recipientsData[recipientListKey(compose.recipient_type)] || []).find(r => r.id === compose.recipient_id)?.name;
        if (!recipientName) { setComposeError('Recipient is required'); return; }
      }
      if (!compose.body.trim()) { setComposeError('Mail body is required'); return; }
    }

    setSending(true);
    setComposeError('');
    try {
      const recipientName = isCustomType
        ? (customEmails.length > 1 ? `${customEmails[0]} (+${customEmails.length - 1} more)` : (customEmails[0] || ''))
        : (compose.recipient_name ||
          (recipientsData[recipientListKey(compose.recipient_type)] || []).find(r => r.id === compose.recipient_id)?.name || '');

      const payload = {
        recipient_type: compose.recipient_type,
        recipient_id: isCustomType ? '' : compose.recipient_id,
        recipient_name: recipientName,
        custom_emails: customEmails,
        subject: compose.subject,
        body: compose.body,
        attachment_url: compose.attachment_url || null,
        is_draft: asDraft,
        parent_mail_id: compose.parent_mail_id,
      };

      const res = await fetch(
        compose.id ? `${API_URL}/api/mailbox/${compose.id}` : `${API_URL}/api/mailbox`,
        {
          method: compose.id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save mail');

      setShowCompose(false);
      setCompose(emptyCompose);

      if (asDraft) {
        showAlert('Success', 'Draft saved.', 'success');
      } else if (data.email_sent) {
        showAlert('Mail Sent', `Delivered by email to ${data.email_count} recipient${data.email_count === 1 ? '' : 's'}.`, 'success');
      } else {
        showAlert(
          'Mail Sent (email not delivered)',
          `The mail was saved, but no email went out${data.email_reason ? ` — ${data.email_reason}` : ''}. It's still visible here in Sent.`,
          'error'
        );
      }

      // Jump to the folder that now holds it
      setFolder(asDraft ? 'drafts' : 'sent');
    } catch (err) {
      setComposeError(err.message);
    } finally {
      setSending(false);
    }
  };

  // ── Star toggle ───────────────────────────────────────────────────────────
  const toggleStar = async (mail, e) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${API_URL}/api/mailbox/${mail.id}/star`, {
        method: 'PUT',
        headers: getAuthHeader(),
      });
      const data = await res.json();
      if (res.ok) {
        setMails(prev => prev.map(m => m.id === mail.id ? { ...m, is_starred: data.is_starred ? 1 : 0 } : m));
      }
    } catch (err) {
      console.error('[Mailbox] toggleStar error:', err);
    }
  };

  // ── Delete / Restore ──────────────────────────────────────────────────────
  const requestDelete = (id, e) => {
    e?.stopPropagation();
    setConfirmDelete({ show: true, id });
  };

  const performDelete = async () => {
    const id = confirmDelete.id;
    setConfirmDelete({ show: false, id: null });
    try {
      const res = await fetch(`${API_URL}/api/mailbox/${id}`, { method: 'DELETE', headers: getAuthHeader() });
      if (!res.ok) throw new Error('Failed to delete mail');
      if (activeMailId === id) setActiveMailId(null);
      fetchMails();
    } catch (err) {
      showAlert('Error', err.message, 'error');
    }
  };

  const restoreMail = async (id, e) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${API_URL}/api/mailbox/${id}/restore`, { method: 'PUT', headers: getAuthHeader() });
      if (!res.ok) throw new Error('Failed to restore mail');
      fetchMails();
    } catch (err) {
      showAlert('Error', err.message, 'error');
    }
  };

  const requestPurge = (id, e) => {
    e?.stopPropagation();
    setConfirmPurge({ show: true, id });
  };

  const performPurge = async () => {
    const id = confirmPurge.id;
    setConfirmPurge({ show: false, id: null });
    try {
      const res = await fetch(`${API_URL}/api/mailbox/${id}/permanent`, { method: 'DELETE', headers: getAuthHeader() });
      if (!res.ok) throw new Error('Failed to permanently delete mail');
      if (activeMailId === id) setActiveMailId(null);
      fetchMails();
    } catch (err) {
      showAlert('Error', err.message, 'error');
    }
  };

  const recipientListKey = (type) => ({
    'Individual Student': 'students',
    'Individual Teacher': 'teachers',
    'Class / Section': 'classes',
    'Department': 'departments',
    'Entire Institution': 'institution',
  }[type] || 'students');

  const formatDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) +
      ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="mb-page">
      {/* Header */}
      <div className="mb-header">
        <h1 className="mb-title"><Mail size={20} /> School MailBox</h1>
        <p className="mb-subtitle">Internal email system for official institutional communication.</p>
      </div>

      {/* Main Grid */}
      <div className="mb-grid">
        {/* Folder Sidebar */}
        <div className="mb-sidebar">
          <button className="mb-compose-btn" onClick={() => openCompose()}>
            <Edit3 size={18} /> Compose
          </button>
          {FOLDERS.map(f => {
            const Icon = f.icon;
            return (
              <button
                key={f.key}
                className={`mb-folder-btn ${folder === f.key ? 'active' : ''}`}
                onClick={() => { setFolder(f.key); setStarredOnly(false); }}
              >
                <span className="mb-folder-label"><Icon size={16} /> {f.label}</span>
                {f.key === 'inbox' && unreadCount > 0 && <span className="mb-unread-count">{unreadCount}</span>}
              </button>
            );
          })}
          <button
            className={`mb-folder-btn ${starredOnly ? 'active' : ''}`}
            onClick={() => setStarredOnly(s => !s)}
          >
            <span className="mb-folder-label"><Star size={16} /> Starred</span>
          </button>
        </div>

        {/* Mail List */}
        <div className="mb-list">
          <div className="mb-search-row">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search mail"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="mb-list-scroll">
            {loadingList ? (
              <Spinner container text="Loading mail..." />
            ) : mails.length === 0 ? (
              <div className="mb-empty-note">No mail in this folder.</div>
            ) : (
              mails.map(m => {
                const displayName = folder === 'sent' || folder === 'drafts' ? `To: ${m.recipient_name || 'Recipient'}` : m.sender_name;
                return (
                  <div
                    key={m.id}
                    className={`mb-list-item ${activeMailId === m.id ? 'active' : ''} ${folder === 'inbox' && !m.is_read ? 'unread' : ''}`}
                    onClick={() => setActiveMailId(m.id)}
                  >
                    <button className="mb-star-btn" onClick={(e) => toggleStar(m, e)} title="Star">
                      <Star size={16} fill={m.is_starred ? '#f2b400' : 'none'} color={m.is_starred ? '#f2b400' : '#80868b'} />
                    </button>
                    <div className="mb-list-item-avatar" style={{ background: getAvatarColor(displayName) }}>
                      {getInitial(displayName.replace(/^To: /, ''))}
                    </div>
                    <div className="mb-list-item-main">
                      <div className="mb-list-item-row">
                        <span className="mb-list-item-name">{displayName}</span>
                        <span className="mb-list-item-preview">
                          <span className="mb-list-item-subject">{m.subject}</span>
                          <span className="mb-list-item-dash">{' — '}</span>
                          <span className="mb-list-item-snippet">{m.body}</span>
                        </span>
                        {folder === 'trash' ? (
                          <div className="mb-trash-row-actions">
                            <button className="mb-restore-btn" onClick={(e) => restoreMail(m.id, e)}>
                              <RotateCcw size={12} /> Restore
                            </button>
                            <button className="mb-purge-btn" onClick={(e) => requestPurge(m.id, e)} title="Delete forever">
                              <Trash2 size={12} /> Delete Forever
                            </button>
                          </div>
                        ) : (
                          <span className="mb-list-item-date">{formatDate(m.created_at)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Mail View */}
        <div className="mb-view">
          {!activeMail ? (
            <div className="mb-view-empty">Select a mail to read, or compose a new one.</div>
          ) : (
            <>
              <div className="mb-view-header">
                <h2>{activeMail.subject}</h2>
                <div className="mb-view-meta-row">
                  <div className="mb-view-avatar" style={{ background: getAvatarColor(activeMail.sender_name) }}>
                    {getInitial(activeMail.sender_name)}
                  </div>
                  <div className="mb-view-meta">
                    <div className="mb-view-meta-from"><strong>{activeMail.sender_name}</strong></div>
                    <div className="mb-view-meta-to">to {activeMail.recipient_name} &nbsp;·&nbsp; {formatDate(activeMail.created_at)}</div>
                  </div>
                  <div className="mb-view-actions">
                    {folder === 'drafts' ? (
                      <button className="mb-action-btn" onClick={() => openEditDraft(activeMail)}>
                        <Edit3 size={14} /> Continue Editing
                      </button>
                    ) : (
                      <button className="mb-action-btn" onClick={() => openReply(activeMail)}>
                        <Reply size={14} /> Reply
                      </button>
                    )}
                    {folder === 'trash' ? (
                      <button className="mb-icon-btn danger" onClick={(e) => requestPurge(activeMail.id, e)} title="Delete forever">
                        <Trash2 size={16} />
                      </button>
                    ) : (
                      <button className="mb-icon-btn danger" onClick={(e) => requestDelete(activeMail.id, e)} title="Delete">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="mb-view-body">
                {activeMail.body}
                {activeMail.attachment_url && (
                  <div className="mb-view-attachment">
                    <Paperclip size={14} />
                    <a
                      href={activeMail.attachment_url.startsWith('http') ? activeMail.attachment_url : `${API_URL}${activeMail.attachment_url}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View Attachment
                    </a>
                  </div>
                )}
              </div>
              {folder !== 'drafts' && (
                <button className="mb-reply-pill" onClick={() => openReply(activeMail)}>
                  <Reply size={14} /> Reply
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      {showCompose && (
        <div className="mb-modal-overlay" onClick={() => setShowCompose(false)}>
          <div className="mb-modal" onClick={e => e.stopPropagation()}>
            <div className="mb-modal-header">
              <h3>{compose.id ? 'Edit draft' : (compose.parent_mail_id ? (compose.subject || 'Reply') : 'New Message')}</h3>
              <button className="mb-modal-close" onClick={() => setShowCompose(false)}><X size={18} /></button>
            </div>

            <div className="mb-modal-body">
              {composeError && <div className="mb-error">{composeError}</div>}

              <div className="mb-field">
                <label>Recipient Type *</label>
                <SearchableSelect
                  options={RECIPIENT_TYPES.map(rt => ({ value: rt, label: rt }))}
                  value={compose.recipient_type}
                  onChange={val => setCompose(c => ({ ...c, recipient_type: val, recipient_id: '', recipient_name: '', custom_emails_input: [] }))}
                  placeholder="Select recipient type..."
                  hideSearch
                />
              </div>

              {compose.recipient_type === CUSTOM_RECIPIENT_TYPE ? (
                <div className="mb-field">
                  <label><AtSign size={13} style={{ verticalAlign: '-2px' }} /> To (Email Address) *</label>
                  <EmailChipsInput
                    emails={compose.custom_emails_input}
                    onChange={list => setCompose(c => ({ ...c, custom_emails_input: list }))}
                    placeholder="Recipients"
                  />
                  <span className="mb-field-hint">
                    Type an address, then press Enter or comma. Use this for anyone outside the school directory — vendors, alumni, guest speakers, or anyone else who isn't a student, teacher, or parent on file.
                  </span>
                </div>
              ) : (
                <>
                  <div className="mb-field">
                    <label>Select Recipient *</label>
                    <SearchableSelect
                      options={(recipientsData[recipientListKey(compose.recipient_type)] || []).map(r => ({
                        value: r.id,
                        label: r.has_email === false ? `${r.name} (no email on file)` : r.name,
                      }))}
                      value={compose.recipient_id}
                      onChange={val => {
                        const picked = (recipientsData[recipientListKey(compose.recipient_type)] || []).find(r => r.id === val);
                        setCompose(c => ({ ...c, recipient_id: val, recipient_name: picked?.name || c.recipient_name }));
                      }}
                      placeholder="Search and select..."
                      searchPlaceholder="Search by name, ID, class..."
                      maxMenuHeight={240}
                    />
                    {(() => {
                      const picked = (recipientsData[recipientListKey(compose.recipient_type)] || []).find(r => r.id === compose.recipient_id);
                      return picked && picked.has_email === false ? (
                        <span className="mb-field-hint mb-warning-hint">
                          No email address on file for this recipient — the mail will still be saved here, but won't be delivered by email unless you add one below.
                        </span>
                      ) : null;
                    })()}
                  </div>

                  <div className="mb-field">
                    <label>Additional Email(s) <span className="mb-field-hint">(Optional)</span></label>
                    <EmailChipsInput
                      emails={compose.custom_emails_input}
                      onChange={list => setCompose(c => ({ ...c, custom_emails_input: list }))}
                      placeholder="Add more recipients"
                    />
                    <span className="mb-field-hint">These get the email in addition to the selected recipient above.</span>
                  </div>
                </>
              )}

              <div className="mb-field">
                <label>Subject</label>
                <input
                  type="text"
                  placeholder="Enter mail subject..."
                  value={compose.subject}
                  onChange={e => setCompose(c => ({ ...c, subject: e.target.value }))}
                />
              </div>

              <div className="mb-field">
                <label>Message *</label>
                <textarea
                  rows={6}
                  placeholder="Write your mail..."
                  value={compose.body}
                  onChange={e => setCompose(c => ({ ...c, body: e.target.value }))}
                />
              </div>

              {compose.attachment_url && (
                <div className="mb-attached-note">
                  <Paperclip size={13} /> {compose.attachment_url.split('/').pop()}
                  <button type="button" onClick={() => setCompose(c => ({ ...c, attachment_url: '' }))}><X size={13} /></button>
                </div>
              )}
            </div>

            <div className="mb-modal-footer">
              <div className="mb-footer-left">
                <button className="mb-btn-send" onClick={() => submitCompose(false)} disabled={sending}>
                  {sending ? 'Sending...' : 'Send'}
                </button>
                <button className="mb-btn-draft" onClick={() => submitCompose(true)} disabled={sending}>Save draft</button>
              </div>
              <div className="mb-footer-right">
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} style={{ display: 'none' }} />
                <button type="button" className="mb-icon-btn" title="Attach file" onClick={() => fileInputRef.current?.click()}>
                  <Paperclip size={17} />
                </button>
                <button type="button" className="mb-icon-btn danger" title="Discard" onClick={() => setShowCompose(false)}>
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <AlertModal
        show={confirmDelete.show}
        title="Delete Mail"
        message="Move this mail to Trash?"
        type="error"
        showCancel
        confirmText="Delete"
        onConfirm={performDelete}
        onClose={() => setConfirmDelete({ show: false, id: null })}
      />

      {/* Permanent Delete Confirm */}
      <AlertModal
        show={confirmPurge.show}
        title="Delete Forever"
        message="Permanently delete this mail? This cannot be undone."
        type="error"
        showCancel
        confirmText="Delete Forever"
        onConfirm={performPurge}
        onClose={() => setConfirmPurge({ show: false, id: null })}
      />

      {/* Alert Modal */}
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

export default SchoolMailBoxPage;