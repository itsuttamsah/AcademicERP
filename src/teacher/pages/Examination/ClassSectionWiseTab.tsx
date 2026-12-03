import React, { useState, useEffect } from 'react';
import SearchableSelect from '../../../components/SearchableSelect';
import AlertModal from '../../../components/AlertModal';
import TableControls from '../../../components/TableControls';
import API_URL from '../../../config/api';
import { useTeacher } from '../../context/TeacherContext';
import { useSchedule } from '../../../context/ScheduleContext';

const ClassSectionWiseTab: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();
  const [formData, setFormData] = useState({ class: '', exam: '', subject: '', columnFocus: false });
  const [classes, setClasses] = useState<any[]>([]);
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(50);
  const [showSymbolNo, setShowSymbolNo] = useState(false);
  const [showBoardRegd, setShowBoardRegd] = useState(false);
  const [showGraceMarks, setShowGraceMarks] = useState(false);
  const [marksData, setMarksData] = useState<any[]>([]);
  const [subjectDetails, setSubjectDetails] = useState<any>(null);
  const [masterId, setMasterId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  // Initial Fetch: My Teaching Classes, Exam Types
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        
        const [resClasses, resExams] = await Promise.all([
          fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, { headers }),
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, { headers })
        ]);

        if (resClasses.ok) setClasses(await resClasses.json());
        if (resExams.ok) setExamTypes(await resExams.json());
      } catch (err) {
        console.error("Failed to load initial data", err);
      }
    };
    fetchInitialData();
  }, [token, activeYear]);

  // Fetch Subjects when Class changes
  useEffect(() => {
    const fetchSubjects = async () => {
      if (!formData.class) {
        setSubjects([]);
        return;
      }
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        const classId = formData.class.split('_')[1];
        const sectionId = formData.class.startsWith('sec_') ? formData.class.split('_')[2] : '';
        
        let url = `${API_URL}/api/teacher-portal/my-subjects?class_id=${classId}`;
        if (sectionId) url += `&section_id=${sectionId}`;
        
        const res = await fetch(url, { headers });
        if (res.ok) {
          setSubjects(await res.json());
        }
      } catch (err) {
        console.error("Failed to load subjects", err);
      }
    };
    fetchSubjects();
  }, [formData.class, token]);

  // Load Data when Class, Exam, and Subject are selected
  useEffect(() => {
    const loadData = async () => {
      setSetupError(null);
      if (!formData.class || !formData.exam || !formData.subject) {
        setMarksData([]);
        setMasterId(null);
        setSubjectDetails(null);
        return;
      }

      const classId = formData.class.split('_')[1];
      const sectionId = formData.class.startsWith('sec_') ? formData.class.split('_')[2] : '';
      
      setLoading(true);
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        
        let studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}`;
        if (sectionId) studentUrl += `&section_id=${sectionId}`;
        
        const setupUrl = `${API_URL}/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;
        const entriesUrl = `${API_URL}/api/mark-entries?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;

        const [resStudents, resSetup, resEntries] = await Promise.all([
          fetch(studentUrl, { headers }),
          fetch(setupUrl, { headers }),
          fetch(entriesUrl, { headers })
        ]);

        let mid = null;
        let subDetail = null;
        let setupData = null;

        if (resSetup.ok) {
          setupData = await resSetup.json();
          if (setupData && setupData.details) {
            mid = setupData.id;
            const selectedSub = subjects.find(s => String(s.id) === String(formData.subject));
            const selectedSubName = selectedSub ? selectedSub.subject_name : '';
            
            const found = setupData.details.find((d: any) => 
              d.subject_name && selectedSubName && 
              d.subject_name.toLowerCase().trim() === selectedSubName.toLowerCase().trim() && 
              d.is_included
            );
            if (found) {
              subDetail = {
                id: found.id,
                has_th: found.has_th ?? true,
                has_pr: found.has_pr ?? false,
                full_th: parseFloat(found.full_th) || 0,
                full_pr: parseFloat(found.full_pr) || 0,
                pass_th: parseFloat(found.pass_th) || 0,
                pass_pr: parseFloat(found.pass_pr) || 0,
              };
            }
          }
        }

        if (!mid || !subDetail) {
          setSetupError("No marks setup has been defined by the administrator for this class, exam type, and subject. You cannot enter marks.");
          setMarksData([]);
          setMasterId(null);
          setSubjectDetails(null);
          return;
        }

        setMasterId(mid);
        setSubjectDetails(subDetail);

        let existingEntries: any[] = [];
        if (resEntries.ok) existingEntries = await resEntries.json();

        if (resStudents.ok && subDetail) {
          let students = await resStudents.json();
          
          students.sort((a: any, b: any) => {
            const secA = (a.section_name || '').toLowerCase();
            const secB = (b.section_name || '').toLowerCase();
            if (secA < secB) return -1;
            if (secA > secB) return 1;
            const rollA = parseInt(a.roll_no) || 0;
            const rollB = parseInt(b.roll_no) || 0;
            return rollA - rollB;
          });

          const mapped = students.map((s: any) => {
            const secRoll = s.section_name ? `${s.section_name}-${s.roll_no || ''}` : (s.roll_no || '');
            const m = existingEntries.find((e: any) => e.student_id === s.id && String(e.setup_detail_id) === String(subDetail.id));
            
            const cleanVal = (v: any) => (v === null || v === undefined || v === '' || Number(v) === 0) ? '' : String(v);
            
            return {
              id: s.id,
              symbol_no: s.symbol_no || '',
              regd_no: s.registration_no || '',
              board_regd_no: s.board_regd_no || '',
              sec_roll_no: secRoll,
              student_name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
              th: m ? (m.is_absent_th == 1 ? 'AB' : cleanVal(m.obtain_th)) : '',
              pr: m ? (m.is_absent_pr == 1 ? 'AB' : cleanVal(m.obtain_pr)) : '',
              grace_th: m ? cleanVal(m.grace_th) : '',
              grace_pr: m ? cleanVal(m.grace_pr) : '',
              remarks: m ? (m.remarks || '') : ''
            };
          });
          setMarksData(mapped);
        } else {
          setMarksData([]);
        }
      } catch (err) {
        console.error('Failed to load data', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [formData.class, formData.exam, formData.subject, token]);

  const classOptions = classes.map(c => ({
    value: c.section_id ? `sec_${c.class_id}_${c.section_id}` : `class_${c.class_id}`,
    label: `${c.class_name}${c.section_name ? ' - ' + c.section_name : ''}`
  }));

  const examOptions = examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name }));
  const subjectOptions = subjects.map(s => ({ value: String(s.id), label: s.subject_name }));

  const handleInputChange = (studentId: number, field: string, value: string) => {
    setMarksData(prev => prev.map(m => m.id === studentId ? { ...m, [field]: value } : m));
  };

  const isValidMarksInput = (val: string) => {
    if (val === '') return true;
    if (/^[aA][bB]?$/.test(val)) return true;
    return /^\d*\.?\d*$/.test(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    const currentInput = e.target as HTMLInputElement;
    const tbody = currentInput.closest('tbody');
    if (!tbody) return;

    const allInputs = Array.from(tbody.querySelectorAll('.marks-input')) as HTMLInputElement[];
    const activeInputs = allInputs.filter(inp => !inp.disabled);
    const currentIndex = activeInputs.indexOf(currentInput);
    if (currentIndex === -1) return;

    let nextInput: HTMLInputElement | null = null;

    if (formData.columnFocus) {
      const currentRow = currentInput.closest('tr');
      if (currentRow) {
        const rowInputs = Array.from(currentRow.querySelectorAll('.marks-input')) as HTMLInputElement[];
        const activeRowInputs = rowInputs.filter(inp => !inp.disabled);
        const posInRow = activeRowInputs.indexOf(currentInput);
        if (posInRow < activeRowInputs.length - 1) {
          nextInput = activeRowInputs[posInRow + 1];
        } else {
          nextInput = activeInputs[currentIndex + 1] || null;
        }
      }
    } else {
      const currentRow = currentInput.closest('tr');
      if (currentRow) {
        const rowInputs = Array.from(currentRow.querySelectorAll('.marks-input')) as HTMLInputElement[];
        const activeRowInputs = rowInputs.filter(inp => !inp.disabled);
        const colsPerRow = activeRowInputs.length;
        const posInRow = activeRowInputs.indexOf(currentInput);
        const targetIndex = currentIndex - posInRow + colsPerRow + posInRow;
        nextInput = activeInputs[targetIndex] || null;
      }
    }

    if (nextInput) {
      nextInput.focus();
      nextInput.select();
    }
  };

  const handleSave = async () => {
    if (!formData.exam || marksData.length === 0 || !masterId || !subjectDetails) return;
    setLoading(true);
    try {
      const marksToSave = marksData.map(student => {
        return {
          student_id: student.id,
          master_id: masterId,
          setup_detail_id: subjectDetails.id,
          th: student.th || '',
          pr: student.pr || '',
          grace_th: student.grace_th || '',
          grace_pr: student.grace_pr || '',
          remarks: student.remarks || ''
        };
      }).filter(m => m.th !== '' || m.pr !== '' || m.grace_th !== '' || m.grace_pr !== '' || m.remarks !== '');

      const res = await fetch(`${API_URL}/api/mark-entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          exam_type_id: formData.exam,
          marks: marksToSave
        })
      });

      if (res.ok) {
        setModal({ show: true, title: 'Success', message: 'Marks saved successfully!', type: 'success' });
      } else {
        const err = await res.json();
        setModal({ show: true, title: 'Error', message: err.error || 'Failed to save marks.', type: 'error' });
      }
    } catch (err: any) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const filteredData = marksData.filter(m =>
    m.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.sec_roll_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.symbol_no.toLowerCase().includes(searchTerm.toLowerCase())
  ).slice(0, entries);

  // Dynamic header offsets
  const baseCols = [];
  if (showSymbolNo) baseCols.push({ id: 'symbol', label: 'SYMBOL NO.', width: 110 });
  if (showBoardRegd) baseCols.push({ id: 'board', label: 'BOARD REGD NO', width: 130 });
  baseCols.push({ id: 'roll', label: 'SEC/ROLL NO', width: 100 });
  baseCols.push({ id: 'name', label: 'STUDENT NAME', width: 220 });

  let currentLeft = 0;
  const computedBaseCols = baseCols.map(col => {
    const colWithLeft = { ...col, left: currentLeft };
    currentLeft += col.width;
    return colWithLeft;
  });

  const subColCount = () => {
    let count = 0;
    if (subjectDetails?.has_th) count += 1;
    if (subjectDetails?.has_th && showGraceMarks) count += 1;
    if (subjectDetails?.has_pr) count += 1;
    if (subjectDetails?.has_pr && showGraceMarks) count += 1;
    return count || 1;
  };

  return (
    <div className="animate-fadeIn" style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', padding: '16px 20px 0 20px' }}>
      
      {/* Filter Row */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', marginBottom: '0', flexWrap: 'wrap' }}>
        <div style={{ width: '250px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Class-Section</label>
          <SearchableSelect
            options={classOptions}
            value={formData.class}
            onChange={(val) => setFormData({ ...formData, class: val, subject: '' })}
            placeholder="Select Class-Section..."
          />
        </div>
        <div style={{ width: '300px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={(val) => setFormData({ ...formData, exam: val })}
            placeholder="Select Exam..."
          />
        </div>
        <div style={{ width: '250px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Subject</label>
          <SearchableSelect
            options={subjectOptions}
            value={formData.subject}
            onChange={(val) => setFormData({ ...formData, subject: val })}
            placeholder="Select Subject..."
          />
        </div>
      </div>

      {/* Toolbar controls using native TableControls */}
      <TableControls
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        showEntries={entries}
        onEntriesChange={setEntries}
        hideExport={true}
        hidePrint={true}
        extraControls={
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input type="checkbox" checked={showSymbolNo} onChange={(e) => setShowSymbolNo(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Symbol No
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input type="checkbox" checked={showBoardRegd} onChange={(e) => setShowBoardRegd(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Board Regd
            </label>
            <div style={{ width: '1px', height: '20px', background: '#cbd5e1' }}></div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input type="checkbox" checked={showGraceMarks} onChange={(e) => setShowGraceMarks(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Grace Marks
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input
                type="checkbox"
                checked={formData.columnFocus}
                onChange={(e) => setFormData({...formData, columnFocus: e.target.checked})}
                style={{ cursor: 'pointer' }}
              />
              Column Wise Focus
            </label>
          </div>
        }
        rightControls={
          <>
            <button
              onClick={() => setMarksData([])}
              style={{ height: '34px', padding: '0 20px', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}
            >
              Reset
            </button>
            <button
              onClick={handleSave}
              disabled={loading || marksData.length === 0 || !!setupError}
              style={{ height: '34px', padding: '0 24px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: (loading || marksData.length === 0 || !!setupError) ? 0.6 : 1 }}
            >
              {loading ? 'Saving...' : 'Save Marks'}
            </button>
          </>
        }
      />

      {/* Loading Block */}
      {loading && (
        <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
          Loading marks data...
        </div>
      )}

      {/* Grid Table Container */}
      {!loading && (
        <div style={{ flex: 1, padding: '10px 0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, overflow: 'auto', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
            <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 'max-content' }}>
              <thead>
                {/* Row 1: Columns */}
                <tr>
                  <th style={{ ...stickyTh, width: '100px', minWidth: '100px', left: '0px', zIndex: 30 }} rowSpan={2}>REGD. NO.</th>
                  {showSymbolNo && <th style={{ ...stickyTh, width: '110px', minWidth: '110px', left: '100px', zIndex: 30 }} rowSpan={2}>SYMBOL NO.</th>}
                  {showBoardRegd && <th style={{ ...stickyTh, width: '130px', minWidth: '130px', left: showSymbolNo ? '210px' : '100px', zIndex: 30 }} rowSpan={2}>BOARD REGD NO</th>}
                  <th style={{ ...stickyTh, width: '100px', minWidth: '100px', left: (showSymbolNo && showBoardRegd ? '340px' : (showSymbolNo ? '210px' : (showBoardRegd ? '230px' : '100px'))), zIndex: 30 }} rowSpan={2}>SEC/ROLL NO</th>
                  <th style={{ ...stickyTh, width: '220px', minWidth: '220px', left: (showSymbolNo && showBoardRegd ? '440px' : (showSymbolNo ? '310px' : (showBoardRegd ? '330px' : '200px'))), zIndex: 30 }} rowSpan={2}>STUDENT NAME</th>
                  
                  {subjectDetails ? (
                    <th colSpan={subColCount()} style={{ ...thBase, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9' }}>
                      OBTAINED MARKS
                    </th>
                  ) : (
                    <th rowSpan={2} style={{ ...thBase, borderRight: '1.5px solid #c8c8d9', minWidth: '200px' }}>OBTAINED MARKS</th>
                  )}
                  
                  <th rowSpan={2} style={{ ...thBase, minWidth: '160px' }}>REMARKS</th>
                </tr>

                {/* Row 2: Sub-headers */}
                {subjectDetails && (
                  <tr>
                    {!!subjectDetails.has_th && (
                      <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>
                        TH <div style={{ fontSize: '9px', color: '#64748b', fontWeight: '400' }}>(FM: {subjectDetails.full_th})</div>
                      </th>
                    )}
                    {!!showGraceMarks && !!subjectDetails.has_th && (
                      <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9' }}>G-TH</th>
                    )}
                    {!!subjectDetails.has_pr && (
                      <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>
                        PR <div style={{ fontSize: '9px', color: '#64748b', fontWeight: '400' }}>(FM: {subjectDetails.full_pr})</div>
                      </th>
                    )}
                    {!!showGraceMarks && !!subjectDetails.has_pr && (
                      <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9' }}>G-PR</th>
                    )}
                  </tr>
                )}
              </thead>
              <tbody>
                {setupError ? (
                  <tr>
                    <td colSpan={10} style={{ padding: '40px', textAlign: 'center', color: '#ef4444', fontWeight: 500, fontSize: '13px' }}>
                      ⚠️ {setupError}
                    </td>
                  </tr>
                ) : !formData.subject || marksData.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                      Select Class-Section, Exam Type, and Subject to view students
                    </td>
                  </tr>
                ) : (
                  filteredData.map((row, idx) => {
                    const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                    
                    const isThAb = /^(a|ab)$/i.test(row.th || '');
                    const isPrAb = /^(a|ab)$/i.test(row.pr || '');
                    const isThFail = !isThAb && row.th !== '' && parseFloat(row.th) < (subjectDetails?.pass_th || 0);
                    const isPrFail = !isPrAb && row.pr !== '' && parseFloat(row.pr) < (subjectDetails?.pass_pr || 0);

                    // Left-positions for sticky row data cells
                    const leftRoll = showSymbolNo && showBoardRegd ? '340' : (showSymbolNo ? '210' : (showBoardRegd ? '230' : '100'));
                    const leftName = showSymbolNo && showBoardRegd ? '440' : (showSymbolNo ? '310' : (showBoardRegd ? '330' : '200'));

                    return (
                      <tr key={row.id} style={{ background: rowBg }}>
                        <td style={{ ...stickyTd(rowBg), width: '100px', minWidth: '100px', left: '0px' }}>{row.regd_no}</td>
                        {showSymbolNo && <td style={{ ...stickyTd(rowBg), width: '110px', minWidth: '110px', left: '100px' }}>{row.symbol_no}</td>}
                        {showBoardRegd && <td style={{ ...stickyTd(rowBg), width: '130px', minWidth: '130px', left: showSymbolNo ? '210px' : '100px' }}>{row.board_regd_no}</td>}
                        <td style={{ ...stickyTd(rowBg), width: '100px', minWidth: '100px', left: `${leftRoll}px` }}>{row.sec_roll_no}</td>
                        <td style={{ ...stickyTd(rowBg), width: '220px', minWidth: '220px', left: `${leftName}px`, fontWeight: '600' }}>{row.student_name}</td>
                        
                        {/* Marks Inputs */}
                        {subjectDetails && (
                          <React.Fragment>
                            {!!subjectDetails.has_th && (
                              <td style={{ ...tdBase, textAlign: 'center' }}>
                                <input
                                  type="text"
                                  className="marks-input"
                                  value={row.th}
                                  onKeyDown={handleKeyDown}
                                  onChange={e => {
                                    const val = e.target.value;
                                    if (!isValidMarksInput(val)) return;
                                    const isAb = /^[aA][bB]$/.test(val);
                                    if (!isAb && val !== '' && !isNaN(val as any) && parseFloat(val) > subjectDetails.full_th) return;
                                    handleInputChange(row.id, 'th', val.toUpperCase());
                                  }}
                                  style={{ ...markInput, color: isThAb ? '#d97706' : (isThFail ? '#ef4444' : '#334155'), fontWeight: isThAb ? '700' : '400' }}
                                />
                              </td>
                            )}
                            {!!showGraceMarks && !!subjectDetails.has_th && (
                              <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                                <input
                                  type="text"
                                  className="marks-input"
                                  value={row.grace_th}
                                  onKeyDown={handleKeyDown}
                                  onChange={e => {
                                    const val = e.target.value;
                                    if (!isValidMarksInput(val)) return;
                                    handleInputChange(row.id, 'grace_th', val.toUpperCase());
                                  }}
                                  style={{ ...markInput, background: '#eef2ff' }}
                                />
                              </td>
                            )}
                            {!!subjectDetails.has_pr && (
                              <td style={{ ...tdBase, textAlign: 'center' }}>
                                <input
                                  type="text"
                                  className="marks-input"
                                  value={row.pr}
                                  onKeyDown={handleKeyDown}
                                  onChange={e => {
                                    const val = e.target.value;
                                    if (!isValidMarksInput(val)) return;
                                    const isAb = /^[aA][bB]$/.test(val);
                                    if (!isAb && val !== '' && !isNaN(val as any) && parseFloat(val) > subjectDetails.full_pr) return;
                                    handleInputChange(row.id, 'pr', val.toUpperCase());
                                  }}
                                  style={{ ...markInput, color: isPrAb ? '#d97706' : (isPrFail ? '#ef4444' : '#334155'), fontWeight: isPrAb ? '700' : '400' }}
                                />
                              </td>
                            )}
                            {!!showGraceMarks && !!subjectDetails.has_pr && (
                              <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                                <input
                                  type="text"
                                  className="marks-input"
                                  value={row.grace_pr}
                                  onKeyDown={handleKeyDown}
                                  onChange={e => {
                                    const val = e.target.value;
                                    if (!isValidMarksInput(val)) return;
                                    handleInputChange(row.id, 'grace_pr', val.toUpperCase());
                                  }}
                                  style={{ ...markInput, background: '#eef2ff' }}
                                />
                              </td>
                            )}
                          </React.Fragment>
                        )}

                        {/* Remarks */}
                        <td style={tdBase}>
                          <input
                            type="text"
                            className="marks-input"
                            maxLength={400}
                            value={row.remarks || ''}
                            onKeyDown={handleKeyDown}
                            onChange={e => handleInputChange(row.id, 'remarks', e.target.value)}
                            style={{ ...markInput, width: '100%', minWidth: '120px', textAlign: 'left' }}
                            placeholder="Enter remarks..."
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Info */}
          <div style={{ padding: '8px 0', fontSize: '12px', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
            <span>Showing {filteredData.length} of {marksData.length} students</span>
            <span style={{ color: '#94a3b8' }}>Press <kbd style={{ background: '#f1f5f9', padding: '1px 5px', borderRadius: '3px', fontSize: '11px' }}>Enter</kbd> to navigate cells</span>
          </div>
        </div>
      )}

      <AlertModal
        isOpen={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type as any}
        onClose={() => setModal({ ...modal, show: false })}
      />
    </div>
  );
};

// Styles to replicate admin panel table
const thBase: React.CSSProperties = {
  boxSizing: 'border-box',
  background: '#f1f5f9',
  padding: '10px 8px',
  color: '#475569',
  fontSize: '12px',
  fontWeight: '500',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  borderBottom: '1.5px solid #c8c8d9',
  position: 'sticky',
  top: 0,
  zIndex: 10
};

const stickyTh: React.CSSProperties = {
  ...thBase,
  position: 'sticky',
  borderRight: '1.5px solid #c8c8d9'
};

const subTh: React.CSSProperties = {
  ...thBase,
  fontSize: '10px',
  fontWeight: '500',
  padding: '4px 6px',
  width: '80px',
  top: '38px' // Offset by the height of the first header row
};

const tdBase: React.CSSProperties = {
  boxSizing: 'border-box',
  padding: '6px 8px',
  borderBottom: '1.5px solid #c8c8d9',
  borderRight: '1.5px solid #c8c8d9',
  fontSize: '13px',
  color: '#334155',
  whiteSpace: 'nowrap',
  height: '44px'
};

const stickyTd = (bg: string): React.CSSProperties => ({
  ...tdBase,
  position: 'sticky',
  zIndex: 20,
  background: bg,
  borderRight: '1.5px solid #c8c8d9'
});

const markInput: React.CSSProperties = {
  width: '60px',
  height: '28px',
  border: '1px solid #cbd5e1',
  borderRadius: '2px',
  fontSize: '13px',
  outline: 'none',
  padding: '0 8px',
  textAlign: 'right',
  transition: 'border-color 0.2s'
};

export default ClassSectionWiseTab;
