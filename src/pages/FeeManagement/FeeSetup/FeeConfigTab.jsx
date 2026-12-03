import React, { useState, useEffect, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

// ════════════════════════════════════════════════════════════════════════════════
// STATIC OPTION LISTS (type/method choices — not from DB)
// ════════════════════════════════════════════════════════════════════════════════
const NUMBERING_METHOD_OPTIONS  = ['Automatic', 'Manual', 'Prefix + Auto Number'];
const RECEIPT_MONTH_AS_OPTIONS  = ['PaidUpToMonth', 'ReceiptDateMonth', 'BillingMonth'];
const DATE_STYLE_OPTIONS        = ['B.S.', 'A.D.'];
const DATE_FORMAT_OPTIONS       = ['YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY'];
const FEE_MAPPING_APPLICABLE_OPTIONS = ['ClassWise', 'SectionWise', 'StudentWise'];
const PAYMENT_GATEWAY_OPTIONS   = ['eSewa', 'Khalti', 'ConnectIPS', 'Bank Payment Gateway'];
const ALLOCATION_PRIORITY_OPTIONS = ['Oldest Bill First', 'Tuition Fee First', 'Fine First', 'Equal Split Across Dues'];
const CARRY_FORWARD_OPTIONS     = ['Auto Carry Forward to Next Year', 'Manual Entry Required'];

// ════════════════════════════════════════════════════════════════════════════════
// FIELD DEFINITIONS
// ════════════════════════════════════════════════════════════════════════════════
const FEE_ITEM_TAGGING_FIELDS = [
  { key: 'transport_fee_heading',      label: 'Transport Fee Heading' },
  { key: 'hostel_fee_heading',         label: 'Hostel Fee Heading' },
  { key: 'library_fee_heading',        label: 'Library Fee Heading' },
  { key: 'canteen_fee_heading',        label: 'Canteen Fee Heading' },
  { key: 'fine_fee_heading_tag',       label: 'Fine Fee Heading' },
  { key: 'tax_fee_heading_tag',        label: 'Tax Fee Heading' },
  { key: 'fixed_student_fee_heading',  label: 'Fixed Student Fee Heading' },
  { key: 'advance_receipt_fee_heading',label: 'Advance Receipt Fee Heading' },
];

const RENAME_LABEL_FIELDS = [
  { key: 'rename_fine_fee_heading', label: 'Fine Fee Heading' },
  { key: 'rename_tax_fee_heading',  label: 'Tax Fee Heading' },
  { key: 'opening_fee_month_name',  label: 'Opening Fee Month Name' },
];

const LEDGER_TAGGING_FIELDS = [
  { key: 'fee_receipt_ledger',   label: 'Fee-receipt Ledger' },
  { key: 'discount_ledger',      label: 'Discount Ledger' },
  { key: 'tax_ledger',           label: 'Tax Ledger' },
  { key: 'fine_ledger',          label: 'Fine Ledger' },
  { key: 'fixed_student_ledger', label: 'Fixed Student Ledger' },
  { key: 'sales_party_ledger',   label: 'Sales Party Ledger' },
  { key: 'round_off_ledger',     label: 'Round-Off Ledger' },
];

const VOUCHER_TAGGING_FIELDS = [
  { key: 'voucher_bill_generate', label: 'Bill Generate' },
  { key: 'voucher_fee_receipt',   label: 'Fee Receipt' },
  { key: 'voucher_debit_note',    label: 'Debit Note' },
  { key: 'voucher_credit_note',   label: 'Credit Note' },
];

const SIBLING_CONFIG_FIELDS = [
  { key: 'active_siblings_in_fee_receipt',         label: 'Active Siblings in Fee Receipt' },
  { key: 'active_siblings_summary_in_fee_receipt', label: 'Active Siblings Summary in Fee Receipt' },
  { key: 'print_parent_student_bill_only',         label: 'Print Parent Student Bill Only (Bill Print)' },
  { key: 'sibling_student_ledger',                 label: 'Student Ledger' },
  { key: 'sibling_student_voucher',                label: 'Student Voucher' },
  { key: 'sibling_fee_reminder',                   label: 'Fee Reminder' },
];

const FEE_RECEIPT_CHECKBOXES = [
  { key: 'fee_receipt_date_validate_in_bill_print',    label: 'Fee Receipt Date Validate In Bill Print' },
  { key: 'active_memo_billing_manual',                 label: 'Active Memo Billing In (Manual Billing)' },
  { key: 'show_rate_in_receipt',                       label: 'Show Rate In Receipt' },
    { key: 'allow_discount',                             label: 'Allow Discount' },
  { key: 'show_left_student_in_discount_setup',        label: 'Show Left Student In Discount Setup' },
  { key: 'allow_discount_in_registration',             label: 'Allow Discount In Registration' },
  { key: 'allow_discount_in_enquiry',                  label: 'Allow Discount In Enquiry' },
  { key: 'allow_fine',                                 label: 'Allow Fine' },
  { key: 'allow_multiple_payment_mode',                label: 'Allow Multiple Payment Mode' },
  { key: 'show_opening_fee_headingwise_student_ledger',label: 'Show Opening Fee HeadingWise in (Student Ledger)' },
  { key: 'active_month_wise_online_payment',           label: 'Active Month wise Online Payment' },
  { key: 'include_bill_discount_in_student_ledger',    label: 'Include Bill Discount in Student Ledger' },
  { key: 'admit_date_effect_in_bill_generate',         label: 'Admit Date Effect In Bill Generate' },
  { key: 'validate_total_dues_on_online_payment',      label: 'Validate Total Dues on Online Payment' },
  { key: 'active_month_wise_fee_heading_in_receipt',   label: 'Active Month Wise Fee Heading in Receipt' },
  { key: 'show_dues_feeheading_in_fee_receipt',        label: 'Show Dues FeeHeading In Fee Receipt' },
  { key: 'show_only_generated_bill_in_receipt',        label: 'Show Only Generated Bill in Receipt' },
  { key: 'month_name_as_bill_date_in_manual_billing',  label: 'Month Name as bill date in manual billing' },
];

const PAYMENT_GATEWAY_CHECKBOXES = [
  { key: 'enable_online_payment',      label: 'Enable Online Payment' },
  { key: 'payment_gateway_test_mode',  label: 'Test Mode' },
];

const PARTIAL_PAYMENT_CHECKBOXES = [
  { key: 'allow_partial_payment', label: 'Allow Partial Payment' },
];

// ── Master DEFAULT_FORM (used for Reset and as initial state while loading) ───
const DEFAULT_FORM = {
  transport_fee_heading: '', hostel_fee_heading: '', library_fee_heading: '',
  canteen_fee_heading: '', fine_fee_heading_tag: '', tax_fee_heading_tag: '',
  fixed_student_fee_heading: '', advance_receipt_fee_heading: '',
  rename_fine_fee_heading: '', rename_tax_fee_heading: '', opening_fee_month_name: '',
  fee_receipt_ledger: '', discount_ledger: '', tax_ledger: '', fine_ledger: '',
  fixed_student_ledger: '', sales_party_ledger: '', round_off_ledger: '',
  voucher_bill_generate: '', voucher_fee_receipt: '', voucher_debit_note: '', voucher_credit_note: '',
  numbering_method: '', numerical_pad_width: 0, prefix: '', suffix: '', start_no: 0,
  receipt_month_as: 'PaidUpToMonth',
  date_style: 'B.S.', date_format: 'YYYY-MM-DD', no_of_decimals: 0,
  fee_mapping_applicable: 'ClassWise',
  fee_carry_forward_rule: 'Auto Carry Forward to Next Year',
  payment_gateway_provider: '', merchant_id: '', secret_key: '', callback_url: '',
  minimum_partial_payment_amount: 0, minimum_partial_payment_percent: 0,
  payment_allocation_priority: 'Oldest Bill First',
  late_fee_grace_period_days: 0, reminder_days_before_due: 0, sms_template: '',
  notes: '',
};
[...SIBLING_CONFIG_FIELDS, ...FEE_RECEIPT_CHECKBOXES, ...PAYMENT_GATEWAY_CHECKBOXES, ...PARTIAL_PAYMENT_CHECKBOXES].forEach(f => {
  DEFAULT_FORM[f.key] = false;
});
DEFAULT_FORM.allow_discount = true;
DEFAULT_FORM.send_auto_sms_in_fee_receipt = false;
DEFAULT_FORM.active_fee_to_account = false;

// ════════════════════════════════════════════════════════════════════════════════
// Small reusable pieces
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
    <div style={{ padding: '18px' }}>{children}</div>
  </div>
);

