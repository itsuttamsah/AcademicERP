import React, { useState, useEffect, useMemo, useRef } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import TableControls from '@/components/TableControls';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { guardMarksInput, marksCellStyle, handleMarksKeyDown } from '@/utils/marksEntryHelpers';
import { isMarksEntryLocked } from '@/utils/marksDeadline';

const labelStyle = { display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' };
const checkboxLabel = { display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' };

const TeacherWiseMarksTab = () => {
  const {
    teachers = [],
    schedules = [],
    classes = [],
    sections = [],
    assignedSections = [],
    activeYear,
    schoolInfo
  } = useSchedule();

  const [formData, setFormData] = useState({
    teacher: '',
    exam: '',
    class: '',
    subject: '',
    columnFocus: false
  });

  const [examTypes, setExamTypes] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [selectedSubjectInfo, setSelectedSubjectInfo] = useState(null);
  const [marksData, setMarksData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmReset, setConfirmReset] = useState(false);
  const [setupConfig, setSetupConfig] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const marksEntryLocked = isMarksEntryLocked(examTypes.find(e => String(e.id) === String(formData.exam)), 'admin', schoolInfo);
  const [showSymbolNo, setShowSymbolNo] = useState(false);
  const [showBoardRegd, setShowBoardRegd] = useState(false);
  const [showGraceMarks, setShowGraceMarks] = useState(false);
  const [entries, setEntries] = useState(50);
  const [teachersList, setTeachersList] = useState([]);
  const [teacherAssignments, setTeacherAssignments] = useState([]);

  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear}`);
        setExamTypes(data || []);
      } catch (err) { console.error('Failed to load exam types', err); }
    };
    const fetchSetup = async () => {
      try {
        const cfg = await apiClient.get(`/api/exam-setup/general-config?academic_year=${activeYear}`);
        if (cfg) {
          setSetupConfig(cfg);
          if (!cfg.allowGraceEntryTeacherWise) setShowGraceMarks(false);
        }
      } catch (err) { console.error('Failed to load setup config', err); }
    };
    const fetchTeachers = async () => {
      try {
        const data = await apiClient.get('/api/teachers?status=Active');
        const formatted = (data || []).map(t => {
          const fullName = t.first_name
            ? `${t.first_name} ${t.middle_name || ''} ${t.last_name || ''}`.trim()
            : t.name;
          return { value: fullName, label: fullName, id: t.id };
        });
        setTeachersList(formatted);
      } catch (err) { console.error('Failed to load teachers', err); }
    };
    fetchExams();
    fetchSetup();
    fetchTeachers();
  }, []);

  useEffect(() => {
    const fetchAssignments = async () => {
      if (!formData.teacher) { setTeacherAssignments([]); return; }
      const teacher = teachersList.find(t => t.value === formData.teacher);
      if (!teacher || !teacher.id) return;
      try {
        const data = await apiClient.get(`/api/teachers/${teacher.id}/assignments`);
        setTeacherAssignments(data || []);
      } catch (err) { console.error('Failed to load teacher assignments', err); }
    };
    fetchAssignments();
  }, [formData.teacher, teachersList]);

  const teacherOptions = useMemo(() => teachersList, [teachersList]);
  const examOptions = useMemo(() =>
    examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })),
    [examTypes]
  );
  const graceEnabled = !!setupConfig.allowGraceEntryTeacherWise;

  const classOptions = useMemo(() => {
    if (!formData.teacher || !formData.exam) return [];
    const opts = [];
    const seen = new Set();
    teacherAssignments.forEach(a => {
      const key = a.section_id ? `sec_${a.class_id}_${a.section_id}` : `class_${a.class_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        const label = a.section_name ? `${a.class_name} - ${a.section_name}` : a.class_name;
        opts.push({ value: key, label, classId: String(a.class_id), sectionId: a.section_id ? String(a.section_id) : '' });
      }
    });
    return opts.sort((a, b) => a.label.localeCompare(b.label));
  }, [formData.teacher, formData.exam, teacherAssignments]);

  const parseClassValue = (val) => {
    let classId = '', sectionId = '';
    if (!val) return { classId, sectionId };
    if (val.startsWith('class_')) { classId = val.split('_')[1]; }
    else if (val.startsWith('sec_')) { const p = val.split('_'); classId = p[1]; sectionId = p[2]; }
    return { classId, sectionId };
  };

  const teacherSubjectsForClass = useMemo(() => {
    if (!formData.teacher || !formData.class) return [];
    const { classId, sectionId } = parseClassValue(formData.class);
    const subjectNames = new Set();
    teacherAssignments.forEach(a => {
      if (String(a.class_id) === classId &&
        ((!sectionId && !a.section_id) || String(a.section_id) === sectionId)) {
        if (a.subject_name) subjectNames.add(a.subject_name);
      }
    });
    return [...subjectNames];
  }, [formData.teacher, formData.class, teacherAssignments]);

  const teacherSubjectsRef = useRef([]);
  teacherSubjectsRef.current = teacherSubjectsForClass;
  const teacherSubjectsKey = teacherSubjectsForClass.join('|');

  useEffect(() => {
    const fetchSubjects = async () => {
      if (!formData.class || !formData.exam) { setSubjectOptions([]); return; }
      const { classId, sectionId } = parseClassValue(formData.class);
      if (!classId) return;
      try {
        const setup = await apiClient.get(
          `/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}&academic_year=${activeYear}`
        );
        if (setup && setup.details) {
          if (!sectionId && setup.section_id !== null) {
            setModal({ show: true, title: 'Section-Specific Setup Detected', message: 'This class has section-wise mark setups. Please select a specific section from the dropdown instead of the whole class.', type: 'warning' });
            setSubjectOptions([]);
            return;
          }
          const teacherSubs = teacherSubjectsRef.current;
          const hasScheduleData = teacherSubs.length > 0;
          const filtered = setup.details
            .filter(d => d.is_included && (!hasScheduleData || teacherSubs.includes(d.subject_name)))
            .map(d => ({
              value: String(d.id),
              label: d.subject_name,
              full_th: parseFloat(d.full_th) || 0,
              full_pr: parseFloat(d.full_pr) || 0,
              pass_th: parseFloat(d.pass_th) || 0,
              pass_pr: parseFloat(d.pass_pr) || 0,
              has_th: (d.has_th === undefined || d.has_th === null) ? true : !!d.has_th,
              has_pr: !!d.has_pr,
              showDecimals: !!setup.show_decimals
            }));
          setSubjectOptions(filtered);
        }
      } catch (err) { console.error('Failed to load subjects', err); }
    };
    fetchSubjects();
  }, [formData.class, formData.exam, teacherSubjectsKey]);

  useEffect(() => {
    const loadData = async () => {
      if (!formData.class || !formData.exam || !formData.subject) {
        setMarksData([]);
        setSelectedSubjectInfo(null);
        return;
      }
      const subInfo = subjectOptions.find(s => s.value === formData.subject);
      if (subInfo) setSelectedSubjectInfo(subInfo);
      const { classId, sectionId } = parseClassValue(formData.class);
      if (!classId) return;
      setLoading(true);
      try {
        const [students, existingMarks] = await Promise.all([
          apiClient.get(`/api/students?class_id=${classId}&academic_year=${activeYear}&exam_id=${formData.exam}${sectionId ? `&section_id=${sectionId}` : ''}`).catch(() => []),
          apiClient.get(`/api/mark-entries?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`).catch(() => [])
        ]);

        const mapped = (students || []).filter(s => s.status === 'active').map(s => {
          const secName = s.section_name || (sections.find(sec => sec.id === s.section_id)?.name) || '';
          const secRoll = secName ? `${secName}-${s.roll_no || ''}` : (s.roll_no || '');
          const m = (existingMarks || []).find(em =>
            String(em.student_id) === String(s.id) &&
            String(em.setup_detail_id) === String(formData.subject)
          );
          return {
            student_id: s.id,
            student_name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
            symbol_no: s.symbol_no || '',
            regd_no: s.registration_no || '',
            board_regd_no: s.board_reg_no || s.board_regd_no || '',
            sec_roll_no: secRoll,
            obtain_th: m ? (m.is_absent_th == 1 ? 'AB' : (m.obtain_th ?? '')) : '',
            obtain_pr: m ? (m.is_absent_pr == 1 ? 'AB' : (m.obtain_pr ?? '')) : '',
            grace_th: m ? (m.grace_th ?? '') : '',
            grace_pr: m ? (m.grace_pr ?? '') : '',
            remarks: m ? (m.remarks || '') : ''
          };
        });
        setMarksData(mapped);
      } catch (err) {
        console.error('Failed to load marks', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [formData.subject, formData.exam, formData.class]);

  const handleKeyDown = (e) => handleMarksKeyDown(e, formData.columnFocus);

  const handleSave = async () => {
    if (marksEntryLocked) {
      setModal({ show: true, title: 'Deadline Passed', message: 'The marks-entry deadline has passed for this exam.', type: 'danger' });
      return;
    }
    if (!formData.exam || !formData.subject || marksData.length === 0) return;
    setLoading(true);
    try {
      const { classId, sectionId } = parseClassValue(formData.class);
      const setup = await apiClient.get(`/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`).catch(() => null);
      const mid = setup?.id || null;
      const marksToSave = marksData
        .filter(m => m.obtain_th !== '' || m.obtain_pr !== '' || m.grace_th !== '' || m.grace_pr !== '' || m.remarks)
        .map(m => ({
          student_id: m.student_id,
          master_id: mid,
          setup_detail_id: Number(formData.subject),
          th: m.obtain_th === '' ? null : m.obtain_th,
          pr: m.obtain_pr === '' ? null : m.obtain_pr,
          grace_th: m.grace_th === '' ? null : m.grace_th,
          grace_pr: m.grace_pr === '' ? null : m.grace_pr,
          remarks: m.remarks || null
        }));
      await apiClient.post('/api/mark-entries', { exam_type_id: Number(formData.exam), marks: marksToSave });
      setModal({ show: true, title: 'Success', message: 'Marks saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally { setLoading(false); }
  };

  const updateRow = (studentId, field, value) => {
    setMarksData(prev => prev.map(r => r.student_id === studentId ? { ...r, [field]: value } : r));
  };

  const calculateTotal = (row) => {
    let total = 0;
    let hasAnyValue = false;
    if (row.obtain_th !== '' && row.obtain_th !== undefined) { total += parseFloat(row.obtain_th) || 0; hasAnyValue = true; }
    if (row.obtain_pr !== '' && row.obtain_pr !== undefined) { total += parseFloat(row.obtain_pr) || 0; hasAnyValue = true; }
    return hasAnyValue ? total : '';
  };

  const filteredData = useMemo(() => {
    if (!searchTerm) return marksData;
    const s = searchTerm.toLowerCase();
    return marksData.filter(r =>
      r.student_name.toLowerCase().includes(s) ||
      (r.regd_no && r.regd_no.toLowerCase().includes(s)) ||
      (r.symbol_no && r.symbol_no.toLowerCase().includes(s)) ||
      (r.sec_roll_no && String(r.sec_roll_no).toLowerCase().includes(s))
    );
  }, [marksData, searchTerm]);

  const isClassDisabled = !formData.teacher || !formData.exam;
  const isSubjectDisabled = !formData.class;

  const baseCols = [];
  if (showSymbolNo) baseCols.push({ id: 'symbol', label: 'SYMBOL NO.', width: 110, field: 'symbol_no' });
  if (showBoardRegd) baseCols.push({ id: 'board', label: 'BOARD REGD NO', width: 130, field: 'board_regd_no' });
  baseCols.push({ id: 'roll', label: 'SEC/ROLL NO', width: 100, field: 'sec_roll_no' });
  baseCols.push({ id: 'name', label: 'STUDENT NAME', width: 220, field: 'student_name' });

  let currentLeft = 0;
  const computedBaseCols = baseCols.map(col => {
    const c = { ...col, left: currentLeft };
    currentLeft += col.width;
    return c;
  });

  const hasTh = selectedSubjectInfo ? !!selectedSubjectInfo.has_th : true;
  const hasPr = selectedSubjectInfo ? !!selectedSubjectInfo.has_pr : false;

  const markColCount =
    (hasTh ? 1 : 0) +
    (hasPr ? 1 : 0) +
    (showGraceMarks && hasTh ? 1 : 0) +
    (showGraceMarks && hasPr ? 1 : 0);

  const totalCols = computedBaseCols.length + markColCount + 2; // +1 Total, +1 Remarks

  return (
    <div className="animate-fadeIn" style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: '16px 20px 0 20px' }}>
      <div style={{ display: 'flex', gap: '16px', padding: '0 0 4px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ width: '250px' }}>
          <label style={labelStyle}>Teacher Name</label>
          <SearchableSelect
            options={teacherOptions}
            value={formData.teacher}
            onChange={val => setFormData({ ...formData, teacher: val, class: '', subject: '' })}
            placeholder="Select Teacher"
          />
        </div>
        <div style={{ width: '350px' }}>
          <label style={labelStyle}>Select Examination</label>
          <SearchableSelect
            hideSearch={true}
            options={examOptions}
            value={formData.exam}
            onChange={val => setFormData({ ...formData, exam: val, class: '', subject: '' })}
            placeholder="Choose Examination..."
          />
        </div>
        <div style={{ width: '250px', opacity: isClassDisabled ? 0.5 : 1, pointerEvents: isClassDisabled ? 'none' : 'auto' }}>
          <label style={labelStyle}>
            Class / Section
            {isClassDisabled && <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '6px' }}>(Select Teacher &amp; Exam first)</span>}
          </label>
          <SearchableSelect
            options={classOptions}
            value={formData.class}
            onChange={val => setFormData({ ...formData, class: val, subject: '' })}
            placeholder={classOptions.length === 0 && !isClassDisabled ? 'No classes found' : 'Select Class/Sec'}
          />
        </div>
        <div style={{ width: '250px', opacity: isSubjectDisabled ? 0.5 : 1, pointerEvents: isSubjectDisabled ? 'none' : 'auto' }}>
          <label style={labelStyle}>
            Subject
            {isSubjectDisabled && <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '6px' }}>(Select Class first)</span>}
          </label>
          <SearchableSelect
            options={subjectOptions}
            value={formData.subject}
            onChange={val => setFormData({ ...formData, subject: val })}
            placeholder={subjectOptions.length === 0 && !isSubjectDisabled ? 'No subjects found' : 'Select Subject'}
          />
        </div>
      </div>
      <TableControls
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        showEntries={entries}
        onEntriesChange={setEntries}
        hideExport={true}
        hidePrint={true}
        extraControls={
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <label style={checkboxLabel}>
              <input type="checkbox" checked={showSymbolNo} onChange={e => setShowSymbolNo(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Symbol No
            </label>
            <label style={checkboxLabel}>
              <input type="checkbox" checked={showBoardRegd} onChange={e => setShowBoardRegd(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Board Regd
            </label>
            <div style={{ width: '1px', height: '20px', background: '#cbd5e1' }}></div>
            {graceEnabled && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
                <input type="checkbox" checked={showGraceMarks} onChange={e => setShowGraceMarks(e.target.checked)} style={{ cursor: 'pointer' }} />
                Show Grace Marks
              </label>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
              <input
                type="checkbox"
                checked={formData.columnFocus}
                onChange={e => setFormData({ ...formData, columnFocus: e.target.checked })}
                style={{ cursor: 'pointer' }}
              />
              Column Wise Focus
            </label>
          </div>
        }
        rightControls={
          <>
            <button
              onClick={() => setConfirmReset(true)}
              style={{ height: '34px', padding: '0 20px', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}
            >
              Reset
            </button>
            <button
              onClick={handleSave}
              disabled={loading || !formData.subject || marksEntryLocked}
              style={{ height: '34px', padding: '0 24px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: (loading || !formData.subject || marksEntryLocked) ? 0.6 : 1 }}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      />


      {/* ── Table ─────────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, padding: '10px 0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflow: 'auto', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
          <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 'max-content', pointerEvents: marksEntryLocked ? 'none' : 'auto', opacity: marksEntryLocked ? 0.6 : 1 }}>
            <thead>
              {/* Row 1: dynamic sticky base cols + mark group headers */}
              <tr>
                {computedBaseCols.map(col => (
                  <th key={col.id} rowSpan={2}
                    style={{ ...stickyTh, width: `${col.width}px`, minWidth: `${col.width}px`, maxWidth: `${col.width}px`, left: `${col.left}px`, zIndex: 30 }}>
                    {col.label}
                  </th>
                ))}
                {(hasTh || hasPr) && (
                  <th colSpan={(hasTh ? 1 : 0) + (hasPr ? 1 : 0)}
                    style={{ ...thBase, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9' }}>
                    OBTAINED MARK
                  </th>
                )}
                {showGraceMarks && (hasTh || hasPr) && (
                  <th colSpan={(hasTh ? 1 : 0) + (hasPr ? 1 : 0)}
                    style={{ ...thBase, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9', background: '#eef2ff', color: '#4f46e5' }}>
                    GRACE MARK
                  </th>
                )}
                <th rowSpan={2} style={{ ...thBase, width: '80px', borderRight: '1.5px solid #c8c8d9' }}>TOTAL</th>
                <th rowSpan={2} style={{ ...thBase, minWidth: '180px' }}>REMARKS</th>
              </tr>
              {/* Row 2: TH / PR sub-headers */}
              <tr>
                {hasTh && <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>TH</th>}
                {hasPr && <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>PR</th>}
                {showGraceMarks && hasTh && <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9', color: '#4f46e5' }}>G-TH</th>}
                {showGraceMarks && hasPr && <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9', color: '#4f46e5' }}>G-PR</th>}
              </tr>
            </thead>
            <tbody>
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={totalCols}
                    style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', borderBottom: '1.5px solid #c8c8d9', fontSize: '13px' }}>
                    {loading ? 'Loading students...' : 'Select Teacher, Exam, Class, and Subject to load students'}
                  </td>
                </tr>
              ) : (
                filteredData.slice(0, entries).map((row, idx) => {
                  const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                  const thStyle = marksCellStyle(row.obtain_th, selectedSubjectInfo?.pass_th);
                  const prStyle = marksCellStyle(row.obtain_pr, selectedSubjectInfo?.pass_pr);

                  return (
                    <tr key={row.student_id} style={{ background: bg }}>
                      {/* Sticky identity columns — driven by computedBaseCols */}
                      {computedBaseCols.map(col => (
                        <td key={col.id} style={{ ...stickyTd(bg), width: `${col.width}px`, minWidth: `${col.width}px`, maxWidth: `${col.width}px`, left: `${col.left}px`, fontWeight: col.id === 'name' ? '600' : '400' }}>
                          {row[col.field] || (col.id !== 'name' ? '—' : '')}
                        </td>
                      ))}

                      {/* TH */}
                      {hasTh && (
                        <td style={{ ...tdBase, textAlign: 'center' }}>
                          <input
                            type="text" className="marks-input"
                            value={row.obtain_th}
                            onKeyDown={handleKeyDown}
                            onChange={e => {
                              const v = guardMarksInput(e.target.value, { showDecimals: true, fullMark: selectedSubjectInfo?.full_th || 999 });
                              if (v === null) return;
                              updateRow(row.student_id, 'obtain_th', v);
                            }}
                            style={{ ...markInput, ...thStyle }}
                          />
                        </td>
                      )}

                      {/* PR */}
                      {hasPr && (
                        <td style={{ ...tdBase, textAlign: 'center' }}>
                          <input
                            type="text" className="marks-input"
                            value={row.obtain_pr}
                            onKeyDown={handleKeyDown}
                            onChange={e => {
                              const v = guardMarksInput(e.target.value, { showDecimals: true, fullMark: selectedSubjectInfo?.full_pr || 999 });
                              if (v === null) return;
                              updateRow(row.student_id, 'obtain_pr', v);
                            }}
                            style={{ ...markInput, ...prStyle }}
                          />
                        </td>
                      )}

                      {/* G-TH */}
                      {showGraceMarks && hasTh && (
                        <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                          <input
                            type="text" className="marks-input"
                            value={row.grace_th}
                            onKeyDown={handleKeyDown}
                            onChange={e => { const v = guardMarksInput(e.target.value, { showDecimals: true, preserveCase: true }); if (v === null) return; updateRow(row.student_id, 'grace_th', v); }}
                            style={{ ...markInput, background: '#eef2ff' }}
                          />
                        </td>
                      )}

                      {/* G-PR */}
                      {showGraceMarks && hasPr && (
                        <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                          <input
                            type="text" className="marks-input"
                            value={row.grace_pr}
                            onKeyDown={handleKeyDown}
                            onChange={e => { const v = guardMarksInput(e.target.value, { showDecimals: true, preserveCase: true }); if (v === null) return; updateRow(row.student_id, 'grace_pr', v); }}
                            style={{ ...markInput, background: '#eef2ff' }}
                          />
                        </td>
                      )}

                      {/* Total */}
                      <td style={{ ...tdBase, textAlign: 'center', fontWeight: '500', color: 'var(--primary)' }}>
                        {calculateTotal(row)}
                      </td>

                      {/* Remarks */}
                      <td style={{ ...tdBase }}>
                        <input
                          type="text" className="marks-input"
                          value={row.remarks}
                          onKeyDown={handleKeyDown}
                          onChange={e => updateRow(row.student_id, 'remarks', e.target.value)}
                          maxLength={400}
                          placeholder="Comment..."
                          style={{ ...markInput, width: '100%', minWidth: '140px', textAlign: 'left' }}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={{ padding: '8px 0', fontSize: '12px', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
          <span>Showing {Math.min(filteredData.length, entries)} of {marksData.length} students</span>
          <span style={{ color: '#94a3b8' }}>
            Press <kbd style={{ background: '#f1f5f9', padding: '1px 5px', borderRadius: '3px', fontSize: '11px' }}>Enter</kbd> to navigate cells
          </span>
        </div>
      </div>


      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal({ ...modal, show: false })}
      />
      <ConfirmModal
        isOpen={confirmReset}
        title="Reset Form"
        message="Reset all filters and unsaved marks?"
        type="danger"
        confirmLabel="Yes, Reset"
        cancelLabel="Cancel"
        onConfirm={() => {
          setFormData({ teacher: '', exam: '', class: '', subject: '', columnFocus: false });
          setMarksData([]);
          setConfirmReset(false);
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
};


// ── Styles ───────────────────────────────────────────────────────────────────
const thBase = { boxSizing: 'border-box', background: '#f1f5f9', padding: '10px 8px', color: '#475569', fontSize: '12px', fontWeight: '500', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: '1.5px solid #c8c8d9', position: 'sticky', top: 0, zIndex: 10 };
const stickyTh = { ...thBase, position: 'sticky', borderRight: '1.5px solid #c8c8d9' };
const subTh = { ...thBase, fontSize: '10px', fontWeight: '500', padding: '4px 6px', width: '80px', top: '38px' };
const tdBase = { boxSizing: 'border-box', padding: '6px 8px', borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap', height: '44px' };
const stickyTd = (bg) => ({ ...tdBase, position: 'sticky', zIndex: 20, background: bg, borderRight: '1.5px solid #c8c8d9' });
const markInput = { width: '60px', height: '28px', border: '1px solid #cbd5e1', borderRadius: '2px', fontSize: '13px', outline: 'none', padding: '0 8px', textAlign: 'right', transition: 'border-color 0.2s' };

export default TeacherWiseMarksTab;