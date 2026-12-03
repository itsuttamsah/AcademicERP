import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileButton,
  MobileBadge,
} from "../../../components";

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

type StatusCode = "P" | "A" | "L";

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

const ClassAttendancePage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [date, setDate] = useState<string>(() => getTodayBs());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setAssignedClass(data?.length ? data[0] : null))
      .catch(() => setAssignedClass(null));
  }, [token]);

  useEffect(() => {
    if (!assignedClass?.class_id) {
      setRows([]);
      return;
    }
    setLoading(true);
    const classId = assignedClass.class_id;
    const sectionId = assignedClass.section_id;

    const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}${sectionId ? `&section_id=${sectionId}` : ""}`;
    const attendanceUrl = `${API_URL}/api/attendance/student?class_id=${classId}${sectionId ? `&section_id=${sectionId}` : ""}&date=${date}${activeYear ? `&academic_year=${activeYear}` : ""}`;

    Promise.all([
      fetch(studentUrl, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(attendanceUrl, { headers: { Authorization: `Bearer ${token}` } }),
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
  }, [assignedClass, date, activeYear, token]);

  const updateStatus = (studentId: number, status: StatusCode) => {
    setRows((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, status } : r)),
    );
  };

  const setAllStatus = (status: StatusCode) => {
    setRows((prev) => prev.map((r) => ({ ...r, status })));
  };

  const handleSave = async () => {
    if (!assignedClass?.class_id || !rows.length) return;
    setSaving(true);
    setSaveMsg("");

    const payload = {
      class_id: assignedClass.class_id,
      section_id: assignedClass.section_id || null,
      attendance_date: date,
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
        setSaveMsg("Failed to save attendance.");
      }
    } catch {
      setSaveMsg("Network error saving attendance.");
    } finally {
      setSaving(false);
    }
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(q) || String(r.roll_no).includes(q),
    );
  }, [rows, search]);

  const presentCount = rows.filter((r) => r.status === "P").length;
  const absentCount = rows.filter((r) => r.status === "A").length;
  const lateCount = rows.filter((r) => r.status === "L").length;

  const classTitle = assignedClass
    ? `${assignedClass.class_name}${assignedClass.section_name ? ` - ${assignedClass.section_name}` : ""}`
    : "Class Attendance";

  // Shared style builder for the P/A/L text buttons
  const statusBtnStyle = (
    active: boolean,
    activeColor: string,
  ): React.CSSProperties => ({
    width: "32px",
    height: "32px",
    borderRadius: "8px",
    border: "none",
    background: active ? activeColor : "#f1f5f9",
    color: active ? "#ffffff" : "#64748b",
    fontWeight: 800,
    fontSize: "13px",
    lineHeight: 1,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  });

  return (
    <div className="mob-dash ca-page">
      {/* Fixed-height layout: header freezes, only student list scrolls */}
      <style>{`
        .ca-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
      `}</style>

      {/* ── FROZEN ZONE: teal header + date picker + badges + search ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title={classTitle}
          subtitle={`Class Teacher Attendance • ${rows.length} Students`}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Date Selection */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <label
                  style={{
                    display: "block",
                    fontSize: "11px",
                    fontWeight: "700",
                    color: "#475569",
                  }}
                >
                  ATTENDANCE DATE (B.S.)
                </label>
                <NepaliDatePicker value={date} onChange={setDate} />
              </div>

              {/* Attendance Summary Badges & Quick Toggles */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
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

              {/* Search Bar */}
              <MobileSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search student name or roll..."
              />
            </>
          }
        />
      </div>

      {/* ── SCROLLABLE ZONE: only student rows move ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "4px 0",
          paddingBottom: "80px",
        }}
      >
        {loading ? (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            Loading students...
          </div>
        ) : !assignedClass ? (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            No class assigned for class teacher attendance.
          </div>
        ) : filteredRows.length === 0 ? (
          <div
            style={{
              padding: "30px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "13.5px",
            }}
          >
            No students found.
          </div>
        ) : (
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
                    transition: "background 0.15s ease",
                    padding: "10px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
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

                  {/* Status Buttons P / A / L (text only, no icons) */}
                  <div
                    style={{
                      display: "flex",
                      gap: "4px",
                      flexShrink: 0,
                    }}
                  >
                    <button
                      type="button"
                      aria-label="Mark Present"
                      onClick={() => updateStatus(r.student_id, "P")}
                      style={statusBtnStyle(r.status === "P", "#16a34a")}
                    >
                      P
                    </button>
                    <button
                      type="button"
                      aria-label="Mark Absent"
                      onClick={() => updateStatus(r.student_id, "A")}
                      style={statusBtnStyle(r.status === "A", "#dc2626")}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      aria-label="Mark Late"
                      onClick={() => updateStatus(r.student_id, "L")}
                      style={statusBtnStyle(r.status === "L", "#d97706")}
                    >
                      L
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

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

      {/* ── FIXED SAVE BUTTON BAR ── */}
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
          Save Attendance ({date})
        </MobileButton>
      </div>
    </div>
  );
};

export default ClassAttendancePage;
