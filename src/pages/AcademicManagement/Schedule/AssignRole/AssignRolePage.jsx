import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Edit, Trash2, Loader } from 'lucide-react';
import API_URL from '../../../../config/api';
import TabNavigation from '../../../../components/TabNavigation';
import TableControls from '../../../../components/TableControls';
import DataTable from '../../../../components/DataTable';
import ConfirmModal from '../../../../components/ConfirmModal';
import AlertModal from '../../../../components/AlertModal';
import SearchableSelect from '../../../../components/SearchableSelect';
import { useSchedule } from '../../../../context/ScheduleContext';
import Button from '../../../../components/ui/Button';

// ─── constants ───────────────────────────────────────────────────────────────

const TABS = [
  { label: 'ASSIGN CLASS TEACHER', path: '/schedule/assign-role' },
  { label: 'ASSIGN HOD', path: '/schedule/assign-role/hod' },
  { label: 'COORDINATOR/INCHARGE', path: '/schedule/assign-role/coordinator' },
];

const tok = () => localStorage.getItem('erp_token');
const authH = () => ({ 'Authorization': `Bearer ${tok()}` });
const jsonH = () => ({ 'Authorization': `Bearer ${tok()}`, 'Content-Type': 'application/json' });

// ─── shared: build ALL class+section rows from backend ───────────────────────
// Uses /api/sections/assignments which returns every class+section pair
// (from class_sections table UNION students table). Falls back to classes-only.

async function fetchAllClassSections(classes) {
  try {
    const res = await fetch(`${API_URL}/api/sections/assignments`, { headers: authH() });
    if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
      const data = await res.json();
      const classIdsWithSections = new Set(data.map(r => String(r.class_id)));
      const rows = data.map(r => ({
        class_id: String(r.class_id),
        class_name: r.class_name,
        section_id: r.section_id ? String(r.section_id) : null,
        section_name: r.section_name || null,
      }));
      (classes || []).forEach(c => {
        if (!classIdsWithSections.has(String(c.id))) {
          rows.push({
            class_id: String(c.id),
            class_name: c.name,
            section_id: null,
            section_name: null,
          });
        }
      });
      rows.sort((a, b) => {
        const ca = (classes || []).find(c => String(c.id) === a.class_id);
        const cb = (classes || []).find(c => String(c.id) === b.class_id);
        const oa = ca?.order_no ?? 999;
        const ob = cb?.order_no ?? 999;
        if (oa !== ob) return oa - ob;
        return a.class_name.localeCompare(b.class_name);
      });
      return rows;
    }
  } catch (e) { console.error(e); }
  return (classes || []).map(c => ({
    class_id: String(c.id), class_name: c.name, section_id: null, section_name: null
  }));
}

// ════════════════════════════════════════════════════════════════════════════
// TAB 1 — ASSIGN CLASS TEACHER
// ════════════════════════════════════════════════════════════════════════════

