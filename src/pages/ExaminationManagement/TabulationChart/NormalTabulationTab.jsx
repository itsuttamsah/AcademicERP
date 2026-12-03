import React, { useState, useMemo, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { calculateTabulation } from './TabulationService';
import TabulationGrid from './TabulationGrid';
import { Printer, FileDown } from 'lucide-react';
import ConfirmModal from '@/components/ConfirmModal';
import TableControls from '@/components/TableControls';
import Button from '@/components/ui/Button';

const NormalTabulationTab = () => {
  const { classes = [], sections = [], assignedSections = [], activeYear } = useSchedule();

  const [formData, setFormData] = useState({
    class: '',
    exam: '',
    filterSection: true,
    fromPublished: false,
    reportType: 'Normal'
  });

  const [classOptions, setClassOptions] = useState([]);  // built from context
  const [examTypes, setExamTypes] = useState([]);
  const [grades, setGrades] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [config, setConfig] = useState({});
  const [generating, setGenerating] = useState(false);
  const [tabulationData, setTabulationData] = useState(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'warning' });
  const [searchTerm, setSearchTerm] = useState('');

  // Build class options from ScheduleContext (same pattern as ClassWiseMarksTab)
  useEffect(() => {
    const options = [{ value: '', label: 'Select Class' }];
    classes.forEach(c => {
      const clsName = c.name || c.class_name || 'Unnamed';
      options.push({ value: `class_${c.id}`, label: clsName });
      if (assignedSections && sections) {
        const assignedForClass = assignedSections.filter(as => String(as.class_id) === String(c.id));
        assignedForClass.forEach(as => {
          const sec = sections.find(s => String(s.id) === String(as.section_id));
          if (sec) {
            options.push({
              value: `sec_${c.id}_${sec.id}`,
              label: `${clsName}-${sec.name || sec.section_name}`
            });
          }
        });
      }
    });
    setClassOptions(options);
  }, [classes, sections, assignedSections]);

  // Fetch exam types, grades, divisions, config
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const [resExams, gRes, dRes, cRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/grades'),
          apiClient.get('/api/divisions'),
          apiClient.get('/api/exam-setup/general-config')
        ]);
        if (Array.isArray(resExams)) setExamTypes(resExams);
        if (Array.isArray(gRes)) setGrades(gRes);
        if (Array.isArray(dRes)) setDivisions(dRes);
        if (cRes) {
          setConfig(Array.isArray(cRes) ? cRes[0] : cRes);
        }
      } catch (err) {
        console.error("Initial fetch failed", err);
      }
    };
    fetchInitial();
  }, [activeYear]);

  const examOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Select Exam' }];
    examTypes.forEach(e => {
      opts.push({ value: String(e.id), label: e.display_name || e.name || e.exam_name });
    });
    return opts;
  }, [examTypes]);

  const reportOptions = [
    { value: 'Normal', label: 'Normal' },
    { value: 'Grading', label: 'Grading' },
    { value: 'Normal A4 TH_PR', label: 'Normal A4 TH_PR' }
  ];

  const handleGenerate = async () => {
    if (!formData.class || !formData.exam) return;

    setGenerating(true);
    setTabulationData(null);
    try {
      let classId = '';
      let sectionId = '';
      if (formData.class.startsWith('class_')) {
        classId = formData.class.split('_')[1];
      } else if (formData.class.startsWith('sec_')) {
        const parts = formData.class.split('_');
        classId = parts[1];
        sectionId = parts[2];
      }

      // 1. Fetch Students
      let studentUrl = `/api/students?class_id=${classId}&status=active&academic_year=${activeYear || ''}`;
      if (sectionId) studentUrl += `&section_id=${sectionId}`;

      const [studentData, msData, emData, attRes] = await Promise.all([
        apiClient.get(studentUrl).catch(() => []),
        apiClient.get(`/api/mark-setups?class_id=${classId}&exam_type_id=${formData.exam}&section_id=${sectionId || ''}`).catch(() => null),
        apiClient.get(`/api/mark-entries?class_id=${classId}&exam_type_id=${formData.exam}&section_id=${sectionId || ''}`).catch(() => []),
        apiClient.get(`/api/exam-attendance/bulk-summary?exam_type_id=${formData.exam}&class_id=${classId}&section_id=${sectionId || ''}`).catch(() => ({ students: [] }))
      ]);

      if (!msData) {
        setModal({
          show: true,
          title: 'Mark Setup Required',
          message: 'Mark setup not found for this class and exam. Please complete Mark Setup first.',
          type: 'danger'
        });
        setGenerating(false);
        return;
      }

      // 5. Calculate with Attendance
      const calculated = calculateTabulation(config, studentData, msData, emData, grades, divisions, attRes);

      const selectedExam = examTypes.find(e => String(e.id) === String(formData.exam));
      const selectedClass = classOptions.find(c => c.value === formData.class);

      setTabulationData({
        results: calculated,
        subjects: msData.details,
        examName: selectedExam?.display_name || selectedExam?.name || selectedExam?.exam_name || '',
        className: selectedClass?.label || ''
      });

    } catch (err) {
      console.error("Generation failed", err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="tab-content animate-fadeIn" style={{ padding: '0', background: '#f8fafc' }}>

      {/* Header Filters */}
      <div style={{ padding: '20px 24px', background: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '20px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '200px' }}>
          <label style={labelStyle}>Class</label>
          <SearchableSelect options={classOptions} value={formData.class} onChange={v => setFormData({ ...formData, class: v })} placeholder="Select Class" />
        </div>
        <div style={{ width: '200px' }}>
          <label style={labelStyle}>Exam</label>
          <SearchableSelect options={examOptions} value={formData.exam} onChange={v => setFormData({ ...formData, exam: v })} placeholder="Select Exam" />
        </div>
        <div style={{ width: '220px' }}>
          <label style={labelStyle}>Select Report</label>
          <SearchableSelect options={reportOptions} value={formData.reportType} onChange={v => setFormData({ ...formData, reportType: v })} />
        </div>
        <TableControls
          searchValue={formData.search || ''}
          onSearchChange={v => setFormData({ ...formData, search: v })}
          hideAdd
          hideExport
          hidePrint
        />
        <Button
          variant="primary"
          onClick={handleGenerate}
          disabled={generating || !formData.class || !formData.exam}
          style={{ height: '38px', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0583ad', border: 'none', borderRadius: '4px', fontWeight: '700', fontSize: '14px', color: '#fff', cursor: 'pointer' }}
        >
          {generating ? 'Generating...' : 'Generate Chart'}
        </Button>
      </div>

      {/* Main View Area */}
      <div style={{ padding: '20px', overflow: 'hidden' }}>
        {tabulationData && (
          <TabulationGrid
            data={tabulationData}
            type={formData.reportType}
            config={config}
          />
        )}

        {generating && (
          <div style={{ textAlign: 'center', padding: '100px 0' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#475569' }}>Processing Result Data...</h3>
            <p style={{ color: '#94a3b8', fontSize: '13px' }}>Calculating GPA, Division, and Ranks based on configuration.</p>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ ...modal, show: false })}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        confirmLabel="Okay"
        cancelLabel=""
      />
    </div>
  );
};

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  color: '#64748b',
  marginBottom: '8px',
  fontWeight: '800',
  textTransform: 'uppercase',
  letterSpacing: '0.2px'
};

const Chk = ({ label, checked, onChange }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13.5px', color: '#1e293b', fontWeight: '600' }}>
    <div style={{
      width: '20px',
      height: '20px',
      border: checked ? '2px solid #0583ad' : '2px solid #cbd5e1',
      borderRadius: '4px',
      background: checked ? '#0583ad' : '#fff',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      transition: 'all 0.2s ease'
    }}>
      {checked && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      )}
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ display: 'none' }} />
    </div>
    {label}
  </label>
);

export default NormalTabulationTab;