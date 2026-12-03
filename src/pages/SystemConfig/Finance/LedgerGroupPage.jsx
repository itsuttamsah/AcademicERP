import React, { useState, useMemo } from "react";
import {
  ChevronRight,
  ChevronDown,
  TreePine,
  List,
  Filter,
} from "lucide-react";
import TableControls from "@/components/TableControls";
import DataTable from "@/components/DataTable";
import ConfirmModal from "@/components/ConfirmModal";
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';
import SearchableSelect from "@/components/SearchableSelect";
import Button from '../../../components/ui/Button';

// ─── Seed data (hardcoded until backend is ready) ────────────────────────────
const SEED_GROUPS = [
  {
    id: 1,
    name: "Assets",
    code: "AST",
    parent_id: null,
    parent_name: "Primary",
    nature: "Asset",
    level: 1,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Other",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "Root asset group.",
  },
  {
    id: 2,
    name: "Current Assets",
    code: "AST-CA",
    parent_id: 1,
    parent_name: "Assets",
    nature: "Asset",
    level: 2,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Current Asset",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "Short-term assets realizable within the operating period.",
  },
  {
    id: 3,
    name: "Cash-in-Hand",
    code: "AST-CA-CASH",
    parent_id: 2,
    parent_name: "Current Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 4,
    name: "Bank Accounts",
    code: "AST-CA-BANK",
    parent_id: 2,
    parent_name: "Current Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: true,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 5,
    name: "Student Receivables",
    code: "AST-CA-AR",
    parent_id: 2,
    parent_name: "Current Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: true,
    cost_centre: false,
    group_type: "User Defined",
    is_active: true,
    description: "",
  },
  {
    id: 6,
    name: "Other Receivables",
    code: "AST-CA-OR",
    parent_id: 2,
    parent_name: "Current Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: true,
    cost_centre: false,
    group_type: "User Defined",
    is_active: true,
    description: "",
  },
  {
    id: 7,
    name: "Fixed Assets",
    code: "AST-FA",
    parent_id: 1,
    parent_name: "Assets",
    nature: "Asset",
    level: 2,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Non-current Asset",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 8,
    name: "Land & Building",
    code: "AST-FA-LB",
    parent_id: 7,
    parent_name: "Fixed Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Non-current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 9,
    name: "Furniture & Fixtures",
    code: "AST-FA-FF",
    parent_id: 7,
    parent_name: "Fixed Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Non-current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 10,
    name: "Computer & Equipment",
    code: "AST-FA-CE",
    parent_id: 7,
    parent_name: "Fixed Assets",
    nature: "Asset",
    level: 3,
    normal_balance: "Debit",
    affects_pl: false,
    bs_category: "Non-current Asset",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 11,
    name: "Liabilities",
    code: "LIA",
    parent_id: null,
    parent_name: "Primary",
    nature: "Liability",
    level: 1,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Other",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 12,
    name: "Current Liabilities",
    code: "LIA-CL",
    parent_id: 11,
    parent_name: "Liabilities",
    nature: "Liability",
    level: 2,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Current Liability",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: true,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 13,
    name: "Duties & Taxes",
    code: "LIA-CL-TAX",
    parent_id: 12,
    parent_name: "Current Liabilities",
    nature: "Liability",
    level: 3,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Current Liability",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "User Defined",
    is_active: true,
    description: "",
  },
  {
    id: 14,
    name: "Student Fee Advances",
    code: "LIA-CL-SFA",
    parent_id: 12,
    parent_name: "Current Liabilities",
    nature: "Liability",
    level: 3,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Current Liability",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: true,
    cost_centre: false,
    group_type: "User Defined",
    is_active: true,
    description: "",
  },
  {
    id: 15,
    name: "Loans & Borrowings",
    code: "LIA-LT",
    parent_id: 11,
    parent_name: "Liabilities",
    nature: "Liability",
    level: 2,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Non-current Liability",
    allow_ledger: true,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 16,
    name: "Equity",
    code: "EQT",
    parent_id: null,
    parent_name: "Primary",
    nature: "Equity",
    level: 1,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Equity",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 17,
    name: "Capital",
    code: "EQT-CAP",
    parent_id: 16,
    parent_name: "Equity",
    nature: "Equity",
    level: 2,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Equity",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 18,
    name: "Reserves & Surplus",
    code: "EQT-RS",
    parent_id: 16,
    parent_name: "Equity",
    nature: "Equity",
    level: 2,
    normal_balance: "Credit",
    affects_pl: false,
    bs_category: "Equity",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: false,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 19,
    name: "Income",
    code: "INC",
    parent_id: null,
    parent_name: "Primary",
    nature: "Income",
    level: 1,
    normal_balance: "Credit",
    affects_pl: true,
    bs_category: "Income",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 20,
    name: "Direct Income",
    code: "INC-DI",
    parent_id: 19,
    parent_name: "Income",
    nature: "Income",
    level: 2,
    normal_balance: "Credit",
    affects_pl: true,
    bs_category: "Income",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 21,
    name: "Indirect Income",
    code: "INC-II",
    parent_id: 19,
    parent_name: "Income",
    nature: "Income",
    level: 2,
    normal_balance: "Credit",
    affects_pl: true,
    bs_category: "Income",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 22,
    name: "Expenses",
    code: "EXP",
    parent_id: null,
    parent_name: "Primary",
    nature: "Expense",
    level: 1,
    normal_balance: "Debit",
    affects_pl: true,
    bs_category: "Expense",
    allow_ledger: false,
    allow_subgroup: true,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 23,
    name: "Direct Expenses",
    code: "EXP-DE",
    parent_id: 22,
    parent_name: "Expenses",
    nature: "Expense",
    level: 2,
    normal_balance: "Debit",
    affects_pl: true,
    bs_category: "Expense",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
  {
    id: 24,
    name: "Indirect Expenses",
    code: "EXP-IE",
    parent_id: 22,
    parent_name: "Expenses",
    nature: "Expense",
    level: 2,
    normal_balance: "Debit",
    affects_pl: true,
    bs_category: "Expense",
    allow_ledger: true,
    allow_subgroup: false,
    billwise: false,
    cost_centre: true,
    group_type: "System",
    is_active: true,
    description: "",
  },
];

const NATURE_OPTIONS = ["Asset", "Liability", "Equity", "Income", "Expense"];
const BS_CAT_OPTIONS = [
  "Current Asset",
  "Non-current Asset",
  "Current Liability",
  "Non-current Liability",
  "Equity",
  "Income",
  "Expense",
  "Other",
];
const GROUP_TYPE_OPTIONS = ["System", "User Defined"];
const NATURE_BALANCE = {
  Asset: "Debit",
  Expense: "Debit",
  Liability: "Credit",
  Equity: "Credit",
  Income: "Credit",
};
const NATURE_PL = {
  Income: true,
  Expense: true,
  Asset: false,
  Liability: false,
  Equity: false,
};

const emptyForm = {
  name: "",
  code: "",
  parent_id: "",
  nature: "",
  normal_balance: "Debit",
  affects_pl: false,
  bs_category: "",
  allow_ledger: true,
  allow_subgroup: false,
  billwise: false,
  cost_centre: false,
  group_type: "User Defined",
  is_active: true,
  description: "",
};

// ─── Tree helpers ─────────────────────────────────────────────────────────────
function buildTree(groups) {
  const map = {};
  groups.forEach((g) => {
    map[g.id] = { ...g, children: [] };
  });
  const roots = [];
  groups.forEach((g) => {
    if (g.parent_id && map[g.parent_id])
      map[g.parent_id].children.push(map[g.id]);
    else roots.push(map[g.id]);
  });
  return roots;
}

const NATURE_COLOR = {
  Asset: { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  Liability: { bg: "#fef2f2", color: "#dc2626", border: "#fecaca" },
  Equity: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
  Income: { bg: "#f0fdfa", color: "#0d9488", border: "#99f6e4" },
  Expense: { bg: "#fefce8", color: "#ca8a04", border: "#fde68a" },
};

function NatureBadge({ nature }) {
  const c = NATURE_COLOR[nature] || {
    bg: "#f1f5f9",
    color: "#475569",
    border: "#cbd5e1",
  };
  return (
    <span
      style={{
        padding: "2px 8px",
        borderRadius: "999px",
        fontSize: "11px",
        fontWeight: 700,
        background: c.bg,
        color: c.color,
        border: `1px solid ${c.border}`,
      }}
    >
      {nature}
    </span>
  );
}

// Update the TreeNode component to include all columns
function TreeNode({ node, depth = 0, onEdit, onDelete, expanded, onToggle }) {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expanded[node.id];

  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "2fr 1.2fr 1.5fr 1fr 0.8fr 1fr 1fr 1.2fr",
          alignItems: "center",
          padding: "10px 16px",
          borderBottom: "1px solid #e2e8f0",
          background: depth === 0 ? "#f8fafc" : "#fff",
          transition: "background 0.15s",
          fontSize: "13px",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9ff")}
        onMouseLeave={(e) =>
          (e.currentTarget.style.background = depth === 0 ? "#f8fafc" : "#fff")
        }
      >
        {/* Group Name with indent */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            paddingLeft: depth * 24,
          }}
        >
          <span
            style={{
              width: 20,
              cursor: hasChildren ? "pointer" : "default",
              color: "#94a3b8",
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onClick={() => hasChildren && onToggle(node.id)}
          >
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )
            ) : (
              <span style={{ width: 16 }} />
            )}
          </span>
          <span
            style={{
              fontWeight: depth === 0 ? 700 : 500,
              color: "#0f172a",
              cursor: hasChildren ? "pointer" : "default",
            }}
            onClick={() => hasChildren && onToggle(node.id)}
          >
            {node.name}
          </span>
        </div>

        {/* Code */}
        <div
          style={{
            fontSize: "12px",
            color: "#475569",
            fontFamily: "monospace",
            fontWeight: 500,
          }}
        >
          {node.code}
        </div>

        {/* Parent Group */}
        <div style={{ fontSize: "12.5px", color: "#64748b" }}>
          {node.parent_name || "—"}
        </div>

        {/* Nature */}
        <div>
          <NatureBadge nature={node.nature} />
        </div>

        {/* Level */}
        <div
          style={{ fontSize: "12px", color: "#64748b", textAlign: "center" }}
        >
          {node.level}
        </div>

        {/* Type */}
        <div
          style={{ fontSize: "12.5px", color: "#64748b", textAlign: "center" }}
        >
          {node.group_type}
        </div>

        {/* Status */}
        <div style={{ textAlign: "center" }}>
          <span
            className={`status-badge ${node.is_active ? "active" : "inactive"}`}
            style={{
              display: "inline-block",
              padding: "3px 10px",
              borderRadius: "12px",
              fontSize: "11.5px",
              fontWeight: 600,
              background: node.is_active ? "#dcfce7" : "#fee2e2",
              color: node.is_active ? "#166534" : "#991b1b",
            }}
          >
            {node.is_active ? "Active" : "Inactive"}
          </span>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
          <Button
            variant="edit"
            size="sm"
            onClick={() => onEdit(node)}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => onDelete(node)}
            disabled={node.group_type === "System"}
            title={node.group_type === "System" ? "System groups cannot be deleted" : ""}
          >
            Delete
          </Button>
        </div>
      </div>

      {hasChildren &&
        isExpanded &&
        node.children.map((child) => (
          <TreeNode
            key={child.id}
            node={child}
            depth={depth + 1}
            onEdit={onEdit}
            onDelete={onDelete}
            expanded={expanded}
            onToggle={onToggle}
          />
        ))}
    </div>
  );
}

