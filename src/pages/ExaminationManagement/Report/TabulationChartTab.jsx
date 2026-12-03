import React, { useState, useEffect, useMemo } from 'react';
import { RotateCcw, Printer } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import SearchableSelect from '@/components/SearchableSelect';
import apiClient from '@/utils/apiClient';
import { useSchedule } from '@/context/ScheduleContext';
import { Spinner } from '@/components/ui/Spinner';

const TabulationChartTab = () => {
  const { classes = [], sections = [], assignedSections = [], schoolInfo = {} } = useSchedule();
  const [examOptions, setExamOptions] = useState([]);
  const [formData, setFormData] = useState({ classId: '', sectionId: '', examId: '' });
  const [report, setReport] = useState(null); // { master, subjects, students }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  // Load exam types
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamOptions((data || []).map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })));
      } catch (err) { console.error(err); }
    };
    fetchExams();
  }, []);

  // Fetch tabulation data whenever class/section/exam changes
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

  // Build class+section dropdown options (same pattern as BlockMarksheetTab)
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

  const className = classes.find(c => String(c.id) === String(formData.classId))?.name
    || classes.find(c => String(c.id) === String(formData.classId))?.class_name || '';
  const examLabel = examOptions.find(e => e.value === formData.examId)?.label || '';

  const handlePrint = async () => {
    if (!report || !report.students?.length) return;
    setGeneratingPdf(true);
    try {
      const html = buildTabulationHTML(report, schoolInfo, className, examLabel);
      const container = document.createElement('div');
      container.innerHTML = html;
      const blob = await html2pdf().set({
        margin: 6.35,
        filename: `tabulation_chart_${new Date().getTime()}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
      }).from(container).output('blob');
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err) { console.error('PDF generation failed', err); }
    setGeneratingPdf(false);
  };

  return (
    <div className="animate-fadeIn" style={{ padding: '0' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', background: '#fff', display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Class / Section</label>
          <SearchableSelect
            options={classSectionOptions}
            value={formData.classId ? `${formData.classId}_${formData.sectionId || ''}` : ''}
            onChange={val => {
              const [cId, sId] = val.split('_');
              setFormData({ ...formData, classId: cId || '', sectionId: sId || '' });
            }}
            placeholder="Select Class / Section"
          />
        </div>
        <div style={{ width: '260px' }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect options={[{ value: '', label: 'Select Exam' }, ...examOptions]} value={formData.examId} onChange={val => setFormData({ ...formData, examId: val })} hideSearch={true} />
        </div>
        <button onClick={handlePrint} disabled={generatingPdf || !report?.students?.length}
          style={{ height: '36px', padding: '0 20px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', opacity: (generatingPdf || !report?.students?.length) ? 0.6 : 1 }}>
          <Printer size={15} /> {generatingPdf ? 'Generating...' : 'Print / PDF'}
        </button>
      </div>

      <div style={{ padding: '20px' }}>
        {loading && (
          <Spinner size="sm" text="Loading tabulation data..." container />
        )}

        {!loading && error && (
          <div style={{ padding: '16px 20px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {!loading && !error && !formData.classId && (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px 0', fontSize: '14px' }}>
            Select a Class and Exam Type to view the tabulation chart.
          </div>
        )}

        {!loading && report && report.students?.length > 0 && (
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={thStyle}>ROLL</th>
                  <th style={{ ...thStyle, textAlign: 'left' }}>STUDENT NAME</th>
                  {report.subjects.map(s => (
                    <th key={s.id} style={thStyle} colSpan={2}>{s.subject_name}</th>
                  ))}
                  <th style={thStyle}>TOTAL</th>
                  <th style={thStyle}>%</th>
                  <th style={thStyle}>GPA</th>
                  <th style={thStyle}>GRADE</th>
                  <th style={thStyle}>RESULT</th>
                </tr>
                <tr style={{ background: '#f8fafc' }}>
                  <th style={thStyle}></th>
                  <th style={thStyle}></th>
                  {report.subjects.map(s => (
                    <React.Fragment key={s.id}>
                      <th style={subThStyle}>OBT</th>
                      <th style={subThStyle}>GR</th>
                    </React.Fragment>
                  ))}
                  <th style={thStyle}></th>
                  <th style={thStyle}></th>
                  <th style={thStyle}></th>
                  <th style={thStyle}></th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {report.students.map(st => (
                  <tr key={st.student_id}>
                    <td style={tdStyle}>{st.roll_no}</td>
                    <td style={{ ...tdStyle, textAlign: 'left' }}>{`${st.first_name || ''} ${st.last_name || ''}`.trim()}</td>
                    {st.subjects.map(sub => (
                      <React.Fragment key={sub.setup_detail_id}>
                        <td style={tdStyle}>{sub.obtained ?? '-'}</td>
                        <td style={{ ...tdStyle, color: sub.result === 'Fail' ? '#dc2626' : '#0f172a', fontWeight: 600 }}>{sub.grade}</td>
                      </React.Fragment>
                    ))}
                    <td style={tdStyle}>{st.total_obtained}</td>
                    <td style={tdStyle}>{st.percentage !== null ? `${st.percentage}%` : '-'}</td>
                    <td style={tdStyle}>{st.gpa ?? '-'}</td>
                    <td style={tdStyle}>{st.overall_grade}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: st.result === 'Fail' ? '#dc2626' : (st.result === 'Pass' ? '#16a34a' : '#64748b') }}>{st.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && report && report.students?.length === 0 && !error && (
          <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px 0', fontSize: '14px' }}>
            No students found for this class/section.
          </div>
        )}
      </div>
    </div>
  );
};

function buildTabulationHTML(report, schoolInfo, className, examLabel) {
  const subjects = report.subjects;
  const rows = report.students.map(st => `
    <tr>
      <td>${st.roll_no || ''}</td>
      <td class="name-col">${`${st.first_name || ''} ${st.last_name || ''}`.trim()}</td>
      ${st.subjects.map(sub => `<td>${sub.obtained ?? '-'}</td><td>${sub.grade}</td>`).join('')}
      <td>${st.total_obtained}</td>
      <td>${st.percentage !== null ? st.percentage + '%' : '-'}</td>
      <td>${st.gpa ?? '-'}</td>
      <td>${st.overall_grade}</td>
      <td>${st.result}</td>
    </tr>
  `).join('');

  return `
    <style>
      @page { size: A4 landscape; margin: 8mm; }
      body { font-family: 'IBM Plex Sans', sans-serif; margin: 0; }
      .header { text-align: center; margin-bottom: 10px; }
      .school-name { font-size: 20px; font-weight: bold; text-transform: uppercase; margin: 0; }
      .address { font-size: 12px; margin: 2px 0; }
      .title { font-size: 14px; font-weight: bold; margin: 6px 0 2px; }
      table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
      th, td { border: 1px solid #000; padding: 4px; text-align: center; }
      .name-col { text-align: left; }
    </style>
    <div class="page">
      <div class="header">
        <p class="school-name">${schoolInfo.name || 'School Name'}</p>
        <p class="address">${schoolInfo.address || ''}</p>
        <p class="title">TABULATION CHART — ${className} — ${examLabel}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>Roll</th><th>Name</th>
            ${subjects.map(s => `<th colspan="2">${s.subject_name}</th>`).join('')}
            <th>Total</th><th>%</th><th>GPA</th><th>Grade</th><th>Result</th>
          </tr>
          <tr>
            <th></th><th></th>
            ${subjects.map(() => `<th>Obt</th><th>Gr</th>`).join('')}
            <th></th><th></th><th></th><th></th><th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

const labelStyle = { fontSize: '12px', color: '#64748b', fontWeight: '600', display: 'block', marginBottom: '5px' };
const thStyle = { padding: '8px 6px', borderBottom: '1px solid #e2e8f0', borderRight: '1px solid #f1f5f9', fontSize: '11px', fontWeight: 700, color: '#475569', whiteSpace: 'nowrap' };
const subThStyle = { ...thStyle, fontSize: '10px', color: '#94a3b8' };
const tdStyle = { padding: '6px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f8fafc', textAlign: 'center', whiteSpace: 'nowrap' };

export default TabulationChartTab;
