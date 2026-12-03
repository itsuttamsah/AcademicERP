import React, { useState, useMemo, useEffect } from 'react';
import usePageRefresh from '@/hooks/usePageRefresh';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';

const ReExamTypeTab = () => {
  const { activeYear } = useSchedule();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingIndex, setEditingIndex] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [reExams, setReExams] = useState([]);
  const [examTypeOptions, setExamTypeOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rData, eData] = await Promise.all([
        apiClient.get(`/api/re-exam-types?academic_year=${activeYear}`).catch(() => []),
        apiClient.get(`/api/exam-types?academic_year=${activeYear}`).catch(() => [])
      ]);
      setReExams(rData || []);
      setExamTypeOptions((eData || []).map(t => ({ value: t.id, label: t.display_name || t.name })));
    } catch (err) {
      console.error("Failed to fetch re-exam data", err);
    } finally {
      setLoading(false);
    }
  };

  usePageRefresh(fetchData, [activeYear]);

  const emptyForm = {
    name: '',
    display_name: '',
    order_no: '0',
    for_exam_id: '',
    result_date: '',
    result_time: '',
    classwise_result: false,
    is_active: true,
    teacher_deadline_date: '',
    teacher_deadline_time: '',
    admin_deadline_date: '',
    admin_deadline_time: '',
    for_online_exam: false,
    display_year_bs: '2081',
    display_year_ad: '2024'
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return reExams.filter(item => 
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.display_name || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [reExams, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    const nextOrder = Math.max(0, ...reExams.map(c => parseInt(c.order_no) || 0)) + 1;
    setForm({ ...emptyForm, order_no: String(nextOrder) });
    setEditingIndex(null);
    setView('form');
  };

  const handleEdit = (row) => {
    setForm({
      ...row,
      classwise_result: !!row.classwise_result,
      is_active: !!row.is_active,
      for_online_exam: !!row.for_online_exam
    });
    setEditingIndex(row.id);
    setView('form');
  };

  const handleDelete = (row) => {
    setModal({
      show: true,
      title: 'Delete Re-Exam Type',
      message: `Are you sure you want to delete "${row.name}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/re-exam-types/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setReExams(reExams.filter(r => r.id !== row.id));
        } catch (err) {
          console.error("Failed to delete re-exam", err);
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      await alertDialog("Exam Name is required", { type: "warning" });
      return;
    }

    try {
      if (editingIndex) {
        await apiClient.put(`/api/re-exam-types/${editingIndex}`, { ...form, academic_year: activeYear });
      } else {
        await apiClient.post('/api/re-exam-types', { ...form, academic_year: activeYear });
      }
      window.dispatchEvent(new Event('erp_data_changed'));
      fetchData();
      setView('list');
      setForm(emptyForm);
    } catch (err) {
      console.error("Failed to save re-exam type", err);
      await alertDialog(`Failed to save: ${err.message}`, { type: "danger" });
    }
  };

  const columns = [
    { key: 'order_no', label: 'ORDERNO.', align: 'center', width: 90 },
    { 
      key: 'for_exam_id', 
      label: 'FOR EXAM', 
      width: 150,
      render: row => examTypeOptions.find(o => o.value === row.for_exam_id)?.label || 'All'
    },
    { key: 'name', label: 'NAME', width: 200 },
    { key: 'display_name', label: 'DISPLAY NAME', width: 200 },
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
    { 
      key: 'is_active', 
      label: 'IS ACTIVE', 
      align: 'center',
      width: 100,
      render: row => row.is_active ? 'Yes' : 'No'
    },
  ];

  if (view === 'form') {
    return (
      <div className="card" style={{ padding: '20px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <form onSubmit={handleSave}>
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Name</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Name</label>
              <input type="text" value={form.display_name} onChange={e => setForm({ ...form, display_name: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ width: '200px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Order No.</label>
              <input type="number" value={form.order_no} onChange={e => setForm({ ...form, order_no: e.target.value })} className="form-control" />
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>For Exam</label>
              <SearchableSelect
                options={examTypeOptions}
                value={form.for_exam_id}
                onChange={val => setForm({ ...form, for_exam_id: val })}
                placeholder="-- Select --"
              />
            </div>
            <div className="form-group" style={{ width: '250px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Date</label>
              <NepaliDatePicker value={form.result_date} onChange={val => setForm({ ...form, result_date: val })} />
            </div>
            <div className="form-group" style={{ width: '180px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Time</label>
              <input type="time" value={form.result_time} onChange={e => setForm({ ...form, result_time: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                <input type="checkbox" checked={form.classwise_result} onChange={e => setForm({ ...form, classwise_result: e.target.checked })} style={{ width: '16px', height: '16px' }} />
                <span style={{ fontSize: '13px', color: '#1f2937', fontWeight: 'bold' }}>For Classwise Result Publish Date</span>
              </label>
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '15px', marginBottom: '20px' }}>
            <div className="form-group" style={{ width: '250px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>MarkSubmit Deadline Date For Teacher</label>
              <NepaliDatePicker value={form.teacher_deadline_date} onChange={val => setForm({ ...form, teacher_deadline_date: val })} />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Time</label>
              <input type="time" value={form.teacher_deadline_time} onChange={e => setForm({ ...form, teacher_deadline_time: e.target.value })} className="form-control" />
            </div>
            <div style={{ flex: 1 }}></div>
            <div className="form-group" style={{ width: '250px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>MarkSubmit Deadline Date For Admin</label>
              <NepaliDatePicker value={form.admin_deadline_date} onChange={val => setForm({ ...form, admin_deadline_date: val })} />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Time</label>
              <input type="time" value={form.admin_deadline_time} onChange={e => setForm({ ...form, admin_deadline_time: e.target.value })} className="form-control" />
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '30px', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                <input type="checkbox" checked={form.for_online_exam} onChange={e => setForm({ ...form, for_online_exam: e.target.checked })} style={{ width: '16px', height: '16px' }} />
                <span style={{ fontSize: '13px', color: '#1f2937', fontWeight: 'bold' }}>For Online Exam</span>
              </label>
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px', marginLeft: '20px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} style={{ width: '16px', height: '16px' }} />
                <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#111' }}>IsActive</span>
              </label>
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

          <div className="form-btn-row" style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
            <button type="button" className="btn btn-success" onClick={() => setView('list')} style={{ background: '#10b981', border: 'none' }}>Back to List</button>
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
        addButtonLabel="+ Add Re-Exam Type"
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

export default ReExamTypeTab;
