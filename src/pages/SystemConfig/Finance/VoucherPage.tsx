import React, { useState, useMemo } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import SearchableSelect from '@/components/SearchableSelect';
import Button from '../../../components/ui/Button';

// ─── Constants ────────────────────────────────────────────────────────────────
const VOUCHER_CATEGORIES = [
  'Sales', 'Purchase', 'Receipt', 'Payment',
  'Journal', 'Contra', 'Credit Note', 'Debit Note', 'Other',
];

const NUMBERING_METHODS  = ['Automatic', 'Manual'];
const RESET_FREQUENCIES  = ['Never', 'Yearly', 'Fiscal Year', 'Monthly'];

// ─── Seed Data (default system voucher types) ─────────────────────────────────
const SEED_VOUCHERS: any[] = [
  { id: 1, name: 'Sales',       code: 'SAL', category: 'Sales',       numbering: 'Automatic', prefix: 'SAL-', start_no: 1, num_length: 5, reset: 'Never',       is_active: true, is_system: true,  allow_debit: true,  allow_credit: true,  allow_billwise: false, allow_cost_centre: false, allow_inventory: true,  allow_narration: true,  require_ref: false, require_approval: false, allow_backdated: true,  description: 'Sales voucher for goods/service sales.' },
  { id: 2, name: 'Receipt',     code: 'REC', category: 'Receipt',     numbering: 'Automatic', prefix: 'REC-', start_no: 1, num_length: 5, reset: 'Fiscal Year', is_active: true, is_system: true,  allow_debit: true,  allow_credit: true,  allow_billwise: true,  allow_cost_centre: false, allow_inventory: false, allow_narration: true,  require_ref: false, require_approval: false, allow_backdated: false, description: 'Cash/Bank receipt from customers.' },
  { id: 3, name: 'Payment',     code: 'PAY', category: 'Payment',     numbering: 'Automatic', prefix: 'PAY-', start_no: 1, num_length: 5, reset: 'Fiscal Year', is_active: true, is_system: true,  allow_debit: true,  allow_credit: true,  allow_billwise: true,  allow_cost_centre: true,  allow_inventory: false, allow_narration: true,  require_ref: true,  require_approval: false, allow_backdated: false, description: 'Cash/Bank payment to suppliers.' },
  { id: 4, name: 'Journal',     code: 'JV',  category: 'Journal',     numbering: 'Automatic', prefix: 'JV-',  start_no: 1, num_length: 5, reset: 'Never',       is_active: true, is_system: true,  allow_debit: true,  allow_credit: true,  allow_billwise: false, allow_cost_centre: true,  allow_inventory: false, allow_narration: true,  require_ref: false, require_approval: true,  allow_backdated: false, description: 'General journal entries.' },
  { id: 5, name: 'Contra',      code: 'CON', category: 'Contra',      numbering: 'Automatic', prefix: 'CON-', start_no: 1, num_length: 5, reset: 'Never',       is_active: true, is_system: true,  allow_debit: true,  allow_credit: true,  allow_billwise: false, allow_cost_centre: false, allow_inventory: false, allow_narration: true,  require_ref: false, require_approval: false, allow_backdated: false, description: 'Contra entries between cash and bank.' },
  { id: 6, name: 'Credit Note', code: 'CN',  category: 'Credit Note', numbering: 'Automatic', prefix: 'CN-',  start_no: 1, num_length: 5, reset: 'Never',       is_active: true, is_system: true,  allow_debit: false, allow_credit: true,  allow_billwise: true,  allow_cost_centre: false, allow_inventory: true,  allow_narration: true,  require_ref: true,  require_approval: false, allow_backdated: false, description: 'Credit adjustments issued to customers.' },
  { id: 7, name: 'Debit Note',  code: 'DN',  category: 'Debit Note',  numbering: 'Automatic', prefix: 'DN-',  start_no: 1, num_length: 5, reset: 'Never',       is_active: true, is_system: true,  allow_debit: true,  allow_credit: false, allow_billwise: true,  allow_cost_centre: false, allow_inventory: true,  allow_narration: true,  require_ref: true,  require_approval: false, allow_backdated: false, description: 'Debit adjustments issued by suppliers.' },
];

