import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Save, AlertTriangle, CheckCircle, Users, SlidersHorizontal, BookOpen, Search, ChevronUp, ChevronDown } from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import { MobilePageHeader, MobileSelect, MobileButton } from "../../../components";
import type { MobileSelectOption } from "../../../components";
import { Spinner } from "../../../../components/ui/Spinner";

interface StudentRow {
  student_id: number;
  sn?: number;
  student_name: string;
  roll_no: string | number;
  present_days: number;
  absent_days: number;
  remarks: string;
  gender: string;
  photo: string;
}

const BulkExamAttendance: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  /* assigned class teacher class */
  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [loadingClass, setLoadingClass] = useState(true);

  /* form params */
  const [selectedExam, setSelectedExam] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [totalDays, setTotalDays] = useState("");

  /* header accordion state */
  const [headerExpanded, setHeaderExpanded] = useState(true);

  /* data */
  const [exams, setExams] = useState<any[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [saveMsg, setSaveMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const authH = () => ({ Authorization: `Bearer ${token}` });

  /* 1. Fetch class & exam types */
  useEffect(() => {
    if (!token) return;
    setLoadingClass(true);
    fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, { headers: authH() })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (data && data.length > 0) setAssignedClass(data[0]);
      })
      .finally(() => setLoadingClass(false));

    fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, { headers: authH() })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        setExams(data || []);
        if (data.length > 0) setSelectedExam(String(data[0].id));
      });
  }, [token, activeYear]);

  /* 2. Load students bulk summary when exam type and class are selected */
  const loadStudents = async () => {
    if (!assignedClass || !selectedExam) return;
    setLoading(true);
    setSaveMsg(null);
    try {
      const { class_id: classId, section_id: sectionId } = assignedClass;
      const qs = new URLSearchParams();
      qs.set("exam_type_id", selectedExam);
      qs.set("class_id", classId);
      if (sectionId) qs.set("section_id", sectionId);
      if (activeYear) qs.set("academic_year", activeYear);

      const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary?${qs.toString()}`, {
        headers: authH()
      });
      if (!res.ok) throw new Error("Failed to fetch bulk summary");
      const data = await res.json();

      const mapped = (data.students || []).map((s: any, idx: number) => ({
        student_id: s.student_id,
        sn: idx + 1,
        student_name: s.student_name || `${s.first_name || ""} ${s.last_name || ""}`.trim(),
        roll_no: s.roll_no || "—",
        present_days: s.present_days ?? 0,
        absent_days: s.absent_days ?? 0,
        remarks: s.remarks || "",
        gender: s.gender || "",
        photo: s.photo || ""
      }));
      setStudents(mapped);

      if (data.meta) {
        setFromDate(prev => prev || data.meta.from_date || "");
        setToDate(prev => prev || data.meta.to_date || "");
        setTotalDays(prev => prev || (data.meta.working_days ? String(data.meta.working_days) : ""));
      }
    } catch (err: any) {
      console.error(err);
      setSaveMsg({ text: "Failed to load bulk summary statistics.", ok: false });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assignedClass && selectedExam) {
      loadStudents();
    }
  }, [assignedClass, selectedExam]);

  /* Total working days change handler */
  const handleWorkingDaysChange = (val: string) => {
    const newTotal = parseInt(val) || 0;
    setTotalDays(val);
    if (students.length > 0 && newTotal >= 0) {
      setStudents(prev =>
        prev.map(s => {
          let present = s.present_days;
          if (newTotal > 0 && present > newTotal) present = newTotal;
          return { ...s, present_days: present, absent_days: newTotal > 0 ? newTotal - present : 0 };
        })
      );
    }
  };

  /* Row-level changes */
  const handlePresentDaysChange = (studentId: number, val: string) => {
    const maxDays = parseInt(totalDays) || 0;
    setStudents(prev =>
      prev.map(s => {
        if (s.student_id !== studentId) return s;
        let present = parseInt(val);
        if (isNaN(present) || present < 0) present = 0;
        if (maxDays > 0 && present > maxDays) present = maxDays;
        return {
          ...s,
          present_days: present,
          absent_days: maxDays > 0 ? maxDays - present : 0
        };
      })
    );
  };

  const handleRemarksChange = (studentId: number, val: string) => {
    setStudents(prev => prev.map(s => s.student_id === studentId ? { ...s, remarks: val } : s));
  };

  /* Save logic */
  const handleSave = async () => {
    if (!assignedClass || !selectedExam || students.length === 0) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/exam-attendance/bulk-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authH() },
        body: JSON.stringify({
          exam_type_id: Number(selectedExam),
          class_id: Number(assignedClass.class_id),
          section_id: assignedClass.section_id ? Number(assignedClass.section_id) : null,
          academic_year: activeYear || null,
          from_date: fromDate,
          to_date: toDate,
          working_days: parseInt(totalDays) || 0,
          records: students.map(s => ({
            student_id: s.student_id,
            present_days: s.present_days,
            absent_days: s.absent_days,
            remarks: s.remarks || ""
          }))
        })
      });
      if (!res.ok) throw new Error("Failed to save bulk exam attendance.");
      setSaveMsg({ text: "Bulk exam attendance saved successfully!", ok: true });
      setHeaderExpanded(false);
    } catch (err: any) {
      setSaveMsg({ text: err.message || "Failed to save.", ok: false });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 4000);
    }
  };

  const handleReset = () => {
    const maxDays = parseInt(totalDays) || 0;
    setStudents(prev => prev.map(s => ({ ...s, present_days: 0, absent_days: maxDays, remarks: "" })));
  };

  const examOptions: MobileSelectOption[] = exams.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(s => s.student_name.toLowerCase().includes(q) || String(s.roll_no).includes(q));
  }, [students, search]);

  const classLabel = assignedClass
    ? `${assignedClass.class_name}${assignedClass.section_name ? " - " + assignedClass.section_name : ""}`
    : "Class Teacher Attendance";

  return (
    <div className="mob-dash bea-page">
      <style>{`
        .bea-page { height:100vh; height:100dvh; display:flex; flex-direction:column; overflow:hidden; background:#f8fafc; flex:none; }
        .config-card { background:#fff; border-radius:12px; border:1px solid #e2e8f0; margin:12px 16px; box-shadow:0 2px 8px rgba(0,0,0,0.03); overflow:visible; }
        .config-header { display:flex; align-items:center; gap:8px; padding:12px 16px; cursor:pointer; background:#fff; border-bottom:1px solid #f1f5f9; }
        .config-title { font-size:13.5px; font-weight:700; color:#334155; flex:1; }
        .config-body { padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
        
        .date-pickers-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        .picker-wrapper { display:flex; flex-direction:column; gap:4px; }
        .picker-label { font-size:11px; font-weight:700; color:#64748b; }
        
        .days-input-wrapper { display:flex; flex-direction:column; gap:4px; }
        .days-input-wrapper label { font-size:11.5px; font-weight:700; color:#64748b; }
        .days-input-wrapper input { border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; font-size:14px; outline:none; background:#fff; }
        .days-input-wrapper input:focus { border-color:#0d9488; }
        
        .filter-row { display:flex; gap:8px; margin:0 16px 12px; }
        .search-box { flex:1; position:relative; }
        .search-box input { width:100%; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px 10px 36px; font-size:13.5px; outline:none; background:#fff; box-sizing:border-box; }
        .search-icon { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:#94a3b8; }
        
        /* Table Layout wrappers */
        .bea-table-wrapper { overflow-x:auto; width:100%; WebkitOverflowScrolling:touch; background:#fff; border-top:1px solid #e2e8f0; }
        .bea-table-inner { min-width:480px; }
        .student-table-header { display:grid; grid-template-columns:30px 1.5fr 70px 70px 110px; gap:8px; background:#e6f4ea; padding:10px 16px; border-bottom:1px solid #c2e7d9; align-items:center; }
        .table-th { font-size:11px; font-weight:800; color:#137333; text-transform:uppercase; letter-spacing:0.03em; }
        
        .student-list-container { display:flex; flex-direction:column; background:#fff; }
        .student-tr { display:grid; grid-template-columns:30px 1.5fr 70px 70px 110px; gap:8px; padding:10px 16px; border-bottom:1px solid #f1f5f9; align-items:center; }
        .student-tr:nth-child(even) { background:#f9fbf9; }
        
        .student-name-col { display:flex; align-items:center; gap:8px; min-width:0; }
        .student-name-text { font-size:13px; font-weight:700; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .student-subinfo { font-size:11px; color:#94a3b8; margin-top:1px; }
        
        .bea-days-input { border:1px solid #cbd5e1; border-radius:6px; padding:6px; font-size:13.5px; font-weight:700; text-align:center; width:100%; box-sizing:border-box; outline:none; background:#fff; }
        .bea-days-input:focus { border-color:#137333; }
        .bea-remarks-input { border:none; border-bottom:1px solid #e2e8f0; padding:6px 0; font-size:12px; width:100%; box-sizing:border-box; outline:none; background:transparent; }
        .bea-remarks-input:focus { border-color:#137333; }
      `}</style>

      {/* Page Header */}
      <div style={{ flexShrink: 0, zIndex: 40 }}>
        <MobilePageHeader
          title="Bulk Exam Attendance"
          subtitle={assignedClass ? `${classLabel} • ${students.length} students` : "Select exam and working parameters"}
          onBack={() => navigate("/mobile-app/dashboard")}
        />
      </div>

      {/* Scrollable container */}
      <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", paddingBottom: students.length > 0 ? 80 : 20 }}>
        
        {/* Accordion config card */}
        <div className="config-card">
          <div className="config-header" onClick={() => setHeaderExpanded(!headerExpanded)}>
            <SlidersHorizontal size={16} color="#64748b" />
            <span className="config-title">Working Dates & Working Days Config</span>
            {headerExpanded ? <ChevronUp size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
          </div>
          {headerExpanded && (
            <div className="config-body">
              <MobileSelect options={examOptions} value={selectedExam} onChange={setSelectedExam} placeholder="Select Exam Type" />
              
              {/* Date pickers stacked side-by-side */}
              <div className="date-pickers-row">
                <div className="picker-wrapper">
                  <span className="picker-label">From Date</span>
                  <NepaliDatePicker usePortal={true} value={fromDate} onChange={setFromDate} placeholder="From Date" />
                </div>
                <div className="picker-wrapper">
                  <span className="picker-label">To Date</span>
                  <NepaliDatePicker usePortal={true} value={toDate} onChange={setToDate} placeholder="To Date" />
                </div>
              </div>

              {/* Total Working Days */}
              <div className="days-input-wrapper">
                <label>Total Working Days</label>
                <input
                  type="number"
                  placeholder="Enter total exam days"
                  value={totalDays}
                  onChange={e => handleWorkingDaysChange(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {loadingClass && <Spinner size="sm" text="Fetching assigned class…" container />}
        {loading && <Spinner size="sm" text="Loading students & summary data…" container />}

        {!assignedClass && !loadingClass && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#94a3b8" }}>
            <AlertTriangle size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b" }}>You are not assigned as Class Teacher for any class.</div>
          </div>
        )}

        {assignedClass && !loading && students.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#cbd5e1" }}>
            <Users size={48} style={{ margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b" }}>No students found in your class.</div>
          </div>
        )}

        {assignedClass && !loading && students.length > 0 && (
          <>
            {/* Filter bar */}
            <div className="filter-row">
              <div className="search-box">
                <Search size={16} className="search-icon" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student name or roll no..." />
              </div>
            </div>

            {/* Horizontal scrollable table wrapper */}
            <div className="bea-table-wrapper">
              <div className="bea-table-inner">
                
                {/* Table header */}
                <div className="student-table-header">
                  <div className="table-th">#</div>
                  <div className="table-th">Student Name</div>
                  <div className="table-th" style={{ textAlign: "center" }}>Present</div>
                  <div className="table-th" style={{ textAlign: "center" }}>Absent</div>
                  <div className="table-th">Remarks</div>
                </div>

                {/* Table rows list */}
                <div className="student-list-container">
                  {filtered.map((s, idx) => (
                    <div className="student-tr" key={s.student_id}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#475569" }}>{idx + 1}</div>
                      
                      {/* Name & Roll Col */}
                      <div className="student-name-col">
                        <img
                          src={s.gender?.toLowerCase() === "female" ? "/assets/Student-Girl-Icon.png" : "/assets/Student-Boy-Icon.png"}
                          alt=""
                          style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover" }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="student-name-text">{s.student_name}</div>
                          <div className="student-subinfo">Roll: {s.roll_no} | ID: {s.student_id}</div>
                        </div>
                      </div>

                      {/* Present Days */}
                      <div>
                        <input
                          type="number"
                          className="bea-days-input"
                          value={s.present_days}
                          onChange={e => handlePresentDaysChange(s.student_id, e.target.value)}
                        />
                      </div>

                      {/* Absent Days (auto calculated read-only/disabled) */}
                      <div>
                        <input
                          type="number"
                          className="bea-days-input"
                          style={{ background: "#f1f5f9", color: "#64748b" }}
                          value={s.absent_days}
                          disabled
                        />
                      </div>

                      {/* Remarks */}
                      <div>
                        <input
                          type="text"
                          className="bea-remarks-input"
                          value={s.remarks}
                          placeholder="Add remark"
                          onChange={e => handleRemarksChange(s.student_id, e.target.value)}
                        />
                      </div>

                    </div>
                  ))}
                </div>

              </div>
            </div>
          </>
        )}

        {saveMsg && (
          <div style={{
            padding: "12px 14px", borderRadius: 12, fontSize: 13, fontWeight: 600, textAlign: "center",
            background: saveMsg.ok ? "#dcfce7" : "#fee2e2",
            color: saveMsg.ok ? "#15803d" : "#b91c1c",
            margin: "12px 16px",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
            {saveMsg.ok ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
            {saveMsg.text}
          </div>
        )}
      </div>

      {/* Save action button */}
      {assignedClass && students.length > 0 && !loading && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "12px 16px max(24px, calc(14px + env(safe-area-inset-bottom, 0px)))", background: "#fff", borderTop: "1px solid #e2e8f0", boxShadow: "0 -4px 12px rgba(0,0,0,0.05)", zIndex: 90 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <MobileButton variant="secondary" fullWidth onClick={handleReset}>
                Reset Days
              </MobileButton>
            </div>
            <div style={{ flex: 1.5 }}>
              <MobileButton variant="primary" fullWidth isLoading={saving} onClick={handleSave}>
                Save Bulk Summary
              </MobileButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BulkExamAttendance;
