import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import AlertModal from '../../../components/AlertModal';
import Button from '../../../components/ui/Button';

// ════════════════════════════════════════════════════════════════════════════════
// DUMMY OPTION LISTS — UI/UX phase only, same convention as Fee Config / Bill Config.
// ════════════════════════════════════════════════════════════════════════════════
const TAX_REGISTRATION_TYPE_OPTIONS = ['VAT Registered', 'Non-VAT Registered', 'PAN Only'];
const TAX_APPLICABILITY_OPTIONS = ['All Fee Items Taxable', 'Only Selected Fee Items', 'No Tax Applied'];
const TAX_CALCULATION_METHOD_OPTIONS = ['Tax Exclusive (added on top)', 'Tax Inclusive (already in fee amount)'];
const NUMBERING_METHOD_OPTIONS = ['Automatic', 'Manual', 'Prefix + Auto Number'];
const TAX_ROUNDING_OPTIONS = ['Nearest Paisa', 'Nearest Rupee', 'No Rounding'];

// ════════════════════════════════════════════════════════════════════════════════
// FIELD DEFINITIONS
// ════════════════════════════════════════════════════════════════════════════════
const TAX_APPLICABILITY_CHECKBOXES = [
  { key: 'tax_on_tuition_fee', label: 'Tax on Tuition Fee' },
  { key: 'tax_on_transport_fee', label: 'Tax on Transport Fee' },
  { key: 'tax_on_hostel_fee', label: 'Tax on Hostel Fee' },
  { key: 'tax_on_canteen_fee', label: 'Tax on Canteen Fee' },
  { key: 'tax_on_library_fee', label: 'Tax on Library Fee' },
  { key: 'tax_on_fine', label: 'Tax on Fine' },
];

const TAX_EXEMPTION_CHECKBOXES = [
  { key: 'exempt_scholarship_students', label: 'Exempt Scholarship Students' },
  { key: 'exempt_staff_children', label: 'Exempt Staff Children' },
  { key: 'exempt_sibling_discount_students', label: 'Exempt Sibling Discount Students' },
  { key: 'exemption_requires_approval', label: 'Exemption Requires Approval' },
];

const DEFAULT_FORM = {
  // School Tax Registration
  pan_number: '', vat_registration_number: '', tax_registration_type: 'VAT Registered',
  show_tax_registration_on_bill_print: true,
  // Tax Applicability Rules
  default_tax_applicability: 'Only Selected Fee Items',
  // Tax Exemption by Student Category
  // (checkboxes only — defaults set below)
  // Tax Rate Configuration
  default_tax_rate: 13, tax_calculation_method: 'Tax Exclusive (added on top)',
  tax_type_label: 'VAT', enable_multiple_tax_slabs: false,
  // Tax Invoice Numbering
  numbering_method: 'Automatic', numerical_pad_width: 0, prefix: '', suffix: '', start_no: 0,
  separate_tax_invoice_from_receipt: false,
  // Rounding & Notes
  tax_rounding_rule: 'Nearest Paisa', notes: '',
};

[...TAX_APPLICABILITY_CHECKBOXES, ...TAX_EXEMPTION_CHECKBOXES].forEach(f => { DEFAULT_FORM[f.key] = false; });
// Educational tuition is typically VAT-exempt in Nepal — off by default, everything
// else defaults on since ancillary services (transport/hostel/canteen) commonly are taxed.
DEFAULT_FORM.tax_on_tuition_fee = false;
DEFAULT_FORM.tax_on_transport_fee = true;
DEFAULT_FORM.tax_on_hostel_fee = true;
DEFAULT_FORM.tax_on_canteen_fee = true;
DEFAULT_FORM.tax_on_library_fee = false;
DEFAULT_FORM.tax_on_fine = false;
DEFAULT_FORM.exempt_scholarship_students = true;

