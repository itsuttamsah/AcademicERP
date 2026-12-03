// src/pages/ExaminationManagement/ExamAttendance/BulkExamAttendanceTab.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { Search, Save, Upload, RotateCcw } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import examAttendanceService from '@/services/examAttendanceService';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import './ExamAttendance.css';

const BulkExamAttendanceTab = () => {
  const { classes = [], sections = [], assignedSections = [], activeYear } = useSchedule();

  // ── Form state ─────────────────────────────────────────────────
  const [formData, setFormData] = useState({
    classSection: '',   // "class_<id>" or "sec_<classId>_<sectionId>"
    exam: '',           // exam_type_id
    fromDate: '',
    toDate: '',
    totalDays: '',
  });
  const [examTypes, setExamTypes] = useState([]);
  const [studentRows, setStudentRows] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, message: '', type: 'success' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', action: null });
  const [isColumnWise, setIsColumnWise] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);


  // ── Fetch exam types ───────────────────────────────────────────
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`);
        setExamTypes(data);
      } catch (err) { console.error('Failed to load exam types', err); }
    };
    fetchExams();
  }, [activeYear]);

  // ── Build class-section dropdown options ───────────────────────
  const classOptions = useMemo(() => {
    const options = [{ value: '', label: 'Select Class' }];
    if (!classes) return options;
    classes.forEach(c => {
      const clsName = c.name || c.class_name || 'Unnamed';
      if (assignedSections && sections) {
        const assignedForClass = assignedSections.filter(as => String(as.class_id) === String(c.id));
        if (assignedForClass.length > 0) {
          assignedForClass.forEach(as => {
            const sec = sections.find(s => String(s.id) === String(as.section_id));
            if (sec) {
              options.push({
                value: `sec_${c.id}_${sec.id}`,
                label: `${clsName} - ${sec.name || sec.section_name}`,
              });
            }
          });
        } else {
          options.push({ value: `class_${c.id}`, label: clsName });
        }
      } else {
        options.push({ value: `class_${c.id}`, label: clsName });
      }
    });
    return options;
  }, [classes, sections, assignedSections]);

  // ── Build exam dropdown options ────────────────────────────────
  const examOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Select Exam' }];
    examTypes.forEach(e => {
      opts.push({ value: String(e.id), label: e.display_name || e.name || e.exam_name });
    });
    return opts;
  }, [examTypes]);

  // ── Parse class/section from the combined value ────────────────
  const parseClassSection = (val) => {
    if (!val) return { classId: null, sectionId: null };
    if (val.startsWith('sec_')) {
      const parts = val.split('_');
      return { classId: parts[1], sectionId: parts[2] };
    }
    if (val.startsWith('class_')) {
      return { classId: val.replace('class_', ''), sectionId: null };
    }
    return { classId: null, sectionId: null };
  };

  // ── Load student data ──────────────────────────────────────────
  const loadStudents = async () => {
    const { classId, sectionId } = parseClassSection(formData.classSection);
    if (!classId) {
      setModal({ show: true, message: 'Please select a class first.', type: 'warning' });
      return;
    }
    setLoading(true);
    try {
      const data = await examAttendanceService.fetchBulkSummary({
        exam_type_id: formData.exam || undefined,
        class_id: classId,
        section_id: sectionId || undefined,
        academic_year: activeYear || undefined,
      });
      const students = (data.students || []).map(s => ({
        ...s,
        present_days: s.present_days ?? 0,
        absent_days: s.absent_days ?? 0,
        remarks: s.remarks || '',
      }));
      setStudentRows(students);
      // Restore saved meta (dates/working days) if they exist and fields are empty
      if (data.meta) {
        setFormData(prev => ({
          ...prev,
          fromDate: prev.fromDate || data.meta.from_date || '',
          toDate: prev.toDate || data.meta.to_date || '',
          totalDays: prev.totalDays || (data.meta.working_days ? String(data.meta.working_days) : ''),
        }));
      }
    } catch (err) {
      console.error('Load students error:', err);
      setModal({ show: true, message: 'Failed to load student data.', type: 'error' });
    } finally {
      setLoading(false);
      setInitialLoadDone(true);
    }
  };

  // ── Auto-load when class and exam are selected ─────────────────
  useEffect(() => {
    const { classId } = parseClassSection(formData.classSection);
    if (classId && formData.exam) {
      loadStudents();
    }
  }, [formData.classSection, formData.exam]);

  // ── Update a single student row ────────────────────────────────
  const updateStudentRow = (studentId, field, value) => {
    const totalDays = parseInt(formData.totalDays) || 0;

    setStudentRows(prev =>
      prev.map(row => {
        if (row.student_id !== studentId) return row;
        const updated = { ...row };

        if (field === 'present_days') {
          let present = parseInt(value);
          if (isNaN(present) || present < 0) present = 0;
          if (totalDays > 0 && present > totalDays) present = totalDays;
          updated.present_days = present;
          updated.absent_days = totalDays > 0 ? totalDays - present : 0;
        } else if (field === 'remarks') {
          updated.remarks = value;
        }
        return updated;
      })
    );
  };

  // ── Recalculate absent days when totalDays changes ─────────────
  const handleTotalDaysChange = (val) => {
    const newTotal = parseInt(val) || 0;
    const safeTotalStr = newTotal > 0 ? String(newTotal) : val;
    setFormData(prev => ({ ...prev, totalDays: safeTotalStr }));
    if (studentRows.length > 0 && newTotal >= 0) {
      setStudentRows(prev =>
        prev.map(row => {
          let present = row.present_days;
          if (newTotal > 0 && present > newTotal) present = newTotal;
          return {
            ...row,
            present_days: present,
            absent_days: newTotal > 0 ? newTotal - present : 0,
          };
        })
      );
    }
  };

  // ── Enter Key Navigation ───────────────────────────────────────
  const handleKeyDown = (e, index, field) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isColumnWise) {
        // Move to the next row, same field
        const nextId = `${field}_${index + 1}`;
        const nextElement = document.getElementById(nextId);
        if (nextElement) nextElement.focus();
      } else {
        // Move to the next field in the same row, or next row's first field
        if (field === 'present') {
          const nextElement = document.getElementById(`remarks_${index}`);
          if (nextElement) nextElement.focus();
        } else if (field === 'remarks') {
          const nextElement = document.getElementById(`present_${index + 1}`);
          if (nextElement) nextElement.focus();
        }
      }
    }
  };

  // ── Save ───────────────────────────────────────────────────────
  const handleSave = async () => {
    const { classId, sectionId } = parseClassSection(formData.classSection);
    if (!classId || !formData.exam) {
      setModal({ show: true, message: 'Please select class and exam before saving.', type: 'warning' });
      return;
    }
    if (studentRows.length === 0) {
      setModal({ show: true, message: 'No student data to save.', type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await examAttendanceService.saveBulkSummary({
        exam_type_id: Number(formData.exam),
        class_id: Number(classId),
        section_id: sectionId ? Number(sectionId) : null,
        academic_year: activeYear || null,
        from_date: formData.fromDate,
        to_date: formData.toDate,
        working_days: parseInt(formData.totalDays) || 0,
        records: studentRows.map(r => ({
          student_id: r.student_id,
          present_days: r.present_days,
          absent_days: r.absent_days,
          remarks: r.remarks || '',
        })),
      });
      setModal({ show: true, message: 'Bulk attendance saved successfully!', type: 'success' });
    } catch (err) {
      console.error('Save error:', err);
      setModal({ show: true, message: 'Failed to save bulk attendance.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // ── Modals / Actions ───────────────────────────────────────────
  const confirmAction = (title, message, action) => {
    setConfirmModal({ isOpen: true, title, message, action });
  };

  const executeConfirmAction = () => {
    if (confirmModal.action) confirmModal.action();
    setConfirmModal({ ...confirmModal, isOpen: false });
  };

  // ── Reset ──────────────────────────────────────────────────────
  const handleReset = () => {
    const totalDays = parseInt(formData.totalDays) || 0;
    setStudentRows(prev =>
      prev.map(row => ({
        ...row,
        present_days: 0,
        absent_days: totalDays,
        remarks: '',
      }))
    );
  };

  // ── CSV Import ─────────────────────────────────────────────────
  const handleFileImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['csv', 'xlsx', 'xls'].includes(ext)) {
      setModal({ show: true, message: 'Unsupported file type. Use CSV or Excel.', type: 'warning' });
      return;
    }
    const totalDays = parseInt(formData.totalDays) || 0;
    try {
      const text = await file.text();
      const rows = text.split(/\r?\n/).filter(r => r.trim());
      const header = rows[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
      const dataRows = rows.slice(1);
      const imported = dataRows.map(row => {
        const cols = row.split(',');
        const obj = {};
        header.forEach((h, i) => (obj[h] = (cols[i] || '').trim()));
        let present = parseInt(obj.present_days || obj.present_day || '0') || 0;
        if (present < 0) present = 0;
        if (totalDays > 0 && present > totalDays) present = totalDays;
        return {
          student_id: parseInt(obj.student_id || obj.admission_no || '0'),
          roll_no: obj.roll_no || '',
          admission_no: obj.admission_no || obj.student_id || '',
          student_name: obj.student_name || obj.name || '',
          present_days: present,
          absent_days: totalDays > 0 ? totalDays - present : 0,
          remarks: obj.remarks || '',
        };
      });
      setStudentRows(imported);
      setModal({ show: true, message: `Imported ${imported.length} records. Review and click Save.`, type: 'success' });
    } catch (err) {
      setModal({ show: true, message: 'Failed to parse import file.', type: 'error' });
    }
    e.target.value = '';
  };

  // ── Filtered rows ──────────────────────────────────────────────
  const filteredRows = useMemo(() => {
    if (!searchTerm) return studentRows;
    const term = searchTerm.toLowerCase();
    return studentRows.filter(r =>
      String(r.roll_no || '').toLowerCase().includes(term) ||
      String(r.admission_no || '').toLowerCase().includes(term) ||
      String(r.student_name || '').toLowerCase().includes(term)
    );
  }, [studentRows, searchTerm]);

  const totalDaysNum = parseInt(formData.totalDays) || 0;

  // ═════════════════════════════ RENDER ═══════════════════════════
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)' }}>

      {/* ── Filter Controls ─────────────────────────────────────── */}
      <div className="ea-controls">
        <div className="ea-field" style={{ minWidth: 200 }}>
          <label>Class</label>
          <SearchableSelect
            options={classOptions}
            value={formData.classSection}
            onChange={val => setFormData(prev => ({ ...prev, classSection: val }))}
            placeholder="Select Class"
          />
        </div>

        <div className="ea-field" style={{ minWidth: 180 }}>
          <label>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={val => setFormData(prev => ({ ...prev, exam: val }))}
            placeholder="Select Exam"
          />
        </div>

        <div className="ea-field" style={{ minWidth: 160 }}>
          <label>From Date</label>
          <NepaliDatePicker
            value={formData.fromDate}
            onChange={val => setFormData(prev => ({ ...prev, fromDate: val }))}
            placeholder="YYYY-MM-DD"
          />
        </div>

        <div className="ea-field" style={{ minWidth: 160 }}>
          <label>To Date</label>
          <NepaliDatePicker
            value={formData.toDate}
            onChange={val => setFormData(prev => ({ ...prev, toDate: val }))}
            placeholder="YYYY-MM-DD"
          />
        </div>

        <div className="ea-field" style={{ minWidth: 100, maxWidth: 120 }}>
          <label>Working Days</label>
          <input
            type="number"
            min="0"
            value={formData.totalDays}
            onChange={e => handleTotalDaysChange(e.target.value)}
            className="ea-total-days-input"
            placeholder="0"
          />
        </div>


        <label className="ea-import-label" style={{ alignSelf: 'flex-end' }}>
          <Upload size={14} />
          Import
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileImport} style={{ display: 'none' }} />
        </label>
      </div>

      {/* ── Search + Actions Row ────────────────────────────────── */}
      <div className="ea-controls-row-2">
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search by Roll No, ID, or Name..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            disabled={studentRows.length === 0}
          />
          <div className="tbl-search-icon">
            <Search size={16} />
          </div>
        </div>
        <div className="ea-row-2-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', fontWeight: '500', marginRight: '8px', userSelect: 'none' }}>
            <input type="checkbox" checked={isColumnWise} onChange={e => setIsColumnWise(e.target.checked)} style={{ cursor: 'pointer' }} disabled={studentRows.length === 0} />
            Column Wise Entry
          </label>
          <button type="button" className="btn-reset" onClick={() => confirmAction('Confirm Reset', 'Are you sure you want to reset all present days to 0?', handleReset)} disabled={saving || studentRows.length === 0}>
            Reset
          </button>
          <button type="button" className="btn-save" onClick={() => confirmAction('Confirm Save', 'Are you sure you want to save this attendance data?', handleSave)} disabled={saving || studentRows.length === 0 || !formData.classSection || !formData.exam}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Table - Header always visible, placeholder row when empty */}
      <div className="data-table-wrap" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div className="data-table-container" style={{ height: '100%', overflowY: 'auto' }}>
          <table className="data-table">
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f8fafc' }}>
              <tr>
                <th style={{ width: 80 }}>ROLL NO.</th>
                <th style={{ width: 120 }}>STUDENT ID</th>
                <th>NAME</th>
                <th style={{ width: 130, textAlign: 'center' }}>PRESENT DAYS</th>
                <th style={{ width: 130, textAlign: 'center' }}>ABSENT DAYS</th>
                <th style={{ width: 180 }}>REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {studentRows.length > 0 ? (
                filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '28px', color: '#999' }}>
                      No matching students found
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, index) => (
                    <tr key={row.student_id}>
                      <td>{row.roll_no || '-'}</td>
                      <td>{row.admission_no || row.student_id}</td>
                      <td>{row.student_name}</td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          id={`present_${index}`}
                          type="number"
                          min="0"
                          max={totalDaysNum || undefined}
                          value={row.present_days}
                          onChange={e => updateStudentRow(row.student_id, 'present_days', e.target.value)}
                          onKeyDown={e => handleKeyDown(e, index, 'present')}
                          className="ea-numeric-input ea-present-input"
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="ea-absent-cell">{row.absent_days}</span>
                      </td>
                      <td>
                        <input
                          id={`remarks_${index}`}
                          type="text"
                          value={row.remarks}
                          onChange={e => updateStudentRow(row.student_id, 'remarks', e.target.value)}
                          onKeyDown={e => handleKeyDown(e, index, 'remarks')}
                          className="ea-remarks-input"
                          placeholder="Add remark..."
                        />
                      </td>
                    </tr>
                  ))
                )
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '60px 24px', color: '#94a3b8', background: '#fff' }}>
                    Select a class and exam to view student attendance.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Alert Modal ─────────────────────────────────────────── */}
      {modal.show && (
        <AlertModal type={modal.type} onClose={() => setModal({ ...modal, show: false })}>
          {modal.message}
        </AlertModal>
      )}

      {/* ── Confirm Modal ───────────────────────────────────────── */}
      {confirmModal.isOpen && (
        <ConfirmModal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
          onConfirm={executeConfirmAction}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel="Yes, Continue"
        />
      )}
    </div>
  );
};

export default BulkExamAttendanceTab;
