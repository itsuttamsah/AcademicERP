import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(
    t.getDate(),
  ).padStart(2, "0")}`;
};

const AddAttendance: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [date, setDate] = useState<string>(() => getTodayBs());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchAssignedClass = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes?class_teacher_only=true`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          setAssignedClass(null);
          return;
        }
        const data = await res.json();
        setAssignedClass(data && data.length ? data[0] : null);
      } catch (error) {
        console.error("Failed to load assigned class", error);
        setAssignedClass(null);
      }
    };

    fetchAssignedClass();
  }, [token]);

  useEffect(() => {
    const loadStudents = async () => {
      if (!assignedClass?.class_id) {
        setRows([]);
        return;
      }

      setLoading(true);

      try {
        const classId = assignedClass.class_id;
        const sectionId = assignedClass.section_id;

        const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }`;

        const attendanceUrl = `${API_URL}/api/attendance/student?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }&date=${date}${activeYear ? `&academic_year=${activeYear}` : ""}`;

        const [studentsRes, attendanceRes] = await Promise.all([
          fetch(studentUrl, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(attendanceUrl, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const students = studentsRes.ok ? await studentsRes.json() : [];
        const existing = attendanceRes.ok ? await attendanceRes.json() : [];

        const map: Record<string, { status: string; remarks: string }> = {};
        existing.forEach((item: any) => {
          map[String(item.student_id)] = {
            status: item.status || "P",
            remarks: item.remarks || "",
          };
        });

        const mapped = students
          .map((student: any) => ({
            student_id: student.id,
            name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
            roll_no: student.roll_no ?? "",
            regd_no: student.registration_no || "",
            status: map[String(student.id)]?.status || "P",
            remarks: map[String(student.id)]?.remarks || "",
          }))
          .sort((a: any, b: any) => {
            const aRoll = Number(a.roll_no) || 0;
            const bRoll = Number(b.roll_no) || 0;
            return aRoll - bRoll;
          });

        setRows(mapped);
      } catch (error) {
        console.error("Failed to load attendance students", error);
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    loadStudents();
  }, [assignedClass, date, activeYear, token]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const matchName = (row.name || "").toLowerCase().includes(q);
      const matchRoll = String(row.roll_no || "").toLowerCase().includes(q);
      const matchRegd = String(row.regd_no || "").toLowerCase().includes(q);
      return matchName || matchRoll || matchRegd;
    });
  }, [rows, search]);

  const presentCount = rows.filter((row) => row.status === "P").length;
  const absentCount = rows.filter((row) => row.status === "A").length;
  const lateCount = rows.filter((row) => row.status === "L").length;
  const attendancePercent = rows.length ? Math.round((presentCount / rows.length) * 100) : 0;

  const handleStatusChange = (studentId: number, status: "P" | "A" | "L") => {
    setRows((prev) =>
      prev.map((row) =>
        row.student_id === studentId
          ? {
              ...row,
              status,
            }
          : row,
      ),
    );
  };

  const handleRemarksChange = (studentId: number, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.student_id === studentId
          ? {
              ...row,
              remarks: value,
            }
          : row,
      ),
    );
  };

  const handleSave = async () => {
    if (!assignedClass || !rows.length) return;

    setSaving(true);

    try {
      const payload = {
        class_id: Number(assignedClass.class_id),
        section_id: assignedClass.section_id ? Number(assignedClass.section_id) : null,
        date,
        academic_year: activeYear || null,
        records: rows.map((row) => ({
          student_id: row.student_id,
          status: row.status,
          remarks: row.remarks || "",
        })),
      };

      const res = await fetch(`${API_URL}/api/attendance/student`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result.error || "Failed to save attendance");
      }

      window.dispatchEvent(new Event("erp_data_changed"));
      alert("Attendance saved successfully.");
    } catch (error: any) {
      console.error("Save attendance error", error);
      alert(error.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  if (!assignedClass) {
    return (
      <div style={{ padding: "30px 20px" }}>
        <div style={panelStyle}>
          <h3 style={{ margin: 0, color: "#0f172a" }}>Not a Class Teacher</h3>
          <p style={{ margin: "10px 0 0", color: "#64748b" }}>
            You are not assigned as a class teacher for any class-section. Only the assigned
            class teacher can mark class attendance here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="sub-tab-content" style={{ padding: "16px 20px 20px 20px", paddingTop: "10px" }}>
      <div style={{ marginBottom: "0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "240px 220px", gap: "20px" }}>
          <div style={{ margin: 0 }}>
            <label style={labelStyle}>Assigned Class <span style={{ color: "#ef4444" }}>*</span></label>
            <div style={selectBoxStyle}>
              {assignedClass.class_name}
              {assignedClass.section_name ? ` - ${assignedClass.section_name}` : ""}
            </div>
          </div>

          <div style={{ margin: 0 }}>
            <label style={labelStyle}>Date <span style={{ color: "#ef4444" }}>*</span></label>
            <NepaliDatePicker
              mode="bs"
              value={date}
              onChange={(value: string) => setDate(value)}
              placeholder="Select date"
              style={{ width: "100%" }}
            />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "16px", marginTop: "16px" }}>
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={loading || !rows.length}
          />
          <div className="tbl-search-icon">
            <Search size={16} />
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button type="button" className="btn-reset" onClick={() => setSearch("")}>
            Reset
          </button>
          <button type="button" className="btn-save" onClick={handleSave} disabled={saving || !rows.length}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      <div className="data-table-wrap">
        <div className="data-table-container">
          <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ width: 90, textAlign: "center" }}>ROLL NO.</th>
                <th>STUDENT'S NAME</th>
                <th style={{ textAlign: "center", width: 220 }}>ATTENDANCE</th>
                <th style={{ width: 240 }}>REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "40px", color: "#94a3b8", fontSize: "13.5px" }}>
                    Loading students...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "36px", color: "#94a3b8", fontSize: "13.5px" }}>
                    No students found for the selected class.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.student_id}>
                    <td style={{ textAlign: "center", fontWeight: 600, color: "#475569" }}>{row.roll_no || "-"}</td>
                    <td style={{ fontWeight: 500, color: "#1e293b" }}>{row.name}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        {(["P", "A", "L"] as const).map((status) => {
                          const isActive = row.status === status;
                          const badge = BADGE[status];
                          const label = status === "P" ? "Present" : status === "A" ? "Absent" : "Leave";

                          return (
                            <label
                              key={status}
                              title={label}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "4px 10px",
                                borderRadius: "4px",
                                border: `1px solid ${isActive ? badge.border : "#d1d5db"}`,
                                background: isActive ? badge.bg : "#f8fafc",
                                color: isActive ? badge.color : "#64748b",
                                fontWeight: isActive ? 700 : 500,
                                fontSize: "12.5px",
                                cursor: "pointer",
                                transition: "all 0.12s ease",
                                userSelect: "none",
                                letterSpacing: "0.2px",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isActive}
                                onChange={() => handleStatusChange(row.student_id, status)}
                                style={{ width: "13px", height: "13px", accentColor: badge.color, cursor: "pointer" }}
                              />
                              {status}
                            </label>
                          );
                        })}
                      </div>
                    </td>
                    <td>
                      <input
                        type="text"
                        value={row.remarks || ""}
                        onChange={(e) => handleRemarksChange(row.student_id, e.target.value)}
                        placeholder="Optional remarks…"
                        style={{
                          width: "100%",
                          height: "30px",
                          padding: "0 8px",
                          border: "1px solid #d1d5db",
                          borderRadius: "3px",
                          fontSize: "12.5px",
                          color: "#334155",
                          outline: "none",
                          background: "#fff",
                          boxSizing: "border-box",
                        }}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {rows.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "12px",
            padding: "8px 4px",
            fontSize: "12.5px",
            color: "#64748b",
          }}
        >
          <span>
            Showing {filteredRows.length} of {rows.length} student{rows.length !== 1 ? "s" : ""}
          </span>
          <div style={{ display: "flex", gap: "16px", fontWeight: 600 }}>
            <span style={{ color: BADGE.P.color }}>P: {presentCount}</span>
            <span style={{ color: BADGE.A.color }}>A: {absentCount}</span>
            <span style={{ color: BADGE.L.color }}>L: {lateCount}</span>
          </div>
        </div>
      )}
    </div>
  );
};

const BADGE: Record<string, { bg: string; color: string; border: string }> = {
  P: { bg: "#dcfce7", color: "#16a34a", border: "#86efac" },
  A: { bg: "#fee2e2", color: "#dc2626", border: "#fca5a5" },
  L: { bg: "#fef9c3", color: "#ca8a04", border: "#fde047" },
};

const toolbarStyle = {
  display: "flex",
  gap: 12,
  flexWrap: "wrap" as const,
  alignItems: "flex-end",
  padding: "10px 0 18px",
};

const labelStyle = {
  display: "block",
  marginBottom: 4,
  fontSize: 12,
  fontWeight: 500,
  color: "#475569",
};

const selectBoxStyle = {
  border: "1px solid #dbe3ef",
  borderRadius: 6,
  background: "#fff",
  minHeight: 34,
  display: "flex",
  alignItems: "center",
  padding: "0 12px",
  fontSize: 14,
  color: "#1f2937",
  fontWeight: 500,
  minWidth: 220,
};

const panelStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
  padding: 18,
};

export default AddAttendance;
