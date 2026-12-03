import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserX,
  Building2,
  Calendar,
  Layers,
  Search,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Filter,
  ChevronDown,
  ChevronUp,
  Hash,
  Users,
  LayoutList,
  LayoutGrid,
  ArrowUpDown,
  GraduationCap
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSelect,
  MobileSearchInput,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";
import { Spinner } from "../../../../components/ui/Spinner";

interface AbsenteeRecord {
  student_id: number;
  symbol_no?: string | number;
  roll_no?: string | number;
  admission_no?: string;
  student_name: string;
  photo?: string | null;
  gender?: string | null;
  class_name: string;
  section_name?: string;
  exam_date: string;
  shift_id?: number;
  shift_name?: string;
  room_id?: number;
  room_name?: string | number;
}

const femaleGenderValues = ["female", "f", "girl", "girls", "woman", "women"];

const ExamAbsentees: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  /* Dropdown data */
  const [exams, setExams] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [dates, setDates] = useState<{ value: string; label: string }[]>([]);

  /* Selections */
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedShift, setSelectedShift] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  /* Accordion, Search & View Mode */
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [sortBy, setSortBy] = useState<"room" | "name" | "class">("room");

  /* Data & States */
  const [absentees, setAbsentees] = useState<AbsenteeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const authH = () => ({ Authorization: `Bearer ${token}` });

  /* Date Converters */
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

  /* 1. Load Exams */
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

  /* 2. Load Shifts, Rooms, and Dates when Exam Changes */
  useEffect(() => {
    setShifts([]);
    setRooms([]);
    setDates([]);
    setSelectedShift("");
    setSelectedRoom("");
    setSelectedDate("");
    setAbsentees([]);
    setErrorMsg("");

    if (!selectedExam || !token) return;

    Promise.all([
      fetch(`${API_URL}/api/exam-shifts`, { headers: authH() }).then((r) =>
        r.ok ? r.json() : []
      ),
      fetch(
        `${API_URL}/api/exam-period-config?exam_id=${selectedExam}&academic_year=${activeYear || ""}`,
        { headers: authH() }
      ).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([shiftsData, periodConfig]) => {
        setShifts(Array.isArray(shiftsData) ? shiftsData : []);

        if (periodConfig?.start_date && periodConfig?.end_date) {
          const allDates = generateDateRange(
            periodConfig.start_date,
            periodConfig.end_date,
            periodConfig.holidays || []
          );
          const mappedDates = allDates
            .map((ad) => {
              const bs = adToBs(ad);
              return { value: bs, label: bs };
            })
            .filter((d) => d.value);
          setDates(mappedDates);
          if (mappedDates.length > 0) {
            setSelectedDate(mappedDates[0].value);
          }
        }
      })
      .catch((err) => console.error("Failed to load shift or exam dates", err));
  }, [selectedExam, token, activeYear]);

  /* 3. Load Rooms when Shift / Exam Changes */
  useEffect(() => {
    if (!selectedExam || !token) return;
    const shiftQuery = selectedShift ? `&shift_id=${selectedShift}` : "";
    fetch(`${API_URL}/api/exam-seat-plan/exam-rooms-full?exam_id=${selectedExam}${shiftQuery}`, {
      headers: authH(),
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setRooms(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.error("Failed to load rooms", err));
  }, [selectedExam, selectedShift, token]);

  /* 4. Fetch Absentees */
  const fetchAbsentees = async () => {
    if (!selectedExam || !token) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ exam_id: selectedExam });
      if (selectedDate) {
        const adDate = bsToAd(selectedDate);
        if (adDate) params.set("exam_date", adDate);
      }
      if (selectedShift) params.set("shift_id", selectedShift);
      if (selectedRoom) params.set("room_id", selectedRoom);

      const res = await fetch(`${API_URL}/api/exam-attendance/report/absentees?${params}`, {
        headers: authH(),
      });
      if (!res.ok) {
        throw new Error("Failed to fetch absentee records");
      }
      const data = await res.json();
      setAbsentees(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to fetch absentees");
      setAbsentees([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExam) {
      fetchAbsentees();
    }
  }, [selectedExam, selectedShift, selectedDate, selectedRoom]);

  /* Filtered and sorted list based on Search & Sort */
  const filteredAbsentees = useMemo(() => {
    let list = absentees;
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter((rec) => {
        const nameMatch = (rec.student_name || "").toLowerCase().includes(q);
        const symbolMatch = String(rec.symbol_no || "").toLowerCase().includes(q);
        const rollMatch = String(rec.roll_no || "").toLowerCase().includes(q);
        const classMatch = (rec.class_name || "").toLowerCase().includes(q);
        const secMatch = (rec.section_name || "").toLowerCase().includes(q);
        const roomMatch = String(rec.room_name || "").toLowerCase().includes(q);
        return nameMatch || symbolMatch || rollMatch || classMatch || secMatch || roomMatch;
      });
    }

    return [...list].sort((a, b) => {
      if (sortBy === "name") {
        return (a.student_name || "").localeCompare(b.student_name || "");
      }
      if (sortBy === "class") {
        const classCmp = (a.class_name || "").localeCompare(b.class_name || "");
        if (classCmp !== 0) return classCmp;
        return (a.section_name || "").localeCompare(b.section_name || "");
      }
      // default: room
      const roomA = String(a.room_name || "");
      const roomB = String(b.room_name || "");
      const numA = parseInt(roomA, 10);
      const numB = parseInt(roomB, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return roomA.localeCompare(roomB);
    });
  }, [absentees, search, sortBy]);

  /* Unique rooms with absentees count */
  const roomsWithAbsenteesCount = useMemo(() => {
    const roomSet = new Set(filteredAbsentees.map((a) => a.room_name).filter(Boolean));
    return roomSet.size;
  }, [filteredAbsentees]);

  /* Selected Exam display name */
  const activeExamName = useMemo(() => {
    return exams.find((e) => String(e.id) === selectedExam)?.name || "";
  }, [exams, selectedExam]);

  /* Dropdown Options */
  const examOptions: MobileSelectOption[] = exams.map((e) => ({
    value: String(e.id),
    label: e.name || e.title || `Exam #${e.id}`,
  }));

  const shiftOptions: MobileSelectOption[] = [
    { value: "", label: "All Shifts" },
    ...shifts.map((s) => ({
      value: String(s.id),
      label: s.name || `Shift #${s.id}`,
    })),
  ];

  const dateOptions: MobileSelectOption[] = [
    { value: "", label: "All Dates" },
    ...dates.map((d) => ({
      value: d.value,
      label: d.label,
    })),
  ];

  const roomOptions: MobileSelectOption[] = [
    { value: "", label: "All Rooms" },
    ...rooms.map((r) => ({
      value: String(r.id),
      label: `Room ${r.room_no || r.id}`,
    })),
  ];

  return (
    <div className="mob-dash exam-absentees-page">
      <MobilePageHeader
        title="Exam Absentees"
        subtitle="Live Absent Students by Exam, Shift & Room"
        onBack={() => navigate("/mobile-app/dashboard")}
        rightAction={
          <button
            type="button"
            className="mob-btn-icon-refresh"
            onClick={fetchAbsentees}
            disabled={loading}
            title="Refresh List"
          >
            <RotateCcw size={18} className={loading ? "spin-icon" : ""} />
          </button>
        }
      />

      <main className="exam-absentees-content">
        {/* Filter Accordion Card */}
        <div className="filter-card">
          <button
            type="button"
            className="filter-card-header"
            onClick={() => setFilterExpanded((prev) => !prev)}
          >
            <div className="filter-card-title">
              <Filter size={16} />
              <span className="filter-card-heading">Exam Filters</span>
              {activeExamName && (
                <span className="filter-card-badge" title={activeExamName}>
                  {activeExamName}
                </span>
              )}
            </div>
            {filterExpanded ? <ChevronUp size={18} className="chevron-icon" /> : <ChevronDown size={18} className="chevron-icon" />}
          </button>

          {filterExpanded && (
            <div className="filter-card-body">
              <div className="filter-grid">
                <div className="filter-field">
                  <label className="filter-label">Exam Type</label>
                  <MobileSelect
                    value={selectedExam}
                    onChange={setSelectedExam}
                    options={examOptions}
                    placeholder="Select Exam"
                  />
                </div>

                <div className="filter-field">
                  <label className="filter-label">Shift</label>
                  <MobileSelect
                    value={selectedShift}
                    onChange={setSelectedShift}
                    options={shiftOptions}
                    placeholder="All Shifts"
                  />
                </div>

                <div className="filter-field">
                  <label className="filter-label">Exam Date (BS)</label>
                  <MobileSelect
                    value={selectedDate}
                    onChange={setSelectedDate}
                    options={dateOptions}
                    placeholder="All Dates"
                  />
                </div>

                <div className="filter-field">
                  <label className="filter-label">Room</label>
                  <MobileSelect
                    value={selectedRoom}
                    onChange={setSelectedRoom}
                    options={roomOptions}
                    placeholder="All Rooms"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Compact Stats Row */}
        <div className="compact-stats-row">
          <div className="compact-stat-item stat-item-absent">
            <UserX size={15} className="stat-mini-icon" />
            <span className="stat-mini-label">Absent Students:</span>
            <strong className="stat-mini-count">{filteredAbsentees.length}</strong>
          </div>
          <div className="compact-stat-divider" />
          <div className="compact-stat-item stat-item-rooms">
            <Building2 size={15} className="stat-mini-icon" />
            <span className="stat-mini-label">Rooms Affected:</span>
            <strong className="stat-mini-count">{roomsWithAbsenteesCount}</strong>
          </div>
        </div>

        {/* Search & Display View Toggle Row */}
        <div className="toolbar-section">
          <div className="search-bar-wrap">
            <MobileSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, roll, symbol or room..."
            />
          </div>

          <div className="controls-row">
            {/* Sort Dropdown */}
            <div className="sort-wrap">
              <ArrowUpDown size={13} className="sort-icon" />
              <select
                className="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="room">Sort: Room No</option>
                <option value="name">Sort: Student Name</option>
                <option value="class">Sort: Class/Sec</option>
              </select>
            </div>

            {/* View Mode Toggle: Table (Compact) vs Cards */}
            <div className="view-toggle-group">
              <button
                type="button"
                className={`view-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
                title="Compact List / Table View (Student | Class | Room)"
              >
                <LayoutList size={15} />
                <span>List</span>
              </button>
              <button
                type="button"
                className={`view-btn ${viewMode === "cards" ? "active" : ""}`}
                onClick={() => setViewMode("cards")}
                title="Detailed Cards View"
              >
                <LayoutGrid size={15} />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="error-banner">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Absentee List / Table Section */}
        <div className="absentees-container">
          {loading ? (
            <Spinner size="sm" text="Fetching absent students list..." container />
          ) : filteredAbsentees.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <CheckCircle2 size={48} className="empty-icon-check" />
              </div>
              <h3>No Absentees Found</h3>
              <p>
                {search
                  ? "No absent students match your search query."
                  : "All students are marked Present or no attendance recorded for this selection."}
              </p>
            </div>
          ) : viewMode === "table" ? (
            /* ─── Compact Table / Row View (Student Name | Class Section | Room No) ─── */
            <div className="compact-table-card">
              <div className="compact-table-header">
                <span className="col-sn">#</span>
                <span className="col-name">Student Name</span>
                <span className="col-class">Class-Sec</span>
                <span className="col-room">Room No</span>
              </div>

              <div className="compact-table-body">
                {filteredAbsentees.map((student, idx) => (
                  <div
                    key={`${student.student_id}-${student.exam_date}-${student.shift_id}-${idx}`}
                    className="compact-table-row"
                  >
                    <span className="col-sn">{idx + 1}</span>

                    <div className="col-name student-name-cell">
                      <div className="name-primary-wrap">
                        <span className="absent-dot" title="Absent" />
                        <span className="student-text" title={student.student_name}>
                          {student.student_name}
                        </span>
                      </div>
                      {(student.roll_no || student.symbol_no) && (
                        <div className="student-subtext">
                          {student.roll_no ? `Roll: ${student.roll_no}` : ""}
                          {student.roll_no && student.symbol_no ? " • " : ""}
                          {student.symbol_no ? `Sym: ${student.symbol_no}` : ""}
                        </div>
                      )}
                    </div>

                    <div className="col-class">
                      <span className="table-class-pill">
                        {student.class_name || "-"}
                        {student.section_name ? ` (${student.section_name})` : ""}
                      </span>
                    </div>

                    <div className="col-room">
                      <span className="table-room-badge">
                        {student.room_name ? `Room ${student.room_name}` : "N/A"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* ─── Detailed Cards View ─── */
            <div className="absentee-cards">
              {filteredAbsentees.map((student, idx) => {
                const placeholder = femaleGenderValues.includes(
                  (student.gender || "").toLowerCase().trim()
                )
                  ? "/assets/Student-Girl-Icon.png"
                  : "/assets/Student-Boy-Icon.png";

                const photoSrc = student.photo
                  ? student.photo.startsWith("http")
                    ? student.photo
                    : `${API_URL}${student.photo.startsWith("/") ? "" : "/"}${student.photo}`
                  : placeholder;

                const bsDate = student.exam_date ? adToBs(student.exam_date) : "";

                return (
                  <div
                    key={`${student.student_id}-${student.exam_date}-${student.shift_id}-${idx}`}
                    className="absentee-card"
                  >
                    <div className="absentee-card-top">
                      <div className="student-avatar-wrap">
                        <img
                          src={photoSrc}
                          alt={student.student_name}
                          className="student-avatar"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = placeholder;
                          }}
                        />
                        <span className="absent-badge-dot" title="Absent" />
                      </div>

                      <div className="student-main-info">
                        <div className="student-name-row">
                          <h4 className="student-name" title={student.student_name}>
                            {student.student_name}
                          </h4>
                          <span className="absent-status-tag">ABSENT</span>
                        </div>

                        <div className="student-meta-badges">
                          <span className="meta-badge class-badge">
                            {student.class_name}
                            {student.section_name ? ` - ${student.section_name}` : ""}
                          </span>

                          {student.roll_no && (
                            <span className="meta-badge roll-badge">
                              <Hash size={11} /> Roll: {student.roll_no}
                            </span>
                          )}

                          {student.symbol_no && (
                            <span className="meta-badge symbol-badge">
                              Symbol: {student.symbol_no}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="absentee-card-bottom">
                      <div className="allocation-item">
                        <Building2 size={13} className="alloc-icon" />
                        <span className="alloc-label">Room:</span>
                        <strong className="alloc-val">
                          {student.room_name ? `Room ${student.room_name}` : "N/A"}
                        </strong>
                      </div>

                      {student.shift_name && (
                        <div className="allocation-item">
                          <Layers size={13} className="alloc-icon" />
                          <span className="alloc-label">Shift:</span>
                          <span className="alloc-val">{student.shift_name}</span>
                        </div>
                      )}

                      {bsDate && (
                        <div className="allocation-item">
                          <Calendar size={13} className="alloc-icon" />
                          <span className="alloc-label">Date:</span>
                          <span className="alloc-val">{bsDate}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <style>{`
        .exam-absentees-page {
          min-height: 100vh;
          background: #f8fafc;
          padding-bottom: 80px;
        }
        .exam-absentees-content {
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .mob-btn-icon-refresh {
          background: rgba(255, 255, 255, 0.2);
          border: none;
          color: #fff;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .mob-btn-icon-refresh:active {
          transform: scale(0.92);
        }
        .spin-icon {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }

        /* Filter Card */
        .filter-card {
          background: #ffffff;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
          overflow: hidden;
        }
        .filter-card-header {
          width: 100%;
          padding: 11px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: transparent;
          border: none;
          cursor: pointer;
          color: #334155;
          font-weight: 600;
          font-size: 0.92rem;
          gap: 8px;
        }
        .filter-card-title {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          flex: 1;
        }
        .filter-card-heading {
          white-space: nowrap;
        }
        .filter-card-badge {
          background: #eff6ff;
          color: #2563eb;
          font-size: 0.74rem;
          padding: 2px 8px;
          border-radius: 12px;
          font-weight: 500;
          max-width: 130px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          display: inline-block;
          border: 1px solid #bfdbfe;
        }
        .chevron-icon {
          flex-shrink: 0;
        }
        .filter-card-body {
          padding: 0 14px 14px 14px;
          border-top: 1px solid #f1f5f9;
        }
        .filter-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin-top: 10px;
        }
        @media (max-width: 480px) {
          .filter-grid {
            grid-template-columns: 1fr;
          }
        }
        .filter-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        .filter-label {
          font-size: 0.76rem;
          color: #64748b;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        /* Compact Stats Row */
        .compact-stats-row {
          display: flex;
          align-items: center;
          justify-content: space-around;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 8px 12px;
          gap: 8px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
        }
        .compact-stat-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.80rem;
        }
        .stat-mini-icon {
          flex-shrink: 0;
        }
        .stat-item-absent {
          color: #e11d48;
        }
        .stat-item-absent .stat-mini-label {
          color: #64748b;
          font-weight: 500;
        }
        .stat-item-absent .stat-mini-count {
          color: #e11d48;
          font-weight: 700;
          font-size: 0.95rem;
        }
        .stat-item-rooms {
          color: #16a34a;
        }
        .stat-item-rooms .stat-mini-label {
          color: #64748b;
          font-weight: 500;
        }
        .stat-item-rooms .stat-mini-count {
          color: #16a34a;
          font-weight: 700;
          font-size: 0.95rem;
        }
        .compact-stat-divider {
          width: 1px;
          height: 16px;
          background: #e2e8f0;
        }

        /* Toolbar Section */
        .toolbar-section {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .search-bar-wrap {
          width: 100%;
        }
        .controls-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .sort-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 0 8px;
          height: 32px;
          max-width: 55%;
        }
        .sort-icon {
          color: #64748b;
          margin-right: 4px;
          flex-shrink: 0;
        }
        .sort-select {
          border: none;
          background: transparent;
          font-size: 0.78rem;
          color: #334155;
          font-weight: 500;
          outline: none;
          cursor: pointer;
          width: 100%;
          text-overflow: ellipsis;
        }

        /* View Toggle Group */
        .view-toggle-group {
          display: inline-flex;
          background: #e2e8f0;
          border-radius: 8px;
          padding: 2px;
          gap: 2px;
          margin-left: auto;
        }
        .view-btn {
          border: none;
          background: transparent;
          color: #64748b;
          font-size: 0.76rem;
          font-weight: 600;
          padding: 4px 9px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .view-btn.active {
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        /* Error Banner */
        .error-banner {
          background: #fef2f2;
          border: 1px solid #fee2e2;
          color: #dc2626;
          padding: 10px 14px;
          border-radius: 10px;
          font-size: 0.85rem;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        /* ─── Compact Table View ─── */
        .compact-table-card {
          background: #ffffff;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
          overflow: hidden;
        }
        .compact-table-header {
          display: grid;
          grid-template-columns: 28px 1fr 90px 75px;
          background: #f1f5f9;
          padding: 8px 10px;
          font-size: 0.72rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          border-bottom: 1px solid #e2e8f0;
          align-items: center;
        }
        .compact-table-body {
          display: flex;
          flex-direction: column;
        }
        .compact-table-row {
          display: grid;
          grid-template-columns: 28px 1fr 90px 75px;
          padding: 9px 10px;
          border-bottom: 1px solid #f1f5f9;
          align-items: center;
          font-size: 0.82rem;
          transition: background 0.12s;
        }
        .compact-table-row:last-child {
          border-bottom: none;
        }
        .compact-table-row:nth-child(even) {
          background: #fafbfc;
        }

        .col-sn {
          color: #94a3b8;
          font-size: 0.75rem;
          font-weight: 600;
        }
        .col-name {
          min-width: 0;
          padding-right: 6px;
        }
        .student-name-cell {
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .name-primary-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .absent-dot {
          width: 7px;
          height: 7px;
          background: #e11d48;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .student-text {
          font-weight: 600;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 0.84rem;
        }
        .student-subtext {
          font-size: 0.68rem;
          color: #64748b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding-left: 13px;
        }

        .col-class {
          min-width: 0;
        }
        .table-class-pill {
          background: #f1f5f9;
          color: #334155;
          font-size: 0.72rem;
          font-weight: 600;
          padding: 2px 6px;
          border-radius: 6px;
          display: inline-block;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 85px;
        }

        .col-room {
          text-align: right;
          min-width: 0;
        }
        .table-room-badge {
          background: #fee2e2;
          color: #b91c1c;
          font-size: 0.70rem;
          font-weight: 700;
          padding: 3px 6px;
          border-radius: 6px;
          display: inline-block;
          white-space: nowrap;
          border: 1px solid #fecaca;
        }

        /* ─── Detailed Cards View ─── */
        .absentee-cards {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .absentee-card {
          background: #ffffff;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
          overflow: hidden;
          transition: transform 0.15s ease;
        }
        .absentee-card:active {
          transform: scale(0.99);
        }
        .absentee-card-top {
          padding: 10px 12px;
          display: flex;
          gap: 10px;
          align-items: center;
        }
        .student-avatar-wrap {
          position: relative;
          width: 42px;
          height: 42px;
          flex-shrink: 0;
        }
        .student-avatar {
          width: 42px;
          height: 42px;
          border-radius: 10px;
          object-fit: cover;
          background: #f1f5f9;
          border: 1.5px solid #e2e8f0;
        }
        .absent-badge-dot {
          position: absolute;
          bottom: -2px;
          right: -2px;
          width: 11px;
          height: 11px;
          background: #e11d48;
          border: 2px solid #ffffff;
          border-radius: 50%;
        }

        .student-main-info {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 3px;
          min-width: 0;
        }
        .student-name-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .student-name {
          font-size: 0.90rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .absent-status-tag {
          background: #ffe4e6;
          color: #e11d48;
          font-size: 0.62rem;
          font-weight: 800;
          letter-spacing: 0.04em;
          padding: 2px 5px;
          border-radius: 5px;
          border: 1px solid #fecdd3;
          flex-shrink: 0;
        }

        .student-meta-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          align-items: center;
        }
        .meta-badge {
          font-size: 0.68rem;
          padding: 1px 6px;
          border-radius: 5px;
          font-weight: 500;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          white-space: nowrap;
        }
        .class-badge {
          background: #f1f5f9;
          color: #334155;
          font-weight: 600;
        }
        .roll-badge {
          background: #eff6ff;
          color: #2563eb;
        }
        .symbol-badge {
          background: #fdf4ff;
          color: #9333ea;
        }

        .absentee-card-bottom {
          padding: 6px 12px;
          background: #f8fafc;
          border-top: 1px solid #f1f5f9;
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
        }
        .allocation-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.72rem;
        }
        .alloc-icon {
          color: #64748b;
        }
        .alloc-label {
          color: #64748b;
        }
        .alloc-val {
          color: #1e293b;
        }

        /* Loading & Empty states */
        .loading-state, .empty-state {
          padding: 36px 16px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #ffffff;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
        }
        .loading-state p {
          color: #64748b;
          font-size: 0.84rem;
          margin: 0;
        }
        .empty-state h3 {
          font-size: 0.95rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0;
        }
        .empty-state p {
          color: #64748b;
          font-size: 0.78rem;
          max-width: 250px;
          margin: 0;
          line-height: 1.4;
        }
        .empty-icon-check {
          color: #16a34a;
        }
        .spinner {
          width: 28px;
          height: 28px;
          border: 3px solid #e2e8f0;
          border-top-color: #2563eb;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default ExamAbsentees;
