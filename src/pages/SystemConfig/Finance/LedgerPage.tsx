import React, { useState, useEffect, useMemo } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import API_URL from '@/config/api';
import { getAuthToken } from '@/utils/authUtils';
import Button from '../../../components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

// ─── Constants ────────────────────────────────────────────────────────────────
const LEDGER_GROUPS = [
  { id: 1,  name: 'Assets',              nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 2,  name: 'Current Assets',      nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 3,  name: 'Cash-in-Hand',        nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 4,  name: 'Bank Accounts',       nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 5,  name: 'Student Receivables', nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 6,  name: 'Other Receivables',   nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 7,  name: 'Fixed Assets',        nature: 'Asset',     normal_balance: 'Debit'  },
  { id: 11, name: 'Liabilities',         nature: 'Liability', normal_balance: 'Credit' },
  { id: 12, name: 'Current Liabilities', nature: 'Liability', normal_balance: 'Credit' },
  { id: 16, name: 'Equity',              nature: 'Equity',    normal_balance: 'Credit' },
  { id: 19, name: 'Income',              nature: 'Income',    normal_balance: 'Credit' },
  { id: 20, name: 'Direct Income',       nature: 'Income',    normal_balance: 'Credit' },
  { id: 21, name: 'Indirect Income',     nature: 'Income',    normal_balance: 'Credit' },
  { id: 22, name: 'Expenses',            nature: 'Expense',   normal_balance: 'Debit'  },
  { id: 23, name: 'Direct Expenses',     nature: 'Expense',   normal_balance: 'Debit'  },
  { id: 24, name: 'Indirect Expenses',   nature: 'Expense',   normal_balance: 'Debit'  },
];

const LEDGER_TYPES = [
  'General', 'Customer / Receivable', 'Supplier / Payable',
  'Cash', 'Bank', 'Income', 'Expense', 'Tax', 'Advance', 'Other',
];

const LEDGER_DETAIL_TYPES = ['GENERAL', 'CASH', 'BANK', 'RECEIVABLE', 'PAYABLE', 'INCOME', 'EXPENSE', 'OTHERS'];

const CURRENCIES = [
  'NPR (Nepalese Rupee)', 'USD (US Dollar)',
  'INR (Indian Rupee)', 'EUR (Euro)', 'GBP (British Pound)',
];

const DOC_TYPES = ['Agreement', 'VAT Document', 'Bank Document', 'License', 'Other'];

const getSuggestedLedgerDetail = (group?: typeof LEDGER_GROUPS[number]) => {
  if (!group) return 'GENERAL';
  const groupName = group.name.toLowerCase();

  if (groupName.includes('bank')) return 'BANK';
  if (groupName.includes('cash')) return 'CASH';
  if (groupName.includes('receivable')) return 'RECEIVABLE';
  if (groupName.includes('creditor') || groupName.includes('payable') || group.nature === 'Liability') return 'PAYABLE';
  if (group.nature === 'Income') return 'INCOME';
  if (group.nature === 'Expense') return 'EXPENSE';
  return 'GENERAL';
};

const SEED_LEDGERS: any[] = [
  { id: 1, name: 'Cash',                  code: 'CASH-001',    group_id: 3,  group_name: 'Cash-in-Hand',       ledger_type: 'Cash',                  opening_balance: 0, balance_type: 'Dr', is_active: true, is_system: true,  billwise: false, reconciliation: true,  currency: 'NPR (Nepalese Rupee)', description: 'System default cash account.' },
  { id: 2, name: 'Bank – Main Account',   code: 'BANK-001',    group_id: 4,  group_name: 'Bank Accounts',      ledger_type: 'Bank',                  opening_balance: 0, balance_type: 'Dr', is_active: true, is_system: true,  billwise: false, reconciliation: true,  currency: 'NPR (Nepalese Rupee)', bank_name: 'Nepal Investment Mega Bank', bank_account_no: '001002003004', cheque_enabled: true },
  { id: 3, name: 'Student Receivables',   code: 'AR-001',      group_id: 5,  group_name: 'Student Receivables',ledger_type: 'Customer / Receivable', opening_balance: 0, balance_type: 'Dr', is_active: true, is_system: true,  billwise: true,  reconciliation: false, currency: 'NPR (Nepalese Rupee)', party_type: 'Student' },
  { id: 4, name: 'Tuition Fee Income',    code: 'INC-TUI-001', group_id: 20, group_name: 'Direct Income',      ledger_type: 'Income',                opening_balance: 0, balance_type: 'Cr', is_active: true, is_system: false, billwise: false, reconciliation: false, currency: 'NPR (Nepalese Rupee)', fee_usages: ['Fee Income'] },
  { id: 5, name: 'Transport Fee Income',  code: 'INC-TRN-001', group_id: 20, group_name: 'Direct Income',      ledger_type: 'Income',                opening_balance: 0, balance_type: 'Cr', is_active: true, is_system: false, billwise: false, reconciliation: false, currency: 'NPR (Nepalese Rupee)', fee_usages: ['Fee Income', 'Other Charges'] },
  { id: 6, name: 'Fine Income',           code: 'INC-FIN-001', group_id: 21, group_name: 'Indirect Income',    ledger_type: 'Income',                opening_balance: 0, balance_type: 'Cr', is_active: true, is_system: false, billwise: false, reconciliation: false, currency: 'NPR (Nepalese Rupee)', fee_usages: ['Fine Income'] },
  { id: 7, name: 'Student Fee Advance',   code: 'ADV-001',     group_id: 12, group_name: 'Current Liabilities',ledger_type: 'Advance',               opening_balance: 0, balance_type: 'Cr', is_active: true, is_system: true,  billwise: true,  reconciliation: false, currency: 'NPR (Nepalese Rupee)' },
];

