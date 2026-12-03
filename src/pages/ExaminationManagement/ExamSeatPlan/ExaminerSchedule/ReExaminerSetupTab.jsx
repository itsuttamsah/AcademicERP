import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Printer, RotateCcw, Play, FileText, X, UserCheck, Edit3, UserX } from 'lucide-react';

import NepaliDate from 'nepali-date-converter';
import { useSchedule } from '@/context/ScheduleContext';
import AlertModal from '@/components/AlertModal';
import SearchableSelect from '@/components/SearchableSelect';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import apiClient from '@/utils/apiClient';

/** Designations that must NEVER be assigned as examiners */
const EXCLUDED_DESIGNATIONS = ['principal', 'vice-principal', 'vice principal', 'accountant', 'coordinator'];

/** Returns true if the staff member is eligible to be an examiner */
const isEligibleExaminer = (t) => {
  const desg = String(t.designation || '').toLowerCase().trim();
  return !EXCLUDED_DESIGNATIONS.some(ex => desg === ex);
};

const formatDate = (adDateStr, schoolInfo) => {
  try {
    const dateStyle = schoolInfo?.base_date_style || 'B.S.';
    const fmtStr   = schoolInfo?.date_format     || 'MM/DD/YYYY';
    const sep      = schoolInfo?.date_separator   || '/';
    if (dateStyle === 'B.S.') {
      const nd = new NepaliDate(new Date(adDateStr));
      const y = nd.getYear(), m = nd.getMonth() + 1, d = nd.getDate();
      if (fmtStr.startsWith('DD'))   return `${String(d).padStart(2,'0')}${sep}${String(m).padStart(2,'0')}${sep}${y}`;
      if (fmtStr.startsWith('YYYY')) return `${y}${sep}${String(m).padStart(2,'0')}${sep}${String(d).padStart(2,'0')}`;
      return `${m}${sep}${d}${sep}${y}`;
    } else {
      const dt = new Date(adDateStr);
      const y = dt.getFullYear(), m = dt.getMonth() + 1, d = dt.getDate();
      if (fmtStr.startsWith('DD'))   return `${String(d).padStart(2,'0')}${sep}${String(m).padStart(2,'0')}${sep}${y}`;
      if (fmtStr.startsWith('YYYY')) return `${y}${sep}${String(m).padStart(2,'0')}${sep}${String(d).padStart(2,'0')}`;
      return `${m}${sep}${d}${sep}${y}`;
    }
  } catch { return adDateStr; }
};

/** Helper to format room number without duplicating "Room" prefix */
const formatRoomLabel = (roomNo) => {
  const clean = String(roomNo || '').trim();
  if (!clean) return '';
  return clean.toLowerCase().startsWith('room') ? clean : `Room No. ${clean}`;
};

