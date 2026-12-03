import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import SearchableSelect from "../../../../components/SearchableSelect";
import { TableSpinner } from "@/components/ui/Spinner";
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
  const { token, user } = useTeacher();
  const { activeYear } = useSchedule();
  
  const teacher_id = user?.teacher_id;

  const [teachingClasses, setTeachingClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [rows, setRows] = useState<any[]>([]);
  const [date, setDate] = useState<string>(() => getTodayBs());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Fetch teaching classes
  useEffect(() => {
    const fetchTeachingClasses = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          setTeachingClasses([]);
          return;
        }
        const data = await res.json();
        setTeachingClasses(data || []);
        if (data && data.length) {
          setSelectedClass(data[0]);
        }
      } catch (error) {
        console.error("Failed to load teaching classes", error);
        setTeachingClasses([]);
      }
    };

    fetchTeachingClasses();
  }, [token]);

  // Fetch subjects for selected class
  useEffect(() => {
    const fetchSubjects = async () => {
      if (!selectedClass?.class_id || !token) {
        setSubjects([]);
        setSelectedSubject("");
        return;
      }

      try {
        const url = `${API_URL}/api/teacher-portal/my-subjects?class_id=${selectedClass.class_id}${
          selectedClass.section_id ? `&section_id=${selectedClass.section_id}` : ""
        }`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setSubjects([]);
          setSelectedSubject("");
          return;
        }

        const data = await res.json();
        setSubjects(data || []);
        if (data && data.length) {
          setSelectedSubject(String(data[0].id));
        }
      } catch (error) {
        console.error("Failed to load subjects", error);
        setSubjects([]);
        setSelectedSubject("");
      }
    };

    fetchSubjects();
  }, [selectedClass?.class_id, selectedClass?.section_id, token]);

  // Fetch students and attendance for selected class and date
  useEffect(() => {
    const loadStudents = async () => {
      if (!selectedClass?.class_id) {
        setRows([]);
        return;
      }

      setLoading(true);

      try {
        const classId = selectedClass.class_id;
        const sectionId = selectedClass.section_id;

        const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }`;

        const attendanceUrl = `${API_URL}/api/attendance/student?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }&date=${date}${activeYear ? `&academic_year=${activeYear}` : ""}${
          selectedSubject ? `&subject_id=${selectedSubject}` : ""
        }`;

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
  }, [selectedClass?.class_id, selectedClass?.section_id, date, activeYear, token, selectedSubject]);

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
        row.student_id === studentId ? { ...row, status } : row,
      ),
    );
  };

  const handleRemarksChange = (studentId: number, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.student_id === studentId ? { ...row, remarks: value } : row,
      ),
    );
  };

  const handleSave = async () => {
    if (!selectedClass || !date || rows.length === 0) {
      alert("Please fill all required fields and ensure students are loaded");
      return;
    }

    if (!selectedSubject) {
      alert("Please select a subject");
      return;
    }

    setSaving(true);
    try {
      const records = rows.map((row) => ({
        student_id: row.student_id,
        status: row.status,
        remarks: row.remarks || "",
      }));

      const payload = {
        class_id: selectedClass.class_id,
        section_id: selectedClass.section_id || null,
        date,
        academic_year: activeYear,
        subject_id: parseInt(selectedSubject),
        teacher_id,
        records,
      };



      const res = await fetch(`${API_URL}/api/attendance/student`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const error = await res.json();
        console.error('❌ Save failed:', { status: res.status, error });
        alert(`Failed to save: ${error.error || "Unknown error"}`);
        return;
      }

      const successData = await res.json();
      alert("Attendance saved successfully!");
    } catch (error) {
      console.error("❌ Network error while saving attendance:", error);
      alert("Failed to save attendance: " + (error instanceof Error ? error.message : "Network error"));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const newRows = rows.map((row) => ({
      ...row,
      status: "P",
      remarks: "",
    }));
    setRows(newRows);
  };

  // Use composite key for class-section to avoid conflicts when same class has multiple sections
  const classesOptions = teachingClasses.map((cls) => ({
    value: `${cls.class_id}|${cls.section_id || 'default'}`,
    label: `${cls.class_name}${cls.section_name ? ` - ${cls.section_name}` : "(No Section)"}`,
  }));

  const subjectsOptions = subjects.map((subj) => ({
    value: String(subj.id),
    label: subj.subject_name,
  }));

  return (
    <div style={{ padding: "var(--page-padding)", background: "#f8fafc", minHeight: "100vh" }}>
      {/* Filters Card */}
      <div style={filterCardStyle}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
          }}
        >
          <div>
            <label style={labelStyle}>
              Class - Section <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <SearchableSelect
              options={classesOptions}
              value={selectedClass ? `${selectedClass.class_id}|${selectedClass.section_id || 'default'}` : ""}
              onChange={(val) => {
                const [classId, sectionId] = val.split("|");
                const cls = teachingClasses.find(
                  (c) => c.class_id === parseInt(classId) && (c.section_id === (sectionId === 'default' ? null : parseInt(sectionId)))
                );
                setSelectedClass(cls || null);
              }}
              placeholder="Select Class - Section"
              hideSearch
            />
          </div>

          <div>
            <label style={labelStyle}>
              Subject <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <SearchableSelect
              options={subjectsOptions}
              value={selectedSubject}
              onChange={setSelectedSubject}
              placeholder="Select Subject"
            />
          </div>

          <div>
            <label style={labelStyle}>
              Date <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <NepaliDatePicker value={date} onChange={setDate} />
          </div>
        </div>
      </div>

      {/* Main content */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 280px",
          gap: 20,
        }}
      >
        {/* Table Section */}
        <div style={panelStyle}>
          <div style={headerRowStyle}>
            <div>
              <h3 style={titleStyle}>Attendance Entry</h3>
              <p style={subTitleStyle}>
                {subjects.find((s) => String(s.id) === selectedSubject)?.subject_name ? `${subjects.find((s) => String(s.id) === selectedSubject)?.subject_name} • ` : ""}
                {selectedClass?.class_name}{selectedClass?.section_name ? ` - ${selectedClass.section_name}` : ""} • {date}
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className="btn-reset"
                onClick={handleReset}
                disabled={saving || rows.length === 0}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-save"
                onClick={handleSave}
                disabled={saving || rows.length === 0}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="tbl-search" style={{ marginBottom: "16px", maxWidth: "255px" }}>
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              disabled={loading || rows.length === 0}
            />
            <div className="tbl-search-icon">
              <Search size={16} />
            </div>
          </div>

          {/* Table */}
          <div style={{ overflow: "hidden", borderRadius: 10, border: "1px solid #e2e8f0" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
              <thead style={{ background: "#f1f5f9" }}>
                <tr>
                  <th style={thStyle}>Roll</th>
                  <th style={thStyle}>Student Name</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSpinner colSpan={4} text="Loading students..." />
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: "32px 20px", textAlign: "center", color: "#64748b" }}>
                      <div style={{ fontSize: 14 }}>No students found</div>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.student_id} style={{ borderTop: "1px solid #edf2f7", hover: { background: "#f8fafc" } }}>
                      <td style={{ ...tdStyle, fontWeight: 500 }}>{row.roll_no || "-"}</td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: 18, fontWeight: 500 }}>{row.name}</td>
                      <td style={tdStyle}>
                        <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
                          <StatusButton
                            label="P"
                            isActive={row.status === "P"}
                            onClick={() => handleStatusChange(row.student_id, "P")}
                            color="#16a34a"
                            title="Present"
                          />
                          <StatusButton
                            label="A"
                            isActive={row.status === "A"}
                            onClick={() => handleStatusChange(row.student_id, "A")}
                            color="#dc2626"
                            title="Absent"
                          />
                          <StatusButton
                            label="L"
                            isActive={row.status === "L"}
                            onClick={() => handleStatusChange(row.student_id, "L")}
                            color="#ca8a04"
                            title="Late"
                          />
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => handleRemarksChange(row.student_id, e.target.value)}
                          placeholder="Remarks"
                          style={{
                            width: "100%",
                            padding: "6px 8px",
                            border: "1px solid #cbd5e1",
                            borderRadius: "4px",
                            fontSize: "12px",
                            outline: "none",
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

        {/* Right Panel - Summary */}
        <div style={panelStyle}>
          <h3 style={titleStyle}>Summary</h3>
          <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
            <StatCard label="Total" value={String(rows.length)} color="#0583ad" />
            <StatCard label="Present" value={String(presentCount)} color="#16a34a" />
            <StatCard label="Absent" value={String(absentCount)} color="#dc2626" />
            <StatCard label="Late" value={String(lateCount)} color="#ca8a04" />
            <StatCard label="Attendance %" value={`${attendancePercent}%`} color="#0f766e" />
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <div
    style={{
      border: "1px solid #e2e8f0",
      borderRadius: 12,
      background: "#f8fafc",
      padding: "12px 14px",
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
    }}
  >
    <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.3px" }}>{label}</div>
    <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}</div>
  </div>
);

const StatusButton: React.FC<{ label: string; isActive: boolean; onClick: () => void; color: string; title: string }> = ({
  label,
  isActive,
  onClick,
  color,
  title,
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    style={{
      width: "32px",
      height: "32px",
      borderRadius: "6px",
      border: isActive ? `2px solid ${color}` : "1px solid #cbd5e1",
      background: isActive ? color : "#f8fafc",
      color: isActive ? "#fff" : "#64748b",
      fontWeight: 600,
      fontSize: "12px",
      cursor: "pointer",
      transition: "all 0.2s",
      boxShadow: isActive ? `0 0 0 3px ${color}20` : "none",
    }}
  >
    {label}
  </button>
);

const labelStyle = {
  display: "block",
  marginBottom: 6,
  fontSize: 13,
  fontWeight: 600,
  color: "#334155",
};

const filterCardStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
  padding: "20px",
  marginBottom: "24px",
};

const panelStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
  padding: 20,
};

const headerRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  marginBottom: 20,
};

const titleStyle = {
  margin: 0,
  color: "#0f172a",
  fontSize: 18,
  fontWeight: 700,
};

const subTitleStyle = {
  margin: "6px 0 0",
  color: "#64748b",
  fontSize: 13,
};

const thStyle = {
  padding: "12px 10px",
  textAlign: "left" as const,
  fontSize: 12,
  color: "#475569",
  fontWeight: 700,
};

const tdStyle = {
  padding: "12px 10px",
  textAlign: "center" as const,
  fontSize: 14,
  color: "#1f2937",
};

export default AddAttendance;
