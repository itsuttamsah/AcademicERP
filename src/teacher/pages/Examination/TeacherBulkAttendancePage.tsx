import React, { useState, useEffect, useMemo } from 'react';
import { Save, RotateCcw, ClipboardList, AlertTriangle } from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import NepaliDatePicker from '../../../components/NepaliDatePicker';
import TableControls from '../../../components/TableControls';
import AlertModal from '../../../components/AlertModal';
import ConfirmModal from '../../../components/ConfirmModal';
import API_URL from '../../../config/api';
import { useTeacher } from '../../context/TeacherContext';
import { useSchedule } from '../../../context/ScheduleContext';
import '../../../pages/ExaminationManagement/ExamAttendance/ExamAttendance.css';
import Button from '../../../components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

const TeacherBulkAttendancePage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [loadingClass, setLoadingClass] = useState(true);

  const [formData, setFormData] = useState({
    exam: '',
    fromDate: '',
    toDate: '',
    totalDays: ''
  });
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [studentRows, setStudentRows] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isColumnWise, setIsColumnWise] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmModal, setConfirmModal] = useState<any>({ isOpen: false, title: '', message: '', action: null });

  // 1. Load teacher's assigned class
  useEffect(() => {
    const fetchClass = async () => {
      setLoadingClass(true);
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const classes = await res.json();
          if (classes && classes.length > 0) setAssignedClass(classes[0]);
        }
      } catch (err) {
        console.error('Failed to load assigned class', err);
      } finally {
        setLoadingClass(false);
      }
    };
    fetchClass();
  }, [token]);

  // 2. Load exam types
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const res = await fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setExamTypes(await res.json());
      } catch (err) {
        console.error('Failed to load exam types', err);
      }
    };
    fetchExams();
  }, [token, activeYear]);

  const examOptions = useMemo(() =>
    examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name }))
    , [examTypes]);

  // 3. Load students when class + exam selected
  const loadStudents = async () => {
    if (!assignedClass || !formData.exam) return;
    setLoading(true);
    try {
      const { class_id: classId, section_id: sectionId } = assignedClass;
      const qs = new URLSearchParams();
      qs.set('exam_type_id', formData.exam);
      qs.set('class_id', classId);
      if (sectionId) qs.set('section_id', sectionId);
      if (activeYear) qs.set('academic_year', activeYear);

      const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary?${qs.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch bulk attendance');
      const data = await res.json();

      const students = (data.students || []).map((s: any) => ({
        ...s,
        present_days: s.present_days ?? 0,
        absent_days: s.absent_days ?? 0,
        remarks: s.remarks || ''
      }));
      setStudentRows(students);
      if (data.meta) {
        setFormData(prev => ({
          ...prev,
          fromDate: prev.fromDate || data.meta.from_date || '',
          toDate: prev.toDate || data.meta.to_date || '',
          totalDays: prev.totalDays || (data.meta.working_days ? String(data.meta.working_days) : '')
        }));
      }
    } catch (err) {
      console.error('Load students error:', err);
      setModal({ show: true, title: 'Error', message: 'Failed to load student data.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assignedClass && formData.exam) {
      loadStudents();
    }
  }, [assignedClass, formData.exam]);

  const updateStudentRow = (studentId: number, field: string, value: any) => {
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

  const handleTotalDaysChange = (val: string) => {
    const newTotal = parseInt(val) || 0;
    setFormData(prev => ({ ...prev, totalDays: val }));
    if (studentRows.length > 0 && newTotal >= 0) {
      setStudentRows(prev =>
        prev.map(row => {
          let present = row.present_days;
          if (newTotal > 0 && present > newTotal) present = newTotal;
          return { ...row, present_days: present, absent_days: newTotal > 0 ? newTotal - present : 0 };
        })
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number, field: string) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (isColumnWise) {
      const nextEl = document.getElementById(`${field}_${index + 1}`);
      if (nextEl) (nextEl as HTMLElement).focus();
    } else {
      if (field === 'present') {
        const nextEl = document.getElementById(`remarks_${index}`);
        if (nextEl) (nextEl as HTMLElement).focus();
      } else if (field === 'remarks') {
        const nextEl = document.getElementById(`present_${index + 1}`);
        if (nextEl) (nextEl as HTMLElement).focus();
      }
    }
  };

  const handleSave = async () => {
    if (!assignedClass || !formData.exam) {
      setModal({ show: true, title: 'Missing Info', message: 'Please select an exam before saving.', type: 'warning' });
      return;
    }
    if (studentRows.length === 0) {
      setModal({ show: true, title: 'No Data', message: 'No student data to save.', type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          exam_type_id: Number(formData.exam),
          class_id: Number(assignedClass.class_id),
          section_id: assignedClass.section_id ? Number(assignedClass.section_id) : null,
          academic_year: activeYear || null,
          from_date: formData.fromDate,
          to_date: formData.toDate,
          working_days: parseInt(formData.totalDays) || 0,
          records: studentRows.map((r: any) => ({
            student_id: r.student_id,
            present_days: r.present_days,
            absent_days: r.absent_days,
            remarks: r.remarks || ''
          }))
        })
      });
      if (!res.ok) throw new Error('Save failed');
      setModal({ show: true, title: 'Saved', message: 'Bulk exam attendance saved successfully!', type: 'success' });
    } catch (err) {
      console.error('Save error:', err);
      setModal({ show: true, title: 'Error', message: 'Failed to save bulk attendance.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const totalDays = parseInt(formData.totalDays) || 0;
    setStudentRows(prev =>
      prev.map(row => ({ ...row, present_days: 0, absent_days: totalDays, remarks: '' }))
    );
  };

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

  if (loadingClass) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>
        Loading your class assignment...
      </div>
    );
  }

  if (!assignedClass) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>
        <ClipboardList size={40} style={{ marginBottom: '12px', color: '#cbd5e1' }} />
        <h3 style={{ color: '#0f172a', marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>No Class Assignment</h3>
        <p style={{ margin: 0, fontSize: '13px' }}>You have not been assigned as a class teacher. Only assigned class teachers can manage exam attendance.</p>
      </div>
    );
  }

  return (
    <div className="module-container" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Controls */}
      <div className="ea-controls" style={{ flexWrap: 'wrap', gap: '16px', padding: '14px 20px 16px' }}>
        {/* Assigned Class Badge */}
        <div className="ea-field" style={{ minWidth: 220 }}>
          <label>Assigned Class</label>
          <div style={{ padding: '7px 8px', background: '#f0f9ff', border: '1.5px solid #bae6fd', borderRadius: '2px', color: '#0284c7', fontWeight: 600, fontSize: '13px' }}>
            {assignedClass.class_name}{assignedClass.section_name ? ` - ${assignedClass.section_name}` : ''}
          </div>
        </div>

        <div className="ea-field" style={{ minWidth: 200 }}>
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

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#475569', whiteSpace: 'nowrap', alignSelf: 'flex-end', paddingBottom: '6px' }}>
          <input type="checkbox" checked={isColumnWise} onChange={e => setIsColumnWise(e.target.checked)} />
          Column Wise Focus
        </label>
      </div>

      {/* Action Bar */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '0 20px' }}>
        <TableControls
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          hideAdd
          hideEntries
          hideExport
          hidePrint
          extraControls={
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              {filteredRows.length} of {studentRows.length} students
            </span>
          }
          rightControls={
            <>
              <Button
                onClick={() => setConfirmModal({ isOpen: true, title: 'Reset Attendance', message: 'This will reset all present/absent values to zero. Continue?', action: handleReset })}
                disabled={studentRows.length === 0}
                variant="outline"
                style={{ gap: '6px', opacity: studentRows.length === 0 ? 0.6 : 1 }}
              >
                <RotateCcw size={14} />
                Reset
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving || studentRows.length === 0 || !formData.exam}
                variant="primary"
                style={{ gap: '6px', opacity: (saving || studentRows.length === 0 || !formData.exam) ? 0.6 : 1 }}
              >
                <Save size={14} />
                {saving ? 'Saving...' : 'Save Attendance'}
              </Button>
            </>
          }
        />
      </div>

      {/* Table */}
      <div style={{ flex: 1, minHeight: 0, background: '#fff', padding: '16px 20px 20px' }}>
        {loading ? (
          <Spinner container text="Loading student data..." />
        ) : !formData.exam ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
            Select an Exam Type to load student attendance data.
          </div>
        ) : filteredRows.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
            No students found.
          </div>
        ) : (
          <div className="data-table-container" style={{ height: '100%', overflowY: 'auto' }}>
            <table className="data-table" style={{ minWidth: '600px' }}>
              <thead>
                <tr>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, width: '50px', textAlign: 'center' }}>#</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'center' }}>Roll No</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'left', minWidth: '200px' }}>Student Name</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'center' }}>Adm. No</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'center', background: '#dbeafe', color: '#1d4ed8' }}>Present Days</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'center', background: '#fee2e2', color: '#b91c1c' }}>Absent Days</th>
                  <th style={{ position: 'sticky', top: 0, zIndex: 5, textAlign: 'left', minWidth: '160px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row: any, idx: number) => {
                  const absentPct = totalDaysNum > 0 ? (row.absent_days / totalDaysNum) * 100 : 0;
                  const isHighAbsent = absentPct >= 25;
                  return (
                    <tr key={row.student_id}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ textAlign: 'center' }}>{row.roll_no}</td>
                      <td style={{ fontWeight: 600 }}>{row.student_name}</td>
                      <td style={{ textAlign: 'center', color: '#64748b', fontSize: '12px' }}>{row.admission_no}</td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          id={`present_${idx}`}
                          type="number"
                          min="0"
                          max={totalDaysNum || undefined}
                          value={row.present_days}
                          onChange={e => updateStudentRow(row.student_id, 'present_days', e.target.value)}
                          onKeyDown={e => handleKeyDown(e, idx, 'present')}
                          style={{ width: '70px', height: '30px', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'center', fontSize: '13px', outline: 'none', padding: '0 6px', background: '#f0f9ff' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 600, color: isHighAbsent ? '#dc2626' : '#334155' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {row.absent_days}
                          {isHighAbsent && <AlertTriangle size={12} title="High absenteeism" />}
                        </span>
                      </td>
                      <td>
                        <input
                          id={`remarks_${idx}`}
                          type="text"
                          value={row.remarks}
                          maxLength={255}
                          onChange={e => updateStudentRow(row.student_id, 'remarks', e.target.value)}
                          onKeyDown={e => handleKeyDown(e, idx, 'remarks')}
                          style={{ width: '100%', height: '30px', border: '1px solid #e2e8f0', borderRadius: '4px', fontSize: '12px', outline: 'none', padding: '0 8px' }}
                          placeholder="Optional remarks..."
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal({ ...modal, show: false })}
      />
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel="Confirm"
        onConfirm={() => {
          if (confirmModal.action) confirmModal.action();
          setConfirmModal({ ...confirmModal, isOpen: false });
        }}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
      />
    </div>
  );
};

export default TeacherBulkAttendancePage;