const AssignClassTeacherTab = () => {
  const { classes, sections, teachers, assignedSections } = useSchedule();

  const [showForm, setShowForm] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });

  const emptyForm = { class_id: '', section_id: '', teacher_id: '' };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/assign-roles/class-teachers`, { headers: authH() });
      if (res.ok) setList(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  // FIX 1: Section is optional — filter sections for selected class
  // but do NOT require it
  const classSections = useMemo(() => {
    if (!form.class_id) return [];
    // Get from assignedSections in context
    const fromContext = (assignedSections || [])
      .filter(as => String(as.class_id) === String(form.class_id))
      .map(as => {
        const s = (sections || []).find(sec => String(sec.id) === String(as.section_id));
        return s ? { value: String(s.id), label: s.name } : null;
      }).filter(Boolean);
    return fromContext;
  }, [form.class_id, assignedSections, sections]);

  const teacherOptions = useMemo(() =>
    (teachers || []).map(t => ({
      value: String(t.id),
      label: [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(' ') || t.name || '—'
    })), [teachers]);

  const classOptions = useMemo(() =>
    (classes || []).map(c => ({ value: String(c.id), label: c.name })), [classes]);

  const handleEdit = (row) => {
    setForm({
      class_id: String(row.class_id),
      section_id: row.section_id ? String(row.section_id) : '',
      teacher_id: String(row.teacher_id)
    });
    setEditRow(row);
    setShowForm(true);
  };

  const handleDelete = (row) => {
    setConfirm({
      show: true, type: 'danger', title: 'Remove Assignment',
      message: `Remove class teacher for ${row.class_name}${row.section_name ? ' - ' + row.section_name : ''}?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        await fetch(`${API_URL}/api/assign-roles/class-teachers/${row.id}`, { method: 'DELETE', headers: authH() });
        fetchList();
        setConfirm({ show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    // FIX 1: Only class and teacher are required — section is optional
    if (!form.class_id || !form.teacher_id)
      return setAlert({ show: true, title: 'Required', message: 'Class and Teacher are required.', type: 'danger', onClose: () => setAlert({ show: false }) });

    if (classSections.length > 0 && !form.section_id)
      return setAlert({ show: true, title: 'Required', message: 'Please select a section for this class.', type: 'danger', onClose: () => setAlert({ show: false }) });

    setSaving(true);
    try {
      const method = editRow ? 'PUT' : 'POST';
      const url = editRow
        ? `${API_URL}/api/assign-roles/class-teachers/${editRow.id}`
        : `${API_URL}/api/assign-roles/class-teachers`;
      const res = await fetch(url, { method, headers: jsonH(), body: JSON.stringify(form) });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        fetchList(); setShowForm(false); setEditRow(null); setForm(emptyForm);
        setAlert({ show: true, title: 'Saved', message: 'Class teacher assigned.', type: 'success', onClose: () => setAlert({ show: false }) });
      } else {
        const err = await res.json();
        setAlert({ show: true, title: 'Error', message: err.error || 'Save failed', type: 'danger', onClose: () => setAlert({ show: false }) });
      }
    } catch (e) {
      setAlert({ show: true, title: 'Error', message: e.message, type: 'danger', onClose: () => setAlert({ show: false }) });
    } finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return list.filter(r =>
      (r.class_name || '').toLowerCase().includes(q) ||
      (r.section_name || '').toLowerCase().includes(q) ||
      (r.teacher_name || '').toLowerCase().includes(q)
    );
  }, [list, search]);

  const totalPages = Math.ceil(filtered.length / entries);
  const paginated = entries === 999999 ? filtered : filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: 'class_name', label: 'CLASS' },
    { key: 'section_name', label: 'SECTION', render: r => r.section_name || '—' },
    { key: 'teacher_name', label: 'CLASS TEACHER' },
  ];

  if (showForm) return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Class <span className="req">*</span></label>
              <SearchableSelect
                value={form.class_id}
                options={classOptions}
                placeholder="Select Class"
                onChange={val => setForm(f => ({ ...f, class_id: val, section_id: '' }))}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>
                Section
                {classSections.length > 0
                  ? <span className="req"> *</span>
                  : <span style={{ fontSize: 11, color: '#94a3b8' }}> (no sections)</span>
                }
              </label>
              <SearchableSelect
                value={form.section_id}
                options={classSections.length > 0
                  ? [{ value: '', label: '— Select Section —' }, ...classSections]
                  : [{ value: '', label: '— No sections for this class —' }]
                }
                placeholder={classSections.length > 0 ? 'Select Section' : 'No sections available'}
                onChange={val => setForm(f => ({ ...f, section_id: val }))}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Class Teacher <span className="req">*</span></label>
              <SearchableSelect
                value={form.teacher_id}
                options={teacherOptions}
                placeholder="Select Teacher"
                onChange={val => setForm(f => ({ ...f, teacher_id: val }))}
              />
            </div>
          </div>
          <div className="form-btn-row">
            <button type="button" className="btn btn-success"
              onClick={() => { setShowForm(false); setEditRow(null); setForm(emptyForm); }}>
              Back To List
            </button>
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? <><Loader size={13} className="spin-anim" /> Saving…</> : 'Save'}
            </Button>
          </div>
        </form>
      </div>
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
        <TableControls
          addButtonLabel="+ Assign Class Teacher"
          onAddClick={() => { setForm(emptyForm); setEditRow(null); setShowForm(true); }}
          searchValue={search} onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries} onEntriesChange={n => { setEntries(n); setPage(1); }}
          data={filtered} columns={columns} title="Class_Teacher_Assignments"
        />
        <DataTable columns={columns} rows={paginated}
          onEdit={handleEdit} onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={totalPages > 1 ? { current: page, total: totalPages, perPage: entries, onChange: setPage } : null} />
      </div>
      <ConfirmModal isOpen={confirm.show} onClose={() => setConfirm({ show: false })}
        onConfirm={confirm.onConfirm} title={confirm.title} message={confirm.message}
        type={confirm.type} confirmLabel={confirm.confirmLabel} />
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TAB 2 — ASSIGN HOD
// ════════════════════════════════════════════════════════════════════════════

