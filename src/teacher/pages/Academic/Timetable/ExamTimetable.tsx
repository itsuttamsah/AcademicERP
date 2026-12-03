import React, { useEffect, useMemo, useState } from "react";
import NepaliDate from "nepali-date-converter";
import SearchableSelect from "../../../../components/SearchableSelect";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";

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
  const { token } = useTeacher();
  const { activeYear } = useSchedule();
  const [teacherName, setTeacherName] = useState("");
  const [examOptions, setExamOptions] = useState<{ value: string; label: string }[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [shiftOptions, setShiftOptions] = useState<{ value: string; label: string }[]>([]);
  const [selectedShift, setSelectedShift] = useState<string>("");
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchTeacherName = async () => {
      if (!token) return;

      try {
        const res = await fetch(`${API_URL}/api/teacher-portal/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) return;
        const teacher = await res.json();
        const fullName = [teacher?.first_name, teacher?.last_name].filter(Boolean).join(" ").trim();
        setTeacherName(fullName);
      } catch (error) {
        console.error("Failed to load teacher profile", error);
      }
    };

    fetchTeacherName();
  }, [token]);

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

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
        <div style={{ minWidth: 240 }}>
          <label style={labelStyle}>Exam Type</label>
          <SearchableSelect
            options={examOptions}
            value={selectedExamId}
            onChange={setSelectedExamId}
            placeholder="Select Exam Type"
            hideSearch={false}
          />
        </div>
        <div style={{ minWidth: 200 }}>
          <label style={labelStyle}>Shift (Optional)</label>
          <SearchableSelect
            options={shiftOptions}
            value={selectedShift}
            onChange={setSelectedShift}
            placeholder="All Shifts"
            hideSearch={false}
          />
        </div>
      </div>

      {loading ? (
        <div style={{ padding: "28px 20px", textAlign: "center", color: "#64748b" }}>Loading exam timetable...</div>
      ) : !selectedExamId ? (
        <div style={{ padding: "28px 20px", textAlign: "center", color: "#64748b" }}>Select an exam type to view your exam hall assignment.</div>
      ) : !hasAssignments ? (
        <div style={{ padding: "28px 20px", textAlign: "center", color: "#64748b" }}>
          No exam hall assignment found for you in this exam type.
        </div>
      ) : (
        <div style={{ overflowX: "auto", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
          <table style={{ width: "100%", minWidth: 700, borderCollapse: "collapse", background: "#fff" }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "2px solid #e2e8f0" }}>
                <th style={thStyle}>Date</th>
                <th style={thStyle}>Exam</th>
                <th style={thStyle}>Shift</th>
                <th style={{ ...thStyle, borderRight: "none" }}>Assigned Room</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((item, index) => (
                <tr 
                  key={`${item.exam_name}-${item.exam_date}-${item.room_label}-${index}`} 
                  style={{ 
                    background: index % 2 === 0 ? "#ffffff" : "#f9fafb",
                    borderBottom: "1px solid #e2e8f0",
                    transition: "background-color 0.2s ease",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "#f0f4f8"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = index % 2 === 0 ? "#ffffff" : "#f9fafb"; }}
                >
                  <td style={tdStyle}><strong>{formatNepaliDate(item.exam_date)}</strong></td>
                  <td style={{ ...tdStyle, fontWeight: 600, color: "#0f172a" }}>{item.exam_name}</td>
                  <td style={{ ...tdStyle, color: "#2563eb", fontWeight: 600 }}>{item.shift_name}</td>
                  <td style={{ ...tdStyle, color: "#0f766e", fontWeight: 700, background: "rgba(6, 182, 212, 0.08)", borderRadius: "4px", padding: "10px 12px", borderRight: "none" }}>
                    {item.room_label}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const labelStyle = {
  display: "block",
  marginBottom: 6,
  fontSize: 13,
  fontWeight: 600,
  color: "#334155",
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
  padding: "14px 12px",
  textAlign: "left" as const,
  fontSize: 12,
  color: "#334155",
  fontWeight: 700,
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
  background: "#f8fafc",
  borderBottom: "2px solid #e2e8f0",
  borderRight: "1px solid #e2e8f0",
};

const tdStyle = {
  padding: "14px 12px",
  textAlign: "left" as const,
  fontSize: 13,
  color: "#1f2937",
  lineHeight: "1.5",
  borderRight: "1px solid #e2e8f0",
};

export default ExamTimetable;
