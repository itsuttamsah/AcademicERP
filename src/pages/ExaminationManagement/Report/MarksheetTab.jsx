import React, { useState, useEffect, useMemo } from 'react';
import { RotateCcw, Printer } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import { Spinner } from '@/components/ui/Spinner';

const MarksheetTab = () => {
  const { classes = [], sections = [], assignedSections = [], schoolInfo = {} } = useSchedule();
  const [examOptions, setExamOptions] = useState([]);
  const [formData, setFormData] = useState({ classId: '', sectionId: '', examId: '', studentId: '' });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamOptions((data || []).map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })));
      } catch (err) { console.error(err); }
    };
    fetchExams();
  }, []);

  useEffect(() => {
    if (!formData.classId || !formData.examId) { setReport(null); return; }
    const fetchReport = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await apiClient.get('/api/tabulation', {
          params: {
            class_id: formData.classId,
            section_id: formData.sectionId || '',
            exam_id: formData.examId,
          }
        });
        if (data.message) { setError(data.message); }
        setReport(data);
      } catch (err) {
        console.error(err);
        setError(err.message || 'Could not connect to the server.');
        setReport(null);
      } finally { setLoading(false); }
    };
    fetchReport();
  }, [formData.classId, formData.sectionId, formData.examId]);

  const classSectionOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Select Class / Section' }];
    classes.forEach(c => {
      const clsName = c.name || c.class_name || 'Unnamed';
      opts.push({ value: `${c.id}_`, label: clsName });
      const assigned = (assignedSections || []).filter(as => String(as.class_id) === String(c.id));
      assigned.forEach(as => {
        const sec = sections.find(s => String(s.id) === String(as.section_id));
        if (sec) opts.push({ value: `${c.id}_${sec.id}`, label: `${clsName} - ${sec.name || sec.section_name}` });
      });
    });
    return opts;
  }, [classes, sections, assignedSections]);

  const studentOptions = useMemo(() => {
    if (!report?.students) return [{ value: '', label: 'All Students' }];
    return [
      { value: '', label: 'All Students' },
      ...report.students.map(s => ({ value: String(s.student_id), label: `${s.roll_no || ''} - ${s.first_name || ''} ${s.last_name || ''}`.trim() }))
    ];
  }, [report]);

  const className = classes.find(c => String(c.id) === String(formData.classId))?.name
    || classes.find(c => String(c.id) === String(formData.classId))?.class_name || '';
  const examLabel = examOptions.find(e => e.value === formData.examId)?.label || '';

  const studentsToShow = useMemo(() => {
    if (!report?.students) return [];
    if (!formData.studentId) return report.students;
    return report.students.filter(s => String(s.student_id) === String(formData.studentId));
  }, [report, formData.studentId]);

  // For performance, limit the on-screen React render preview to 5 students when viewing the entire class.
  // The Print/PDF function will still use the full studentsToShow array.
  const previewStudents = useMemo(() => {
    if (!studentsToShow.length) return [];
    if (!formData.studentId && studentsToShow.length > 5) {
      return studentsToShow.slice(0, 5);
    }
    return studentsToShow;
  }, [studentsToShow, formData.studentId]);

  const handlePrint = () => {
    if (!studentsToShow.length) return;
    setGeneratingPdf(true);
    setTimeout(() => {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Please allow pop-ups to print/preview marksheets.');
        setGeneratingPdf(false);
        return;
      }
      const html = buildMarksheetHTML(studentsToShow, schoolInfo, className, examLabel);
      const docHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Marksheet Print Preview</title>
            <style>
              @media print {
                body { margin: 0; }
              }
            </style>
          </head>
          <body>
            ${html}
            <script>
              window.onload = () => {
                setTimeout(() => {
                  window.print();
                }, 500);
              };
            </script>
          </body>
        </html>
      `;
      printWindow.document.write(docHtml);
      printWindow.document.close();
      setGeneratingPdf(false);
    }, 100);
  };

  return (
    <div className="animate-fadeIn" style={{ padding: '0' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', background: '#fff', display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '240px' }}>
          <label style={labelStyle}>Class / Section</label>
          <SearchableSelect
            options={classSectionOptions}
            value={formData.classId ? `${formData.classId}_${formData.sectionId || ''}` : ''}
            onChange={val => {
              const [cId, sId] = val.split('_');
              setFormData({ ...formData, classId: cId || '', sectionId: sId || '', studentId: '' });
            }}
            placeholder="Select Class / Section"
          />
        </div>
        <div style={{ width: '220px' }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect options={[{ value: '', label: 'Select Exam' }, ...examOptions]} value={formData.examId} onChange={val => setFormData({ ...formData, examId: val, studentId: '' })} hideSearch={true} />
        </div>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Student</label>
          <SearchableSelect options={studentOptions} value={formData.studentId} onChange={val => setFormData({ ...formData, studentId: val })} />
        </div>
        <button onClick={handlePrint} disabled={generatingPdf || !studentsToShow.length}
          style={{ height: '36px', padding: '0 20px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', opacity: (generatingPdf || !studentsToShow.length) ? 0.6 : 1 }}>
          <Printer size={15} /> {generatingPdf ? 'Generating...' : 'Print / PDF'}
        </button>
      </div>

      <div style={{ padding: '20px' }}>
        {loading && (
          <Spinner size="sm" text="Loading marksheet data..." container />
        )}

        {!loading && error && (
          <div style={{ padding: '16px 20px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {!loading && !error && !formData.classId && (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px 0', fontSize: '14px' }}>
            Select a Class and Exam Type to view marksheets.
          </div>
        )}

        {!loading && report && studentsToShow.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {!formData.studentId && studentsToShow.length > 5 && (
              <div style={{ padding: '12px 16px', background: '#f8fafc', color: '#64748b', fontSize: '13px', borderRadius: '6px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Showing preview for the first 5 students (out of {studentsToShow.length}).</span>
                <span style={{ fontSize: '12px' }}>Click "Print / PDF" above to generate the document for all {studentsToShow.length} students.</span>
              </div>
            )}
            {previewStudents.map(st => (
              <MarksheetPreview key={st.student_id} student={st} subjects={report.subjects} schoolInfo={schoolInfo} className={className} examLabel={examLabel} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const MarksheetPreview = ({ student, schoolInfo, className, examLabel }) => (
  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '24px', background: '#fff', maxWidth: '720px' }}>
    <div style={{ textAlign: 'center', marginBottom: '12px' }}>
      <div style={{ fontWeight: 700, fontSize: '18px', textTransform: 'uppercase' }}>{schoolInfo.name || 'School Name'}</div>
      <div style={{ fontSize: '12px', color: '#64748b' }}>{schoolInfo.address || ''}</div>
      <div style={{ fontWeight: 700, fontSize: '13px', marginTop: '6px' }}>MARKSHEET — {className} — {examLabel}</div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '10px' }}>
      <span><strong>Name:</strong> {`${student.first_name || ''} ${student.last_name || ''}`.trim()}</span>
      <span><strong>Roll No:</strong> {student.roll_no}</span>
      <span><strong>Reg. No:</strong> {student.registration_no}</span>
    </div>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
      <thead>
        <tr style={{ background: '#f8fafc' }}>
          <th style={thStyle}>Subject</th>
          <th style={thStyle}>Full Marks</th>
          <th style={thStyle}>Obtained</th>
          <th style={thStyle}>Grade</th>
          <th style={thStyle}>Result</th>
        </tr>
      </thead>
      <tbody>
        {student.subjects.map(sub => (
          <tr key={sub.setup_detail_id}>
            <td style={{ ...tdStyle, textAlign: 'left' }}>{sub.subject_name}</td>
            <td style={tdStyle}>{sub.full_marks}</td>
            <td style={tdStyle}>{sub.obtained ?? '-'}</td>
            <td style={{ ...tdStyle, fontWeight: 600, color: sub.result === 'Fail' ? '#dc2626' : '#0f172a' }}>{sub.grade}</td>
            <td style={tdStyle}>{sub.result}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px', fontSize: '13px', fontWeight: 600 }}>
      <span>Total: {student.total_obtained} / {student.total_full}</span>
      <span>Percentage: {student.percentage !== null ? `${student.percentage}%` : '-'}</span>
      <span>GPA: {student.gpa ?? '-'}</span>
      <span style={{ color: student.result === 'Fail' ? '#dc2626' : '#16a34a' }}>Result: {student.result}</span>
    </div>
  </div>
);

function buildMarksheetHTML(students, schoolInfo, className, examLabel) {
  const pages = students.map(st => `
    <div class="page">
      <div class="header">
        <p class="school-name">${schoolInfo.name || 'School Name'}</p>
        <p class="address">${schoolInfo.address || ''}</p>
        <p class="title">MARKSHEET — ${className} — ${examLabel}</p>
      </div>
      <div class="meta-row">
        <span>Name: ${`${st.first_name || ''} ${st.last_name || ''}`.trim()}</span>
        <span>Roll No: ${st.roll_no || ''}</span>
        <span>Reg. No: ${st.registration_no || ''}</span>
      </div>
      <table>
        <thead><tr><th>Subject</th><th>Full Marks</th><th>Obtained</th><th>Grade</th><th>Result</th></tr></thead>
        <tbody>
          ${st.subjects.map(sub => `
            <tr>
              <td class="name-col">${sub.subject_name}</td>
              <td>${sub.full_marks}</td>
              <td>${sub.obtained ?? '-'}</td>
              <td>${sub.grade}</td>
              <td>${sub.result}</td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="summary-row">
        <span>Total: ${st.total_obtained} / ${st.total_full}</span>
        <span>Percentage: ${st.percentage !== null ? st.percentage + '%' : '-'}</span>
        <span>GPA: ${st.gpa ?? '-'}</span>
        <span>Result: ${st.result}</span>
      </div>
    </div>
  `).join('');

  return `
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: 'IBM Plex Sans', sans-serif; margin: 0; }
      .page { page-break-after: always; padding: 10px; }
      .header { text-align: center; margin-bottom: 12px; }
      .school-name { font-size: 20px; font-weight: bold; text-transform: uppercase; margin: 0; }
      .address { font-size: 12px; margin: 2px 0; }
      .title { font-size: 14px; font-weight: bold; margin: 8px 0; }
      .meta-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; font-weight: 600; }
      table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
      th, td { border: 1px solid #000; padding: 6px; text-align: center; }
      .name-col { text-align: left; }
      .summary-row { display: flex; justify-content: space-between; margin-top: 14px; font-size: 13px; font-weight: 600; }
    </style>
    ${pages}
  `;
}

const labelStyle = { fontSize: '12px', color: '#64748b', fontWeight: '600', display: 'block', marginBottom: '5px' };
const thStyle = { padding: '8px 6px', borderBottom: '1px solid #e2e8f0', fontSize: '11px', fontWeight: 700, color: '#475569' };
const tdStyle = { padding: '6px', borderBottom: '1px solid #f1f5f9', textAlign: 'center' };

export default MarksheetTab;
