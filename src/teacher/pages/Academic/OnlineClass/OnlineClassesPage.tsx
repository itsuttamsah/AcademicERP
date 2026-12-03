import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Clock,
  Radio,
  CheckCircle,
  X,
  Edit,
  Play,
  Info,
  Calendar,
  Users,
  Mic,
  Video,
  Share2,
  MessageCircle,
  PhoneOff,
  Copy,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { Spinner } from "../../../../components/ui/Spinner";
import SearchableSelect from "../../../../components/SearchableSelect";
import NepaliDatePicker from "../../../../components/NepaliDatePicker";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { useSchedule } from "../../../../context/ScheduleContext";
import { adToBS, formatBSDate, toNepaliNum, BS_MONTH_NAMES_NP } from "../../../../utils/nepaliCalendar";
import Button from '../../../../components/ui/Button';

interface OnlineClass {
  id: string;
  subject: string;
  topic: string;
  class_name: string;
  section_name: string;
  class_id: string;
  section_id: string;
  date: string;
  start_time: string;
  end_time: string;
  duration: number;
  student_count: number;
  status: "UPCOMING" | "LIVE" | "COMPLETED" | "CANCELLED";
  meeting_id?: string;
  meeting_password?: string;
  meeting_link?: string;
  platform?: string;
  description?: string;
}

interface ClassData {
  id: string;
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
}

interface SubjectData {
  id: string;
  name: string;
}

// Helper function to format date as AD / BS without timezone drifting.
const formatDateWithNepali = (dateStr: string): string => {
  if (!dateStr) return "";

  try {
    const [year, month, day] = String(dateStr).split("-").map(Number);
    if (!year || !month || !day) return dateStr;

    const adDate = new Date(Date.UTC(year, month - 1, day));
    const bsDate = adToBS(adDate);
    const bsFormatted = formatBSDate(bsDate, { nepali: true });
    const adFormatted = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    return `${adFormatted} / ${bsFormatted}`;
  } catch (err) {
    return dateStr;
  }
};

