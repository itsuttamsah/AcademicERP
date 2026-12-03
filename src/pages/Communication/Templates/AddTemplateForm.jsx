import React from 'react';

/**
 * AddTemplateForm – reusable form component for creating/editing a template.
 * This component mirrors the inline form used in the main TemplatesPage.
 * Props:
 *   form – current form state object
 *   setForm – state setter for the form
 *   onSave – submit handler (called with event)
 */
const AddTemplateForm = ({ form, setForm, onSave }) => {
  const SMS_LIMIT = 160;

  return (
    <form onSubmit={onSave} className="tpl-form">
      {/* Row 1 – Name / Type / Subject */}
      <div className="tpl-form-row tpl-row-fields">
        <div className="tpl-field">
          <label>Template Name <span className="tpl-req">*</span></label>
          <input
            type="text"
            placeholder="e.g. Fee Reminder"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          />
        </div>
        <div className="tpl-field">
          <label>Type <span className="tpl-req">*</span></label>
          <select
            value={form.type}
            onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
            required
          >
            <option value="">Select type</option>
            <option value="notification">Notification</option>
            <option value="email">Email</option>
            <option value="sms">SMS</option>
          </select>
        </div>
        {form.type === 'email' && (
          <div className="tpl-field tpl-span-2">
            <label>Subject</label>
            <input
              type="text"
              value={form.subject}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
            />
          </div>
        )}
      </div>

      {/* Row 2 – Body */}
      <div className="tpl-form-row">
        <div className="tpl-field tpl-full">
          <label>Body</label>
          <textarea
            rows={10}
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

      {/* Footer Buttons */}
      <div className="tpl-form-footer">
        <button type="button" className="tpl-btn-back" onClick={() => setForm({})}>Back To List</button>
        <button type="reset" className="tpl-btn-reset">Reset</button>
        <button type="submit" className="tpl-btn-save">Save</button>
      </div>
    </form>
  );
};

export default AddTemplateForm;
