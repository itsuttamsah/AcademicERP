import React, { useEffect, useMemo, useState } from "react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import SearchableSelect from "../../../../components/SearchableSelect";
import { Spinner } from "@/components/ui/Spinner";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";

// Nepali months
const BS_MONTHS = [
  "",
  "Baishakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
};

const AttendanceSummary: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [assignedClass, setAssignedClass] = useState<any>(null);
  const [month, setMonth] = useState<string>(() => getTodayBs());
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, avgPercent: 0 });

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
    const loadSummary = async () => {
      if (!assignedClass?.class_id) {
        setRows([]);
        setStats({ total: 0, avgPercent: 0 });
        return;
      }

      setLoading(true);

      try {
        const classId = assignedClass.class_id;
        const sectionId = assignedClass.section_id;
        const [year, monthStr] = month.split("-");
        const monthNum = parseInt(monthStr, 10);

        // Fetch students
        const studentUrl = `${API_URL}/api/teacher-portal/students?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }`;

        const studentsRes = await fetch(studentUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const students = studentsRes.ok ? await studentsRes.json() : [];

        // Fetch monthly attendance summary from backend
        const summaryUrl = `${API_URL}/api/attendance/student/monthly-summary?class_id=${classId}${
          sectionId ? `&section_id=${sectionId}` : ""
        }&month=${monthNum}&academic_year=${activeYear || year}`;

        const summaryRes = await fetch(summaryUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const attendanceByStudent = summaryRes.ok ? await summaryRes.json() : {};

        // Map to table rows
        const mapped = students
          .map((student: any) => {
            const sid = String(student.id);
            const att = attendanceByStudent[sid]?.[monthNum] || {
              present_days: 0,
              absent_days: 0,
              leave_days: 0,
              total_days: 0,
            };
            const percent =
              att.total_days > 0 ? Math.round((att.present_days / att.total_days) * 100) : 0;

            return {
              student_id: student.id,
              name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
              roll_no: student.roll_no ?? "",
              regd_no: student.registration_no || "",
              present: att.present_days,
              absent: att.absent_days,
              late: att.leave_days,
              total: att.total_days,
              percent,
            };
          })
          .sort((a: any, b: any) => {
            const aRoll = Number(a.roll_no) || 0;
            const bRoll = Number(b.roll_no) || 0;
            return aRoll - bRoll;
          });

        setRows(mapped);

        // Compute stats
        const totalStudents = mapped.length;
        const avgPercent =
          totalStudents > 0
            ? Math.round(mapped.reduce((sum: number, r: any) => sum + r.percent, 0) / totalStudents)
            : 0;
        setStats({ total: totalStudents, avgPercent });
      } catch (error) {
        console.error("Failed to load attendance summary", error);
        setRows([]);
        setStats({ total: 0, avgPercent: 0 });
      } finally {
        setLoading(false);
      }
    };

    loadSummary();
  }, [assignedClass, month, token, activeYear]);

  if (!assignedClass) {
    return (
      <div style={{ padding: "30px 20px" }}>
        <div style={panelStyle}>
          <h3 style={{ margin: 0, color: "#0f172a" }}>Not a Class Teacher</h3>
          <p style={{ margin: "10px 0 0", color: "#64748b" }}>
            You are not assigned as a class teacher for any class-section.
          </p>
        </div>
      </div>
    );
  }

  const monthName = month ? BS_MONTHS[parseInt(month.split("-")[1], 10)] : "Select Month";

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
            <label style={labelStyle}>Month <span style={{ color: "#ef4444" }}>*</span></label>
            <SearchableSelect
              options={BS_MONTHS.slice(1).map((name, idx) => ({
                value: `2081-${String(idx + 1).padStart(2, "0")}`,
                label: name,
              }))}
              value={month}
              onChange={setMonth}
              placeholder="Select Month"
              hideSearch
            />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(140px, 1fr))", gap: 14, marginBottom: 18, marginTop: 16 }}>
        <StatCard label="Total Students" value={String(stats.total)} color="#0583ad" />
        <StatCard label="Average %" value={`${stats.avgPercent}%`} color="#2563eb" />
        <StatCard label="Month" value={monthName} color="#0f766e" />
      </div>

      <div style={panelStyle}>
        <div style={headerRowStyle}>
          <div>
            <h3 style={titleStyle}>Attendance Summary</h3>
            <p style={subTitleStyle}>Monthly attendance performance for {monthName}</p>
          </div>
        </div>

        {loading ? (
          <Spinner container text="Loading summary..." />
        ) : (
          <div style={{ overflow: "hidden", borderRadius: 10, border: "1px solid #e2e8f0" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
              <thead style={{ background: "#f8fafc" }}>
                <tr>
                  <th style={thStyle}>Roll</th>
                  <th style={thStyle}>Student Name</th>
                  <th style={thStyle}>Present</th>
                  <th style={thStyle}>Absent</th>
                  <th style={thStyle}>Late</th>
                  <th style={thStyle}>Total</th>
                  <th style={thStyle}>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: "22px", textAlign: "center", color: "#64748b" }}>
                      No attendance records found for this month.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.student_id} style={{ borderTop: "1px solid #edf2f7" }}>
                      <td style={tdStyle}>{row.roll_no || "-"}</td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: 18 }}>{row.name}</td>
                      <td style={{ ...tdStyle, color: "#16a34a", fontWeight: 600 }}>{row.present}</td>
                      <td style={{ ...tdStyle, color: "#dc2626", fontWeight: 600 }}>{row.absent}</td>
                      <td style={{ ...tdStyle, color: "#ca8a04", fontWeight: 600 }}>{row.late}</td>
                      <td style={tdStyle}>{row.total}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: row.percent >= 80 ? "#0f766e" : "#2563eb" }}>
                        {row.percent}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <div
    style={{
      background: "#ffffff",
      border: "1px solid #e2e8f0",
      borderRadius: 12,
      padding: "12px 14px",
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
    }}
  >
    <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
  </div>
);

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

const headerRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  marginBottom: 16,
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
  background: "#f8fafc",
};

const tdStyle = {
  padding: "12px 10px",
  textAlign: "center" as const,
  fontSize: 14,
  color: "#1f2937",
};

export default AttendanceSummary;
