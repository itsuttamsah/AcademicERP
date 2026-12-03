import React, { useState, useEffect } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import RichTextEditor from '@/components/RichTextEditor';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
// ════════════════════════════════════════════════════════════════════════════════
// DUMMY OPTION LISTS — UI/UX phase only, same as Fee Config.
// ════════════════════════════════════════════════════════════════════════════════
const NUMBERING_METHOD_OPTIONS = ['Automatic', 'Manual', 'Prefix + Auto Number'];
const BILLING_CYCLE_OPTIONS = ['Monthly', 'Term-wise', 'Annual'];
const DUE_DATE_RULE_OPTIONS = ['Days After Generation', 'Fixed Day of Month'];
const PRINT_TEMPLATE_OPTIONS = ['Standard', 'Compact', 'Detailed (Itemized)'];
const ROUNDING_OPTIONS = ['No Rounding', 'Nearest Rupee', 'Nearest 5', 'Nearest 10'];
const DATE_STYLE_OPTIONS = ['A.D.', 'B.S.'];
const DATE_FORMAT_OPTIONS = ['YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY'];
const DISCOUNT_EFFECT_AS_OPTIONS = ['Expense/Loss', 'Income Reduction', 'None'];
const BILL_NO_AS_OPTIONS = ['Financial Year Wise', 'Academic Year Wise', 'Continuous'];
const MANUAL_BILL_EFFECT_OPTIONS = ['<= To Month', '>= From Month', 'Exact Month Only'];
const NOTIFY_ROLE_OPTIONS = ['Accountant', 'Admin', 'Accountant & Admin'];

// ════════════════════════════════════════════════════════════════════════════════
// FIELD DEFINITIONS
// ════════════════════════════════════════════════════════════════════════════════
const BILL_GENERATION_CHECKBOXES = [
  { key: 'auto_generate_bills', label: 'Auto-Generate Bills on Schedule' },
];

const BILL_PRINT_CHECKBOXES = [
  { key: 'show_previous_dues', label: 'Show Previous Dues' },
  { key: 'show_itemized_fee_breakdown', label: 'Show Itemized Fee Breakdown' },
  { key: 'show_school_logo', label: 'Show School Logo' },
  { key: 'show_signature_line', label: 'Show Signature Line' },
  { key: 'print_on_pre_printed_paper', label: 'Print On Pre-Printed Paper' },
  { key: 'group_wise_bill_print', label: 'Enable Group-Wise Bill Print' },
];

const BILL_REVISION_CHECKBOXES = [
  { key: 'allow_bill_edit_after_generation', label: 'Allow Bill Edit After Generation' },
  { key: 'allow_bill_delete', label: 'Allow Bill Delete' },
  { key: 'require_note_for_correction', label: 'Require Debit/Credit Note For Correction' },
  { key: 'require_cancellation_remark', label: 'Require Cancellation Remark' },
];

const GROUP_BILL_CHECKBOXES = [
  { key: 'enable_group_bill_generation', label: 'Enable Group Bill Generation' },
  { key: 'use_elder_member_as_bill_payer', label: 'Use Elder Member as Bill Payer' },
];

const GENERAL_CONFIG_CHECKBOXES = [
  { key: 'active_student_type_in_bill_generate', label: 'Active Student Type in Bill Generate' },
  { key: 'active_force_discount_in_bill_generate', label: 'Active Force Discount in Bill Generate' },
  { key: 'active_round_off_for_discount_setup', label: 'Active Round-off for Discount Setup' },
  { key: 'active_tax_on_manual_billing', label: 'Active Tax on Manual Billing' },
];

const BILL_NUMBER_CHECKBOXES = [
  { key: 'show_left_student_in_fee_mapping', label: 'Show Left Student In Fee Mapping' },
  { key: 'show_pre_dues_fee_heading_in_bill_print', label: 'Show Pre.Dues Fee Heading In Bill Print' },
  { key: 'show_left_student_in_student_opening', label: 'Show Left Student In Student Opening' },
  { key: 'ignore_cash_sales_receipt_in_bill_print', label: 'Ignore Cash Sales Receipt In Bill Print' },
];

