import React, { useState, useEffect } from 'react';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import TableControls from '../../../../components/TableControls';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import Button from '../../../../components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { isMarksEntryLocked } from '../../../../utils/marksDeadline';

const ClassTeacherTab: React.FC = () => {
  const { token, user } = useTeacher();
  const { activeYear, schoolInfo } = useSchedule();
  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [formData, setFormData] = useState({ exam: '', columnFocus: false });
  const [examTypes, setExamTypes] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [setupConfig, setSetupConfig] = useState<any>({});

  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(50);
  const [showSymbolNo, setShowSymbolNo] = useState(false);
  const [showBoardRegd, setShowBoardRegd] = useState(false);
  const [showGraceMarks, setShowGraceMarks] = useState(false);
  const graceEnabled = !!setupConfig.allowGraceEntryTeacherWise;
  const [marksData, setMarksData] = useState<any[]>([]);
  const [masterId, setMasterId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const marksEntryLocked = isMarksEntryLocked(examTypes.find(e => String(e.id) === String(formData.exam)), user?.role || 'teacher', schoolInfo);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const headers = { 'Authorization': `Bearer ${token}` };

        const [resClasses, resExams, resConfig] = await Promise.all([
          fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, { headers }),
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, { headers }),
          fetch(`${API_URL}/api/exam-setup/general-config`, { headers })
        ]);

        if (resClasses.ok) {
          const classes = await resClasses.json();
          if (classes && classes.length > 0) {
            setAssignedClass(classes[0]);
          }
        }
        if (resExams.ok) setExamTypes(await resExams.json());
        if (resConfig.ok) {
          const cfg = await resConfig.json();
          setSetupConfig(cfg);
          // Auto-disable grace marks if not allowed in exam setup
          if (!cfg.allowGraceEntryTeacherWise) setShowGraceMarks(false);
        }
      } catch (err) {
        console.error('Failed to load initial data', err);
      }
    };
    fetchInitialData();
  }, [token, activeYear]);

  useEffect(() => {
    const loadData = async () => {
      setSetupError(null);
      if (!assignedClass || !formData.exam) {
        setMarksData([]);
        setMasterId(null);
        setSubjects([]);
        return;
      }

      setLoading(true);
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        const { class_id: classId, section_id: sectionId } = assignedClass;

        let studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}`;
        if (sectionId) studentUrl += `&section_id=${sectionId}`;

        const setupUrl = `${API_URL}/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;
        const entriesUrl = `${API_URL}/api/mark-entries?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;

        let subjectsUrl = `${API_URL}/api/teacher-portal/class-subjects?class_id=${classId}`;
        if (sectionId) subjectsUrl += `&section_id=${sectionId}`;

        const [resStudents, resSetup, resEntries, resClassSubjects] = await Promise.all([
          fetch(studentUrl, { headers }),
          fetch(setupUrl, { headers }),
          fetch(entriesUrl, { headers }),
          fetch(subjectsUrl, { headers })
        ]);

        let mid = null;
        let dynamicSubjects: any[] = [];

        if (resSetup.ok) {
          const setup = await resSetup.json();
          if (setup && setup.details) {
            mid = setup.id;
            dynamicSubjects = setup.details
              .filter((d: any) => d.is_included)
              .map((d: any) => ({
                id: d.id,
                name: d.subject_name,
                has_th: d.has_th ?? true,
                has_pr: d.has_pr ?? false,
                full_th: parseFloat(d.full_th) || 0,
                full_pr: parseFloat(d.full_pr) || 0,
                pass_th: parseFloat(d.pass_th) || 0,
                pass_pr: parseFloat(d.pass_pr) || 0,
              }));
          }
        }

        if (!mid || dynamicSubjects.length === 0) {
          setSetupError('No marks setup has been defined by the administrator for this class and exam type. You cannot enter marks.');
          setMarksData([]);
          setMasterId(null);
          setSubjects([]);
          return;
        }

        setMasterId(mid);
        setSubjects(dynamicSubjects);

        let existingEntries: any[] = [];
        if (resEntries.ok) existingEntries = await resEntries.json();

        if (resStudents.ok) {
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
            const studentRow: any = {
              id: s.id,
              symbol_no: s.symbol_no || '',
              regd_no: s.registration_no || '',
              board_regd_no: s.board_regd_no || '',
              sec_roll_no: secRoll,
              student_name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
              remarks: ''
            };

            dynamicSubjects.forEach(sub => {
              const m = existingEntries.find((e: any) => e.student_id === s.id && String(e.setup_detail_id) === String(sub.id));
              const cleanVal = (v: any) => (v === null || v === undefined || v === '' || Number(v) === 0) ? '' : String(v);

              studentRow[`sub_${sub.id}_th`] = m ? (m.is_absent_th == 1 ? 'AB' : cleanVal(m.obtain_th)) : '';
              studentRow[`sub_${sub.id}_pr`] = m ? (m.is_absent_pr == 1 ? 'AB' : cleanVal(m.obtain_pr)) : '';
              studentRow[`sub_${sub.id}_grace_th`] = m ? cleanVal(m.grace_th) : '';
              studentRow[`sub_${sub.id}_grace_pr`] = m ? cleanVal(m.grace_pr) : '';
              if (m && m.remarks) studentRow.remarks = m.remarks;
            });

            return studentRow;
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
  }, [assignedClass, formData.exam, token]);

  const examOptions = examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name }));

  const handleInputChange = (studentId: number, field: string, value: string) => {
    const subjectMatch = field.match(/^sub_(\d+)_(th|pr)$/);
    const subject = subjectMatch ? subjects.find(s => String(s.id) === subjectMatch[1]) : null;
    const maxMark = subjectMatch ? subject?.[`full_${subjectMatch[2]}`] : null;
    if (maxMark && value !== '' && !/^[aA][bB]?$/.test(value) && Number(value) > Number(maxMark)) return;
    setMarksData(prev => prev.map(m => m.id === studentId ? { ...m, [field]: value } : m));
  };

  const isFailingMark = (value: string, passMark?: number) => {
    if (!value || /^[aA][bB]?$/.test(value) || passMark === undefined) return false;
    return Number(value) < passMark;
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
    if (marksEntryLocked) {
      setModal({ show: true, title: 'Deadline Passed', message: 'The marks-entry deadline has passed for this exam.', type: 'danger' });
      return;
    }
    if (!formData.exam || marksData.length === 0 || !masterId) return;
    setLoading(true);
    try {
      const marksToSave: any[] = [];
      marksData.forEach(student => {
        subjects.forEach(sub => {
          const th = student[`sub_${sub.id}_th`];
          const pr = student[`sub_${sub.id}_pr`];
          const grace_th = student[`sub_${sub.id}_grace_th`];
          const grace_pr = student[`sub_${sub.id}_grace_pr`];

          if (th !== '' || pr !== '' || grace_th !== '' || grace_pr !== '' || student.remarks !== '') {
            marksToSave.push({
              student_id: student.id,
              master_id: masterId,
              setup_detail_id: sub.id,
              th: th || '',
              pr: pr || '',
              grace_th: grace_th || '',
              grace_pr: grace_pr || '',
              remarks: student.remarks || ''
            });
          }
        });
      });

      const response = await fetch(`${API_URL}/api/mark-entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ exam_type_id: Number(formData.exam), marks: marksToSave })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Failed to save marks.' }));
        throw new Error(err.error || err.message || 'Failed to save marks.');
      }

      setModal({
        show: true,
        title: 'Saved',
        message: 'Marks have been saved successfully.',
        type: 'success'
      });
    } catch (err: any) {
      console.error('Save error', err);
      setModal({
        show: true,
        title: 'Error',
        message: err.message || 'Unable to save marks.',
        type: 'danger'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fadeIn" style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: '5px 20px 0 20px' }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', marginBottom: 0, flexWrap: 'wrap' }}>
        <div style={{ width: 250 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#64748b', marginBottom: 6 }}>Class / Section</label>
          <div style={{ height: 34, display: 'flex', alignItems: 'center', padding: '0 10px', border: '1px solid #cbd5e1', borderRadius: 4, background: '#f8fafc', color: '#475569', fontSize: 13 }}>
            {assignedClass ? `${assignedClass.class_name}${assignedClass.section_name ? ` - ${assignedClass.section_name}` : ''}` : 'Assigned Class'}
          </div>
        </div>
        <div style={{ width: 350 }}>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#64748b', marginBottom: 6 }}>Select Examination</label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={(value) => setFormData(prev => ({ ...prev, exam: value }))}
            placeholder="Choose Examination..."
          />
        </div>
      </div>

      {setupError && (
        <div style={{ marginBottom: 16, padding: '12px 14px', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, color: '#9a5b00' }}>
          {setupError}
        </div>
      )}

      {assignedClass && formData.exam ? (
        <>
          <TableControls
            hideAdd
            hideExport
            hidePrint
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            showEntries={entries}
            onEntriesChange={setEntries}
            data={marksData}
            columns={[]}
            title="Class Teacher Marks"
            extraControls={
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b', whiteSpace: 'nowrap', fontWeight: 500 }}>
                  <input type="checkbox" checked={showSymbolNo} onChange={() => setShowSymbolNo(!showSymbolNo)} /> Symbol No
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b', whiteSpace: 'nowrap', fontWeight: 500 }}>
                  <input type="checkbox" checked={showBoardRegd} onChange={() => setShowBoardRegd(!showBoardRegd)} /> Board Regd.
                </label>
                {graceEnabled && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#64748b', whiteSpace: 'nowrap', fontWeight: 500 }}>
                    <input type="checkbox" checked={showGraceMarks} onChange={() => setShowGraceMarks(!showGraceMarks)} /> Grace Marks
                  </label>
                )}
              </>
            }
            rightControls={<Button variant="primary" onClick={handleSave} disabled={loading || marksEntryLocked}>{loading ? 'Saving...' : 'Save Marks'}</Button>}
          />

          <div style={{ flex: 1, padding: '10px 0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ flex: 1, overflow: 'auto', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
              {loading ? (
                <Spinner container text="Loading marks..." />
              ) : marksData.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No students found for the selected exam.</div>
              ) : (
                <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 'max-content', pointerEvents: marksEntryLocked ? 'none' : 'auto', opacity: marksEntryLocked ? 0.6 : 1 }}>
                  <thead>
                    <tr>
                      <th rowSpan={2} style={{ ...stickyTh, left: 0, minWidth: 220, textAlign: 'left', zIndex: 30 }}>STUDENT</th>
                      {showSymbolNo && <th rowSpan={2} style={{ ...stickyTh, minWidth: 110 }}>SYMBOL NO.</th>}
                      {showBoardRegd && <th rowSpan={2} style={{ ...stickyTh, minWidth: 130 }}>BOARD REGD.</th>}
                      {subjects.map((subject, subjectIndex) => (
                        <React.Fragment key={`${subject.id}-${subjectIndex}`}>
                          <th colSpan={(subject.has_th ? 1 : 0) + (subject.has_pr ? 1 : 0) + (showGraceMarks ? 1 : 0) || 1} style={{ ...thBase, borderRight: '1.5px solid #c8c8d9' }}>{subject.name.toUpperCase()}</th>
                        </React.Fragment>
                      ))}
                      <th rowSpan={2} style={{ ...thBase, minWidth: 80 }}>TOTAL</th>
                      <th rowSpan={2} style={{ ...thBase, minWidth: 160 }}>REMARKS</th>
                    </tr>
                    <tr>
                      {subjects.map((subject, subjectIndex) => (
                        <React.Fragment key={`sub-${subject.id}-${subjectIndex}`}>
                          {!!subject.has_th && <th style={{ ...subTh, borderRight: '1.5px solid #c8c8d9' }}>TH</th>}
                          {!!subject.has_pr && <th style={{ ...subTh, borderRight: '1.5px solid #c8c8d9' }}>PR</th>}
                          {showGraceMarks && <th style={{ ...subTh, background: '#eef2ff', color: '#4f46e5', borderRight: '1.5px solid #c8c8d9' }}>GRACE</th>}
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {marksData.map((student, idx) => (
                      <tr key={student.id} style={{ background: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                        <td style={{ ...stickyTd(idx % 2 === 0 ? '#ffffff' : '#f8fafc'), left: 0, minWidth: 220, fontWeight: 600 }}>
                          <div style={{ fontWeight: 600, color: '#1e293b' }}>{student.student_name}</div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: '2px' }}>{student.sec_roll_no}</div>
                        </td>
                        {showSymbolNo && <td style={{ ...tdBase, minWidth: 110 }}>{student.symbol_no}</td>}
                        {showBoardRegd && <td style={{ ...tdBase, minWidth: 130 }}>{student.board_regd_no}</td>}
                        {subjects.map((subject, subjectIndex) => (
                          <React.Fragment key={`${student.id}-${subject.id}-${subjectIndex}`}>
                            {!!subject.has_th && <td style={{ ...tdBase, textAlign: 'center' }}>
                              <input
                                readOnly={marksEntryLocked}
                                className="marks-input"
                                value={student[`sub_${subject.id}_th`] || ''}
                                onChange={(e) => handleInputChange(student.id, `sub_${subject.id}_th`, e.target.value)}
                                onKeyDown={handleKeyDown}
                                style={{ width: 60, height: 28, border: isFailingMark(student[`sub_${subject.id}_th`] || '', Number(subject.pass_th)) ? '1px solid #ef4444' : '1px solid #cbd5e1', background: isFailingMark(student[`sub_${subject.id}_th`] || '', Number(subject.pass_th)) ? '#fef2f2' : '#fff', borderRadius: 2, padding: '0 8px', fontSize: 13, outline: 'none', textAlign: 'right' }}
                              />
                            </td>}
                            {!!subject.has_pr && <td style={{ ...tdBase, textAlign: 'center' }}>
                              <input
                                readOnly={marksEntryLocked}
                                className="marks-input"
                                value={student[`sub_${subject.id}_pr`] || ''}
                                onChange={(e) => handleInputChange(student.id, `sub_${subject.id}_pr`, e.target.value)}
                                onKeyDown={handleKeyDown}
                                style={{ width: 60, height: 28, border: isFailingMark(student[`sub_${subject.id}_pr`] || '', Number(subject.pass_pr)) ? '1px solid #ef4444' : '1px solid #cbd5e1', background: isFailingMark(student[`sub_${subject.id}_pr`] || '', Number(subject.pass_pr)) ? '#fef2f2' : '#fff', borderRadius: 2, padding: '0 8px', fontSize: 13, outline: 'none', textAlign: 'right' }}
                              />
                            </td>}
                            {showGraceMarks && (
                              <td style={{ ...tdBase, textAlign: 'center', background: '#eef2ff' }}>
                                <input
                                  className="marks-input"
                                  value={student[`sub_${subject.id}_grace_th`] || ''}
                                  onChange={(e) => handleInputChange(student.id, `sub_${subject.id}_grace_th`, e.target.value)}
                                  onKeyDown={handleKeyDown}
                                  style={{ width: 60, height: 28, border: '1px solid #cbd5e1', borderRadius: 2, padding: '0 8px', fontSize: 13, outline: 'none', textAlign: 'right' }}
                                />
                              </td>
                            )}
                          </React.Fragment>
                        ))}
                        <td style={{ ...tdBase, textAlign: 'center', fontWeight: 600, color: 'var(--primary)' }}>
                          {subjects.reduce((total, sub) => {
                            const th = student[`sub_${sub.id}_th`];
                            const pr = student[`sub_${sub.id}_pr`];
                            return total + (th && !isNaN(Number(th)) ? Number(th) : 0) + (pr && !isNaN(Number(pr)) ? Number(pr) : 0);
                          }, 0)}
                        </td>
                        <td style={{ ...tdBase, minWidth: 160 }}>
                          <input
                            className="marks-input"
                            value={student.remarks}
                            onChange={(e) => handleInputChange(student.id, 'remarks', e.target.value)}
                            onKeyDown={handleKeyDown}
                            style={{ width: 140, height: 28, border: '1px solid #cbd5e1', borderRadius: 2, padding: '0 8px', fontSize: 13, outline: 'none' }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <Button variant="primary" onClick={handleSave} disabled={loading || marksEntryLocked}>
              {loading ? 'Saving...' : 'Save Marks'}
            </Button>
          </div>
        </>
      ) : (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
          Select Exam Type to view students and subjects.
        </div>
      )}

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

const thBase = {
  boxSizing: 'border-box' as const,
  background: '#f1f5f9',
  padding: '10px 8px',
  color: '#475569',
  fontSize: 12,
  fontWeight: 500,
  textAlign: 'center' as const,
  whiteSpace: 'nowrap' as const,
  borderBottom: '1.5px solid #c8c8d9',
  position: 'sticky' as const,
  top: 0,
  zIndex: 10
};

const stickyTh = {
  ...thBase,
  borderRight: '1.5px solid #c8c8d9'
};

const subTh = {
  ...thBase,
  fontSize: 10,
  padding: '4px 6px',
  top: 38
};

const tdBase = {
  boxSizing: 'border-box' as const,
  padding: '6px 8px',
  borderBottom: '1.5px solid #c8c8d9',
  borderRight: '1.5px solid #c8c8d9',
  fontSize: 13,
  color: '#334155',
  whiteSpace: 'nowrap' as const,
  height: 44
};

const stickyTd = (background: string) => ({
  ...tdBase,
  position: 'sticky' as const,
  zIndex: 20,
  background
});

export default ClassTeacherTab;
