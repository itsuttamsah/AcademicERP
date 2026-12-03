import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, Inbox, MapPin } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import { MobilePageHeader, MobileSelect } from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface ExamAssignment {
  exam_name: string;
  shift_name: string;
  exam_date: string;
  room_label: string;
}

const normalizeName = (value?: string) =>
  (value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const formatNepaliDate = (value?: string) => {
  if (!value) return "--";
  try {
    const nd = new NepaliDate(new Date(value));
    return nd.format("YYYY/MM/DD");
  } catch {
    return value;
  }
};

const ExamTimetable: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [teacherName, setTeacherName] = useState("");
  const [examOptions, setExamOptions] = useState<MobileSelectOption[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [shiftOptions, setShiftOptions] = useState<MobileSelectOption[]>([]);
  const [selectedShift, setSelectedShift] = useState("");
  const [assignments, setAssignments] = useState<ExamAssignment[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch teacher profile to get current teacher's name
  useEffect(() => {
    const fetchTeacherName = async () => {
      if (!token) return;

      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) return;
        const teacher = await res.json();
        const fullName = [teacher?.first_name, teacher?.middle_name, teacher?.last_name].filter(Boolean).join(" ").trim();
        setTeacherName(fullName);
      } catch (error) {
        console.error("Failed to load teacher profile", error);
      }
    };

    fetchTeacherName();
  }, [token]);

  // Fetch Exam Types
  useEffect(() => {
    const fetchExamTypes = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setExamOptions([]);
          return;
        }

        const data = await res.json();
        const options = (data || []).map((exam: any) => ({
          value: String(exam.id),
          label: exam.name,
        }));

        setExamOptions(options);
        setSelectedExamId((current) => current || (options[0]?.value || ""));
      } catch (error) {
        console.error("Failed to load exam types", error);
        setExamOptions([]);
      }
    };

    fetchExamTypes();
  }, [activeYear, token]);

  // Fetch Shifts
  useEffect(() => {
    const fetchShifts = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/exam-shifts`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          setShiftOptions([]);
          return;
        }

        const data = await res.json();
        const options = (data || []).map((shift: any) => ({
          value: String(shift.id),
          label: shift.name,
        }));

        setShiftOptions(options);
        setSelectedShift("");
      } catch (error) {
        console.error("Failed to load shifts", error);
        setShiftOptions([]);
      }
    };

    fetchShifts();
  }, [token]);

  // Fetch Assignments matching Teacher Name, Exam Type, and Selected Shift
  useEffect(() => {
    const fetchExamTimetable = async () => {
      if (!token || !teacherName || !selectedExamId) {
        setAssignments([]);
        return;
      }

      setLoading(true);

      try {
        const headers = { Authorization: `Bearer ${token}` };
        const shiftRes = await fetch(`${API_URL}/api/exam-shifts`, { headers });
        const shifts = shiftRes.ok ? await shiftRes.json() : [];

        const shiftsToProcess = selectedShift
          ? shifts.filter((s: any) => String(s.id) === selectedShift)
          : shifts;

        const taskList: Promise<any>[] = [];

        shiftsToProcess.forEach((shift: any) => {
          taskList.push(
            (async () => {
              const roomRes = await fetch(
                `${API_URL}/api/exam-seat-plan/exam-rooms-full?exam_id=${selectedExamId}&shift_id=${shift.id}`,
                { headers }
              );
              const rooms = roomRes.ok ? await roomRes.json() : [];
              const roomMap = rooms.reduce((acc: Record<string, string>, room: any) => {
                acc[String(room.id)] = room.room_no || `Room ${room.id}`;
                return acc;
              }, {});

              const scheduleRes = await fetch(
                `${API_URL}/api/exam-seat-plan/examiner-schedules?exam_id=${selectedExamId}&shift_id=${shift.id}&academic_year=${activeYear || ""}`,
                { headers }
              );
              const schedule = scheduleRes.ok ? await scheduleRes.json() : [];

              return schedule
                .filter((entry: any) => normalizeName(entry.teacher_name) === normalizeName(teacherName))
                .map((entry: any) => ({
                  exam_name: examOptions.find((exam) => exam.value === selectedExamId)?.label || "Exam",
                  shift_name: shift.name,
                  exam_date: entry.exam_date,
                  room_label: roomMap[String(entry.room_id)] || `Room ${entry.room_id}`,
                }));
            })()
          );
        });

        const results = await Promise.all(taskList);
        const flattened = results.flat();
        flattened.sort((a: any, b: any) => {
          const dateA = new Date(a.exam_date).getTime();
          const dateB = new Date(b.exam_date).getTime();
          return dateA - dateB;
        });

        setAssignments(flattened);
      } catch (error) {
        console.error("Failed to load exam timetable", error);
        setAssignments([]);
      } finally {
        setLoading(false);
      }
    };

    fetchExamTimetable();
  }, [activeYear, examOptions, selectedExamId, selectedShift, teacherName, token]);

  const hasAssignments = useMemo(() => assignments.length > 0, [assignments]);
  const selectedExamName = examOptions.find((e) => e.value === selectedExamId)?.label || "Exam Timetable";

  const allShiftsOptions = useMemo(() => {
    return [{ value: "", label: "All Shifts" }, ...shiftOptions];
  }, [shiftOptions]);

  return (
    <div className="mob-dash et-page">
      <style>{`
        .et-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .et-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
          border: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          gap: 12px;
          position: relative;
          overflow: hidden;
        }
        .et-decor-line {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(to bottom, #0ea5e9, #0284c7);
        }
        .et-header-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
        }
        .et-date-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 700;
          color: #0369a1;
          background: #f0f9ff;
          padding: 4px 10px;
          border-radius: 20px;
          align-self: flex-start;
        }
        .et-title {
          font-size: 15px;
          font-weight: 850;
          color: #0f172a;
          line-height: 1.4;
          margin-bottom: 4px;
        }
        .et-info-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          color: #475569;
          font-weight: 600;
        }
        .et-room-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 800;
          color: #0f766e;
          background: rgba(6, 182, 212, 0.08);
          padding: 6px 12px;
          border-radius: 8px;
          margin-top: 2px;
        }
      `}</style>

      {/* Header controls Zone */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Exam Timetable"
          subtitle={selectedExamName}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <div style={{ display: "flex", gap: "10px", width: "100%", boxSizing: "border-box" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <MobileSelect
                  options={examOptions}
                  value={selectedExamId}
                  onChange={setSelectedExamId}
                  placeholder="Select Exam Type"
                  label="Exam Type"
                />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <MobileSelect
                  options={allShiftsOptions}
                  value={selectedShift}
                  onChange={setSelectedShift}
                  placeholder="All Shifts"
                  label="Shift"
                />
              </div>
            </div>
          }
        />
      </div>

      {/* Scrollable Duties timeline */}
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
            Loading timetable...
          </div>
        ) : !selectedExamId ? (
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
              No exam type selected
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              Select an exam type to view your assigned rooms.
            </div>
          </div>
        ) : !hasAssignments ? (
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
              No duty assignments found
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              No exam hall assignment was found for you in this exam type.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {assignments.map((item, idx) => (
              <div className="et-card" key={idx}>
                {/* Blue Accent strip */}
                <div className="et-decor-line" />

                {/* Date header */}
                <div className="et-header-row">
                  <div className="et-date-badge">
                    <Calendar size={13} color="#0369a1" />
                    <span>{formatNepaliDate(item.exam_date)}</span>
                  </div>
                </div>

                {/* Exam Title */}
                <div>
                  <div className="et-title">{item.exam_name}</div>
                </div>

                {/* Shift Details */}
                <div className="et-info-row">
                  <Clock size={14} color="#64748b" />
                  <span>Shift: <strong style={{ color: "#0f172a" }}>{item.shift_name}</strong></span>
                </div>

                {/* Assigned Room */}
                <div style={{ display: "flex" }}>
                  <div className="et-room-badge">
                    <MapPin size={14} color="#0f766e" />
                    <span>Assigned Room: {item.room_label}</span>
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

export default ExamTimetable;
