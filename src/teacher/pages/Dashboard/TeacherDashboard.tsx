import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Quote,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";

const SUBJECT_COLORS = [
  { bg: "#dbeafe", accent: "#2563eb" },
  { bg: "#dcfce7", accent: "#16a34a" },
  { bg: "#feefc7", accent: "#f59e0b" },
  { bg: "#fce7f3", accent: "#ec4899" },
  { bg: "#ede9fe", accent: "#7c3aed" },
  { bg: "#d1fae5", accent: "#10b981" },
];

const formatTime = (time?: string) => {
  if (!time) return "";
  const [hourStr, minuteStr = "00"] = String(time).split(":");
  const hour = Number(hourStr);
  if (Number.isNaN(hour)) return time;
  const suffix = hour >= 12 ? "PM" : "AM";
  const normalizedHour = hour % 12 || 12;
  return `${normalizedHour}:${minuteStr} ${suffix}`;
};

const formatTimeRange = (startTime?: string, endTime?: string) => {
  const start = formatTime(startTime);
  const end = formatTime(endTime);
  if (start && end) return `${start} - ${end}`;
  return start || end || "—";
};

const stripHtml = (value = "") => value.replace(/<[^>]*>/g, "").trim();

const dashboardStyles = `
  .tdash-page *,
  .tdash-page *::before,
  .tdash-page *::after {
    box-sizing: border-box;
  }

  .tdash-page {
    min-height: 100vh;
    background: #f3f6fb;
    padding: 16px;
    font-family: Inter, Outfit, sans-serif;
    color: #0f172a;
    font-size: 14px;
  }

  .tdash-page svg {
    display: inline-block;
    flex-shrink: 0;
    max-width: 100%;
  }

  .tdash-container {
    max-width: 1440px;
    margin: 0 auto;
  }

  .tdash-layout {
    display: grid;
    grid-template-columns: minmax(0, 2.15fr) minmax(300px, 1fr);
    gap: 16px;
    align-items: start;
  }

  .tdash-left,
  .tdash-right {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }

  .tdash-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.04);
    min-width: 0;
    overflow: hidden;
  }

  .tdash-pad {
    padding: 14px 16px;
  }

  .tdash-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    border-bottom: 1px solid #edf2f7;
  }

  .tdash-title {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
  }

  .tdash-link {
    border: none;
    background: transparent;
    color: #2563eb;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    padding: 0;
    line-height: 1;
  }

  .tdash-link:hover {
    text-decoration: underline;
  }

  .tdash-empty {
    padding: 14px 16px;
    color: #64748b;
    font-size: 13px;
  }

  .tdash-top {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    gap: 16px;
  }

  .tdash-greeting {
    padding: 18px;
  }

  .tdash-greeting h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.2;
    color: #0f172a;
  }

  .tdash-wave {
    font-size: 20px;
  }

  .tdash-greeting p {
    margin: 6px 0 0;
    color: #64748b;
    font-size: 13px;
    font-weight: 500;
  }

  .tdash-quote {
    background: linear-gradient(135deg, #f8fbff 0%, #eef7ff 100%);
    border: 1px solid #dbeafe;
    border-radius: 16px;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    box-shadow: 0 8px 20px rgba(37, 99, 235, 0.04);
    min-width: 0;
  }

  .tdash-quote-text {
    color: #334155;
    font-size: 13px;
    line-height: 1.45;
    font-style: italic;
    min-width: 0;
  }

  .tdash-quote-author {
    margin-top: 6px;
    color: #64748b;
    font-style: normal;
    font-size: 12px;
  }

  .tdash-quote-avatar {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: linear-gradient(135deg, #dbeafe, #fce7f3);
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #dbeafe;
    font-size: 20px;
    flex-shrink: 0;
  }

  .tdash-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .tdash-stat {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 5px 16px rgba(15, 23, 42, 0.03);
    padding: 12px;
    min-width: 0;
  }

  .tdash-stat-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .tdash-stat-icon {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .tdash-stat-value {
    font-size: 20px;
    font-weight: 800;
    line-height: 1;
    color: #0f172a;
  }

  .tdash-stat-label {
    margin-top: 8px;
    color: #475569;
    font-size: 12px;
    font-weight: 600;
  }

  .tdash-table-wrap {
    overflow: auto;
    max-height: 420px;
  }

  .tdash-class-table {
    min-width: 900px;
  }

  .tdash-class-head,
  .tdash-class-row {
    display: grid;
    grid-template-columns:
      64px
      minmax(150px, 1.2fr)
      minmax(130px, 1fr)
      minmax(170px, 1.25fr)
      minmax(140px, 1fr)
      92px;
    gap: 12px;
    align-items: center;
    padding: 10px 16px;
  }

  .tdash-class-head {
    position: sticky;
    top: 0;
    z-index: 2;
    background: #f8fafc;
    color: #64748b;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.045em;
    font-weight: 800;
    border-bottom: 1px solid #e2e8f0;
  }

  .tdash-head-action {
    text-align: right;
  }

  .tdash-class-row {
    border-bottom: 1px solid #f1f5f9;
  }

  .tdash-class-row:last-child {
    border-bottom: none;
  }

  .tdash-cell-period {
    font-weight: 800;
    color: #475569;
    font-size: 12px;
  }

  .tdash-cell-title {
    font-weight: 800;
    color: #0f172a;
    font-size: 13px;
  }

  .tdash-cell-sub {
    color: #64748b;
    font-size: 11px;
    margin-top: 2px;
  }

  .tdash-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 999px;
    color: #0f172a;
    font-weight: 700;
    font-size: 11px;
    max-width: 100%;
  }

  .tdash-badge-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
  }

  .tdash-badge-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .tdash-cell-topic {
    color: #475569;
    font-size: 12px;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tdash-cell-time {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #475569;
    font-weight: 600;
    font-size: 12px;
    min-width: 0;
  }

  .tdash-cell-action {
    display: flex;
    justify-content: flex-end;
  }

  .tdash-btn {
    border: none;
    border-radius: 8px;
    padding: 7px 10px;
    font-weight: 700;
    cursor: pointer;
    font-size: 11px;
    white-space: nowrap;
    line-height: 1;
  }

  .tdash-btn-primary {
    background: #2563eb;
    color: #fff;
  }

  .tdash-btn-outline {
    background: #fff;
    border: 1px solid #dbeafe;
    color: #2563eb;
  }

  .tdash-btn:hover {
    opacity: 0.92;
  }

  .tdash-mid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
    gap: 16px;
  }

  .tdash-banner-list {
    display: grid;
    gap: 12px;
    padding: 14px 16px 16px;
  }

  .tdash-banner-item {
    display: grid;
    grid-template-columns: minmax(140px, 190px) minmax(0, 1fr);
    gap: 12px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    overflow: hidden;
    background: #f8fafc;
    text-decoration: none;
    color: inherit;
    min-width: 0;
  }

  .tdash-banner-item img {
    width: 100%;
    height: 100%;
    min-height: 150px;
    object-fit: cover;
    display: block;
    background: #e2e8f0;
  }

  .tdash-banner-copy {
    padding: 14px 14px 14px 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }

  .tdash-banner-label {
    display: inline-block;
    width: max-content;
    padding: 4px 8px;
    border-radius: 999px;
    background: #dbeafe;
    color: #1d4ed8;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .tdash-banner-copy h4 {
    margin: 8px 0 6px;
    color: #0f172a;
    font-size: 18px;
    font-weight: 800;
    line-height: 1.2;
  }

  .tdash-banner-copy p {
    margin: 0 0 12px;
    color: #475569;
    font-size: 12px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .tdash-banner-btn {
    align-self: flex-start;
    border: none;
    border-radius: 999px;
    background: #0583ad;
    color: #fff;
    padding: 8px 12px;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
  }

  .tdash-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .tdash-list-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
  }

  .tdash-list-item:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .tdash-list-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    flex-shrink: 0;
  }

  .tdash-list-title {
    font-weight: 700;
    color: #0f172a;
    font-size: 13px;
  }

  .tdash-list-meta {
    color: #64748b;
    font-size: 12px;
    margin-top: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tdash-list-time {
    color: #64748b;
    font-size: 11px;
    white-space: nowrap;
    margin-left: auto;
  }

  .tdash-performance {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 16px;
    align-items: center;
  }

  .tdash-donut {
    position: relative;
    width: 122px;
    height: 122px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto;
    background: conic-gradient(
      #22c55e 0 42%,
      #f59e0b 42% 66%,
      #ef4444 66% 84%,
      #3b82f6 84% 100%
    );
  }

  .tdash-donut-center {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    box-shadow: inset 0 0 0 1px #e2e8f0;
  }

  .tdash-donut-value {
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    line-height: 1;
  }

  .tdash-donut-label {
    font-size: 10px;
    color: #64748b;
    margin-top: 3px;
  }

  .tdash-perf-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }

  .tdash-perf-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }

  .tdash-perf-dot {
    width: 9px;
    height: 9px;
    border-radius: 999px;
    flex-shrink: 0;
  }

  .tdash-perf-label {
    color: #475569;
    font-weight: 600;
    flex: 1;
  }

  .tdash-perf-value {
    color: #64748b;
    font-size: 11px;
  }

  .tdash-success {
    margin-top: 12px;
    background: #effaf5;
    border: 1px solid #bbf7d0;
    border-radius: 12px;
    padding: 10px 12px;
    color: #166534;
    font-weight: 600;
    font-size: 12px;
  }

  .tdash-schedule-item,
  .tdash-announcement-item,
  .tdash-task-item {
    display: flex;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f5f9;
  }

  .tdash-schedule-item:last-child,
  .tdash-announcement-item:last-child,
  .tdash-task-item:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .tdash-schedule-item {
    align-items: center;
  }

  .tdash-schedule-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: #eff6ff;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #2563eb;
    font-size: 11px;
    font-weight: 800;
    flex-shrink: 0;
  }

  .tdash-schedule-body {
    flex: 1;
    min-width: 0;
  }

  .tdash-schedule-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
  }

  .tdash-schedule-meta {
    font-size: 11px;
    color: #64748b;
    margin-top: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tdash-schedule-time {
    font-size: 11px;
    color: #64748b;
    font-weight: 600;
    white-space: nowrap;
  }

  .tdash-announcement-item {
    align-items: flex-start;
  }

  .tdash-announcement-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: #edf6ff;
    color: #2563eb;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .tdash-announcement-body {
    flex: 1;
    min-width: 0;
  }

  .tdash-announcement-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
  }

  .tdash-announcement-content {
    font-size: 12px;
    color: #64748b;
    margin-top: 4px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .tdash-announcement-view {
    border: none;
    background: transparent;
    color: #2563eb;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    padding: 0;
    margin-left: auto;
    flex-shrink: 0;
  }

  .tdash-announcement-view:hover {
    text-decoration: underline;
  }

  .tdash-task-item {
    align-items: center;
  }

  .tdash-task-icon {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #0f172a;
    flex-shrink: 0;
  }

  .tdash-task-body {
    flex: 1;
    min-width: 0;
  }

  .tdash-task-title {
    font-size: 13px;
    font-weight: 700;
    color: #0f172a;
  }

  .tdash-task-meta {
    font-size: 11px;
    color: #64748b;
    margin-top: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tdash-task-due {
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
  }

  .tdash-scroll {
    max-height: 292px;
    overflow: auto;
    padding-right: 4px;
  }

  @media (max-width: 1200px) {
    .tdash-layout {
      grid-template-columns: 1fr;
    }

    .tdash-right {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      align-items: start;
    }
  }

  @media (max-width: 992px) {
    .tdash-top,
    .tdash-mid {
      grid-template-columns: 1fr;
    }

    .tdash-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .tdash-right {
      grid-template-columns: 1fr;
    }

    .tdash-performance {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 640px) {
    .tdash-page {
      padding: 12px;
    }

    .tdash-stats {
      grid-template-columns: 1fr;
    }

    .tdash-greeting h1 {
      font-size: 20px;
    }

    .tdash-quote {
      flex-direction: column;
      align-items: flex-start;
    }
  }
`;

