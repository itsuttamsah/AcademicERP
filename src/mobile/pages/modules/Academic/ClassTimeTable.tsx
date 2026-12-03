import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, BookOpen, User, Inbox } from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { MobilePageHeader, MobileSelect } from "../../../components";
import type { MobileSelectOption } from "../../../components";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const formatTime = (value?: string) => {
  if (!value) return "--:--";
  // Convert 24hr format HH:MM:SS to 12hr HH:MM AM/PM format
  const parts = value.split(":");
  if (parts.length < 2) return value;
  let hour = parseInt(parts[0], 10);
  const min = parts[1];
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  hour = hour ? hour : 12; // the hour '0' should be '12'
  return `${String(hour).padStart(2, "0")}:${min} ${ampm}`;
};

interface ClassScheduleEntry {
  day_name: string;
  period_id: number;
  period_name: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  subject: string;
  teacher_name: string;
}

const ClassTimeTable: React.FC = () => {
  const navigate = useNavigate();
  const { token, user } = useTeacher();

  const [classes, setClasses] = useState<any[]>([]);
  const [selectedCS, setSelectedCS] = useState("");
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Initialize selected day to today
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const todayIndex = new Date().getDay(); // 0 is Sunday, 1 is Monday, etc.
    return DAYS[todayIndex];
  });

  // Fetch classes where the teacher teaches or is class teacher
  useEffect(() => {
    const fetchAssignedClasses = async () => {
      if (!token) return;

      try {
        const isCoordinator = user?.role === "coordinator";
        const endpoint = isCoordinator
          ? "/api/teacher-portal/my-coordinator-classes"
          : "/api/teacher-portal/my-classes?class_teacher_only=true";

        const res = await fetch(`${API_URL}${endpoint}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setClasses(data || []);
          if (data && data.length) {
            setSelectedCS(`${data[0].class_id}|${data[0].section_id || ""}`);
          } else {
            setSelectedCS("");
          }
        } else {
          setClasses([]);
          setSelectedCS("");
        }
      } catch (error) {
        console.error("Failed to load assigned classes", error);
        setClasses([]);
        setSelectedCS("");
      }
    };
    fetchAssignedClasses();
  }, [token, user?.role]);

  // Fetch Class Routine when class changes
  useEffect(() => {
    const fetchRoutine = async () => {
      if (!selectedCS || !token) {
        setSchedule(null);
        return;
      }

      setLoading(true);
      const [classId, sectionId] = selectedCS.split("|");
      const sectionParam = sectionId ? `&section_id=${sectionId}` : "";

      try {
        const res = await fetch(`${API_URL}/api/class-schedules?class_id=${classId}${sectionParam}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setSchedule(data || null);
        } else {
          setSchedule(null);
        }
      } catch (error) {
        console.error("Failed to load class routine", error);
        setSchedule(null);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutine();
  }, [selectedCS, token]);

  const classOptions: MobileSelectOption[] = [...classes]
    .sort((a, b) => {
      const aLabel = `${a.class_name || ""}${a.section_name ? ` - ${a.section_name}` : ""}`.toLowerCase();
      const bLabel = `${b.class_name || ""}${b.section_name ? ` - ${b.section_name}` : ""}`.toLowerCase();
      return aLabel.localeCompare(bLabel, undefined, { numeric: true, sensitivity: "base" });
    })
    .map((cls) => ({
      value: `${cls.class_id}|${cls.section_id || ""}`,
      label: `${cls.class_name}${cls.section_name ? ` - ${cls.section_name}` : ""}`,
    }));

  const allEntries = useMemo<ClassScheduleEntry[]>(() => {
    if (!schedule || !schedule.entries) return [];
    return schedule.entries;
  }, [schedule]);

  // Group entries by day
  const byDay = useMemo(() => {
    const result: Record<string, ClassScheduleEntry[]> = {};
    DAYS.forEach((day) => {
      result[day] = [];
    });
    allEntries.forEach((entry) => {
      const day = entry.day_name;
      if (result[day]) {
        result[day].push(entry);
      }
    });
    // Sort entries by period/start_time
    DAYS.forEach((day) => {
      result[day].sort((a, b) => {
        if (a.start_time && b.start_time) {
          return a.start_time.localeCompare(b.start_time);
        }
        return a.period_id - b.period_id;
      });
    });
    return result;
  }, [allEntries]);

  const activeDayEntries = byDay[selectedDay] || [];

  const selectedCSObj = classes.find(
    (cls) => `${cls.class_id}|${cls.section_id || ""}` === selectedCS
  );
  const classLabel = selectedCSObj
    ? `${selectedCSObj.class_name}${selectedCSObj.section_name ? ` - ${selectedCSObj.section_name}` : ""}`
    : "Class Routine";

  return (
    <div className="mob-dash ctt-page">
      <style>{`
        .ctt-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .day-tab-container {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding: 12px 16px;
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          scrollbar-width: none;
        }
        .day-tab-container::-webkit-scrollbar {
          display: none;
        }
        .day-tab {
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 13.5px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: all 0.2s ease;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #64748b;
        }
        .day-tab.active {
          background: linear-gradient(135deg, #0d9488, #0f766e);
          color: #ffffff;
          border-color: transparent;
          box-shadow: 0 4px 10px rgba(13, 148, 136, 0.25);
        }
        .period-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
          border: 1px solid #e2e8f0;
          display: flex;
          gap: 14px;
          position: relative;
          overflow: hidden;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .period-card:active {
          transform: scale(0.98);
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.02);
        }
        .period-left {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border-right: 1.5px dashed #e2e8f0;
          padding-right: 14px;
          min-width: 65px;
          flex-shrink: 0;
        }
        .period-number {
          font-size: 12px;
          font-weight: 800;
          color: #0d9488;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
        }
        .period-time {
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
          text-align: center;
          line-height: 1.3;
        }
        .period-right {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .period-subject {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 6px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .period-teacher {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12.5px;
          font-weight: 700;
          color: #475569;
        }
        .period-decor-line {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(to bottom, #0d9488, #0f766e);
        }
      `}</style>

      {/* ── FROZEN ZONE ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Class Routine"
          subtitle={classLabel}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <MobileSelect
              options={classOptions}
              value={selectedCS}
              onChange={setSelectedCS}
              placeholder="Select Class - Section"
            />
          }
        />

        {/* Day Horizontal Selection tabs */}
        <div className="day-tab-container">
          {DAYS.map((day) => {
            const isActive = selectedDay === day;
            const count = byDay[day]?.length || 0;
            return (
              <div
                key={day}
                className={`day-tab ${isActive ? "active" : ""}`}
                onClick={() => setSelectedDay(day)}
              >
                {day} {count > 0 ? `(${count})` : ""}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── SCROLLABLE TIMELINE ZONE ── */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          padding: "16px",
        }}
      >
        {loading ? (
          <div
            style={{
              padding: "40px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            Loading schedule...
          </div>
        ) : !selectedCS ? (
          <div
            style={{
              padding: "56px 24px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            <Inbox
              size={56}
              color="#cbd5e1"
              style={{ margin: "0 auto 16px" }}
            />
            <div
              style={{
                fontSize: "15px",
                fontWeight: "700",
                color: "#64748b",
              }}
            >
              No class section selected
            </div>
          </div>
        ) : activeDayEntries.length === 0 ? (
          <div
            style={{
              padding: "56px 24px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            <Inbox
              size={56}
              color="#cbd5e1"
              style={{ margin: "0 auto 16px" }}
            />
            <div
              style={{
                fontSize: "15px",
                fontWeight: "700",
                color: "#64748b",
              }}
            >
              No classes scheduled
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              There are no classes scheduled for {selectedDay} in this class.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {activeDayEntries.map((entry, idx) => (
              <div className="period-card" key={idx}>
                {/* Visual gradient line at left edge */}
                <div className="period-decor-line" />

                {/* Left Section: Period # + Time */}
                <div className="period-left">
                  <div className="period-number">
                    P. {entry.period_name || entry.period_id}
                  </div>
                  <div className="period-time">
                    <div>{formatTime(entry.start_time)}</div>
                    <div style={{ margin: "2px 0", color: "#cbd5e1" }}>↓</div>
                    <div>{formatTime(entry.end_time)}</div>
                  </div>
                </div>

                {/* Right Section: Subject + Teacher */}
                <div className="period-right">
                  <div className="period-subject">
                    {entry.subject_name || entry.subject || "Subject"}
                  </div>
                  <div className="period-teacher">
                    <User size={13} color="#0d9488" />
                    <span>{entry.teacher_name || "Unassigned"}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClassTimeTable;
