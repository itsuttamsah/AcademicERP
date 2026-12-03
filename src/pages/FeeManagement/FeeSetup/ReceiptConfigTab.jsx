import React, { useState, useEffect, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

const RECEIPT_MODE_OPTIONS = [
  { key: 'student', label: 'Receipt Book (Student Account)', help: 'Use individual student account receipts. Siblings are handled separately.' },
  { key: 'family', label: 'Group Receipt Book (Family Account)', help: 'Use family-level receipts for grouped siblings. All members are processed together.' },
];

const NUMBERING_METHOD_OPTIONS = ['Automatic', 'Manual', 'Prefix + Auto Number'];
const RECEIPT_MONTH_AS_OPTIONS = ['PaidUpToMonth', 'ReceiptDateMonth', 'BillingMonth'];
const DATE_STYLE_OPTIONS = ['B.S.', 'A.D.'];
const DATE_FORMAT_OPTIONS = ['YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY'];
const PAYMENT_GATEWAY_OPTIONS = ['eSewa', 'Khalti', 'ConnectIPS', 'Bank Payment Gateway'];
const ALLOCATION_PRIORITY_OPTIONS = ['Oldest Bill First', 'Tuition Fee First', 'Fine First', 'Equal Split Across Dues'];

const RECEIPT_FEATURE_CHECKBOXES = [
  { key: 'show_rate_in_receipt', label: 'Show Rate In Receipt' },
  { key: 'allow_discount', label: 'Allow Discount' },
  { key: 'allow_multiple_payment_mode', label: 'Allow Multiple Payment Mode' },
  { key: 'show_only_generated_bill_in_receipt', label: 'Show Only Generated Bill In Receipt' },
  { key: 'active_month_wise_fee_heading_in_receipt', label: 'Show Month-wise Fee Headings In Receipt' },
  { key: 'show_dues_feeheading_in_fee_receipt', label: 'Show Dues Fee Heading In Receipt' },
  { key: 'validate_total_dues_on_online_payment', label: 'Validate Total Dues on Online Payment' },
];

const SIBLING_CONFIG_FIELDS = [
  { key: 'active_siblings_in_fee_receipt', label: 'Enable Sibling Selection in Fee Receipt' },
  { key: 'active_siblings_summary_in_fee_receipt', label: 'Show Siblings Summary in Receipt Sidebar' },
  { key: 'print_parent_student_bill_only', label: 'Print Parent Student Bill Only (Bill Print)' },
  { key: 'sibling_student_ledger', label: 'Show Sibling Student Ledger' },
  { key: 'sibling_student_voucher', label: 'Show Sibling Student Voucher' },
  { key: 'sibling_fee_reminder', label: 'Enable Sibling Fee Reminder' },
];

const PAYMENT_GATEWAY_CHECKBOXES = [
  { key: 'enable_online_payment', label: 'Enable Online Payment' },
  { key: 'payment_gateway_test_mode', label: 'Enable Test Mode' },
];

const PARTIAL_PAYMENT_CHECKBOXES = [
  { key: 'allow_partial_payment', label: 'Allow Partial Payment' },
];

const DEFAULT_FORM = {
  receipt_mode: 'student',
  numbering_method: 'Automatic',
  numerical_pad_width: 0,
  prefix: '',
  suffix: '',
  start_no: 0,
  receipt_month_as: 'PaidUpToMonth',
  date_style: 'B.S.',
  date_format: 'YYYY-MM-DD',
  no_of_decimals: 0,
  show_rate_in_receipt: false,
  allow_discount: false,
  allow_multiple_payment_mode: false,
  show_only_generated_bill_in_receipt: false,
  active_month_wise_fee_heading_in_receipt: false,
  show_dues_feeheading_in_fee_receipt: false,
  validate_total_dues_on_online_payment: false,
  active_siblings_in_fee_receipt: false,
  active_siblings_summary_in_fee_receipt: false,
  print_parent_student_bill_only: false,
  sibling_student_ledger: false,
  sibling_student_voucher: false,
  sibling_fee_reminder: false,
  enable_online_payment: false,
  payment_gateway_test_mode: false,
  payment_gateway_provider: '',
  merchant_id: '',
  secret_key: '',
  callback_url: '',
  allow_partial_payment: false,
  minimum_partial_payment_amount: 0,
  minimum_partial_payment_percent: 0,
  payment_allocation_priority: 'Oldest Bill First',
  notes: '',
};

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

const Checkbox = ({ label, checked, onChange, disabled }) => (
  <label className="form-check" style={{ marginBottom: '14px', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
    <input type="checkbox" checked={!!checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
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

const TextField = ({ label, value, onChange, type = 'text', disabled }) => (
  <div className="form-group">
    <label>{label}</label>
    <input
      type={type}
      value={value}
      disabled={disabled}
      onChange={e => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
    />
  </div>
);

const ReceiptConfigTab = () => {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false });

  const set = useCallback((key, value) => setForm(prev => ({ ...prev, [key]: value })), []);

  useEffect(() => {
    apiClient.get('/api/fee-setup-config')
      .then(data => {
        if (data && !data.error) setForm(prev => ({ ...prev, ...data }));
      })
      .catch(err => {
        console.error('ReceiptConfigTab load error:', err);
        setAlert({ show: true, type: 'error', title: 'Load Error',
          message: 'Could not load Receipt Config. Please refresh the page.' });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleReset = () => setForm(DEFAULT_FORM);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.post('/api/fee-setup-config', form);

      setAlert({ show: true, type: 'success', title: 'Saved',
        message: 'Receipt Configuration has been saved successfully.' });
    } catch (err) {
      console.error('ReceiptConfigTab save error:', err);
      setAlert({ show: true, type: 'error', title: 'Save Failed',
        message: err.message || 'Could not save Receipt Config. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="module-container" style={{ display: 'flex', alignItems: 'center',
        justifyContent: 'center', minHeight: '300px', color: 'var(--text-muted)', fontSize: '14px' }}>
        Loading Receipt Configuration…
      </div>
    );
  }

  return (
    <div className="module-container">
      <div className="form-section" style={{ maxHeight: 'calc(100vh - 170px)', overflowY: 'auto', paddingBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <SectionCard title="Receipt Mode">
              <div style={{ display: 'grid', gap: '12px' }}>
                {RECEIPT_MODE_OPTIONS.map(option => (
                  <label key={option.key} className="form-check" style={{ display: 'block', padding: '12px 14px', border: '1px solid var(--gray-border)', borderRadius: '8px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="receipt_mode"
                      value={option.key}
                      checked={form.receipt_mode === option.key}
                      onChange={() => set('receipt_mode', option.key)}
                      style={{ marginRight: '10px' }}
                    />
                    <strong>{option.label}</strong>
                    <div style={{ marginTop: '6px', color: '#475569', fontSize: '13px' }}>{option.help}</div>
                  </label>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Receipt Numbering">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Numbering Method" value={form.numbering_method}
                  onChange={v => set('numbering_method', v)} options={NUMBERING_METHOD_OPTIONS} />
                <TextField label="Numerical Pad Width" type="number" value={form.numerical_pad_width}
                  onChange={v => set('numerical_pad_width', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 16px' }}>
                <TextField label="Prefix" value={form.prefix} onChange={v => set('prefix', v)} />
                <TextField label="Suffix" value={form.suffix} onChange={v => set('suffix', v)} />
                <TextField label="Start No." type="number" value={form.start_no} onChange={v => set('start_no', v)} />
              </div>
            </SectionCard>

            <SectionCard title="Receipt Display">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Receipt Month As" value={form.receipt_month_as}
                  onChange={v => set('receipt_month_as', v)} options={RECEIPT_MONTH_AS_OPTIONS} />
                <SelectField label="Date Style" value={form.date_style}
                  onChange={v => set('date_style', v)} options={DATE_STYLE_OPTIONS} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Date Format" value={form.date_format}
                  onChange={v => set('date_format', v)} options={DATE_FORMAT_OPTIONS} />
                <TextField label="Decimals" type="number" value={form.no_of_decimals}
                  onChange={v => set('no_of_decimals', v)} />
              </div>
            </SectionCard>

            <SectionCard title="Group Receipt Features">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {SIBLING_CONFIG_FIELDS.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <SectionCard title="Receipt Behavior">
              <div style={{ display: 'grid', gap: '2px 16px' }}>
                {RECEIPT_FEATURE_CHECKBOXES.map(f => (
                  <Checkbox
                    key={f.key}
                    label={f.label}
                    checked={form[f.key]}
                    onChange={v => set(f.key, v)}
                  />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Payment Gateway Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', marginBottom: '14px' }}>
                {PAYMENT_GATEWAY_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <SelectField label="Gateway Provider" value={form.payment_gateway_provider}
                  onChange={v => set('payment_gateway_provider', v)} options={PAYMENT_GATEWAY_OPTIONS} />
                <TextField label="Merchant / Client ID" value={form.merchant_id} onChange={v => set('merchant_id', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginTop: '14px' }}>
                <TextField label="Secret / API Key" type="password" value={form.secret_key}
                  onChange={v => set('secret_key', v)} />
                <TextField label="Callback URL" value={form.callback_url} onChange={v => set('callback_url', v)} />
              </div>
            </SectionCard>

            <SectionCard title="Partial Payment Rules">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', marginBottom: '14px' }}>
                {PARTIAL_PAYMENT_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                <TextField label="Minimum Partial Amount" type="number"
                  value={form.minimum_partial_payment_amount}
                  onChange={v => set('minimum_partial_payment_amount', v)} />
                <TextField label="Minimum Partial %" type="number"
                  value={form.minimum_partial_payment_percent}
                  onChange={v => set('minimum_partial_payment_percent', v)} />
              </div>
              <div style={{ marginTop: '14px' }}>
                <SelectField label="Allocation Priority" value={form.payment_allocation_priority}
                  onChange={v => set('payment_allocation_priority', v)} options={ALLOCATION_PRIORITY_OPTIONS} />
              </div>
            </SectionCard>

            <SectionCard title="Notes">
              <div className="form-group">
                <label>Configuration Notes</label>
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

export default ReceiptConfigTab;
