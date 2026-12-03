// src/pages/ExaminationManagement/ExamAttendance/ExamAttendanceTab.jsx
import React, { useEffect, useState, useMemo } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import NepaliDate from 'nepali-date-converter';
import apiClient from '@/utils/apiClient';
import './ExamAttendance.css';

const ExamAttendanceTab = () => {
  const [examOptions, setExamOptions] = useState([]);
  const [examDates, setExamDates] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [roomOptions, setRoomOptions] = useState([]);

  const [selectedExam, setSelectedExam] = useState('');
  const [selectedExamDate, setSelectedExamDate] = useState('');
  const [selectedShift, setSelectedShift] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');

  const [studentRows, setStudentRows] = useState([]);
  const [fetching, setFetching] = useState(false); // loading student rows
  const [saving, setSaving]   = useState(false);   // saving attendance
  const [modal, setModal] = useState({
    show: false,
    title: '',
    message: '',
    type: 'success',
    showCancel: false,
    confirmText: 'Okay',
    cancelText: 'Cancel',
    onConfirm: null,
    onClose: null
  });

  // Conversion helper: AD to BS
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch (e) { return ''; }
  };

  // Conversion helper: BS to AD
  const bsToAd = (bsStr) => {
    if (!bsStr) return '';
    try {
      const nd = new NepaliDate(bsStr);
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
    } catch (e) { return ''; }
  };

  // Fetch Exam Types and Shifts
  useEffect(() => {
    (async () => {
      try {
        const [exams, shifts] = await Promise.all([
          apiClient.get('/api/exam-types'),
          apiClient.get('/api/exam-shifts')
        ]);

        setExamOptions(
          exams.map(e => ({
            value: e.id.toString(),
            label: e.display_name || e.name || e.exam_name
          }))
        );

        setShiftOptions(
          shifts.map(s => ({
            value: s.id.toString(),
            label: s.name
          }))
        );
      } catch (err) {
        console.error('Failed to load exams and shifts', err);
      }
    })();
  }, []);

  // Generate all dates between start and end (AD strings), excluding holidays
  const generateDateRange = (startAd, endAd, holidayAds) => {
    const dates = [];
    const start = new Date(startAd);
    const end = new Date(endAd);
    const holidaySet = new Set((holidayAds || []).map(h => h ? h.slice(0, 10) : null).filter(Boolean));
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const adStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!holidaySet.has(adStr)) {
        dates.push(adStr);
      }
    }
    return dates;
  };

  // Fetch Exam Dates when Exam is selected (from exam-period-config)
  useEffect(() => {
    if (!selectedExam) {
      setExamDates([]);
      setSelectedExamDate('');
      return;
    }

    (async () => {
      try {
        const config = await apiClient.get(`/api/exam-period-config?exam_id=${selectedExam}`);

        if (config && config.start_date && config.end_date) {
          const allDates = generateDateRange(config.start_date, config.end_date, config.holidays || []);
          setExamDates(
            allDates.map(adDate => {
              const bsDate = adToBs(adDate);
              return { value: bsDate, label: bsDate };
            }).filter(d => d.value)
          );
        } else {
          setExamDates([]);
        }
        setSelectedExamDate('');
      } catch (err) {
        console.error('Failed to load exam dates - Error:', err);
        setExamDates([]);
      }
    })();
  }, [selectedExam]);

  // Fetch Rooms when Exam and Shift are selected
  useEffect(() => {
    if (!selectedExam || !selectedShift) {
      setRoomOptions([]);
      setSelectedRoom('');
      return;
    }

    (async () => {
      try {
        const rooms = await apiClient.get(`/api/exam-seat-plan/exam-rooms-full?exam_id=${selectedExam}&shift_id=${selectedShift}`);
        setRoomOptions(
          rooms.map(r => ({
            value: r.id.toString(),
            label: r.room_no || `Room ${r.id}`
          }))
        );
      } catch (err) {
        console.error('Failed to load rooms', err);
      }
    })();
  }, [selectedExam, selectedShift]);

  // Fetch allocated students + any previously saved attendance when selections change
  useEffect(() => {
    if (!selectedRoom) {
      setStudentRows([]);
      return;
    }

    (async () => {
      setFetching(true);
      try {
        const adDate = selectedExamDate ? bsToAd(selectedExamDate) : null;
        const savedPromise = adDate
          ? apiClient.get(`/api/exam-attendance?exam_id=${selectedExam}&exam_date=${adDate}&shift_id=${selectedShift}&room_id=${selectedRoom}`).catch(() => [])
          : Promise.resolve([]);

        const [allocation, allStudents, savedRows] = await Promise.all([
          apiClient.get(`/api/exam-seat-plan/exam-room-allocations?room_id=${selectedRoom}`),
          apiClient.get('/api/students'),
          savedPromise,
        ]);

        // Build a lookup map of saved statuses keyed by student_id
        const savedMap = {};
        if (Array.isArray(savedRows)) {
          savedRows.forEach(r => { savedMap[String(r.student_id)] = r.status; });
        }

        const rows = [];
        let sn = 1;
        Object.values(allocation).forEach(seat => {
          if (!seat.student_id) return;
          const student = allStudents.find(s => String(s.id) === String(seat.student_id));
          if (student) {
            let classSection = '—';
            const className   = student.class_name || student.class || '—';
            const sectionName = student.section_name || student.section || '';
            if (className && className !== '—') {
              classSection = sectionName ? `${className}-${sectionName}` : className;
            }
            rows.push({
              student_id:   student.id,
              symbol_no:    student.symbol_no || student.exam_symbol || '—',
              student_name: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
              class_section: classSection,
              // Use saved status if exists, otherwise default to Present
              attendance: savedMap[String(student.id)] || 'P',
              sn: sn++,
            });
          }
        });

        setStudentRows(rows);
      } catch (err) {
        console.error('Error loading students:', err);
        setModal({
          show: true,
          title: 'Error',
          message: 'Failed to load students for this room.',
          type: 'error',
          showCancel: false
        });
      } finally {
        setFetching(false);
      }
    })();
  }, [selectedRoom, selectedExamDate, selectedExam, selectedShift]);

  const handleAttendanceChange = (studentId, value) => {
    setStudentRows(prev =>
      prev.map(r =>
        r.student_id === studentId ? { ...r, attendance: value } : r
      )
    );
  };

  const handleSave = async () => {
    if (!selectedExam || !selectedExamDate || !selectedShift || !selectedRoom) {
      setModal({
        show: true,
        title: 'Selection Required',
        message: 'Please select Exam, Exam Date, Shift, and Room.',
        type: 'warning',
        showCancel: false
      });
      return;
    }
    if (studentRows.length === 0) {
      setModal({
        show: true,
        title: 'No Students',
        message: 'No students to save.',
        type: 'warning',
        showCancel: false
      });
      return;
    }

    const adDate = bsToAd(selectedExamDate);
    if (!adDate) {
      setModal({
        show: true,
        title: 'Invalid Date',
        message: 'Invalid exam date. Please re-select the date.',
        type: 'error',
        showCancel: false
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        exam_id:  Number(selectedExam),
        exam_date: adDate,
        shift_id: Number(selectedShift),
        room_id:  Number(selectedRoom),
        records:  studentRows.map(r => ({
          student_id: r.student_id,
          attendance: r.attendance || 'P',
        })),
      };

      await apiClient.post('/api/exam-attendance', payload);

      setModal({
        show: true,
        title: 'Success',
        message: 'Attendance saved successfully!',
        type: 'success',
        showCancel: false
      });
    } catch (err) {
      setModal({
        show: true,
        title: 'Error',
        message: err?.message || 'Failed to save attendance.',
        type: 'error',
        showCancel: false
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (studentRows.length === 0) {
      setModal({
        show: true,
        title: 'Info',
        message: 'No student attendance records loaded to reset.',
        type: 'info',
        showCancel: false
      });
      return;
    }
    setModal({
      show: true,
      title: 'Reset Confirmation',
      message: 'Are you sure you want to reset all attendance values to Present?',
      type: 'warning',
      showCancel: true,
      confirmText: 'Reset',
      cancelText: 'Cancel',
      onConfirm: () => {
        setStudentRows(prev => prev.map(r => ({ ...r, attendance: 'P' })));
        setModal({ show: false, title: '', message: '', type: 'success' });
      },
      onClose: () => setModal({ show: false, title: '', message: '', type: 'success' })
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0', height: '100%' }}>
      {/* Filter Controls Section */}
      <div className="ea-controls" style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '14px', flex: 1, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="ea-field" style={{ minWidth: 280 }}>
            <label>Exam Type</label>
            <SearchableSelect
              options={examOptions}
              value={selectedExam}
              onChange={setSelectedExam}
              placeholder="Select Exam Type"
            />
          </div>

          <div className="ea-field" style={{ minWidth: 200 }}>
            <label>Shift</label>
            <SearchableSelect
              options={shiftOptions}
              value={selectedShift}
              onChange={setSelectedShift}
              placeholder="Select Shift"
              disabled={!selectedExam}
            />
          </div>

          <div className="ea-field" style={{ minWidth: 200 }}>
            <label>Room No.</label>
            <SearchableSelect
              options={roomOptions}
              value={selectedRoom}
              onChange={setSelectedRoom}
              placeholder="Select Room No."
              disabled={!selectedShift}
            />
          </div>

          <div className="ea-field" style={{ minWidth: 200 }}>
            <label>Exam Date</label>
            <SearchableSelect
              options={examDates}
              value={selectedExamDate}
              onChange={setSelectedExamDate}
              placeholder="Select Exam Date"
              disabled={!selectedExam}
            />
          </div>
        </div>

        {/* Action Buttons - inline with dropdowns */}
        <div className="ea-row-2-actions" style={{ marginBottom: '0' }}>
          <button type="button" className="btn-reset" onClick={handleReset} disabled={fetching || saving}>
            Reset
          </button>
          <button type="button" className="btn-save" onClick={handleSave} disabled={saving || !selectedExamDate || !selectedRoom || studentRows.length === 0}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Table - Header always visible, placeholder row when empty */}
      <div className="data-table-wrap" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div className="data-table-container" style={{ height: '100%', overflowY: 'auto' }}>
          <table className="data-table">
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f8fafc' }}>
              <tr>
                <th style={{ width: 80 }}>S.NO</th>
                <th style={{ width: 120 }}>STUDENT ID</th>
                <th style={{ width: 130 }}>SYMBOL NO.</th>
                <th>NAME</th>
                <th style={{ width: 140 }}>CLASS-SEC</th>
                <th style={{ width: 180, textAlign: 'center' }}>ATTENDANCE</th>
              </tr>
            </thead>
            <tbody>
              {studentRows.length > 0 ? (
                studentRows.map((row, idx) => (
                  <tr key={row.student_id}>
                    <td>{row.sn}</td>
                    <td>{row.student_id}</td>
                    <td>{row.symbol_no}</td>
                    <td>{row.student_name}</td>
                    <td>{row.class_section}</td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '18px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 600, color: '#16a34a', fontSize: '13px' }}>
                          <input
                            type="radio"
                            name={`attendance-${row.student_id}`}
                            value="P"
                            checked={row.attendance === 'P'}
                            onChange={() => handleAttendanceChange(row.student_id, 'P')}
                            style={{ accentColor: '#16a34a', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          P
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 600, color: '#dc2626', fontSize: '13px' }}>
                          <input
                            type="radio"
                            name={`attendance-${row.student_id}`}
                            value="A"
                            checked={row.attendance === 'A'}
                            onChange={() => handleAttendanceChange(row.student_id, 'A')}
                            style={{ accentColor: '#dc2626', width: '15px', height: '15px', cursor: 'pointer' }}
                          />
                          A
                        </label>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '60px 24px', color: '#94a3b8', background: '#fff' }}>
                    Select Exam Type, Shift, and Room to view allocated students.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Alert Modal */}
      {modal.show && (
        <AlertModal
          show={modal.show}
          title={modal.title}
          message={modal.message}
          type={modal.type}
          showCancel={modal.showCancel}
          confirmText={modal.confirmText || 'Okay'}
          cancelText={modal.cancelText || 'Cancel'}
          onConfirm={modal.onConfirm}
          onClose={modal.onClose || (() => setModal({ ...modal, show: false }))}
        />
      )}
    </div>
  );
};

export default ExamAttendanceTab;