const authHeaders = () => {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const emptyForm: any = {
  name: '', alias: '', code: '', group_id: '', ledger_type: 'General', is_active: true,
  opening_balance: 0, balance_type: 'Dr', opening_balance_date: '', currency: 'NPR (Nepalese Rupee)',
  billwise: false, cost_centre: false, tax_applicable: false, reconciliation: false, inventory_affects: false,
  cheque_details: false, is_import_export: false,
  // Contact / Party
  party_type: 'Student', pan_vat: '', address: '', mobile: '', telephone: '', email: '', credit_limit: 0, credit_days: 0, contact_person: '', designation: '', citizenship_no: '', mobile2: '', tel2: '', website: '',
  contact_members: [] as any[],
  // Other Details / Bank
  bank_name: '', bank_account_no: '', bank_branch: '', bank_account_name: '', swift_code: '',
  ledger_type_detail: 'OTHERS', rate: 0, additional_cost_basis: 'Amount', for_branch: '',
  appropriate_to: 'Both', ledger_wise_cost_centre: false, is_lc: false, general_ledger: '',
  block_txn_debit: false, block_txn_credit: false, not_visible: false,
  province: '', district: '', palika: '', tole: '', ward_no: '',
  salesman: '', area: '', debtor_creditor_type: '', debtor_creditor_route: '', notes: '',
  // Doc Attach
  doc_type: '', doc_attachments: [] as any[],
  // fee mapping
  fee_usages: [] as string[],
  is_system: false,
};

// ─── Shared small components ──────────────────────────────────────────────────
function SideCheckbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: '#374151', userSelect: 'none' }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }}
      />
      {label}
    </label>
  );
}

function SideRadioGroup({ label, name, value, onChange }: { label: string; name: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 6 }}>{label}</div>
      <div style={{ display: 'flex', gap: 18 }}>
        {[true, false].map(v => (
          <label key={String(v)} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, color: '#374151' }}>
            <input
              type="radio"
              name={name}
              checked={value === v}
              onChange={() => onChange(v)}
              style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: 'pointer' }}
            />
            {v ? 'Active' : 'De-Active'}
          </label>
        ))}
      </div>
    </div>
  );
}

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#374151', marginBottom: 5 }}>
      {children}{required && <span style={{ color: '#ef4444', marginLeft: 2 }}>*</span>}
    </div>
  );
}

function FormInput({ value, onChange, placeholder, type = 'text', style: extStyle }: any) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      style={{
        width: '100%',
        height: 34,
        border: '1px solid #d1d5db',
        borderRadius: 4,
        padding: '0 10px',
        fontSize: 13,
        color: '#1e293b',
        background: '#fff',
        outline: 'none',
        boxSizing: 'border-box',
        ...extStyle,
      }}
    />
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px 0 8px', borderBottom: '2px solid var(--primary)', marginBottom: 14 }}>
      {label}
    </div>
  );
}

