import React, { useState, useMemo, useEffect } from 'react';
import usePageRefresh from '@/hooks/usePageRefresh';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import { Plus, Trash2 } from 'lucide-react';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';

const ParentGroupTab = () => {
  const { activeYear } = useSchedule();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingIndex, setEditingIndex] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [parentGroups, setParentGroups] = useState([]);
  const [groupOptions, setGroupOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [pData, gData] = await Promise.all([
        apiClient.get(`/api/parent-exam-groups?academic_year=${activeYear}`).catch(() => []),
        apiClient.get(`/api/exam-type-groups?academic_year=${activeYear}`).catch(() => [])
      ]);
      setParentGroups(pData || []);
      setGroupOptions((gData || []).map(g => ({ value: g.id, label: g.name })));
    } catch (err) {
      console.error("Failed to fetch parent group data", err);
    } finally {
      setLoading(false);
    }
  };

  usePageRefresh(fetchData, [activeYear]);

  const emptyForm = {
    name: '',
    display_name: '',
    result_date: '',
    result_time: '',
    order_no: '0',
    display_year_bs: '2081',
    display_year_ad: '2024',
    rows: [{ exam_group_id: '', per_percent: '', display_name: '', calc_attendance: false }]
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return parentGroups.filter(item => 
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.display_name || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [parentGroups, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    const nextOrder = Math.max(0, ...parentGroups.map(c => parseInt(c.order_no) || 0)) + 1;
    setForm({ ...emptyForm, order_no: String(nextOrder) });
    setEditingIndex(null);
    setView('form');
  };

  const handleEdit = (row) => {
    setForm({
      ...row,
      rows: row.rows && row.rows.length > 0 ? row.rows : emptyForm.rows
    });
    setEditingIndex(row.id);
    setView('form');
  };

  const handleDelete = (row) => {
    setModal({
      show: true,
      title: 'Delete Parent Exam Group',
      message: `Are you sure you want to delete "${row.name}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/parent-exam-groups/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setParentGroups(parentGroups.filter(p => p.id !== row.id));
        } catch (err) {
          console.error("Failed to delete parent group", err);
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      await alertDialog("Name is required", { type: "warning" });
      return;
    }

    try {
      if (editingIndex) {
        await apiClient.put(`/api/parent-exam-groups/${editingIndex}`, { ...form, academic_year: activeYear });
      } else {
        await apiClient.post('/api/parent-exam-groups', { ...form, academic_year: activeYear });
      }
      window.dispatchEvent(new Event('erp_data_changed'));
      fetchData();
      setView('list');
      setForm(emptyForm);
    } catch (err) {
      console.error("Failed to save parent group", err);
      await alertDialog(`Failed to save: ${err.message}`, { type: "danger" });
    }
  };

  const updateInnerRow = (idx, field, val) => {
    const newRows = [...form.rows];
    newRows[idx] = { ...newRows[idx], [field]: val };
    setForm({ ...form, rows: newRows });
  };

  const addInnerRow = (idx) => {
    const newRows = [...form.rows];
    newRows.splice(idx + 1, 0, { exam_group_id: '', per_percent: '', display_name: '', calc_attendance: false });
    setForm({ ...form, rows: newRows });
  };

  const removeInnerRow = (idx) => {
    if (form.rows.length <= 1) return;
    setForm({ ...form, rows: form.rows.filter((_, i) => i !== idx) });
  };

  const columns = [
    { key: 'sno', label: 'S.NO.', align: 'center', width: 60, render: (_, idx) => idx + 1 },
    { key: 'name', label: 'NAME', width: 250 },
    { key: 'display_name', label: 'DISPLAY NAME', width: 250 },
    { key: 'result_date', label: 'RESULT DATE', width: 120 },
    { key: 'result_time', label: 'RESULT TIME', width: 100 },
    { 
      key: 'display_year_bs', 
      label: 'DISPLAY YEAR',
      width: 120,
      render: row => (
        <div style={{ fontSize: '12px', lineHeight: '1.4' }}>
          <div>{row.display_year_ad} (AD)</div>
          <div>{row.display_year_bs} (BS)</div>
        </div>
      )
    },
  ];

  if (view === 'form') {
    return (
      <div className="card" style={{ padding: '20px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <form onSubmit={handleSave}>
          {/* Row 1: Name, Display Name */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Name</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Name</label>
              <input type="text" value={form.display_name} onChange={e => setForm({ ...form, display_name: e.target.value })} className="form-control" />
            </div>
          </div>

          {/* Row 2: Result Date, Result Time, Order No, Years */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '30px' }}>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Date</label>
              <NepaliDatePicker value={form.result_date} onChange={val => setForm({ ...form, result_date: val })} />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Time</label>
              <input type="time" value={form.result_time} onChange={e => setForm({ ...form, result_time: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ width: '120px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Order No.</label>
              <input type="number" value={form.order_no} onChange={e => setForm({ ...form, order_no: e.target.value })} className="form-control" />
            </div>
            <div style={{ flex: 1 }}></div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Year(BS)</label>
              <input type="text" value={form.display_year_bs} onChange={e => setForm({ ...form, display_year_bs: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Year(AD)</label>
              <input type="text" value={form.display_year_ad} onChange={e => setForm({ ...form, display_year_ad: e.target.value })} className="form-control" />
            </div>
          </div>

          {/* Inner Table: Parent Group Weightage */}
          <div className="data-table-wrap" style={{ margin: '0 0 30px', overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
            <table className="data-table" style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', border: 'none' }}>
              <thead>
                <tr>
                  <th style={{ width: '50px', textAlign: 'center' }}>S.NO.</th>
                  <th style={{ width: '35%', textAlign: 'left' }}>EXAM TYPE GROUP</th>
                  <th style={{ width: '15%', textAlign: 'center' }}>PER %</th>
                  <th style={{ width: '35%', textAlign: 'left' }}>DISPLAY NAME</th>
                  <th style={{ width: '150px', textAlign: 'center' }}>CALCULATE ATTENDANCE</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {form.rows.map((row, idx) => (
                  <tr key={idx}>
                    <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td>
                      <SearchableSelect
                        options={groupOptions}
                        value={row.exam_group_id}
                        onChange={val => updateInnerRow(idx, 'exam_group_id', val)}
                        placeholder="-- Select --"
                        menuPortalTarget={document.body}
                      />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input type="number" value={row.per_percent} onChange={e => updateInnerRow(idx, 'per_percent', e.target.value)} style={{ padding: '6px', width: '100%', textAlign: 'center', border: '1px solid #d1d5db', borderRadius: '4px' }} />
                    </td>
                    <td>
                      <input type="text" value={row.display_name} onChange={e => updateInnerRow(idx, 'display_name', e.target.value)} style={{ padding: '6px', width: '100%', border: '1px solid #d1d5db', borderRadius: '4px' }} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input type="checkbox" checked={row.calc_attendance} onChange={e => updateInnerRow(idx, 'calc_attendance', e.target.checked)} style={{ width: '16px', height: '16px' }} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                        <button type="button" onClick={() => addInnerRow(idx)} style={{ color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer' }}>
                          <Plus size={18} />
                        </button>
                        <button type="button" onClick={() => removeInnerRow(idx)} disabled={form.rows.length <= 1} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', opacity: form.rows.length <= 1 ? 0.5 : 1 }}>
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="form-btn-row" style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
            <button type="button" className="btn btn-success" onClick={() => setView('list')} style={{ background: '#10b981', border: 'none' }}>Back To List</button>
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
            <Button type="submit" variant="primary" style={{ background: 'var(--primary)', border: 'none' }}>Save</Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <TableControls
        addButtonLabel="+ Add Parent Group"
        onAddClick={handleAdd}
        searchValue={search}
        onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
        showEntries={entries}
        onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
      />
      <DataTable
        columns={columns}
        rows={displayedRows}
        onEdit={handleEdit}
        onDelete={handleDelete}
        totalCount={filtered.length}
        pagination={{
          current: currentPage,
          total: Math.ceil(filtered.length / entries),
          perPage: entries,
          onChange: setCurrentPage
        }}
      />
      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        onConfirm={modal.action}
        title={modal.title}
        message={modal.message}
        type="danger"
        confirmLabel="Delete"
        cancelLabel="Cancel"
      />
    </>
  );
};

export default ParentGroupTab;
