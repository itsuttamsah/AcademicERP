import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Save,
  AlertTriangle,
  CheckCircle,
  Users,
  Calendar,
  SlidersHorizontal,
  BookOpen,
  Clock,
  ChevronUp,
  ChevronDown,
  Search,
  Lock,
  Inbox,
  AlertCircle,
  UserX,
} from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import NepaliDate from "nepali-date-converter";
import {
  MobilePageHeader,
  MobileSelect,
  MobileSearchInput,
  MobileButton,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface StudentRow {
  student_id: number;
  sn: number;
  student_name: string;
  symbol_no: string;
  class_section: string;
  gender: string;
  photo: string;
  attendance: "P" | "A";
}

interface TeacherDuty {
  shift_id: string;
  shift_name: string;
  room_id: string;
  room_no: string;
  exam_date_ad: string;
  exam_date_bs: string;
}

const normalizeName = (value?: string) =>
  (value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const RoomWiseAttendance: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  /* Teacher Profile */
  const [teacherName, setTeacherName] = useState("");

  /* drop-downs */
  const [exams, setExams] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [allTeacherDuties, setAllTeacherDuties] = useState<TeacherDuty[]>([]);
  const [dates, setDates] = useState<{ value: string; label: string }[]>([]);

  /* selections */
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedShift, setSelectedShift] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  /* header accordion state */
  const [headerExpanded, setHeaderExpanded] = useState(true);

  /* data list */
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingDuties, setLoadingDuties] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [saveMsg, setSaveMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const authH = () => ({ Authorization: `Bearer ${token}` });

  /* Today's Nepali Date */
  const todayBs = useMemo(() => {
    try {
      const nd = new NepaliDate(new Date());
      return nd.format("YYYY-MM-DD");
    } catch {
      return "";
    }
  }, []);

  /* date converters */
  const adToBs = (adStr: string) => {
    if (!adStr) return "";
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return "";
      const nd = new NepaliDate(date);
      return nd.format("YYYY-MM-DD");
    } catch {
      return "";
    }
  };

  const bsToAd = (bsStr: string) => {
    if (!bsStr) return "";
    try {
      const nd = new NepaliDate(bsStr.replace(/\//g, "-"));
      const ad = nd.getAD();
      return `${ad.year}-${String(ad.month + 1).padStart(2, "0")}-${String(ad.date).padStart(2, "0")}`;
    } catch {
      return "";
    }
  };

  const generateDateRange = (startAd: string, endAd: string, holidayAds: string[]) => {
    const res: string[] = [];
    const start = new Date(startAd);
    const end = new Date(endAd);
    const holidaySet = new Set(
      (holidayAds || []).map((h) => (h ? h.slice(0, 10) : null)).filter(Boolean)
    );
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const adStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      if (!holidaySet.has(adStr)) res.push(adStr);
    }
    return res;
  };

  /* 1. Fetch teacher's name */
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/me`, { headers: authH() })
      .then(async (res) => {
        if (res.ok) {
          const teacher = await res.json();
          const fullName =
            [teacher?.first_name, teacher?.last_name].filter(Boolean).join(" ").trim() ||
            teacher?.displayName ||
            teacher?.username ||
            "";
          setTeacherName(fullName);
        }
      })
      .catch((err) => console.error("Failed to load teacher profile", err));
  }, [token]);

  /* 2. Load Exams */
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, { headers: authH() })
      .then(async (res) => {
        if (res.ok) {
          const examData = await res.json();
          setExams(examData || []);
          if (examData.length > 0) setSelectedExam(String(examData[0].id));
        }
      })
      .catch((err) => console.error("Failed to load exam types", err));
  }, [token, activeYear]);

  /* 3. Load Shifts, Examiner Schedules, and Exam Dates when Exam Changes */
  useEffect(() => {
    setShifts([]);
    setAllTeacherDuties([]);
    setSelectedShift("");
    setSelectedRoom("");
    setDates([]);
    setSelectedDate("");

    if (!selectedExam || !token || !teacherName) return;

    setLoadingDuties(true);

    Promise.all([
      fetch(`${API_URL}/api/exam-shifts`, { headers: authH() }).then((r) =>
        r.ok ? r.json() : []
      ),
      fetch(`${API_URL}/api/exam-period-config?exam_id=${selectedExam}&academic_year=${activeYear || ""}`, {
        headers: authH(),
      }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(async ([shiftsData, periodConfig]) => {
        // Calculate all exam period dates
        let mappedDates: { value: string; label: string }[] = [];
        if (periodConfig?.start_date && periodConfig?.end_date) {
          const allDates = generateDateRange(
            periodConfig.start_date,
            periodConfig.end_date,
            periodConfig.holidays || []
          );
          mappedDates = allDates
            .map((ad) => {
              const bs = adToBs(ad);
              return { value: bs, label: bs };
            })
            .filter((d) => d.value);
        }

        // Fetch duties for each shift
        const shiftList: any[] = Array.isArray(shiftsData) ? shiftsData : [];
        const dutiesAccumulator: TeacherDuty[] = [];

        await Promise.all(
          shiftList.map(async (shift: any) => {
            const [roomRes, scheduleRes] = await Promise.all([
              fetch(
                `${API_URL}/api/exam-seat-plan/exam-rooms-full?exam_id=${selectedExam}&shift_id=${shift.id}`,
                { headers: authH() }
              ),
              fetch(
                `${API_URL}/api/exam-seat-plan/examiner-schedules?exam_id=${selectedExam}&shift_id=${shift.id}&academic_year=${activeYear || ""}`,
                { headers: authH() }
              ),
            ]);

            const rooms = roomRes.ok ? await roomRes.json() : [];
            const roomMap = rooms.reduce((acc: Record<string, string>, r: any) => {
              acc[String(r.id)] = r.room_no || `Room ${r.id}`;
              return acc;
            }, {});

            const schedule = scheduleRes.ok ? await scheduleRes.json() : [];

            // Filter by teacher name
            schedule.forEach((entry: any) => {
              if (normalizeName(entry.teacher_name) === normalizeName(teacherName)) {
                const dateBs = adToBs(entry.exam_date);
                dutiesAccumulator.push({
                  shift_id: String(shift.id),
                  shift_name: shift.name,
                  room_id: String(entry.room_id),
                  room_no: roomMap[String(entry.room_id)] || `Room ${entry.room_id}`,
                  exam_date_ad: entry.exam_date,
                  exam_date_bs: dateBs,
                });
              }
            });
          })
        );

        setAllTeacherDuties(dutiesAccumulator);

        // Filter shifts where teacher is assigned
        const assignedShiftIds = new Set(dutiesAccumulator.map((d) => d.shift_id));
        const filteredShifts = shiftList.filter((s) => assignedShiftIds.has(String(s.id)));
        setShifts(filteredShifts);

        if (filteredShifts.length > 0) {
          setSelectedShift(String(filteredShifts[0].id));
        }

        // Setup dates: If mapped dates exist, set them; else derive from assigned duties
        if (mappedDates.length > 0) {
          setDates(mappedDates);
          // Default to today's date if it's among the dates, else first date
          const hasToday = mappedDates.some((d) => d.value === todayBs);
          setSelectedDate(hasToday ? todayBs : mappedDates[0].value);
        } else if (dutiesAccumulator.length > 0) {
          const uniqueDates = Array.from(
            new Set(dutiesAccumulator.map((d) => d.exam_date_bs).filter(Boolean))
          ).map((bs) => ({ value: bs, label: bs }));
          setDates(uniqueDates);
          const hasToday = uniqueDates.some((d) => d.value === todayBs);
          setSelectedDate(hasToday ? todayBs : uniqueDates[0]?.value || "");
        }
      })
      .catch((err) => console.error("Failed to load examiner duties", err))
      .finally(() => setLoadingDuties(false));
  }, [selectedExam, teacherName, token, activeYear, todayBs]);

  /* 4. Determine Assigned Rooms for the Selected Shift & Selected Date */
  const assignedRoomsForDate = useMemo(() => {
    if (!selectedShift || !selectedDate) return [];
    return allTeacherDuties.filter(
      (d) =>
        d.shift_id === selectedShift &&
        d.exam_date_bs.replace(/\//g, "-") === selectedDate.replace(/\//g, "-")
    );
  }, [allTeacherDuties, selectedShift, selectedDate]);

  /* Update selectedRoom when assigned rooms change */
  useEffect(() => {
    if (assignedRoomsForDate.length > 0) {
      // If current room is valid among assigned rooms, keep it; else select first
      const exists = assignedRoomsForDate.some((r) => r.room_id === selectedRoom);
      if (!exists) {
        setSelectedRoom(assignedRoomsForDate[0].room_id);
      }
    } else {
      setSelectedRoom("");
    }
  }, [assignedRoomsForDate, selectedRoom]);

  /* 5. Load student rows when room + date changes */
  useEffect(() => {
    setStudents([]);
    if (!selectedRoom || !selectedDate || !selectedExam || !selectedShift) return;

    setLoading(true);
    const adDate = bsToAd(selectedDate);
    const savedFetch = adDate
      ? fetch(
          `${API_URL}/api/exam-attendance?exam_id=${selectedExam}&exam_date=${adDate}&shift_id=${selectedShift}&room_id=${selectedRoom}`,
          { headers: authH() }
        )
      : Promise.resolve(null);

    Promise.all([
      fetch(`${API_URL}/api/exam-seat-plan/exam-room-allocations?room_id=${selectedRoom}`, {
        headers: authH(),
      }),
      fetch(`${API_URL}/api/students`, { headers: authH() }),
      savedFetch,
    ])
      .then(async ([rAlloc, rStudents, rSaved]) => {
        if (rAlloc.ok && rStudents.ok) {
          const alloc = await rAlloc.json();
          const allStudents = await rStudents.json();
          const savedMap: Record<string, string> = {};

          if (rSaved?.ok) {
            const savedRows = await rSaved.json();
            savedRows.forEach((r: any) => {
              savedMap[String(r.student_id)] = r.status;
            });
          }

          const rows: StudentRow[] = [];
          let sn = 1;
          Object.values(alloc).forEach((seat: any) => {
            if (!seat.student_id) return;
            const student = allStudents.find(
              (s: any) => String(s.id) === String(seat.student_id)
            );
            if (student) {
              rows.push({
                student_id: student.id,
                sn: sn++,
                student_name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
                symbol_no: student.symbol_no || "—",
                class_section: student.class_name
                  ? `${student.class_name}${
                      student.section_name ? "-" + student.section_name : ""
                    }`
                  : "—",
                gender: student.gender || "",
                photo: student.photo || "",
                attendance: (savedMap[String(student.id)] || "P") as "P" | "A",
              });
            }
          });
          setStudents(rows);
        }
      })
      .catch((err) => console.error("Failed to load students", err))
      .finally(() => setLoading(false));
  }, [selectedRoom, selectedDate, selectedExam, selectedShift]);

  /* Is the selected exam date today's date? */
  const isToday = useMemo(() => {
    if (!selectedDate || !todayBs) return false;
    return selectedDate.replace(/\//g, "-") === todayBs.replace(/\//g, "-");
  }, [selectedDate, todayBs]);

  /* 6. Save attendance (Only allowed for today's date) */
  const handleSave = async () => {
    if (
      !isToday ||
      !selectedExam ||
      !selectedDate ||
      !selectedShift ||
      !selectedRoom ||
      students.length === 0
    ) {
      return;
    }

    setSaving(true);
    setSaveMsg(null);
    try {
      const adDate = bsToAd(selectedDate);
      const payload = {
        exam_id: Number(selectedExam),
        exam_date: adDate,
        shift_id: Number(selectedShift),
        room_id: Number(selectedRoom),
        records: students.map((s) => ({
          student_id: s.student_id,
          attendance: s.attendance,
        })),
      };
      const res = await fetch(`${API_URL}/api/exam-attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authH() },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveMsg({ text: "Attendance saved successfully!", ok: true });
        setHeaderExpanded(false);
      } else {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to save attendance.");
      }
    } catch (err: any) {
      setSaveMsg({ text: err.message || "Failed to save.", ok: false });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 4000);
    }
  };

  const handleReset = () => {
    if (!isToday) return;
    setStudents((prev) => prev.map((s) => ({ ...s, attendance: "P" })));
  };

  const toggleStatus = (id: number, status: "P" | "A") => {
    if (!isToday) return; // Prevent modifying non-today dates
    setStudents((prev) =>
      prev.map((s) => (s.student_id === id ? { ...s, attendance: status } : s))
    );
  };

  /* Dropdown mappings */
  const examOptions: MobileSelectOption[] = exams.map((e) => ({
    value: String(e.id),
    label: e.display_name || e.name || e.exam_name,
  }));

  const shiftOptions: MobileSelectOption[] = shifts.map((s) => ({
    value: String(s.id),
    label: s.name,
  }));

  const roomOptions: MobileSelectOption[] = assignedRoomsForDate.map((r) => ({
    value: String(r.room_id),
    label: r.room_no,
  }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.student_name.toLowerCase().includes(q) ||
        s.symbol_no.toLowerCase().includes(q)
    );
  }, [students, search]);

  const totalPresent = students.filter((s) => s.attendance === "P").length;
  const totalAbsent = students.filter((s) => s.attendance === "A").length;

  const currentRoomLabel =
    assignedRoomsForDate.find((r) => r.room_id === selectedRoom)?.room_no || "";

  return (
    <div className="mob-dash rwa-page">
      <style>{`
        .rwa-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .config-card {
          background: #fff;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          margin: 12px 16px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
          overflow: visible;
        }
        .config-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 16px;
          cursor: pointer;
          background: #fff;
          border-bottom: 1px solid #f1f5f9;
        }
        .config-title {
          font-size: 13.5px;
          font-weight: 700;
          color: #334155;
          flex: 1;
        }
        .config-body {
          padding: 14px 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .stats-row {
          display: flex;
          gap: 12px;
          margin: 0 16px 12px;
          background: #fff;
          padding: 10px 14px;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
        }
        .stat-item {
          display: flex;
          align-items: center;
          gap: 6px;
          flex: 1;
        }
        .stat-label {
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
        }
        .stat-val {
          font-size: 12px;
          font-weight: 700;
          color: #0f172a;
          margin-top: 2px;
        }

        .filter-row {
          display: flex;
          gap: 8px;
          margin: 0 16px 12px;
        }
        .search-box {
          flex: 1;
          position: relative;
        }
        .search-box input {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 10px 12px 10px 36px;
          font-size: 13.5px;
          outline: none;
          background: #fff;
          box-sizing: border-box;
        }
        .search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
        }

        /* Readonly banner */
        .readonly-banner {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0 16px 12px;
          padding: 8px 12px;
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 12px;
          color: #475569;
          font-weight: 600;
        }

        /* Table Layout */
        .student-table-header {
          display: grid;
          grid-template-columns: 30px 1.2fr 100px 120px;
          gap: 8px;
          background: #e6f4ea;
          padding: 8px 16px;
          border-bottom: 1px solid #c2e7d9;
          align-items: center;
        }
        .table-th {
          font-size: 11px;
          font-weight: 800;
          color: #137333;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .student-list-container {
          display: flex;
          flex-direction: column;
          background: #fff;
          border-top: 1px solid #e2e8f0;
        }
        .student-tr {
          display: grid;
          grid-template-columns: 30px 1.2fr 100px 120px;
          gap: 8px;
          padding: 10px 16px;
          border-bottom: 1px solid #f1f5f9;
          align-items: center;
        }
        .student-tr:nth-child(even) {
          background: #f9fbf9;
        }
        .student-name-col {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .student-name-text {
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .student-subinfo {
          font-size: 11px;
          color: #94a3b8;
          margin-top: 1px;
        }

        /* Toggle Switch Present/Absent buttons */
        .att-toggle-group {
          display: flex;
          border-radius: 8px;
          background: #f1f5f9;
          padding: 2px;
          border: 1px solid #e2e8f0;
        }
        .att-toggle-btn {
          flex: 1;
          border: none;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 800;
          border-radius: 6px;
          background: transparent;
          color: #64748b;
          cursor: pointer;
          text-align: center;
          transition: all 0.15s;
        }
        .att-toggle-btn.present.active {
          background: #16a34a;
          color: #fff;
        }
        .att-toggle-btn.absent.active {
          background: #dc2626;
          color: #fff;
        }
        .att-toggle-btn.disabled-btn {
          cursor: not-allowed;
          opacity: 0.85;
        }
      `}</style>

      {/* Page Header */}
      <div style={{ flexShrink: 0, zIndex: 40 }}>
        <MobilePageHeader
          title="RoomWise Attendance"
          subtitle={
            selectedRoom
              ? `${currentRoomLabel || `Room ${selectedRoom}`} • ${students.length} students`
              : "Examiner Room Attendance"
          }
          onBack={() => navigate("/mobile-app/dashboard")}
          rightAction={
            <button
              type="button"
              onClick={() => navigate("/mobile-app/examination/attendance/absentees")}
              title="View Absentees List"
              style={{
                background: "rgba(255, 255, 255, 0.18)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                borderRadius: "8px",
                color: "#fff",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <UserX size={14} />
              <span>Absentees</span>
            </button>
          }
        />
      </div>

      {/* Scrollable Container */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          paddingBottom: isToday && selectedRoom && students.length > 0 ? 80 : 20,
        }}
      >
        {/* Param Card */}
        <div className="config-card">
          <div className="config-header" onClick={() => setHeaderExpanded(!headerExpanded)}>
            <SlidersHorizontal size={16} color="#64748b" />
            <span className="config-title">Exam, Shift & Date Setup</span>
            {headerExpanded ? <ChevronUp size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
          </div>
          {headerExpanded && (
            <div className="config-body">
              <MobileSelect
                options={examOptions}
                value={selectedExam}
                onChange={setSelectedExam}
                placeholder="Select Exam Type"
                label="Exam Type"
              />

              <div style={{ display: "flex", gap: 8, width: "100%", boxSizing: "border-box" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={shiftOptions}
                    value={selectedShift}
                    onChange={setSelectedShift}
                    placeholder="Assigned Shift"
                    label="Shift"
                    disabled={!selectedExam || shiftOptions.length === 0}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={dates}
                    value={selectedDate}
                    onChange={setSelectedDate}
                    placeholder="Select Date"
                    label="Exam Date (BS)"
                    disabled={!selectedExam || dates.length === 0}
                  />
                </div>
              </div>

              {/* Room Selector (Only shows rooms assigned to this examiner on this date) */}
              <MobileSelect
                options={roomOptions}
                value={selectedRoom}
                onChange={setSelectedRoom}
                placeholder={
                  assignedRoomsForDate.length === 0 && selectedDate
                    ? "No Assigned Room"
                    : "Select Assigned Room"
                }
                label="Assigned Room"
                disabled={assignedRoomsForDate.length === 0}
              />
            </div>
          )}
        </div>

        {/* Readonly info notice when viewing past or future date */}
        {selectedDate && !isToday && (
          <div className="readonly-banner">
            <Lock size={14} color="#64748b" />
            <span>
              Read-Only: You can only mark attendance on today's exam date (
              <strong>{todayBs}</strong>).
            </span>
          </div>
        )}

        {loadingDuties && (
          <div style={{ textAlign: "center", padding: 30, color: "#64748b", fontSize: 13.5 }}>
            Loading your examiner assignments…
          </div>
        )}

        {/* Not assigned as examiner for shift/date warning */}
        {!loadingDuties && selectedShift && selectedDate && assignedRoomsForDate.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#94a3b8" }}>
            <AlertCircle size={48} color="#f59e0b" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
              You are not assign as Examiner for Today's Exam.
            </div>
            <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 6 }}>
              No exam hall assignment was found for you in this shift on {selectedDate}.
            </div>
          </div>
        )}

        {!loadingDuties && !selectedRoom && assignedRoomsForDate.length > 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#94a3b8" }}>
            <BookOpen size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b" }}>
              Select an assigned room to load attendance.
            </div>
          </div>
        )}

        {loading && (
          <div style={{ textAlign: "center", padding: 30, color: "#64748b", fontSize: 13.5 }}>
            Loading seat plan & students…
          </div>
        )}

        {selectedRoom && !loading && students.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#94a3b8" }}>
            <Users size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b" }}>
              No students allocated to this room.
            </div>
          </div>
        )}

        {selectedRoom && !loading && students.length > 0 && (
          <>
            {/* Stats row */}
            <div className="stats-row">
              <div className="stat-item">
                <Users size={15} color="#16a34a" />
                <div>
                  <div className="stat-label">Present</div>
                  <div className="stat-val" style={{ color: "#16a34a" }}>
                    {totalPresent}
                  </div>
                </div>
              </div>
              <div className="stat-item">
                <Users size={15} color="#dc2626" />
                <div>
                  <div className="stat-label">Absent</div>
                  <div className="stat-val" style={{ color: "#dc2626" }}>
                    {totalAbsent}
                  </div>
                </div>
              </div>
              <div className="stat-item">
                <Users size={15} color="#64748b" />
                <div>
                  <div className="stat-label">Total</div>
                  <div className="stat-val">{students.length}</div>
                </div>
              </div>
            </div>

            {/* Filter row */}
            <div className="filter-row">
              <div className="search-box">
                <Search size={16} className="search-icon" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name or symbol no..."
                />
              </div>
            </div>

            {/* Student Table Header */}
            <div className="student-table-header">
              <div className="table-th">#</div>
              <div className="table-th">Name & ID</div>
              <div className="table-th">Symbol No.</div>
              <div className="table-th" style={{ textAlign: "center" }}>
                Attendance
              </div>
            </div>

            {/* Student Rows */}
            <div className="student-list-container">
              {filtered.map((s, idx) => (
                <div className="student-tr" key={s.student_id}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#475569" }}>
                    {idx + 1}
                  </div>

                  {/* Name Col */}
                  <div className="student-name-col">
                    <img
                      src={
                        s.gender?.toLowerCase() === "female"
                          ? "/assets/Student-Girl-Icon.png"
                          : "/assets/Student-Boy-Icon.png"
                      }
                      alt=""
                      style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="student-name-text">{s.student_name}</div>
                      <div className="student-subinfo">
                        ID: {s.student_id} | {s.class_section}
                      </div>
                    </div>
                  </div>

                  {/* Symbol No */}
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
                    {s.symbol_no}
                  </div>

                  {/* Present/Absent toggle button switch */}
                  <div className="att-toggle-group">
                    <button
                      type="button"
                      disabled={!isToday}
                      className={`att-toggle-btn present ${s.attendance === "P" ? "active" : ""} ${
                        !isToday ? "disabled-btn" : ""
                      }`}
                      onClick={() => toggleStatus(s.student_id, "P")}
                    >
                      P
                    </button>
                    <button
                      type="button"
                      disabled={!isToday}
                      className={`att-toggle-btn absent ${s.attendance === "A" ? "active" : ""} ${
                        !isToday ? "disabled-btn" : ""
                      }`}
                      onClick={() => toggleStatus(s.student_id, "A")}
                    >
                      A
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {saveMsg && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 600,
              textAlign: "center",
              background: saveMsg.ok ? "#dcfce7" : "#fee2e2",
              color: saveMsg.ok ? "#15803d" : "#b91c1c",
              margin: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            {saveMsg.ok ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
            {saveMsg.text}
          </div>
        )}
      </div>

      {/* Save action button (Only available for today's date) */}
      {isToday && selectedRoom && students.length > 0 && !loading && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "12px 16px max(24px, calc(14px + env(safe-area-inset-bottom, 0px)))",
            background: "#fff",
            borderTop: "1px solid #e2e8f0",
            boxShadow: "0 -4px 12px rgba(0,0,0,0.05)",
            zIndex: 90,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <MobileButton variant="secondary" fullWidth onClick={handleReset}>
                Mark All Present
              </MobileButton>
            </div>
            <div style={{ flex: 1.5 }}>
              <MobileButton variant="primary" fullWidth isLoading={saving} onClick={handleSave}>
                Save Attendance
              </MobileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomWiseAttendance;
