import React, { useState, useMemo, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import SearchableSelect from '@/components/SearchableSelect';
import API_URL from '@/config/api';
import { getAuthToken } from '@/utils/authUtils';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';

const SL_TYPES = ['Student', 'Customer', 'Supplier', 'Employee', 'Other'];

const emptyForm: any = {
  name: '', code: '', ledger_id: '', sl_type: 'Student',
  linked_id: '', linked_label: '',
  opening_balance: 0, balance_type: 'Dr', opening_balance_date: '',
  reference: '', description: '', is_active: true,
};

// ─── Tiny helpers ─────────────────────────────────────────────────────────────
function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 5 }}>
      {children}{required && <span style={{ color: '#ef4444', marginLeft: 2 }}>*</span>}
    </div>
  );
}

const inputBase: React.CSSProperties = {
  width: '100%', height: 34, border: '1px solid #d1d5db', borderRadius: 4,
  padding: '0 10px', fontSize: 13, color: '#1e293b', background: '#fff',
  outline: 'none', boxSizing: 'border-box',
};

function SectionDivider({ label }: { label: string }) {
  return (
    <div style={{
      fontSize: 12, fontWeight: 700, color: 'var(--primary)',
      textTransform: 'uppercase', letterSpacing: '0.06em',
      padding: '14px 0 8px', borderBottom: '2px solid var(--primary)', marginBottom: 14,
    }}>
      {label}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
const SubLedgerPage: React.FC = () => {
  // ─── Master data from API ──────────────────────────────────────────────────
  const [parentLedgers, setParentLedgers] = useState<any[]>([]);
  const [students,      setStudents]      = useState<any[]>([]);
  const [suppliers,     setSuppliers]     = useState<any[]>([]);
  const [customers,     setCustomers]     = useState<any[]>([]);
  const [employees,     setEmployees]     = useState<any[]>([]);
  const [subledgers,    setSubledgers]    = useState<any[]>([]);

  useEffect(() => {
    const headers = { Authorization: `Bearer ${getAuthToken()}` };
    const fetchJson = (path: string) => fetch(`${API_URL}${path}`, { headers }).then(res => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      return res.json();
    });

    fetchJson('/api/ledgers')
      .then(data => setParentLedgers(Array.isArray(data) ? data : []))
      .catch(err => console.error('Failed to load ledgers:', err));

    fetchJson('/api/students')
      .then(data => setStudents(Array.isArray(data) ? data : []))
      .catch(err => console.error('Failed to load students:', err));

    fetchJson('/api/teachers')
      .then(data => setEmployees(Array.isArray(data) ? data : []))
      .catch(err => console.error('Failed to load employees:', err));
  }, []);

  // ─── UI state ─────────────────────────────────────────────────────────────
  const [showForm,   setShowForm]   = useState(false);
  const [editId,     setEditId]     = useState<number | null>(null);
  const [form,       setForm]       = useState<any>(emptyForm);

  const [search,       setSearch]       = useState('');
  const [filterLedger, setFilterLedger] = useState('');
  const [filterType,   setFilterType]   = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [entries,      setEntries]      = useState(10);
  const [currentPage,  setCurrentPage]  = useState(1);

  const [modal, setModal] = useState({
    show: false, type: 'danger', title: '', message: '',
    onConfirm: null as (() => void) | null,
  });

  // ─── Derived ──────────────────────────────────────────────────────────────
  const ledgerOptions = useMemo(
    () => parentLedgers.map(l => ({ value: String(l.id), label: `${l.name} (${l.code})` })),
    [parentLedgers]
  );
  const typeOptions = useMemo(() => SL_TYPES.map(t => ({ value: t, label: t })), []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return subledgers.filter(s =>
      (!q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || (s.reference || '').toLowerCase().includes(q)) &&
      (!filterLedger || String(s.ledger_id) === filterLedger) &&
      (!filterType   || s.sl_type === filterType) &&
      (!filterStatus || (filterStatus === 'Active' ? s.is_active : !s.is_active))
    );
  }, [subledgers, search, filterLedger, filterType, filterStatus]);

  const totalPages    = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const selectedLedger = form.ledger_id
    ? parentLedgers.find(l => String(l.id) === form.ledger_id)
    : null;

  const linkedOptions = useMemo(() => {
    switch (form.sl_type) {
      case 'Student':
        return students.map(s => ({ value: String(s.id), label: `${s.name} (${s.code})${s.class ? ' — ' + s.class : ''}` }));
      case 'Supplier':
        return suppliers.map(s => ({ value: String(s.id), label: `${s.name} (${s.code})` }));
      case 'Customer':
        return customers.map(s => ({ value: String(s.id), label: `${s.name} (${s.code})` }));
      case 'Employee':
        return employees.map(e => ({ value: String(e.id), label: `${e.name} (${e.code})${e.designation ? ' — ' + e.designation : ''}` }));
      default:
        return [];
    }
  }, [form.sl_type, students, suppliers, customers, employees]);

  const showLinkedRecord = form.sl_type !== 'Other';

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const sf = (key: string, val: any) => setForm((f: any) => ({ ...f, [key]: val }));

  const handleLedgerChange = (val: string) => {
    const led = parentLedgers.find(l => String(l.id) === val);
    setForm((f: any) => ({
      ...f,
      ledger_id:    val,
      balance_type: led?.normal_balance === 'Credit' ? 'Cr' : 'Dr',
    }));
  };

  const handleTypeChange = (val: string) => {
    setForm((f: any) => ({ ...f, sl_type: val, linked_id: '', linked_label: '', reference: '' }));
  };

  const handleLinkedChange = (val: string) => {
    const opt = linkedOptions.find(o => o.value === val);
    const codeMatch = opt?.label.match(/\(([^)]+)\)/);
    sf('linked_id',    val);
    sf('linked_label', opt?.label || '');
    if (codeMatch) sf('reference', codeMatch[1]);
  };

  const handleAutoCode = () => {
    if (!form.name.trim() || !form.ledger_id) return;
    const led  = parentLedgers.find(l => String(l.id) === form.ledger_id);
    const slug = form.name.trim().split(/\s+/).map((w: string) => w[0]?.toUpperCase() || '').join('').slice(0, 5);
    const type = form.sl_type.slice(0, 3).toUpperCase();
    const base = led ? led.code.replace(/-\d+$/, '') : 'SUB';
    const num  = Math.floor(100 + Math.random() * 900);
    sf('code', `${base}-${type}-${slug}${num}`);
  };

  // ─── CRUD ─────────────────────────────────────────────────────────────────
  const handleEdit = (row: any) => {
    setForm({ ...emptyForm, ...row, ledger_id: String(row.ledger_id) });
    setEditId(row.id);
    setShowForm(true);
  };

  const handleDelete = (row: any) => {
    if ((row.txn_count || 0) > 0) {
      setModal({
        show: true, type: 'danger',
        title: 'Cannot Delete — Transactions Exist',
        message: `"${row.name}" has ${row.txn_count} transaction(s) posted. You cannot delete it. Deactivate it instead.`,
        onConfirm: null,
      });
      return;
    }
    setModal({
      show: true, type: 'danger',
      title: 'Delete Sub-Ledger',
      message: `Are you sure you want to delete "${row.name}"?`,
      onConfirm: () => {
        setSubledgers(prev => prev.filter(s => s.id !== row.id));
        setModal(m => ({ ...m, show: false }));
      },
    });
  };

  const handleDeactivate = (row: any) => {
    setSubledgers(prev => prev.map(s => s.id === row.id ? { ...s, is_active: !s.is_active } : s));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())   { await alertDialog('Sub-Ledger Name is required.', { type: 'warning' }); return; }
    if (!form.code.trim())   { await alertDialog('Sub-Ledger Code is required.', { type: 'warning' }); return; }
    if (!form.ledger_id)     { await alertDialog('Parent Ledger is required.', { type: 'warning' }); return; }
    if (!form.sl_type)       { await alertDialog('Sub-Ledger Type is required.', { type: 'warning' }); return; }

    const led = parentLedgers.find(l => String(l.id) === form.ledger_id);
    const payload = {
      ...form,
      ledger_id:   Number(form.ledger_id),
      ledger_name: led?.name || '',
      txn_count:   editId !== null ? (subledgers.find(s => s.id === editId)?.txn_count || 0) : 0,
      current_balance: editId !== null ? (subledgers.find(s => s.id === editId)?.current_balance || 0) : 0,
      current_balance_type: form.balance_type,
    };

    if (editId !== null) {
      setSubledgers(prev => prev.map(s => s.id === editId ? { ...s, ...payload } : s));
    } else {
      const newId = Math.max(0, ...subledgers.map(s => s.id)) + 1;
      setSubledgers(prev => [...prev, { ...payload, id: newId }]);
    }
    setShowForm(false); setEditId(null); setForm(emptyForm);
  };

  // ─── Table columns ────────────────────────────────────────────────────────
  const columns = [
    { key: 'name',        label: 'SUB-LEDGER NAME', align: 'left' },
    { key: 'code',        label: 'CODE',            align: 'left',  width: 170 },
    { key: 'ledger_name', label: 'PARENT LEDGER',   align: 'left' },
    { key: 'sl_type',     label: 'TYPE',            align: 'left',  width: 110 },
    { key: 'reference',   label: 'REF / EXT. ID',   align: 'left',  width: 120 },
    {
      key: 'current_balance', label: 'BALANCE', align: 'right', width: 130,
      render: (row: any) => (
        <span style={{ fontWeight: 600, color: row.current_balance_type === 'Dr' ? '#0583ad' : '#d97706' }}>
          {Number(row.current_balance || 0).toLocaleString()} {row.current_balance_type}
        </span>
      ),
    },
    {
      key: 'is_active', label: 'STATUS', align: 'center', width: 90,
      render: (row: any) => (
        <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  const renderActions = (row: any) => (
    <div style={{ display: 'flex', gap: 6 }}>
      <Button variant="edit" size="sm" onClick={() => handleEdit(row)} title="Edit">Edit</Button>
      {(row.txn_count || 0) > 0 ? (
        <button
          className="action-btn"
          onClick={() => handleDeactivate(row)}
          title={row.is_active ? 'Deactivate' : 'Activate'}
          style={{ color: row.is_active ? '#d97706' : '#16a34a', border: `1px solid ${row.is_active ? '#fde68a' : '#bbf7d0'}`, background: row.is_active ? '#fffbeb' : '#f0fdf4', borderRadius: 4, padding: '3px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
        >
          {row.is_active ? 'Deactivate' : 'Activate'}
        </button>
      ) : (
        <Button variant="danger" size="sm" onClick={() => handleDelete(row)} title="Delete">Delete</Button>
      )}
    </div>
  );

  // ─── Filter row ───────────────────────────────────────────────────────────
  const filterRow = (
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '10px 16px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Parent Ledger:</span>
        <div style={{ width: 220 }}>
          <SearchableSelect
            value={filterLedger}
            options={[{ value: '', label: 'All Ledgers' }, ...ledgerOptions]}
            onChange={val => { setFilterLedger(val); setCurrentPage(1); }}
            placeholder="All Ledgers"
          />
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Type:</span>
        <div style={{ width: 150 }}>
          <SearchableSelect
            value={filterType}
            options={[{ value: '', label: 'All Types' }, ...typeOptions]}
            onChange={val => { setFilterType(val); setCurrentPage(1); }}
            placeholder="All Types"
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

  // ─── FORM VIEW ────────────────────────────────────────────────────────────
  if (showForm) {
    const editingRow = editId !== null ? subledgers.find(s => s.id === editId) : null;

    return (
      <div className="module-container">
        <form onSubmit={handleSave}>
          <div style={{ display: 'flex', gap: 0, minHeight: 500, border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', margin: '16px 20px' }}>

            {/* ── LEFT SIDEBAR ──────────────────────────────────────────────── */}
            <div style={{ width: 230, flexShrink: 0, background: '#f8fafc', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', padding: '18px 16px' }}>

              {/* Status */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</div>
                {[true, false].map(v => (
                  <label key={String(v)} style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13, color: '#374151', marginBottom: 8 }}>
                    <input type="radio" name="sl_status" checked={form.is_active === v} onChange={() => sf('is_active', v)}
                      style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                    {v ? 'Active' : 'Inactive'}
                  </label>
                ))}
              </div>

              <div style={{ height: 1, background: '#e2e8f0', marginBottom: 14 }} />

              {/* Balance Type */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Balance Type</div>
                {['Dr', 'Cr'].map(v => (
                  <label key={v} style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13, color: '#374151', marginBottom: 8 }}>
                    <input type="radio" name="sl_bal" checked={form.balance_type === v} onChange={() => sf('balance_type', v)}
                      style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                    {v === 'Dr' ? 'Debit (Dr)' : 'Credit (Cr)'}
                  </label>
                ))}
                {selectedLedger && (
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Inherited from parent ledger</div>
                )}
              </div>

              <div style={{ height: 1, background: '#e2e8f0', marginBottom: 14 }} />

              {/* Parent ledger info card */}
              {selectedLedger ? (
                <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 6, padding: '12px 13px' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                    Parent Ledger
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[
                      { label: 'Ledger',        value: selectedLedger.name },
                      { label: 'Group',          value: selectedLedger.group_name || selectedLedger.group || '—' },
                      { label: 'Nature',         value: selectedLedger.nature || '—' },
                      { label: 'Normal Balance', value: selectedLedger.normal_balance || selectedLedger.dr_cr || '—' },
                    ].map(row => (
                      <div key={row.label} style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: 10.5, fontWeight: 600, color: '#3b82f6', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{row.label}</span>
                        <span style={{ fontSize: 12.5, color: '#1e3a5f', fontWeight: 600 }}>{row.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ background: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: 6, padding: '14px 13px', color: '#94a3b8', fontSize: 12.5, textAlign: 'center' }}>
                  Select a Parent Ledger to see details here
                </div>
              )}

              {/* Transaction info for edit mode */}
              {editingRow && (editingRow.txn_count || 0) > 0 && (
                <>
                  <div style={{ height: 1, background: '#e2e8f0', margin: '14px 0' }} />
                  <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 6, padding: '10px 13px' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Account Activity</div>
                    <div style={{ fontSize: 12.5, color: '#1e293b', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>Transactions:</span> {editingRow.txn_count}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#1e293b' }}>
                      <span style={{ fontWeight: 600 }}>Current Balance:</span>{' '}
                      <span style={{ color: editingRow.current_balance_type === 'Dr' ? '#0583ad' : '#d97706', fontWeight: 700 }}>
                        {Number(editingRow.current_balance).toLocaleString()} {editingRow.current_balance_type}
                      </span>
                    </div>
                    <div style={{ marginTop: 8, fontSize: 11.5, color: '#92400e' }}>
                      ⚠ Transactions posted. Deletion is disabled.
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* ── RIGHT CONTENT PANEL ──────────────────────────────────────── */}
            <div style={{ flex: 1, padding: '20px 24px', overflowY: 'auto' }}>

              <SectionDivider label="Basic Information" />

              {/* Row 1: Name | Code */}
              <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                <div style={{ flex: 2 }}>
                  <FieldLabel required>Sub-Ledger Name</FieldLabel>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => sf('name', e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    style={inputBase}
                  />
                </div>
                <div style={{ flex: 1.5 }}>
                  <FieldLabel required>Code</FieldLabel>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      value={form.code}
                      onChange={e => sf('code', e.target.value.toUpperCase())}
                      placeholder="e.g. SUB-AR-STU125"
                      style={{ ...inputBase, flex: 1 }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      style={{ padding: '0 10px', fontSize: 12, whiteSpace: 'nowrap' }}
                      onClick={handleAutoCode}
                      disabled={!form.name.trim() || !form.ledger_id}
                    >
                      Auto
                    </Button>
                  </div>
                </div>
              </div>

              {/* Row 2: Parent Ledger | Sub-Ledger Type */}
              <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                <div style={{ flex: 2 }}>
                  <FieldLabel required>Parent Ledger</FieldLabel>
                  <SearchableSelect
                    value={form.ledger_id}
                    options={ledgerOptions}
                    placeholder="Search & select parent ledger..."
                    onChange={handleLedgerChange}
                  />
                  {!selectedLedger && (
                    <span style={{ fontSize: 11, color: '#ef4444', marginTop: 3, display: 'block' }}>
                      Nature and Normal Balance will be inherited from the selected ledger.
                    </span>
                  )}
                </div>
                <div style={{ flex: 1.5 }}>
                  <FieldLabel required>Sub-Ledger Type</FieldLabel>
                  <SearchableSelect
                    value={form.sl_type}
                    options={typeOptions}
                    placeholder="Select Type"
                    onChange={handleTypeChange}
                    hideSearch
                  />
                </div>
              </div>

              {/* Row 3: Linked Record (conditional by type) */}
              {showLinkedRecord && (
                <div style={{ marginBottom: 14 }}>
                  <FieldLabel>
                    {form.sl_type === 'Student'  ? 'Student'  :
                     form.sl_type === 'Supplier' ? 'Supplier' :
                     form.sl_type === 'Customer' ? 'Customer' :
                     'Employee'} — Linked Record
                  </FieldLabel>
                  <SearchableSelect
                    value={form.linked_id}
                    options={linkedOptions}
                    placeholder={`Search ${form.sl_type}...`}
                    onChange={handleLinkedChange}
                  />
                  {form.linked_id && (
                    <span style={{ fontSize: 11, color: '#16a34a', marginTop: 3, display: 'block' }}>
                      ✓ Linked to {form.sl_type} Master record
                    </span>
                  )}
                </div>
              )}

              <SectionDivider label="Opening Balance" />

              {/* Row 4: Opening Balance | Date | Reference */}
              <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                <div style={{ flex: 1.5 }}>
                  <FieldLabel>Opening Balance</FieldLabel>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="number"
                      step="0.01"
                      value={form.opening_balance}
                      onChange={e => sf('opening_balance', parseFloat(e.target.value) || 0)}
                      style={{ ...inputBase, flex: 1 }}
                    />
                    <select
                      value={form.balance_type}
                      onChange={e => sf('balance_type', e.target.value)}
                      style={{ ...inputBase, width: 62, paddingLeft: 6, paddingRight: 4 }}
                    >
                      <option value="Dr">DR</option>
                      <option value="Cr">CR</option>
                    </select>
                  </div>
                </div>
                <div style={{ flex: 1.5 }}>
                  <FieldLabel>Opening Balance Date</FieldLabel>
                  <input
                    type="date"
                    value={form.opening_balance_date}
                    onChange={e => sf('opening_balance_date', e.target.value)}
                    style={inputBase}
                  />
                </div>
                <div style={{ flex: 1.5 }}>
                  <FieldLabel>Reference / External ID</FieldLabel>
                  <input
                    type="text"
                    value={form.reference}
                    onChange={e => sf('reference', e.target.value)}
                    placeholder={
                      form.sl_type === 'Student'  ? 'STU-000125' :
                      form.sl_type === 'Supplier' ? 'SUP-00045'  :
                      form.sl_type === 'Employee' ? 'EMP-00001'  :
                      'External reference...'
                    }
                    style={inputBase}
                  />
                  <span style={{ fontSize: 11, color: '#94a3b8', marginTop: 3, display: 'block' }}>
                    Auto-filled when a linked record is selected
                  </span>
                </div>
              </div>

              <SectionDivider label="Description" />

              <div>
                <FieldLabel>Description / Purpose</FieldLabel>
                <textarea
                  value={form.description}
                  onChange={e => sf('description', e.target.value)}
                  rows={3}
                  placeholder="Describe the purpose of this sub-ledger..."
                  style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: 4, padding: '8px 10px', fontSize: 13, color: '#1e293b', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }}
                />
              </div>

              {/* Relationship note */}
              <div style={{ marginTop: 16, padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, fontSize: 12.5, color: '#166534', lineHeight: 1.7 }}>
                <strong>📌 Accounting Flow:</strong><br />
                {selectedLedger?.name || 'Parent Ledger'} → <strong>{form.name || 'This Sub-Ledger'}</strong> → Transactions / Vouchers<br />
                <span style={{ color: '#4b7a59', fontSize: 12 }}>
                  Sub-ledger balances roll up into the parent ledger for all reports.
                </span>
              </div>
            </div>

          </div>{/* end two-col */}

          {/* ── FOOTER ───────────────────────────────────────────────────────── */}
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

        <ConfirmModal isOpen={modal.show} onClose={() => setModal(m => ({ ...m, show: false }))} onConfirm={modal.onConfirm} title={modal.title} message={modal.message} type={modal.type} confirmLabel="Okay" cancelLabel={modal.onConfirm ? 'Cancel' : ''} />
      </div>
    );
  }

  // ─── LIST VIEW ────────────────────────────────────────────────────────────
  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px' }}>
        <TableControls
          addButtonLabel="+ Add Sub-Ledger"
          onAddClick={() => { setForm(emptyForm); setEditId(null); setShowForm(true); }}
          searchValue={search}
          onSearchChange={val => { setSearch(val); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={val => { setEntries(val); setCurrentPage(1); }}
          data={filtered}
          columns={columns}
          title="Sub_Ledger_List"
        />

        {filterRow}

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }}
          renderActions={renderActions}
        />
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal(m => ({ ...m, show: false }))} onConfirm={modal.onConfirm} title={modal.title} message={modal.message} type={modal.type} confirmLabel={modal.onConfirm ? 'Delete Now' : 'Okay'} cancelLabel={modal.onConfirm ? 'Cancel' : ''} />
    </div>
  );
};

export default SubLedgerPage;
