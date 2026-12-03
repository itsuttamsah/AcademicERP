import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  NotebookPen,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import SearchableSelect from "../../../components/SearchableSelect";
import API_URL from "../../../config/api";
import { Spinner } from "@/components/ui/Spinner";
import { useTeacher } from "../../context/TeacherContext";
import { useSchedule } from "../../../context/ScheduleContext";

interface ExamOption {
  value: string;
  label: string;
}

interface AssignedClass {
  class_id: number | string;
  section_id?: number | string | null;
  class_name?: string;
  section_name?: string;
}

interface ScheduleRow {
  exam_date?: string;
  start_time?: string;
  end_time?: string;
  subject_name?: string;
  class_name?: string;
  shift_name?: string;
}

interface ExamApiRecord {
  id: number | string;
  is_active?: boolean;
  display_name?: string;
  name?: string;
  exam_name?: string;
}

const formatDate = (value?: string) => {
  if (!value) return "Date pending";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const classLabel = (assignedClass: AssignedClass) =>
  [assignedClass.class_name, assignedClass.section_name].filter(Boolean).join(" - ") || "Assigned class";

const ExaminationDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { activeYear } = useSchedule();
  const [examOptions, setExamOptions] = useState<ExamOption[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [assignedClasses, setAssignedClasses] = useState<AssignedClass[]>([]);
  const [scheduleRows, setScheduleRows] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    const loadOverview = async () => {
      setLoading(true);
      setError("");
      setScheduleRows([]);
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [examResponse, classResponse] = await Promise.all([
          fetch(`${API_URL}/api/exam-types?academic_year=${activeYear || ""}`, { headers }),
          fetch(`${API_URL}/api/teacher-portal/my-classes`, { headers }),
        ]);

        if (!examResponse.ok || !classResponse.ok) {
          throw new Error("Unable to load examination overview");
        }

        const [exams, classes] = await Promise.all([examResponse.json(), classResponse.json()]);
        const options = (exams as ExamApiRecord[] || [])
          .filter((exam) => exam.is_active !== false)
          .map((exam) => ({
            value: String(exam.id),
            label: exam.display_name || exam.name || exam.exam_name || `Exam ${exam.id}`,
          }));

        setExamOptions(options);
        setAssignedClasses(classes || []);
        setSelectedExamId((current) => current || options[0]?.value || "");
      } catch (loadError) {
        console.error("Failed to load examination dashboard", loadError);
        setError("Examination data could not be loaded right now.");
      } finally {
        setLoading(false);
      }
    };

    loadOverview();
  }, [activeYear, token]);

  useEffect(() => {
    if (!token || !selectedExamId || !activeYear || assignedClasses.length === 0) {
      return;
    }

    const loadSchedules = async () => {
      setScheduleLoading(true);
      try {
        const classIds = assignedClasses.map((item) => item.class_id).join(",");
        const response = await fetch(
          `${API_URL}/api/exam-schedules/report?exam_type_id=${selectedExamId}&class_ids=${classIds}&academic_year=${activeYear}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        setScheduleRows(response.ok ? await response.json() : []);
      } catch (scheduleError) {
        console.error("Failed to load examination schedules", scheduleError);
        setScheduleRows([]);
      } finally {
        setScheduleLoading(false);
      }
    };

    loadSchedules();
  }, [activeYear, assignedClasses, selectedExamId, token]);

  const upcomingSchedules = useMemo(
    () => [...scheduleRows]
      .filter((schedule) => !schedule.exam_date || new Date(schedule.exam_date) >= new Date())
      .sort((first, second) => String(first.exam_date || "").localeCompare(String(second.exam_date || "")))
      .slice(0, 4),
    [scheduleRows],
  );

  const selectedExamName = examOptions.find((exam) => exam.value === selectedExamId)?.label || "Selected examination";

  const metrics = [
    { label: "Available exams", value: examOptions.length, icon: GraduationCap, tone: "blue" },
    { label: "Assigned classes", value: assignedClasses.length, icon: Users, tone: "green" },
    { label: "Scheduled papers", value: scheduleRows.length, icon: CalendarDays, tone: "orange" },
    { label: "Upcoming papers", value: upcomingSchedules.length, icon: ClipboardCheck, tone: "red" },
  ];

  if (loading) {
    return (
      <div className="module-container exam-dashboard-page exam-dashboard-loading">
        <Spinner container size="lg" text="Loading examination overview..." />
      </div>
    );
  }

  return (
    <div className="module-container exam-dashboard-page">
      <header className="exam-dashboard-header">
        <div>
          <p className="exam-dashboard-eyebrow">Teacher workspace</p>
          <h1>Examination Dashboard</h1>
          <p className="exam-dashboard-intro">
            A focused view of your classes, examination schedule, and result work.
          </p>
        </div>
        <div className="exam-dashboard-filter">
          <label htmlFor="exam-dashboard-exam">Examination</label>
          <SearchableSelect
            options={examOptions}
            value={selectedExamId}
            onChange={(value) => setSelectedExamId(String(value || ""))}
            placeholder="Select examination"
            isClearable={false}
          />
        </div>
      </header>

      {error && <div className="exam-dashboard-alert">{error}</div>}

      <section className="exam-dashboard-metrics" aria-label="Examination summary">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <article className={`exam-dashboard-metric ${tone}`} key={label}>
            <div className="exam-dashboard-metric-icon"><Icon size={19} /></div>
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </article>
        ))}
      </section>

      <div className="exam-dashboard-grid">
        <section className="exam-dashboard-panel exam-dashboard-schedule">
          <div className="exam-dashboard-panel-heading">
            <div>
              <p className="exam-dashboard-eyebrow">{selectedExamName}</p>
              <h2>Upcoming examination</h2>
            </div>
            <button type="button" className="exam-dashboard-text-button" onClick={() => navigate("/teacher-portal/exam/schedule")}>
              View schedule <ArrowRight size={15} />
            </button>
          </div>

          {scheduleLoading ? (
            <div className="exam-dashboard-empty"><LoaderCircle className="exam-dashboard-spinner" size={22} /> Loading schedule...</div>
          ) : upcomingSchedules.length === 0 ? (
            <div className="exam-dashboard-empty">No upcoming papers are scheduled for your assigned classes.</div>
          ) : (
            <div className="exam-dashboard-schedule-list">
              {upcomingSchedules.map((schedule, index) => (
                <div className="exam-dashboard-schedule-row" key={`${schedule.subject_name}-${schedule.exam_date}-${index}`}>
                  <div className="exam-dashboard-date">{formatDate(schedule.exam_date)}</div>
                  <div className="exam-dashboard-subject">
                    <strong>{schedule.subject_name || "Subject pending"}</strong>
                    <span>{schedule.class_name || "Assigned class"}{schedule.shift_name ? ` · ${schedule.shift_name}` : ""}</span>
                  </div>
                  <span className="exam-dashboard-time">{schedule.start_time || "Time pending"}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="exam-dashboard-panel">
          <div className="exam-dashboard-panel-heading">
            <div>
              <p className="exam-dashboard-eyebrow">Your teaching load</p>
              <h2>Assigned classes</h2>
            </div>
            <Users size={20} className="exam-dashboard-heading-icon" />
          </div>
          {assignedClasses.length === 0 ? (
            <div className="exam-dashboard-empty">No classes are assigned to your account.</div>
          ) : (
            <div className="exam-dashboard-class-list">
              {assignedClasses.slice(0, 5).map((assignedClass) => (
                <div className="exam-dashboard-class-row" key={`${assignedClass.class_id}-${assignedClass.section_id || "all"}`}>
                  <span className="exam-dashboard-class-dot" />
                  <span>{classLabel(assignedClass)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="exam-dashboard-actions">
        <div>
          <p className="exam-dashboard-eyebrow">Continue working</p>
          <h2>Examination tools</h2>
        </div>
        <div className="exam-dashboard-action-list">
          <button type="button" onClick={() => navigate("/teacher-portal/exam/schedule")}><CalendarDays size={17} /> Exam schedule</button>
          <button type="button" onClick={() => navigate("/teacher-portal/exam/marks-entry")}><NotebookPen size={17} /> Marks entry</button>
          <button type="button" onClick={() => navigate("/teacher-portal/exam/marksheet")}><FileText size={17} /> Marksheets</button>
        </div>
      </section>
    </div>
  );
};

export default ExaminationDashboard;
