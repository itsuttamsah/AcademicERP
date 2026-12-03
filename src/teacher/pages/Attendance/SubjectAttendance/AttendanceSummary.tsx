import React, { useEffect, useState } from "react";
import SearchableSelect from "../../../../components/SearchableSelect";
import { TableSpinner } from "@/components/ui/Spinner";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import NepaliDate from "nepali-date-converter";

const BS_MONTHS = [
  "Baishakh",
  "Jestha",
  "Asar",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
  "Adhikosh",
];

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
};

const AttendanceSummary: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [teachingClasses, setTeachingClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [month, setMonth] = useState<string>(() => {
    const ym = getTodayBs();
    return String(Number(ym.split("-")[1]));
  });
  const [summaryData, setSummaryData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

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

  // Fetch monthly summary data
  useEffect(() => {
    const fetchSummary = async () => {
      if (!selectedClass?.class_id || !month) {
        setSummaryData(null);
        return;
      }

      setLoading(true);
      try {
        const url = `${API_URL}/api/attendance/student/monthly-summary?class_id=${
          selectedClass.class_id
        }${selectedClass.section_id ? `&section_id=${selectedClass.section_id}` : ""}&month=${month}${
          activeYear ? `&academic_year=${activeYear}` : ""
        }${selectedSubject ? `&subject_id=${selectedSubject}` : ""}`;

        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setSummaryData(null);
          return;
        }

        const data = await res.json();
        setSummaryData(data);
      } catch (error) {
        console.error("Failed to load summary", error);
        setSummaryData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [selectedClass?.class_id, selectedClass?.section_id, month, activeYear, token, selectedSubject]);

  // Build rows from summary data
  const rows: any[] = [];
  if (summaryData) {
    Object.entries(summaryData).forEach(([studentId, monthData]: any) => {
      const data = monthData[month];
      if (data) {
        rows.push({
          student_id: studentId,
          roll_no: studentId,
          present: data.present_days || 0,
          absent: data.absent_days || 0,
          late: data.leave_days || 0,
          total: data.total_days || 0,
          percent:
            data.total_days > 0 ? Math.round((data.present_days / data.total_days) * 100) : 0,
        });
      }
    });
  }

  // Calculate stats
  const totalStudents = rows.length;
  const totalPresent = rows.reduce((sum, r) => sum + r.present, 0);
  const totalDays = rows.reduce((sum, r) => sum + r.total, 0);
  const averagePercent = totalDays > 0 ? Math.round((totalPresent / totalDays) * 100) : 0;

  // Use composite key for class-section to avoid conflicts when same class has multiple sections
  const classesOptions = teachingClasses.map((cls) => ({
    value: `${cls.class_id}|${cls.section_id || 'default'}`,
    label: `${cls.class_name}${cls.section_name ? ` - ${cls.section_name}` : "(No Section)"}`,
  }));

  const subjectsOptions = subjects.map((subj) => ({
    value: String(subj.id),
    label: subj.subject_name,
  }));

  const monthsOptions = BS_MONTHS.map((m, idx) => ({
    value: String(idx + 1),
    label: m,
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
              Month <span style={{ color: "#ef4444" }}>*</span>
            </label>
            <SearchableSelect
              options={monthsOptions}
              value={month}
              onChange={setMonth}
              placeholder="Select Month"
              hideSearch
            />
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
              <h3 style={titleStyle}>Monthly Attendance Report</h3>
              <p style={subTitleStyle}>
                {subjects.find((s) => String(s.id) === selectedSubject)?.subject_name ? `${subjects.find((s) => String(s.id) === selectedSubject)?.subject_name} • ` : ""}
                {selectedClass?.class_name}{selectedClass?.section_name ? ` - ${selectedClass.section_name}` : ""} • {BS_MONTHS[Number(month) - 1] || ""}
              </p>
            </div>
          </div>

          {/* Table */}
          <div style={{ overflow: "hidden", borderRadius: 10, border: "1px solid #e2e8f0" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
              <thead style={{ background: "#f1f5f9" }}>
                <tr>
                  <th style={thStyle}>Roll</th>
                  <th style={thStyle}>Present</th>
                  <th style={thStyle}>Absent</th>
                  <th style={thStyle}>Late</th>
                  <th style={thStyle}>Total</th>
                  <th style={thStyle}>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSpinner colSpan={6} text="Loading summary..." />
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: "32px 20px", textAlign: "center", color: "#64748b" }}>
                      <div style={{ fontSize: 14 }}>No attendance data found</div>
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.student_id} style={{ borderTop: "1px solid #edf2f7" }}>
                      <td style={{ ...tdStyle, fontWeight: 500 }}>{row.roll_no}</td>
                      <td style={{ ...tdStyle, color: "#16a34a", fontWeight: 600 }}>{row.present}</td>
                      <td style={{ ...tdStyle, color: "#dc2626", fontWeight: 600 }}>{row.absent}</td>
                      <td style={{ ...tdStyle, color: "#ca8a04", fontWeight: 600 }}>{row.late}</td>
                      <td style={tdStyle}>{row.total}</td>
                      <td
                        style={{
                          ...tdStyle,
                          color: row.percent >= 80 ? "#0f766e" : "#2563eb",
                          fontWeight: 600,
                        }}
                      >
                        {row.percent}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Panel - Summary Stats */}
        <div style={panelStyle}>
          <h3 style={titleStyle}>Summary</h3>
          <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
            <StatCard label="Total Students" value={String(totalStudents)} color="#0583ad" />
            <StatCard label="Average %" value={`${averagePercent}%`} color="#0f766e" />
            <StatCard label="Month" value={BS_MONTHS[Number(month) - 1] || ""} color="#6366f1" />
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

export default AttendanceSummary;
