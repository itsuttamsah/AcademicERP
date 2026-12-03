import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, X, Clock3, Save, BookOpen } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileButton,
  MobileBadge,
} from "../../../components";
import type { MobileSelectOption } from "../../../components";

/* ────────────────────── helpers ──────────────────────────────── */

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

type StatusCode = "P" | "A" | "L";

interface ClassSection {
  class_id: number;
  section_id: number | null;
  class_name: string;
  section_name: string | null;
}

interface Subject {
  id: number;
  subject_name: string;
}

interface Row {
  student_id: number;
  name: string;
  roll_no: string | number;
  regd_no: string;
  status: StatusCode;
  remarks: string;
  gender: string;
  photo: string;
}

/* ────────────────────── component ───────────────────────────── */

const SubjectAttendancePage: React.FC = () => {
  const navigate = useNavigate();
  const { token, user } = useTeacher();
  const { activeYear } = useSchedule();

  /* selection state */
  const [classSections, setClassSections] = useState<ClassSection[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [date, setDate] = useState<string>(() => getTodayBs());

  /* student + attendance state */
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  /* save state */
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  /* ── load teaching classes ── */
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setClassSections(Array.isArray(d) ? d : []))
      .catch(() => setClassSections([]));
  }, [token]);

  /* ── load subjects when class changes ── */
  useEffect(() => {
    setSelectedSubjectId("");
    setSubjects([]);
    setRows([]);
    if (!selectedCS) return;
    const [classId, sectionId] = selectedCS.split("|");
    const qs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });
    fetch(`${API_URL}/api/teacher-portal/my-subjects?${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setSubjects(Array.isArray(d) ? d : []))
      .catch(() => setSubjects([]));
  }, [selectedCS, token]);

  /* ── load students + existing attendance when class + subject + date set ── */
  useEffect(() => {
    if (!selectedCS || !selectedSubjectId) {
      setRows([]);
      return;
    }
    const [classId, sectionId] = selectedCS.split("|");
    setLoading(true);

    const studentQs = new URLSearchParams({
      class_id: classId,
      ...(sectionId ? { section_id: sectionId } : {}),
    });

    const attQs = new URLSearchParams({
      class_id: classId,
      subject_id: selectedSubjectId,
      date,
      ...(sectionId ? { section_id: sectionId } : {}),
      ...(activeYear ? { academic_year: activeYear } : {}),
    });

    Promise.all([
      fetch(`${API_URL}/api/teacher-portal/students?${studentQs}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`${API_URL}/api/attendance/student?${attQs}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
      .then(async ([sRes, aRes]) => {
        const students = sRes.ok ? await sRes.json() : [];
        const existing = aRes.ok ? await aRes.json() : [];

        const map: Record<string, { status: StatusCode; remarks: string }> = {};
        existing.forEach((item: any) => {
          map[String(item.student_id)] = {
            status: (item.status || "P") as StatusCode,
            remarks: item.remarks || "",
          };
        });

        const merged: Row[] = students.map((s: any) => {
          const rec = map[String(s.id)];
          return {
            student_id: s.id,
            name: `${s.first_name || ""} ${s.last_name || ""}`.trim(),
            roll_no: s.roll_no || "—",
            regd_no: s.registration_no || "—",
            status: rec ? rec.status : "P",
            remarks: rec ? rec.remarks : "",
            gender: s.gender || "",
            photo: s.photo || "",
          };
        });
        setRows(merged);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [selectedCS, selectedSubjectId, date, activeYear, token]);

  /* ── actions ── */
  const updateStatus = (studentId: number, status: StatusCode) =>
    setRows((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, status } : r)),
    );

  const setAllStatus = (status: StatusCode) =>
    setRows((prev) => prev.map((r) => ({ ...r, status })));

  const handleSave = async () => {
    if (!selectedCS || !selectedSubjectId || !rows.length) return;
    const [classId, sectionId] = selectedCS.split("|");
    const teacherId = user?.teacher_id;

    setSaving(true);
    setSaveMsg("");

    const payload = {
      class_id: Number(classId),
      section_id: sectionId ? Number(sectionId) : null,
      date,
      subject_id: Number(selectedSubjectId),
      teacher_id: teacherId,
      academic_year: activeYear || null,
      records: rows.map((r) => ({
        student_id: r.student_id,
        status: r.status,
        remarks: r.remarks,
      })),
    };

    try {
      const res = await fetch(`${API_URL}/api/attendance/student`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveMsg("Attendance saved successfully!");
        setTimeout(() => setSaveMsg(""), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        setSaveMsg(err.error || "Failed to save attendance.");
      }
    } catch {
      setSaveMsg("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  /* ── derived ── */
  const csOptions: MobileSelectOption[] = classSections.map((cs) => ({
    value: `${cs.class_id}|${cs.section_id || ""}`,
    label: `${cs.class_name}${cs.section_name ? ` - ${cs.section_name}` : ""}`,
  }));

  const subjectOptions: MobileSelectOption[] = subjects.map((s) => ({
    value: String(s.id),
    label: s.subject_name,
  }));

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || String(r.roll_no).includes(q),
    );
  }, [rows, search]);

  const presentCount = rows.filter((r) => r.status === "P").length;
  const absentCount = rows.filter((r) => r.status === "A").length;
  const lateCount = rows.filter((r) => r.status === "L").length;

  const selectedSubjectName =
    subjects.find((s) => String(s.id) === selectedSubjectId)?.subject_name ||
    "";
  const selectedCSObj = classSections.find(
    (cs) => `${cs.class_id}|${cs.section_id || ""}` === selectedCS,
  );
  const classLabel = selectedCSObj
    ? `${selectedCSObj.class_name}${selectedCSObj.section_name ? ` - ${selectedCSObj.section_name}` : ""}`
    : "Subject Attendance";
  const pageTitle = selectedSubjectName
    ? `${selectedSubjectName}`
    : "Subject Attendance";
  const pageSubtitle = selectedSubjectName
    ? `${classLabel} • ${rows.length} Students`
    : "Select class & subject";

  const isReady = !!selectedCS && !!selectedSubjectId;

  /* ─────────────────────────── render ─────────────────────────── */

  return (
    <div className="mob-dash sa-page">
      <style>{`
        .sa-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN HEADER ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title={pageTitle}
          subtitle={pageSubtitle}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Row 1: Class selector + Subject selector */}
              <div style={{ display: "flex", gap: "8px", width: "100%", boxSizing: "border-box" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={csOptions}
                    value={selectedCS}
                    onChange={(v) => {
                      setSelectedCS(v);
                      setSearch("");
                    }}
                    placeholder="Class-Section"
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <MobileSelect
                    options={subjectOptions}
                    value={selectedSubjectId}
                    onChange={(v) => {
                      setSelectedSubjectId(v);
                      setSearch("");
                    }}
                    placeholder={selectedCS ? "Subject" : "Select class first"}
                  />
                </div>
              </div>

              {/* Date Picker */}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <label
                  style={{
                    fontSize: "11px",
                    fontWeight: "700",
                    color: "#475569",
                  }}
                >
                  ATTENDANCE DATE (B.S.)
                </label>
                <NepaliDatePicker value={date} onChange={setDate} />
              </div>

              {/* Summary badges + All P/A buttons — only when ready + loaded */}
              {isReady && rows.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "8px",
                    paddingTop: "6px",
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <div style={{ display: "flex", gap: "6px" }}>
                    <MobileBadge status="success" showDot>
                      {presentCount} P
                    </MobileBadge>
                    <MobileBadge status="danger" showDot>
                      {absentCount} A
                    </MobileBadge>
                    <MobileBadge status="warning" showDot>
                      {lateCount} L
                    </MobileBadge>
                  </div>
                  <div style={{ display: "flex", gap: "4px" }}>
                    <MobileButton
                      size="sm"
                      variant="outline"
                      onClick={() => setAllStatus("P")}
                    >
                      All P
                    </MobileButton>
                    <MobileButton
                      size="sm"
                      variant="outline"
                      onClick={() => setAllStatus("A")}
                    >
                      All A
                    </MobileButton>
                  </div>
                </div>
              )}

              {/* Search — only when loaded */}
              {isReady && rows.length > 0 && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student name or roll..."
                />
              )}
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE BODY ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "4px 0",
          paddingBottom: isReady && rows.length > 0 ? "80px" : "0",
        }}
      >
        {/* Empty state — no class/subject yet */}
        {!isReady && (
          <div
            style={{
              padding: "56px 24px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            <BookOpen
              size={52}
              color="#cbd5e1"
              style={{ margin: "0 auto 14px" }}
            />
            <div
              style={{
                fontSize: "14px",
                fontWeight: "600",
                color: "#64748b",
              }}
            >
              {!selectedCS
                ? "Select a class to get started"
                : "Now select a subject"}
            </div>
            <div style={{ fontSize: "12px", marginTop: "6px" }}>
              Then choose a date to mark attendance
            </div>
          </div>
        )}

        {/* Loading */}
        {isReady && loading && (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            Loading students…
          </div>
        )}

        {/* No students */}
        {isReady && !loading && rows.length === 0 && (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            No students found for this class.
          </div>
        )}

        {/* Student rows */}
        {isReady && !loading && filteredRows.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filteredRows.map((r, idx) => {
              const photoUrl = r.photo
                ? r.photo.startsWith("http")
                  ? r.photo
                  : `${API_URL}${r.photo}`
                : "";

              return (
                <div
                  key={r.student_id}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f3f4f6",
                    borderBottom: "1px solid #e2e8f0",
                    padding: "10px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    transition: "background 0.15s ease",
                  }}
                >
                  {/* Avatar */}
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt=""
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "50%",
                        objectFit: "cover",
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <img
                      src={
                        (r.gender || "").toLowerCase() === "female"
                          ? "/assets/Student-Girl-Icon.png"
                          : "/assets/Student-Boy-Icon.png"
                      }
                      alt=""
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "50%",
                        objectFit: "cover",
                        flexShrink: 0,
                      }}
                    />
                  )}

                  {/* Name + Roll */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: "700",
                        fontSize: "13.5px",
                        color: "#0f172a",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {r.name}
                    </div>
                    <div
                      style={{
                        fontSize: "11.5px",
                        color: "#94a3b8",
                        marginTop: "1px",
                      }}
                    >
                      Roll: #{r.roll_no} • Reg: #{r.regd_no}
                    </div>
                  </div>

                  {/* P / A / L buttons */}
                  <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => updateStatus(r.student_id, "P")}
                      title="Present"
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        border: "none",
                        background: r.status === "P" ? "#16a34a" : "#f1f5f9",
                        color: r.status === "P" ? "#ffffff" : "#64748b",
                        fontWeight: "700",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r.student_id, "A")}
                      title="Absent"
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        border: "none",
                        background: r.status === "A" ? "#dc2626" : "#f1f5f9",
                        color: r.status === "A" ? "#ffffff" : "#64748b",
                        fontWeight: "700",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <X size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r.student_id, "L")}
                      title="Late"
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        border: "none",
                        background: r.status === "L" ? "#d97706" : "#f1f5f9",
                        color: r.status === "L" ? "#ffffff" : "#64748b",
                        fontWeight: "700",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <Clock3 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Save success/error message */}
        {saveMsg && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              fontSize: "13px",
              fontWeight: "600",
              textAlign: "center",
              marginTop: "12px",
              marginLeft: "16px",
              marginRight: "16px",
              background: saveMsg.includes("success") ? "#dcfce7" : "#fee2e2",
              color: saveMsg.includes("success") ? "#15803d" : "#b91c1c",
            }}
          >
            {saveMsg}
          </div>
        )}
      </div>

      {/* ── FIXED SAVE BUTTON (only when student list is loaded) ── */}
      {isReady && rows.length > 0 && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "12px 16px max(24px, calc(14px + env(safe-area-inset-bottom, 0px)))",
            background: "#ffffff",
            borderTop: "1px solid #e2e8f0",
            boxShadow: "0 -4px 12px rgba(0,0,0,0.05)",
            zIndex: 90,
          }}
        >
          <MobileButton
            variant="primary"
            fullWidth
            isLoading={saving}
            disabled={!rows.length}
            onClick={handleSave}
          >
            Save Attendance — {selectedSubjectName} ({date})
          </MobileButton>
        </div>
      )}
    </div>
  );
};

export default SubjectAttendancePage;
