import React, { useState, useEffect, useMemo } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { guardMarksInput, marksCellStyle, handleMarksKeyDown } from '@/utils/marksEntryHelpers';
import { isMarksEntryLocked } from '@/utils/marksDeadline';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

const StudentWiseMarksTab = () => {
  const { classes = [], sections = [], assignedSections = [], activeYear, schoolInfo } = useSchedule();

  const [formData, setFormData] = useState({ class: '', exam: '', student: '', overallRemarks: '' });
  const [examTypes, setExamTypes] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marksData, setMarksData] = useState([]);
  const [masterId, setMasterId] = useState(null);
  const [showDecimals, setShowDecimals] = useState(true);

  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [setupConfig, setSetupConfig] = useState({});
  const [showGraceMarks, setShowGraceMarks] = useState(false);
  const marksEntryLocked = isMarksEntryLocked(examTypes.find(e => String(e.id) === String(formData.exam)), 'admin', schoolInfo);

  // 1. Fetch Exams
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear}`);
        setExamTypes(data || []);
      } catch (err) { console.error("Failed to load exam types", err); }
    };
    const fetchSetup = async () => {
      try {
        const cfg = await apiClient.get(`/api/exam-setup/general-config?academic_year=${activeYear}`);
        if (cfg) {
          setSetupConfig(cfg);
          if (!cfg.allowGraceEntryStudentWise) setShowGraceMarks(false);
        }
      } catch (err) { console.error("Failed to load setup config", err); }
    };
    fetchExams();
    fetchSetup();
  }, []);

  // 2. Fetch Students when Class changes
  useEffect(() => {
    const fetchStudents = async () => {
      if (!formData.class) { setStudentOptions([]); return; }
      let classId = '';
      let sectionId = '';
      if (formData.class.startsWith('class_')) {
        classId = formData.class.split('_')[1];
      } else if (formData.class.startsWith('sec_')) {
        const parts = formData.class.split('_');
        classId = parts[1];
        sectionId = parts[2];
      }
      try {
        let url = `/api/students?status=active&class_id=${classId}`;
        if (sectionId) url += `&section_id=${sectionId}`;
        const data = await apiClient.get(url);
        const activeStudents = (data || []).filter(s => s.status === 'active');
        setStudentOptions(activeStudents.map(s => ({
          value: String(s.id),
          label: `${s.first_name || ''} ${s.last_name || ''} (${s.registration_no || s.roll_no || ''})`.trim()
        })));
      } catch (err) { console.error("Failed to load students", err); }
    };
    fetchStudents();
  }, [formData.class]);

  // 3. Fetch Subjects when Class and Exam changes
  useEffect(() => {
    const fetchSubjects = async () => {
      if (!formData.class || !formData.exam) { setSubjects([]); return; }
      let classId = '';
      let sectionId = '';
      if (formData.class.startsWith('class_')) {
        classId = formData.class.split('_')[1];
      } else if (formData.class.startsWith('sec_')) {
        const parts = formData.class.split('_');
        classId = parts[1];
        sectionId = parts[2];
      }
      try {
        const setup = await apiClient.get(`/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}&academic_year=${activeYear}`);
        if (setup && setup.details) {
          setMasterId(setup.id);
          setShowDecimals(!!setup.show_decimals);
          setSubjects(setup.details.filter(d => d.is_included).map(d => ({
            ...d,
            full_th: parseFloat(d.full_th) || 0,
            full_pr: parseFloat(d.full_pr) || 0,
            pass_th: parseFloat(d.pass_th) || 0,
            pass_pr: parseFloat(d.pass_pr) || 0,
            has_th: (d.has_th === undefined || d.has_th === null) ? true : !!d.has_th,
            has_pr: !!d.has_pr
          })));
        }
      } catch (err) { console.error("Failed to load subjects", err); }
    };
    fetchSubjects();
  }, [formData.class, formData.exam]);

  // 4. Load Marks when Student and Subjects are ready
  useEffect(() => {
    const loadMarks = async () => {
      if (!formData.student || !formData.exam || !formData.class || subjects.length === 0) {
        setMarksData([]);
        return;
      }
      setLoading(true);
      try {
        let classId = '';
        let sectionId = '';
        if (formData.class.startsWith('class_')) classId = formData.class.split('_')[1];
        else if (formData.class.startsWith('sec_')) {
          const parts = formData.class.split('_');
          classId = parts[1];
          sectionId = parts[2];
        }
        const allMarks = await apiClient.get(`/api/mark-entries?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`);
        const existingMarks = (allMarks || []).filter(m => String(m.student_id) === formData.student);
        const cleanVal = (v) => (v === null || v === undefined || v === '' || Number(v) === 0) ? '' : String(v);
        const mappedMarks = subjects.map(sub => {
          const m = existingMarks.find(em => String(em.setup_detail_id) === String(sub.id));
          return {
            setup_detail_id: sub.id,
            subject_name: sub.subject_name,
            obtain_th: m ? (m.is_absent_th == 1 ? 'AB' : cleanVal(m.obtain_th)) : '',
            obtain_pr: m ? (m.is_absent_pr == 1 ? 'AB' : cleanVal(m.obtain_pr)) : '',
            grace_th: m ? cleanVal(m.grace_th) : '',
            grace_pr: m ? cleanVal(m.grace_pr) : '',
            remarks: m ? (m.remarks || '') : ''
          };
        });
        setMarksData(mappedMarks);
      } catch (err) {
        console.error("Failed to load marks", err);
      } finally {
        setLoading(false);
      }
    };
    loadMarks();
  }, [formData.student, formData.exam, formData.class, subjects]);

  const handleKeyDown = (e) => handleMarksKeyDown(e, formData.columnFocus);

  const handleSave = async () => {
    if (marksEntryLocked) {
      setModal({ show: true, title: 'Deadline Passed', message: 'The marks-entry deadline has passed for this exam.', type: 'danger' });
      return;
    }
    if (!formData.exam || !formData.student || marksData.length === 0 || !masterId) return;
    setLoading(true);
    try {
      const marksToSave = marksData.map(m => ({
        student_id: Number(formData.student),
        master_id: masterId,
        setup_detail_id: m.setup_detail_id,
        th: m.obtain_th || '',
        pr: m.obtain_pr || '',
        grace_th: m.grace_th || '',
        grace_pr: m.grace_pr || '',
        remarks: m.remarks || ''
      }));
      await apiClient.post('/api/mark-entries', { exam_type_id: formData.exam, marks: marksToSave });
      setModal({ show: true, title: 'Success', message: 'Marks saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (await confirmDialog('Are you sure you want to delete marks for this student?')) {
      // For now, reset locally. To fully implement, we need a DELETE endpoint.
      setMarksData(prev => prev.map(m => ({
        ...m, obtain_th: '', obtain_pr: '', grace_th: '', grace_pr: '', remarks: ''
      })));
      setFormData(prev => ({ ...prev, overallRemarks: '' }));
      setModal({ show: true, title: 'Cleared', message: 'Fields have been cleared. Click Save to apply changes.', type: 'success' });
    }
  };

  const classOptions = useMemo(() => {
    const opts = [];
    classes.forEach(c => {
      const clsName = c.name || c.class_name || 'Unnamed';
      opts.push({ value: `class_${c.id}`, label: clsName });
      if (assignedSections && sections) {
        assignedSections.filter(as => String(as.class_id) === String(c.id)).forEach(cs => {
          const sec = sections.find(s => String(s.id) === String(cs.section_id));
          if (sec) opts.push({ value: `sec_${c.id}_${sec.id}`, label: `${clsName} - ${sec.name || sec.section_name}` });
        });
      }
    });
    return opts;
  }, [classes, sections, assignedSections]);

  const graceEnabled = !!setupConfig.allowGraceEntryStudentWise;

  const examOptions = useMemo(() => examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })), [examTypes]);

  // Summaries Calculations
  const { totalFull, totalPass, totalObtain } = useMemo(() => {
    let tf = 0; let tp = 0; let to = 0;
    subjects.forEach(sub => {
      tf += (sub.full_th || 0) + (sub.full_pr || 0);
      tp += (sub.pass_th || 0) + (sub.pass_pr || 0);
    });
    marksData.forEach(m => {
      to += parseFloat(m.obtain_th || 0) + parseFloat(m.obtain_pr || 0);
    });
    return { totalFull: tf, totalPass: tp, totalObtain: to };
  }, [subjects, marksData]);

  const obtainPercent = totalFull > 0 ? ((totalObtain / totalFull) * 100).toFixed(2) : '0.00';

  // Styles
  return (
    <div className="animate-fadeIn" style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: '16px 20px 0 20px' }}>
      {/* Top Filter Controls */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', padding: '0px 0 10px', flexWrap: 'wrap' }}>
        <div style={{ width: '250px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Class/Sec</label>
          <SearchableSelect options={classOptions} value={formData.class} onChange={val => setFormData({ ...formData, class: val })} placeholder="Select Class/Sec" />
        </div>

        <div style={{ width: '500px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Select Examination</label>
          <SearchableSelect hideSearch={true} options={examOptions} value={formData.exam} onChange={val => setFormData({ ...formData, exam: val })} placeholder="Choose Examination..." />
        </div>

        <div style={{ width: '350px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Student</label>
          <SearchableSelect options={studentOptions} value={formData.student} onChange={val => setFormData({ ...formData, student: val })} placeholder="Select Student" />
        </div>

        {graceEnabled && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input type="checkbox" checked={showGraceMarks} onChange={e => setShowGraceMarks(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Grace Marks
            </label>
          </div>
        )}
      </div>

      {/* Main Content Area (Table + Remarks + Actions) */}
      <div style={{ flex: 1, padding: '0 0', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>

        {/* Table */}
        <div style={{ border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
          <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', pointerEvents: marksEntryLocked ? 'none' : 'auto', opacity: marksEntryLocked ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th rowSpan={2} style={{ ...thBase, width: '250px', borderRight: '1.5px solid #c8c8d9' }}>SUBJECT</th>
                <th colSpan={2} style={{ ...thBase, borderRight: '1.5px solid #c8c8d9', borderBottom: '1.5px solid #c8c8d9' }}>OBTAINED MARK</th>
                {showGraceMarks && (
                  <th colSpan={2} style={{ ...thBase, borderRight: '1.5px solid #c8c8d9', borderBottom: '1.5px solid #c8c8d9' }}>GRACE MARK</th>
                )}
                <th rowSpan={2} style={{ ...thBase, width: '300px' }}>COMMENTS</th>
              </tr>
              <tr>
                <th style={{ ...thBase, fontSize: '10px', padding: '4px', borderRight: '1.5px solid #c8c8d9', background: '#f8fafc', width: '80px' }}>TH</th>
                <th style={{ ...thBase, fontSize: '10px', padding: '4px', borderRight: '1.5px solid #c8c8d9', background: '#f8fafc', width: '80px' }}>PR</th>
                {showGraceMarks && (
                  <>
                    <th style={{ ...thBase, fontSize: '10px', padding: '4px', borderRight: '1.5px solid #c8c8d9', background: '#f8fafc', width: '80px' }}>TH</th>
                    <th style={{ ...thBase, fontSize: '10px', padding: '4px', borderRight: '1.5px solid #c8c8d9', background: '#f8fafc', width: '80px' }}>PR</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {marksData.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>
                    Select a student and exam to load subjects
                  </td>
                </tr>
              ) : (
                marksData.map((row, idx) => {
                  const subInfo = subjects.find(s => s.id === row.setup_detail_id);
                  const thStyle = marksCellStyle(row.obtain_th, subInfo?.pass_th);
                  const prStyle = marksCellStyle(row.obtain_pr, subInfo?.pass_pr);
                  const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';

                  return (
                    <tr key={row.setup_detail_id} style={{ background: rowBg }}>
                      <td style={{ ...tdBase, borderRight: '1.5px solid #c8c8d9', fontWeight: '600' }}>{row.subject_name}</td>

                      {/* Obtain TH */}
                      <td style={{ ...tdBase, borderRight: '1.5px solid #c8c8d9', textAlign: 'center' }}>
                        {subInfo?.has_th ? (
                          <input type="text" className="marks-input" value={row.obtain_th} onKeyDown={handleKeyDown}
                            onChange={e => {
                              const val = guardMarksInput(e.target.value, { showDecimals, fullMark: subInfo.full_th });
                              if (val === null) return;
                              setMarksData(prev => prev.map(r => r.setup_detail_id === row.setup_detail_id ? { ...r, obtain_th: val } : r));
                            }}
                            style={{ ...markInput, ...thStyle }}
                          />
                        ) : '-'}
                      </td>

                      {/* Obtain PR */}
                      <td style={{ ...tdBase, borderRight: '1.5px solid #c8c8d9', textAlign: 'center' }}>
                        {subInfo?.has_pr ? (
                          <input type="text" className="marks-input" value={row.obtain_pr} onKeyDown={handleKeyDown}
                            onChange={e => {
                              const val = guardMarksInput(e.target.value, { showDecimals, fullMark: subInfo.full_pr });
                              if (val === null) return;
                              setMarksData(prev => prev.map(r => r.setup_detail_id === row.setup_detail_id ? { ...r, obtain_pr: val } : r));
                            }}
                            style={{ ...markInput, ...prStyle }}
                          />
                        ) : '-'}
                      </td>

                      {/* Grace TH */}
                      {showGraceMarks && (
                        <td style={{ ...tdBase, borderRight: '1.5px solid #c8c8d9', textAlign: 'center' }}>
                          {subInfo?.has_th ? (
                            <input type="text" className="marks-input" value={row.grace_th} onKeyDown={handleKeyDown}
                              onChange={e => setMarksData(prev => prev.map(r => r.setup_detail_id === row.setup_detail_id ? { ...r, grace_th: e.target.value } : r))}
                              style={markInput} />
                          ) : '-'}
                        </td>
                      )}

                      {/* Grace PR */}
                      {showGraceMarks && (
                        <td style={{ ...tdBase, borderRight: '1.5px solid #c8c8d9', textAlign: 'center' }}>
                          {subInfo?.has_pr ? (
                            <input type="text" className="marks-input" value={row.grace_pr} onKeyDown={handleKeyDown}
                              onChange={e => setMarksData(prev => prev.map(r => r.setup_detail_id === row.setup_detail_id ? { ...r, grace_pr: e.target.value } : r))}
                              style={markInput} />
                          ) : '-'}
                        </td>
                      )}

                      {/* Comments */}
                      <td style={tdBase}>
                        <input type="text" className="marks-input" maxLength={400} value={row.remarks} onKeyDown={handleKeyDown}
                          onChange={e => setMarksData(prev => prev.map(r => r.setup_detail_id === row.setup_detail_id ? { ...r, remarks: e.target.value } : r))}
                          style={{ ...markInput, width: '100%', textAlign: 'left' }} placeholder="Subject comment..." />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Remarks Box */}
        <div>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '600' }}>Remarks</label>
          <textarea
            value={formData.overallRemarks}
            onChange={e => setFormData({ ...formData, overallRemarks: e.target.value })}
            placeholder="Enter remarks (max 500 characters)"
            maxLength={500}
            style={{ width: '100%', height: '80px', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '13px', outline: 'none', resize: 'none' }}
          />
        </div>

        {/* Summaries & Actions */}
        <div style={{ paddingBottom: '20px' }}>
          {/* Summary Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '15px 20px', background: '#f8fafc', borderRadius: '4px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
            <span style={{ fontSize: '13px', color: '#334155', fontWeight: '600' }}>Full Marks : <span style={{ fontWeight: '400' }}>{totalFull}</span></span>
            <span style={{ fontSize: '13px', color: '#334155', fontWeight: '600' }}>Pass Marks : <span style={{ fontWeight: '400' }}>{totalPass}</span></span>
            <span style={{ fontSize: '13px', color: '#334155', fontWeight: '600' }}>Obtain Marks : <span style={{ fontWeight: '400' }}>{totalObtain}</span></span>
            <span style={{ fontSize: '13px', color: '#334155', fontWeight: '600' }}>Obtain % : <span style={{ fontWeight: '400' }}>{obtainPercent}%</span></span>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              onClick={async () => {
                if (await confirmDialog('Reset all fields for this student?')) {
                  setMarksData(prev => prev.map(m => ({ ...m, obtain_th: '', obtain_pr: '', grace_th: '', grace_pr: '', remarks: '' })));
                  setFormData(prev => ({ ...prev, overallRemarks: '' }));
                }
              }}
              style={{ height: '34px', padding: '0px 24px', backgroundColor: 'rgb(230, 230, 230)', color: 'rgb(0, 0, 0)', border: '1px solid rgb(203, 213, 225)', borderRadius: '2px', cursor: 'pointer', fontWeight: '500', minWidth: '100px' }}
            >
              Reset
            </button>
            <button
              onClick={handleDelete}
              disabled={!formData.student}
              style={{ height: '34px', padding: '0px 24px', backgroundColor: 'var(--red)', color: '#fff', border: 'none', borderRadius: '2px', cursor: 'pointer', fontWeight: '500', minWidth: '100px' }}
            >
              Delete
            </button>
            <button
              onClick={handleSave}
              disabled={loading || !formData.student || !masterId || marksEntryLocked}
              style={{ height: '34px', padding: '0px 24px', backgroundColor: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '2px', cursor: 'pointer', fontWeight: '500', minWidth: '100px' }}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

      </div>

      <AlertModal show={modal.show} title={modal.title} message={modal.message} type={modal.type} onClose={() => setModal({ ...modal, show: false })} />
    </div>
  );
};


// ── Styles ──────────────────────────────────────────────────────────────────
const thBase = { boxSizing: 'border-box', background: '#f1f5f9', padding: '10px 8px', color: '#475569', fontSize: '12px', fontWeight: '500', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: '1.5px solid #c8c8d9', position: 'sticky', top: 0, zIndex: 10 };
const stickyTh = { ...thBase, position: 'sticky', borderRight: '1.5px solid #c8c8d9' };
const subTh = { ...thBase, fontSize: '10px', fontWeight: '500', padding: '4px 6px', width: '80px', top: '38px' };
const tdBase = { boxSizing: 'border-box', padding: '6px 8px', borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap', height: '44px' };
const stickyTd = (bg) => ({ ...tdBase, position: 'sticky', zIndex: 20, background: bg, borderRight: '1.5px solid #c8c8d9' });
const markInput = { width: '60px', height: '28px', border: '1px solid #cbd5e1', borderRadius: '2px', fontSize: '13px', outline: 'none', padding: '0 8px', textAlign: 'right', transition: 'border-color 0.2s' };

export default StudentWiseMarksTab;