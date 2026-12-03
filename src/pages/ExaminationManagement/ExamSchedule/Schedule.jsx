import React, { useState, useEffect, useCallback } from 'react';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { Calendar, Clock } from 'lucide-react';
import { TableDeleteButton } from '@/components/ui/Button';
import SearchableSelect from '@/components/SearchableSelect';
import MultiSelectDropdown from '@/components/MultiSelectDropdown';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import AlertModal from '@/components/AlertModal';
import NepaliDate from 'nepali-date-converter';
import ConfirmModal from '@/components/ConfirmModal';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
const Schedule = () => {
  const { activeYear } = useSchedule();
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [allAssignedSections, setAllAssignedSections] = useState([]);
  const [examTypes, setExamTypes] = useState([]);
  const [shifts, setShifts] = useState([]);
  
  const [filters, setFilters] = useState({
    class_id: '',
    exam_type_id: ''
  });

  const [batchData, setBatchData] = useState({
    start_date: '',
    start_time: '',
    end_date: '',
    end_time: '',
    copy_to_class: ''
  });

  const [schedules, setSchedules] = useState([]);
  // originalSchedules: last fetched snapshot used by Reset to restore blank state
  const [originalSchedules, setOriginalSchedules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });
  const [showConfirm, setShowConfirm] = useState(false);

  // Conversion helpers: AD to BS and vice versa
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch (e) { return ''; }
  };

  const bsToAd = (bsStr) => {
    if (!bsStr) return null;
    try {
      const nd = new NepaliDate(bsStr);
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
    } catch (e) { return null; }
  };

  // Fetch initial data
  const fetchData = async () => {
    try {
      const [classData, examTypeData, shiftData, assignedData] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get(`/api/exam-types?academic_year=${activeYear}`).catch(() => []),
        apiClient.get('/api/exam-shifts').catch(() => []),
        apiClient.get('/api/students/active-pairings').catch(() => [])
      ]);
      setClasses(classData || []);
      setExamTypes(examTypeData || []);
      setShifts(shiftData || []);
      setAllAssignedSections(assignedData || []);
    } catch (err) {
      console.error("Fetch error", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeYear]);

  // (Removed sections and copySections effects as they are no longer needed for UI)

  // Fetch schedules when filters change
  const fetchSchedules = useCallback(async () => {
    if (!filters.class_id || !filters.exam_type_id) {
      setSchedules([]);
      return;
    }

    setLoading(true);
    try {
      // Fetch for the first section of the class if available to populate the uniform schedule
      const classSections = allAssignedSections.filter(s => s.class_id === parseInt(filters.class_id));
      const sId = classSections.length > 0 ? classSections[0].section_id : '';
      const url = `/api/exam-schedules?class_id=${filters.class_id}&exam_type_id=${filters.exam_type_id}&academic_year=${activeYear}${sId ? `&section_id=${sId}` : ''}`;
      const data = await apiClient.get(url);
      window.dispatchEvent(new Event('erp_data_changed'));
      const mapped = (data || []).map(item => ({
        ...item,
        exam_date: adToBs(item.exam_date),
        start_time: item.start_time || '',
        end_time: item.end_time || '',
        shift_id: item.shift_id || ''
      }));
      setSchedules(mapped);
      setOriginalSchedules(mapped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters.class_id, filters.exam_type_id, allAssignedSections, activeYear]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  // Load Exam Period Config (Start/End dates) when filters change
  useEffect(() => {
    if (!filters.exam_type_id) {
      setBatchData(prev => ({ ...prev, start_date: '', end_date: '' }));
      return;
    }

    (async () => {
      try {
        let config = await apiClient.get(`/api/exam-period-config?exam_id=${filters.exam_type_id}&class_id=${filters.class_id || 0}&academic_year=${activeYear}`).catch(() => null);

        if (!config && filters.class_id) {
          config = await apiClient.get(`/api/exam-period-config?exam_id=${filters.exam_type_id}&class_id=0&academic_year=${activeYear}`).catch(() => null);
        }

        if (config) {
          setBatchData(prev => ({
            ...prev,
            start_date: adToBs(config.start_date),
            end_date: adToBs(config.end_date)
          }));
        } else {
          setBatchData(prev => ({ ...prev, start_date: '', end_date: '' }));
        }
      } catch (err) { console.error('Failed to load period config', err); }
    })();
  }, [filters.exam_type_id, filters.class_id, activeYear]);

  const handleBatchUpdate = (field, value) => {
    setBatchData(prev => ({ ...prev, [field]: value }));
    
    if (['start_date', 'start_time', 'end_time'].includes(field)) {
      setSchedules(prev => prev.map(s => {
        const update = {};
        if (field === 'start_date') update.exam_date = value;
        if (field === 'start_time') update.start_time = value;
        if (field === 'end_time') update.end_time = value;
        return { ...s, ...update };
      }));
    }
  };

  const updateRow = (index, field, value) => {
    const newSchedules = [...schedules];
    newSchedules[index][field] = value;
    setSchedules(newSchedules);
  };

  const clearRow = (index) => {
    const newSchedules = [...schedules];
    newSchedules[index].exam_date = '';
    newSchedules[index].shift_id = '';
    newSchedules[index].start_time = '';
    newSchedules[index].end_time = '';
    setSchedules(newSchedules);
  };

  const handleDelete = async () => {
    if (!filters.class_id || !filters.exam_type_id) {
      setAlert({ show: true, title: 'Error', message: 'Please select Class and Exam Type to delete.', type: 'danger' });
      return;
    }

    try {
      const sectionIds = allAssignedSections
        .filter(s => s.class_id === parseInt(filters.class_id))
        .map(s => s.section_id);

      await apiClient.delete('/api/exam-schedules', {
        class_id: filters.class_id,
        exam_type_id: filters.exam_type_id,
        section_id: sectionIds.length > 0 ? sectionIds : null,
        academic_year: activeYear
      });
      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ 
        show: true, 
        title: 'Deleted', 
        message: 'The examination schedule has been successfully deleted.', 
        type: 'success' 
      });
      fetchSchedules();
    } catch (err) {
      console.error(err);
      setAlert({ show: true, title: 'Error', message: err.message || 'Failed to delete schedule', type: 'danger' });
    }
    setShowConfirm(false);
  };

  const handleSave = async () => {
    if (!filters.class_id || !filters.exam_type_id) {
      setAlert({ show: true, title: 'Required Fields', message: 'Please select Class and Exam Type', type: 'danger' });
      return;
    }

    try {
      const sectionIds = allAssignedSections
        .filter(s => s.class_id === parseInt(filters.class_id))
        .map(s => s.section_id);

      const copySectionIds = batchData.copy_to_class 
        ? allAssignedSections
            .filter(s => s.class_id === parseInt(batchData.copy_to_class))
            .map(s => s.section_id)
        : null;

      await apiClient.post('/api/exam-schedules/bulk', {
        class_id: filters.class_id,
        exam_type_id: filters.exam_type_id,
        section_id: sectionIds.length > 0 ? sectionIds : null,
        copy_to_class_id: batchData.copy_to_class || null,
        copy_to_section_ids: copySectionIds && copySectionIds.length > 0 ? copySectionIds : null,
        academic_year: activeYear,
        schedules: schedules.map(s => ({
          ...s,
          exam_date: bsToAd(s.exam_date)
        }))
      });
      window.dispatchEvent(new Event('erp_data_changed'));
      const copyMsg = batchData.copy_to_class ? ` and copied to target class.` : '.';
      setAlert({ 
        show: true, 
        title: 'Success', 
        message: `Examination schedule has been successfully saved for all sections${copyMsg}`, 
        type: 'success' 
      });
      setBatchData(prev => ({ ...prev, copy_to_class: '' }));
    } catch (err) {
      console.error(err);
      setAlert({ show: true, title: 'Error', message: err.message || 'Failed to save schedule', type: 'danger' });
    }
  };

  return (
    <>
      {/* Header Filters */}
      <div style={{ marginBottom: 16, background: '#fff', padding: '4px 0' }}>
        <div className="form-row" style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ margin: 0, width: 240, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Class</label>
            <SearchableSelect 
              options={classes.map(c => ({ value: String(c.id), label: c.name }))}
              value={filters.class_id} 
              onChange={val => setFilters({ ...filters, class_id: val })}
              placeholder="Select Class"
              menuPortalTarget={document.body}
            />
          </div>
          <div className="form-group" style={{ margin: 0, width: 240, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#475569', marginBottom: '8px' }}>Exam Type <span className="req">*</span></label>
            <SearchableSelect 
              options={examTypes.map(e => ({ value: String(e.id), label: e.exam_name || e.name }))}
              value={filters.exam_type_id}
              onChange={val => setFilters({ ...filters, exam_type_id: val })}
              placeholder="Select Exam"
              menuPortalTarget={document.body}
            />
          </div>
        </div>

        {/* Batch Fill Row */}
        <div className="form-row" style={{ display: 'flex', gap: '15px', marginTop: '15px', flexWrap: 'wrap', borderTop: '1px dashed #e2e8f0', paddingTop: '15px', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ width: '150px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>Start Date (BS)</label>
            <NepaliDatePicker 
              value={batchData.start_date} 
              onChange={val => handleBatchUpdate('start_date', val)} 
              placeholder="Pick Date"
              usePortal={true}
            />
          </div>
          <div className="form-group" style={{ width: '120px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>Start Time</label>
            <input type="time" value={batchData.start_time} onChange={e => handleBatchUpdate('start_time', e.target.value)} className="form-control" />
          </div>
          <div className="form-group" style={{ width: '150px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>End Date (BS)</label>
            <NepaliDatePicker 
              value={batchData.end_date} 
              onChange={val => handleBatchUpdate('end_date', val)} 
              placeholder="Pick Date"
              usePortal={true}
            />
          </div>
          <div className="form-group" style={{ width: '120px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>End Time</label>
            <input type="time" value={batchData.end_time} onChange={e => handleBatchUpdate('end_time', e.target.value)} className="form-control" />
          </div>
          <div className="form-group" style={{ margin: 0, width: 240, flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: '500', color: '#64748b', marginBottom: '8px', letterSpacing: '0.025em' }}>COPY TO CLASS</label>
            <SearchableSelect 
              options={classes.filter(c => c.id.toString() !== filters.class_id).map(c => ({ value: String(c.id), label: c.name }))}
              value={batchData.copy_to_class} 
              onChange={val => handleBatchUpdate('copy_to_class', val)}
              placeholder="Select Target Class"
              menuPortalTarget={document.body}
            />
          </div>
        </div>
      </div>

      {/* Grid Table */}
      <div className="data-table-wrap" style={{ padding: 0 }}>
        {loading ? (
          <Spinner container text="Loading subjects..." />
        ) : schedules.length > 0 ? (
          <div 
            className="data-table-container"
            style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 360px)' }}
          >
            <table className="data-table">
              <thead style={{ position: 'sticky', top: 0, zIndex: 10, boxShadow: '0 2px 4px rgba(0,0,0,0.08)' }}>
                <tr>
                <th style={{ width: '60px', textAlign: 'center' }}>S.NO.</th>
                <th>SUBJECT NAME</th>
                <th style={{ width: '120px' }}>PAPER TYPE</th>
                <th style={{ width: '180px' }}>EXAM DATE (BS)</th>
                <th style={{ width: '180px' }}>SHIFT</th>
                <th style={{ width: '140px' }}>START TIME</th>
                <th style={{ width: '140px' }}>END TIME</th>
                <th style={{ width: '80px', textAlign: 'center' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((row, idx) => (
                <tr key={row.subject_id}>
                  <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                  <td>{row.name}</td>
                  <td>{row.subject_type || 'Theory'}</td>
                  <td>
                    <NepaliDatePicker 
                      value={row.exam_date} 
                      onChange={val => updateRow(idx, 'exam_date', val)}
                      className="borderless-picker"
                      usePortal={true}
                    />
                  </td>
                  <td>
                    <SearchableSelect
                      options={shifts.map(s => ({ value: String(s.id), label: s.name }))}
                      value={row.shift_id ? String(row.shift_id) : ''}
                      onChange={value => updateRow(idx, 'shift_id', value)}
                      placeholder="Select Shift"
                      menuPortalTarget={document.body}
                      size="small"
                    />
                  </td>
                  <td>
                    <input 
                      type="time" 
                      value={row.start_time} 
                      onChange={e => updateRow(idx, 'start_time', e.target.value)}
                      style={{ border: 'none', background: 'transparent', outline: 'none' }}
                    />
                  </td>
                  <td>
                    <input 
                      type="time" 
                      value={row.end_time} 
                      onChange={e => updateRow(idx, 'end_time', e.target.value)}
                      style={{ border: 'none', background: 'transparent', outline: 'none' }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <TableDeleteButton
                      onClick={() => clearRow(idx)}
                      title="Clear Row"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
          <div style={{ textAlign: 'center', padding: '40px', background: '#fff', border: '1px solid #eee' }}>
            {(!filters.class_id || !filters.exam_type_id) ? 
              "Please select Class and Exam Type to view subjects" : 
              "No subjects found for this class mapping"}
          </div>
        )}
      </div>

      {/* Footer Buttons */}
      {schedules.length > 0 && (
        <div className="form-btn-row" style={{ marginTop: '20px', justifyContent: 'center', display: 'flex', gap: '10px' }}>
          <Button
            variant="outline"
            onClick={() => {
              // Blank out all schedule row fields without re-fetching
              setSchedules(originalSchedules.map(s => ({
                ...s,
                exam_date: '',
                shift_id: '',
                start_time: '',
                end_time: ''
              })));
            }}
          >
            Reset
          </Button>
          <Button variant="danger" onClick={() => setShowConfirm(true)}>Delete</Button>
          <Button variant="primary" style={{ minWidth: '120px' }} onClick={handleSave}>
            {schedules.some(s => s.schedule_id) ? 'Update' : 'Save'}
          </Button>
        </div>
      )}

      {/* Pop Message Modal */}
      <AlertModal 
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />

      <ConfirmModal 
        isOpen={showConfirm}
        title="Delete Schedule"
        message="Are you sure you want to delete the schedule for the selected class and sections? This action cannot be undone."
        onConfirm={handleDelete}
        onClose={() => setShowConfirm(false)}
      />
    </>
  );
};

export default Schedule;