const REMINDER_CHECKBOXES = [
  { key: 'enable_bill_generation_reminder', label: 'Enable Bill Generation Reminder' },
  { key: 'include_generation_day_itself', label: 'Include Generation Day Itself (not overdue until the day after)' },
  { key: 'repeat_reminder_until_generated', label: 'Repeat Reminder Until Bill Is Generated' },
  { key: 'notify_via_email', label: 'Send Via Email' },
  { key: 'notify_via_sms', label: 'Send Via SMS' },
];

const DEFAULT_FORM = {
  // General Configuration
  date_style: 'A.D.', date_format: 'YYYY-MM-DD', no_of_decimals: 2,
  discount_effect_as: 'Expense/Loss',
  // Bill Number Configuration (was "Bill Numbering")
  numbering_method: 'Auto', bill_no_as: 'Financial Year Wise', numerical_pad_width: 0,
  prefix: '', suffix: '', start_no: 0, manual_bill_effect_upto: '<= To Month',
  // Bill Heading
  billing_heading: '', billing_notes: '', opening_dues_heading: 'Previous Dues',
  // Reminder Slip
  reminder_slip_note: '',
  // Bill Generation Schedule
  default_billing_cycle: 'Monthly', generation_day_of_month: 1,
  // Bill Generation access gates
  enable_generate_due_bill_generation: true,
  // Group Bill Generation
  enable_group_bill_generation: false,
  use_elder_member_as_bill_payer: true,
  group_bill_label: 'Family Bill',
  group_bill_note: 'This bill is generated in the name of the elder member and includes all linked family dues.',
  // Bill Generation Reminder & Notification
  reminder_generation_day: 25, reminder_notification_time: '09:00',
  repeat_every_days: 2, notify_role: 'Accountant', notify_emails: '',
  // Due Date Rules
  due_date_rule_type: 'Days After Generation', due_date_offset_days: 7,
  fixed_due_day_of_month: 10, overdue_grace_period_days: 0,
  // Bill Print Configuration
  print_template: 'Standard',
  // Rounding & Totals
  round_bill_total_to: 'Nearest Rupee',
  notes: '',
};

[...BILL_GENERATION_CHECKBOXES, ...BILL_PRINT_CHECKBOXES, ...BILL_REVISION_CHECKBOXES,
  ...GENERAL_CONFIG_CHECKBOXES, ...BILL_NUMBER_CHECKBOXES, ...REMINDER_CHECKBOXES]
  .forEach(f => { DEFAULT_FORM[f.key] = false; });
// Sensible starting defaults — a bill without these looks broken, so on by default.
DEFAULT_FORM.show_previous_dues = true;
DEFAULT_FORM.show_itemized_fee_breakdown = true;
DEFAULT_FORM.show_school_logo = true;
DEFAULT_FORM.active_student_type_in_bill_generate = true;
DEFAULT_FORM.active_force_discount_in_bill_generate = true;
DEFAULT_FORM.active_tax_on_manual_billing = true;
// A reminder with nothing switched on is pointless — email + the "include the
// day itself" behavior from the school's example are on by default.
DEFAULT_FORM.enable_bill_generation_reminder = true;
DEFAULT_FORM.include_generation_day_itself = true;
DEFAULT_FORM.notify_via_email = true;

// ════════════════════════════════════════════════════════════════════════════════
// Small reusable pieces — mirrors FeeConfigTab.jsx exactly, kept local so each
// tab file stays self-contained.
// ════════════════════════════════════════════════════════════════════════════════
const SectionCard = ({ title, children }) => (
  <div style={{
    border: '1px solid var(--gray-border)', borderRadius: '6px', overflow: 'hidden',
    background: 'var(--white)', boxShadow: 'var(--card-shadow)',
  }}>
    <div style={{
      background: 'rgba(5, 131, 173, 0.08)', borderBottom: '1px solid var(--gray-border)',
      padding: '10px 18px', fontSize: '13.5px', fontWeight: 700, color: 'var(--primary)',
      textTransform: 'uppercase', letterSpacing: '0.4px',
    }}>
      {title}
    </div>
    <div style={{ padding: '18px' }}>
      {children}
    </div>
  </div>
);

