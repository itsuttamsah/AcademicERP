import React, { useState, useMemo, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import AlertModal from '@/components/AlertModal';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';
const Grade = () => {
  const { classes } = useSchedule();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [alertMsg, setAlertMsg] = useState({ show: false, type: 'success', message: '' });
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchGrades = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/grades');
      setGrades(data || []);
    } catch (err) {
      console.error("Failed to fetch grades", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGrades();
  }, []);

  const emptyForm = {
    class_id: '',
    name: '',
    description: '',
    min_percent: 0,
    max_percent: 0,
    grade_point: 0,
    subject_type: 'Major',
    is_active: true
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return grades.filter(item =>
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [grades, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    setForm(emptyForm);
    setEditingId(null);
    setView('form');
  };

  const handleEdit = (row: any) => {
    setForm({
      ...row,
      class_id: row.class_id || ''
    });
    setEditingId(row.id);
    setView('form');
  };

  const handleDelete = (row: any) => {
    setModal({
      show: true,
      title: 'Delete Grade',
      message: `Are you sure you want to delete "${row.name}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/grades/${row.id}`);
          setGrades(grades.filter(t => t.id !== row.id));
          setAlertMsg({ show: true, type: 'success', message: 'Grade deleted successfully!' });
        } catch (err: any) {
          console.error("Failed to delete grade", err);
          setAlertMsg({ show: true, type: 'error', message: err.message || 'Failed to delete grade.' });
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { 
       setAlertMsg({ show: true, type: 'error', message: 'Name is required' });
       return; 
    }

    try {
      const payload: any = { ...form };
      if (payload.class_id === '') payload.class_id = null;

      if (editingId) {
        await apiClient.put(`/api/grades/${editingId}`, payload);
      } else {
        await apiClient.post('/api/grades', payload);
      }

      fetchGrades();
      setView('list');
      setForm(emptyForm);
      setAlertMsg({ show: true, type: 'success', message: `Grade ${editingId ? 'updated' : 'created'} successfully!` });
    } catch (err: any) {
      console.error("Failed to save grade", err);
      setAlertMsg({ show: true, type: 'error', message: err.message || 'Failed to save grade.' });
    }
  };

  const columns = [
    { key: 'name', label: 'NAME', width: 150 },
    { key: 'description', label: 'DESCRIPTION', width: 250 },
    { key: 'min_percent', label: 'MIN PER.', align: 'center', width: 100 },
    { key: 'max_percent', label: 'MAX PER.', align: 'center', width: 100 },
    { key: 'grade_point', label: 'GRADE POINT', align: 'center', width: 120 },
    {
      key: 'class_name',
      label: 'CLASS',
      width: 150,
      render: (row: any) => row.class_name || 'All Classes'
    }
  ];

  if (view === 'form') {
    return (
      <div className="form-section animate-fadeIn" style={{ background: '#fff', padding: '16px 20px 0 20px', borderRadius: '8px' }}>
        <form onSubmit={handleSave}>
          {/* Row 1: Class, Name, Description */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ width: '160px', flexShrink: 0 }}>
              <label>Class</label>
              <select value={form.class_id} onChange={e => setForm({ ...form, class_id: e.target.value })}>
                <option value="">All Classes</option>
                {classes.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name || c.class_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ width: '200px', flexShrink: 0 }}>
              <label>Name</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Description</label>
              <textarea
                rows={1}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                style={{ width: '100%', resize: 'vertical' }}
              />
            </div>
          </div>

          {/* Row 2: Min %, Max %, Grade Point, Subject Type */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ width: '160px' }}>
              <label>Minimum Percentage</label>
              <input type="number" step="0.01" value={form.min_percent} onChange={e => setForm({ ...form, min_percent: e.target.value })} />
            </div>
            <div className="form-group" style={{ width: '160px' }}>
              <label>Maximum Percentage</label>
              <input type="number" step="0.01" value={form.max_percent} onChange={e => setForm({ ...form, max_percent: e.target.value })} />
            </div>
            <div className="form-group" style={{ width: '160px' }}>
              <label>Grade Point</label>
              <input type="number" step="0.01" value={form.grade_point} onChange={e => setForm({ ...form, grade_point: e.target.value })} />
            </div>
            <div className="form-group" style={{ display: 'flex', flexDirection: 'column' }}>
              <label>Subject Type</label>
              <div style={{ display: 'flex', gap: '16px', height: '36px', alignItems: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px' }}>
                  <input
                    type="radio"
                    name="subject_type"
                    value="Major"
                    checked={form.subject_type === 'Major'}
                    onChange={e => setForm({ ...form, subject_type: e.target.value })}
                    style={{ accentColor: '#0891b2' }}
                  /> Major
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px' }}>
                  <input
                    type="radio"
                    name="subject_type"
                    value="Minor"
                    checked={form.subject_type === 'Minor'}
                    onChange={e => setForm({ ...form, subject_type: e.target.value })}
                    style={{ accentColor: '#0891b2' }}
                  /> Minor
                </label>
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div className="form-btn-row">
            <button type="button" className="btn btn-success" onClick={() => setView('list')}>Back to List</button>
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
            <Button type="submit" variant="primary">{editingId ? 'Update' : 'Save'}</Button>
          </div>
        </form>

        <AlertModal
          show={alertMsg.show}
          type={alertMsg.type}
          message={alertMsg.message}
          onConfirm={() => setAlertMsg({ ...alertMsg, show: false })}
          onClose={() => setAlertMsg({ ...alertMsg, show: false })}
          showCancel={false}
        />
      </div>
    );
  }

  return (
    <div className="tab-content animate-fadeIn" style={{ padding: '5px 20px 0 20px' }}>
      <TableControls
        searchValue={search}
        onSearchChange={setSearch}
        showEntries={entries}
        onEntriesChange={setEntries}
        onAddClick={handleAdd}
        addButtonLabel="+ Add Grade"
        data={filtered}
        columns={columns}
        title="Grade_List"
      />

      <DataTable
        columns={columns}
        rows={displayedRows}
        onEdit={handleEdit}
        onDelete={handleDelete}
        loading={loading}
        pagination={{
          current: currentPage,
          total: Math.ceil(filtered.length / entries),
          perPage: entries,
          onChange: setCurrentPage
        }}
      />

      <ConfirmModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.action}
        onCancel={() => setModal({ ...modal, show: false })}
      />

      <AlertModal
        show={alertMsg.show}
        type={alertMsg.type}
        message={alertMsg.message}
        onConfirm={() => setAlertMsg({ ...alertMsg, show: false })}
        onClose={() => setAlertMsg({ ...alertMsg, show: false })}
        showCancel={false}
      />
    </div>
  );
};

export default Grade;