const Checkbox = ({ label, checked, onChange }) => (
  <label className="form-check" style={{ marginBottom: '14px', cursor: 'pointer' }}>
    <input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} />
    <span style={{ fontSize: '13.5px' }}>{label}</span>
  </label>
);

const SelectField = ({ label, value, onChange, options, loading }) => (
  <div className="form-group">
    <label>{label}</label>
    <SearchableSelect
      value={value}
      options={loading ? ['Loading…'] : options}
      onChange={onChange}
      placeholder="Select…"
    />
  </div>
);

const TextField = ({ label, value, onChange, type = 'text' }) => (
  <div className="form-group">
    <label>{label}</label>
    <input
      type={type}
      value={value}
      onChange={e => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
    />
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════════
const FeeConfigTab = () => {
  const [form,         setForm]         = useState(DEFAULT_FORM);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [alert,        setAlert]        = useState({ show: false });

  // Live option lists from DB
  const [feeItemOptions,    setFeeItemOptions]    = useState([]);
  const [ledgerOptions,     setLedgerOptions]     = useState([]);
  const [voucherOptions,    setVoucherOptions]    = useState([]);
  const [optionsLoading,    setOptionsLoading]    = useState(true);

  const set = useCallback((key, value) => setForm(prev => ({ ...prev, [key]: value })), []);

  // ── Load saved config + live option lists on mount ──────────────────────────
  useEffect(() => {
    const fetchConfig = apiClient.get('/api/fee-setup-config')
      .then(data => {
        if (data && !data.error) setForm(prev => ({ ...prev, ...data }));
      });

    const fetchFeeItems = apiClient.get('/api/fee-items')
      .then(items => {
        if (Array.isArray(items)) {
          // MySQL returns TINYINT(1) as number 1, not boolean true
          setFeeItemOptions(
            items
              .filter(i => i.is_active === 1 || i.is_active === true)
              .map(i => i.fee_head_name)
          );
        }
      });

    const fetchLedgers = apiClient.get('/api/fee-ledger-codes')
      .then(rows => {
        if (Array.isArray(rows)) {
          // Display as "Name --- Code" so users can identify entries quickly
          setLedgerOptions(rows.map(r => `${r.name} --- ${r.code}`));
        }
      });

    const fetchVouchers = apiClient.get('/api/voucher-types')
      .then(rows => {
        if (Array.isArray(rows)) {
          // Display as "Name --- Code" matching the ledger pattern
          setVoucherOptions(rows.map(r => `${r.name} --- ${r.code}`));
        }
      });

    Promise.all([fetchConfig, fetchFeeItems, fetchLedgers, fetchVouchers])
      .catch(err => {
        console.error('FeeConfigTab load error:', err);
        setAlert({ show: true, type: 'error', title: 'Load Error',
          message: 'Could not load Fee Config. Please refresh the page.' });
      })
      .finally(() => {
        setLoading(false);
        setOptionsLoading(false);
      });
  }, []);

  // ── Reset (local state only — does not clear the DB) ─────────────────────────
  const handleReset = () => setForm(DEFAULT_FORM);

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.post('/api/fee-setup-config', form);
      setAlert({ show: true, type: 'success', title: 'Saved',
        message: 'Fee Configuration has been saved successfully.' });
    } catch (err) {
      console.error('FeeConfigTab save error:', err);
      setAlert({ show: true, type: 'error', title: 'Save Failed',
        message: err.message || 'Could not save Fee Config. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="module-container" style={{ display: 'flex', alignItems: 'center',
        justifyContent: 'center', minHeight: '300px', color: 'var(--text-muted)', fontSize: '14px' }}>
        Loading Fee Configuration…
      </div>
    );
  }

  return (
    <div className="module-container">
      <div
        className="form-section"
        style={{ maxHeight: 'calc(100vh - 170px)', overflowY: 'auto', paddingBottom: '20px' }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>

          {/* ═══════════ LEFT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="Fee Item Tagging">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                {FEE_ITEM_TAGGING_FIELDS.map(f => (
                  <SelectField
                    key={f.key}
                    label={f.label}
                    value={form[f.key]}
                    onChange={v => set(f.key, v)}
                    options={feeItemOptions}
                    loading={optionsLoading}
                  />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Ledger Tagging">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                {LEDGER_TAGGING_FIELDS.map(f => (
                  <SelectField
                    key={f.key}
                    label={f.label}
                    value={form[f.key]}
                    onChange={v => set(f.key, v)}
                    options={ledgerOptions}
                    loading={optionsLoading}
                  />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Voucher Tagging">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                {VOUCHER_TAGGING_FIELDS.map(f => (
                  <SelectField
                    key={f.key}
                    label={f.label}
                    value={form[f.key]}
                    onChange={v => set(f.key, v)}
                    options={voucherOptions}
                    loading={optionsLoading}
                  />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Active Sibling Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {SIBLING_CONFIG_FIELDS.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

          </div>

          {/* ═══════════ RIGHT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="Rename Label">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                {RENAME_LABEL_FIELDS.map(f => (
                  <TextField key={f.key} label={f.label} value={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Fee Receipt Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Numbering Method" value={form.numbering_method}
                  onChange={v => set('numbering_method', v)} options={NUMBERING_METHOD_OPTIONS} />
                <TextField label="Numerical Pad Width" type="number" value={form.numerical_pad_width}
                  onChange={v => set('numerical_pad_width', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 16px', marginBottom: '16px' }}>
                <TextField label="Prefix" value={form.prefix} onChange={v => set('prefix', v)} />
                <TextField label="Suffix" value={form.suffix} onChange={v => set('suffix', v)} />
                <TextField label="Start No." type="number" value={form.start_no} onChange={v => set('start_no', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '16px',
                paddingBottom: '16px', borderBottom: '1px solid var(--gray-border)' }}>
                <SelectField label="Receipt Month As" value={form.receipt_month_as}
                  onChange={v => set('receipt_month_as', v)} options={RECEIPT_MONTH_AS_OPTIONS} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {FEE_RECEIPT_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Notification &amp; Reminders">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <TextField label="Late Fee Grace Period (Days)" type="number"
                  value={form.late_fee_grace_period_days}
                  onChange={v => set('late_fee_grace_period_days', v)} />
                <TextField label="Reminder Days Before Due" type="number"
                  value={form.reminder_days_before_due}
                  onChange={v => set('reminder_days_before_due', v)} />
              </div>
              <div className="form-group">
                <label>SMS Template</label>
                <textarea
                  rows={3}
                  value={form.sms_template}
                  onChange={e => set('sms_template', e.target.value)}
                  placeholder="e.g. Dear {parent_name}, Rs. {amount} is due for {student_name} by {due_date}."
                />
              </div>
            </SectionCard>

            <SectionCard title="General Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Date Style" value={form.date_style}
                  onChange={v => set('date_style', v)} options={DATE_STYLE_OPTIONS} />
                <SelectField label="Date Format" value={form.date_format}
                  onChange={v => set('date_format', v)} options={DATE_FORMAT_OPTIONS} />
                <TextField label="No of Decimals" type="number" value={form.no_of_decimals}
                  onChange={v => set('no_of_decimals', v)} />
                <SelectField label="Fee mapping Applicable" value={form.fee_mapping_applicable}
                  onChange={v => set('fee_mapping_applicable', v)} options={FEE_MAPPING_APPLICABLE_OPTIONS} />
                <SelectField label="Fee Carry Forward Rule" value={form.fee_carry_forward_rule}
                  onChange={v => set('fee_carry_forward_rule', v)} options={CARRY_FORWARD_OPTIONS} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', marginBottom: '14px' }}>
                <Checkbox label="Send Auto SMS In FeeReceipt"
                  checked={form.send_auto_sms_in_fee_receipt}
                  onChange={v => set('send_auto_sms_in_fee_receipt', v)} />
                <Checkbox label="Active fee to Account"
                  checked={form.active_fee_to_account}
                  onChange={v => set('active_fee_to_account', v)} />
              </div>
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
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </div>
  );
};

export default FeeConfigTab;