const Checkbox = ({ label, checked, onChange }) => (
  <label className="form-check" style={{ marginBottom: '14px', cursor: 'pointer' }}>
    <input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} />
    <span style={{ fontSize: '13.5px' }}>{label}</span>
  </label>
);

const SelectField = ({ label, value, onChange, options }) => (
  <div className="form-group">
    <label>{label}</label>
    <SearchableSelect value={value} options={options} onChange={onChange} placeholder="Select..." />
  </div>
);

const TextField = ({ label, value, onChange, type = 'text' }) => (
  <div className="form-group">
    <label>{label}</label>
    <input type={type} value={value} onChange={e => onChange(type === 'number' ? Number(e.target.value) : e.target.value)} />
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════════
const BillConfigTab = () => {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [alert, setAlert] = useState({ show: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ── Load saved config on mount ──────────────────────────────────────────────
  useEffect(() => {
    apiClient.get('/api/bill-setup-config')
      .then(data => {
        if (data && !data.error) setForm(prev => ({ ...prev, ...data }));
      })
      .catch(err => {
        console.error('BillConfigTab load error:', err);
        setAlert({ show: true, type: 'error', title: 'Load Error', message: 'Could not load Bill Config.' });
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const handleReset = () => setForm(DEFAULT_FORM);

  // ── Save config ─────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.post('/api/bill-setup-config', form);
      setAlert({ show: true, type: 'success', title: 'Success', message: 'Bill configuration saved successfully!' });
    } catch (err) {
      setAlert({ show: true, type: 'error', title: 'Error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  // ── Test reminder now ───────────────────────────────────────────────────────
  const [testing, setTesting] = useState(false);
  const handleTestReminder = async () => {
    setTesting(true);
    try {
      const data = await apiClient.post('/api/bill-setup-config/test-reminder');
      const r = data.result || {};
      if (r.missing === 0) {
        setAlert({ show: true, type: 'success', title: 'All Bills Generated', message: 'All class-sections already have bills for this month. No reminder sent.' });
      } else if (r.emailSent) {
        setAlert({ show: true, type: 'success', title: 'Reminder Sent!', message: `Found ${r.missing} section(s) with missing bills. Bell notification pushed and email sent to: ${(r.recipients || []).join(', ')}.` });
      } else {
        setAlert({ show: true, type: 'warning', title: 'Partial Success', message: `Found ${r.missing} section(s) with missing bills. Bell notification pushed, but email failed: ${r.error || r.reason || 'check SMTP config'}.` });
      }
    } catch (err) {
      setAlert({ show: true, type: 'error', title: 'Test Error', message: err.message });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <Spinner text="Loading billing configuration..." container />;
  }

  return (
    <div className="module-container">
      <div className="form-section" style={{ maxHeight: 'calc(100vh - 170px)', overflowY: 'auto', paddingBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>

          {/* ═══════════ LEFT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="General Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Date Style" value={form.date_style} onChange={v => set('date_style', v)} options={DATE_STYLE_OPTIONS} />
                <SelectField label="Date Format" value={form.date_format} onChange={v => set('date_format', v)} options={DATE_FORMAT_OPTIONS} />
                <TextField label="No of Decimals" type="number" value={form.no_of_decimals} onChange={v => set('no_of_decimals', v)} />
                <SelectField label="Discount Effect As" value={form.discount_effect_as} onChange={v => set('discount_effect_as', v)} options={DISCOUNT_EFFECT_AS_OPTIONS} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {GENERAL_CONFIG_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Bill Heading">
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label>Billing Heading</label>
                <RichTextEditor value={form.billing_heading} onChange={v => set('billing_heading', v)} placeholder="Write the billing heading shown at the top of the bill..." />
              </div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label>Billing Notes</label>
                <RichTextEditor value={form.billing_notes} onChange={v => set('billing_notes', v)} placeholder="Write a note shown at the bottom of the bill, e.g. 'Hope You Will Deposit on time'..." />
              </div>
              <TextField label="Opening Dues Heading" value={form.opening_dues_heading} onChange={v => set('opening_dues_heading', v)} />
            </SectionCard>

            <SectionCard title="Bill Generation Schedule">
              <div style={{ marginBottom: '14px' }}>
                {BILL_GENERATION_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <SelectField label="Default Billing Cycle" value={form.default_billing_cycle} onChange={v => set('default_billing_cycle', v)} options={BILLING_CYCLE_OPTIONS} />
                <TextField label="Generation Day of Month" type="number" value={form.generation_day_of_month} onChange={v => set('generation_day_of_month', v)} />
              </div>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '12px', marginBottom: 0 }}>
                Note: "Admit Date Effect In Bill Generate" lives under Fee Config → Fee Receipt Configuration, since it governs both bills and receipts.
              </p>
            </SectionCard>

            <SectionCard title="Group Bill Generation">
              <div style={{ marginBottom: '14px' }}>
                <Checkbox label="Enable Generate Due Tab" checked={form.enable_generate_due_bill_generation} onChange={v => set('enable_generate_due_bill_generation', v)} />
                {GROUP_BILL_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <TextField label="Group Bill Label" value={form.group_bill_label} onChange={v => set('group_bill_label', v)} />
                <TextField label="Group Bill Note" value={form.group_bill_note} onChange={v => set('group_bill_note', v)} />
              </div>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '12px', marginBottom: 0 }}>
                When enabled, group billing will generate the total dues for linked family members under the elder member's bill profile.
              </p>
            </SectionCard>

            <SectionCard title="Bill Generation Reminder & Notification">
              <Checkbox
                label={REMINDER_CHECKBOXES[0].label}
                checked={form.enable_bill_generation_reminder}
                onChange={v => set('enable_bill_generation_reminder', v)}
              />
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: 0, marginBottom: '14px' }}>
                If the bill for the month hasn't been generated by this day, the system notifies the configured
                recipients instead of the school finding out late. Example: day set to 25, "include the day itself"
                on — a school generating every 25th only gets flagged starting the 26th if nothing's been generated.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '4px' }}>
                <TextField label="Bill Generation Day" type="number" value={form.reminder_generation_day} onChange={v => set('reminder_generation_day', v)} />
                <TextField label="Notification Time" type="time" value={form.reminder_notification_time} onChange={v => set('reminder_notification_time', v)} />
              </div>
              <Checkbox
                label={REMINDER_CHECKBOXES[1].label}
                checked={form.include_generation_day_itself}
                onChange={v => set('include_generation_day_itself', v)}
              />

              <div style={{ borderTop: '1px solid var(--gray-border)', margin: '10px 0 14px', paddingTop: '14px' }}>
                <Checkbox
                  label={REMINDER_CHECKBOXES[2].label}
                  checked={form.repeat_reminder_until_generated}
                  onChange={v => set('repeat_reminder_until_generated', v)}
                />
                {form.repeat_reminder_until_generated && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginTop: '4px' }}>
                    <TextField label="Repeat Every (Days)" type="number" value={form.repeat_every_days} onChange={v => set('repeat_every_days', v)} />
                  </div>
                )}
                <p style={{ fontSize: '11.5px', color: '#94a3b8', marginTop: '8px', marginBottom: 0 }}>
                  Stops automatically the moment the bill for that month is generated — no need to turn it off manually.
                </p>
              </div>

              <div style={{ borderTop: '1px solid var(--gray-border)', paddingTop: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', marginBottom: '14px' }}>
                  <Checkbox label={REMINDER_CHECKBOXES[3].label} checked={form.notify_via_email} onChange={v => set('notify_via_email', v)} />
                  <Checkbox label={REMINDER_CHECKBOXES[4].label} checked={form.notify_via_sms} onChange={v => set('notify_via_sms', v)} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                  <SelectField label="Notify By Role" value={form.notify_role} onChange={v => set('notify_role', v)} options={NOTIFY_ROLE_OPTIONS} />
                  <TextField label="Additional Email(s) (comma separated)" value={form.notify_emails} onChange={v => set('notify_emails', v)} />
                </div>
                <div style={{ marginTop: '12px' }}>
                  <button
                    onClick={handleTestReminder}
                    disabled={testing}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      padding: '7px 16px', borderRadius: '6px', border: '1.5px solid #0891b2',
                      background: testing ? '#e0f2fe' : '#f0f9ff', color: '#0369a1',
                      fontSize: '13px', fontWeight: 600, cursor: testing ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <Send size={14} />
                    {testing ? 'Sending...' : 'Test — Send Reminder Now'}
                  </button>
                  <p style={{ margin: '6px 0 0', fontSize: '11.5px', color: '#64748b' }}>
                    Bypasses time/day checks. Sends bell + email immediately to test your setup.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Due Date Rules">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <SelectField label="Due Date Rule" value={form.due_date_rule_type} onChange={v => set('due_date_rule_type', v)} options={DUE_DATE_RULE_OPTIONS} />
                <TextField
                  label={form.due_date_rule_type === 'Fixed Day of Month' ? 'Fixed Due Day of Month' : 'Due Date Offset (Days)'}
                  type="number"
                  value={form.due_date_rule_type === 'Fixed Day of Month' ? form.fixed_due_day_of_month : form.due_date_offset_days}
                  onChange={v => set(form.due_date_rule_type === 'Fixed Day of Month' ? 'fixed_due_day_of_month' : 'due_date_offset_days', v)}
                />
                <TextField label="Overdue Grace Period (Days)" type="number" value={form.overdue_grace_period_days} onChange={v => set('overdue_grace_period_days', v)} />
              </div>
            </SectionCard>

          </div>

          {/* ═══════════ RIGHT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="Bill Number Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Numbering Method" value={form.numbering_method} onChange={v => set('numbering_method', v)} options={NUMBERING_METHOD_OPTIONS} />
                <SelectField label="Bill No As." value={form.bill_no_as} onChange={v => set('bill_no_as', v)} options={BILL_NO_AS_OPTIONS} />
                <TextField label="Numerical Pad Width" type="number" value={form.numerical_pad_width} onChange={v => set('numerical_pad_width', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 16px', marginBottom: '16px' }}>
                <TextField label="Prefix" value={form.prefix} onChange={v => set('prefix', v)} />
                <TextField label="Suffix" value={form.suffix} onChange={v => set('suffix', v)} />
                <TextField label="Start No." type="number" value={form.start_no} onChange={v => set('start_no', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', marginBottom: '14px' }}>
                {BILL_NUMBER_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <SelectField label="Manual Bill Effect Upto In Bill Print" value={form.manual_bill_effect_upto} onChange={v => set('manual_bill_effect_upto', v)} options={MANUAL_BILL_EFFECT_OPTIONS} />
              </div>
            </SectionCard>

            <SectionCard title="Reminder Slip">
              <div className="form-group">
                <label>Reminder Slip Note</label>
                <RichTextEditor value={form.reminder_slip_note} onChange={v => set('reminder_slip_note', v)} placeholder="Write the note shown on the fee reminder slip..." />
              </div>
            </SectionCard>

            <SectionCard title="Bill Print Configuration">
              <div style={{ marginBottom: '14px' }}>
                <SelectField label="Print Template" value={form.print_template} onChange={v => set('print_template', v)} options={PRINT_TEMPLATE_OPTIONS} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {BILL_PRINT_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Bill Revision Rules">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {BILL_REVISION_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Rounding & Totals">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Round Bill Total To" value={form.round_bill_total_to} onChange={v => set('round_bill_total_to', v)} options={ROUNDING_OPTIONS} />
              </div>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '0', marginBottom: '14px' }}>
                The ledger that absorbs the rounding difference is set under Fee Config → Ledger Tagging → Round-Off Ledger.
              </p>
              <div className="form-group">
                <label>Notes</label>
                <textarea rows={3} value={form.notes} onChange={e => set('notes', e.target.value)} />
              </div>
            </SectionCard>

          </div>
        </div>

        <div className="form-btn-row">
          <Button type="button" variant="outline" onClick={handleReset} disabled={saving}>
            <RotateCcw size={14} /> Reset
          </Button>
          <Button type="button" variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </div>

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </div>
  );
};

export default BillConfigTab;
