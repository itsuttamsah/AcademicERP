import React, { useState, useEffect, useMemo } from 'react';
import { ClipboardList, BarChart3 } from 'lucide-react';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import { calculateTabulation } from '../../../../pages/ExaminationManagement/TabulationChart/TabulationService';
import TabulationGrid from '../../../../pages/ExaminationManagement/TabulationChart/TabulationGrid';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import Button from '../../../../components/ui/Button';

const TeacherTabulationPage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [loadingClass, setLoadingClass] = useState(true);

  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({});

  const [formData, setFormData] = useState({ exam: '', reportType: 'Normal', search: '' });
  const [generating, setGenerating] = useState(false);
  const [tabulationData, setTabulationData] = useState<any>(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'warning' as string });

  // 1. Load teacher's assigned class
  useEffect(() => {
    const fetchClass = async () => {
      setLoadingClass(true);
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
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

  // 2. Load exam types, grades, divisions, config
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        const [resExams, gRes, dRes, cRes] = await Promise.all([
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, { headers }),
          fetch(`${API_URL}/api/grades`, { headers }),
          fetch(`${API_URL}/api/divisions`, { headers }),
          fetch(`${API_URL}/api/exam-setup/general-config`, { headers })
        ]);
        if (resExams.ok) setExamTypes(await resExams.json());
        if (gRes.ok) setGrades(await gRes.json());
        if (dRes.ok) setDivisions(await dRes.json());
        if (cRes.ok) {
          const cfg = await cRes.json();
          setConfig(Array.isArray(cfg) ? cfg[0] : cfg);
        }
      } catch (err) {
        console.error('Initial fetch failed', err);
      }
    };
    fetchInitial();
  }, [token, activeYear]);

  const examOptions = useMemo(() => {
    return examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name }));
  }, [examTypes]);

  const reportOptions = [
    { value: 'Normal', label: 'Normal' },
    { value: 'Grading', label: 'Grading' },
    { value: 'Normal A4 TH_PR', label: 'Normal A4 TH_PR' }
  ];

  const handleGenerate = async () => {
    if (!assignedClass || !formData.exam) return;

    setGenerating(true);
    setTabulationData(null);

    const classId = assignedClass.class_id;
    const sectionId = assignedClass.section_id || '';

    try {
      const headers = { 'Authorization': `Bearer ${token}` };

      // Enforce: class-teacher-only + publish-gated access (server-side check —
      // this call itself is the source of truth, not just a UI convenience).
      const accessRes = await fetch(
        `${API_URL}/api/teacher-portal/tabulation-access?exam_type_id=${formData.exam}&class_id=${classId}&section_id=${sectionId}`,
        { headers }
      );
      const access = accessRes.ok ? await accessRes.json() : { allowed: false, reason: 'error' };
      if (!access.allowed) {
        setGenerating(false);
        setModal({
          show: true,
          title: 'Not Available Yet',
          message: access.reason === 'not_published'
            ? 'Results for this exam have not been published yet. Check back once your coordinator publishes them.'
            : 'Tabulation is only available to the assigned class-teacher of a section.',
          type: 'warning',
        });
        return;
      }

      let studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}&status=active&academic_year=${activeYear || ''}`;
      if (sectionId) studentUrl += `&section_id=${sectionId}`;

      const [sRes, msRes, emRes, attRes] = await Promise.all([
        fetch(studentUrl, { headers }),
        fetch(`${API_URL}/api/mark-setups?class_id=${classId}&exam_type_id=${formData.exam}&section_id=${sectionId || ''}`, { headers }),
        fetch(`${API_URL}/api/exam-marks?class_id=${classId}&exam_type_id=${formData.exam}&section_id=${sectionId || ''}`, { headers }),
        fetch(`${API_URL}/api/exam-attendance/bulk-summary?exam_type_id=${formData.exam}&class_id=${classId}&section_id=${sectionId || ''}`, { headers })
      ]);

      const studentData = sRes.ok ? await sRes.json() : [];
      const msData = msRes.ok ? await msRes.json() : null;
      const emData = emRes.ok ? await emRes.json() : [];
      const attData = attRes.ok ? await attRes.json() : [];

      if (!msData) {
        setModal({
          show: true,
          title: 'Mark Setup Required',
          message: 'Mark setup has not been configured for this class and exam. Please ask the administrator to complete mark setup first.',
          type: 'warning'
        });
        setGenerating(false);
        return;
      }

      const calculated = calculateTabulation(config, studentData, msData, emData, grades, divisions, attData);
      const selectedExam = examTypes.find(e => String(e.id) === String(formData.exam));
      const className = `${assignedClass.class_name}${assignedClass.section_name ? ' - ' + assignedClass.section_name : ''}`;

      setTabulationData({
        results: calculated,
        subjects: msData.details,
        examName: selectedExam?.display_name || selectedExam?.name || selectedExam?.exam_name || '',
        className
      });
    } catch (err) {
      console.error('Generation failed', err);
      setModal({ show: true, title: 'Error', message: 'Failed to generate tabulation. Please try again.', type: 'error' });
    } finally {
      setGenerating(false);
    }
  };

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
        <p style={{ margin: 0, fontSize: '13px' }}>You have not been assigned as a class teacher. Only assigned class teachers can view the tabulation.</p>
      </div>
    );
  }

  return (
    <div className="module-container animate-fadeIn">
      {/* Header */}
      <div style={{ padding: '20px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '20px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        {/* Assigned Class Badge */}
        <div style={{ width: '250px' }}>
          <label style={labelStyle}>Assigned Class</label>
          <div style={{ padding: '8px 12px', background: '#f0f9ff', border: '1.5px solid #b4b6b6', borderRadius: '2px', color: '#979798', fontWeight: 600, fontSize: '13px' }}>
            {assignedClass.class_name}{assignedClass.section_name ? ` - ${assignedClass.section_name}` : ''}
          </div>
        </div>

        <div style={{ width: '220px' }}>
          <label style={labelStyle}>Exam</label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={v => setFormData({ ...formData, exam: v })}
            placeholder="Select Exam..."
          />
        </div>

        <div style={{ width: '200px' }}>
          <label style={labelStyle}>Report Type</label>
          <SearchableSelect
            options={reportOptions}
            value={formData.reportType}
            onChange={v => setFormData({ ...formData, reportType: v })}
          />
        </div>

        <Button
          variant="primary"
          onClick={handleGenerate}
          disabled={generating || !formData.exam}
          style={{ height: '34px', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: '2px', fontWeight: '600', fontSize: '13px', cursor: generating || !formData.exam ? 'not-allowed' : 'pointer' }}
        >
          {generating ? 'Generating...' : 'Generate Tabulation'}
        </Button>
      </div>

      {/* Content Area */}
      <div style={{ padding: '20px', overflow: 'auto' }}>
        {generating && (
          <div style={{ textAlign: 'center', padding: '80px 0' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#475569' }}>Processing Result Data...</h3>
            <p style={{ color: '#94a3b8', fontSize: '13px' }}>Calculating GPA, Division, and Ranks based on configuration.</p>
          </div>
        )}

        {!generating && tabulationData && (
          <TabulationGrid
            data={tabulationData}
            type={formData.reportType}
            config={config}
          />
        )}

        {!generating && !tabulationData && (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#94a3b8' }}>
            <BarChart3 size={48} style={{ marginBottom: '16px', color: '#cbd5e1' }} />
            <p style={{ fontSize: '14px', fontWeight: '500' }}>Select an exam type and click <strong>Generate Tabulation</strong> to view results.</p>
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
  letterSpacing: '0.2px'
};

export default TeacherTabulationPage;
