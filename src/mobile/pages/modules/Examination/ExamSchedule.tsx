import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, BookOpen, Layers, Inbox, Award } from "lucide-react";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import { MobilePageHeader, MobileSelect, MobileSearchInput } from "../../../components";
import type { MobileSelectOption } from "../../../components";

interface ExamType {
  id: number;
  name: string;
}

interface ExamScheduleRow {
  class_id: number;
  class_name: string;
  subject_id: number;
  subject_name: string;
  subject_type: string;
  exam_date: string;
  shift_name: string;
  start_time: string;
  end_time: string;
}

const formatDate = (value?: string) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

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

const ExamSchedule: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  const [examTypes, setExamTypes] = useState<ExamType[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [scheduleRows, setScheduleRows] = useState<ExamScheduleRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Fetch Exam Types
  useEffect(() => {
    const fetchExamTypes = async () => {
      if (!token) return;
      try {
        const response = await fetch(
          `${API_URL}/api/exam-types?academic_year=${activeYear || ""}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.ok) {
          const data = await response.json();
          setExamTypes(data || []);
          if (data && data.length) {
            setSelectedExamId(String(data[0].id));
          }
        }
      } catch (error) {
        console.error("Failed to load exam types", error);
      }
    };
    fetchExamTypes();
  }, [activeYear, token]);

  // Fetch Exam Schedule when Exam Type changes
  useEffect(() => {
    const fetchSchedule = async () => {
      if (!selectedExamId || !token) {
        setScheduleRows([]);
        return;
      }
      setLoading(true);
      try {
        const response = await fetch(
          `${API_URL}/api/exam-schedules/report?exam_type_id=${selectedExamId}&academic_year=${activeYear || ""}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.ok) {
          const data = await response.json();
          setScheduleRows(data || []);
        } else {
          setScheduleRows([]);
        }
      } catch (error) {
        console.error("Failed to load exam schedule", error);
        setScheduleRows([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
  }, [selectedExamId, activeYear, token]);

  const examOptions: MobileSelectOption[] = examTypes.map((exam) => ({
    value: String(exam.id),
    label: exam.name || "Unnamed Exam",
  }));

  // Filter and Sort Schedule Rows by Exam Date
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = [...scheduleRows];
    if (q) {
      rows = rows.filter(
        (r) =>
          (r.class_name && r.class_name.toLowerCase().includes(q)) ||
          (r.subject_name && r.subject_name.toLowerCase().includes(q)) ||
          (r.shift_name && r.shift_name.toLowerCase().includes(q))
      );
    }
    // Sort primarily by Date, then class, then start time
    rows.sort((a, b) => {
      const dateA = a.exam_date || "";
      const dateB = b.exam_date || "";
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      const classA = a.class_name || "";
      const classB = b.class_name || "";
      if (classA !== classB) return classA.localeCompare(classB);
      return a.start_time.localeCompare(b.start_time);
    });
    return rows;
  }, [scheduleRows, search]);

  const selectedExamName = examTypes.find((e) => String(e.id) === selectedExamId)?.name || "Exam Schedule";

  return (
    <div className="mob-dash es-page">
      <style>{`
        .es-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #f8fafc;
          flex: none;
        }
        .exam-row-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
          border: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          gap: 10px;
          position: relative;
          overflow: hidden;
        }
        .exam-date-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 700;
          color: #0d9488;
          background: #f0fdfa;
          padding: 4px 10px;
          border-radius: 20px;
          align-self: flex-start;
        }
        .exam-details-row {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .exam-subject-info {
          flex: 1;
          min-width: 0;
        }
        .exam-subject-title {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .exam-class-tag {
          font-size: 12px;
          color: #64748b;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .exam-time-info {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 3px;
          text-align: right;
          flex-shrink: 0;
        }
        .exam-time-text {
          font-size: 12.5px;
          font-weight: 700;
          color: #334155;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .exam-shift-text {
          font-size: 11px;
          color: #64748b;
          font-weight: 600;
        }
        .exam-decor-line {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 4px;
          background: linear-gradient(to bottom, #0d9488, #0f766e);
        }
        .exam-type-tag {
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          background: #f1f5f9;
          color: #475569;
          padding: 2px 6px;
          border-radius: 4px;
          margin-left: 8px;
        }
      `}</style>

      {/* ── FROZEN ZONE ── */}
      <div style={{ flexShrink: 0, position: "relative", zIndex: 40 }}>
        <MobilePageHeader
          title="Exam Schedule"
          subtitle={selectedExamName}
          onBack={() => navigate("/mobile-app/dashboard")}
          stickyControls={
            <>
              {/* Exam type selector */}
              <MobileSelect
                options={examOptions}
                value={selectedExamId}
                onChange={setSelectedExamId}
                placeholder="Select Exam Type"
              />

              {/* Search Bar */}
              {selectedExamId && scheduleRows.length > 0 && (
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search by class or subject…"
                />
              )}
            </>
          }
        />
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
          </div>
        ) : filteredRows.length === 0 ? (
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
              No schedule available
            </div>
            <div style={{ fontSize: "12.5px", marginTop: "6px" }}>
              No exam schedule has been configured for {selectedExamName} yet.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {filteredRows.map((row, idx) => (
              <div className="exam-row-card" key={idx}>
                {/* Accent line on left */}
                <div className="exam-decor-line" />

                {/* Exam Date Header */}
                <div className="exam-date-badge">
                  <Calendar size={13} color="#0d9488" />
                  <span>{formatDate(row.exam_date)}</span>
                </div>

                {/* Subject Details & Time */}
                <div className="exam-details-row">
                  {/* Subject Info */}
                  <div className="exam-subject-info">
                    <div className="exam-subject-title">
                      {row.subject_name}
                      <span className="exam-type-tag">{row.subject_type || "Theory"}</span>
                    </div>
                    <div className="exam-class-tag">
                      <Layers size={12} color="#0d9488" />
                      <span>Class {row.class_name}</span>
                    </div>
                  </div>

                  {/* Time slots */}
                  <div className="exam-time-info">
                    <div className="exam-time-text">
                      <Clock size={13} color="#334155" />
                      <span>{formatTime(row.start_time)}</span>
                    </div>
                    <div className="exam-shift-text">
                      {row.shift_name || "Regular Shift"}
                    </div>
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

export default ExamSchedule;
