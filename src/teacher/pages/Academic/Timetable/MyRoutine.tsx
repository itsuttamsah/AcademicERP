import React, { useEffect, useMemo, useState } from "react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const formatTime = (value?: string) => (value ? value.slice(0, 5) : "--:--");

const MyRoutine: React.FC = () => {
  const { token } = useTeacher();
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSchedule = async () => {
      if (!token) {
        setSchedule(null);
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/my-schedule`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setSchedule(null);
          return;
        }

        const data = await res.json();
        setSchedule(data || null);
      } catch (error) {
        console.error("Failed to load teacher routine", error);
        setSchedule(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSchedule();
  }, [token]);

  const periods = useMemo(() => {
    const map = new Map<string, any>();
    const entries = [...(schedule?.entries || []), ...(schedule?.optionals || [])];

    entries.forEach((entry: any) => {
      const key = String(entry.period_name ?? entry.period_id ?? "");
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
    const entries = [...(schedule?.entries || []), ...(schedule?.optionals || [])];
    entries.forEach((entry: any) => {
      const day = entry.day_name || "";
      if (!result[day]) result[day] = [];
      result[day].push(entry);
    });
    return result;
  }, [schedule]);

  const activeDays = DAYS.filter((day) => byDay[day]?.length);

  const emptyState = (
    <div style={{ padding: "48px 20px", textAlign: "center", color: "#64748b" }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>📅</div>
      <div style={{ fontWeight: 700, fontSize: 18, color: "#475569", marginBottom: 6 }}>No routine assigned</div>
      <div style={{ fontSize: 14 }}>Your assigned teaching timetable is not available yet.</div>
    </div>
  );

  return (
    <div style={{ padding: 20 }}>
      <div style={panelStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div>
            <h3 style={titleStyle}>My Routine</h3>
            <p style={subtitleStyle}>Weekly timetable of the classes and subjects assigned to you</p>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: "32px 20px", textAlign: "center", color: "#64748b" }}>Loading routine...</div>
        ) : activeDays.length === 0 ? (
          emptyState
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
                      const entry = byDay[day]?.find((item: any) => String(item.period_name ?? item.period_id) === String(period.period_name));

                      return (
                        <td key={`${day}-${period.period_name}-${index}`} style={{ ...tdStyle, padding: "10px 8px", background: entry ? "#ecfeff" : "#ffffff" }}>
                          {entry ? (
                            <div style={{ display: "grid", gap: 4 }}>
                              <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 14 }}>
                                {entry.class_name}{entry.section_name ? ` - ${entry.section_name}` : ""}
                              </div>
                              <div style={{ fontSize: 12, color: "#2563eb", fontWeight: 600 }}>{entry.subject || "Subject"}</div>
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

const titleStyle = {
  margin: 0,
  color: "#0f172a",
  fontSize: 18,
  fontWeight: 700,
};

const subtitleStyle = {
  margin: "6px 0 0",
  color: "#64748b",
  fontSize: 13,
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

export default MyRoutine;