const emptyForm: any = {
  // Tab 1 – Basic Info
  name: '', code: '', category: 'Receipt', description: '', is_active: true, is_system: false,
  // Tab 2 – Numbering
  numbering: 'Automatic', prefix: '', start_no: 1, num_length: 5, reset: 'Fiscal Year', branch_series: false,
  // Tab 3 – Behavior
  allow_debit: true, allow_credit: true, allow_billwise: false, allow_cost_centre: false,
  allow_inventory: false, allow_narration: true, require_ref: false, require_approval: false, allow_backdated: false,
  // Tab 4 – Permissions
  user_permission: false, branch_permission: false, notes: '',
};

// ─── Small shared UI helpers ──────────────────────────────────────────────────
function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 5 }}>
      {children}{required && <span style={{ color: '#ef4444', marginLeft: 2 }}>*</span>}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', height: 34, border: '1px solid #d1d5db', borderRadius: 4,
  padding: '0 10px', fontSize: 13, color: '#1e293b', background: '#fff',
  outline: 'none', boxSizing: 'border-box',
};

function FormInput({ value, onChange, placeholder, type = 'text', disabled }: any) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      style={{ ...inputStyle, background: disabled ? '#f8fafc' : '#fff', cursor: disabled ? 'not-allowed' : 'text', color: disabled ? '#94a3b8' : '#1e293b' }}
    />
  );
}

function SideRadioGroup({ label, name, value, onChange }: {
  label: string; name: string; value: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 6 }}>{label}</div>
      <div style={{ display: 'flex', gap: 18 }}>
        {[true, false].map(v => (
          <label key={String(v)} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, color: '#374151' }}>
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)}
              style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }} />
            {v ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    </div>
  );
}

function SideCheckbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: '#374151', userSelect: 'none', marginBottom: 10 }}>
      <input type="checkbox" checked={checked} onChange={onChange}
        style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }} />
      {label}
    </label>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px 0 8px', borderBottom: '2px solid var(--primary)', marginBottom: 14 }}>
      {label}
    </div>
  );
}