const ReExaminerSetupTab = () => {
  const { schoolInfo, activeYear } = useSchedule();

  const [examId, setExamId]             = useState('');
  const [reExamId, setReExamId]         = useState('');
  const [shiftId, setShiftId]           = useState('');
  const [examOptions, setExamOptions]   = useState([]);
  const [reExamOptions, setReExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);

  const [showAllocateForm, setShowAllocateForm]   = useState(false);
  const [availableRooms, setAvailableRooms]       = useState([]);
  const [availableTeachers, setAvailableTeachers] = useState([]);
  const [allTeachingStaff, setAllTeachingStaff]   = useState([]);
  const [selectedRoomIds, setSelectedRoomIds]     = useState([]);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);
  const [repetition, setRepetition]               = useState('no');
  const [roomSearch, setRoomSearch]               = useState('');
  const [teacherSearch, setTeacherSearch]         = useState('');

  const [scheduleData, setScheduleData] = useState([]);
  const [activeRooms, setActiveRooms]   = useState([]);
  const [isLoading, setIsLoading]       = useState(false);
  const [isPrinting, setIsPrinting]     = useState(false);
  const [isSaving, setIsSaving]         = useState(false);
  const [previewHtml, setPreviewHtml]   = useState(null);
  const iframeRef = useRef(null);

  // Cell editing state: { date: string, roomId: number | string } | null
  const [editingCell, setEditingCell] = useState(null);

  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });

  useEffect(() => {
    fetchOptions();
    fetchAllTeachers();
  }, []);

  useEffect(() => {
    if (examId) fetchReExams();
    else { setReExamOptions([]); setReExamId(''); }
  }, [examId]);

  useEffect(() => {
    if (examId && reExamId && shiftId) loadTableStructure();
    else { setScheduleData([]); setActiveRooms([]); setPreviewHtml(null); setEditingCell(null); }
  }, [examId, reExamId, shiftId]);

  const fetchOptions = async () => {
    try {
      const [exams, shifts] = await Promise.all([
        apiClient.get(`/api/exam-types?academic_year=${activeYear}`),
        apiClient.get('/api/exam-shifts'),
      ]);
      setExamOptions(exams.map(e => ({ value: String(e.id), label: e.name })));
      setShiftOptions(shifts.map(s => ({ value: String(s.id), label: s.name })));
    } catch (err) { console.error(err); }
  };

  const fetchAllTeachers = async () => {
    try {
      const teachers = await apiClient.get('/api/teachers');
      const activeStaff = Array.isArray(teachers)
        ? teachers.filter(t => t.is_teaching === 'Yes' && t.status === 'active' && isEligibleExaminer(t))
        : [];
      setAllTeachingStaff(activeStaff);
    } catch (err) { console.error(err); }
  };

  const fetchReExams = async () => {
    try {
      const res = await apiClient.get(`/api/exam-re-exams?exam_id=${examId}`);
      setReExamOptions(res.map(r => ({ value: String(r.id), label: r.re_exam_name })));
    } catch (err) { console.error(err); }
  };

  const loadTableStructure = async () => {
    try {
      setIsLoading(true);
      const [rooms, periodRes, savedRows] = await Promise.all([
        apiClient.get(`/api/exam-seat-plan/re-exam-rooms-full?exam_id=${examId}&re_exam_id=${reExamId}&shift_id=${shiftId}`),
        apiClient.get(`/api/re-exam-types?academic_year=${activeYear}`).then(arr => arr.find(x => String(x.id) === String(reExamId)) || {}),
        apiClient.get(`/api/exam-seat-plan/examiner-schedules?exam_id=${examId}&shift_id=${shiftId}&re_exam_id=${reExamId}&academic_year=${activeYear}`).catch(() => []),
      ]);

      const getLocalYYYYMMDD = (dStr) => {
        const d = new Date(dStr);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      };

      let dates = [];
      if (periodRes?.start_date && periodRes?.end_date) {
        const holidays = Array.isArray(periodRes.holidays)
          ? periodRes.holidays
          : (typeof periodRes.holidays === 'string' ? JSON.parse(periodRes.holidays) : []);
        let cur = new Date(periodRes.start_date);
        const end = new Date(periodRes.end_date);
        while (cur <= end) {
          const ds = getLocalYYYYMMDD(cur);
          if (!holidays.includes(ds)) dates.push(ds);
          cur.setDate(cur.getDate() + 1);
        }
      } else {
        const sched = await apiClient.get(`/api/exam-re-exam-schedules/report?re_exam_id=${reExamId}`);
        dates = [...new Set(sched.filter(s => String(s.shift_id) === String(shiftId)).map(s => getLocalYYYYMMDD(s.exam_date)))].sort();
      }

      const initialData = dates.map(date => {
        const assignments = {};
        const adDate = date;
        savedRows.forEach(sr => {
          if (getLocalYYYYMMDD(sr.exam_date) === adDate) {
            assignments[sr.room_id] = sr.teacher_name;
          }
        });
        return { date: adDate, assignments };
      });

      setActiveRooms(rooms);
      setScheduleData(initialData);
    } catch (err) { console.error(err); }
    finally { setIsLoading(false); }
  };

  /* ── Manual Cell Assignment Handler ── */
  const handleCellTeacherChange = (dateStr, roomId, newTeacherName) => {
    setScheduleData(prev => prev.map(row => {
      if (row.date !== dateStr) return row;
      return {
        ...row,
        assignments: {
          ...row.assignments,
          [roomId]: newTeacherName
        }
      };
    }));
    setEditingCell(null);
  };

  /* ── Print handler — build preview HTML and show in overlay ── */
  const handlePrint = () => {
    if (scheduleData.length === 0 || activeRooms.length === 0) return;
    setIsPrinting(true);
    try {
      const examLabel   = examOptions.find(o => o.value === examId)?.label || '';
      const reExamLabel = reExamOptions.find(o => o.value === reExamId)?.label || '';
      const shiftLabel  = shiftOptions.find(o => o.value === shiftId)?.label || '';
      const fullExamTitle = reExamLabel ? `${examLabel} — ${reExamLabel}` : examLabel;

      const roomChunkSize = 7;
      const roomChunks = [];
      for (let i = 0; i < activeRooms.length; i += roomChunkSize) {
        roomChunks.push(activeRooms.slice(i, i + roomChunkSize));
      }

      const tablesPerPage = 2;
      const pageChunks = [];
      for (let i = 0; i < roomChunks.length; i += tablesPerPage) {
        pageChunks.push(roomChunks.slice(i, i + tablesPerPage));
      }

      const bodyHtml = pageChunks.map((chunkPair, pageIdx) => `
        <div class="page" ${pageIdx < pageChunks.length - 1 ? 'style="page-break-after:always"' : ''}>
          <div class="doc-header">
            <div class="dept">DEPARTMENT OF EXAMINATION</div>
            <div class="exam-name">${fullExamTitle}</div>
            <div class="shift-label">${shiftLabel} &nbsp;|&nbsp; RE-EXAMINER SCHEDULE</div>
          </div>
          ${chunkPair.map((chunk, tIdx) => `
            <table class="${tIdx < chunkPair.length - 1 ? 'mb' : ''}">
              <thead>
                <tr>
                  <th class="date-col">Date</th>
                  ${chunk.map(r => `<th>${formatRoomLabel(r.room_no)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${scheduleData.map((row, rIdx) => `
                  <tr class="${rIdx % 2 === 1 ? 'alt' : ''}">
                    <td class="date-cell">${formatDate(row.date, schoolInfo)}</td>
                    ${chunk.map(r => `<td>${row.assignments[r.id] || ''}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `).join('')}
        </div>
      `).join('');

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Re-Examiner Schedule — ${fullExamTitle}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; background: #fff; }
    .page { padding: 4px 2px; }
    .doc-header { text-align: center; margin-bottom: 12px; line-height: 1.3; }
    .dept { font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #334155; }
    .exam-name { font-size: 15px; font-weight: 800; color: #0f172a; margin: 2px 0; }
    .shift-label { font-size: 11px; font-weight: 600; color: #475569; letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; table-layout: fixed; border: 1.5px solid #0f172a; }
    table.mb { margin-bottom: 14px; }
    th, td { border: 1px solid #475569; padding: 4px 5px; }
    thead tr { background: #f1f5f9; }
    th { font-weight: 700; font-size: 10px; text-align: center; color: #0f172a; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    th.date-col { width: 85px; }
    td.date-cell { text-align: center; font-weight: 600; color: #1e293b; white-space: nowrap; font-size: 9.5px; }
    td { text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    tr.alt { background: #f8fafc; }
    @media print {
      body { background: #fff; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`;

      setPreviewHtml(html);
    } catch (err) {
      console.error(err);
      setAlert({ show: true, title: 'Error', message: 'Failed to prepare preview.', type: 'danger' });
    } finally { setIsPrinting(false); }
  };

  const handlePrintNow = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    }
  };

  /* ── Allocate modal open ── */
  const handleAllocateClick = async () => {
    if (!examId || !reExamId || !shiftId) return;
    try {
      const teachers = await apiClient.get('/api/teachers');

      const activeTeachingStaff = Array.isArray(teachers)
        ? teachers.filter(t => t.is_teaching === 'Yes' && t.status === 'active' && isEligibleExaminer(t))
        : [];
      setAllTeachingStaff(activeTeachingStaff);

      const fullyAssignedRoomIds = new Set(
        activeRooms.filter(room => scheduleData.length > 0 && scheduleData.every(row => row.assignments[room.id])).map(r => r.id)
      );

      const assignedTeacherNames = new Set();
      scheduleData.forEach(row => {
        Object.values(row.assignments).forEach(name => { if (name) assignedTeacherNames.add(name); });
      });

      const roomsToUse = activeRooms.filter(r => !fullyAssignedRoomIds.has(r.id));
      const teachersToUse = activeTeachingStaff.filter(t => !assignedTeacherNames.has(`${t.first_name} ${t.last_name}`));

      setAvailableRooms(roomsToUse);
      setAvailableTeachers(teachersToUse);
      setSelectedRoomIds([]);
      setSelectedTeacherIds([]);
      setRoomSearch('');
      setTeacherSearch('');
      setShowAllocateForm(true);
    } catch (err) { console.error(err); }
  };

  const shuffleArr = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ── Rotation algorithm ── */
  const handleGenerate = () => {
    if (!selectedRoomIds.length || !selectedTeacherIds.length) return;

    const T = availableTeachers.filter(t => selectedTeacherIds.includes(String(t.id)));
    const R = availableRooms.filter(r => selectedRoomIds.includes(String(r.id)));
    const numDays = scheduleData.length;
    const dailyCapacity = Math.min(R.length, T.length);
    const roomsFilledDaily = R.slice(0, dailyCapacity);
    const roomsAlwaysBlank = R.slice(dailyCapacity);

    if (repetition === 'no' && T.length < numDays) {
      setAlert({
        show: true,
        title: 'Not enough teachers',
        message: `"No repetition" needs at least ${numDays} teachers — one per exam day — so nobody repeats a room. Only ${T.length} teacher(s) selected. Add more teachers or allow repetition.`,
        type: 'danger'
      });
      return;
    }

    const teacherName = (t) => `${t.first_name} ${t.last_name}`;
    const teacherRoomHistory = {};
    T.forEach(t => { teacherRoomHistory[teacherName(t)] = new Set(); });
    const teacherLoad = {};
    T.forEach(t => { teacherLoad[teacherName(t)] = 0; });

    const newScheduleData = scheduleData.map((row) => {
      const assignments = { ...row.assignments };
      const usedToday = new Set();

      const order = shuffleArr(T)
        .map(t => teacherName(t))
        .sort((a, b) => (teacherLoad[a] - teacherLoad[b]) + (Math.random() - 0.5) * 0.9);

      const roomOrder = shuffleArr(roomsFilledDaily);

      roomOrder.forEach(room => {
        let candidate = order.find(name =>
          !usedToday.has(name) && (repetition === 'yes' || !teacherRoomHistory[name].has(room.id))
        );
        if (!candidate) {
          candidate = order.find(name => !usedToday.has(name));
        }
        if (candidate) {
          assignments[room.id] = candidate;
          usedToday.add(candidate);
          teacherRoomHistory[candidate].add(room.id);
          teacherLoad[candidate]++;
        }
      });

      roomsAlwaysBlank.forEach(room => { assignments[room.id] = ''; });

      return { ...row, assignments };
    });

    setScheduleData(newScheduleData);
    setShowAllocateForm(false);

    if (roomsAlwaysBlank.length > 0) {
      setAlert({
        show: true,
        title: 'Some rooms left unassigned',
        message: `Only ${T.length} teacher(s) for ${R.length} rooms — ${roomsAlwaysBlank.length} room(s) couldn't get an examiner on any day since one teacher can't cover two rooms at once. Add more teachers to fill every room.`,
        type: 'warning'
      });
    }
  };

  const handleReset = () => {
    // Blank out all cell assignments — keep exam/shift/re-exam and grid structure intact.
    // The schedule only shows saved data again after re-selecting the filters.
    setScheduleData(prev => prev.map(row => ({ ...row, assignments: {} })));
    setPreviewHtml(null);
    setEditingCell(null);
  };

  const handleSave = async () => {
    if (!examId || !reExamId || !shiftId || scheduleData.length === 0) {
      setAlert({ show: true, title: 'Nothing to Save', message: 'Please generate a schedule first.', type: 'warning' });
      return;
    }
    setIsSaving(true);
    const rows = [];
    scheduleData.forEach(row => {
      activeRooms.forEach(room => {
        const teacher = row.assignments[room.id] || '';
        if (teacher) rows.push({ exam_date: row.date, room_id: room.id, teacher_name: teacher });
      });
    });
    try {
      await apiClient.post('/api/exam-seat-plan/examiner-schedules', { exam_id: examId, shift_id: shiftId, re_exam_id: reExamId, academic_year: activeYear, rows });
      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ show: true, title: 'Saved!', message: 'Re-examiner schedule saved successfully.', type: 'success' });
    } catch (err) {
      setAlert({ show: true, title: 'Error', message: err?.message || 'Failed to save.', type: 'danger' });
    } finally {
      setIsSaving(false);
    }
  };

  const teacherOptions = useMemo(() => {
    return allTeachingStaff.map(t => ({
      value: `${t.first_name} ${t.last_name}`,
      label: `${t.first_name} ${t.last_name} (${t.employee_code || t.id})`
    }));
  }, [allTeachingStaff]);

  return (
    <div style={{ padding: 'var(--tab-content-padding, 16px)', background: '#fff', minHeight: 'calc(100vh - 120px)' }}>
      {/* ── Toolbar ── */}
      <div className="tbl-controls" style={{ marginBottom: '16px', background: '#fff', border: 'none', padding: 0 }}>
        <div className="tbl-controls-left" style={{ gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ minWidth: 200 }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Select Exam
            </label>
            <SearchableSelect
              options={examOptions}
              value={examId}
              onChange={setExamId}
              placeholder="Select Exam Type"
            />
          </div>

          <div style={{ minWidth: 200 }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Select Re-Exam
            </label>
            <SearchableSelect
              options={reExamOptions}
              value={reExamId}
              onChange={setReExamId}
              placeholder="Select Re-Exam"
              disabled={!examId}
            />
          </div>

          <div style={{ minWidth: 200 }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Select Shift
            </label>
            <SearchableSelect
              options={shiftOptions}
              value={shiftId}
              onChange={setShiftId}
              placeholder="Select Shift"
            />
          </div>

          <Button
            variant="success"
            onClick={handleAllocateClick}
            disabled={!examId || !reExamId || !shiftId}
            style={{ height: 36, padding: '0 18px', fontWeight: 600 }}
          >
            Allocate
          </Button>
        </div>

        <div className="tbl-controls-right" style={{ gap: '8px', alignItems: 'center' }}>
          <Button
            variant="outline"
            onClick={handlePrint}
            disabled={scheduleData.length === 0 || isPrinting}
            title="Print Preview"
            style={{ height: 36, padding: '0 12px' }}
          >
            <Printer size={16} />
          </Button>
          <Button
            variant="outline"
            onClick={handleReset}
            style={{ height: 36, padding: '0 16px' }}
          >
            Reset
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            loading={isSaving}
            disabled={scheduleData.length === 0}
            style={{ height: 36, padding: '0 20px', fontWeight: 600 }}
          >
            Save
          </Button>
        </div>
      </div>

      {/* ── Allocate Modal with MultiSelect Checkbox Support ── */}
      {showAllocateForm && (
        <div
          className="photo-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowAllocateForm(false)}
        >
          <div
            className="photo-modal"
            style={{
              maxWidth: 740,
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              background: '#fff',
              borderRadius: '8px',
              overflow: 'hidden',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="photo-modal-header" style={{ padding: '14px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                Allocate Examiners & Rooms (Re-Exam)
              </h3>
              <button className="photo-modal-close" onClick={() => setShowAllocateForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
                {/* Rooms Column */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>
                      Select Rooms ({availableRooms.length} available)
                    </label>
                    <div style={{ display: 'flex', gap: 8, fontSize: '11px' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedRoomIds(availableRooms.map(r => String(r.id)))}
                        style={{ color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                      >
                        Select All
                      </button>
                      <span style={{ color: '#cbd5e1' }}>|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedRoomIds([])}
                        style={{ color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* Inline searchable checklist — avoids portal z-index conflict with modal */}
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden' }}>
                    <div style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', background: '#fff' }}>
                      <input
                        type="text"
                        placeholder="Search rooms..."
                        value={roomSearch}
                        onChange={e => setRoomSearch(e.target.value)}
                        style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 4, padding: '4px 8px', fontSize: '12px', outline: 'none', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                      {availableRooms
                        .filter(r => formatRoomLabel(r.room_no).toLowerCase().includes(roomSearch.toLowerCase()))
                        .map(r => {
                          const isSel = selectedRoomIds.includes(String(r.id));
                          return (
                            <div
                              key={r.id}
                              onClick={() => setSelectedRoomIds(prev =>
                                isSel ? prev.filter(id => id !== String(r.id)) : [...prev, String(r.id)]
                              )}
                              style={{ padding: '7px 12px', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, background: isSel ? '#eff6ff' : '#fff', borderBottom: '1px solid #f8fafc' }}
                              onMouseEnter={e => { if (!isSel) e.currentTarget.style.background = '#f8fafc'; }}
                              onMouseLeave={e => { e.currentTarget.style.background = isSel ? '#eff6ff' : '#fff'; }}
                            >
                              <div style={{ width: 15, height: 15, flexShrink: 0, border: '1.5px solid', borderColor: isSel ? '#2563eb' : '#cbd5e1', borderRadius: 3, background: isSel ? '#2563eb' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {isSel && <span style={{ color: '#fff', fontSize: 10, fontWeight: 900, lineHeight: 1 }}>✓</span>}
                              </div>
                              <span style={{ color: isSel ? '#1d4ed8' : '#334155', fontWeight: isSel ? 600 : 400 }}>{formatRoomLabel(r.room_no)}</span>
                            </div>
                          );
                        })}
                      {availableRooms.filter(r => formatRoomLabel(r.room_no).toLowerCase().includes(roomSearch.toLowerCase())).length === 0 && (
                        <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8', fontSize: '12px' }}>No rooms found</div>
                      )}
                    </div>
                    <div style={{ padding: '5px 12px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b' }}>
                      {selectedRoomIds.length} of {availableRooms.length} selected
                    </div>
                  </div>
                </div>

                {/* Teachers Column */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>
                      Select Teachers ({availableTeachers.length} available)
                    </label>
                    <div style={{ display: 'flex', gap: 8, fontSize: '11px' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherIds(availableTeachers.map(t => String(t.id)))}
                        style={{ color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 600 }}
                      >
                        Select All
                      </button>
                      <span style={{ color: '#cbd5e1' }}>|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherIds([])}
                        style={{ color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* Inline searchable checklist — avoids portal z-index conflict with modal */}
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden' }}>
                    <div style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', background: '#fff' }}>
                      <input
                        type="text"
                        placeholder="Search teachers..."
                        value={teacherSearch}
                        onChange={e => setTeacherSearch(e.target.value)}
                        style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 4, padding: '4px 8px', fontSize: '12px', outline: 'none', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                      {availableTeachers
                        .filter(t => `${t.first_name} ${t.last_name}`.toLowerCase().includes(teacherSearch.toLowerCase()))
                        .map(t => {
                          const isSel = selectedTeacherIds.includes(String(t.id));
                          return (
                            <div
                              key={t.id}
                              onClick={() => setSelectedTeacherIds(prev =>
                                isSel ? prev.filter(id => id !== String(t.id)) : [...prev, String(t.id)]
                              )}
                              style={{ padding: '7px 12px', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, background: isSel ? '#eff6ff' : '#fff', borderBottom: '1px solid #f8fafc' }}
                              onMouseEnter={e => { if (!isSel) e.currentTarget.style.background = '#f8fafc'; }}
                              onMouseLeave={e => { e.currentTarget.style.background = isSel ? '#eff6ff' : '#fff'; }}
                            >
                              <div style={{ width: 15, height: 15, flexShrink: 0, border: '1.5px solid', borderColor: isSel ? '#2563eb' : '#cbd5e1', borderRadius: 3, background: isSel ? '#2563eb' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {isSel && <span style={{ color: '#fff', fontSize: 10, fontWeight: 900, lineHeight: 1 }}>✓</span>}
                              </div>
                              <span style={{ color: isSel ? '#1d4ed8' : '#334155', fontWeight: isSel ? 600 : 400 }}>{t.first_name} {t.last_name}</span>
                            </div>
                          );
                        })}
                      {availableTeachers.filter(t => `${t.first_name} ${t.last_name}`.toLowerCase().includes(teacherSearch.toLowerCase())).length === 0 && (
                        <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8', fontSize: '12px' }}>No teachers found</div>
                      )}
                    </div>
                    <div style={{ padding: '5px 12px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', fontSize: '11px', color: '#64748b' }}>
                      {selectedTeacherIds.length} of {availableTeachers.length} selected
                    </div>
                  </div>
                </div>
              </div>

              {/* Repetition Choice as Radio Group */}
              <div style={{ marginTop: '16px', padding: '12px 16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                    Allow Room Repetition?
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    {repetition === 'no'
                      ? 'Teachers will never be assigned to the same room twice across the whole exam.'
                      : 'Teachers may repeat rooms on different days if needed.'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '13px', fontWeight: 500, cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="repetition_re"
                      value="no"
                      checked={repetition === 'no'}
                      onChange={() => setRepetition('no')}
                    />
                    No (Recommended)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '13px', fontWeight: 500, cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="repetition_re"
                      value="yes"
                      checked={repetition === 'yes'}
                      onChange={() => setRepetition('yes')}
                    />
                    Yes
                  </label>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div style={{ padding: '12px 20px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: 10, flexShrink: 0 }}>
              <Button variant="outline" onClick={() => setShowAllocateForm(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleGenerate}
                disabled={selectedRoomIds.length === 0 || selectedTeacherIds.length === 0}
              >
                Generate Schedule
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Schedule Table with Dual-Axis Sticky Headers ── */}
      <div style={{ marginTop: '12px' }}>
        {isLoading ? (
          <div style={{ minHeight: 350, border: '1.5px dashed #e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Spinner size="lg" text="Loading re-exam schedule matrix…" />
          </div>
        ) : scheduleData.length > 0 ? (
          <>
            <div
              className="data-table-wrap"
              style={{
                maxHeight: 'calc(100vh - 280px)',
                overflow: 'auto',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
              }}
            >
              <table className="data-table" style={{ tableLayout: 'auto', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
                <thead>
                  <tr>
                    {/* Top-Left Sticky Corner Header */}
                    <th
                      style={{
                        textAlign: 'center',
                        width: '160px',
                        minWidth: '160px',
                        position: 'sticky',
                        top: 0,
                        left: 0,
                        zIndex: 40,
                        background: '#f1f5f9',
                        borderRight: '2px solid #cbd5e1',
                        borderBottom: '2px solid #cbd5e1',
                        boxShadow: '2px 2px 2px rgba(0,0,0,0.04)',
                      }}
                    >
                      DATE
                    </th>
                    {/* Top Sticky Room Headers */}
                    {activeRooms.map(r => (
                      <th
                        key={r.id}
                        style={{
                          textAlign: 'center',
                          minWidth: '200px',
                          position: 'sticky',
                          top: 0,
                          zIndex: 30,
                          background: '#f8fafc',
                          borderBottom: '2px solid #cbd5e1',
                          boxShadow: '0 2px 2px rgba(0,0,0,0.03)',
                        }}
                      >
                        {formatRoomLabel(r.room_no).toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {scheduleData.map((row, idx) => (
                    <tr key={idx}>
                      {/* Left Sticky Date Column */}
                      <td
                        style={{
                          textAlign: 'center',
                          fontWeight: 600,
                          position: 'sticky',
                          left: 0,
                          zIndex: 20,
                          background: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                          borderRight: '2px solid #cbd5e1',
                          boxShadow: '2px 0 2px rgba(0,0,0,0.03)',
                        }}
                      >
                        {formatDate(row.date, schoolInfo)}
                      </td>
                      {/* Room Invigilator Assignment Cells (Interactive) */}
                      {activeRooms.map(r => {
                        const assignedTeacher = row.assignments[r.id] || '';
                        const isEditingThis =
                          editingCell && editingCell.date === row.date && editingCell.roomId === r.id;

                        return (
                          <td
                            key={r.id}
                            style={{
                              textAlign: 'center',
                              minWidth: '200px',
                              position: 'relative',
                              padding: '8px 12px',
                              background: isEditingThis ? '#f0f9ff' : undefined,
                            }}
                          >
                            {isEditingThis ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <div style={{ flex: 1, minWidth: 140 }}>
                                  <SearchableSelect
                                    options={teacherOptions}
                                    value={assignedTeacher}
                                    onChange={(val) => handleCellTeacherChange(row.date, r.id, val)}
                                    placeholder="Assign teacher"
                                    menuPortalTarget={document.body}
                                  />
                                </div>
                                {assignedTeacher && (
                                  <button
                                    type="button"
                                    onClick={() => handleCellTeacherChange(row.date, r.id, '')}
                                    title="Clear Assignment"
                                    style={{
                                      padding: '6px',
                                      background: '#fee2e2',
                                      border: 'none',
                                      borderRadius: 4,
                                      color: '#ef4444',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <UserX size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditingCell(null)}
                                  title="Close"
                                  style={{
                                    padding: '6px',
                                    background: '#f1f5f9',
                                    border: 'none',
                                    borderRadius: 4,
                                    color: '#64748b',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <div
                                onClick={() => setEditingCell({ date: row.date, roomId: r.id })}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 6,
                                  cursor: 'pointer',
                                  padding: '4px 8px',
                                  borderRadius: 4,
                                  transition: 'background 0.15s ease',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                                title="Click to edit or reassign teacher"
                              >
                                {assignedTeacher ? (
                                  <>
                                    <span style={{ fontWeight: 500, color: '#0f172a' }}>{assignedTeacher}</span>
                                    <Edit3 size={12} color="#94a3b8" />
                                  </>
                                ) : (
                                  <span style={{ color: '#94a3b8', fontSize: '12px', fontStyle: 'italic' }}>
                                    + Assign
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </>
        ) : (
          <div style={{ minHeight: 350, border: '1.5px dashed #e2e8f0', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#64748b' }}>
            <Play size={44} color="#cbd5e1" style={{ marginBottom: 8 }} />
            <p style={{ color: '#94a3b8', margin: 0, fontSize: '13px' }}>
              Select <strong>Exam</strong>, <strong>Re-Exam</strong> and <strong>Shift</strong>, then click <strong>Allocate</strong> to generate or edit the schedule matrix.
            </p>
          </div>
        )}
      </div>

      <AlertModal {...alert} onClose={() => setAlert(p => ({ ...p, show: false }))} />

      {/* ── Full-page Print Preview Overlay (matches Marksheet style) ── */}
      {previewHtml && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          display: 'flex', flexDirection: 'column',
          background: '#1e293b',
        }}>
          {/* Header bar */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 20px',
            background: '#0f172a',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            flexShrink: 0,
          }}>
            {/* Left: close + title */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#fff' }}>
              <div
                onClick={() => setPreviewHtml(null)}
                title="Close preview"
                style={{
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.1)',
                }}
              >
                <X size={16} />
              </div>
              <span style={{ fontWeight: 600, fontSize: 15 }}>
                {examOptions.find(o => o.value === examId)?.label || 'Re-Examiner Schedule'}
                {reExamOptions.find(o => o.value === reExamId) ? ` — ${reExamOptions.find(o => o.value === reExamId).label}` : ''}
                {shiftOptions.find(o => o.value === shiftId) ? ` — ${shiftOptions.find(o => o.value === shiftId).label}` : ''}
                {' — RE-EXAMINER SCHEDULE'}
              </span>
            </div>
            {/* Right: Print Now */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={handlePrintNow}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '7px 16px', borderRadius: 6, border: 'none',
                  background: '#0ea5e9', color: '#fff', fontWeight: 600, fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <Printer size={14} /> Print Now
              </button>
            </div>
          </div>
          {/* Iframe viewport */}
          <div style={{ flex: 1, background: '#334155', overflow: 'hidden' }}>
            <iframe
              ref={iframeRef}
              srcDoc={previewHtml}
              style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
              title="Re-Examiner Schedule Preview"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReExaminerSetupTab;
