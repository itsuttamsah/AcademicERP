import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Pencil, Trash2, Search, Plus,
  Mail, MessageSquare, Bell, FileText, Sparkles,
} from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { Spinner } from '../../../components/ui/Spinner';
import './TemplatesPage.css';

const TYPE_ICON  = { email: Mail, sms: MessageSquare, notification: Bell };
const TYPE_LABEL = { email: 'Email', sms: 'SMS', notification: 'Notification' };
const SMS_LIMIT  = 160;

const PLACEHOLDERS = [
  '{student_name}', '{parent_name}', '{class_name}',
  '{section_name}', '{date}', '{due_date}',
  '{amount}', '{exam_name}', '{teacher_name}', '{school_name}',
];

const getAuthHeader = () => {
  const token = localStorage.getItem('erp_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const emptyForm = { id: null, name: '', type: '', subject: '', body: '' };

/* ─── helpers ─────────────────────────────────── */
const TemplatesPage = () => {
  const [templates,    setTemplates]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [filterType,   setFilterType]   = useState('all');
  const [search,       setSearch]       = useState('');

  const [showForm,     setShowForm]     = useState(false);
  const [form,         setForm]         = useState(emptyForm);
  const [saving,       setSaving]       = useState(false);
  const [seeding,      setSeeding]      = useState(false);
  const [formError,    setFormError]    = useState('');
  const bodyRef = useRef(null);

  const [banner,       setBanner]       = useState({ type: '', text: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  /* load ─────────────────────────────────────── */
  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterType === 'all'
        ? `${API_URL}/api/comm-templates`
        : `${API_URL}/api/comm-templates?type=${filterType}`;
      const res = await fetch(url, { headers: getAuthHeader() });
      if (res.ok) setTemplates(await res.json());
    } catch (err) {
      console.error('Failed to load templates', err);
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await fetch(`${API_URL}/api/comm-templates/seed-defaults`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to seed default templates');
      setBanner({
        type: 'success',
        text: data.message || `Loaded ${data.seededCount || 0} default template(s).`,
      });
      loadTemplates();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to load presets' });
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    if (!banner.text) return;
    const t = setTimeout(() => setBanner({ type: '', text: '' }), 4000);
    return () => clearTimeout(t);
  }, [banner]);

  /* open / close ─────────────────────────────── */
  const openNew = () => {
    setForm(emptyForm);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (t) => {
    setForm({ id: t.id, name: t.name, type: t.type, subject: t.subject || '', body: t.body });
    setFormError('');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(emptyForm);
    setFormError('');
  };

  const handleReset = () => {
    setForm(f => ({ ...f, name: '', subject: '', body: '', type: '' }));
    setFormError('');
  };

  /* placeholder insert ───────────────────────── */
  const insertPlaceholder = (ph) => {
    const el = bodyRef.current;
    if (!el) { setForm(f => ({ ...f, body: f.body + ph })); return; }
    const start   = el.selectionStart ?? form.body.length;
    const end     = el.selectionEnd   ?? form.body.length;
    const newBody = form.body.slice(0, start) + ph + form.body.slice(end);
    setForm(f => ({ ...f, body: newBody }));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + ph.length;
      el.setSelectionRange(pos, pos);
    });
  };

  /* save ─────────────────────────────────────── */
  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) return setFormError('Template name is required.');
    if (!form.type)        return setFormError('Please select a type.');
    if (!form.body.trim()) return setFormError('Template body is required.');

    setSaving(true);
    try {
      const isEdit = !!form.id;
      const res = await fetch(
        `${API_URL}/api/comm-templates${isEdit ? `/${form.id}` : ''}`,
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
          body: JSON.stringify({
            name:    form.name.trim(),
            type:    form.type,
            subject: form.type === 'email' ? form.subject : null,
            body:    form.body,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save template');

      setBanner({ type: 'success', text: isEdit ? 'Template updated.' : 'Template created.' });
      closeForm();
      loadTemplates();
    } catch (err) {
      setFormError(err.message || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  /* delete ───────────────────────────────────── */
  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res  = await fetch(`${API_URL}/api/comm-templates/${deleteTarget.id}`, {
        method: 'DELETE', headers: getAuthHeader(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete');
      setBanner({ type: 'success', text: `"${deleteTarget.name}" deleted.` });
      loadTemplates();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to delete template' });
    } finally {
      setDeleteTarget(null);
    }
  };

  /* filtered list ───────────────────────────── */
  const visible = templates.filter(t =>
    !search || t.name.toLowerCase().includes(search.toLowerCase())
  );

  /* ─── render ─────────────────────────────── */

  /* ADD / EDIT FORM VIEW */
  if (showForm) {
    return (
      <div className="tpl-root">
        {formError && (
          <div className="tpl-banner tpl-error-banner">{formError}</div>
        )}

        <form className="tpl-form" onSubmit={handleSave} noValidate>
          {/* Row 1 – Name / Type / Subject */}
          <div className="tpl-form-row tpl-row-fields">
            <div className="tpl-field">
              <label>Template Name<span className="tpl-req">*</span></label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="tpl-field">
              <label>Type<span className="tpl-req">*</span></label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} required>
                <option value="">Select type</option>
                <option value="notification">Notification</option>
                <option value="email">Email</option>
                <option value="sms">SMS</option>
              </select>
            </div>
            <div className="tpl-field">
              <label>Subject</label>
              <input
                type="text"
                value={form.subject}
                onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                disabled={form.type !== 'email'}
                placeholder={form.type !== 'email' ? '' : ''}
              />
            </div>
          </div>

          {/* Row 2 – Body */}
          <div className="tpl-form-row tpl-row-body">
            <div className="tpl-field">
              <label>Body</label>
              <textarea
                ref={bodyRef}
                rows={8}
                value={form.body}
                onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
              />
              {form.type === 'sms' && (
                <span className={`tpl-char-count ${form.body.length > SMS_LIMIT ? 'warn' : ''}`}>
                  {form.body.length} / {SMS_LIMIT} characters
                  {form.body.length > SMS_LIMIT ? ' — multiple SMS segments' : ''}
                </span>
              )}
            </div>
          </div>

          {/* Row 3 – Placeholders */}
          <div className="tpl-row-placeholders">
            <span className="tpl-placeholder-label">Insert:</span>
            {PLACEHOLDERS.map(ph => (
              <button
                type="button"
                key={ph}
                className="tpl-placeholder-chip"
                onClick={() => insertPlaceholder(ph)}
              >
                {ph}
              </button>
            ))}
          </div>

          {/* Footer – centred buttons */}
          <div className="tpl-form-footer">
            <button type="button" className="tpl-btn tpl-btn-back"  onClick={closeForm}   disabled={saving}>Back To List</button>
            <button type="button" className="tpl-btn tpl-btn-reset" onClick={handleReset} disabled={saving}>Reset</button>
            <button type="submit" className="tpl-btn tpl-btn-save"  disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </div>
    );
  }

  /* LIST VIEW */
  return (
    <div className="tpl-root">
      {/* Toolbar */}
      <div className="tpl-toolbar">
        <div className="tpl-tabs">
          {['all', 'notification', 'email', 'sms'].map(tab => (
            <button
              key={tab}
              type="button"
              className={`tpl-tab ${filterType === tab ? 'active' : ''}`}
              onClick={() => setFilterType(tab)}
            >
              {tab === 'all' ? 'All' : TYPE_LABEL[tab]}
            </button>
          ))}
        </div>

        <div className="tpl-toolbar-right">
          <div className="tpl-search-wrap">
            <Search size={14} className="tpl-search-icon" />
            <input
              className="tpl-search"
              type="text"
              placeholder="Search Template"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="tpl-presets-btn"
            onClick={handleSeedDefaults}
            disabled={seeding}
            title="Load standard school preset templates"
          >
            <Sparkles size={14} /> {seeding ? 'Loading…' : 'Load Presets'}
          </button>
          <button type="button" className="tpl-add-btn" onClick={openNew}>
            <Plus size={14} /> Add Template
          </button>
        </div>
      </div>

      {/* Banner */}
      {banner.text && (
        <div className={`tpl-banner ${banner.type === 'success' ? 'tpl-success-banner' : 'tpl-error-banner'}`}>
          {banner.text}
        </div>
      )}

      {/* Cards */}
      <div className="tpl-list">
        {loading ? (
          <Spinner container text="Loading templates…" />
        ) : visible.length === 0 ? (
          <div className="tpl-empty">
            <p style={{ marginBottom: 12 }}>No templates found.</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="tpl-presets-btn"
                onClick={handleSeedDefaults}
                disabled={seeding}
              >
                <Sparkles size={14} /> Load Standard School Presets
              </button>
              <button type="button" className="tpl-add-btn" onClick={openNew}>
                <Plus size={14} /> Add Template
              </button>
            </div>
          </div>
        ) : (
          visible.map(t => {
            const Icon = TYPE_ICON[t.type] || FileText;
            return (
              <div className="tpl-card" key={t.id}>
                <div className="tpl-card-main">
                  <div className="tpl-card-top">
                    <span className={`tpl-type-badge ${t.type}`}>
                      <Icon size={10} /> {TYPE_LABEL[t.type] || t.type}
                    </span>
                    <span className="tpl-card-name">{t.name}</span>
                  </div>
                  {t.subject && <span className="tpl-card-subject">{t.subject}</span>}
                  <span className="tpl-card-body-preview">{t.body}</span>
                  <span className="tpl-card-meta">
                    Updated {new Date(t.updated_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="tpl-card-actions">
                  <button type="button" className="tpl-icon-btn" title="Edit"   onClick={() => openEdit(t)}>
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="tpl-icon-btn danger" title="Delete" onClick={() => setDeleteTarget(t)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AlertModal
        show={!!deleteTarget}
        type="danger"
        title="Delete Template?"
        message={deleteTarget ? `"${deleteTarget.name}" will be permanently deleted.` : ''}
        showCancel
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default TemplatesPage;