// ─── Number preview helper ────────────────────────────────────────────────────
function buildSampleNumber(prefix: string, startNo: number, length: number): string {
  return `${prefix}${String(startNo).padStart(length, '0')}`;
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
const VoucherPage: React.FC = () => {
  const [vouchers, setVouchers] = useState(SEED_VOUCHERS);
  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState<number | null>(null);
  const [form,     setForm]     = useState<any>(emptyForm);
  const [activeTab, setActiveTab] = useState<'basic' | 'numbering' | 'behavior' | 'permissions'>('basic');

  // List filters
  const [search,       setSearch]       = useState('');
  const [filterCat,    setFilterCat]    = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [entries,      setEntries]      = useState(10);
  const [currentPage,  setCurrentPage]  = useState(1);
  const [modal,        setModal]        = useState({ show: false, type: 'danger', title: '', message: '', onConfirm: null as (() => void) | null });

  // ─── Derived ─────────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return vouchers.filter(v =>
      (!q || v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q)) &&
      (!filterCat    || v.category === filterCat) &&
      (!filterStatus || (filterStatus === 'Active' ? v.is_active : !v.is_active))
    );
  }, [vouchers, search, filterCat, filterStatus]);

  const totalPages    = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const catOptions = useMemo(() => VOUCHER_CATEGORIES.map(c => ({ value: c, label: c })), []);

  // ─── Form helper ──────────────────────────────────────────────────────────────
  const sf = (key: string, val: any) => setForm((f: any) => ({ ...f, [key]: val }));

  // ─── Handlers ────────────────────────────────────────────────────────────────
  const handleEdit = (row: any) => {
    setForm({ ...emptyForm, ...row });
    setEditId(row.id);
    setActiveTab('basic');
    setShowForm(true);
  };

  const handleDelete = (row: any) => {
    if (row.is_system) {
      setModal({ show: true, type: 'danger', title: 'System Voucher Protected', message: `"${row.name}" is a System Voucher Type and cannot be deleted. You can deactivate it instead.`, onConfirm: null });
      return;
    }
    setModal({
      show: true, type: 'danger', title: 'Delete Voucher Type',
      message: `Are you sure you want to delete "${row.name}"? This action cannot be undone.`,
      onConfirm: () => { setVouchers(prev => prev.filter(v => v.id !== row.id)); setModal(m => ({ ...m, show: false })); },
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())     { await alertDialog('Voucher Name is required.', { type: 'warning' }); return; }
    if (!form.code.trim())     { await alertDialog('Voucher Code is required.', { type: 'warning' }); return; }
    if (!form.category.trim()) { await alertDialog('Voucher Category is required.', { type: 'warning' }); return; }

    if (editId !== null) {
      setVouchers(prev => prev.map(v => v.id === editId ? { ...v, ...form } : v));
    } else {
      const newId = Math.max(0, ...vouchers.map(v => v.id)) + 1;
      setVouchers(prev => [...prev, { ...form, id: newId }]);
    }
    setShowForm(false); setEditId(null); setForm(emptyForm);
  };

  // ─── Table columns ────────────────────────────────────────────────────────────
  const columns = [
    { key: 'name',      label: 'VOUCHER NAME',  align: 'left' },
    { key: 'code',      label: 'CODE',          align: 'left', width: 90 },
    { key: 'category',  label: 'VOUCHER TYPE',  align: 'left' },
    { key: 'numbering', label: 'NUMBERING',     align: 'center', width: 110 },
    { key: 'prefix',    label: 'PREFIX',        align: 'left', width: 90 },
    { key: 'reset',     label: 'RESET',         align: 'left', width: 110 },
    {
      key: 'is_active', label: 'STATUS', align: 'center', width: 90,
      render: (row: any) => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  // ─── Second filter row ────────────────────────────────────────────────────────
  const filterRow = (
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '10px 16px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Category:</span>
        <div style={{ width: 180 }}>
          <SearchableSelect
            value={filterCat}
            options={[{ value: '', label: 'All Categories' }, ...catOptions]}
            onChange={val => { setFilterCat(val); setCurrentPage(1); }}
            placeholder="All Categories"
            hideSearch
          />
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Status:</span>
        <div style={{ width: 150 }}>
          <SearchableSelect
            value={filterStatus}
            options={[{ value: '', label: 'All Status' }, { value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
            onChange={val => { setFilterStatus(val); setCurrentPage(1); }}
            placeholder="All Status"
            hideSearch
          />
        </div>
      </div>
    </div>
  );

  // ─── FORM VIEW ────────────────────────────────────────────────────────────────
  if (showForm) {
    const sampleNumber = buildSampleNumber(form.prefix || '', form.start_no || 1, form.num_length || 5);

    const TABS = [
      { id: 'basic',       label: 'Basic Info'   },
      { id: 'numbering',   label: 'Numbering'    },
      { id: 'behavior',    label: 'Behavior'     },
      { id: 'permissions', label: 'Permissions'  },
    ];

    return (
      <div className="module-container">
        <form onSubmit={handleSave}>
          {/* ── Two-column layout ── */}
          <div style={{ display: 'flex', gap: 0, minHeight: 500, border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', margin: '16px 20px' }}>

            {/* ── LEFT SIDEBAR ───────────────────────────────────────────── */}
            <div style={{ width: 220, flexShrink: 0, background: '#f8fafc', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
              {/* Tab list */}
              <div style={{ padding: '8px 0' }}>
                {TABS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left',
                      padding: '11px 20px', fontSize: 13.5,
                      fontWeight: activeTab === t.id ? 700 : 500,
                      color: activeTab === t.id ? 'var(--primary)' : '#64748b',
                      background: 'transparent', border: 'none',
                      borderLeft: activeTab === t.id ? '3px solid var(--primary)' : '3px solid transparent',
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div style={{ height: 1, background: '#e2e8f0', margin: '4px 0 12px' }} />

              {/* Shared sidebar controls */}
              <div style={{ padding: '0 16px', flex: 1 }}>
                {/* Status */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Status</div>
                  <div style={{ display: 'flex', gap: 18 }}>
                    {[true, false].map(v => (
                      <label key={String(v)} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, color: '#374151' }}>
                        <input type="radio" name="v_status" checked={form.is_active === v} onChange={() => sf('is_active', v)}
                          style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                        {v ? 'Active' : 'Inactive'}
                      </label>
                    ))}
                  </div>
                </div>

                <SideRadioGroup label="Allow Narration"       name="v_narration"   value={form.allow_narration}    onChange={v => sf('allow_narration', v)} />
                <SideRadioGroup label="Require Approval"      name="v_approval"    value={form.require_approval}   onChange={v => sf('require_approval', v)} />
                <SideRadioGroup label="Allow Backdated Entry" name="v_backdated"   value={form.allow_backdated}    onChange={v => sf('allow_backdated', v)} />
                <SideRadioGroup label="Require Reference No." name="v_refno"       value={form.require_ref}        onChange={v => sf('require_ref', v)} />

                <div style={{ marginTop: 8 }}>
                  <SideCheckbox
                    checked={form.is_system}
                    onChange={() => sf('is_system', !form.is_system)}
                    label="System Voucher"
                  />
                  {form.is_system && (
                    <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginTop: -6, paddingLeft: 23 }}>
                      Cannot be deleted.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* ── RIGHT CONTENT PANEL ────────────────────────────────────── */}
            <div style={{ flex: 1, padding: '20px 24px', overflowY: 'auto' }}>

              {/* ─── TAB 1: BASIC INFO ─────────────────────────────────── */}
              {activeTab === 'basic' && (
                <div>
                  <SectionDivider label="Voucher Identity" />

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 2 }}>
                      <FieldLabel required>Voucher Name</FieldLabel>
                      <FormInput value={form.name} onChange={(e: any) => sf('name', e.target.value)} placeholder="e.g. Fee Receipt" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel required>Voucher Code</FieldLabel>
                      <FormInput
                        value={form.code}
                        onChange={(e: any) => sf('code', e.target.value.toUpperCase())}
                        placeholder="e.g. REC"
                      />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 2 }}>
                      <FieldLabel required>Voucher Category</FieldLabel>
                      <SearchableSelect
                        value={form.category}
                        options={catOptions}
                        placeholder="Select Category"
                        onChange={val => sf('category', val)}
                        hideSearch
                      />
                      <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginTop: 4 }}>
                        The category determines the accounting treatment. e.g. Receipt→Dr Cash, Cr Receivable.
                      </span>
                    </div>
                    <div style={{ flex: 1 }} />
                  </div>

                  <SectionDivider label="Description" />
                  <div>
                    <FieldLabel>Internal Description / Notes</FieldLabel>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={e => sf('description', e.target.value)}
                      placeholder="Describe the purpose of this voucher type..."
                      style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: 4, padding: '8px 10px', fontSize: 13, color: '#1e293b', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }}
                    />
                  </div>
                </div>
              )}

              {/* ─── TAB 2: NUMBERING ──────────────────────────────────── */}
              {activeTab === 'numbering' && (
                <div>
                  <SectionDivider label="Voucher Numbering Method" />

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel>Numbering Method</FieldLabel>
                      <div style={{ display: 'flex', gap: 24, paddingTop: 6 }}>
                        {NUMBERING_METHODS.map(m => (
                          <label key={m} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#1e293b' }}>
                            <input type="radio" name="numbering" value={m} checked={form.numbering === m}
                              onChange={() => sf('numbering', m)}
                              style={{ width: 16, height: 16, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                            {m}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div style={{ flex: 1 }} />
                  </div>

                  {form.numbering === 'Automatic' && (
                    <>
                      <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                        <div style={{ flex: 1 }}>
                          <FieldLabel>Prefix</FieldLabel>
                          <FormInput
                            value={form.prefix}
                            onChange={(e: any) => sf('prefix', e.target.value.toUpperCase())}
                            placeholder="e.g. REC-"
                          />
                        </div>
                        <div style={{ flex: 0.8 }}>
                          <FieldLabel>Starting Number</FieldLabel>
                          <FormInput
                            type="number"
                            value={form.start_no}
                            onChange={(e: any) => sf('start_no', parseInt(e.target.value) || 1)}
                          />
                        </div>
                        <div style={{ flex: 0.8 }}>
                          <FieldLabel>Number Length</FieldLabel>
                          <FormInput
                            type="number"
                            value={form.num_length}
                            onChange={(e: any) => sf('num_length', parseInt(e.target.value) || 5)}
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <FieldLabel>Reset Frequency</FieldLabel>
                          <SearchableSelect
                            value={form.reset}
                            options={RESET_FREQUENCIES.map(r => ({ value: r, label: r }))}
                            placeholder="Select Frequency"
                            onChange={val => sf('reset', val)}
                            hideSearch
                          />
                        </div>
                      </div>

                      {/* Preview */}
                      <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 6, padding: '14px 18px', marginBottom: 18 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                          Voucher Number Preview
                        </div>
                        <div style={{ display: 'flex', gap: 16, fontSize: 13.5, color: '#0c4a6e', fontFamily: 'monospace', fontWeight: 600 }}>
                          <span>{buildSampleNumber(form.prefix || '', form.start_no || 1, form.num_length || 5)}</span>
                          <span style={{ color: '#94a3b8' }}>→</span>
                          <span>{buildSampleNumber(form.prefix || '', (form.start_no || 1) + 1, form.num_length || 5)}</span>
                          <span style={{ color: '#94a3b8' }}>→</span>
                          <span>{buildSampleNumber(form.prefix || '', (form.start_no || 1) + 2, form.num_length || 5)}</span>
                          <span style={{ color: '#94a3b8' }}>→ ...</span>
                        </div>
                      </div>

                      <div>
                        <SideCheckbox
                          checked={form.branch_series}
                          onChange={() => sf('branch_series', !form.branch_series)}
                          label="Enable separate series per branch (Branch-wise Numbering)"
                        />
                        {form.branch_series && (
                          <div style={{ marginLeft: 23, fontSize: 12, color: '#64748b', marginTop: -6, marginBottom: 10 }}>
                            Each branch will maintain its own sequential numbering for this voucher type.
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {form.numbering === 'Manual' && (
                    <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 6, padding: '12px 16px', color: '#92400e', fontSize: 13 }}>
                      ⚠️ Manual numbering: the user must enter a unique voucher number for each transaction.
                    </div>
                  )}
                </div>
              )}

              {/* ─── TAB 3: BEHAVIOR ───────────────────────────────────── */}
              {activeTab === 'behavior' && (
                <div>
                  <SectionDivider label="Accounting Behaviour Controls" />
                  <p style={{ fontSize: 13, color: '#64748b', marginBottom: 18, marginTop: -6 }}>
                    These controls define what accounting operations are permitted when using this voucher type.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px 40px' }}>
                    <SideRadioGroup label="Allow Debit Entry"         name="b_debit"        value={form.allow_debit}        onChange={v => sf('allow_debit', v)} />
                    <SideRadioGroup label="Allow Credit Entry"        name="b_credit"       value={form.allow_credit}       onChange={v => sf('allow_credit', v)} />
                    <SideRadioGroup label="Allow Bill-wise Detail"    name="b_billwise"     value={form.allow_billwise}     onChange={v => sf('allow_billwise', v)} />
                    <SideRadioGroup label="Allow Cost Centre"         name="b_cost"         value={form.allow_cost_centre}  onChange={v => sf('allow_cost_centre', v)} />
                    <SideRadioGroup label="Allow Inventory Entries"   name="b_inventory"    value={form.allow_inventory}    onChange={v => sf('allow_inventory', v)} />
                    <div /> {/* spacer */}
                  </div>

                  <SectionDivider label="Accounting Policy Note" />
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '12px 16px', fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
                    <strong style={{ color: '#1e293b' }}>Receipt Example:</strong><br />
                    Dr &nbsp; Cash / Bank &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 10,000<br />
                    &nbsp;&nbsp; Cr &nbsp; Student Receivable &nbsp; 10,000<br />
                    <br />
                    <strong style={{ color: '#1e293b' }}>Journal Example:</strong><br />
                    Dr &nbsp; Tuition Fee Income &nbsp;&nbsp; 10,000<br />
                    &nbsp;&nbsp; Cr &nbsp; Examination Fee Income 10,000
                  </div>
                </div>
              )}

              {/* ─── TAB 4: PERMISSIONS ────────────────────────────────── */}
              {activeTab === 'permissions' && (
                <div>
                  <SectionDivider label="Access &amp; Permission Controls" />
                  <p style={{ fontSize: 13, color: '#64748b', marginBottom: 18, marginTop: -6 }}>
                    These settings control who can access and use this voucher type in transactions.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
                    <SideCheckbox
                      checked={form.user_permission}
                      onChange={() => sf('user_permission', !form.user_permission)}
                      label="Enable User-wise Permission (restrict access to specific users / roles)"
                    />
                    {form.user_permission && (
                      <div style={{ marginLeft: 23, background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 4, padding: '8px 12px', fontSize: 12.5, color: '#0369a1' }}>
                        User-role mapping will be configurable under Security &amp; Auth settings.
                      </div>
                    )}

                    <SideCheckbox
                      checked={form.branch_permission}
                      onChange={() => sf('branch_permission', !form.branch_permission)}
                      label="Enable Branch-wise Permission (restrict to specific branches)"
                    />
                    {form.branch_permission && (
                      <div style={{ marginLeft: 23, background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 4, padding: '8px 12px', fontSize: 12.5, color: '#0369a1' }}>
                        Branch access will be assignable when branch management is configured.
                      </div>
                    )}
                  </div>

                  <SectionDivider label="Notes" />
                  <FieldLabel>Additional Notes</FieldLabel>
                  <textarea
                    rows={4}
                    value={form.notes}
                    onChange={e => sf('notes', e.target.value)}
                    placeholder="Internal notes about this voucher type..."
                    style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: 4, padding: '8px 10px', fontSize: 13, color: '#1e293b', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }}
                  />

                  {/* System voucher notice */}
                  {form.is_system && (
                    <div style={{ marginTop: 16, padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 4, color: '#1e40af', fontSize: 13, fontWeight: 600 }}>
                      🛡️ This is a System Voucher Type — deletion is protected. You may only deactivate it.
                    </div>
                  )}
                </div>
              )}

            </div>{/* end right panel */}
          </div>{/* end two-col layout */}

          {/* ── FOOTER ACTIONS ─────────────────────────────────────────── */}
          <div className="form-btn-row" style={{ margin: '0 20px 20px' }}>
            <button type="button" className="btn btn-success" onClick={() => { setShowForm(false); setEditId(null); setForm(emptyForm); }}>
              Back To List
            </button>
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>
              Reset
            </Button>
            <Button type="submit" variant="primary">
              {editId !== null ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>

        <ConfirmModal
          isOpen={modal.show}
          onClose={() => setModal(m => ({ ...m, show: false }))}
          onConfirm={modal.onConfirm}
          title={modal.title}
          message={modal.message}
          type={modal.type}
          confirmLabel="Okay"
          cancelLabel={modal.onConfirm ? 'Cancel' : ''}
        />
      </div>
    );
  }

  // ─── LIST VIEW ────────────────────────────────────────────────────────────────
  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px' }}>

        <TableControls
          addButtonLabel="+ Add Voucher Type"
          onAddClick={() => { setForm(emptyForm); setEditId(null); setShowForm(true); }}
          searchValue={search}
          onSearchChange={val => { setSearch(val); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={val => { setEntries(val); setCurrentPage(1); }}
          data={filtered}
          columns={columns}
          title="Voucher_Type_List"
        />

        {filterRow}

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }}
        />
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal(m => ({ ...m, show: false }))}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.onConfirm ? 'Delete Now' : 'Okay'}
        cancelLabel={modal.onConfirm ? 'Cancel' : ''}
      />
    </div>
  );
};

export default VoucherPage;
