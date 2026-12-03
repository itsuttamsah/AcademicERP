import React, { useState, useEffect, useMemo } from 'react';
import { FileText, Search, UserRound } from 'lucide-react';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import Button from '../../../../components/ui/Button';
import { Spinner } from '../../../../components/ui/Spinner';

const TeacherMarksheetPage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [loadingClass, setLoadingClass] = useState(true);
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedReport, setSelectedReport] = useState('normal');
  const [searchTerm, setSearchTerm] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [subjectHeaders, setSubjectHeaders] = useState<any[]>([]);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'warning' as string });

  useEffect(() => {
    const fetchClass = async () => {
      setLoadingClass(true);
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
          headers: { Authorization: `Bearer ${token}` },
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

    if (token) fetchClass();
  }, [token]);

  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const res = await fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setExamTypes(await res.json());
        }
      } catch (err) {
        console.error('Failed to load exam types', err);
      }
    };

    if (token) fetchExamTypes();
  }, [token, activeYear]);

  const classLabel = useMemo(() => {
    if (!assignedClass) return 'No class assigned';
    return `${assignedClass.class_name || assignedClass.name || ''}${assignedClass.section_name ? ` - ${assignedClass.section_name}` : ''}`;
  }, [assignedClass]);

  const examOptions = useMemo(
    () => examTypes.map((exam) => ({
      value: String(exam.id),
      label: exam.display_name || exam.name || exam.exam_name || `Exam ${exam.id}`,
    })),
    [examTypes],
  );

  const reportOptions = useMemo(
    () => [
      { value: 'normal', label: 'Normal' },
      { value: 'grading', label: 'Grading' },
      { value: 'aggregate', label: 'Aggregate' },
      { value: 'result-dispatch', label: 'Result Dispatch' },
    ],
    [],
  );

  const handleGenerate = async () => {
    if (!assignedClass || !selectedExam) {
      setModal({
        show: true,
        title: 'Select an exam',
        message: 'Please choose an exam type to view the marksheet for your assigned class.',
        type: 'warning',
      });
      return;
    }

    setLoadingMarks(true);

    try {
      const classId = assignedClass.class_id;
      const sectionId = assignedClass.section_id || '';
      const headers = { Authorization: `Bearer ${token}` };

      const accessRes = await fetch(
        `${API_URL}/api/teacher-portal/tabulation-access?exam_type_id=${selectedExam}&class_id=${classId}&section_id=${sectionId}`,
        { headers },
      );
      const access = accessRes.ok ? await accessRes.json() : { allowed: false, reason: 'error' };

      if (!access.allowed) {
        setRows([]);
        setSubjectHeaders([]);
        setLoadingMarks(false);
        setModal({
          show: true,
          title: 'Not Available Yet',
          message: access.reason === 'not_published'
            ? 'Marks for this exam have not been published yet. Please check again later.'
            : 'Marksheet is only available to the assigned class teacher of the section.',
          type: 'warning',
        });
        return;
      }

      const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}&status=active&academic_year=${activeYear || ''}`;
      const finalStudentUrl = sectionId ? `${studentUrl}&section_id=${sectionId}` : studentUrl;

      const [studentRes, markSetupRes, examMarksRes] = await Promise.all([
        fetch(finalStudentUrl, { headers }),
        fetch(`${API_URL}/api/mark-setups?class_id=${classId}&exam_type_id=${selectedExam}&section_id=${sectionId || ''}`, { headers }),
        fetch(`${API_URL}/api/exam-marks?class_id=${classId}&exam_type_id=${selectedExam}&section_id=${sectionId || ''}`, { headers }),
      ]);

      const studentsData = studentRes.ok ? await studentRes.json() : [];
      const marksSetupData = markSetupRes.ok ? await markSetupRes.json() : null;
      const marksData = examMarksRes.ok ? await examMarksRes.json() : [];

      if (!marksSetupData) {
        setRows([]);
        setSubjectHeaders([]);
        setModal({
          show: true,
          title: 'Mark Setup Required',
          message: 'Mark setup has not been configured for this class and exam yet.',
          type: 'warning',
        });
        setLoadingMarks(false);
        return;
      }

      const headersList = Array.isArray(marksSetupData.details)
        ? marksSetupData.details.map((subject: any, idx: number) => ({
            // Include subject_type/paper_type + index so Theory vs Practical
            // columns of the same subject get unique keys.
            key: `${subject.subject_id || subject.id || subject.code || subject.subject_code}-${subject.subject_type || subject.paper_type || subject.type || idx}`,
            label: subject.subject_name || subject.name || subject.subject || 'Subject',
          }))
        : [];

      setSubjectHeaders(headersList);

      const generatedRows = studentsData.map((student: any) => {
        const marksBySubject = new Map();
        (Array.isArray(marksData) ? marksData : []).forEach((mark: any) => {
          const studentId = String(mark.student_id ?? mark.studentId ?? mark.id ?? '');
          if (String(student.id) === studentId) {
            const subjectKey = String(mark.subject_id ?? mark.subjectId ?? mark.subject_code ?? mark.subject ?? '');
            const value =
              mark.total != null
                ? mark.total
                : mark.obtained != null
                  ? mark.obtained
                  : mark.mark != null
                    ? mark.mark
                    : mark.theory != null || mark.practical != null
                      ? `${mark.theory ?? 0} / ${mark.practical ?? 0}`
                      : '';
            marksBySubject.set(subjectKey, value);
          }
        });

        return {
          id: student.id,
          studentName: `${student.first_name || ''} ${student.last_name || ''}`.trim() || 'Unnamed Student',
          rollNo: student.roll_no || '—',
          studentId: student.id,
          subjectMarks: Object.fromEntries(
            headersList.map((subject: any) => [subject.key, marksBySubject.get(subject.key) ?? '—'])
          ),
        };
      });

      setRows(generatedRows);
    } catch (err) {
      console.error('Marksheet generation failed', err);
      setModal({
        show: true,
        title: 'Error',
        message: 'Failed to load marksheet data. Please try again.',
        type: 'error',
      });
    } finally {
      setLoadingMarks(false);
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      return (
        row.studentName.toLowerCase().includes(q) ||
        String(row.rollNo).toLowerCase().includes(q) ||
        String(row.studentId).toLowerCase().includes(q)
      );
    });
  }, [rows, searchTerm]);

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
        <FileText size={40} style={{ marginBottom: '12px', color: '#cbd5e1' }} />
        <h3 style={{ color: '#0f172a', marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>No Class Assignment</h3>
        <p style={{ margin: 0, fontSize: '13px' }}>Only the assigned class teacher can view this marksheet.</p>
      </div>
    );
  }

  return (
    <div className="module-container animate-fadeIn">
      <div style={{ padding: '20px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '20px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Assigned Class</label>
          <div style={{ padding: '7px 12px', background: '#f0f9ff', border: '1.5px solid #b3b4b5', borderRadius: '2px', color: '#9fa1a2', fontWeight: 600, fontSize: '13px' }}>
            {classLabel}
          </div>
        </div>

        <div style={{ width: '220px' }}>
          <label style={labelStyle}>Exam</label>
          <SearchableSelect
            options={examOptions}
            value={selectedExam}
            onChange={setSelectedExam}
            placeholder="Select Exam..."
          />
        </div>

        <div style={{ width: '210px' }}>
          <label style={labelStyle}>Report</label>
          <SearchableSelect
            options={reportOptions}
            value={selectedReport}
            onChange={setSelectedReport}
            placeholder="Select Report"
          />
        </div>

        <Button
          variant="primary"
          onClick={handleGenerate}
          disabled={loadingMarks || !selectedExam}
          loading={loadingMarks}
          style={{ height: '34px', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: '2px', fontWeight: '600', fontSize: '13px', cursor: loadingMarks || !selectedExam ? 'not-allowed' : 'pointer' }}
        >
          View Marksheet
        </Button>
      </div>

      <div style={{ padding: '20px' }}>
        {rows.length > 0 || searchTerm ? (
          <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'flex-end' }}>
            <div style={{ position: 'relative', width: 260 }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student..."
                style={{
                  width: '100%',
                  height: '34px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  background: '#fff',
                  color: '#0f172a',
                  padding: '0 10px 0 32px',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
            </div>
          </div>
        ) : null}

        {loadingMarks ? (
          <Spinner text="Loading marksheet records..." container />
        ) : filteredRows.length === 0 && rows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#94a3b8' }}>
            <UserRound size={40} style={{ marginBottom: '14px', color: '#cbd5e1' }} />
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 500 }}>Select an exam and report type to preview marks for this class.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '12px', fontWeight: 700, color: '#334155', letterSpacing: '0.3px', textTransform: 'uppercase' }}>
              {reportOptions.find((opt) => opt.value === selectedReport)?.label || 'Normal'} Marksheet
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={thStyle}>#</th>
                  <th style={thStyle}>Roll No.</th>
                  <th style={thStyle}>Student</th>
                  {subjectHeaders.map((subject: any) => (
                    <th key={subject.key} style={thStyle}>{subject.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, index) => (
                  <tr key={row.id} style={{ background: index % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    <td style={tdStyle}>{index + 1}</td>
                    <td style={tdStyle}>{row.rollNo}</td>
                    <td style={{ ...tdStyle, textAlign: 'left', minWidth: 220 }}>{row.studentName}</td>
                    {subjectHeaders.map((subject: any) => (
                      <td key={`${row.id}-${subject.key}`} style={tdStyle}>{row.subjectMarks[subject.key] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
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
    </div>
  );
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11.5px',
  color: '#64748b',
  marginBottom: '8px',
  fontWeight: '800',
  textTransform: 'uppercase',
  letterSpacing: '0.2px',
};

const thStyle: React.CSSProperties = {
  padding: '12px 10px',
  borderBottom: '1px solid #e2e8f0',
  textAlign: 'center',
  fontSize: '12px',
  color: '#334155',
  fontWeight: 700,
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '10px',
  borderBottom: '1px solid #e2e8f0',
  textAlign: 'center',
  fontSize: '12.5px',
  color: '#0f172a',
};

export default TeacherMarksheetPage;