const AssignHODTab = () => {
  const { classes, teachers, subjects } = useSchedule();

  const [showForm, setShowForm] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shifts, setShifts] = useState([]);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });
  const [sectionRows, setSectionRows] = useState([]);

  const emptyForm = { teacher_id: '', department: '', shift_id: '', subject_id: '' };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    fetchList();
    fetch(`${API_URL}/api/class-shifts`, { headers: authH() })
      .then(r => r.json()).then(setShifts).catch(() => { });
  }, []);

  // FIX 3: Load ALL class+section rows from backend (not from context assignedSections)
  const loadSectionRows = async (editData = null) => {
    const rows = await fetchAllClassSections(classes);
    if (editData) {
      const includedPairs = (editData.sections || []).map(s => `${String(s.class_id)}_${String(s.section_id || '')}`);
      rows.forEach(r => { r.included = includedPairs.includes(`${String(r.class_id)}_${String(r.section_id || '')}`); });
    } else {
      rows.forEach(r => { r.included = false; });
    }
    setSectionRows(rows);
  };

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/assign-roles/hod`, { headers: authH() });
      // FIX 2: Check response properly and log errors
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        const data = await res.json();
        setList(Array.isArray(data) ? data : []);
      } else {
        const err = await res.json();
        console.error('HOD fetch error:', err);
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const teacherOptions = useMemo(() =>
    (teachers || []).map(t => ({
      value: String(t.id),
      label: [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(' ') || t.name || '—'
    })), [teachers]);

  const subjectOptions = useMemo(() =>
    (subjects || []).map(s => ({ value: String(s.id), label: s.name || s.subject_name || '—' })), [subjects]);

  const shiftOptions = useMemo(() =>
    shifts.map(s => ({ value: String(s.id), label: s.name })), [shifts]);

  const deptOptions = useMemo(() => {
    const depts = [...new Set((teachers || []).map(t => t.department).filter(Boolean))];
    return depts.map(d => ({ value: d, label: d }));
  }, [teachers]);

  const handleAdd = async () => {
    setForm(emptyForm);
    setEditRow(null);
    await loadSectionRows();
    setShowForm(true);
  };

  const handleEdit = async (row) => {
    setForm({
      teacher_id: String(row.teacher_id),
      department: row.department || '',
      shift_id: String(row.shift_id || ''),
      subject_id: String(row.subject_id || '')
    });
    setEditRow(row);
    await loadSectionRows(row);
    setShowForm(true);
  };

  const handleDelete = (row) => {
    setConfirm({
      show: true, type: 'danger', title: 'Remove HOD',
      message: `Remove HOD assignment for ${row.teacher_name}?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        await fetch(`${API_URL}/api/assign-roles/hod/${row.id}`, { method: 'DELETE', headers: authH() });
        fetchList();
        setConfirm({ show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.teacher_id)
      return setAlert({ show: true, title: 'Required', message: 'Teacher is required.', type: 'danger', onClose: () => setAlert({ show: false }) });

    setSaving(true);
    try {
      const payload = {
        ...form,
        sections: sectionRows.filter(r => r.included).map(r => ({ class_id: r.class_id, section_id: r.section_id }))
      };
      const method = editRow ? 'PUT' : 'POST';
      const url = editRow
        ? `${API_URL}/api/assign-roles/hod/${editRow.id}`
        : `${API_URL}/api/assign-roles/hod`;
      const res = await fetch(url, { method, headers: jsonH(), body: JSON.stringify(payload) });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        // FIX 2: Re-fetch list after save to show new entry
        await fetchList();
        setShowForm(false); setEditRow(null); setForm(emptyForm); setSectionRows([]);
        setAlert({ show: true, title: 'Saved', message: 'HOD assigned successfully.', type: 'success', onClose: () => setAlert({ show: false }) });
      } else {
        const err = await res.json();
        setAlert({ show: true, title: 'Error', message: err.error || 'Save failed', type: 'danger', onClose: () => setAlert({ show: false }) });
      }
    } catch (e) {
      setAlert({ show: true, title: 'Error', message: e.message, type: 'danger', onClose: () => setAlert({ show: false }) });
    } finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return list.filter(r =>
      (r.teacher_name || '').toLowerCase().includes(q) ||
      (r.department || '').toLowerCase().includes(q)
    );
  }, [list, search]);

  const totalPages = Math.ceil(filtered.length / entries);
  const paginated = entries === 999999 ? filtered : filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: 'department', label: 'DEPARTMENT', render: r => r.department || '—' },
    { key: 'teacher_name', label: 'TEACHER' },
    { key: 'shift_name', label: 'SHIFT', render: r => r.shift_name || '—' },
    { key: 'subject_name', label: 'SUBJECT', render: r => r.subject_name || '—' },
    {
      key: 'sections', label: 'CLASS/SEC',
      render: r => (r.sections || []).length > 0
        ? (r.sections || []).map(s => `${s.class_name}${s.section_name ? '-' + s.section_name : ''}`).join(', ')
        : '—'
    },
  ];

  if (showForm) return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Department</label>
              <SearchableSelect value={form.department} options={deptOptions}
                placeholder="Select Department" onChange={val => setForm(f => ({ ...f, department: val }))} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Teacher <span className="req">*</span></label>
              <SearchableSelect value={form.teacher_id} options={teacherOptions}
                placeholder="Select Teacher" onChange={val => setForm(f => ({ ...f, teacher_id: val }))} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Shift</label>
              <SearchableSelect value={form.shift_id} options={shiftOptions}
                placeholder="Select Shift" onChange={val => setForm(f => ({ ...f, shift_id: val }))} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Subject</label>
              <SearchableSelect value={form.subject_id} options={subjectOptions}
                placeholder="Select Subject" onChange={val => setForm(f => ({ ...f, subject_id: val }))} />
            </div>
          </div>

          {/* FIX 3: All class+section rows from backend */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: '#475569', marginBottom: 8, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Select Class / Section
            </div>
            <div className="data-table-wrap">
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>CLASS</th>
                      <th>SECTION</th>
                      <th style={{ textAlign: 'center', width: 100 }}>
                        <div>INCLUDE</div>
                        <div style={{ marginTop: 3 }}>
                          <input type="checkbox"
                            checked={sectionRows.length > 0 && sectionRows.every(r => r.included)}
                            onChange={e => setSectionRows(rows => rows.map(r => ({ ...r, included: e.target.checked })))}
                            style={{ width: 14, height: 14, cursor: 'pointer' }} />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionRows.length === 0 ? (
                      <tr><td colSpan={3} style={{ textAlign: 'center', padding: 20, color: '#94a3b8' }}>
                        <Loader size={14} className="spin-anim" style={{ display: 'inline-block' }} /> Loading…
                      </td></tr>
                    ) : sectionRows.map((r, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 500 }}>{r.class_name}</td>
                        <td style={{ color: r.section_name ? '#1e293b' : '#94a3b8' }}>{r.section_name || '—'}</td>
                        <td style={{ textAlign: 'center' }}>
                          <input type="checkbox" checked={!!r.included}
                            onChange={e => setSectionRows(rows => rows.map((rr, ii) => ii === i ? { ...rr, included: e.target.checked } : rr))}
                            style={{ width: 14, height: 14, cursor: 'pointer' }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="form-btn-row">
            <button type="button" className="btn btn-success"
              onClick={() => { setShowForm(false); setEditRow(null); setForm(emptyForm); setSectionRows([]); }}>
              Back To List
            </button>
            <Button type="button" variant="outline"
              onClick={() => { setForm(emptyForm); setSectionRows(rows => rows.map(r => ({ ...r, included: false }))); }}>
              Reset
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? <><Loader size={13} className="spin-anim" /> Saving…</> : 'Save'}
            </Button>
          </div>
        </form>
      </div>
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
        <TableControls
          addButtonLabel="+ Assign HOD"
          onAddClick={handleAdd}
          searchValue={search} onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries} onEntriesChange={n => { setEntries(n); setPage(1); }}
          data={filtered} columns={columns} title="HOD_Assignments"
        />
        <DataTable columns={columns} rows={paginated}
          onEdit={handleEdit} onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={totalPages > 1 ? { current: page, total: totalPages, perPage: entries, onChange: setPage } : null} />
      </div>
      <ConfirmModal isOpen={confirm.show} onClose={() => setConfirm({ show: false })}
        onConfirm={confirm.onConfirm} title={confirm.title} message={confirm.message}
        type={confirm.type} confirmLabel={confirm.confirmLabel} />
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TAB 3 — COORDINATOR / INCHARGE
// ════════════════════════════════════════════════════════════════════════════