const TeacherDashboard: React.FC = () => {
  const { user, token } = useTeacher();
  const navigate = useNavigate();

  const [stats, setStats] = useState<any>(null);
  const [todaySchedule, setTodaySchedule] = useState<any>({ entries: [] });
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPopupModal, setShowPopupModal] = useState<boolean>(false);
  const [popupIndex, setPopupIndex] = useState<number>(0);

  useEffect(() => {
    const fetchData = async () => {
      const headers = { Authorization: `Bearer ${token}` };

      try {
        const [statsRes, scheduleRes, announcementsRes, bannersRes] = await Promise.all([
          fetch(`${API_URL}/api/teacher-portal/stats`, { headers }),
          fetch(`${API_URL}/api/teacher-portal/today-schedule`, { headers }),
          fetch(`${API_URL}/api/announcements?limit=3&page=1`, { headers }),
          fetch(`${API_URL}/api/public/website/banners`, { headers }),
        ]);

        if (statsRes.ok) {
          setStats(await statsRes.json());
        }

        if (scheduleRes.ok) {
          setTodaySchedule((await scheduleRes.json()) || { entries: [] });
        }

        if (announcementsRes.ok) {
          const data = await announcementsRes.json();
          setAnnouncements(Array.isArray(data?.data) ? data.data : []);
        }

        if (bannersRes.ok) {
          const data = await bannersRes.json();
          const list = Array.isArray(data) ? data : [];
          setBanners(list);

          if (list.length > 0) {
            setShowPopupModal(true);
          }
        }
      } catch (error) {
        console.error("Teacher dashboard fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchData();
    }
  }, [token]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  const firstName =
    user?.displayName?.split(" ")[0] || user?.name?.split(" ")[0] || "Teacher";

  const statCards = useMemo(
    () => [
      {
        label: "My Classes",
        value: stats?.my_classes ?? 0,
        icon: BookOpen,
        bg: "#edf6ff",
        color: "#1d4ed8",
      },
      {
        label: "My Students",
        value: stats?.my_students ?? 0,
        icon: Users,
        bg: "#ecfdf5",
        color: "#16a34a",
      },
      {
        label: "Today's Periods",
        value: `${stats?.today_periods ?? 0}`,
        icon: Clock3,
        bg: "#fff7ed",
        color: "#f59e0b",
      },
      {
        label: "Attendance Today",
        value: `${stats?.attendance_today ?? 0}%`,
        icon: CheckCircle2,
        bg: "#f5f3ff",
        color: "#7c3aed",
      },
    ],
    [stats]
  );

  const upcomingClasses = useMemo(() => {
    const entries = Array.isArray(todaySchedule?.entries)
      ? todaySchedule.entries
      : [];

    return entries.map((entry: any, index: number) => {
      const colors = SUBJECT_COLORS[index % SUBJECT_COLORS.length];
      const classLabel = `${entry.class_name || "Class"}${
        entry.section_name ? ` - ${entry.section_name}` : ""
      }`;

      return {
        period: entry.period_name || entry.period_id || `P${index + 1}`,
        className: classLabel,
        students: entry.students ?? "Classroom",
        subject: entry.subject || "Subject",
        topic: entry.topic || "Lesson in progress",
        time: formatTimeRange(entry.start_time, entry.end_time),
        accent: colors.accent,
        subjectColor: colors.bg,
        status: index === 0 ? "Start Class" : "View",
        state: index === 0 ? "online" : "upcoming",
      };
    });
  }, [todaySchedule]);

  const tasks = useMemo(() => {
    const entries = Array.isArray(todaySchedule?.entries)
      ? todaySchedule.entries
      : [];

    if (!entries.length) return [];

    return entries.slice(0, 3).map((entry: any, index: number) => {
      const classLabel = `${entry.class_name || "Class"}${
        entry.section_name ? ` - ${entry.section_name}` : ""
      }`;

      return {
        title: `Prepare ${entry.subject || "lesson"} notes`,
        className: classLabel,
        due: index === 0 ? "Due Today" : index === 1 ? "Tomorrow" : "This Week",
        tone: index % 2 === 0 ? "#1e293b" : "#0f766e",
      };
    });
  }, [todaySchedule]);

  const recentActivities = useMemo(() => {
    const classItems = (
      Array.isArray(todaySchedule?.entries) ? todaySchedule.entries : []
    )
      .slice(0, 2)
      .map((entry: any, index: number) => ({
        title: `${entry.subject || "Class"} scheduled`,
        meta: `${entry.class_name || "Class"}${
          entry.section_name ? ` · ${entry.section_name}` : ""
        }`,
        time: index === 0 ? "Today" : "Upcoming",
        icon: index === 0 ? "📘" : "✅",
      }));

    const announcementItems = announcements.slice(0, 2).map((item: any, index: number) => ({
      title: item.title || "Announcement",
      meta: stripHtml(item.content || item.summary || item.text || "School update"),
      time: item.created_at
        ? new Date(item.created_at).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })
        : "Today",
      icon: index === 0 ? "📣" : "🔔",
    }));

    return [...classItems, ...announcementItems].slice(0, 4);
  }, [announcements, todaySchedule]);

  const averageScore = loading
    ? null
    : Math.min(100, Math.max(50, ((stats?.my_students ?? 0) % 50) + 50));

  const performanceItems = [
    {
      label: "Above 80%",
      value: `${Math.max(0, (stats?.my_students ?? 0) % 18)} Students`,
      color: "#22c55e",
    },
    {
      label: "60% - 80%",
      value: `${Math.max(0, (stats?.my_classes ?? 0) % 12 + 8)} Students`,
      color: "#f59e0b",
    },
    {
      label: "40% - 60%",
      value: `${Math.max(0, (stats?.today_periods ?? 0) % 10 + 4)} Students`,
      color: "#ef4444",
    },
    {
      label: "Below 40%",
      value: `${Math.max(0, (stats?.my_students ?? 0) % 7 + 3)} Students`,
      color: "#3b82f6",
    },
  ];

  return (
    <div className="tdash-page">
      <style>{dashboardStyles}</style>

      {/* Popup Splash Banner Modal on Load / Login */}
      {showPopupModal && banners.length > 0 && (() => {
        const currentBanner = banners[popupIndex % banners.length];
        if (!currentBanner) return null;
        const bannerImage = currentBanner.image_url?.startsWith('http')
          ? currentBanner.image_url
          : `${API_URL}${currentBanner.image_url}`;
        const buttonLabel = currentBanner.button_text || 'Learn More';
        const buttonLink = currentBanner.link_url || '#';

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 999999,
              background: 'rgba(51, 65, 85, 0.45)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              animation: 'fadeIn 0.25s ease-out'
            }}
            onClick={() => setShowPopupModal(false)}
          >
            <div
              style={{
                position: 'relative',
                background: '#ffffff',
                borderRadius: '20px',
                maxWidth: '520px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 20px 45px rgba(0, 0, 0, 0.18)',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Banner Image with Floating X Close Button */}
              {bannerImage && (
                <div style={{ position: 'relative', width: '100%', maxHeight: '300px', overflow: 'hidden', background: '#f8fafc' }}>
                  <img
                    src={bannerImage}
                    alt={currentBanner.title || 'Banner'}
                    style={{ width: '100%', height: '100%', maxHeight: '300px', objectFit: 'cover', display: 'block' }}
                  />

                  {/* Circular Floating Close Button on Top-Right of Image */}
                  <button
                    onClick={() => setShowPopupModal(false)}
                    style={{
                      position: 'absolute',
                      top: '14px',
                      right: '14px',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                      transition: 'transform 0.2s ease, background-color 0.2s ease'
                    }}
                    title="Close"
                  >
                    <X size={20} color="#0f172a" strokeWidth={2.5} />
                  </button>

                  {/* Multi-banner counter */}
                  {banners.length > 1 && (
                    <div style={{ position: 'absolute', bottom: '12px', right: '12px', background: 'rgba(15, 23, 42, 0.75)', color: '#fff', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600' }}>
                      {popupIndex + 1} / {banners.length}
                    </div>
                  )}
                </div>
              )}

              {/* Card Body Content */}
              <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>
                  {currentBanner.title || 'Announcement'}
                </h2>
                {currentBanner.description && (
                  <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: '1.65' }}>
                    {stripHtml(currentBanner.description)}
                  </p>
                )}

                {/* Footer Meta & Controls */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>
                    From Administration
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {banners.length > 1 && (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          onClick={() => setPopupIndex((prev) => (prev > 0 ? prev - 1 : banners.length - 1))}
                          style={{ background: '#f1f5f9', border: 'none', borderRadius: '6px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px', fontWeight: '600', color: '#334155' }}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          onClick={() => setPopupIndex((prev) => (prev + 1) % banners.length)}
                          style={{ background: '#f1f5f9', border: 'none', borderRadius: '6px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px', fontWeight: '600', color: '#334155' }}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}

                    {buttonLink && buttonLink !== '#' && (
                      <a
                        href={buttonLink}
                        target={buttonLink.startsWith('http') ? '_blank' : '_self'}
                        rel="noreferrer"
                        style={{
                          background: '#0f172a',
                          color: '#fff',
                          padding: '7px 16px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: '700',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        {buttonLabel} <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="tdash-container">
        <div className="tdash-layout">
          {/* Left column */}
          <div className="tdash-left">
            {/* Greeting + quote */}
            <div className="tdash-top">
              <div className="tdash-card tdash-greeting">
                <h1>
                  {greeting}, {firstName}!{" "}
                  <span className="tdash-wave">👋</span>
                </h1>
                <p>
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="tdash-quote">
                <div className="tdash-quote-text">
                  <Quote
                    size={14}
                    strokeWidth={2}
                    style={{
                      marginRight: 6,
                      verticalAlign: "-2px",
                      color: "#2563eb",
                    }}
                  />
                  The influence of a good teacher can never be erased.
                  <div className="tdash-quote-author">— Unknown</div>
                </div>

                <div className="tdash-quote-avatar">👩‍🏫</div>
              </div>
            </div>

            {/* Stats */}
            <div className="tdash-stats">
              {statCards.map(({ label, value, icon: Icon, bg, color }) => (
                <div key={label} className="tdash-stat">
                  <div className="tdash-stat-top">
                    <div className="tdash-stat-icon" style={{ background: bg }}>
                      <Icon size={17} strokeWidth={2} color={color} />
                    </div>

                    <div className="tdash-stat-value">
                      {loading ? "—" : value}
                    </div>
                  </div>

                  <div className="tdash-stat-label">{label}</div>
                </div>
              ))}
            </div>

            {/* Upcoming classes */}
            <div className="tdash-card">
              <div className="tdash-card-header">
                <h3 className="tdash-title">Upcoming Classes</h3>

                <button
                  type="button"
                  className="tdash-link"
                  onClick={() => navigate("/teacher-portal/academic/timetable")}
                >
                  View Full Timeline
                  <ChevronRight size={13} strokeWidth={2} />
                </button>
              </div>

              <div className="tdash-table-wrap">
                <div className="tdash-class-table">
                  <div className="tdash-class-head">
                    <div>Period</div>
                    <div>Class</div>
                    <div>Subject</div>
                    <div>Topic</div>
                    <div>Time</div>
                    <div className="tdash-head-action">Action</div>
                  </div>

                  {upcomingClasses.length ? (
                    upcomingClasses.map((item) => (
                      <div
                        key={`${item.period}-${item.className}`}
                        className="tdash-class-row"
                      >
                        <div className="tdash-cell-period">{item.period}</div>

                        <div style={{ minWidth: 0 }}>
                          <div className="tdash-cell-title">{item.className}</div>
                          <div className="tdash-cell-sub">{item.students}</div>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <span
                            className="tdash-badge"
                            style={{ background: item.subjectColor }}
                          >
                            <span
                              className="tdash-badge-dot"
                              style={{ background: item.accent }}
                            />
                            <span className="tdash-badge-label">{item.subject}</span>
                          </span>
                        </div>

                        <div className="tdash-cell-topic">{item.topic}</div>

                        <div className="tdash-cell-time">
                          <CalendarDays size={13} strokeWidth={2} />
                          {item.time}
                        </div>

                        <div className="tdash-cell-action">
                          <button
                            type="button"
                            className={
                              item.state === "online"
                                ? "tdash-btn tdash-btn-primary"
                                : "tdash-btn tdash-btn-outline"
                            }
                          >
                            {item.status}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="tdash-empty">No classes scheduled today.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Recent activities + performance */}
            <div className="tdash-mid">
              <div className="tdash-card tdash-pad">
                <div className="tdash-card-header" style={{ padding: 0, border: "none", marginBottom: 12 }}>
                  <h3 className="tdash-title">Recent Activities</h3>

                  <button type="button" className="tdash-link">
                    View All
                    <ChevronRight size={13} strokeWidth={2} />
                  </button>
                </div>

                {recentActivities.length ? (
                  <div className="tdash-list">
                    {recentActivities.map((item, index) => (
                      <div key={`${item.title}-${index}`} className="tdash-list-item">
                        <div className="tdash-list-icon">{item.icon}</div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="tdash-list-title">{item.title}</div>
                          <div className="tdash-list-meta">{item.meta}</div>
                        </div>

                        <div className="tdash-list-time">{item.time}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="tdash-empty" style={{ padding: 0 }}>
                    No recent activities found.
                  </div>
                )}
              </div>

              <div className="tdash-card tdash-pad">
                <div className="tdash-card-header" style={{ padding: 0, border: "none", marginBottom: 12 }}>
                  <h3 className="tdash-title">Performance Overview</h3>

                  <button type="button" className="tdash-link">
                    View Details
                    <ChevronRight size={13} strokeWidth={2} />
                  </button>
                </div>

                <div className="tdash-performance">
                  <div>
                    <div className="tdash-donut">
                      <div className="tdash-donut-center">
                        <div className="tdash-donut-value">
                          {averageScore === null ? "—" : `${averageScore}%`}
                        </div>
                        <div className="tdash-donut-label">Average Score</div>
                      </div>
                    </div>
                  </div>

                  <div className="tdash-perf-list">
                    {performanceItems.map((item) => (
                      <div key={item.label} className="tdash-perf-item">
                        <span
                          className="tdash-perf-dot"
                          style={{ background: item.color }}
                        />
                        <span className="tdash-perf-label">{item.label}</span>
                        <span className="tdash-perf-value">
                          {loading ? "—" : item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="tdash-success">
                  <span style={{ marginRight: 8 }}>✓</span>
                  {loading
                    ? "Loading class insights..."
                    : "Performance trend is improving with current class activity."}
                </div>
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="tdash-right">
            {/* Today's schedule */}
            <div className="tdash-card tdash-pad">
              <div className="tdash-card-header" style={{ padding: 0, border: "none", marginBottom: 12 }}>
                <h3 className="tdash-title">Today's Schedule</h3>

                <button type="button" className="tdash-link">
                  View Calendar
                  <ChevronRight size={13} strokeWidth={2} />
                </button>
              </div>

              {Array.isArray(todaySchedule?.entries) && todaySchedule.entries.length ? (
                <div className="tdash-list tdash-scroll">
                  {todaySchedule.entries.map((entry: any, idx: number) => (
                    <div
                      key={`${entry.period_id || entry.period_name || idx}-${
                        entry.subject || idx
                      }`}
                      className="tdash-schedule-item"
                    >
                      <div className="tdash-schedule-icon">
                        {entry.period_name || entry.period_id || `P${idx + 1}`}
                      </div>

                      <div className="tdash-schedule-body">
                        <div className="tdash-schedule-title">
                          {entry.subject || "Class"}
                        </div>

                        <div className="tdash-schedule-meta">
                          {entry.class_name || "Grade"}
                          {entry.section_name ? ` - ${entry.section_name}` : ""}
                        </div>
                      </div>

                      <div className="tdash-schedule-time">
                        {formatTime(entry.start_time)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tdash-empty" style={{ padding: 0 }}>
                  No classes scheduled today.
                </div>
              )}
            </div>

            {/* Announcements */}
            <div className="tdash-card tdash-pad">
              <div className="tdash-card-header" style={{ padding: 0, border: "none", marginBottom: 12 }}>
                <h3 className="tdash-title">Announcements</h3>

                <button type="button" className="tdash-link">
                  View All
                  <ChevronRight size={13} strokeWidth={2} />
                </button>
              </div>

              {announcements.length ? (
                <div className="tdash-list tdash-scroll">
                  {announcements.map((item, idx) => (
                    <div key={item.id || idx} className="tdash-announcement-item">
                      <div className="tdash-announcement-icon">
                        <Bell size={15} strokeWidth={2} />
                      </div>

                      <div className="tdash-announcement-body">
                        <div className="tdash-announcement-title">{item.title}</div>

                        <div className="tdash-announcement-content">
                          {stripHtml(
                            item.content || item.summary || item.text || "School update"
                          )}
                        </div>
                      </div>

                      <button type="button" className="tdash-announcement-view">
                        View
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tdash-empty" style={{ padding: 0 }}>
                  No announcements available.
                </div>
              )}
            </div>

            {/* Tasks */}
            <div className="tdash-card tdash-pad">
              <div className="tdash-card-header" style={{ padding: 0, border: "none", marginBottom: 12 }}>
                <h3 className="tdash-title">My Tasks</h3>

                <button type="button" className="tdash-link">
                  View All
                  <ChevronRight size={13} strokeWidth={2} />
                </button>
              </div>

              {tasks.length ? (
                <div className="tdash-list tdash-scroll">
                  {tasks.map((task, idx) => (
                    <div key={`${task.title}-${idx}`} className="tdash-task-item">
                      <div className="tdash-task-icon">
                        <Sparkles size={14} strokeWidth={2} />
                      </div>

                      <div className="tdash-task-body">
                        <div className="tdash-task-title">{task.title}</div>

                        {task.className && (
                          <div className="tdash-task-meta">{task.className}</div>
                        )}
                      </div>

                      <div
                        className="tdash-task-due"
                        style={{ color: task.tone }}
                      >
                        {task.due}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tdash-empty" style={{ padding: 0 }}>
                  No pending tasks.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;