// ════════════════════════════════════════════════════════════════════════════════
// Small reusable pieces — same local pattern as FeeConfigTab.jsx / BillConfigTab.jsx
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
const TaxConfigTab = () => {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [alert, setAlert] = useState({ show: false });

  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const handleReset = () => setForm(DEFAULT_FORM);

  const handleSave = () => {
    // UI/UX phase only — no backend yet.
    setAlert({
      show: true, type: 'info', title: 'UI Preview Only',
      message: "This is the design phase — nothing is saved yet. Backend wiring comes next.",
    });
  };

  return (
    <div className="module-container">
      <div className="form-section" style={{ maxHeight: 'calc(100vh - 170px)', overflowY: 'auto', paddingBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', alignItems: 'start' }}>

          {/* ═══════════ LEFT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="School Tax Registration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <TextField label="PAN Number" value={form.pan_number} onChange={v => set('pan_number', v)} />
                <TextField label="VAT Registration Number" value={form.vat_registration_number} onChange={v => set('vat_registration_number', v)} />
                <SelectField label="Tax Registration Type" value={form.tax_registration_type} onChange={v => set('tax_registration_type', v)} options={TAX_REGISTRATION_TYPE_OPTIONS} />
              </div>
              <Checkbox label="Show Tax Registration No. On Bill Print" checked={form.show_tax_registration_on_bill_print} onChange={v => set('show_tax_registration_on_bill_print', v)} />
            </SectionCard>

            <SectionCard title="Tax Applicability Rules">
              <div style={{ marginBottom: '14px' }}>
                <SelectField label="Default Tax Applicability" value={form.default_tax_applicability} onChange={v => set('default_tax_applicability', v)} options={TAX_APPLICABILITY_OPTIONS} />
              </div>
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: 0, marginBottom: '14px' }}>
                Educational tuition is commonly VAT-exempt in Nepal, while ancillary services often aren't — verify
                against current IRD rules before enabling in production. Toggle per fee item below:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {TAX_APPLICABILITY_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Tax Exemption by Student Category">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                {TAX_EXEMPTION_CHECKBOXES.map(f => (
                  <Checkbox key={f.key} label={f.label} checked={form[f.key]} onChange={v => set(f.key, v)} />
                ))}
              </div>
            </SectionCard>

          </div>

          {/* ═══════════ RIGHT COLUMN ═══════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

            <SectionCard title="Tax Rate Configuration">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <TextField label="Default Tax Rate (%)" type="number" value={form.default_tax_rate} onChange={v => set('default_tax_rate', v)} />
                <TextField label="Tax Type Label" value={form.tax_type_label} onChange={v => set('tax_type_label', v)} />
                <SelectField label="Tax Calculation Method" value={form.tax_calculation_method} onChange={v => set('tax_calculation_method', v)} options={TAX_CALCULATION_METHOD_OPTIONS} />
              </div>
              <Checkbox label="Enable Multiple Tax Slabs (different rates per fee category)" checked={form.enable_multiple_tax_slabs} onChange={v => set('enable_multiple_tax_slabs', v)} />
            </SectionCard>

            <SectionCard title="Tax Invoice Numbering">
              <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: 0, marginBottom: '14px' }}>
                Kept separate from Bill Config's numbering — IRD-compliant tax invoices typically need their own gapless sequence.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Numbering Method" value={form.numbering_method} onChange={v => set('numbering_method', v)} options={NUMBERING_METHOD_OPTIONS} />
                <TextField label="Numerical Pad Width" type="number" value={form.numerical_pad_width} onChange={v => set('numerical_pad_width', v)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <TextField label="Prefix" value={form.prefix} onChange={v => set('prefix', v)} />
                <TextField label="Suffix" value={form.suffix} onChange={v => set('suffix', v)} />
                <TextField label="Start No." type="number" value={form.start_no} onChange={v => set('start_no', v)} />
              </div>
              <Checkbox label="Separate Tax Invoice From Fee Receipt" checked={form.separate_tax_invoice_from_receipt} onChange={v => set('separate_tax_invoice_from_receipt', v)} />
            </SectionCard>

            <SectionCard title="Rounding & Notes">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px', marginBottom: '14px' }}>
                <SelectField label="Tax Rounding Rule" value={form.tax_rounding_rule} onChange={v => set('tax_rounding_rule', v)} options={TAX_ROUNDING_OPTIONS} />
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea rows={3} value={form.notes} onChange={e => set('notes', e.target.value)} />
              </div>
            </SectionCard>

          </div>
        </div>

        <div className="form-btn-row">
          <Button type="button" variant="outline" onClick={handleReset}>
            <RotateCcw size={14} /> Reset
          </Button>
          <Button type="button" variant="primary" onClick={handleSave}>
            Save
          </Button>
        </div>
      </div>

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </div>
  );
};

export default TaxConfigTab;
