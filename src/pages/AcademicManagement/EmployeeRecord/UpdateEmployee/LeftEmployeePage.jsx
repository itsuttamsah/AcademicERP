import React, { useState, useEffect, useMemo } from 'react';
import TabNavigation from '@/components/TabNavigation';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import apiClient from '@/utils/apiClient';
import API_URL from '@/config/api';
import { Eye, RefreshCw } from 'lucide-react';
import Button from '@/components/ui/Button';

const TABS = [
  { label: 'UPDATE EMPLOYEE', path: '/teacher/update' },
  { label: 'LEFT EMPLOYEE', path: '/teacher/left' },
];

const LeftEmployeePage = () => {
  // Keep local state here so ScheduleContext's active-only refresh (triggered by erp_data_changed)
  // never overwrites this page's ?include_left=1 list.
  const [teachers, setTeachers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  const [form, setForm] = useState({
    teacher_id: '',
    left_date: '',
    left_remarks: '',
    left_document: null
  });

  const showAlert = (title, message, type = 'success') => setAlert({ show: true, title, message, type });

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const data = await apiClient.get('/api/teachers?include_left=1');
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTeachers(); }, []);

  const leftEmployees = useMemo(
    () => (teachers || []).filter(t => String(t.status || '').toLowerCase() === 'left'),
    [teachers]
  );
  const activeEmployees = useMemo(
    () => (teachers || []).filter(t => String(t.status || '').toLowerCase() !== 'left'),
    [teachers]
  );

  const filtered = leftEmployees.filter(t =>
    `${t.first_name} ${t.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
    (t.employee_code || t.id).toString().toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const handleRestore = async (teacher) => {
    try {
      await apiClient.patch(`/api/teachers/${teacher.id}/left-status`, { status: 'active' });
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Success', `${teacher.first_name} has been restored to working staff.`, 'success');
      fetchTeachers();
    } catch (err) {
      showAlert('Error', err.message || 'Failed to restore employee.', 'danger');
    }
  };

  const handleSaveLeft = async (e) => {
    if (e) e.preventDefault();

    if (!form.teacher_id) return showAlert('Required', 'Please select an employee.', 'warning');
    if (!form.left_date) return showAlert('Required', 'Please select a left date.', 'warning');
    
    try {
      setSaving(true);

      const formData = new FormData();
      formData.set('status', 'left');
      formData.set('left_date', form.left_date);
      formData.set('left_remarks', form.left_remarks || '');
      if (form.left_document) {
        formData.set('leftDocument', form.left_document);
      }

      await apiClient.patch(`/api/teachers/${form.teacher_id}/left-status`, formData);
      window.dispatchEvent(new Event('erp_data_changed'));
      showAlert('Success', 'Employee status updated to Left.', 'success');
      setForm({ teacher_id: '', left_date: '', left_remarks: '', left_document: null });
      setShowForm(false);
      fetchTeachers();
    } catch (err) {
      console.error(err);
      showAlert('Error', err.message || 'Connection failed. Please check your internet.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'sno', label: 'S.NO', width: 60, render: (_, idx) => (currentPage - 1) * entries + idx + 1 },
    { key: 'employee_code', label: 'CODE', width: 100, render: r => <b style={{color: 'var(--primary)'}}>{r.employee_code || r.id}</b> },
    { key: 'name', label: 'NAME', render: r => `${r.first_name} ${r.last_name}` },
    { key: 'join_date', label: 'JOIN DATE', render: r => r.join_date || r.joining_date || '—' },
    { key: 'left_date', label: 'LEFT DATE', render: r => <span style={{color: '#ef4444', fontWeight: 600}}>{r.left_date || '—'}</span> },
    { key: 'left_remarks', label: 'REMARKS', render: r => r.left_remarks || '—' },
    {
      key: 'left_document',
      label: 'VIEW DOCUMENT',
      align: 'center',
      render: r => r.left_document ? (
        <Eye
          size={16}
          style={{ color: 'var(--primary)', cursor: 'pointer' }}
          title="View Document"
          onClick={() => window.open(`${API_URL}${r.left_document}`, '_blank', 'noopener,noreferrer')}
        />
      ) : '—'
    },
    { 
      key: 'actions', label: 'RESTORE', align: 'center', width: 100,
      render: (r) => (
        <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
          <RefreshCw
            size={16}
            style={{ cursor: 'pointer', color: '#0284c7' }}
            title="Restore to Active Staff"
            onClick={() => handleRestore(r)}
          />
        </div>
      )
    },
  ];

  if (showForm) {
    return (
      <div className="module-container">
        <TabNavigation tabs={TABS} />
        <div className="form-section">
          <form onSubmit={handleSaveLeft}>
            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Select Employee <span className="req">*</span></label>
                <SearchableSelect 
                  options={activeEmployees.map(t => ({ value: t.id.toString(), label: `${t.employee_code || t.id} - ${t.first_name} ${t.last_name}` }))}
                  value={form.teacher_id}
                  onChange={val => setForm({ ...form, teacher_id: val })}
                  placeholder="-- Select Employee --"
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Left Date <span className="req">*</span></label>
                <NepaliDatePicker 
                  value={form.left_date} 
                  onChange={val => setForm({ ...form, left_date: val })} 
                  placeholder="yyyy-mm-dd"
                />
              </div>
            </div>

            <div className="form-row" style={{ gap: '20px', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Remarks</label>
                <textarea rows="1" value={form.left_remarks} onChange={e => setForm({ ...form, left_remarks: e.target.value })} style={{ minHeight: '38px' }} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Attach Documents</label>
                <input type="file" onChange={e => setForm({ ...form, left_document: e.target.files[0] })} />
              </div>
            </div>

            <div className="form-btn-row">
              <button type="button" className="btn btn-success" onClick={() => setShowForm(false)}>
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setForm({ ...form, teacher_id: '', left_date: '', left_remarks: '', left_document: null })}>
                Reset
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />
      
      <div className="form-section">
        <TableControls
          addButtonLabel="+ Add Left Employee"
          onAddClick={() => setShowForm(true)}
          searchValue={search}
          onSearchChange={v => { setSearch(v); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={v => { setEntries(v); setCurrentPage(1); }}
          onDownload={() => {}}
          onPdf={() => {}}
          extraControls={<button className="tbl-icon-btn" onClick={fetchTeachers}><RefreshCw size={16} /></button>}
        />
        <DataTable
          columns={columns}
          rows={displayedRows}
          showActions={false}
          totalCount={filtered.length}
          pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }}
        />
      </div>
      <AlertModal show={alert.show} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert({ ...alert, show: false })} />
    </div>
  );
};

export default LeftEmployeePage;