const OnlineClassesPage: React.FC = () => {
  const { token } = useTeacher();
  const { activeYear } = useSchedule();

  // State Management
  const [onlineClasses, setOnlineClasses] = useState<OnlineClass[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"upcoming" | "today" | "completed" | "cancelled">("upcoming");
  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  // Dropdown data
  const [classesData, setClassesData] = useState<ClassData[]>([]);
  const [classSectionSubjects, setClassSectionSubjects] = useState<SubjectData[]>([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // Modal States
  const [showViewDetails, setShowViewDetails] = useState(false);
  const [detailsClass, setDetailsClass] = useState<OnlineClass | null>(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [showLiveClass, setShowLiveClass] = useState(false);
  const [liveClass, setLiveClass] = useState<OnlineClass | null>(null);
  const [showAlert, setShowAlert] = useState({ show: false, title: "", message: "", type: "success" as const });
  const [schedulingClass, setSchedulingClass] = useState(false);

  // Form States
  const [formData, setFormData] = useState({
    subject: "",
    class: "",
    section: "",
    topic: "",
    description: "",
    date: "",
    startTime: "",
    endTime: "",
    repeat: "does-not-repeat",
    platform: "school-virtual-classroom",
    allowStudentsToJoin: true,
    allowStudentsBeforeTeacher: false,
    joinBeforeDuration: 10,
    muteStudentsOnEntry: false,
    allowStudentChat: true,
    allowScreenSharing: true,
  });

  // Attendance tracking for live class
  const [attendance, setAttendance] = useState<{ [key: string]: "present" | "absent" | "late" }>({});
  const [liveClassDuration, setLiveClassDuration] = useState(0);

  // Fetch only the class-sections assigned to this teacher and then fetch subjects for the selected one
  useEffect(() => {
    if (!token) return;

    const fetchDropdownData = async () => {
      setLoadingDropdowns(true);
      try {
        const classRes = await fetch(`${API_URL}/api/teacher-portal/my-classes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (classRes.ok) {
          const assignedClasses = await classRes.json();
          setClassesData(Array.isArray(assignedClasses) ? assignedClasses : []);
        } else {
          setClassesData([]);
        }
      } catch (err) {
        console.error("Failed to load assigned class-sections", err);
        setClassesData([]);
      } finally {
        setLoadingDropdowns(false);
      }
    };

    fetchDropdownData();
  }, [token]);

  useEffect(() => {
    if (!token || !formData.class) {
      setClassSectionSubjects([]);
      return;
    }

    const fetchSubjectsForClassSection = async () => {
      try {
        const secParam = formData.section ? `&section_id=${formData.section}` : "";
        const res = await fetch(
          `${API_URL}/api/teacher-portal/class-subjects?class_id=${formData.class}${secParam}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (res.ok) {
          const data = await res.json();
          setClassSectionSubjects(Array.isArray(data) ? data : []);
        } else {
          setClassSectionSubjects([]);
        }
      } catch (err) {
        console.error("Failed to load subjects for selected class-section", err);
        setClassSectionSubjects([]);
      }
    };

    fetchSubjectsForClassSection();
  }, [token, formData.class, formData.section]);

  const fetchOnlineClasses = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/online-classes?academic_year=${activeYear || ""}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        const classes = Array.isArray(data) ? data : [];

        const formatted = classes.map((cls: any) => ({
          id: cls.id || cls.online_class_id,
          subject: cls.subject || cls.subject_name || "",
          topic: cls.topic || cls.class_topic || "",
          class_name: cls.class_name || cls.class || "",
          section_name: cls.section_name || cls.section || "",
          class_id: cls.class_id || "",
          section_id: cls.section_id || "",
          date: cls.date || cls.class_date || "",
          start_time: cls.start_time || "",
          end_time: cls.end_time || "",
          duration: cls.duration || 0,
          student_count: cls.student_count || 0,
          status: (cls.status || "UPCOMING").toUpperCase() as any,
          meeting_id: cls.meeting_id || "",
          meeting_password: cls.meeting_password || "",
          meeting_link: cls.meeting_link || "",
          platform: cls.platform || "School Virtual Classroom",
          description: cls.description || "",
        }));

        setOnlineClasses(formatted);
      } else {
        setOnlineClasses([]);
      }
    } catch (err) {
      console.error("Failed to load online classes", err);
      setOnlineClasses([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch online classes for teacher
  useEffect(() => {
    fetchOnlineClasses();
  }, [token, activeYear]);

  // Filter classes based on active tab
  const filteredByTab = useMemo(() => {
    return onlineClasses.filter((cls) => {
      if (activeTab === "upcoming") return cls.status === "UPCOMING";
      if (activeTab === "today") {
        const today = new Date().toISOString().split("T")[0];
        return cls.date === today && cls.status !== "COMPLETED";
      }
      if (activeTab === "completed") return cls.status === "COMPLETED";
      if (activeTab === "cancelled") return cls.status === "CANCELLED";
      return true;
    });
  }, [onlineClasses, activeTab]);

  // Apply search and filters
  const filteredClasses = useMemo(() => {
    return filteredByTab.filter((cls) => {
      const matchesSearch =
        !search ||
        cls.subject.toLowerCase().includes(search.toLowerCase()) ||
        cls.topic.toLowerCase().includes(search.toLowerCase()) ||
        cls.class_name.toLowerCase().includes(search.toLowerCase()) ||
        cls.section_name.toLowerCase().includes(search.toLowerCase());

      const matchesClass = !selectedClass || cls.class_id === selectedClass;
      const matchesSection = !selectedSection || cls.section_id === selectedSection;
      const matchesSubject = !selectedSubject || cls.subject === selectedSubject;
      const matchesDate = !selectedDate || cls.date === selectedDate;

      return matchesSearch && matchesClass && matchesSection && matchesSubject && matchesDate;
    });
  }, [filteredByTab, search, selectedClass, selectedSection, selectedSubject, selectedDate]);

  // Summary statistics
  const stats = useMemo(
    () => ({
      upcoming: onlineClasses.filter((c) => c.status === "UPCOMING").length,
      today: onlineClasses.filter((c) => {
        const today = new Date().toISOString().split("T")[0];
        return c.date === today && c.status !== "COMPLETED";
      }).length,
      liveNow: onlineClasses.filter((c) => c.status === "LIVE").length,
      completed: onlineClasses.filter((c) => c.status === "COMPLETED").length,
    }),
    [onlineClasses]
  );

  // Get unique values for filter dropdowns
  const uniqueClasses = useMemo(
    () =>
      Array.from(
        new Map(classesData.map((cls) => [String(cls.class_id), cls.class_name])).entries()
      ).map(([value, label]) => ({ value, label })),
    [classesData]
  );

  const uniqueSections = useMemo(
    () =>
      Array.from(
        new Map(classesData.map((cls) => [String(cls.section_id), cls.section_name])).entries()
      ).map(([value, label]) => ({ value, label })),
    [classesData]
  );

  const uniqueSubjects = useMemo(
    () =>
      Array.from(new Set(onlineClasses.map((cls) => cls.subject).filter(Boolean))).map((subject) => ({
        value: subject,
        label: subject,
      })),
    [onlineClasses]
  );

  const classSectionOptions = useMemo(
    () =>
      classesData.map((cls) => ({
        value: `${cls.class_id}:${cls.section_id ?? ""}`,
        label: `${cls.class_name}${cls.section_name ? ` - ${cls.section_name}` : ""}`,
      })),
    [classesData]
  );

  const subjectOptions = useMemo(
    () =>
      classSectionSubjects.map((subject) => ({
        value: String(subject.id || subject.subject_id),
        label: subject.name || subject.subject_name,
      })),
    [classSectionSubjects]
  );

  const handleClassSectionChange = (value: string) => {
    const [classId = "", sectionId = ""] = value.split(":");
    setFormData((prev) => ({
      ...prev,
      class: classId || "",
      section: sectionId || "",
      subject: "",
    }));
  };

  const handleViewDetails = (cls: OnlineClass) => {
    setDetailsClass(cls);
    setShowViewDetails(true);
  };

  const handleStartClass = (cls: OnlineClass) => {
    setLiveClass(cls);
    setShowLiveClass(true);
    setAttendance({});
    setLiveClassDuration(0);
  };

  const handleCopyMeetingLink = () => {
    if (detailsClass?.meeting_link) {
      navigator.clipboard.writeText(detailsClass.meeting_link);
      setShowAlert({
        show: true,
        title: "Copied",
        message: "Meeting link copied to clipboard",
        type: "success",
      });
    }
  };

  const handleEndClass = async () => {
    if (liveClass?.id) {
      try {
        await fetch(`${API_URL}/api/teacher-portal/online-classes/${liveClass.id}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "COMPLETED" }),
        });
      } catch (e) {
        console.error("Failed to update status to COMPLETED", e);
      }
    }
    setShowLiveClass(false);
    setLiveClass(null);
    fetchOnlineClasses();
    setShowAlert({
      show: true,
      title: "Class Ended",
      message: "Online class ended successfully.",
      type: "success",
    });
  };

  const handleDeleteClass = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/online-classes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setShowViewDetails(false);
        setDetailsClass(null);
        fetchOnlineClasses();
        setShowAlert({
          show: true,
          title: "Class Deleted",
          message: "Online class was cancelled and removed successfully.",
          type: "success",
        });
      }
    } catch (e) {
      console.error("Failed to delete online class", e);
    }
  };

  const handleScheduleClass = async () => {
    if (!formData.subject || !formData.class || !formData.topic || !formData.date || !formData.startTime || !formData.endTime) {
      setShowAlert({
        show: true,
        title: "Error",
        message: "Please fill in all required fields",
        type: "error",
      });
      return;
    }

    setSchedulingClass(true);
    try {
      const payload = {
        subject_id: formData.subject,
        class_id: formData.class,
        section_id: formData.section || null,
        topic: formData.topic,
        description: formData.description,
        date: formData.date,
        start_time: formData.startTime,
        end_time: formData.endTime,
        repeat: formData.repeat,
        platform: formData.platform,
        allow_students_to_join: formData.allowStudentsToJoin,
        allow_students_before_teacher: formData.allowStudentsBeforeTeacher,
        join_before_duration: formData.joinBeforeDuration,
        mute_students_on_entry: formData.muteStudentsOnEntry,
        allow_student_chat: formData.allowStudentChat,
        allow_screen_sharing: formData.allowScreenSharing,
        academic_year: activeYear,
      };

      const res = await fetch(`${API_URL}/api/teacher-portal/online-classes`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setShowAlert({
          show: true,
          title: "Success",
          message: "Online class scheduled successfully!",
          type: "success",
        });
        setShowScheduleForm(false);
        setFormData({
          subject: "",
          class: "",
          section: "",
          topic: "",
          description: "",
          date: "",
          startTime: "",
          endTime: "",
          repeat: "does-not-repeat",
          platform: "school-virtual-classroom",
          allowStudentsToJoin: true,
          allowStudentsBeforeTeacher: false,
          joinBeforeDuration: 10,
          muteStudentsOnEntry: false,
          allowStudentChat: true,
          allowScreenSharing: true,
        });
        fetchOnlineClasses();
      } else {
        const errorData = await res.json().catch(() => ({ message: "Failed to schedule class" }));
        setShowAlert({
          show: true,
          title: "Error",
          message: errorData.message || "Failed to schedule class",
          type: "error",
        });
      }
    } catch (err) {
      console.error("Failed to schedule class", err);
      setShowAlert({
        show: true,
        title: "Error",
        message: "An error occurred while scheduling the class",
        type: "error",
      });
    } finally {
      setSchedulingClass(false);
    }
  };

  const handleAttendanceChange = (studentId: string, status: "present" | "absent" | "late") => {
    setAttendance((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  if (loading) {
    return (
      <div className="module-container animate-fadeIn">
        <div style={{ padding: "40px 24px", textAlign: "center", color: "#64748b" }}>
          Loading online classes...
        </div>
      </div>
    );
  }

  return (
    <div className="module-container animate-fadeIn">
      {/* Header Section */}
      <div style={{ padding: "24px", background: "#fff", borderBottom: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "#0f172a" }}>Online Classes</h1>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
              Schedule, manage and conduct your virtual classes.
            </p>
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <Button
              type="button"
              variant="outline"
              style={{
                height: "34px",
                padding: "0 16px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                border: "1px solid #cbd5e1",
                borderRadius: "2px",
                background: "#fff",
                color: "#0f172a",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              <Clock size={14} />
              Class History
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setShowScheduleForm(true)}
              style={{
                height: "34px",
                padding: "0 16px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                border: "none",
                borderRadius: "2px",
                background: "#0583ad",
                color: "#fff",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              <Plus size={14} />
              Schedule Class
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "12px",
          }}
        >
          {[
            { icon: Clock, label: "Upcoming Classes", value: stats.upcoming, color: "#3b82f6" },
            { icon: Calendar, label: "Today's Classes", value: stats.today, color: "#8b5cf6" },
            { icon: Radio, label: "Live Now", value: stats.liveNow, color: "#ef4444" },
            { icon: CheckCircle, label: "Completed", value: stats.completed, color: "#10b981" },
          ].map((card, idx) => (
            <div
              key={idx}
              onClick={() => {
                if (idx === 0) setActiveTab("upcoming");
                if (idx === 1) setActiveTab("today");
                if (idx === 2) setActiveTab("upcoming");
                if (idx === 3) setActiveTab("completed");
              }}
              style={{
                padding: "16px",
                background: "#fff",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              onMouseOver={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = card.color;
                (e.currentTarget as HTMLElement).style.boxShadow = `0 2px 8px rgba(0,0,0,0.06)`;
              }}
              onMouseOut={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = "#e2e8f0";
                (e.currentTarget as HTMLElement).style.boxShadow = "none";
              }}
            >
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "6px",
                    background: `${card.color}15`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <card.icon size={16} style={{ color: card.color }} />
                </div>
                <div>
                  <div style={{ fontSize: "20px", fontWeight: 700, color: "#0f172a" }}>{card.value}</div>
                  <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>{card.label}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          padding: "0 24px",
          background: "#fff",
          borderBottom: "1px solid #e2e8f0",
          display: "flex",
          gap: "32px",
        }}
      >
        {(["upcoming", "today", "completed", "cancelled"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "12px 0",
              border: "none",
              background: "none",
              color: activeTab === tab ? "#0583ad" : "#64748b",
              fontWeight: activeTab === tab ? 600 : 500,
              fontSize: "14px",
              cursor: "pointer",
              borderBottom: activeTab === tab ? "2px solid #0583ad" : "2px solid transparent",
              transition: "all 0.2s ease",
            }}
          >
            {tab === "upcoming" && "Upcoming"}
            {tab === "today" && "Today's Classes"}
            {tab === "completed" && "Completed"}
            {tab === "cancelled" && "Cancelled"}
          </button>
        ))}
      </div>

      {/* Search and Filters */}
      <div
        style={{
          padding: "16px 24px",
          background: "#f8fafc",
          display: "flex",
          gap: "12px",
          alignItems: "flex-end",
          flexWrap: "wrap",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div style={{ position: "relative", flex: 1, minWidth: "260px" }}>
          <Search
            size={14}
            style={{
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#94a3b8",
            }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject, class, section or topic..."
            style={{
              width: "100%",
              height: "34px",
              padding: "0 10px 0 32px",
              borderRadius: "4px",
              border: "1px solid #cbd5e1",
              background: "#fff",
              color: "#0f172a",
              fontSize: "13px",
              outline: "none",
            }}
          />
        </div>

        <div style={{ width: "140px" }}>
          <label style={{ fontSize: "11px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
            Class
          </label>
          <SearchableSelect
            options={uniqueClasses}
            value={selectedClass}
            onChange={setSelectedClass}
            placeholder="All classes"
          />
        </div>

        <div style={{ width: "120px" }}>
          <label style={{ fontSize: "11px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
            Section
          </label>
          <SearchableSelect
            options={uniqueSections}
            value={selectedSection}
            onChange={setSelectedSection}
            placeholder="All sections"
          />
        </div>

        <div style={{ width: "130px" }}>
          <label style={{ fontSize: "11px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>
            Subject
          </label>
          <SearchableSelect
            options={uniqueSubjects}
            value={selectedSubject}
            onChange={setSelectedSubject}
            placeholder="All subjects"
          />
        </div>

        {(search || selectedClass || selectedSection || selectedSubject || selectedDate) && (
          <button
            onClick={() => {
              setSearch("");
              setSelectedClass("");
              setSelectedSection("");
              setSelectedSubject("");
              setSelectedDate("");
            }}
            style={{
              padding: "6px 12px",
              background: "#fed7aa",
              border: "none",
              borderRadius: "4px",
              color: "#92400e",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Classes List */}
      <div style={{ padding: "24px" }}>
        {filteredClasses.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "60px 24px",
              color: "#64748b",
            }}
          >
            <Calendar size={40} style={{ margin: "0 auto 16px", color: "#cbd5e1" }} />
            <h3 style={{ margin: "0 0 8px", fontSize: "16px", fontWeight: 600, color: "#0f172a" }}>
              {search || selectedClass || selectedSection || selectedSubject ? "No classes found" : "No online classes yet"}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px" }}>
              {search || selectedClass || selectedSection || selectedSubject
                ? "Try changing your filters or search criteria."
                : "Schedule your first online class and start teaching your students virtually."}
            </p>
            <button
              onClick={() => setShowScheduleForm(true)}
              style={{
                padding: "8px 16px",
                background: "#0583ad",
                color: "#fff",
                border: "none",
                borderRadius: "4px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              + Schedule Class
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {filteredClasses.map((cls) => (
              <div
                key={cls.id}
                style={{
                  padding: "16px",
                  background: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                  transition: "all 0.2s ease",
                  cursor: "pointer",
                }}
                onMouseOver={(e) => {
                  (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 12px rgba(0,0,0,0.08)";
                  (e.currentTarget as HTMLElement).style.borderColor = "#cbd5e1";
                }}
                onMouseOut={(e) => {
                  (e.currentTarget as HTMLElement).style.boxShadow = "none";
                  (e.currentTarget as HTMLElement).style.borderColor = "#e2e8f0";
                }}
              >
                {/* Class Info */}
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#0f172a",
                      marginBottom: "4px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    {cls.subject}
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 600,
                      color: "#1e293b",
                      marginBottom: "8px",
                    }}
                  >
                    {cls.topic}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      marginBottom: "8px",
                    }}
                  >
                    {cls.class_name} · {cls.section_name}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      display: "flex",
                      gap: "12px",
                      alignItems: "center",
                    }}
                  >
                    <span>{formatDateWithNepali(cls.date)}</span>
                    <span>·</span>
                    <span>
                      {cls.start_time} – {cls.end_time}
                    </span>
                    <span>·</span>
                    <span>{cls.duration} minutes</span>
                    <span>·</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <Users size={12} /> {cls.student_count} Students
                    </span>
                  </div>
                </div>

                {/* Status & Actions */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "12px" }}>
                  {/* Status Badge */}
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "4px 10px",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      ...(cls.status === "LIVE"
                        ? { background: "#fee2e2", color: "#b91c1c" }
                        : cls.status === "UPCOMING"
                          ? { background: "#dbeafe", color: "#0369a1" }
                          : cls.status === "COMPLETED"
                            ? { background: "#dcfce7", color: "#166534" }
                            : { background: "#f5f3ff", color: "#6d28d9" }),
                    }}
                  >
                    {cls.status === "LIVE" && <Radio size={10} />}
                    {cls.status === "UPCOMING" && <Clock size={10} />}
                    {cls.status === "COMPLETED" && <CheckCircle size={10} />}
                    {cls.status}
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: "flex", gap: "8px" }}>
                    {cls.status === "LIVE" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartClass(cls);
                        }}
                        style={{
                          padding: "6px 12px",
                          background: "#0583ad",
                          color: "#fff",
                          border: "none",
                          borderRadius: "2px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Play size={12} />
                        Join Class
                      </button>
                    )}
                    {cls.status === "UPCOMING" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartClass(cls);
                        }}
                        style={{
                          padding: "6px 12px",
                          background: "#0583ad",
                          color: "#fff",
                          border: "none",
                          borderRadius: "2px",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Play size={12} />
                        Start Class
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleViewDetails(cls);
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#f1f5f9",
                        color: "#0583ad",
                        border: "1px solid #cbd5e1",
                        borderRadius: "2px",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Info size={12} />
                      Details
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* View Details Drawer */}
      {showViewDetails && detailsClass && (
        <div
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            bottom: 0,
            width: "420px",
            background: "#fff",
            borderLeft: "1px solid #e2e8f0",
            boxShadow: "-2px 0 12px rgba(0,0,0,0.1)",
            display: "flex",
            flexDirection: "column",
            zIndex: 1000,
          }}
        >
          {/* Drawer Header */}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>Class Details</h3>
            <button
              onClick={() => setShowViewDetails(false)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "#64748b",
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Drawer Content */}
          <div style={{ flex: 1, overflow: "auto", padding: "20px" }}>
            {/* Class Info */}
            <div style={{ marginBottom: "24px" }}>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#64748b",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                Subject
              </div>
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a" }}>
                {detailsClass.subject}
              </div>
            </div>

            <div style={{ marginBottom: "24px" }}>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#64748b",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                Topic
              </div>
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a" }}>
                {detailsClass.topic}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Class
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.class_name}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Section
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.section_name}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Date
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {formatDateWithNepali(detailsClass.date)}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Time
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.start_time} – {detailsClass.end_time}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Duration
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.duration} minutes
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    textTransform: "uppercase",
                    marginBottom: "4px",
                  }}
                >
                  Students
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.student_count}
                </div>
              </div>
            </div>

            {/* Meeting Information */}
            <div style={{ padding: "16px", background: "#f8fafc", borderRadius: "8px", marginBottom: "24px" }}>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0f172a",
                  marginBottom: "12px",
                  textTransform: "uppercase",
                }}
              >
                Meeting Information
              </div>

              <div style={{ marginBottom: "12px" }}>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#64748b",
                    marginBottom: "4px",
                  }}
                >
                  Platform
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                  {detailsClass.platform || "School Virtual Classroom"}
                </div>
              </div>

              {detailsClass.meeting_id && (
                <div style={{ marginBottom: "12px" }}>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    Meeting ID
                  </div>
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                    {detailsClass.meeting_id}
                  </div>
                </div>
              )}

              {detailsClass.meeting_password && (
                <div style={{ marginBottom: "12px" }}>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#64748b",
                      marginBottom: "4px",
                    }}
                  >
                    Password
                  </div>
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}>
                    {detailsClass.meeting_password}
                  </div>
                </div>
              )}

              <button
                onClick={handleCopyMeetingLink}
                style={{
                  width: "100%",
                  padding: "8px",
                  marginTop: "12px",
                  background: "#dbeafe",
                  color: "#0369a1",
                  border: "1px solid #0ea5e9",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Copy size={12} />
                Copy Meeting Link
              </button>
            </div>
          </div>

          {/* Drawer Footer */}
          <div
            style={{
              padding: "16px 20px",
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              gap: "8px",
            }}
          >
            <button
              onClick={() => setShowViewDetails(false)}
              style={{
                flex: 1,
                padding: "8px",
                background: "#f1f5f9",
                color: "#0f172a",
                border: "1px solid #cbd5e1",
                borderRadius: "2px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Close
            </button>
            {detailsClass.status === "UPCOMING" && (
              <>
                <button
                  style={{
                    flex: 1,
                    padding: "8px",
                    background: "#f1f5f9",
                    color: "#0583ad",
                    border: "1px solid #cbd5e1",
                    borderRadius: "2px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "4px",
                  }}
                >
                  <Edit size={12} />
                  Edit
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowViewDetails(false);
                    handleStartClass(detailsClass);
                  }}
                  style={{
                    flex: 1,
                    padding: "8px",
                    background: "#0583ad",
                    color: "#fff",
                    border: "none",
                    borderRadius: "2px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "4px",
                  }}
                >
                  <Play size={12} />
                  Start Class
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Schedule Class Modal - FIXED z-index for dropdowns */}
      {showScheduleForm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            overflowY: "auto",
          }}
          onClick={() => setShowScheduleForm(false)}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "8px",
              width: "90%",
              maxWidth: "700px",
              margin: "20px auto",
              boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
              display: "flex",
              flexDirection: "column",
              position: "relative",
              zIndex: 2001,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header - Sticky */}
            <div
              style={{
                padding: "20px 24px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexShrink: 0,
              }}
            >
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#0f172a" }}>Schedule Online Class</h2>
              <button
                onClick={() => setShowScheduleForm(false)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#64748b",
                }}
              >
                <X size={24} />
              </button>
            </div>

            {/* Modal Content - Scrollable */}
            <div
              style={{
                padding: "24px",
                overflowY: "auto",
                maxHeight: "calc(90vh - 120px)",
                flex: 1,
              }}
            >
              {/* Basic Information */}
              <div style={{ marginBottom: "24px" }}>
                <h3
                  style={{
                    margin: "0 0 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    textTransform: "uppercase",
                  }}
                >
                  Basic Information
                </h3>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Assigned Class-Section *
                  </label>
                  <SearchableSelect
                    options={classSectionOptions}
                    value={formData.class ? `${formData.class}:${formData.section ?? ""}` : ""}
                    onChange={handleClassSectionChange}
                    placeholder="Select assigned class-section"
                  />
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Subject *
                  </label>
                  <SearchableSelect
                    options={subjectOptions}
                    value={formData.subject}
                    onChange={(val) => setFormData((prev) => ({ ...prev, subject: val }))}
                    placeholder={formData.class ? (subjectOptions.length > 0 ? "Select assigned subject" : "No subjects assigned for this class") : "Select class-section first"}
                    disabled={!formData.class || subjectOptions.length === 0}
                  />
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Topic *
                  </label>
                  <input
                    type="text"
                    value={formData.topic}
                    onChange={(e) => setFormData((prev) => ({ ...prev, topic: e.target.value }))}
                    placeholder="Enter topic"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "4px",
                      fontSize: "13px",
                      outline: "none",
                    }}
                  />
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Enter class description"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "4px",
                      fontSize: "13px",
                      minHeight: "80px",
                      outline: "none",
                    }}
                  />
                </div>
              </div>

              {/* Schedule */}
              <div style={{ marginBottom: "24px" }}>
                <h3
                  style={{
                    margin: "0 0 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    textTransform: "uppercase",
                  }}
                >
                  Schedule
                </h3>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr",
                    gap: "16px",
                    marginBottom: "16px",
                  }}
                >
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                      Date * <span style={{ fontSize: "11px", color: "#0f766e", fontWeight: 500 }}>A.D. / B.S.</span>
                    </label>
                    <NepaliDatePicker
                      value={formData.date}
                      onChange={(date) => setFormData((prev) => ({ ...prev, date }))}
                      placeholder="Select date"
                      mode="ad"
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "16px",
                    marginBottom: "16px",
                  }}
                >
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                      Start Time *
                    </label>
                    <input
                      type="time"
                      value={formData.startTime}
                      onChange={(e) => setFormData((prev) => ({ ...prev, startTime: e.target.value }))}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "4px",
                        fontSize: "13px",
                        outline: "none",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                      End Time *
                    </label>
                    <input
                      type="time"
                      value={formData.endTime}
                      onChange={(e) => setFormData((prev) => ({ ...prev, endTime: e.target.value }))}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "4px",
                        fontSize: "13px",
                        outline: "none",
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Repeat
                  </label>
                  <select
                    value={formData.repeat}
                    onChange={(e) => setFormData((prev) => ({ ...prev, repeat: e.target.value }))}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "4px",
                      fontSize: "13px",
                      outline: "none",
                      background: "#fff",
                    }}
                  >
                    <option value="does-not-repeat">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>

              {/* Online Meeting */}
              <div style={{ marginBottom: "24px" }}>
                <h3
                  style={{
                    margin: "0 0 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    textTransform: "uppercase",
                  }}
                >
                  Online Meeting
                </h3>

                <div>
                  <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                    Meeting Platform
                  </label>
                  <select
                    value={formData.platform}
                    onChange={(e) => setFormData((prev) => ({ ...prev, platform: e.target.value }))}
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      border: "1px solid #cbd5e1",
                      borderRadius: "4px",
                      fontSize: "13px",
                      outline: "none",
                      background: "#fff",
                    }}
                  >
                    <option value="school-virtual-classroom">School Virtual Classroom</option>
                    <option value="google-meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                  </select>
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginTop: "12px",
                    fontSize: "13px",
                    fontWeight: 500,
                    color: "#0f172a",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={true}
                    onChange={() => {}}
                    style={{ cursor: "pointer" }}
                  />
                  Generate meeting link automatically
                </label>
              </div>

              {/* Student Access */}
              <div style={{ marginBottom: "24px" }}>
                <h3
                  style={{
                    margin: "0 0 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0f172a",
                    textTransform: "uppercase",
                  }}
                >
                  Student Access
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {[
                    { key: "allowStudentsToJoin", label: "Allow students to join" },
                    { key: "allowStudentsBeforeTeacher", label: "Allow students to join before teacher" },
                    { key: "muteStudentsOnEntry", label: "Mute students on entry" },
                    { key: "allowStudentChat", label: "Allow student chat" },
                    { key: "allowScreenSharing", label: "Allow screen sharing" },
                  ].map((item) => (
                    <label
                      key={item.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "13px",
                        fontWeight: 500,
                        color: "#0f172a",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData[item.key as keyof typeof formData] as boolean}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        style={{ cursor: "pointer" }}
                      />
                      {item.label}
                    </label>
                  ))}
                </div>

                {formData.allowStudentsBeforeTeacher && (
                  <div style={{ marginTop: "12px" }}>
                    <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "6px" }}>
                      Join-before-class duration (minutes)
                    </label>
                    <input
                      type="number"
                      value={formData.joinBeforeDuration}
                      onChange={(e) => setFormData((prev) => ({ ...prev, joinBeforeDuration: parseInt(e.target.value) || 0 }))}
                      min="0"
                      max="60"
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "4px",
                        fontSize: "13px",
                        outline: "none",
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer - Sticky */}
            <div
              style={{
                padding: "16px 24px",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                gap: "8px",
                justifyContent: "flex-end",
                flexShrink: 0,
                background: "#fff",
              }}
            >
              <button
                onClick={() => setShowScheduleForm(false)}
                disabled={schedulingClass}
                style={{
                  padding: "8px 16px",
                  background: "#f1f5f9",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "2px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: schedulingClass ? "not-allowed" : "pointer",
                  opacity: schedulingClass ? 0.5 : 1,
                }}
              >
                Cancel
              </button>
              <button
                style={{
                  padding: "8px 16px",
                  background: "#f1f5f9",
                  color: "#0583ad",
                  border: "1px solid #cbd5e1",
                  borderRadius: "2px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Save as Draft
              </button>
              <button
                onClick={handleScheduleClass}
                disabled={schedulingClass}
                style={{
                  padding: "8px 16px",
                  background: "#0583ad",
                  color: "#fff",
                  border: "none",
                  borderRadius: "2px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: schedulingClass ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  opacity: schedulingClass ? 0.7 : 1,
                }}
              >
                {schedulingClass && <Spinner size="xs" inline color="currentColor" />}
                {schedulingClass ? "Scheduling..." : "Schedule Class"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Class Interface */}
      {showLiveClass && liveClass && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "#000",
            display: "flex",
            flexDirection: "column",
            zIndex: 3000,
          }}
        >
          {/* Live Class Header */}
          <div
            style={{
              padding: "12px 20px",
              background: "rgba(0,0,0,0.85)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={{ color: "#fff", display: "flex", gap: "16px", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700 }}>
                  {liveClass.subject} · {liveClass.class_name} · {liveClass.section_name}
                </div>
                <div style={{ fontSize: "12px", color: "#aaa", marginTop: "2px" }}>
                  {liveClass.topic}
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 8px",
                  background: "#ef4444",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                <Radio size={10} />
                LIVE
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ color: "#aaa", fontSize: "12px" }}>Duration: {liveClass.duration} min</div>
              {liveClass.meeting_link && (
                <a
                  href={liveClass.meeting_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "5px 10px",
                    background: "#0583ad",
                    color: "#fff",
                    borderRadius: "4px",
                    fontSize: "12px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <Share2 size={12} />
                  Open in New Tab
                </a>
              )}
            </div>
          </div>

          {/* Main Content */}
          <div style={{ flex: 1, display: "flex", gap: "12px", padding: "12px", overflow: "hidden" }}>
            {/* Video Area */}
            <div
              style={{
                flex: 1,
                background: "#1a1a1a",
                borderRadius: "8px",
                display: "flex",
                overflow: "hidden",
                position: "relative",
              }}
            >
              {liveClass.meeting_link ? (
                <iframe
                  src={liveClass.meeting_link}
                  title="Virtual Classroom"
                  allow="camera; microphone; fullscreen; display-capture; autoplay"
                  style={{
                    width: "100%",
                    height: "100%",
                    border: "none",
                    background: "#111",
                  }}
                />
              ) : (
                <div style={{ textAlign: "center", margin: "auto", color: "#666" }}>
                  <Video size={48} style={{ margin: "0 auto 16px", opacity: 0.3 }} />
                  <div style={{ fontSize: "14px" }}>Video / Screen Share Area</div>
                </div>
              )}
            </div>

            {/* Participants Panel */}
            <div
              style={{
                width: "280px",
                background: "#1a1a1a",
                borderRadius: "8px",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <div
                style={{
                  padding: "12px",
                  borderBottom: "1px solid rgba(255,255,255,0.1)",
                  color: "#fff",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                Participants ({liveClass.student_count})
              </div>
              <div style={{ flex: 1, overflow: "auto" }}>
                {[
                  { name: "Student 1", status: "present", camera: true, mic: true },
                  { name: "Student 2", status: "present", camera: true, mic: false },
                  { name: "Student 3", status: "late", camera: true, mic: true },
                  { name: "Student 4", status: "absent", camera: false, mic: false },
                  { name: "Student 5", status: "present", camera: true, mic: true },
                  { name: "Student 6", status: "present", camera: false, mic: true },
                ].map((student, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: "10px 12px",
                      borderBottom: "1px solid rgba(255,255,255,0.05)",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        <span>{student.name}</span>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "16px",
                            height: "16px",
                            borderRadius: "2px",
                            fontSize: "10px",
                            fontWeight: 700,
                            ...(student.status === "present"
                              ? { background: "#10b981", color: "#fff" }
                              : student.status === "late"
                                ? { background: "#f59e0b", color: "#fff" }
                                : { background: "#ef4444", color: "#fff" }),
                          }}
                        >
                          {student.status === "present" ? "✓" : student.status === "late" ? "!" : "✕"}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "4px" }}>
                        <div style={{ opacity: student.camera ? 1 : 0.3 }}>
                          <Video size={14} />
                        </div>
                        <div style={{ opacity: student.mic ? 1 : 0.3 }}>
                          <Mic size={14} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Control Toolbar */}
          <div
            style={{
              padding: "12px 20px",
              background: "rgba(0,0,0,0.7)",
              display: "flex",
              justifyContent: "center",
              gap: "12px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            {[
              { icon: Mic, label: "Mute", active: true },
              { icon: Video, label: "Camera", active: true },
              { icon: Share2, label: "Share", active: false },
              { icon: MessageCircle, label: "Chat", active: false },
              { icon: Users, label: "Participants", active: false },
              { icon: AlertCircle, label: "Attendance", active: false },
              { icon: Radio, label: "Record", active: false },
            ].map((control, idx) => (
              <button
                key={idx}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: control.active ? "#0583ad" : "#404040",
                  border: "none",
                  color: "#fff",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s ease",
                }}
                title={control.label}
              >
                <control.icon size={18} />
              </button>
            ))}
            <button
              onClick={handleEndClass}
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "#ef4444",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginLeft: "12px",
              }}
              title="End Class"
            >
              <PhoneOff size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      <AlertModal
        show={showAlert.show}
        title={showAlert.title}
        message={showAlert.message}
        type={showAlert.type}
        onClose={() => setShowAlert((prev) => ({ ...prev, show: false }))}
      />
    </div>
  );
};

export default OnlineClassesPage;
