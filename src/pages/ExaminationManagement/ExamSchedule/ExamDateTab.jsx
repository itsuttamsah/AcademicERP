import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar, Save, Trash2, Plus, Info, Edit2 } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import apiClient from '@/utils/apiClient';
import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '@/context/ScheduleContext';
import Button from '@/components/ui/Button';

const ExamDateTab = () => {
  const { activeYear } = useSchedule();
  const [view, setView] = useState('list');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  
  const [examId, setExamId] = useState('');
  const [classId, setClassId] = useState('0'); // Default 'All'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [holidays, setHolidays] = useState([]);
  const [newHoliday, setNewHoliday] = useState('');

  const [examOptions, setExamOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmModal, setConfirmModal] = useState({ show: false, title: '', message: '', onConfirm: null });
  const [schoolConfig, setSchoolConfig] = useState({ format: 'YYYY-MM-DD', separator: '-' });

  // Helpers
  const adToBs = useCallback((adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format(schoolConfig.format.replace(/Y/g, 'Y').replace(/M/g, 'M').replace(/D/g, 'D'));
    } catch (e) { return ''; }
  }, [schoolConfig]);

  const bsToAd = useCallback((bsStr) => {
    if (!bsStr) return null;
    try {
      const nd = new NepaliDate(bsStr);
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
    } catch (e) { return null; }
  }, []);

  // Fetch all configs for the list
  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.get('/api/exam-period-config');
      window.dispatchEvent(new Event('erp_data_changed'));
      setConfigs(data || []);
    } catch (err) {
      console.error('Failed to fetch configs', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load Initial Options and School Config
  useEffect(() => {
    (async () => {
      try {
        const [eData, cData, confData] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`).catch(() => []),
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/config/school_info').catch(() => ({}))
        ]);
        
        if (Array.isArray(eData)) {
          setExamOptions(eData.map(e => ({ value: e.id.toString(), label: e.name })));
        }
        
        if (Array.isArray(cData)) {
          const options = cData.map(c => ({ 
            value: (c.id || c.class_id).toString(), 
            label: c.class_name || c.className || c.name 
          }));
          setClassOptions([{ value: '0', label: 'All Classes' }, ...options]);
        }

        if (confData) {
          setSchoolConfig({ 
            format: confData.date_format || 'YYYY-MM-DD', 
            separator: confData.date_separator || '-' 
          });
        }
      } catch (err) {
        console.error('Failed to load options', err);
      }
    })();
    fetchConfigs();
  }, [fetchConfigs, activeYear]);

  const handleSave = async () => {
    if (!examId) {
      setAlert({ show: true, title: 'Error', message: 'Please select an examination', type: 'danger' });
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/api/exam-period-config', {
        exam_id: examId,
        class_id: classId,
        start_date: bsToAd(startDate),
        end_date: bsToAd(endDate),
        holidays: holidays.map(h => bsToAd(h)).filter(h => h !== null)
      });
      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ show: true, title: 'Success', message: 'Configuration saved successfully!', type: 'success' });
      setView('list');
      fetchConfigs();
    } catch (err) {
      setAlert({ show: true, title: 'Error', message: err.message || 'Failed to save configuration', type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (row) => {
    setEditingId(row.id);
    setExamId(row.exam_id.toString());
    setClassId(row.class_id.toString());
    setStartDate(adToBs(row.start_date));
    setEndDate(adToBs(row.end_date));
    setHolidays((row.holidays || []).map(h => adToBs(h)));
    setView('form');
  };

  const handleDelete = (row) => {
    setConfirmModal({
      show: true,
      title: 'Delete Configuration',
      message: `Are you sure you want to delete the exam period for "${row.exam_name}" - ${row.class_name}?`,
      onConfirm: async () => {
        try {
          await apiClient.delete(`/api/exam-period-config/${row.id}`);
          window.dispatchEvent(new Event('erp_data_changed'));
          setAlert({ show: true, title: 'Deleted', message: 'Configuration deleted successfully.', type: 'success' });
          fetchConfigs();
        } catch (err) {
          console.error('Delete failed', err);
        }
        setConfirmModal({ ...confirmModal, show: false });
      }
    });
  };

  const addHoliday = () => {
    if (!newHoliday) return;
    if (holidays.includes(newHoliday)) {
      setAlert({ show: true, title: 'Warning', message: 'Holiday already added', type: 'warning' });
      return;
    }
    setHolidays([...holidays, newHoliday].sort());
    setNewHoliday('');
  };

  const removeHoliday = (hDate) => {
    setHolidays(holidays.filter(h => h !== hDate));
  };

  const resetForm = () => {
    setExamId('');
    setClassId('0');
    setStartDate('');
    setEndDate('');
    setHolidays([]);
    setEditingId(null);
  };

  // DataTable data
  const filtered = useMemo(() => {
    return configs.filter(c => 
      (c.exam_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.class_name || '').toLowerCase().includes(search.toLowerCase())
    );
  }, [configs, search]);

  const displayedRows = useMemo(() => {
    return filtered.slice((currentPage - 1) * entries, currentPage * entries);
  }, [filtered, currentPage, entries]);

  const columns = [
    { key: 'id', label: 'Order No.', width: 100, align: 'center' },
    { key: 'exam_name', label: 'Exam Type' },
    { key: 'class_name', label: 'Class' },
    { key: 'start_date', label: 'Start Date (BS)', render: (row) => adToBs(row.start_date) },
    { key: 'end_date', label: 'End Date (BS)', render: (row) => adToBs(row.end_date) },
    { key: 'holidays', label: 'Holidays', render: (row) => (row.holidays || []).length > 0 ? (row.holidays || []).length : 'None' },
  ];

  if (view === 'form') {
    return (
      <div className="card" style={{ padding: '20px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <div className="form-body">
          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Select Examination <span style={{ color: 'red' }}>*</span></label>
              <SearchableSelect
                options={examOptions}
                value={examId}
                onChange={setExamId}
                placeholder="Choose Examination..."
                menuPortalTarget={document.body}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Select Class</label>
              <SearchableSelect
                options={classOptions}
                value={classId}
                onChange={setClassId}
                placeholder="Choose Class..."
                menuPortalTarget={document.body}
              />
            </div>
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div className="form-group" style={{ flex: 1, maxWidth: '200px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '6px' }}>Exam Start Date (BS)</label>
              <NepaliDatePicker value={startDate} onChange={setStartDate} placeholder="yyyy-mm-dd" />
            </div>
            <div className="form-group" style={{ flex: 1, maxWidth: '200px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '6px' }}>Exam End Date (BS)</label>
              <NepaliDatePicker value={endDate} onChange={setEndDate} placeholder="yyyy-mm-dd" />
            </div>
          </div>

          <div style={{ marginTop: '30px' }}></div>

          <div className="holiday-section">
            <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: '#475569', marginBottom: '15px' }}>Holiday Dates</label>
            <div className="form-row" style={{ display: 'flex', gap: '20px', alignItems: 'flex-end', marginBottom: '20px' }}>
              <div className="form-group" style={{ flex: 1, maxWidth: '200px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Add Holiday Date (BS)</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <NepaliDatePicker value={newHoliday} onChange={setNewHoliday} placeholder="yyyy-mm-dd" />
                  <Button variant="primary" onClick={addHoliday} style={{ height: '32px', padding: '0 15px' }}>
                    <Plus size={16} />
                  </Button>
                </div>
              </div>
              <div className="form-group" style={{ flex: 2 }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Holiday List</label>
                <div style={{ 
                  display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '8px', 
                  backgroundColor: '#f8f9fa', borderRadius: '4px', border: '1px solid #e2e8f0', minHeight: '34px' 
                }}>
                  {holidays.length === 0 ? (
                    <span style={{ color: '#94a3b8', fontSize: '13px' }}>No holidays added yet.</span>
                  ) : (
                    holidays.map(h => (
                      <span key={h} style={{ 
                        backgroundColor: '#fff', border: '1px solid #cbd5e1', padding: '2px 10px', 
                        borderRadius: '15px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' 
                      }}>
                        {h}
                        <Trash2 size={12} style={{ color: '#ef4444', cursor: 'pointer' }} onClick={() => removeHoliday(h)} />
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', padding: '12px', backgroundColor: '#eff6ff', borderRadius: '6px', marginTop: '20px', border: '1px solid #bfdbfe' }}>
            <Info size={16} style={{ marginRight: '10px', color: '#3b82f6' }} />
            <p style={{ margin: 0, fontSize: '13px', color: '#1e40af' }}>
              Dates set here will automatically generate the attendance table columns and routine days. Holidays will be excluded.
            </p>
          </div>
        </div>

        <div className="form-btn-row" style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          <button type="button" className="btn btn-success" onClick={() => { setView('list'); resetForm(); }}>Back To List</button>
          <Button type="button" variant="outline" onClick={resetForm}>Reset</Button>
          <Button type="button" variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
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
        onAddClick={() => { resetForm(); setView('form'); }}
        addButtonLabel="+ Add Exam Date"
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

      <AlertModal 
        show={alert.show} title={alert.title} message={alert.message} type={alert.type} 
        onClose={() => setAlert({ ...alert, show: false })} 
      />

      <ConfirmModal
        isOpen={confirmModal.show}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onClose={() => setConfirmModal({ ...confirmModal, show: false })}
      />
    </>
  );
};

export default ExamDateTab;