// ─── Custom Checkbox ──────────────────────────────────────────────────────────
function Checkbox({ checked, onChange, label }) {
  return (
    <label
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        cursor: "pointer",
        userSelect: "none",
        margin: 0,
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        style={{
          width: "18px",
          height: "18px",
          cursor: "pointer",
          accentColor: "var(--primary)",
          borderRadius: "4px",
          border: "1px solid #cbd5e1",
        }}
      />
      <span style={{ fontSize: "13px", color: "#1e293b", fontWeight: 500 }}>
        {label}
      </span>
    </label>
  );
}

// ─── Toggle switch ────────────────────────────────────────────────────────────
function Toggle({ checked, onChange, label }) {
  return (
    <label
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        cursor: "pointer",
        userSelect: "none",
      }}
    >
      <span
        onClick={onChange}
        style={{
          display: "inline-flex",
          width: 40,
          height: 22,
          borderRadius: 999,
          background: checked ? "var(--primary)" : "#cbd5e1",
          position: "relative",
          transition: "background 0.2s",
          flexShrink: 0,
          cursor: "pointer",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 3,
            left: checked ? 20 : 3,
            width: 16,
            height: 16,
            borderRadius: "50%",
            background: "#fff",
            transition: "left 0.2s",
            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
          }}
        />
      </span>
      <span style={{ fontSize: 13, color: "#1e293b", fontWeight: 500 }}>
        {label}
      </span>
    </label>
  );
}