const CoordinatorTab = () => {
  const { classes, teachers } = useSchedule();

  const [showForm, setShowForm] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });
  const [selTeacher, setSelTeacher] = useState('');
  const [sectionRows, setSectionRows] = useState([]);

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/assign-roles/coordinators`, { headers: authH() });
      if (res.ok) setList(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  // FIX 3: Load ALL class+section from backend when teacher selected
  const loadSectionRows = async (editData = null) => {
    const rows = await fetchAllClassSections(classes);
    if (editData) {
      const includedPairs = (editData.sections || []).map(s => `${String(s.class_id)}_${String(s.section_id || '')}`);
      rows.forEach(r => { r.included = includedPairs.includes(`${String(r.class_id)}_${String(r.section_id || '')}`); });
    } else {
      rows.forEach(r => { r.included = false; });
    }
    // Add class_year, semester, batch columns from classes context
    rows.forEach(r => {
      const cls = (classes || []).find(c => String(c.id) === r.class_id);
      r.class_year = cls?.academic_year_name || '—';
      r.semester = cls?.start_month || '—';
      r.batch = cls?.name || '—';
    });
    setSectionRows(rows);
  };

  const teacherOptions = useMemo(() =>
    (teachers || []).map(t => ({
      value: String(t.id),
      label: [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(' ') || t.name || '—'
    })), [teachers]);

  const handleAdd = async () => {
    setSelTeacher(''); setEditRow(null); setSectionRows([]);
    setShowForm(true);
  };

  const handleEdit = async (row) => {
    setSelTeacher(String(row.teacher_id));
    setEditRow(row);
    await loadSectionRows(row);
    setShowForm(true);
  };

  // When teacher changes in form — reload rows
  const handleTeacherChange = async (val) => {
    setSelTeacher(val);
    if (val) await loadSectionRows(null); // always clear checkboxes when teacher changes
    else setSectionRows([]);
  };

  const handleDelete = (row) => {
    setConfirm({
      show: true, type: 'danger', title: 'Remove Coordinator',
      message: `Remove coordinator ${row.teacher_name}?`,
      confirmLabel: 'Delete Now',
      onConfirm: async () => {
        await fetch(`${API_URL}/api/assign-roles/coordinators/${row.id}`, { method: 'DELETE', headers: authH() });
        fetchList(); setConfirm({ show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selTeacher)
      return setAlert({ show: true, title: 'Required', message: 'Teacher is required.', type: 'danger', onClose: () => setAlert({ show: false }) });

    setSaving(true);
    try {
      const payload = {
        teacher_id: selTeacher,
        sections: sectionRows.filter(r => r.included).map(r => ({ class_id: r.class_id, section_id: r.section_id }))
      };
      const method = editRow ? 'PUT' : 'POST';
      const url = editRow
        ? `${API_URL}/api/assign-roles/coordinators/${editRow.id}`
        : `${API_URL}/api/assign-roles/coordinators`;
      const res = await fetch(url, { method, headers: jsonH(), body: JSON.stringify(payload) });
      if (res.ok) {
        window.dispatchEvent(new Event('erp_data_changed'));
        await fetchList();
        setShowForm(false); setEditRow(null); setSelTeacher(''); setSectionRows([]);
        setAlert({ show: true, title: 'Saved', message: 'Coordinator assigned.', type: 'success', onClose: () => setAlert({ show: false }) });
      } else {
        const err = await res.json();
        setAlert({ show: true, title: 'Error', message: err.error || 'Save failed', type: 'danger', onClose: () => setAlert({ show: false }) });
      }
    } catch (e) {
      setAlert({ show: true, title: 'Error', message: e.message, type: 'danger', onClose: () => setAlert({ show: false }) });
    } finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return list.filter(r => (r.teacher_name || '').toLowerCase().includes(q));
  }, [list, search]);

  const totalPages = Math.ceil(filtered.length / entries);
  const paginated = entries === 999999 ? filtered : filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: 'sno', label: 'S.NO.', align: 'center', width: 55, render: (_, i) => (page - 1) * entries + i + 1 },
    { key: 'teacher_name', label: 'TEACHER' },
    {
      key: 'sections', label: 'CLASS/SECTION',
      render: r => (r.sections || []).length > 0
        ? (r.sections || []).map(s => `${s.class_name}${s.section_name ? '-' + s.section_name : ''}`).join(', ')
        : '—'
    },
  ];

  if (showForm) return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ gap: 15, marginBottom: 16 }}>
            <div className="form-group" style={{ flex: 1, maxWidth: 300 }}>
              <label>Teacher <span className="req">*</span></label>
              <SearchableSelect
                value={selTeacher}
                options={teacherOptions}
                placeholder="Select Teacher"
                onChange={handleTeacherChange}
              />
            </div>
          </div>

          {/* FIX 3: Show ALL classes from backend, not just from assignedSections */}
          {selTeacher && sectionRows.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 12, color: '#475569', marginBottom: 8, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Select Class / Section
              </div>
              <div className="data-table-wrap">
                <div className="data-table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>CLASS</th>
                        <th>SECTION</th>
                        <th style={{ width: 120 }}>CLASS YEAR</th>
                        <th style={{ width: 120 }}>SEMESTER</th>
                        <th style={{ width: 100 }}>BATCH</th>
                        <th style={{ textAlign: 'center', width: 90 }}>
                          <div>INCLUDE</div>
                          <div style={{ marginTop: 3 }}>
                            <input type="checkbox"
                              checked={sectionRows.length > 0 && sectionRows.every(r => r.included)}
                              onChange={e => setSectionRows(rows => rows.map(r => ({ ...r, included: e.target.checked })))}
                              style={{ width: 14, height: 14, cursor: 'pointer' }} />
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectionRows.map((r, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 500 }}>{r.class_name}</td>
                          <td style={{ color: r.section_name ? '#1e293b' : '#94a3b8' }}>{r.section_name || '—'}</td>
                          <td style={{ fontSize: 12, color: '#64748b' }}>{r.class_year}</td>
                          <td style={{ fontSize: 12, color: '#64748b' }}>{r.semester}</td>
                          <td style={{ fontSize: 12, color: '#64748b' }}>{r.batch}</td>
                          <td style={{ textAlign: 'center' }}>
                            <input type="checkbox" checked={!!r.included}
                              onChange={e => setSectionRows(rows => rows.map((rr, ii) => ii === i ? { ...rr, included: e.target.checked } : rr))}
                              style={{ width: 14, height: 14, cursor: 'pointer' }} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {selTeacher && sectionRows.length === 0 && (
            <div style={{ padding: 16, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, color: '#94a3b8', fontSize: 13, marginBottom: 16 }}>
              <Loader size={13} className="spin-anim" style={{ display: 'inline-block', marginRight: 6 }} />
              Loading class list…
            </div>
          )}

          <div className="form-btn-row">
            <button type="button" className="btn btn-success"
              onClick={() => { setShowForm(false); setEditRow(null); setSelTeacher(''); setSectionRows([]); }}>
              Back To List
            </button>
            <Button type="button" variant="outline"
              onClick={() => { setSelTeacher(''); setSectionRows([]); }}>
              Reset
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? <><Loader size={13} className="spin-anim" /> Saving…</> : 'Save'}
            </Button>
          </div>
        </form>
      </div>
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
        <TableControls
          addButtonLabel="+ New Coordinator"
          onAddClick={handleAdd}
          searchValue={search} onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries} onEntriesChange={n => { setEntries(n); setPage(1); }}
          data={filtered} columns={columns} title="Coordinator_Assignments"
        />
        <DataTable columns={columns} rows={paginated}
          onEdit={handleEdit} onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={totalPages > 1 ? { current: page, total: totalPages, perPage: entries, onChange: setPage } : null} />
      </div>
      <ConfirmModal isOpen={confirm.show} onClose={() => setConfirm({ show: false })}
        onConfirm={confirm.onConfirm} title={confirm.title} message={confirm.message}
        type={confirm.type} confirmLabel={confirm.confirmLabel} />
      <AlertModal {...alert} show={alert.show} onClose={alert.onClose} />
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ════════════════════════════════════════════════════════════════════════════

const AssignRolePage = () => {
  const location = useLocation();
  const path = location.pathname;
  if (path.includes('/hod')) return <AssignHODTab />;
  if (path.includes('/coordinator')) return <CoordinatorTab />;
  return <AssignClassTeacherTab />;
};

export default AssignRolePage;