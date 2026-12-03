import React, { useState, useMemo, useEffect } from 'react';
import TableControls from '@/components/TableControls';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { guardMarksInput, marksCellStyle, handleMarksKeyDown } from '@/utils/marksEntryHelpers';
import { isMarksEntryLocked } from '@/utils/marksDeadline';

const SubjectWiseMarksTab = () => {
  const { classes = [], sections = [], assignedSections = [], activeYear, schoolInfo } = useSchedule();

  const [formData, setFormData] = useState({
    class: '',
    exam: '',
    subject: '',
    columnFocus: false
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(50);
  const [marksData, setMarksData] = useState([]);
  const [examTypes, setExamTypes] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [selectedSubjectInfo, setSelectedSubjectInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [masterId, setMasterId] = useState(null);
  const [showDecimals, setShowDecimals] = useState(true);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });
  const [confirmReset, setConfirmReset] = useState(false);
  const [showSymbolNo, setShowSymbolNo] = useState(false);
  const [showBoardRegd, setShowBoardRegd] = useState(false);
  const [showGraceMarks, setShowGraceMarks] = useState(false);
  const [setupConfig, setSetupConfig] = useState({});
  const marksEntryLocked = isMarksEntryLocked(examTypes.find(e => String(e.id) === String(formData.exam)), 'admin', schoolInfo);

  // Fetch exam types + setup config
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamTypes(data || []);
      } catch (err) { console.error('Failed to load exam types', err); }
    };
    const fetchSetupConfig = async () => {
      try {
        const cfg = await apiClient.get('/api/exam-setup/general-config');
        if (cfg) {
          setSetupConfig(cfg);
          if (!cfg.allowGraceEntrySubjectWise) setShowGraceMarks(false);
        }
      } catch (err) { console.error('Failed to load setup config', err); }
    };
    fetchExams();
    fetchSetupConfig();
  }, []);


  // Fetch subjects when class/exam changes
  useEffect(() => {
    const fetchSubjects = async () => {
      if (!formData.class || !formData.exam) { setSubjectOptions([]); return; }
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
        const setup = await apiClient.get(`/api/mark-setups?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`);
        if (setup && setup.details) {
          setMasterId(setup.id);
          setShowDecimals(!!setup.show_decimals);
          const subjects = setup.details
            .filter(d => d.is_included)
            .map(d => ({
              value: String(d.id),
              label: d.subject_name,
              id: d.id,
              name: d.subject_name,
              full_th: parseFloat(d.full_th) || 0,
              full_pr: parseFloat(d.full_pr) || 0,
              pass_th: parseFloat(d.pass_th) || 0,
              pass_pr: parseFloat(d.pass_pr) || 0,
              has_th: d.has_th ? true : false,
              has_pr: d.has_pr ? true : false
            }));
          setSubjectOptions(subjects);
        } else {
          setSubjectOptions([]);
          setMasterId(null);
        }
      } catch (err) { console.error("Failed to load subjects", err); }
    };
    fetchSubjects();
  }, [formData.class, formData.exam]);

  // Load marks when subject changes
  useEffect(() => {
    const loadData = async () => {
      if (!formData.class || !formData.exam || !formData.subject) {
        setMarksData([]);
        setSelectedSubjectInfo(null);
        return;
      }
      const subInfo = subjectOptions.find(s => String(s.value) === String(formData.subject));
      setSelectedSubjectInfo(subInfo);
      let classId = '';
      let sectionId = '';
      if (formData.class.startsWith('class_')) {
        classId = formData.class.split('_')[1];
      } else if (formData.class.startsWith('sec_')) {
        const parts = formData.class.split('_');
        classId = parts[1];
        sectionId = parts[2];
      }
      setLoading(true);
      try {
        let studentUrl = `/api/students?class_id=${classId}`;
        if (sectionId) studentUrl += `&section_id=${sectionId}`;
        const entriesUrl = `/api/mark-entries?class_id=${classId}&section_id=${sectionId || ''}&exam_type_id=${formData.exam}`;
        const [students, existingEntries] = await Promise.all([
          apiClient.get(studentUrl).catch(() => []),
          apiClient.get(entriesUrl).catch(() => [])
        ]);
        let sortedStudents = (students || []);
        sortedStudents.sort((a, b) => {
          const rollA = parseInt(a.roll_no) || 0;
          const rollB = parseInt(b.roll_no) || 0;
          return rollA - rollB;
        });
        const mapped = sortedStudents.map(s => {
          const secName = s.sectionName || (sections.find(sec => sec.id === s.section_id)?.section_name) || '';
          const secRoll = secName ? `${secName}-${s.roll_no || ''}` : (s.roll_no || '');
          const studentRow = {
            id: s.id,
            symbol_no: s.symbol_no || '',
            regd_no: s.registration_no || '',
            board_regd_no: s.board_reg_no || '',
            sec_roll_no: secRoll,
            student_name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
            remarks: ''
          };
          if (subInfo) {
            const m = (existingEntries || []).find(e => e.student_id === s.id && String(e.setup_detail_id) === String(subInfo.id));
            const cleanVal = (v) => (v === null || v === undefined || v === '' || Number(v) === 0) ? '' : String(v);
            studentRow[`sub_${subInfo.id}_th`] = m ? (m.is_absent_th == 1 ? 'AB' : cleanVal(m.obtain_th)) : '';
            studentRow[`sub_${subInfo.id}_pr`] = m ? (m.is_absent_pr == 1 ? 'AB' : cleanVal(m.obtain_pr)) : '';
            studentRow[`sub_${subInfo.id}_grace_th`] = m ? cleanVal(m.grace_th) : '';
            studentRow[`sub_${subInfo.id}_grace_pr`] = m ? cleanVal(m.grace_pr) : '';
            if (m && m.remarks) studentRow.remarks = m.remarks;
          }
          return studentRow;
        });
        setMarksData(mapped);
      } catch (err) {
        console.error('Failed to load data', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [formData.class, formData.exam, formData.subject, subjectOptions]);


  const handleKeyDown = (e) => handleMarksKeyDown(e, formData.columnFocus);

  const handleSave = async () => {
    if (marksEntryLocked) {
      setModal({ show: true, title: 'Deadline Passed', message: 'The marks-entry deadline has passed for this exam.', type: 'danger' });
      return;
    }
    if (!formData.exam || marksData.length === 0 || !masterId) return;
    setLoading(true);
    try {
      const marksToSave = [];
      marksData.forEach(student => {
        if (selectedSubjectInfo) [selectedSubjectInfo].forEach(sub => {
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
              remarks: student.remarks
            });
          }
        });
      });
      await apiClient.post('/api/mark-entries', { exam_type_id: formData.exam, marks: marksToSave });
      setModal({ show: true, title: 'Success', message: 'Marks saved successfully!', type: 'success' });
    } catch (err) {
      setModal({ show: true, title: 'Error', message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
    }
  };

  // Build class options
  const classOptions = useMemo(() => {
    const options = [{ value: '', label: 'Select Class' }];
    if (!classes) return options;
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
    return options;
  }, [classes, sections, assignedSections]);

  const graceEnabled = !!setupConfig.allowGraceEntrySubjectWise;

  const examOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Select Exam' }];
    examTypes.forEach(e => {
      opts.push({ value: String(e.id), label: e.display_name || e.name || e.exam_name });
    });
    return opts;
  }, [examTypes]);

  const calculateTotal = (row) => {
    let total = 0;
    let hasAnyValue = false;
    if (selectedSubjectInfo) [selectedSubjectInfo].forEach(sub => {
      const th = row[`sub_${sub.id}_th`];
      const pr = row[`sub_${sub.id}_pr`];
      if (th !== '' && th !== undefined) { total += parseFloat(th) || 0; hasAnyValue = true; }
      if (pr !== '' && pr !== undefined) { total += parseFloat(pr) || 0; hasAnyValue = true; }
    });
    return hasAnyValue ? total : '';
  };

  const filteredData = marksData.filter(row => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      row.student_name.toLowerCase().includes(s) ||
      (row.regd_no && row.regd_no.toLowerCase().includes(s)) ||
      (row.symbol_no && row.symbol_no.toLowerCase().includes(s)) ||
      (row.sec_roll_no && row.sec_roll_no.toLowerCase().includes(s))
    );
  }).slice(0, entries);

  // Count sub-header columns for a subject (respects grace config)
  const subColCount = (sub) => {
    let count = 0;
    if (sub.has_th) count += 1; // TH
    if (sub.has_th && showGraceMarks) count += 1; // G-TH
    if (sub.has_pr) count += 1; // PR
    if (sub.has_pr && showGraceMarks) count += 1; // G-PR
    return count || 1; // At least 1 so we don't get colSpan 0
  };

  const totalSubCols = (selectedSubjectInfo ? [selectedSubjectInfo] : []).reduce((a, s) => a + subColCount(s), 0);

  const baseCols = [];
  if (showSymbolNo) baseCols.push({ id: 'symbol', label: 'SYMBOL NO.', width: 110, field: 'symbol_no' });
  if (showBoardRegd) baseCols.push({ id: 'board', label: 'BOARD REGD NO', width: 130, field: 'board_regd_no' });
  baseCols.push({ id: 'roll', label: 'SEC/ROLL NO', width: 100, field: 'sec_roll_no' });
  baseCols.push({ id: 'name', label: 'STUDENT NAME', width: 220, field: 'student_name' });

  let currentLeft = 0;
  const computedBaseCols = baseCols.map(col => {
    const colWithLeft = { ...col, left: currentLeft };
    currentLeft += col.width;
    return colWithLeft;
  });

  return (
    <div className="animate-fadeIn" style={{ height: 'calc(100vh - 150px)', display: 'flex', flexDirection: 'column', padding: '16px 20px 0 20px' }}>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', marginBottom: '0', flexWrap: 'wrap' }}>
        <div style={{ width: '250px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Class / Section</label>
          <SearchableSelect
            options={classOptions}
            value={formData.class}
            onChange={val => setFormData({ ...formData, class: val })}
            placeholder="Select Class"
          />
        </div>
        <div style={{ width: '350px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Select Examination</label>
          <SearchableSelect
            hideSearch={true}
            options={examOptions}
            value={formData.exam}
            onChange={val => setFormData({ ...formData, exam: val })}
            placeholder="Choose Examination..."
          />
        </div>

        <div style={{ width: '250px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Select Subject</label>
          <SearchableSelect
            options={[{ value: '', label: 'Select Subject' }, ...subjectOptions]}
            value={formData.subject}
            onChange={val => setFormData({ ...formData, subject: val })}
            placeholder="Choose Subject..."
          />
        </div>

      </div>

      {/* Toolbar */}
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
              <input type="checkbox" checked={showSymbolNo} onChange={e => setShowSymbolNo(e.target.checked)} style={{ cursor: 'pointer' }} />
              Show Symbol No
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: '500' }}>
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
              onClick={() => {
                setConfirmReset(true);
              }}
              style={{ height: '34px', padding: '0 20px', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: '500', fontSize: '13px' }}
            >
              Reset
            </button>
            <button
              onClick={handleSave}
              disabled={loading || !masterId || marksEntryLocked}
              style={{ height: '34px', padding: '0 24px', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', opacity: (loading || !masterId || marksEntryLocked) ? 0.6 : 1 }}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      />

      {/* Loading */}
      {loading && (
        <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
          Loading marks data...
        </div>
      )}

      {/* Table */}
      {!loading && formData.class && formData.exam && formData.subject && (
        <div style={{ flex: 1, padding: '10px 0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, overflow: 'auto', border: '1.5px solid #c8c8d9', borderRadius: '4px', background: '#fff' }}>
            <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 'max-content', pointerEvents: marksEntryLocked ? 'none' : 'auto', opacity: marksEntryLocked ? 0.6 : 1 }}>
              <thead>
                {/* Row 1: Main headers */}
                <tr>
                  {computedBaseCols.map(col => (
                    <th key={col.id} rowSpan={2} style={{ ...stickyTh, width: `${col.width}px`, minWidth: `${col.width}px`, maxWidth: `${col.width}px`, left: `${col.left}px`, zIndex: 30 }}>
                      {col.label}
                    </th>
                  ))}

                  {(selectedSubjectInfo ? 1 : 0) > 0 ? (
                    (selectedSubjectInfo ? [selectedSubjectInfo] : []).map(sub => (
                      <th key={sub.id} colSpan={subColCount(sub)}
                        style={{ ...thBase, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9' }}>
                        {sub.name.toUpperCase()}
                      </th>
                    ))
                  ) : (
                    <th rowSpan={2} style={{ ...thBase, borderBottom: '1.5px solid #c8c8d9', borderRight: '1.5px solid #c8c8d9', minWidth: '400px', fontSize: '13px', fontWeight: '600' }}>
                      SUBJECTS
                    </th>
                  )}

                  <th rowSpan={2} style={{ ...thBase, width: '80px', borderRight: '1.5px solid #c8c8d9' }}>TOTAL</th>
                  <th rowSpan={2} style={{ ...thBase, minWidth: '160px' }}>REMARKS</th>
                </tr>

                {/* Row 2: Sub-headers (TH / G-TH / PR / G-PR) */}
                {(selectedSubjectInfo ? 1 : 0) > 0 && (
                  <tr>
                    {(selectedSubjectInfo ? [selectedSubjectInfo] : []).map(sub => (
                      <React.Fragment key={sub.id}>
                        {sub.has_th && (
                          <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>TH</th>
                        )}
                        {sub.has_th && showGraceMarks && (
                          <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9' }}>G-TH</th>
                        )}
                        {sub.has_pr && (
                          <th style={{ ...subTh, background: '#f8fafc', borderRight: '1.5px solid #c8c8d9' }}>PR</th>
                        )}
                        {sub.has_pr && showGraceMarks && (
                          <th style={{ ...subTh, background: '#eef2ff', borderRight: '1.5px solid #c8c8d9' }}>G-PR</th>
                        )}
                        {/* Fallback if both false */}
                        {!sub.has_th && !sub.has_pr && (
                          <th style={{ ...subTh, borderRight: '1.5px solid #c8c8d9' }}>—</th>
                        )}
                      </React.Fragment>
                    ))}
                  </tr>
                )}
              </thead>
              <tbody>
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={4 + totalSubCols + 2}
                      style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', borderBottom: '1.5px solid #c8c8d9', fontSize: '13px' }}>
                      No students found.
                    </td>
                  </tr>
                ) : (
                  filteredData.map((row, idx) => {
                    const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
                    return (
                      <tr key={row.id} style={{ background: rowBg }}>
                        {/* Sticky info columns */}
                        {computedBaseCols.map(col => (
                          <td key={col.id} style={{ ...stickyTd(rowBg), width: `${col.width}px`, minWidth: `${col.width}px`, maxWidth: `${col.width}px`, left: `${col.left}px`, fontWeight: col.id === 'name' ? '600' : '400' }}>
                            {row[col.field]}
                          </td>
                        ))}

                        {/* Subject mark inputs */}
                        {(selectedSubjectInfo ? 1 : 0) > 0 ? (
                          (selectedSubjectInfo ? [selectedSubjectInfo] : []).map(sub => {
                            const thVal = row[`sub_${sub.id}_th`] || '';
                            const prVal = row[`sub_${sub.id}_pr`] || '';
                            const thStyle = marksCellStyle(thVal, sub.pass_th);
                            const prStyle = marksCellStyle(prVal, sub.pass_pr);

                            return (
                              <React.Fragment key={sub.id}>
                                {sub.has_th && (
                                  <td style={{ ...tdBase, textAlign: 'center' }}>
                                    <input
                                      type="text"
                                      className="marks-input"
                                      value={thVal}
                                      onKeyDown={handleKeyDown}
                                      onChange={e => {
                                        const val = guardMarksInput(e.target.value, { showDecimals, fullMark: sub.full_th, preserveCase: true });
                                        if (val === null) return;
                                        setMarksData(prev => prev.map(r => r.id === row.id ? { ...r, [`sub_${sub.id}_th`]: val } : r));
                                      }}
                                      style={{ ...markInput, ...thStyle }}
                                    />
                                  </td>
                                )}
                                {sub.has_th && showGraceMarks && (
                                  <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                                    <input
                                      type="text"
                                      className="marks-input"
                                      value={row[`sub_${sub.id}_grace_th`] || ''}
                                      onKeyDown={handleKeyDown}
                                      onChange={e => setMarksData(prev => prev.map(r => r.id === row.id ? { ...r, [`sub_${sub.id}_grace_th`]: e.target.value } : r))}
                                      style={{ ...markInput, background: '#eef2ff' }}
                                    />
                                  </td>
                                )}
                                {sub.has_pr && (
                                  <td style={{ ...tdBase, textAlign: 'center' }}>
                                    <input
                                      type="text"
                                      className="marks-input"
                                      value={prVal}
                                      onKeyDown={handleKeyDown}
                                      onChange={e => {
                                        const val = guardMarksInput(e.target.value, { showDecimals, fullMark: sub.full_pr, preserveCase: true });
                                        if (val === null) return;
                                        setMarksData(prev => prev.map(r => r.id === row.id ? { ...r, [`sub_${sub.id}_pr`]: val } : r));
                                      }}
                                      style={{ ...markInput, ...prStyle }}
                                    />
                                  </td>
                                )}
                                {sub.has_pr && showGraceMarks && (
                                  <td style={{ ...tdBase, textAlign: 'center', background: idx % 2 === 0 ? '#fcfcff' : '#f5f5ff' }}>
                                    <input
                                      type="text"
                                      className="marks-input"
                                      value={row[`sub_${sub.id}_grace_pr`] || ''}
                                      onKeyDown={handleKeyDown}
                                      onChange={e => setMarksData(prev => prev.map(r => r.id === row.id ? { ...r, [`sub_${sub.id}_grace_pr`]: e.target.value } : r))}
                                      style={{ ...markInput, background: '#eef2ff' }}
                                    />
                                  </td>
                                )}
                                {!sub.has_th && !sub.has_pr && (
                                  <td style={{ ...tdBase, textAlign: 'center', color: '#94a3b8' }}>—</td>
                                )}
                              </React.Fragment>
                            );
                          })
                        ) : (
                          <td style={{ ...tdBase, textAlign: 'center', color: '#c2410c', fontWeight: '500', background: '#fff7ed', letterSpacing: '0.5px' }}>
                            Do Mark Setup First
                          </td>
                        )}

                        {/* Total */}
                        <td style={{ ...tdBase, textAlign: 'center', fontWeight: '500', color: 'var(--primary)' }}>
                          {(selectedSubjectInfo ? 1 : 0) > 0 ? calculateTotal(row) : ''}
                        </td>

                        {/* Remarks */}
                        <td style={tdBase}>
                          <input
                            type="text"
                            className="marks-input"
                            maxLength={400}
                            value={row.remarks || ''}
                            onKeyDown={handleKeyDown}
                            onChange={e => setMarksData(prev => prev.map(r => r.id === row.id ? { ...r, remarks: e.target.value } : r))}
                            style={{ ...markInput, width: '100%', minWidth: '120px', textAlign: 'left', opacity: (selectedSubjectInfo ? 1 : 0) === 0 ? 0.5 : 1 }}
                            placeholder="Enter remarks..."
                            disabled={(selectedSubjectInfo ? 1 : 0) === 0}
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
            <span>Showing {filteredData.length} of {marksData.length} students</span>
            <span style={{ color: '#94a3b8' }}>Press <kbd style={{ background: '#f1f5f9', padding: '1px 5px', borderRadius: '3px', fontSize: '11px' }}>Enter</kbd> to navigate cells</span>
          </div>
        </div>
      )}

      <AlertModal
        show={modal.show}
        title={modal.title}
        message={modal.message}
        type={modal.type}
        onClose={() => setModal({ ...modal, show: false })}
      />
      <ConfirmModal
        isOpen={confirmReset}
        title="Reset Marks"
        message="Are you sure you want to clear all entered marks for this subject?"
        confirmLabel="Yes, Reset"
        type="warning"
        onConfirm={() => {
          setMarksData(prev => prev.map(row => {
            const newRow = { ...row };
            if (selectedSubjectInfo) [selectedSubjectInfo].forEach(sub => {
              newRow[`sub_${sub.id}_th`] = '';
              newRow[`sub_${sub.id}_pr`] = '';
              newRow[`sub_${sub.id}_grace_th`] = '';
              newRow[`sub_${sub.id}_grace_pr`] = '';
            });
            newRow.remarks = '';
            return newRow;
          }));
          setConfirmReset(false);
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
};

// ── Styles ──────────────────────────────────────────────────────────────────

const thBase = {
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

const stickyTh = {
  ...thBase,
  position: 'sticky',
  borderRight: '1.5px solid #c8c8d9'
};

const subTh = {
  ...thBase,
  fontSize: '10px',
  fontWeight: '500',
  padding: '4px 6px',
  width: '80px',
  top: '38px' // Offset by the height of the first header row
};

const tdBase = {
  boxSizing: 'border-box',
  padding: '6px 8px',
  borderBottom: '1.5px solid #c8c8d9',
  borderRight: '1.5px solid #c8c8d9',
  fontSize: '13px',
  color: '#334155',
  whiteSpace: 'nowrap',
  height: '44px'
};

const stickyTd = (bg) => ({
  ...tdBase,
  position: 'sticky',
  zIndex: 20,
  background: bg,
  borderRight: '1.5px solid #c8c8d9'
});

const markInput = {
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

export default SubjectWiseMarksTab;