function normalizeLedger(row: any) {
  const group = LEDGER_GROUPS.find(g => g.id === Number(row.group_id));
  return {
    ...emptyForm,
    ...row,
    id: row.id,
    name: row.name || '',
    code: row.code || '',
    alias: row.alias || '',
    group_id: row.group_id ? String(row.group_id) : '',
    group_name: row.group_name || group?.name || 'General',
    ledger_type: row.ledger_type || row.type || 'General',
    opening_balance: Number(row.opening_balance || 0),
    balance_type: row.dr_cr || row.balance_type || 'Dr',
    current_balance: row.current_balance !== undefined ? Number(row.current_balance) : Number(row.opening_balance || 0),
    current_balance_type: row.current_balance_type || row.dr_cr || 'Dr',
    total_debit: Number(row.total_debit || 0),
    total_credit: Number(row.total_credit || 0),
    is_active: row.status ? row.status === 'Active' : (row.is_active !== undefined ? Boolean(row.is_active) : true),
    is_system: Boolean(row.is_system || row.id <= 7),
  };
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
const LedgerPage: React.FC = () => {
  const [ledgers, setLedgers]       = useState<any[]>([]);
  const [loading, setLoading]       = useState(true);
  const [showForm, setShowForm]     = useState(false);
  const [editId, setEditId]         = useState<number | null>(null);
  const [form, setForm]             = useState<any>(emptyForm);
  const [activeTab, setActiveTab]   = useState<'basic' | 'contact' | 'other' | 'docs'>('basic');

  // Statement modal state
  const [statementModal, setStatementModal] = useState<{
    show: boolean;
    ledger: any | null;
    loading: boolean;
    data: any | null;
  }>({ show: false, ledger: null, loading: false, data: null });

  // List filters
  const [search, setSearch]         = useState('');
  const [filterGroup, setFilterGroup] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [entries, setEntries]       = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal]           = useState({ show: false, type: 'danger', title: '', message: '', onConfirm: null as (() => void) | null });

  // Contact members state
  const [newMember, setNewMember] = useState({ name: '', designation: '', address: '', citizenship_no: '', mobile: '', tel: '' });

  const loadLedgerList = () => {
    setLoading(true);
    fetch(`${API_URL}/api/ledgers`, { headers: authHeaders() })
      .then(async (response) => {
        if (!response.ok) throw new Error('Failed to load ledgers');
        const data = await response.json();
        setLedgers(Array.isArray(data) ? data.map(normalizeLedger) : []);
      })
      .catch((error) => {
        console.error('Ledger list load error:', error);
        setLedgers(SEED_LEDGERS.map(normalizeLedger));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLedgerList();
  }, []);

  // ─── Derived ─────────────────────────────────────────────────────────────────
  const groupOptions = useMemo(() => LEDGER_GROUPS.map(g => ({ value: String(g.id), label: g.name })), []);
  const typeOptions  = useMemo(() => LEDGER_TYPES.map(t => ({ value: t, label: t })), []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return ledgers.filter(l =>
      (!q || l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q)) &&
      (!filterGroup || String(l.group_id) === filterGroup) &&
      (!filterType  || l.ledger_type === filterType) &&
      (!filterStatus || (filterStatus === 'Active' ? l.is_active : !l.is_active))
    );
  }, [ledgers, search, filterGroup, filterType, filterStatus]);

  const totalPages    = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const selectedGroup = form.group_id ? LEDGER_GROUPS.find(g => String(g.id) === form.group_id) : null;

  // ─── Handlers ────────────────────────────────────────────────────────────────
  const sf = (key: string, val: any) => setForm((f: any) => ({ ...f, [key]: val }));

  const handleGroupChange = (val: string) => {
    const parent = LEDGER_GROUPS.find(g => String(g.id) === val);
    const balType = parent?.normal_balance === 'Credit' ? 'Cr' : 'Dr';
    let defType = 'General';
    if (parent?.nature === 'Income') defType = 'Income';
    else if (parent?.nature === 'Expense') defType = 'Expense';
    else if (parent?.name.toLowerCase().includes('bank')) defType = 'Bank';
    else if (parent?.name.toLowerCase().includes('cash')) defType = 'Cash';
    else if (parent?.name.toLowerCase().includes('receivable')) defType = 'Customer / Receivable';
    setForm((f: any) => ({
      ...f,
      group_id: val,
      balance_type: balType,
      ledger_type: defType,
      ledger_type_detail: getSuggestedLedgerDetail(parent),
      billwise: defType === 'Customer / Receivable' || defType === 'Supplier / Payable',
      reconciliation: defType === 'Bank' || defType === 'Cash',
    }));
  };

  const handleAutoCode = () => {
    if (!form.name.trim()) return;
    const group = LEDGER_GROUPS.find(g => String(g.id) === form.group_id);
    const initials = form.name.trim().split(/\s+/).map((w: string) => w[0]?.toUpperCase() || '').join('').slice(0, 4);
    const num = Math.floor(100 + Math.random() * 900);
    sf('code', `${group ? group.name.substring(0, 3).toUpperCase() : 'LDG'}-${initials}-${num}`);
  };

  const handleEdit = (row: any) => {
    setForm({ ...emptyForm, ...row, group_id: String(row.group_id), contact_members: row.contact_members || [], doc_attachments: row.doc_attachments || [], fee_usages: row.fee_usages || [] });
    setEditId(row.id);
    setActiveTab('basic');
    setShowForm(true);
  };

  const handleDelete = (row: any) => {
    if (row.is_system) {
      setModal({ show: true, type: 'danger', title: 'System Ledger Protected', message: `"${row.name}" is a System Ledger and cannot be deleted. Deactivate it instead.`, onConfirm: null });
      return;
    }
    setModal({
      show: true, type: 'danger', title: 'Delete Ledger',
      message: `Are you sure you want to delete "${row.name}"?`,
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_URL}/api/ledgers/${row.id}`, {
            method: 'DELETE',
            headers: authHeaders(),
          });
          if (!response.ok) throw new Error('Failed to delete ledger');
          setLedgers(prev => prev.filter(l => l.id !== row.id));
          setModal(m => ({ ...m, show: false }));
        } catch (error: any) {
          setModal({ show: true, type: 'danger', title: 'Delete Failed', message: error.message || 'Failed to delete ledger.', onConfirm: null });
        }
      },
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { await alertDialog('Ledger Name is required.', { type: 'warning' }); return; }
    if (!form.code.trim()) { await alertDialog('Ledger Code is required.', { type: 'warning' }); return; }
    if (!form.group_id)    { await alertDialog('Ledger Group is required.', { type: 'warning' }); return; }
    const grp = LEDGER_GROUPS.find(g => String(g.id) === form.group_id);
    const payload = {
      name: form.name.trim(),
      alias: form.alias || null,
      code: form.code.trim(),
      group_id: Number(form.group_id),
      opening_balance: Number(form.opening_balance) || 0,
      dr_cr: form.balance_type,
      status: form.is_active ? 'Active' : 'Inactive',
    };

    try {
      const response = await fetch(
        editId !== null ? `${API_URL}/api/ledgers/${editId}` : `${API_URL}/api/ledgers`,
        {
          method: editId !== null ? 'PUT' : 'POST',
          headers: authHeaders(),
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save ledger');

      const savedLedger = normalizeLedger({ ...data, group_name: data.group_name || grp?.name || '' });
      if (editId !== null) {
        setLedgers(prev => prev.map(l => l.id === editId ? { ...l, ...form, ...savedLedger } : l));
      } else {
        setLedgers(prev => [...prev, { ...form, ...savedLedger }]);
      }
      setShowForm(false); setEditId(null); setForm(emptyForm);
    } catch (error: any) {
      setModal({ show: true, type: 'danger', title: 'Save Failed', message: error.message || 'Failed to save ledger.', onConfirm: null });
    }
  };

  const addMember = () => {
    if (!newMember.name.trim()) return;
    sf('contact_members', [...form.contact_members, { ...newMember, id: Date.now() }]);
    setNewMember({ name: '', designation: '', address: '', citizenship_no: '', mobile: '', tel: '' });
  };

  const viewStatement = async (row: any) => {
    setStatementModal({ show: true, ledger: row, loading: true, data: null });
    try {
      const res = await fetch(`${API_URL}/api/ledgers/${row.id}/transactions`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setStatementModal({ show: true, ledger: row, loading: false, data });
      } else {
        setStatementModal({ show: true, ledger: row, loading: false, data: { transactions: [], opening_balance: row.opening_balance, closing_balance: row.opening_balance } });
      }
    } catch {
      setStatementModal({ show: true, ledger: row, loading: false, data: { transactions: [], opening_balance: row.opening_balance, closing_balance: row.opening_balance } });
    }
  };

  // ─── Table columns ────────────────────────────────────────────────────────────
  const columns = [
    {
      key: 'name', label: 'LEDGER NAME', align: 'left',
      render: (row: any) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{row.name}</span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); viewStatement(row); }}
            style={{
              padding: '2px 8px', fontSize: 11, fontWeight: 600, color: 'var(--primary)',
              background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 4, cursor: 'pointer'
            }}
            title="View live transactions & statement"
          >
            Statement
          </button>
        </div>
      )
    },
    { key: 'code',          label: 'CODE',           align: 'left', width: 120 },
    { key: 'group_name',    label: 'LEDGER GROUP',   align: 'left' },
    { key: 'ledger_type',   label: 'TYPE',           align: 'left', width: 130 },
    {
      key: 'opening_balance', label: 'OPENING BAL', align: 'right', width: 110,
      render: (row: any) => `${Number(row.opening_balance || 0).toFixed(2)} ${row.balance_type}`,
    },
    {
      key: 'current_balance', label: 'CURRENT BAL', align: 'right', width: 120,
      render: (row: any) => {
        const bal = row.current_balance !== undefined ? Number(row.current_balance) : Number(row.opening_balance || 0);
        const type = row.current_balance_type || row.balance_type || 'Dr';
        return <span style={{ fontWeight: 700, color: bal > 0 ? (type === 'Dr' ? '#0284c7' : '#16a34a') : '#64748b' }}>{bal.toFixed(2)} {type}</span>;
      },
    },
    {
      key: 'is_active', label: 'STATUS', align: 'center', width: 85,
      render: (row: any) => <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>{row.is_active ? 'Active' : 'Inactive'}</span>,
    },
  ];

  const secondRow = (
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '10px 16px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Ledger Group:</span>
        <div style={{ width: 180 }}>
          <SearchableSelect value={filterGroup} options={[{ value: '', label: 'All Groups' }, ...groupOptions]} onChange={val => { setFilterGroup(val); setCurrentPage(1); }} placeholder="All Groups" />
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Ledger Type:</span>
        <div style={{ width: 180 }}>
          <SearchableSelect value={filterType} options={[{ value: '', label: 'All Types' }, ...typeOptions]} onChange={val => { setFilterType(val); setCurrentPage(1); }} placeholder="All Types" hideSearch />
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Status:</span>
        <div style={{ width: 140 }}>
          <SearchableSelect value={filterStatus} options={[{ value: '', label: 'All Status' }, { value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]} onChange={val => { setFilterStatus(val); setCurrentPage(1); }} placeholder="All Status" hideSearch />
        </div>
      </div>
    </div>
  );

  // ─── FORM VIEW ────────────────────────────────────────────────────────────────
  if (showForm) {
    const isParty  = form.ledger_type === 'Customer / Receivable' || form.ledger_type === 'Supplier / Payable';
    const isBank   = form.ledger_type === 'Bank';

    const TABS = [
      { id: 'basic',   label: 'Basic Info' },
      { id: 'contact', label: 'Contact Details' },
      { id: 'other',   label: 'Other Details' },
      { id: 'docs',    label: 'Doc. Attach' },
    ];

    // Shared left-panel inline radio style
    const inputStyle: React.CSSProperties = {
      width: '100%', height: 34, border: '1px solid #d1d5db', borderRadius: 4,
      padding: '0 10px', fontSize: 13, color: '#1e293b', background: '#fff',
      outline: 'none', boxSizing: 'border-box',
    };

    return (
      <div className="module-container">
        <form onSubmit={handleSave}>
          {/* ── Two-column layout ── */}
          <div style={{ display: 'flex', gap: 0, minHeight: 520, border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', margin: '16px 20px' }}>

            {/* ── LEFT SIDEBAR ─────────────────────────────────────── */}
            <div style={{ width: 220, flexShrink: 0, background: '#f8fafc', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
              {/* Tab navigation */}
              <div style={{ padding: '8px 0' }}>
                {TABS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '11px 20px',
                      fontSize: 13.5,
                      fontWeight: activeTab === t.id ? 700 : 500,
                      color: activeTab === t.id ? 'var(--primary)' : '#64748b',
                      background: 'transparent',
                      border: 'none',
                      borderLeft: activeTab === t.id ? '3px solid var(--primary)' : '3px solid transparent',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: '#e2e8f0', margin: '4px 0 12px' }} />

              {/* Shared controls */}
              <div style={{ padding: '0 16px', flex: 1 }}>
                {/* Status */}
                <SideRadioGroup label="Status" name="side_status" value={form.is_active} onChange={v => sf('is_active', v)} />
                {/* Bill-wise */}
                <SideRadioGroup label="Bill wise adjustments" name="side_billwise" value={form.billwise} onChange={v => sf('billwise', v)} />
                {/* Inventory */}
                <SideRadioGroup label="Inventory Values are affected" name="side_inventory" value={form.inventory_affects} onChange={v => sf('inventory_affects', v)} />
                {/* Cost content */}
                <SideRadioGroup label="Cost content are applied" name="side_cost" value={form.cost_centre} onChange={v => sf('cost_centre', v)} />

                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <SideCheckbox checked={form.cheque_details}   onChange={() => sf('cheque_details', !form.cheque_details)}    label="Active Cheque Details" />
                  <SideCheckbox checked={form.is_import_export} onChange={() => sf('is_import_export', !form.is_import_export)} label="Is Import or Export Ledger" />
                </div>
              </div>
            </div>

            {/* ── RIGHT CONTENT PANEL ──────────────────────────────── */}
            <div style={{ flex: 1, padding: '20px 24px', overflowY: 'auto' }}>

              {/* ── TAB: BASIC INFO ────────────────────────────────── */}
              {activeTab === 'basic' && (
                <div>
                  {/* Row 1: Name | Alias | Code */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 2 }}>
                      <FieldLabel required>Name</FieldLabel>
                      <FormInput value={form.name} onChange={(e: any) => sf('name', e.target.value)} placeholder="e.g. Tuition Fee Income" />
                    </div>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel>Alias</FieldLabel>
                      <FormInput value={form.alias} onChange={(e: any) => sf('alias', e.target.value)} placeholder="Alias / Short Name" />
                    </div>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel required>Code</FieldLabel>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="text" value={form.code} onChange={(e: any) => sf('code', e.target.value.toUpperCase())} placeholder="e.g. INC-TUI-001" style={{ ...inputStyle, flex: 1 }} />
                        <Button type="button" variant="outline" style={{ whiteSpace: 'nowrap', padding: '0 10px', fontSize: 12 }} onClick={handleAutoCode} disabled={!form.name.trim()}>Auto</Button>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Group | PAN/VAT No */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 2 }}>
                      <FieldLabel required>Group</FieldLabel>
                      <SearchableSelect
                        value={form.group_id}
                        options={groupOptions}
                        placeholder="Select Ledger Group"
                        onChange={handleGroupChange}
                      />
                      {selectedGroup && (
                        <span style={{ fontSize: 11, color: '#64748b', marginTop: 3, display: 'block' }}>
                          Nature: <strong>{selectedGroup.nature}</strong> — Normal Balance: <strong>{selectedGroup.normal_balance}</strong>
                        </span>
                      )}
                    </div>
                    <div style={{ flex: 2 }}>
                      <FieldLabel>Pan/Vat No.</FieldLabel>
                      <FormInput value={form.pan_vat} onChange={(e: any) => sf('pan_vat', e.target.value)} placeholder="0" />
                    </div>
                  </div>

                  {/* Row 3: Address */}
                  <div style={{ marginBottom: 14 }}>
                    <FieldLabel>Address</FieldLabel>
                    <FormInput value={form.address} onChange={(e: any) => sf('address', e.target.value)} placeholder="Address" />
                  </div>

                  {/* Row 4: Credit Limit | Credit Days | Credit (type) */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 2 }}>
                      <FieldLabel>Credit Limit</FieldLabel>
                      <FormInput type="number" value={form.credit_limit} onChange={(e: any) => sf('credit_limit', parseFloat(e.target.value) || 0)} placeholder="0" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Credit Days</FieldLabel>
                      <FormInput type="number" value={form.credit_days} onChange={(e: any) => sf('credit_days', parseInt(e.target.value) || 0)} placeholder="0" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Credit Policy</FieldLabel>
                      <SearchableSelect
                        value={form.credit_policy || 'ALLOW'}
                        options={['ALLOW', 'WARN', 'BLOCK'].map(x => ({ value: x, label: x }))}
                        onChange={val => sf('credit_policy', val)}
                        placeholder="Select Credit Policy"
                        hideSearch
                      />
                    </div>
                  </div>

                  {/* Row 5: Opening Balance | Date From | Currency */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel>Opening Balance</FieldLabel>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="number" step="0.01" value={form.opening_balance} onChange={(e: any) => sf('opening_balance', parseFloat(e.target.value) || 0)} style={{ ...inputStyle, flex: 1 }} />
                        <div style={{ width: 84 }}>
                          <SearchableSelect
                            value={form.balance_type}
                            options={[{ value: 'Dr', label: 'DR' }, { value: 'Cr', label: 'CR' }]}
                            onChange={val => sf('balance_type', val)}
                            placeholder="DR"
                            hideSearch
                          />
                        </div>
                      </div>
                    </div>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel>Date From</FieldLabel>
                      <NepaliDatePicker
                        value={form.opening_balance_date}
                        onChange={value => sf('opening_balance_date', value)}
                        placeholder="Select Date"
                        mode="bs"
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div style={{ flex: 2 }}>
                      <FieldLabel>Currency</FieldLabel>
                      <SearchableSelect
                        value={form.currency}
                        options={CURRENCIES.map(c => ({ value: c, label: c }))}
                        placeholder="Select Currency"
                        onChange={val => sf('currency', val)}
                        hideSearch
                      />
                    </div>
                  </div>

                  {/* Row 6: SalesMan | Area */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>SalesMan</FieldLabel>
                      <FormInput value={form.salesman} onChange={(e: any) => sf('salesman', e.target.value)} placeholder="Sales person" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Area</FieldLabel>
                      <FormInput value={form.area} onChange={(e: any) => sf('area', e.target.value)} placeholder="Area" />
                    </div>
                  </div>

                  {/* Row 7: Debtor/Creditor Type | Route */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Debtor/Creditor Type</FieldLabel>
                      <SearchableSelect value={form.debtor_creditor_type} options={[{ value: '', label: 'None' }, 'Student', 'Parent', 'Supplier', 'Employee', 'Other'].map(x => typeof x === 'string' ? { value: x, label: x } : x)} onChange={val => sf('debtor_creditor_type', val)} placeholder="Select Type" hideSearch />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Debtor/Creditor Route</FieldLabel>
                      <SearchableSelect value={form.debtor_creditor_route} options={[{ value: '', label: 'None' }, 'Standard', 'Export', 'Import'].map(x => typeof x === 'string' ? { value: x, label: x } : x)} onChange={val => sf('debtor_creditor_route', val)} placeholder="Select Route" hideSearch />
                    </div>
                  </div>

                  {/* Row 8: Notes */}
                  <div style={{ marginBottom: 8 }}>
                    <FieldLabel>Notes</FieldLabel>
                    <textarea
                      value={form.notes}
                      onChange={e => sf('notes', e.target.value)}
                      rows={2}
                      placeholder="Internal notes..."
                      style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: 4, padding: '8px 10px', fontSize: 13, color: '#1e293b', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }}
                    />
                  </div>
                </div>
              )}

              {/* ── TAB: CONTACT DETAILS ──────────────────────────── */}
              {activeTab === 'contact' && (
                <div>
                  <SectionDivider label="Contact Person Details" />

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Name</FieldLabel>
                      <FormInput value={newMember.name} onChange={(e: any) => setNewMember(m => ({ ...m, name: e.target.value }))} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Designation</FieldLabel>
                      <FormInput value={newMember.designation} onChange={(e: any) => setNewMember(m => ({ ...m, designation: e.target.value }))} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Address</FieldLabel>
                      <FormInput value={newMember.address} onChange={(e: any) => setNewMember(m => ({ ...m, address: e.target.value }))} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Email Id</FieldLabel>
                      <FormInput value={form.email} onChange={(e: any) => sf('email', e.target.value)} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Citizenship No.</FieldLabel>
                      <FormInput value={newMember.citizenship_no} onChange={(e: any) => setNewMember(m => ({ ...m, citizenship_no: e.target.value }))} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Mobile No.1</FieldLabel>
                      <FormInput value={newMember.mobile} onChange={(e: any) => setNewMember(m => ({ ...m, mobile: e.target.value }))} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Mobile No.2</FieldLabel>
                      <FormInput value={form.mobile2} onChange={(e: any) => sf('mobile2', e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Tel. No.1</FieldLabel>
                      <FormInput value={newMember.tel} onChange={(e: any) => setNewMember(m => ({ ...m, tel: e.target.value }))} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Tel. No.2</FieldLabel>
                      <FormInput value={form.tel2} onChange={(e: any) => sf('tel2', e.target.value)} />
                    </div>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end' }}>
                      <Button type="button" variant="primary" style={{ height: 34, fontSize: 13, padding: '0 16px' }} onClick={addMember}>
                        + Add New Member
                      </Button>
                    </div>
                  </div>

                  {/* Members table */}
                  {form.contact_members.length > 0 && (
                    <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', marginTop: 8 }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                            {['S.N.', 'Name', 'Designation', 'Address', 'Citizenship No.', 'Contact No.', 'Action'].map(h => (
                              <th key={h} style={{ padding: '8px 12px', fontWeight: 700, color: '#475569', textAlign: 'left', textTransform: 'uppercase', fontSize: 11 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {form.contact_members.map((m: any, i: number) => (
                            <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '7px 12px' }}>{i + 1}</td>
                              <td style={{ padding: '7px 12px' }}>{m.name}</td>
                              <td style={{ padding: '7px 12px' }}>{m.designation}</td>
                              <td style={{ padding: '7px 12px' }}>{m.address}</td>
                              <td style={{ padding: '7px 12px' }}>{m.citizenship_no}</td>
                              <td style={{ padding: '7px 12px' }}>{m.mobile}</td>
                              <td style={{ padding: '7px 12px' }}>
                                <button type="button" className="action-btn delete" onClick={() => sf('contact_members', form.contact_members.filter((_: any, idx: number) => idx !== i))}>Remove</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ── TAB: OTHER DETAILS ────────────────────────────── */}
              {activeTab === 'other' && (
                <div>
                  {/* Bank + Ledger info */}
                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Bank Name</FieldLabel>
                      <FormInput value={form.bank_name} onChange={(e: any) => sf('bank_name', e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Bank Account No.</FieldLabel>
                      <FormInput value={form.bank_account_no} onChange={(e: any) => sf('bank_account_no', e.target.value)} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Types of ledger</FieldLabel>
                      <SearchableSelect
                        value={form.ledger_type_detail}
                        options={LEDGER_DETAIL_TYPES.map(x => ({ value: x, label: x }))}
                        onChange={val => sf('ledger_type_detail', val)}
                        placeholder="Select Ledger Type"
                        hideSearch
                      />
                    </div>
                    <div style={{ flex: 0.7 }}>
                      <FieldLabel>Rate</FieldLabel>
                      <FormInput type="number" value={form.rate} onChange={(e: any) => sf('rate', parseFloat(e.target.value) || 0)} placeholder="0" />
                    </div>
                    <div style={{ flex: 1.5 }}>
                      <FieldLabel>Additional Cost On The Basis Of (Inventory)</FieldLabel>
                      <SearchableSelect
                        value={form.additional_cost_basis}
                        options={['Amount', 'Quantity', 'Percentage'].map(x => ({ value: x, label: x }))}
                        onChange={val => sf('additional_cost_basis', val)}
                        placeholder="Select Basis"
                        hideSearch
                      />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>For Branch</FieldLabel>
                      <FormInput value={form.for_branch} onChange={(e: any) => sf('for_branch', e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Appropriate to</FieldLabel>
                      <SearchableSelect value={form.appropriate_to} options={['Both', 'Purchase', 'Sales'].map(x => ({ value: x, label: x }))} onChange={val => sf('appropriate_to', val)} placeholder="Both" hideSearch />
                    </div>
                  </div>

                  {/* Checkboxes row */}
                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 14 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={form.ledger_wise_cost_centre} onChange={() => sf('ledger_wise_cost_centre', !form.ledger_wise_cost_centre)} style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                      Ledger Wise Cost Center
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={form.is_lc} onChange={() => sf('is_lc', !form.is_lc)} style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                      Is L.C.
                    </label>
                    {form.is_lc && (
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <SearchableSelect value={form.general_ledger} options={[{ value: '', label: '** Select General Ledger **' }]} onChange={val => sf('general_ledger', val)} placeholder="** Select General Ledger **" hideSearch />
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 18 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={form.block_txn_debit} onChange={() => sf('block_txn_debit', !form.block_txn_debit)} style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                      Block Transaction Debit
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={form.block_txn_credit} onChange={() => sf('block_txn_credit', !form.block_txn_credit)} style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                      Block Transaction Credit
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={form.not_visible} onChange={() => sf('not_visible', !form.not_visible)} style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                      Not Visible
                    </label>
                  </div>

                  <SectionDivider label="Area Details" />

                  <div className="form-row" style={{ gap: 16, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Province</FieldLabel>
                      <FormInput value={form.province} onChange={(e: any) => sf('province', e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>District</FieldLabel>
                      <FormInput value={form.district} onChange={(e: any) => sf('district', e.target.value)} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Palika</FieldLabel>
                      <FormInput value={form.palika} onChange={(e: any) => sf('palika', e.target.value)} />
                    </div>
                  </div>

                  <div className="form-row" style={{ gap: 16 }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Tole</FieldLabel>
                      <FormInput value={form.tole} onChange={(e: any) => sf('tole', e.target.value)} />
                    </div>
                    <div style={{ flex: 0.6 }}>
                      <FieldLabel>Ward No.</FieldLabel>
                      <FormInput value={form.ward_no} onChange={(e: any) => sf('ward_no', e.target.value)} placeholder="0" />
                    </div>
                    <div style={{ flex: 1.4 }} />
                  </div>
                </div>
              )}

              {/* ── TAB: DOC. ATTACH ─────────────────────────────── */}
              {activeTab === 'docs' && (
                <div>
                  <div className="form-row" style={{ gap: 16, marginBottom: 16, alignItems: 'flex-end' }}>
                    <div style={{ flex: 1 }}>
                      <FieldLabel>Type Of Document</FieldLabel>
                      <SearchableSelect
                        value={form.doc_type}
                        options={[{ value: '', label: 'Select Type' }, ...DOC_TYPES.map(d => ({ value: d, label: d }))]}
                        onChange={val => sf('doc_type', val)}
                        placeholder="Select Type"
                        hideSearch
                      />
                    </div>
                    <div style={{ flex: 2, display: 'flex', gap: 10, alignItems: 'center' }}>
                      <div>
                        <FieldLabel>Attach Doc.</FieldLabel>
                        <input type="file" style={{ fontSize: 13, padding: '4px 0' }} />
                      </div>
                      <Button type="button" variant="primary" style={{ height: 34, marginTop: 20, padding: '0 16px', fontSize: 13 }}>
                        + Add More
                      </Button>
                    </div>
                  </div>

                  {/* Docs table */}
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          {['S.N.', 'DOC. TYPE', 'NAME', 'ACTION'].map(h => (
                            <th key={h} style={{ padding: '9px 14px', fontWeight: 700, color: '#475569', textAlign: 'left', textTransform: 'uppercase', fontSize: 11 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {form.doc_attachments.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No documents attached yet.</td>
                          </tr>
                        ) : form.doc_attachments.map((d: any, i: number) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '7px 14px' }}>{i + 1}</td>
                            <td style={{ padding: '7px 14px' }}>{d.type}</td>
                            <td style={{ padding: '7px 14px' }}>{d.name}</td>
                            <td style={{ padding: '7px 14px' }}>
                              <button type="button" className="action-btn delete">Remove</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>{/* end right panel */}
          </div>{/* end two-col layout */}

          {/* ── FORM FOOTER ────────────────────────────────────────── */}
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

  // ─── LIST VIEW ────────────────────────────────────────────────────────────────
  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: '16px 20px 0 20px' }}>
        {loading && <div style={{ padding: '10px 0' }}><Spinner inline size="sm" text="Loading ledgers..." /></div>}
        <TableControls
          addButtonLabel="+ Add Ledger"
          onAddClick={() => { setForm(emptyForm); setEditId(null); setShowForm(true); }}
          searchValue={search}
          onSearchChange={val => { setSearch(val); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={val => { setEntries(val); setCurrentPage(1); }}
          data={filtered}
          columns={columns}
          title="Ledger_Master_List"
        />

        {secondRow}

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }}
        />
      </div>

      <ConfirmModal isOpen={modal.show} onClose={() => setModal(m => ({ ...m, show: false }))} onConfirm={modal.onConfirm} title={modal.title} message={modal.message} type={modal.type} confirmLabel={modal.onConfirm ? 'Delete Now' : 'Okay'} cancelLabel={modal.onConfirm ? 'Cancel' : ''} />

      {/* ─── STATEMENT MODAL ─── */}
      {statementModal.show && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: 20
        }}>
          <div style={{
            background: '#fff', borderRadius: 8, width: '100%', maxWidth: 950, maxHeight: '90vh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '16px 24px', background: 'linear-gradient(135deg, var(--primary) 0%, #1e3a8a 100%)',
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '0.01em' }}>
                  {statementModal.ledger?.name} — Account Statement
                </h3>
                <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 4 }}>
                  Code: <strong>{statementModal.ledger?.code}</strong> | Group: <strong>{statementModal.ledger?.group_name}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatementModal({ show: false, ledger: null, loading: false, data: null })}
                style={{
                  background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', width: 32, height: 32,
                  borderRadius: '50%', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                ✕
              </button>
            </div>

            {/* Overview Summary Badges */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, padding: '16px 24px',
              background: '#f8fafc', borderBottom: '1px solid #e2e8f0'
            }}>
              <div style={{ background: '#fff', padding: '10px 14px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>OPENING BALANCE</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#334155', marginTop: 4 }}>
                  Rs. {Number(statementModal.data?.opening_balance || statementModal.ledger?.opening_balance || 0).toFixed(2)} {statementModal.data?.opening_dr_cr || statementModal.ledger?.balance_type}
                </div>
              </div>
              <div style={{ background: '#fff', padding: '10px 14px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, color: '#0284c7', fontWeight: 600 }}>TOTAL DEBITS (DR)</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0284c7', marginTop: 4 }}>
                  Rs. {Number(statementModal.data?.total_debit || 0).toFixed(2)}
                </div>
              </div>
              <div style={{ background: '#fff', padding: '10px 14px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>TOTAL CREDITS (CR)</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#16a34a', marginTop: 4 }}>
                  Rs. {Number(statementModal.data?.total_credit || 0).toFixed(2)}
                </div>
              </div>
              <div style={{ background: '#fff', padding: '10px 14px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: 11, color: '#7c3aed', fontWeight: 600 }}>CLOSING BALANCE</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#7c3aed', marginTop: 4 }}>
                  Rs. {Number(statementModal.data?.closing_balance !== undefined ? statementModal.data.closing_balance : (statementModal.ledger?.current_balance || statementModal.ledger?.opening_balance || 0)).toFixed(2)} {statementModal.data?.closing_dr_cr || statementModal.ledger?.current_balance_type || 'Dr'}
                </div>
              </div>
            </div>

            {/* Transactions Table */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
              {statementModal.loading ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#64748b', fontSize: 14 }}>
                  Loading transactions statement...
                </div>
              ) : (!statementModal.data?.transactions || statementModal.data.transactions.length === 0) ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8', fontSize: 14 }}>
                  No transactions recorded yet for this ledger.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                      <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#475569' }}>Date</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#475569' }}>Voucher / Ref</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#475569' }}>Party / Student</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 700, color: '#475569' }}>Particulars / Narration</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#0284c7' }}>Debit (Rs.)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#16a34a' }}>Credit (Rs.)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#7c3aed' }}>Balance (Rs.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statementModal.data.transactions.map((t: any, idx: number) => (
                      <tr key={t.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '9px 12px', color: '#334155' }}>{t.date ? String(t.date).slice(0, 10) : '—'}</td>
                        <td style={{ padding: '9px 12px', fontWeight: 600, color: '#1e293b' }}>{t.voucher_no || '—'}</td>
                        <td style={{ padding: '9px 12px', color: '#475569' }}>
                          {t.student_name ? (
                            <div>
                              <div style={{ fontWeight: 600 }}>{t.student_name}</div>
                              <div style={{ fontSize: 11, color: '#94a3b8' }}>{t.class_name ? `Class: ${t.class_name}` : ''} {t.registration_no ? `(Reg: ${t.registration_no})` : ''}</div>
                            </div>
                          ) : '—'}
                        </td>
                        <td style={{ padding: '9px 12px', color: '#475569' }}>{t.narration || '—'}</td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 600, color: t.debit > 0 ? '#0284c7' : '#94a3b8' }}>
                          {t.debit > 0 ? t.debit.toFixed(2) : '—'}
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 600, color: t.credit > 0 ? '#16a34a' : '#94a3b8' }}>
                          {t.credit > 0 ? t.credit.toFixed(2) : '—'}
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: '#334155' }}>
                          {Number(t.running_balance).toFixed(2)} {t.balance_type}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '12px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0',
              display: 'flex', justifyContent: 'flex-end', gap: 10
            }}>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatementModal({ show: false, ledger: null, loading: false, data: null })}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LedgerPage;
