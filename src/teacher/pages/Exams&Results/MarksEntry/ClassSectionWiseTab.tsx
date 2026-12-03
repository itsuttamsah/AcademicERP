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

const ClassSectionWiseTab: React.FC = () => {
  const { token, user } = useTeacher();
  const { activeYear, schoolInfo } = useSchedule();
  const [formData, setFormData] = useState({ class: '', exam: '', subject: '', columnFocus: false });
  const [classes, setClasses] = useState<any[]>([]);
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
  const [subjectDetails, setSubjectDetails] = useState<any>(null);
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
          fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, { headers }),
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, { headers }),
          fetch(`${API_URL}/api/exam-setup/general-config`, { headers })
        ]);

        if (resClasses.ok) setClasses(await resClasses.json());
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
        console.error('Failed to load subjects', err);
      }
    };
    fetchSubjects();
  }, [formData.class, token]);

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

        if (resSetup.ok) {
          const setupData = await resSetup.json();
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
          setSetupError('No marks setup has been defined by the administrator for this class, exam type, and subject. You cannot enter marks.');
          setMarksData([]);
          setMasterId(null);
          setSubjectDetails(null);
          return;
        }

        setMasterId(mid);
        setSubjectDetails(subDetail);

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
    const maxMark = field === 'th' ? subjectDetails?.full_th : field === 'pr' ? subjectDetails?.full_pr : null;
    if (maxMark && value !== '' && !/^[aA][bB]?$/.test(value) && Number(value) > maxMark) return;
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
    if (!formData.exam || marksData.length === 0 || !masterId || !subjectDetails) return;
    setLoading(true);
    try {
      const payload = {
        exam_type_id: Number(formData.exam),
        marks: marksData.map(student => ({
          student_id: student.id,
          master_id: masterId,
          setup_detail_id: subjectDetails.id,
          th: student.th || '',
          pr: student.pr || '',
          grace_th: student.grace_th || null,
          grace_pr: student.grace_pr || null,
          remarks: student.remarks || ''
        }))
      };

      const response = await fetch(`${API_URL}/api/mark-entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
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
    <div style={{ padding: 'var(--tab-content-padding)' }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ minWidth: 240 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6 }}>Class</label>
          <SearchableSelect
            options={classOptions}
            value={formData.class}
            onChange={(value) => setFormData(prev => ({ ...prev, class: value }))}
            placeholder="Select class"
          />
        </div>

        <div style={{ minWidth: 240 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6 }}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={(value) => setFormData(prev => ({ ...prev, exam: value }))}
            placeholder="Select exam type"
          />
        </div>

        <div style={{ minWidth: 240 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6 }}>Subject</label>
          <SearchableSelect
            options={subjectOptions}
            value={formData.subject}
            onChange={(value) => setFormData(prev => ({ ...prev, subject: value }))}
            placeholder="Select subject"
          />
        </div>
      </div>

      {setupError && (
        <div style={{ marginBottom: 16, padding: '12px 14px', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, color: '#9a5b00' }}>
          {setupError}
        </div>
      )}

      {formData.class && formData.exam && formData.subject ? (
        <>
          <TableControls
            hideAdd
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            showEntries={entries}
            onEntriesChange={setEntries}
            data={marksData}
            columns={[]}
            title="Marks Entry"
            rightControls={
              <>
                <label style={{ fontSize: 12, color: '#475569' }}>
                  <input type="checkbox" checked={showSymbolNo} onChange={() => setShowSymbolNo(!showSymbolNo)} /> Symbol No
                </label>
                <label style={{ fontSize: 12, color: '#475569' }}>
                  <input type="checkbox" checked={showBoardRegd} onChange={() => setShowBoardRegd(!showBoardRegd)} /> Board Regd.
                </label>
                {graceEnabled && (
                  <label style={{ fontSize: 12, color: '#475569' }}>
                    <input type="checkbox" checked={showGraceMarks} onChange={() => setShowGraceMarks(!showGraceMarks)} /> Grace Marks
                  </label>
                )}
                <Button variant="primary" onClick={handleSave} disabled={loading || marksEntryLocked}>
                  {loading ? 'Saving...' : 'Save Marks'}
                </Button>
              </>
            }
          />

          <div className="data-table-wrap">
            {/* Added maxHeight, overflowY, and position relative to make it a scrollable container */}
            <div className="data-table-container" style={{ maxHeight: '65vh', overflowY: 'auto', position: 'relative' }}>
              {loading ? (
                <Spinner container text="Loading marks..." />
              ) : marksData.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>No students found for the selected filters.</div>
              ) : (
                // Added borderCollapse: separate and borderSpacing: 0 to prevent shadow overlapping issues
                <table className="data-table" style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', pointerEvents: marksEntryLocked ? 'none' : 'auto', opacity: marksEntryLocked ? 0.6 : 1 }}>
                  <thead>
                    <tr>
                      {/* Removed sticky from <tr>, added sticky top:0 and box shadow to each <th> */}
                      <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Student</th>
                      {showSymbolNo && <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Symbol No.</th>}
                      {showBoardRegd && <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Board Regd.</th>}
                      <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>TH</th>
                      <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>PR</th>
                      {showGraceMarks && <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Grace TH</th>}
                      {showGraceMarks && <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Grace PR</th>}
                      <th style={{ position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 20, boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {marksData.map(student => (
                      <tr key={student.id}>
                        <td style={{ minWidth: 220 }}>
                          <div style={{ fontWeight: 600, color: '#1e293b' }}>{student.student_name}</div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: '2px' }}>{student.sec_roll_no}</div>
                        </td>
                        {showSymbolNo && <td>{student.symbol_no}</td>}
                        {showBoardRegd && <td>{student.board_regd_no}</td>}
                        <td>
                          <input
                            readOnly={marksEntryLocked}
                            className="marks-input"
                            value={student.th}
                            onChange={(e) => handleInputChange(student.id, 'th', e.target.value)}
                            onKeyDown={handleKeyDown}
                            style={{ width: 80, border: isFailingMark(student.th, subjectDetails?.pass_th) ? '1px solid #ef4444' : '1px solid #cbd5e1', background: isFailingMark(student.th, subjectDetails?.pass_th) ? '#fef2f2' : '#fff', borderRadius: 4, padding: '6px 8px', fontSize: 13 }}
                            disabled={!subjectDetails || !subjectDetails.has_th}
                          />
                        </td>
                        <td>
                          <input
                            className="marks-input"
                            value={student.pr}
                            onChange={(e) => handleInputChange(student.id, 'pr', e.target.value)}
                            onKeyDown={handleKeyDown}
                            style={{ width: 80, border: isFailingMark(student.pr, subjectDetails?.pass_pr) ? '1px solid #ef4444' : '1px solid #cbd5e1', background: isFailingMark(student.pr, subjectDetails?.pass_pr) ? '#fef2f2' : '#fff', borderRadius: 4, padding: '6px 8px', fontSize: 13 }}
                            disabled={!subjectDetails || !subjectDetails.has_pr}
                          />
                        </td>
                        {showGraceMarks && (
                          <td>
                            <input
                              className="marks-input"
                              value={student.grace_th}
                              onChange={(e) => handleInputChange(student.id, 'grace_th', e.target.value)}
                              onKeyDown={handleKeyDown}
                              style={{ width: 80, border: '1px solid #cbd5e1', borderRadius: 4, padding: '6px 8px', fontSize: 13 }}
                            />
                          </td>
                        )}
                        {showGraceMarks && (
                          <td>
                            <input
                              className="marks-input"
                              value={student.grace_pr}
                              onChange={(e) => handleInputChange(student.id, 'grace_pr', e.target.value)}
                              onKeyDown={handleKeyDown}
                              style={{ width: 80, border: '1px solid #cbd5e1', borderRadius: 4, padding: '6px 8px', fontSize: 13 }}
                            />
                          </td>
                        )}
                        <td>
                          <input
                            className="marks-input"
                            value={student.remarks}
                            onChange={(e) => handleInputChange(student.id, 'remarks', e.target.value)}
                            onKeyDown={handleKeyDown}
                            style={{ width: 140, border: '1px solid #cbd5e1', borderRadius: 4, padding: '6px 8px', fontSize: 13 }}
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
          Select Class, Exam Type and Subject to view students.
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

export default ClassSectionWiseTab;