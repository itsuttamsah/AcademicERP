import React, { useState, useEffect } from 'react';
import { FileText, Download, Printer } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';

const ReExamOralSheetTab = () => {
  const [examId, setExamId] = useState('');
  const [reExamId, setReExamId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [classSectionId, setClassSectionId] = useState('');
  const [subject, setSubject] = useState('');
  const [noOfQuestions, setNoOfQuestions] = useState('');
  const [showSymbolNo, setShowSymbolNo] = useState(true);
  
  const [examOptions, setExamOptions] = useState([]);
  const [reExamOptions, setReExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [shiftPlans, setShiftPlans] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });
  const { activeYear, schoolInfo } = useSchedule();

  useEffect(() => {
    fetchOptions();
  }, []);

  const fetchOptions = async () => {
    try {
      const [exams, shifts, sections, students] = await Promise.all([
        apiClient.get(`/api/exam-types?academic_year=${activeYear}`),
        apiClient.get('/api/exam-shifts'),
        apiClient.get('/api/students/active-pairings'),
        apiClient.get(`/api/students?academic_year=${activeYear}`)
      ]);

      setExamOptions(exams.map(e => ({ value: e.id.toString(), label: e.name })));
      setShiftOptions(shifts.map(s => ({ value: s.id.toString(), label: s.name })));
      setClassOptions(sections.map(s => ({ 
        value: `${s.class_id}_${s.section_id}`, 
        label: (s.sectionName && s.sectionName !== 'No Section') ? `${s.className} - ${s.sectionName}` : s.className 
      })));
      setAllStudents(students);
    } catch (error) {
      console.error('Error fetching options:', error);
      setAlert({ show: true, title: 'Fetch Error', message: 'Failed to load initial data.', type: 'danger' });
    }
  };

  // Fetch Re-Exams when Exam Type changes
  useEffect(() => {
    if (examId) {
      fetchReExams();
    } else {
      setReExamOptions([]);
      setReExamId('');
    }
  }, [examId]);

  const fetchReExams = async () => {
    try {
      const data = await apiClient.get(`/api/re-exam-types?for_exam_id=${examId}&academic_year=${activeYear}`);
      setReExamOptions(data.map(r => ({ value: r.id.toString(), label: r.name })));
    } catch (error) {
      console.error('Error fetching re-exams:', error);
    }
  };

  useEffect(() => {
    if (!examId) { setShiftPlans([]); return; }
    (async () => {
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/shift-plans?exam_id=${examId}`);
        setShiftPlans(data);
      } catch (err) { console.error(err); }
    })();
  }, [examId]);

  const filteredClassOptions = React.useMemo(() => {
    if (!shiftId || shiftPlans.length === 0) return classOptions;
    const currentPlan = shiftPlans.find(p => p.shift_id.toString() === shiftId.toString());
    if (!currentPlan || !currentPlan.class_ids) return classOptions;
    return classOptions.filter(c => {
      const cId = c.value.split('_')[0];
      return currentPlan.class_ids.includes(cId);
    });
  }, [classOptions, shiftId, shiftPlans]);

  useEffect(() => {
    if (classSectionId) {
      fetchSubjects();
    } else {
      setSubjectOptions([]);
    }
  }, [classSectionId]);

  const fetchSubjects = async () => {
    try {
      const selected = classOptions.find(o => o.value === classSectionId);
      if (!selected) return;
      const [className, sectionName] = selected.label.split(' - ');
      
      const data = await apiClient.get(`/api/subject-mappings?academic_year=${activeYear}`);
      const matchingGroup = data.find(g => 
        String(g.class).trim() === String(className).trim() && 
        String(g.section).trim() === String(sectionName).trim()
      );

      if (matchingGroup) {
        const unique = [...new Set(matchingGroup.rows.map(r => r.subject))];
        setSubjectOptions(unique.map(s => ({ value: s, label: s })));
      } else {
        setSubjectOptions([]);
      }
    } catch (error) {
      console.error('Error fetching subjects:', error);
    }
  };

  const generateSheet = async () => {
    if (!examId || !reExamId || !shiftId || !classSectionId || !subject || !noOfQuestions) {
      setAlert({ show: true, title: 'Selection Missing', message: 'Please select all filters including the Re-Exam type.', type: 'warning' });
      return;
    }

    setIsLoading(true);
    try {
      const [cId, sId] = classSectionId.split('_');
      const filteredStudents = allStudents.filter(s => 
        String(s.class_id) === String(cId) && 
        (String(s.section_id) === String(sId) || (!sId && !s.section_id))
      ).sort((a, b) => a.first_name.localeCompare(b.first_name));

      if (filteredStudents.length === 0) {
        setAlert({ show: true, title: 'No Students', message: 'No students found for the selected criteria.', type: 'info' });
        setIsLoading(false);
        return;
      }
      
      // Fetch real symbol numbers for this re-exam & class
      let symbolMap = {};
      try {
        const symUrl = `/api/exam-symbol-numbers?exam_id=${reExamId}&class_id=${cId}&academic_year=${activeYear}${sId ? `&section_id=${sId}` : ''}`;
        const symData = await apiClient.get(symUrl);
        if (Array.isArray(symData)) {
          symData.forEach(r => { symbolMap[String(r.student_id)] = r.symbol_no || ''; });
        }
      } catch (e) { console.warn('Symbol number fetch failed', e); }

      // Merge symbol numbers into students
      const studentsWithSymbols = filteredStudents.map(s => ({
        ...s,
        symbol_no: symbolMap[String(s.id)] || s.symbol_no || s.exam_symbol || ''
      }));

      const selectedExam = examOptions.find(e => e.value === examId);
      const selectedReExam = reExamOptions.find(r => r.value === reExamId);
      const selectedShift = shiftOptions.find(s => s.value === shiftId);
      const selectedClass = classOptions.find(o => o.value === classSectionId);

      const html = buildOralSheetHTML(studentsWithSymbols, {
        exam: selectedExam?.label,
        reExam: selectedReExam?.label,
        shift: selectedShift?.label,
        classSection: selectedClass?.label,
        subject,
        qCount: parseInt(noOfQuestions),
        showSymbolNo
      });

      const worker = html2pdf().from(html).set({
        margin: 6.35,
        filename: `Oral_Sheet_${subject}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
        pagebreak: { mode: ['css', 'legacy'] }
      });

      const pdfBlob = await worker.output('blob');
      setPdfUrl(URL.createObjectURL(pdfBlob));
    } catch (error) {
      console.error('Error generating PDF:', error);
      setAlert({ show: true, title: 'Error', message: 'Failed to generate sheet.', type: 'danger' });
    } finally {
      setIsLoading(false);
    }
  };

  const buildOralSheetHTML = (students, info) => {
    const qCols = Array.from({ length: info.qCount }, (_, i) => `Q${i + 1}`);
    const studentsPerPage = 18;
    const pages = [];
    for (let i = 0; i < students.length; i += studentsPerPage) {
      pages.push(students.slice(i, i + studentsPerPage));
    }

    const htmlPages = pages.map((pageStudents, pageIdx) => `
      <div class="page" style="width: 277mm; height: 190mm; padding: 5mm; box-sizing: border-box; position: relative; font-family: 'IBM Plex Sans', sans-serif; overflow: hidden; ${pageIdx > 0 ? 'page-break-before: always;' : ''}">
        <div style="text-align: center; margin-bottom: 5px;">
          <p style="font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase;">${schoolInfo?.name || 'SCHOOL NAME'}</p>
          <p style="font-size: 14px; font-family: 'Monotype Corsiva', cursive, serif; margin: 2px 0;">${schoolInfo?.address || ''}</p>
          <p style="font-size: 16px; font-weight: bold; margin: 2px 0;">${info.exam || ''}</p>
          <p style="font-size: 15px; font-weight: bold; margin: 5px 0;">Re-Exam Oral / Practical Evaluation Sheet</p>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 5px; font-weight: bold; font-size: 13px;">
          <span>Subject: ${info.subject} | Class: ${info.classSection}</span>
          <span>Shift: ${info.shift || ''}</span>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <thead>
            <tr>
              <th style="border: 1px solid #000; padding: 4px; width: 40px;">S.N</th>
              ${info.showSymbolNo ? '<th style="border: 1px solid #000; padding: 4px; width: 100px;">Symbol No.</th>' : ''}
              <th style="border: 1px solid #000; padding: 4px; text-align: left; width: 220px;">Name of Student</th>
              ${qCols.map(q => `<th style="border: 1px solid #000; padding: 4px; width: 60px;">${q}</th>`).join('')}
              <th style="border: 1px solid #000; padding: 4px; width: 80px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${pageStudents.map((s, idx) => `
              <tr>
                <td style="border: 1px solid #000; padding: 4px; text-align: center;">${(pageIdx * studentsPerPage) + idx + 1}</td>
                ${info.showSymbolNo ? `<td style="border: 1px solid #000; padding: 4px; text-align: center;">${s.symbol_no || ''}</td>` : ''}
                <td style="border: 1px solid #000; padding: 4px 6px; text-align: left;">${s.first_name} ${s.last_name}</td>
                ${qCols.map(() => `<td style="border: 1px solid #000; padding: 4px;"></td>`).join('')}
                <td style="border: 1px solid #000; padding: 4px;"></td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        ${pageIdx === pages.length - 1 ? `
          <div style="margin-top: 20px; display: flex; justify-content: space-between; font-size: 12px; font-weight: bold;">
            <div style="border-top: 1px solid #000; width: 200px; text-align: center; padding-top: 5px;">Subject Teacher</div>
            <div style="border-top: 1px solid #000; width: 200px; text-align: center; padding-top: 5px;">HOD / Coordinator</div>
            <div style="border-top: 1px solid #000; width: 200px; text-align: center; padding-top: 5px;">Controller of Exam</div>
          </div>
        ` : ''}
      </div>
    `).join('');

    return `<html><head><style>@page { size: A4 landscape; margin: 6.35mm; } body { margin: 0; }</style></head><body>${htmlPages}</body></html>`;
  };

  return (
    <div style={styles.container}>
      <div style={styles.filterArea}>
        <div style={styles.filterRow}>
          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Select Examination</label>
            <SearchableSelect
              options={examOptions}
              value={examId}
              onChange={setExamId}
              placeholder="Choose Examination..."
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Select Re-Exam</label>
            <SearchableSelect
              options={reExamOptions}
              value={reExamId}
              onChange={setReExamId}
              placeholder="Choose Re-Exam..."
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Select Shift</label>
            <SearchableSelect 
              options={shiftOptions} 
              value={shiftId} 
              onChange={setShiftId} 
              placeholder="Select Shift" 
              menuPortalTarget={document.body} 
            />
          </div>
        </div>

        <div style={styles.filterRow}>
          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Select Class/Section</label>
            <SearchableSelect 
              options={filteredClassOptions} 
              value={classSectionId} 
              onChange={setClassSectionId} 
              placeholder="Select Class/Section" 
              menuPortalTarget={document.body} 
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Select Subject</label>
            <SearchableSelect 
              options={subjectOptions} 
              value={subject} 
              onChange={setSubject} 
              placeholder="Select Subject" 
              menuPortalTarget={document.body} 
            />
          </div>

          <div className="form-group" style={styles.filterField}>
            <label style={styles.label}>Enter No. of Question</label>
            <input 
              type="number" 
              style={styles.input} 
              value={noOfQuestions} 
              onChange={e => setNoOfQuestions(e.target.value)}
              placeholder="e.g. 5"
            />
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
          <input 
            type="checkbox" 
            id="showSymbolNo" 
            checked={showSymbolNo} 
            onChange={e => setShowSymbolNo(e.target.checked)} 
            style={{ cursor: 'pointer', width: '18px', height: '18px' }}
          />
          <label htmlFor="showSymbolNo" style={{ fontSize: '13px', fontWeight: '500', color: '#64748b', cursor: 'pointer' }}>
            Show Symbol No.
          </label>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button 
            style={{...styles.generateBtn, opacity: isLoading ? 0.7 : 1}} 
            onClick={generateSheet}
            disabled={isLoading}
          >
            {isLoading ? 'Generating...' : 'Generate Sheet'}
          </button>
        </div>
      </div>

      {pdfUrl && (
        <div style={styles.previewContainer}>
          <div style={styles.previewHeader}>
            <span style={styles.previewTitle}>
              <FileText size={18} color="#38bdf8" /> RE-EXAM ORAL SHEET PREVIEW
            </span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                onClick={() => window.open(pdfUrl)} 
                style={styles.iconBtn}
                title="Print / Download"
              >
                <Printer size={16} />
              </button>
            </div>
          </div>
          <div style={styles.pdfViewer}>
            <iframe 
              src={pdfUrl} 
              style={{ width: '100%', height: '600px', border: 'none' }}
              title="Re-Exam Oral Sheet Preview"
            />
          </div>
        </div>
      )}

      <AlertModal 
        {...alert} 
        onClose={() => setAlert({ ...alert, show: false })} 
      />
    </div>
  );
};

const styles = {
  container: { padding: '16px 20px 0 20px', background: '#fff', minHeight: 'calc(100vh - 100px)' },
  filterArea: { marginBottom: '25px' },
  filterRow: { display: 'flex', gap: '20px', marginBottom: '20px', alignItems: 'flex-end' },
  filterField: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '12px', fontWeight: '600', color: '#64748b' },
  input: { height: '38px', padding: '0 10px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#fff', outline: 'none', width: '100%', boxSizing: 'border-box' },
  generateBtn: { height: '34px', width: '100%', maxWidth: '150px', padding: '0 14px', background: '#0583ad', color: '#fff', border: '1px solid #0583ad', borderRadius: '4px', fontWeight: '600', cursor: 'pointer', fontSize: '13px', transition: 'all 0.2s', whiteSpace: 'nowrap' },
  
  previewContainer: { marginTop: '20px', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden', background: '#f1f5f9', padding: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' },
  previewHeader: { padding: '12px 20px', background: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '6px 6px 0 0' },
  previewTitle: { fontWeight: '600', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' },
  iconBtn: { padding: '6px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', cursor: 'pointer', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  pdfViewer: { background: '#fff', padding: '8px', borderRadius: '0 0 6px 6px' }
};

export default ReExamOralSheetTab;
