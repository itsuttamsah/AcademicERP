import React, { useState, useMemo, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';

const Shift = () => {
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchShifts = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/exam-shifts');
      window.dispatchEvent(new Event('erp_data_changed'));
      setShifts(data || []);
    } catch (err) {
      console.error("Failed to fetch shifts", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
  }, []);

  const emptyForm = {
    name: '',
    start_time: '',
    end_time: '',
    order_no: shifts.length + 1,
    description: '',
    is_active: true
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return shifts.filter(item => 
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [shifts, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    setForm({ ...emptyForm, order_no: shifts.length + 1 });
    setEditingId(null);
    setView('form');
  };

  const handleEdit = (row) => {
    setForm({
      ...row,
      is_active: !!row.is_active
    });
    setEditingId(row.id);
    setView('form');
  };

  const handleDelete = (row) => {
    setModal({
      show: true,
      title: 'Delete Shift',
      message: `Are you sure you want to delete "${row.name}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/exam-shifts/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setShifts(shifts.filter(t => t.id !== row.id));
        } catch (err) {
          console.error("Failed to delete shift", err);
          await alertDialog(`Failed to delete: ${err.message}`, { type: "danger" });
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { await alertDialog("Name is required", { type: "warning" }); return; }

    try {
      if (editingId) {
        await apiClient.put(`/api/exam-shifts/${editingId}`, form);
      } else {
        await apiClient.post('/api/exam-shifts', form);
      }

      window.dispatchEvent(new Event('erp_data_changed'));
      fetchShifts();
      setView('list');
      setForm(emptyForm);
    } catch (err) {
      console.error("Failed to save shift", err);
      await alertDialog(`Failed to save shift: ${err.message}`, { type: "danger" });
    }
  };

  const columns = [
    { key: 'order_no', label: 'ORDER NO.', width: 100, align: 'center' },
    { key: 'name', label: 'NAME', width: 250 },
    { key: 'start_time', label: 'START TIME', width: 150 },
    { key: 'end_time', label: 'END TIME', width: 150 },
    { key: 'description', label: 'DESCRIPTION' },
  ];

  if (view === 'form') {
    return (
      <div className="card" style={{ padding: '20px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: '2' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Name <span style={{color: 'red'}}>*</span></label>
              <input 
                type="text" 
                value={form.name} 
                onChange={e => setForm({ ...form, name: e.target.value })} 
                placeholder="e.g. Morning Shift"
                className="form-control"
                required 
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Order No</label>
              <input 
                type="number" 
                value={form.order_no} 
                onChange={e => setForm({ ...form, order_no: e.target.value })} 
                className="form-control"
              />
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Start Time</label>
              <input 
                type="time" 
                value={form.start_time} 
                onChange={e => setForm({ ...form, start_time: e.target.value })} 
                className="form-control"
              />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>End Time</label>
              <input 
                type="time" 
                value={form.end_time} 
                onChange={e => setForm({ ...form, end_time: e.target.value })} 
                className="form-control"
              />
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '30px' }}>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Description</label>
              <input 
                type="text"
                value={form.description} 
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Shift details..."
                className="form-control"
              />
            </div>
          </div>

          <div className="form-btn-row" style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="btn btn-success" onClick={() => setView('list')}>Back To List</button>
            <Button type="button" variant="outline" onClick={() => setForm({ ...emptyForm, order_no: shifts.length + 1 })}>Reset</Button>
            <Button type="submit" variant="primary">Save</Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <TableControls
        searchValue={search}
        onSearchChange={setSearch}
        showEntries={entries}
        onEntriesChange={setEntries}
        onAddClick={handleAdd}
        addButtonLabel="+ Add Shift"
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
        isOpen={modal.show}
        title={modal.title}
        message={modal.message}
        onConfirm={modal.action}
        onClose={() => setModal({ ...modal, show: false })}
      />
    </>
  );
};

export default Shift;
