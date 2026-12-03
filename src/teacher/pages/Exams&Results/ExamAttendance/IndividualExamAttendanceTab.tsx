import React, { useEffect, useState } from 'react';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import { TableSpinner } from '@/components/ui/Spinner';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../context/TeacherContext';
import { useSchedule } from '../../../../context/ScheduleContext';
import NepaliDate from 'nepali-date-converter';
import '../../../../pages/ExaminationManagement/ExamAttendance/ExamAttendance.css';

const IndividualExamAttendanceTab: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [examOptions, setExamOptions] = useState<any[]>([]);
  const [examDates, setExamDates] = useState<any[]>([]);
  const [shiftOptions, setShiftOptions] = useState<any[]>([]);
  const [roomOptions, setRoomOptions] = useState<any[]>([]);

  const [selectedExam, setSelectedExam] = useState('');
  const [selectedExamDate, setSelectedExamDate] = useState('');
  const [selectedShift, setSelectedShift] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');

  const [studentRows, setStudentRows] = useState<any[]>([]);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, title: '', message: '', type: 'success' });

  const authH = () => ({ Authorization: `Bearer ${token}` });

  const adToBs = (adStr: string) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch { return ''; }
  };

  const bsToAd = (bsStr: string) => {
    if (!bsStr) return '';
    try {
      const nd = new NepaliDate(bsStr);
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, '0')}-${String(ad.date).padStart(2, '0')}`;
    } catch { return ''; }
  };

  const generateDateRange = (startAd: string, endAd: string, holidayAds: string[]) => {
    const dates: string[] = [];
    const start = new Date(startAd);
    const end = new Date(endAd);
    const holidaySet = new Set((holidayAds || []).map(h => h ? h.slice(0, 10) : null).filter(Boolean));
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const adStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!holidaySet.has(adStr)) dates.push(adStr);
    }
    return dates;
  };

  // Load exam types and shifts
  useEffect(() => {
    (async () => {
      try {
        const [examRes, shiftsRes] = await Promise.all([
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ''}`, { headers: authH() }),
          fetch(`${API_URL}/api/exam-shifts`, { headers: authH() })
        ]);
        if (examRes.ok) {
          const exams = await examRes.json();
          setExamOptions(exams.map((e: any) => ({ value: e.id.toString(), label: e.display_name || e.name || e.exam_name })));
        }
        if (shiftsRes.ok) {
          const shifts = await shiftsRes.json();
          setShiftOptions(shifts.map((s: any) => ({ value: s.id.toString(), label: s.name })));
        }
      } catch (err) { console.error('Failed to load exam/shifts', err); }
    })();
  }, [token, activeYear]);

  // Fetch exam dates when exam selected
  useEffect(() => {
    if (!selectedExam) { setExamDates([]); setSelectedExamDate(''); return; }
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/exam-period-config?exam_id=${selectedExam}`, { headers: authH() });
        if (res.ok) {
          const config = await res.json();
          if (config?.start_date && config?.end_date) {
            const allDates = generateDateRange(config.start_date, config.end_date, config.holidays || []);
            setExamDates(allDates.map(adDate => {
              const bsDate = adToBs(adDate);
              return { value: bsDate, label: bsDate };
            }).filter(d => d.value));
          } else setExamDates([]);
          setSelectedExamDate('');
        }
      } catch (err) { console.error('Failed to load exam dates', err); }
    })();
  }, [selectedExam]);

  // Fetch rooms when exam + shift selected
  useEffect(() => {
    if (!selectedExam || !selectedShift) { setRoomOptions([]); setSelectedRoom(''); return; }
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/exam-seat-plan/exam-rooms-full?exam_id=${selectedExam}&shift_id=${selectedShift}`, { headers: authH() });
        if (res.ok) {
          const rooms = await res.json();
          setRoomOptions(rooms.map((r: any) => ({ value: r.id.toString(), label: r.room_no || `Room ${r.id}` })));
        }
      } catch (err) { console.error('Failed to load rooms', err); }
    })();
  }, [selectedExam, selectedShift]);

  // Fetch students when room selected
  useEffect(() => {
    if (!selectedRoom) { setStudentRows([]); return; }
    (async () => {
      setFetching(true);
      try {
        const adDate = selectedExamDate ? bsToAd(selectedExamDate) : null;
        const savedFetch = adDate
          ? fetch(`${API_URL}/api/exam-attendance?exam_id=${selectedExam}&exam_date=${adDate}&shift_id=${selectedShift}&room_id=${selectedRoom}`, { headers: authH() })
          : Promise.resolve(null);

        const [allocRes, studentsRes, savedRes] = await Promise.all([
          fetch(`${API_URL}/api/exam-seat-plan/exam-room-allocations?room_id=${selectedRoom}`, { headers: authH() }),
          fetch(`${API_URL}/api/students`, { headers: authH() }),
          savedFetch,
        ]);

        if (!allocRes.ok || !studentsRes.ok) throw new Error('Failed to fetch data');

        const allocation = await allocRes.json();
        const allStudents = await studentsRes.json();

        const savedMap: Record<string, string> = {};
        if (savedRes && (savedRes as Response).ok) {
          const savedRows = await (savedRes as Response).json();
          savedRows.forEach((r: any) => { savedMap[String(r.student_id)] = r.status; });
        }

        const rows: any[] = [];
        let sn = 1;
        Object.values(allocation).forEach((seat: any) => {
          if (!seat.student_id) return;
          const student = allStudents.find((s: any) => String(s.id) === String(seat.student_id));
          if (student) {
            rows.push({
              student_id: student.id,
              symbol_no: student.symbol_no || '—',
              student_name: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
              class_section: student.class_name ? `${student.class_name}${student.section_name ? '-' + student.section_name : ''}` : '—',
              attendance: savedMap[String(student.id)] || 'P',
              sn: sn++,
            });
          }
        });
        setStudentRows(rows);
      } catch (err) {
        console.error('Error loading students:', err);
        setModal({ show: true, title: 'Error', message: 'Failed to load students for this room.', type: 'error' });
      } finally { setFetching(false); }
    })();
  }, [selectedRoom, selectedExamDate, selectedExam, selectedShift]);

  const handleAttendanceChange = (studentId: number, value: string) => {
    setStudentRows(prev => prev.map(r => r.student_id === studentId ? { ...r, attendance: value } : r));
  };

  const handleSave = async () => {
    if (!selectedExam || !selectedExamDate || !selectedShift || !selectedRoom) {
      setModal({ show: true, title: 'Selection Required', message: 'Please select Exam, Exam Date, Shift, and Room.', type: 'warning' });
      return;
    }
    if (studentRows.length === 0) {
      setModal({ show: true, title: 'No Students', message: 'No students to save.', type: 'warning' });
      return;
    }
    const adDate = bsToAd(selectedExamDate);
    if (!adDate) { setModal({ show: true, title: 'Invalid Date', message: 'Invalid exam date.', type: 'error' }); return; }

    setSaving(true);
    try {
      const payload = {
        exam_id: Number(selectedExam),
        exam_date: adDate,
        shift_id: Number(selectedShift),
        room_id: Number(selectedRoom),
        records: studentRows.map(r => ({ student_id: r.student_id, attendance: r.attendance || 'P' })),
      };
      const res = await fetch(`${API_URL}/api/exam-attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authH() },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setModal({ show: true, title: 'Success', message: 'Attendance saved successfully!', type: 'success' });
      } else {
        const err = await res.json().catch(() => ({}));
        setModal({ show: true, title: 'Error', message: err.error || 'Failed to save.', type: 'error' });
      }
    } catch (err) {
      setModal({ show: true, title: 'Error', message: 'Network error while saving attendance.', type: 'error' });
    } finally { setSaving(false); }
  };

  const handleReset = () => {
    setStudentRows(prev => prev.map(r => ({ ...r, attendance: 'P' })));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0', height: '100%' }}>
      <div className="ea-controls" style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '14px', flex: 1, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="ea-field" style={{ minWidth: 260 }}>
            <label>Exam Type</label>
            <SearchableSelect options={examOptions} value={selectedExam} onChange={setSelectedExam} placeholder="Select Exam Type" />
          </div>
          <div className="ea-field" style={{ minWidth: 180 }}>
            <label>Shift</label>
            <SearchableSelect options={shiftOptions} value={selectedShift} onChange={setSelectedShift} placeholder="Select Shift" disabled={!selectedExam} />
          </div>
          <div className="ea-field" style={{ minWidth: 180 }}>
            <label>Room No.</label>
            <SearchableSelect options={roomOptions} value={selectedRoom} onChange={setSelectedRoom} placeholder="Select Room" disabled={!selectedShift} />
          </div>
          <div className="ea-field" style={{ minWidth: 180 }}>
            <label>Exam Date</label>
            <SearchableSelect options={examDates} value={selectedExamDate} onChange={setSelectedExamDate} placeholder="Select Date" disabled={!selectedExam} />
          </div>
        </div>
        <div className="ea-row-2-actions" style={{ marginBottom: '0' }}>
          <button type="button" className="btn-reset" onClick={handleReset} disabled={fetching || saving}>Reset</button>
          <button type="button" className="btn-save" onClick={handleSave} disabled={saving || !selectedExamDate || !selectedRoom || studentRows.length === 0}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      <div className="data-table-wrap" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div className="data-table-container" style={{ height: '100%', overflowY: 'auto' }}>
          <table className="data-table">
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f8fafc' }}>
              <tr>
                <th style={{ width: 60 }}>S.NO</th>
                <th style={{ width: 120 }}>STUDENT ID</th>
                <th style={{ width: 130 }}>SYMBOL NO.</th>
                <th>NAME</th>
                <th style={{ width: 140 }}>CLASS-SEC</th>
                <th style={{ width: 180, textAlign: 'center' }}>ATTENDANCE</th>
              </tr>
            </thead>
            <tbody>
              {fetching ? (
                <TableSpinner colSpan={6} text="Loading students..." />
              ) : studentRows.length > 0 ? (
                studentRows.map((row) => (
                  <tr key={row.student_id}>
                    <td>{row.sn}</td>
                    <td>{row.student_id}</td>
                    <td>{row.symbol_no}</td>
                    <td>{row.student_name}</td>
                    <td>{row.class_section}</td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '18px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 600, color: '#16a34a', fontSize: '13px' }}>
                          <input type="radio" name={`att-${row.student_id}`} value="P" checked={row.attendance === 'P'} onChange={() => handleAttendanceChange(row.student_id, 'P')} style={{ accentColor: '#16a34a', width: '15px', height: '15px' }} />
                          P
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 600, color: '#dc2626', fontSize: '13px' }}>
                          <input type="radio" name={`att-${row.student_id}`} value="A" checked={row.attendance === 'A'} onChange={() => handleAttendanceChange(row.student_id, 'A')} style={{ accentColor: '#dc2626', width: '15px', height: '15px' }} />
                          A
                        </label>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '60px', color: '#94a3b8' }}>Select Exam Type, Shift, and Room to view students.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AlertModal show={modal.show} title={modal.title} message={modal.message} type={modal.type} onClose={() => setModal(m => ({ ...m, show: false }))} />
    </div>
  );
};

export default IndividualExamAttendanceTab;
