import React, { useState, useMemo, useEffect } from 'react';
import usePageRefresh from '@/hooks/usePageRefresh';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import ConfirmModal from '@/components/ConfirmModal';
import { alertDialog } from '@/components/ConfirmDialog';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';

const ExamTypeTab = () => {
  const { activeYear } = useSchedule();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingIndex, setEditingIndex] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [examTypes, setExamTypes] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchExamTypes = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear}`);
      window.dispatchEvent(new Event('erp_data_changed'));
      setExamTypes(data || []);
    } catch (err) {
      console.error("Failed to fetch exam types", err);
    } finally {
      setLoading(false);
    }
  };

  usePageRefresh(fetchExamTypes, [activeYear]);

  const emptyForm = {
    name: '',
    display_name: '',
    order_no: '',
    result_date: '',
    result_time: '',
    classwise_result: false,
    is_active: true,
    display_year_bs: '2081',
    display_year_ad: '2024',
    teacher_deadline_date: '',
    teacher_deadline_time: '',
    admin_deadline_date: '',
    admin_deadline_time: '',
    for_pre_student: false,
    for_online_exam: false
  };

  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => {
    return examTypes.filter(item => 
      (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.display_name || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [examTypes, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const handleAdd = () => {
    const nextOrder = Math.max(0, ...examTypes.map(c => parseInt(c.order_no) || 0)) + 1;
    setForm({ ...emptyForm, order_no: String(nextOrder) });
    setEditingIndex(null);
    setView('form');
  };

  const handleEdit = (row) => {
    setForm({
      ...row,
      classwise_result: !!row.classwise_result,
      is_active: !!row.is_active,
      for_pre_student: !!row.for_pre_student,
      for_online_exam: !!row.for_online_exam
    });
    setEditingIndex(row.id);
    setView('form');
  };

  const handleDelete = (row) => {
    setModal({
      show: true,
      title: 'Delete Exam Type',
      message: `Are you sure you want to delete "${row.name}"?`,
      action: async () => {
        try {
          await apiClient.delete(`/api/exam-types/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setExamTypes(examTypes.filter(t => t.id !== row.id));
        } catch (err) {
          console.error("Failed to delete exam type", err);
          setModal(prev => ({
            ...prev,
            show: true,
            title: 'Delete Failed',
            message: err.message || 'Failed to delete exam type.'
          }));
        }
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
        await apiClient.put(`/api/exam-types/${editingIndex}`, { ...form, academic_year: activeYear });
      } else {
        await apiClient.post('/api/exam-types', { ...form, academic_year: activeYear });
      }
      window.dispatchEvent(new Event('erp_data_changed'));
      fetchExamTypes();
      setView('list');
      setForm(emptyForm);
    } catch (err) {
      console.error("Failed to save exam type", err);
      await alertDialog(`Failed to save: ${err.message}`, { type: "danger" });
    }
  };

  const handlePublish = async (row) => {
    if (row.is_marks_published) return;
    
    setModal({
      show: true,
      title: 'Publish Marks',
      message: `Are you sure you want to publish marks for "${row.name}"? Once published, you can proceed with year closing and promotions.`,
      action: async () => {
        try {
          await apiClient.post(`/api/exam-types/${row.id}/publish`);
          window.dispatchEvent(new Event('erp_data_changed'));
          fetchExamTypes();
        } catch (err) {
          console.error("Failed to publish marks", err);
        }
        setModal({ ...modal, show: false });
      }
    });
  };

  const columns = [
    { key: 'order_no', label: 'ORDER NO.', align: 'center', width: 90 },
    { key: 'name', label: 'NAME', width: 250 },
    { key: 'display_name', label: 'DISPLAY NAME', width: 250 },
    { key: 'result_date', label: 'RESULT DATE', width: 120 },
    { key: 'result_time', label: 'RESULT TIME', width: 100 },
    { 
      key: 'publish', 
      label: 'ACTION', 
      align: 'center',
      width: 120,
      render: (row) => (
        <button 
          className="btn" 
          onClick={(e) => { e.stopPropagation(); handlePublish(row); }}
          style={{ 
            padding: '4px 10px', 
            fontSize: '12px', 
            background: row.is_marks_published ? '#f0fdf4' : '#fff',
            color: row.is_marks_published ? '#16a34a' : '#475569',
            border: row.is_marks_published ? '1px solid #bbf7d0' : '1px solid #d1d5db',
            cursor: row.is_marks_published ? 'default' : 'pointer'
          }}
        >
          {row.is_marks_published ? 'Published ✓' : 'Publish Marks'}
        </button>
      )
    },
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
      <div style={{ padding: '20px' }}>
        <form onSubmit={handleSave}>
          {/* Row 1: Name, Display Name, Order No */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: '2' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Name<span style={{ color: '#ef4444', marginLeft: '2px' }}>*</span></label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ flex: '2' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Name<span style={{ color: '#ef4444', marginLeft: '2px' }}>*</span></label>
              <input type="text" value={form.display_name} onChange={e => setForm({ ...form, display_name: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ flex: '1' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Order No.</label>
              <input type="number" value={form.order_no} onChange={e => setForm({ ...form, order_no: e.target.value })} className="form-control" />
            </div>
          </div>

          {/* Row 2: Result Date, Result Time, and Checkboxes */}
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-end' }}>
            <div className="form-group" style={{ width: '180px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Date</label>
              <NepaliDatePicker value={form.result_date} onChange={val => setForm({ ...form, result_date: val })} />
            </div>
            <div className="form-group" style={{ width: '180px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Result Time</label>
              <input type="time" value={form.result_time} onChange={e => setForm({ ...form, result_time: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px', marginLeft: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                <input type="checkbox" checked={form.classwise_result} onChange={e => setForm({ ...form, classwise_result: e.target.checked })} style={{ width: '16px', height: '16px' }} />
                <span style={{ fontSize: '13px', color: '#1f2937' }}>For Classwise Result/Mark Submit Date</span>
              </label>
            </div>
            {/* Spacer to push Is Active to the right */}
            <div style={{ flex: 1 }}></div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} style={{ width: '16px', height: '16px' }} />
                <span style={{ fontSize: '13px', color: '#1f2937', fontWeight: 'bold' }}>Is Active</span>
              </label>
            </div>
          </div>

          {/* Row 3: Deadlines with middle spacer */}
          <div className="form-row" style={{ display: 'flex', gap: '15px', marginBottom: '20px' }}>
            <div className="form-group" style={{ width: '250px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>MarkSubmit Deadline Date For Teacher</label>
              <NepaliDatePicker value={form.teacher_deadline_date} onChange={val => setForm({ ...form, teacher_deadline_date: val })} />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Time</label>
              <input type="time" value={form.teacher_deadline_time} onChange={e => setForm({ ...form, teacher_deadline_time: e.target.value })} className="form-control" />
            </div>
            
            {/* Middle Spacer */}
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

          {/* Row 4: Display Year - Short and close together */}
          <div className="form-row" style={{ display: 'flex', gap: '15px', marginBottom: '20px' }}>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Year(BS)</label>
              <input type="text" value={form.display_year_bs} onChange={e => setForm({ ...form, display_year_bs: e.target.value })} className="form-control" />
            </div>
            <div className="form-group" style={{ width: '150px' }}>
              <label style={{ fontSize: '12px', fontWeight: '500', color: '#475569', marginBottom: '4px', display: 'block' }}>Display Year(AD)</label>
              <input type="text" value={form.display_year_ad} onChange={e => setForm({ ...form, display_year_ad: e.target.value })} className="form-control" />
            </div>
            <div style={{ flex: 1 }}></div>
          </div>

          {/* Row 5: Final Checkboxes with subtle top border/spacing as per design */}
          <div className="form-row" style={{ display: 'flex', gap: '100px', marginBottom: '40px', borderTop: '1px solid #f8fafc', paddingTop: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
              <input type="checkbox" checked={form.for_pre_student} onChange={e => setForm({ ...form, for_pre_student: e.target.checked })} style={{ width: '16px', height: '16px' }} />
              <span style={{ fontSize: '13px', color: '#1f2937' }}>For Pre Student</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
              <input type="checkbox" checked={form.for_online_exam} onChange={e => setForm({ ...form, for_online_exam: e.target.checked })} style={{ width: '16px', height: '16px' }} />
              <span style={{ fontSize: '13px', color: '#1f2937' }}>For Online Exam</span>
            </label>
          </div>

          {/* Footer Buttons matched to standard project classes */}
          <div className="form-btn-row" style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="btn btn-success" onClick={() => setView('list')}>Back To List</button>
            <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>Reset</Button>
            <Button type="submit" variant="primary">Save</Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <TableControls
        addButtonLabel="+ Add Exam Type"
        onAddClick={handleAdd}
        searchValue={search}
        onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
        showEntries={entries}
        onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
        data={filtered}
        columns={[
          { key: 'order_no', label: 'ORDER NO' },
          { key: 'name', label: 'NAME' },
          { key: 'display_name', label: 'DISPLAY NAME' },
          { key: 'result_date', label: 'RESULT DATE' },
          { key: 'result_time', label: 'RESULT TIME' },
          { key: 'display_year_bs', label: 'YEAR (BS)' },
          { key: 'is_active', label: 'ACTIVE', render: r => r.is_active ? 'Yes' : 'No' }
        ]}
        title="Exam_Type_List"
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
        type={modal.title === 'Publish Marks' ? 'warning' : 'danger'}
        confirmLabel={modal.title === 'Publish Marks' ? 'Publish Marks' : 'Delete'}
        cancelLabel="Cancel"
      />
    </>
  );
};

export default ExamTypeTab;
