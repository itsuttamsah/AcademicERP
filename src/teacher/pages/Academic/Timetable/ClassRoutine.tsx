import React, { useEffect, useMemo, useState } from "react";
import SearchableSelect from "../../../../components/SearchableSelect";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const formatTime = (value?: string) => (value ? value.slice(0, 5) : "--:--");

const ClassRoutine: React.FC = () => {
  const { token } = useTeacher();
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchAssignedClasses = async () => {
      if (!token) return;

      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setClasses([]);
          setSelectedClass(null);
          return;
        }

        const data = await res.json();
        setClasses(data || []);
        if (data && data.length) {
          setSelectedClass(data[0]);
        }
      } catch (error) {
        console.error("Failed to load assigned classes", error);
        setClasses([]);
        setSelectedClass(null);
      }
    };

    fetchAssignedClasses();
  }, [token]);

  useEffect(() => {
    const fetchRoutine = async () => {
      if (!selectedClass?.class_id || !token) {
        setSchedule(null);
        return;
      }

      setLoading(true);

      try {
        const sectionParam = selectedClass.section_id ? `&section_id=${selectedClass.section_id}` : "";
        const res = await fetch(`${API_URL}/api/class-schedules?class_id=${selectedClass.class_id}${sectionParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setSchedule(null);
          return;
        }

        const data = await res.json();
        setSchedule(data || null);
      } catch (error) {
        console.error("Failed to load class routine", error);
        setSchedule(null);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutine();
  }, [selectedClass, token]);

  const periods = useMemo(() => {
    const map = new Map<string, any>();
    const entries = [...(schedule?.entries || [])];

    entries.forEach((entry: any) => {
      const key = String(entry.period_id ?? entry.period_name ?? "");
      if (!map.has(key)) {
        map.set(key, {
          period_name: entry.period_name ?? entry.period_id ?? key,
          start_time: entry.start_time,
          end_time: entry.end_time,
        });
      }
    });

    return Array.from(map.values()).sort((a: any, b: any) => Number(a.period_name) - Number(b.period_name));
  }, [schedule]);

  const byDay = useMemo(() => {
    const result: Record<string, any[]> = {};
    (schedule?.entries || []).forEach((entry: any) => {
      const day = entry.day_name || "";
      if (!result[day]) result[day] = [];
      result[day].push(entry);
    });
    return result;
  }, [schedule]);

  const activeDays = DAYS.filter((day) => byDay[day]?.length);
  const classOptions = classes.map((cls) => ({
    value: `${cls.class_id}|${cls.section_id || "default"}`,
    label: `${cls.class_name}${cls.section_name ? ` - ${cls.section_name}` : ""}`,
  }));

  return (
    <div style={{ padding: 20 }}>
      <div style={panelStyle}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 20 }}>
          <div>
            <label style={labelStyle}>Class - Section</label>
            <SearchableSelect
              options={classOptions}
              value={selectedClass ? `${selectedClass.class_id}|${selectedClass.section_id || "default"}` : ""}
              onChange={(value) => {
                const [classId, sectionId] = String(value).split("|");
                const match = classes.find(
                  (cls) =>
                    String(cls.class_id) === String(classId) &&
                    String(cls.section_id ?? "default") === String(sectionId ?? "default")
                );
                setSelectedClass(match || null);
              }}
              placeholder="Select Class - Section"
              hideSearch={false}
            />
          </div>
        </div>

        {!selectedClass ? (
          <div style={{ padding: "28px 20px", textAlign: "center", color: "#64748b" }}>
            You are not assigned as class teacher for any class section.
          </div>
        ) : loading ? (
          <div style={{ padding: "28px 20px", textAlign: "center", color: "#64748b" }}>Loading class routine...</div>
        ) : activeDays.length === 0 ? (
          <div style={{ padding: "32px 20px", textAlign: "center", color: "#64748b" }}>
            No routine found for {selectedClass.class_name}{selectedClass.section_name ? ` - ${selectedClass.section_name}` : ""}.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", minWidth: 820, borderCollapse: "collapse", background: "#fff" }}>
              <thead>
                <tr>
                  <th style={thStyle}>Day</th>
                  {periods.map((period: any, index: number) => (
                    <th key={`${period.period_name}-${index}`} style={{ ...thStyle, minWidth: 160 }}>
                      <div style={{ fontSize: 12, color: "#0f766e", fontWeight: 700 }}>Period {period.period_name}</div>
                      <div style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                        {formatTime(period.start_time)} - {formatTime(period.end_time)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeDays.map((day) => (
                  <tr key={day} style={{ borderTop: "1px solid #edf2f7" }}>
                    <td style={{ ...tdStyle, fontWeight: 700, color: "#0f766e", background: "#f8fafc" }}>{day}</td>
                    {periods.map((period: any, index: number) => {
                      const entry = byDay[day]?.find((item: any) => String(item.period_id ?? item.period_name) === String(period.period_name ?? period.period_id));

                      return (
                        <td key={`${day}-${period.period_name}-${index}`} style={{ ...tdStyle, padding: "10px 8px", background: entry ? "#f0fdf4" : "#ffffff" }}>
                          {entry ? (
                            <div style={{ display: "grid", gap: 4 }}>
                              <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 14 }}>{entry.subject_name || entry.subject || "Subject"}</div>
                              <div style={{ fontSize: 12, color: "#16a34a", fontWeight: 600 }}>{entry.teacher_name || "Teacher"}</div>
                            </div>
                          ) : (
                            <span style={{ color: "#cbd5e1", fontWeight: 600 }}>—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const panelStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
  padding: 20,
};

const labelStyle = {
  display: "block",
  marginBottom: 6,
  fontSize: 13,
  fontWeight: 600,
  color: "#334155",
};

const selectStyle = {
  width: "100%",
  border: "1px solid #dbe3ef",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 14,
  background: "#fff",
  color: "#0f172a",
  outline: "none",
};

const thStyle = {
  padding: "12px 10px",
  textAlign: "center" as const,
  fontSize: 12,
  color: "#475569",
  fontWeight: 700,
  background: "#f8fafc",
  borderBottom: "1px solid #e2e8f0",
};

const tdStyle = {
  padding: "12px 10px",
  textAlign: "center" as const,
  fontSize: 13,
  color: "#1f2937",
  verticalAlign: "top" as const,
};

export default ClassRoutine;