// ─── Section title helper ─────────────────────────────────────────────────────
function SectionTitle({ children }) {
  return (
    <div
      style={{
        fontSize: 11,
        fontWeight: 700,
        color: "#64748b",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        padding: "14px 0 8px",
        borderBottom: "1px solid #e2e8f0",
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
const LedgerGroupPage = () => {
  const [groups, setGroups] = useState(SEED_GROUPS);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [view, setView] = useState("tree"); // 'tree' | 'list'
  const [search, setSearch] = useState("");
  const [filterNature, setFilterNature] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [expanded, setExpanded] = useState({
    1: true,
    11: true,
    16: true,
    19: true,
    22: true,
  });
  const [modal, setModal] = useState({
    show: false,
    type: "warning",
    title: "",
    message: "",
    onConfirm: null,
  });

  // ── parent options for form ──
  const parentOptions = useMemo(
    () =>
      groups.map((g) => ({
        value: String(g.id),
        label: `${"— ".repeat(g.level - 1)}${g.name} (${g.code})`,
      })),
    [groups],
  );

  // ── filtered list for list view ──
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return groups.filter(
      (g) =>
        (!q ||
          g.name.toLowerCase().includes(q) ||
          g.code.toLowerCase().includes(q)) &&
        (!filterNature || g.nature === filterNature) &&
        (!filterStatus ||
          (filterStatus === "Active" ? g.is_active : !g.is_active)),
    );
  }, [groups, search, filterNature, filterStatus]);

  const totalPages = Math.ceil(filtered.length / entries);
  const displayedRows = filtered.slice(
    (currentPage - 1) * entries,
    currentPage * entries,
  );

  // ── tree ──
  const treeData = useMemo(() => {
    const q = search.toLowerCase();
    const subset = groups.filter(
      (g) =>
        (!q ||
          g.name.toLowerCase().includes(q) ||
          g.code.toLowerCase().includes(q)) &&
        (!filterNature || g.nature === filterNature) &&
        (!filterStatus ||
          (filterStatus === "Active" ? g.is_active : !g.is_active)),
    );
    return buildTree(subset);
  }, [groups, search, filterNature, filterStatus]);

  const toggleNode = (id) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const collapseAll = () => setExpanded({});
  const expandAll = () => {
    const all = {};
    groups.forEach((g) => {
      all[g.id] = true;
    });
    setExpanded(all);
  };

  // ── edit / delete handlers ──
  const handleEdit = (row) => {
    setForm({
      name: row.name,
      code: row.code,
      parent_id: row.parent_id ? String(row.parent_id) : "",
      nature: row.nature,
      normal_balance: row.normal_balance,
      affects_pl: !!row.affects_pl,
      bs_category: row.bs_category || "",
      allow_ledger: !!row.allow_ledger,
      allow_subgroup: !!row.allow_subgroup,
      billwise: !!row.billwise,
      cost_centre: !!row.cost_centre,
      group_type: row.group_type || "User Defined",
      is_active: !!row.is_active,
      description: row.description || "",
    });
    setEditId(row.id);
    setShowForm(true);
  };

  const handleDelete = (row) => {
    const hasChildren = groups.some((g) => g.parent_id === row.id);
    if (row.group_type === "System") {
      setModal({
        show: true,
        type: "danger",
        title: "Cannot Delete",
        message: `"${row.name}" is a System group and cannot be deleted.`,
        onConfirm: null,
      });
      return;
    }
    if (hasChildren) {
      setModal({
        show: true,
        type: "danger",
        title: "Cannot Delete",
        message: `This group cannot be deleted because it has child groups. Remove or re-assign child groups first. You can deactivate it instead.`,
        onConfirm: null,
      });
      return;
    }
    setModal({
      show: true,
      type: "danger",
      title: "Delete Ledger Group",
      message: `Are you sure you want to delete "${row.name}"? This action cannot be undone.`,
      onConfirm: () => {
        setGroups((prev) => prev.filter((g) => g.id !== row.id));
        setModal((m) => ({ ...m, show: false }));
      },
    });
  };

  // ── nature change — auto-fill balance / P&L ──
  const handleNatureChange = (val) => {
    const parentGroup = form.parent_id
      ? groups.find((g) => String(g.id) === form.parent_id)
      : null;
    const inheritedNature = parentGroup ? parentGroup.nature : null;
    setForm((f) => ({
      ...f,
      nature: val,
      normal_balance: NATURE_BALANCE[val] || f.normal_balance,
      affects_pl: NATURE_PL[val] ?? f.affects_pl,
      // warn if differs from parent nature — handled in save
    }));
  };

  // ── parent change — inherit nature ──
  const handleParentChange = (val) => {
    const parent = groups.find((g) => String(g.id) === val);
    setForm((f) => ({
      ...f,
      parent_id: val,
      nature: parent ? parent.nature : f.nature,
      normal_balance: parent
        ? NATURE_BALANCE[parent.nature] || f.normal_balance
        : f.normal_balance,
      affects_pl: parent
        ? (NATURE_PL[parent.nature] ?? f.affects_pl)
        : f.affects_pl,
    }));
  };

  // ── auto-generate code ──
  const handleAutoCode = () => {
    const parent = groups.find((g) => String(g.id) === form.parent_id);
    if (!parent) return;
    const initials = form.name
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("")
      .slice(0, 3);
    setForm((f) => ({ ...f, code: parent.code + "-" + initials }));
  };

  // ── save ──
  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      await alertDialog("Group Name is required.");
      return;
    }
    if (!form.code.trim()) {
      await alertDialog("Code is required.", { type: "warning" });
      return;
    }
    if (!form.nature) {
      await alertDialog("Nature is required.", { type: "warning" });
      return;
    }

    const parentGroup = form.parent_id
      ? groups.find((g) => String(g.id) === form.parent_id)
      : null;
    if (parentGroup && parentGroup.nature !== form.nature) {
      if (
        !await confirmDialog(
          `Warning: The selected Parent Group has nature "${parentGroup.nature}" but you chose "${form.nature}". This may cause accounting inconsistencies. Continue anyway?`,
        )
      )
        return;
    }
    if (editId && String(form.parent_id) === String(editId)) {
      await alertDialog("A group cannot be its own parent.", { type: "warning" });
      return;
    }

    const parentLevel = parentGroup ? parentGroup.level : 0;

    if (editId) {
      setGroups((prev) =>
        prev.map((g) =>
          g.id === editId
            ? {
                ...g,
                ...form,
                parent_id: form.parent_id ? Number(form.parent_id) : null,
                parent_name: parentGroup ? parentGroup.name : "Primary",
                level: parentLevel + 1,
              }
            : g,
        ),
      );
    } else {
      const newId = Math.max(0, ...groups.map((g) => g.id)) + 1;
      setGroups((prev) => [
        ...prev,
        {
          id: newId,
          name: form.name,
          code: form.code,
          parent_id: form.parent_id ? Number(form.parent_id) : null,
          parent_name: parentGroup ? parentGroup.name : "Primary",
          nature: form.nature,
          level: parentLevel + 1,
          normal_balance: form.normal_balance,
          affects_pl: form.affects_pl,
          bs_category: form.bs_category,
          allow_ledger: form.allow_ledger,
          allow_subgroup: form.allow_subgroup,
          billwise: form.billwise,
          cost_centre: form.cost_centre,
          group_type: form.group_type,
          is_active: form.is_active,
          description: form.description,
        },
      ]);
    }

    setShowForm(false);
    setEditId(null);
    setForm(emptyForm);
  };

  // ── columns for list view / export ──
  const columns = [
    { key: "name", label: "GROUP NAME", align: "left" },
    { key: "code", label: "CODE", align: "left" },
    { key: "parent_name", label: "PARENT GROUP", align: "left" },
    {
      key: "nature",
      label: "NATURE",
      render: (row) => <NatureBadge nature={row.nature} />,
    },
    { key: "level", label: "LEVEL", align: "center" },
    { key: "group_type", label: "TYPE", align: "center" },
    {
      key: "is_active",
      label: "STATUS",
      align: "center",
      render: (row) => (
        <span
          className={`status-badge ${row.is_active ? "active" : "inactive"}`}
        >
          {row.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  // ── right controls for TableControls: view toggle + nature filter + status filter ──
  const rightControls = (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      {/* Nature filter */}
      <select
        value={filterNature}
        onChange={(e) => {
          setFilterNature(e.target.value);
          setCurrentPage(1);
        }}
        style={{
          height: 32,
          border: "1px solid #cbd5e1",
          borderRadius: 4,
          fontSize: 12.5,
          padding: "0 10px",
          color: "#374151",
          background: "#fff",
        }}
      >
        <option value="">All Nature</option>
        {NATURE_OPTIONS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>

      {/* Status filter */}
      <select
        value={filterStatus}
        onChange={(e) => {
          setFilterStatus(e.target.value);
          setCurrentPage(1);
        }}
        style={{
          height: 32,
          border: "1px solid #cbd5e1",
          borderRadius: 4,
          fontSize: 12.5,
          padding: "0 10px",
          color: "#374151",
          background: "#fff",
        }}
      >
        <option value="">All Status</option>
        <option value="Active">Active</option>
        <option value="Inactive">Inactive</option>
      </select>

      {/* View toggle */}
      <div
        style={{
          display: "flex",
          border: "1px solid #cbd5e1",
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        {[
          { v: "tree", Icon: TreePine, label: "Tree" },
          { v: "list", Icon: List, label: "List" },
        ].map(({ v, Icon, label }) => (
          <button
            key={v}
            onClick={() => setView(v)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              padding: "5px 12px",
              background: view === v ? "#0e7c86" : "#fff",
              color: view === v ? "#fff" : "#475569",
              border: "none",
              borderRight: v === "tree" ? "1px solid #cbd5e1" : "none",
              cursor: "pointer",
              fontSize: 12.5,
              fontWeight: 600,
              transition: "background 0.15s",
            }}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>
    </div>
  );

  // ─── FORM VIEW ───────────────────────────────────────────────────────────────
  if (showForm) {
    const isSystem = editId
      ? groups.find((g) => g.id === editId)?.group_type === "System"
      : false;
    const parentGroup = form.parent_id
      ? groups.find((g) => String(g.id) === form.parent_id)
      : null;
    const isTopLevel = !form.parent_id;

    return (
      <div className="module-container">
        <div className="form-section">
          <form onSubmit={handleSave}>
            {/* ── Basic Information ─────────────────────────────────────── */}
            <SectionTitle>Basic Information</SectionTitle>

            {/* Row 1: Group Name | Code + Auto Gen */}
            <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
              <div className="form-group" style={{ flex: 2 }}>
                <label>
                  Group Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Current Assets"
                />
              </div>

              <div className="form-group" style={{ flex: 1.5 }}>
                <label>
                  Code <span className="req">*</span>
                </label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    required
                    value={form.code}
                    style={{ flex: 1 }}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. AST-CA"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    style={{
                      whiteSpace: "nowrap",
                      padding: "0 10px",
                      fontSize: 12,
                    }}
                    onClick={handleAutoCode}
                    disabled={!form.parent_id || !form.name.trim()}
                    title="Auto-generate code from parent code + name initials"
                  >
                    Auto
                  </Button>
                </div>
              </div>

              <div className="form-group" style={{ flex: 1.5 }}>
                <label>Parent Group</label>
                <SearchableSelect
                  value={form.parent_id}
                  options={parentOptions.filter(
                    (o) => !editId || o.value !== String(editId),
                  )}
                  placeholder="Primary (Top-level)"
                  onChange={handleParentChange}
                />
              </div>
            </div>

            {/* Row 2: Nature | Group Type */}
            <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
              <div className="form-group" style={{ flex: 1.5 }}>
                <label>
                  Nature <span className="req">*</span>
                </label>
                <SearchableSelect
                  value={form.nature}
                  options={NATURE_OPTIONS.map((n) => ({ value: n, label: n }))}
                  placeholder="Select Nature"
                  disabled={!isTopLevel && !!parentGroup}
                  onChange={handleNatureChange}
                />
                {!isTopLevel && parentGroup && (
                  <span
                    style={{
                      fontSize: 11,
                      color: "#64748b",
                      marginTop: 3,
                      display: "block",
                    }}
                  >
                    Inherited from parent: <strong>{parentGroup.nature}</strong>
                  </span>
                )}
              </div>

              <div className="form-group" style={{ flex: 1.5 }}>
                <label>Group Type</label>
                <div style={{ display: "flex", gap: 20, paddingTop: 6 }}>
                  {GROUP_TYPE_OPTIONS.map((t) => (
                    <label
                      key={t}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        cursor: "pointer",
                        fontSize: 13,
                        fontWeight: 500,
                        color: "#1e293b",
                      }}
                    >
                      <input
                        type="radio"
                        name="group_type"
                        value={t}
                        checked={form.group_type === t}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, group_type: e.target.value }))
                        }
                        disabled={isSystem}
                        style={{
                          width: "16px",
                          height: "16px",
                          accentColor: "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                      {t}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ flex: 2 }}>
                <label>Balance Sheet Category</label>
                <SearchableSelect
                  value={form.bs_category}
                  options={BS_CAT_OPTIONS.map((c) => ({ value: c, label: c }))}
                  placeholder="Select Category"
                  onChange={(val) =>
                    setForm((f) => ({ ...f, bs_category: val }))
                  }
                />
              </div>
            </div>

            {/* ── Accounting Behaviour ──────────────────────────────────── */}
            <SectionTitle>Accounting Behaviour</SectionTitle>

            <div
              className="form-row"
              style={{ gap: 15, marginBottom: 15, alignItems: "flex-start" }}
            >
              <div className="form-group" style={{ flex: 1.5 }}>
                <label>Normal Balance</label>
                <div style={{ display: "flex", gap: 20, paddingTop: 6 }}>
                  {["Debit", "Credit"].map((b) => (
                    <label
                      key={b}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        cursor: "pointer",
                        fontSize: 13,
                        fontWeight: 500,
                        color: "#1e293b",
                      }}
                    >
                      <input
                        type="radio"
                        name="normal_balance"
                        value={b}
                        checked={form.normal_balance === b}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            normal_balance: e.target.value,
                          }))
                        }
                        style={{
                          width: "16px",
                          height: "16px",
                          accentColor: "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                      {b}
                    </label>
                  ))}
                </div>
                <span
                  style={{
                    fontSize: 11,
                    color: "#64748b",
                    marginTop: 3,
                    display: "block",
                  }}
                >
                  Auto-set by nature. Override if authorized.
                </span>
              </div>

              <div className="form-group" style={{ flex: 1.5 }}>
                <label>Affects Profit &amp; Loss</label>
                <div style={{ display: "flex", gap: 20, paddingTop: 6 }}>
                  {[true, false].map((v) => (
                    <label
                      key={String(v)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        cursor: "pointer",
                        fontSize: 13,
                        fontWeight: 500,
                        color: "#1e293b",
                      }}
                    >
                      <input
                        type="radio"
                        name="affects_pl"
                        value={String(v)}
                        checked={form.affects_pl === v}
                        onChange={() =>
                          setForm((f) => ({ ...f, affects_pl: v }))
                        }
                        style={{
                          width: "16px",
                          height: "16px",
                          accentColor: "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                      {v ? "Yes" : "No"}
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ flex: 2 }} />
            </div>

            {/* ── Group Controls ────────────────────────────────────────── */}
            <SectionTitle>Group Controls</SectionTitle>

            <div
              className="form-row"
              style={{ gap: 24, marginBottom: 18, flexWrap: "wrap" }}
            >
              <Checkbox
                checked={form.allow_ledger}
                onChange={() =>
                  setForm((f) => ({ ...f, allow_ledger: !f.allow_ledger }))
                }
                label="Allow Ledger Creation"
              />
              <Checkbox
                checked={form.allow_subgroup}
                onChange={() =>
                  setForm((f) => ({ ...f, allow_subgroup: !f.allow_subgroup }))
                }
                label="Allow Sub-group Creation"
              />
              <Checkbox
                checked={form.billwise}
                onChange={() =>
                  setForm((f) => ({ ...f, billwise: !f.billwise }))
                }
                label="Bill-wise Applicable"
              />
              <Checkbox
                checked={form.cost_centre}
                onChange={() =>
                  setForm((f) => ({ ...f, cost_centre: !f.cost_centre }))
                }
                label="Cost Centre Applicable"
              />
              <Checkbox
                checked={form.is_active}
                onChange={() =>
                  setForm((f) => ({ ...f, is_active: !f.is_active }))
                }
                label="Active"
              />
            </div>

            {/* ── Notes ─────────────────────────────────────────────────── */}
            <SectionTitle>Notes</SectionTitle>

            <div className="form-row" style={{ marginBottom: 18 }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  style={{ resize: "vertical" }}
                  placeholder="Optional notes about this group..."
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* ── Form footer ───────────────────────────────────────────── */}
            <div className="form-btn-row">
              <button
                type="button"
                className="btn btn-success"
                onClick={() => {
                  setShowForm(false);
                  setEditId(null);
                  setForm(emptyForm);
                }}
              >
                Back To List
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setForm(emptyForm)}
              >
                Reset
              </Button>
              <Button type="submit" variant="primary">
                {editId ? "Update" : "Save"}
              </Button>
            </div>
          </form>
        </div>

        <ConfirmModal
          isOpen={modal.show}
          onClose={() => setModal((m) => ({ ...m, show: false }))}
          onConfirm={modal.onConfirm}
          title={modal.title}
          message={modal.message}
          type={modal.type}
          confirmLabel="Okay"
          cancelLabel={modal.onConfirm ? "Cancel" : ""}
        />
      </div>
    );
  }

  // ─── LIST / TREE VIEW ────────────────────────────────────────────────────────
  return (
    <div className="module-container">
      <div className="sub-tab-content" style={{ padding: "16px 20px 0 20px" }}>
        <TableControls
          addButtonLabel="+ Add Ledger Group"
          onAddClick={() => {
            setForm(emptyForm);
            setEditId(null);
            setShowForm(true);
          }}
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(val) => {
            setEntries(val);
            setCurrentPage(1);
          }}
          data={filtered}
          columns={columns}
          title="Ledger_Group_List"
        />

        {/* Second Row of Filters */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            marginTop: "12px",
            marginBottom: "12px",
            padding: "10px 16px",
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: "6px",
          }}
        >
          <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "#475569",
                }}
              >
                Nature:
              </span>
              <div style={{ width: "160px" }}>
                <SearchableSelect
                  value={filterNature}
                  options={[
                    { value: "", label: "All Nature" },
                    ...NATURE_OPTIONS.map((n) => ({ value: n, label: n })),
                  ]}
                  onChange={(val) => {
                    setFilterNature(val);
                    setCurrentPage(1);
                  }}
                  placeholder="All Nature"
                  hideSearch={true}
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: "600",
                  color: "#475569",
                }}
              >
                Status:
              </span>
              <div style={{ width: "160px" }}>
                <SearchableSelect
                  value={filterStatus}
                  options={[
                    { value: "", label: "All Status" },
                    { value: "Active", label: "Active" },
                    { value: "Inactive", label: "Inactive" },
                  ]}
                  onChange={(val) => {
                    setFilterStatus(val);
                    setCurrentPage(1);
                  }}
                  placeholder="All Status"
                  hideSearch={true}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setView(view === "tree" ? "list" : "tree")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "12.5px",
              fontWeight: 600,
              color: "#475569",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#f1f5f9";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#f8fafc";
            }}
            title={`Switch to ${view === "tree" ? "List View" : "Tree View"}`}
          >
            <Filter size={14} style={{ color: "var(--primary)" }} />
            <span>{view === "tree" ? "Tree View" : "List View"}</span>
          </button>
        </div>

        {/* ── TREE VIEW ── */}
        {view === "tree" && (
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: 8,
              overflow: "hidden",
              marginTop: 12,
            }}
          >
            {/* Tree header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                background: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: 32,
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  flex: 1,
                }}
              >
                <span style={{ flex: 3 }}>Group Name</span>
                <span style={{ flex: 2 }}>Code</span>
                <span style={{ flex: 1.5 }}>Nature</span>
                <span style={{ flex: 0.8, textAlign: "center" }}>Level</span>
                <span style={{ flex: 1, textAlign: "center" }}>Status</span>
                <span style={{ flex: 1, textAlign: "right" }}>Action</span>
              </div>
              <div style={{ display: "flex", gap: 8, marginLeft: 12 }}>
                <button
                  onClick={expandAll}
                  style={{
                    fontSize: 11,
                    color: "#0e7c86",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Expand All
                </button>
                <button
                  onClick={collapseAll}
                  style={{
                    fontSize: 11,
                    color: "#64748b",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Collapse All
                </button>
              </div>
            </div>

            {treeData.length === 0 ? (
              <div
                style={{
                  padding: 32,
                  textAlign: "center",
                  color: "#94a3b8",
                  fontSize: 13.5,
                }}
              >
                No ledger groups found.
              </div>
            ) : (
              treeData.map((root) => (
                <TreeNode
                  key={root.id}
                  node={root}
                  depth={0}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  expanded={expanded}
                  onToggle={toggleNode}
                />
              ))
            )}
          </div>
        )}

        {/* ── LIST VIEW ── */}
        {view === "list" && (
          <DataTable
            columns={columns}
            rows={displayedRows}
            onEdit={handleEdit}
            onDelete={handleDelete}
            totalCount={filtered.length}
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage: entries,
              onChange: setCurrentPage,
            }}
          />
        )}
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal((m) => ({ ...m, show: false }))}
        onConfirm={modal.onConfirm}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel={modal.onConfirm ? "Delete Now" : "Okay"}
        cancelLabel={modal.onConfirm ? "Cancel" : ""}
      />
    </div>
  );
};

export default LedgerGroupPage;
