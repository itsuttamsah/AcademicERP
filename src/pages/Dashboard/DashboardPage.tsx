import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Users,
  GraduationCap,
  RefreshCw,
  Calendar,
  CheckCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  Bell,
  StickyNote,
  Trash2,
  Plus,
  X,
  Activity,
  Clock,
  DollarSign,
  CreditCard,
  Tag,
  AlertTriangle,
  Check,
  LayoutDashboard,
  Presentation,
  Gift,
  Download,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import API_URL from "../../config/api";
import { useSchedule } from "../../context/ScheduleContext";
import {
  adToBS,
  todayBS,
  BS_MONTH_NAMES_EN,
  parseBSDateString,
  type BSDate,
} from "../../utils/nepaliCalendar";
import "./DashboardPage.css";

// ─── Types ─────────────────────────────────────────────────────────────────

interface StudentBirthday {
  id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  dob_bs: string;
  dob_ad?: string;
  photo?: string;
  class_name?: string;
  section_name?: string;
}

interface TeacherBirthday {
  id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  dob_bs: string;
  dob_ad?: string;
  photo?: string;
  designation?: string;
  department?: string;
}

interface GenderDist {
  gender: string;
  count: number;
}
interface ClassCount {
  class_name: string;
  count: number;
}
interface AttendanceDay {
  attendance_date: string;
  present: number;
  absent: number;
  leave: number;
}
interface SchoolEvent {
  id: number;
  title: string;
  event_date_bs: string;
  event_end_date_bs?: string;
  event_type: string;
  color: string;
  is_holiday: number;
}
interface AccountStatus {
  feeCollected: number;
  feePending: number;
  discountGiven: number;
  totalDues: number;
  collectionPct: number;
}
interface DashData {
  totalStudents: number;
  totalTeachers: number;
  todayBS?: BSDate;
  attendance: { present: number; absent: number; leave: number; total: number };
  weeklyAttendance: AttendanceDay[];
  studentsByClass: ClassCount[];
  studentBirthdays?: StudentBirthday[];
  teacherBirthdays?: TeacherBirthday[];
  genderDist: GenderDist[];
  teachersGenderDist?: GenderDist[];
  schoolEvents: SchoolEvent[];
  schoolInfo?: {
    name?: string;
    logo?: string;
    slogan?: string;
    banner?: string;
  };
  accountStatus?: AccountStatus;
}

interface Notification {
  id: number;
  message: string;
  type: string;
  is_read: number;
  created_by: string;
  created_at: string;
}
interface Activity {
  id: number;
  action: string;
  module: string;
  performed_by: string;
  created_at: string;
}
interface StickyNote {
  id: number;
  note: string;
  color: string;
  is_done: number;
  created_by: string;
  created_at: string;
}
interface CalDay {
  day: number;
  type: "prev" | "current" | "next";
}
interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

const EN_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function timeAgo(s: string) {
  const diff = Date.now() - new Date(s).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function fmtDate(s: string) {
  const d = new Date(s);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const QUOTES = [
  '"Education is the passport to the future."',
  '"The beautiful thing about learning is nobody can take it away."',
  '"An investment in knowledge pays the best interest."',
  '"Education is not the filling of a pail, but the lighting of a fire."',
  '"Learning is a treasure that will follow its owner everywhere."',
];

const MODULE_COLORS: Record<string, string> = {
  students: "#0583ad",
  teachers: "#7c3aed",
  attendance: "#059669",
  exam: "#d97706",
  general: "#64748b",
  notes: "#ec4899",
};

const NOTE_COLORS = [
  "#fef9c3",
  "#dcfce7",
  "#dbeafe",
  "#fce7f3",
  "#ffedd5",
  "#f3e8ff",
];

function studentPlaceholderPhoto(gender?: string) {
  const key = (gender || "").toLowerCase().trim();
  return ["female", "f", "girl", "girls", "woman", "women"].includes(key)
    ? "/assets/Student-Girl-Icon.png"
    : "/assets/Student-Boy-Icon.png";
}

function employeePlaceholderPhoto(gender?: string) {
  const key = (gender || "").toLowerCase().trim();
  return ["female", "f", "woman", "women"].includes(key)
    ? "/assets/Employee-Female-Icon.png"
    : "/assets/Employee-Male-Icon.png";
}

// ─── DonutChart ─────────────────────────────────────────────────────────────

function DonutChart({
  data,
  size = 110,
}: {
  data: DonutSlice[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total)
    return (
      <svg width={size} height={size} viewBox={"0 0 " + size + " " + size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - 10}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="16"
        />
      </svg>
    );
  const r = size / 2 - 12,
    cx = size / 2,
    cy = size / 2,
    circ = 2 * Math.PI * r;
  let cum = 0;
  const segs = data.map((d) => {
    const pct = d.value / total;
    const seg = {
      ...d,
      offset: cum * circ,
      dash: pct * circ,
      gap: circ - pct * circ,
    };
    cum += pct;
    return seg;
  });
  return (
    <svg
      width={size}
      height={size}
      viewBox={"0 0 " + size + " " + size}
      style={{ transform: "rotate(-90deg)" }}
    >
      {segs.map((s, i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={s.color}
          strokeWidth="16"
          strokeDasharray={`${s.dash} ${s.gap}`}
          strokeDashoffset={-s.offset}
          strokeLinecap="butt"
        />
      ))}
    </svg>
  );
}

function PieChart({ data, size = 110 }: { data: DonutSlice[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total)
    return (
      <svg width={size} height={size} viewBox={"0 0 " + size + " " + size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={size / 4}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={size / 2}
        >
          <title>No Data</title>
        </circle>
      </svg>
    );
  const r = size / 4;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  let cum = 0;
  const segs = data.map((d) => {
    const pct = d.value / total;
    const seg = {
      ...d,
      offset: cum * circ,
      dash: pct * circ,
      gap: circ - pct * circ,
    };
    cum += pct;
    return seg;
  });
  return (
    <svg
      width={size}
      height={size}
      viewBox={"0 0 " + size + " " + size}
      style={{ transform: "rotate(-90deg)", borderRadius: "50%" }}
    >
      {segs.map((s, i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={s.color}
          strokeWidth={size / 2}
          strokeDasharray={`${s.dash} ${s.gap}`}
          strokeDashoffset={-s.offset}
          strokeLinecap="butt"
          className="pie-slice"
        >
          <title>
            {s.label}: {s.value} (
            {total > 0 ? Math.round((s.value / total) * 100) : 0}%)
          </title>
        </circle>
      ))}
    </svg>
  );
}

// ─── Students Analysis Bar Chart ─────────────────────────────────────────────

function StudentsBarChart({ data }: { data: ClassCount[] }) {
  const maxVal = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="analysis-chart-wrap">
      {data.length === 0 ? (
        <div className="no-data-msg">
          <TrendingUp size={28} />
          <span>No class data available</span>
        </div>
      ) : (
        <div className="analysis-bars">
          {data.map((c, i) => (
            <div key={i} className="analysis-bar-col">
              <div className="analysis-bar-count">{c.count}</div>
              <div className="analysis-bar-track">
                <div
                  className="analysis-bar-fill"
                  style={{ height: `${Math.round((c.count / maxVal) * 100)}%` }}
                />
              </div>
              <div className="analysis-bar-label">{c.class_name}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Panel Modal ────────────────────────────────────────────────────────────

function PanelModal({
  title,
  icon: Icon,
  onClose,
  children,
}: {
  title: string;
  icon: React.ElementType;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="panel-modal-backdrop" onClick={onClose}>
      <div className="panel-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-modal-header">
          <span className="panel-modal-title">
            <Icon size={16} />
            {title}
          </span>
          <button className="panel-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="panel-modal-body">{children}</div>
      </div>
    </div>
  );
}

// ─── Notification Panel ──────────────────────────────────────────────────────

function NotificationPanel({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onAdd,
}: {
  notifications: Notification[];
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
  onDelete: (id: number) => void;
  onAdd: (msg: string, type: string) => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const [newMsg, setNewMsg] = useState("");
  const [newType, setNewType] = useState("info");
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const TYPE_COLORS: Record<string, string> = {
    info: "#0583ad",
    warning: "#d97706",
    success: "#059669",
    error: "#ef4444",
  };
  const TYPE_BG: Record<string, string> = {
    info: "#e0f2fe",
    warning: "#fef3c7",
    success: "#d1fae5",
    error: "#fee2e2",
  };

  const preview = notifications.slice(0, 3);

  const handleAdd = () => {
    if (!newMsg.trim()) return;
    onAdd(newMsg.trim(), newType);
    setNewMsg("");
  };

  const NotifItem = ({
    n,
    showActions = false,
  }: {
    n: Notification;
    showActions?: boolean;
  }) => (
    <div
      className={`notif-item ${!n.is_read ? "unread" : ""}`}
      onClick={() => !n.is_read && onMarkRead(n.id)}
    >
      <div
        className="notif-dot"
        style={{ background: TYPE_COLORS[n.type] || "#0583ad" }}
      />
      <div className="notif-content">
        <div
          className="notif-message"
          style={{
            background: TYPE_BG[n.type] || "#e0f2fe",
            color: TYPE_COLORS[n.type] || "#0583ad",
          }}
        >
          {n.message}
        </div>
        {showActions && (
          <div className="notif-meta">
            <span>{timeAgo(n.created_at)}</span>
            <span
              className="notif-type-tag"
              style={{ color: TYPE_COLORS[n.type] }}
            >
              {n.type}
            </span>
          </div>
        )}
      </div>
      {showActions && (
        <button
          className="notif-delete-btn"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(n.id);
          }}
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );

  return (
    <>
      <div className="side-panel-card">
        <div className="side-panel-header">
          <span className="side-panel-title">
            <Bell size={14} />
            Notification Panel
            {unreadCount > 0 && (
              <span className="notif-badge">{unreadCount}</span>
            )}
          </span>
          <button
            className="side-panel-viewall"
            onClick={() => setShowModal(true)}
          >
            View All
          </button>
        </div>
        <div className="side-panel-body">
          {preview.length === 0 ? (
            <div className="side-panel-empty">No notifications yet</div>
          ) : (
            preview.map((n) => <NotifItem key={n.id} n={n} />)
          )}
        </div>
      </div>

      {showModal && (
        <PanelModal
          title="Notification Panel"
          icon={Bell}
          onClose={() => setShowModal(false)}
        >
          {/* Add form */}
          <div className="notif-add-form">
            <input
              className="notif-input"
              placeholder="New notification message..."
              value={newMsg}
              onChange={(e) => setNewMsg(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <select
              className="notif-select"
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="success">Success</option>
              <option value="error">Error</option>
            </select>
            <button className="notif-add-btn" onClick={handleAdd}>
              <Plus size={14} /> Add
            </button>
          </div>
          {/* Mark all read */}
          {unreadCount > 0 && (
            <div className="notif-actions-bar">
              <button className="notif-mark-all-btn" onClick={onMarkAllRead}>
                <Check size={13} /> Mark all as read ({unreadCount} unread)
              </button>
            </div>
          )}
          {/* Full list */}
          <div className="notif-full-list">
            {notifications.length === 0 ? (
              <div className="no-data-msg">
                <Bell size={28} />
                <span>No notifications yet</span>
              </div>
            ) : (
              notifications.map((n) => (
                <NotifItem key={n.id} n={n} showActions />
              ))
            )}
          </div>
        </PanelModal>
      )}
    </>
  );
}

// ─── Sticky Notes Panel ───────────────────────────────────────────────────────

function StickyNotesPanel({
  notes,
  onToggle,
  onDelete,
  onAdd,
}: {
  notes: StickyNote[];
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
  onAdd: (note: string, color: string) => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [newColor, setNewColor] = useState(NOTE_COLORS[0]);
  const preview = notes.slice(0, 3);

  const handleAdd = () => {
    if (!newNote.trim()) return;
    onAdd(newNote.trim(), newColor);
    setNewNote("");
  };

  const NoteItem = ({
    n,
    showActions = false,
  }: {
    n: StickyNote;
    showActions?: boolean;
  }) => (
    <div
      className="sticky-item"
      style={{
        borderLeftColor:
          n.color === "#fef9c3"
            ? "#eab308"
            : n.color === "#dcfce7"
              ? "#16a34a"
              : n.color === "#dbeafe"
                ? "#2563eb"
                : n.color === "#fce7f3"
                  ? "#db2777"
                  : n.color === "#ffedd5"
                    ? "#ea580c"
                    : "#9333ea",
      }}
    >
      <button
        className="sticky-check"
        onClick={() => onToggle(n.id)}
        style={{ color: n.is_done ? "#16a34a" : "#cbd5e1" }}
      >
        {n.is_done ? (
          <Check size={15} />
        ) : (
          <div className="sticky-check-circle" />
        )}
      </button>
      <span className={`sticky-text ${n.is_done ? "done" : ""}`}>{n.note}</span>
      {showActions && (
        <button className="sticky-delete-btn" onClick={() => onDelete(n.id)}>
          <Trash2 size={12} />
        </button>
      )}
    </div>
  );

  return (
    <>
      <div className="side-panel-card sticky-bg">
        <div className="side-panel-header">
          <span className="side-panel-title">
            <StickyNote size={14} />
            Sticky Notes
          </span>
          <button
            className="side-panel-viewall"
            onClick={() => setShowModal(true)}
          >
            View All
          </button>
        </div>
        <div className="side-panel-body">
          {preview.length === 0 ? (
            <div className="side-panel-empty">No notes yet</div>
          ) : (
            preview.map((n) => <NoteItem key={n.id} n={n} />)
          )}
        </div>
      </div>

      {showModal && (
        <PanelModal
          title="Sticky Notes"
          icon={StickyNote}
          onClose={() => setShowModal(false)}
        >
          <div className="sticky-add-form">
            <input
              className="notif-input"
              placeholder="Write a note..."
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <div className="sticky-color-row">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c}
                  className={`sticky-color-swatch ${newColor === c ? "active" : ""}`}
                  style={{ background: c }}
                  onClick={() => setNewColor(c)}
                />
              ))}
            </div>
            <button className="notif-add-btn" onClick={handleAdd}>
              <Plus size={14} /> Add Note
            </button>
          </div>
          <div className="notif-full-list">
            {notes.length === 0 ? (
              <div className="no-data-msg">
                <StickyNote size={28} />
                <span>No notes yet</span>
              </div>
            ) : (
              notes.map((n) => <NoteItem key={n.id} n={n} showActions />)
            )}
          </div>
        </PanelModal>
      )}
    </>
  );
}

// ─── Recent Activities Panel ──────────────────────────────────────────────────

function ActivitiesPanel({
  activities,
  onDelete,
}: {
  activities: Activity[];
  onDelete: (id: number) => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const preview = activities.slice(0, 4);

  const MODULE_ICONS: Record<string, React.ElementType> = {
    students: GraduationCap,
    teachers: Users,
    attendance: CheckCircle,
    exam: ClipboardListIcon,
    general: Activity,
  };

  function ClipboardListIcon(
    props: React.SVGProps<SVGSVGElement> & { size?: number },
  ) {
    return <Activity size={props.size} {...props} />;
  }

  const ActivityItem = ({
    a,
    showDelete = false,
  }: {
    a: Activity;
    showDelete?: boolean;
  }) => {
    const Icon = MODULE_ICONS[a.module] || Activity;
    const color = MODULE_COLORS[a.module] || "#64748b";
    return (
      <div className="activity-item">
        <div
          className="activity-icon"
          style={{ background: `${color}18`, color }}
        >
          <Icon size={14} />
        </div>
        <div className="activity-content">
          <div className="activity-action">{a.action}</div>
          <div className="activity-meta">
            <span>{a.performed_by}</span>
            <span>·</span>
            <span>
              <Clock size={10} /> {timeAgo(a.created_at)}
            </span>
          </div>
        </div>
        {showDelete && (
          <button className="sticky-delete-btn" onClick={() => onDelete(a.id)}>
            <Trash2 size={12} />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="side-panel-card">
        <div className="side-panel-header">
          <span className="side-panel-title">
            <Activity size={14} />
            Recent Activities
          </span>
          <button
            className="side-panel-viewall"
            onClick={() => setShowModal(true)}
          >
            View All
          </button>
        </div>
        <div className="side-panel-body">
          {preview.length === 0 ? (
            <div className="side-panel-empty">No activities recorded yet</div>
          ) : (
            preview.map((a) => <ActivityItem key={a.id} a={a} />)
          )}
        </div>
      </div>

      {showModal && (
        <PanelModal
          title="Recent Activities"
          icon={Activity}
          onClose={() => setShowModal(false)}
        >
          <div className="notif-full-list">
            {activities.length === 0 ? (
              <div className="no-data-msg">
                <Activity size={28} />
                <span>No activities recorded yet</span>
              </div>
            ) : (
              activities.map((a) => (
                <ActivityItem key={a.id} a={a} showDelete />
              ))
            )}
          </div>
        </PanelModal>
      )}
    </>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashData | null>(null);
  const [classAttendance, setClassAttendance] = useState<{
    present: number;
    absent: number;
  }>({ present: 0, absent: 0 });
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);

  // Panels state
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [stickyNotes, setStickyNotes] = useState<StickyNote[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [showBannerPopup, setShowBannerPopup] = useState<boolean>(false);
  const [bannerIndex, setBannerIndex] = useState<number>(0);

  const token = () => localStorage.getItem("erp_token");
  const authHeaders = () => ({
    Authorization: `Bearer ${token()}`,
    "Content-Type": "application/json",
  });
  const { activeYear } = useSchedule() as any;

  // Role check — coordinators see a simplified welcome dashboard
  const userRole = (() => {
    try {
      const t = token();
      if (!t) return null;
      const payload = JSON.parse(atob(t.split(".")[1]));
      return payload.role;
    } catch {
      return null;
    }
  })();
  const displayName = (() => {
    try {
      const t = token();
      if (!t) return "";
      const payload = JSON.parse(atob(t.split(".")[1]));
      return payload.displayName || payload.username || "";
    } catch {
      return "";
    }
  })();

  const fetchData = useCallback(async () => {
    setSpinning(true);
    try {
      const yearParam = activeYear
        ? `?academic_year=${encodeURIComponent(activeYear)}`
        : "";
      const [statsRes, classAttRes] = await Promise.all([
        fetch(`${API_URL}/api/dashboard/stats${yearParam}`, {
          headers: { Authorization: `Bearer ${token()}` },
        }),
        fetch(`${API_URL}/api/dashboard/class-attendance`, {
          headers: { Authorization: `Bearer ${token()}` },
        }),
      ]);
      if (statsRes.ok) setData(await statsRes.json());
      if (classAttRes.ok) setClassAttendance(await classAttRes.json());
    } catch (e) {
      console.error("Dashboard fetch error:", e);
    } finally {
      setLoading(false);
      setSpinning(false);
    }
  }, [activeYear]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPanels = useCallback(async () => {
    try {
      const [notifRes, actRes, notesRes, bannersRes] = await Promise.all([
        fetch(`${API_URL}/api/panels/notifications`, {
          headers: { Authorization: `Bearer ${token()}` },
        }),
        fetch(`${API_URL}/api/panels/activities`, {
          headers: { Authorization: `Bearer ${token()}` },
        }),
        fetch(`${API_URL}/api/panels/sticky-notes`, {
          headers: { Authorization: `Bearer ${token()}` },
        }),
        fetch(`${API_URL}/api/public/website/banners`),
      ]);
      if (notifRes.ok) setNotifications(await notifRes.json());
      if (actRes.ok) setActivities(await actRes.json());
      if (notesRes.ok) setStickyNotes(await notesRes.json());
      if (bannersRes.ok) {
        const bData = await bannersRes.json();
        const bList = Array.isArray(bData) ? bData : [];
        setBanners(bList);
        if (bList.length > 0) {
          setShowBannerPopup(true);
        }
      }
    } catch (e) {
      console.error("Panels fetch error:", e);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchPanels();
  }, [fetchData, fetchPanels]);

  // ── Notification handlers ──
  const handleMarkRead = async (id: number) => {
    await fetch(`${API_URL}/api/panels/notifications/${id}/read`, {
      method: "PATCH",
      headers: authHeaders(),
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)),
    );
  };
  const handleMarkAllRead = async () => {
    await fetch(`${API_URL}/api/panels/notifications/read-all`, {
      method: "PATCH",
      headers: authHeaders(),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };
  const handleDeleteNotif = async (id: number) => {
    await fetch(`${API_URL}/api/panels/notifications/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };
  const handleAddNotif = async (message: string, type: string) => {
    const res = await fetch(`${API_URL}/api/panels/notifications`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ message, type }),
    });
    if (res.ok) {
      const n = await res.json();
      setNotifications((prev) => [n, ...prev]);
    }
  };

  // ── Sticky Notes handlers ──
  const handleToggleNote = async (id: number) => {
    await fetch(`${API_URL}/api/panels/sticky-notes/${id}/toggle`, {
      method: "PATCH",
      headers: authHeaders(),
    });
    setStickyNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_done: n.is_done ? 0 : 1 } : n)),
    );
  };
  const handleDeleteNote = async (id: number) => {
    await fetch(`${API_URL}/api/panels/sticky-notes/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    setStickyNotes((prev) => prev.filter((n) => n.id !== id));
  };
  const handleAddNote = async (note: string, color: string) => {
    const res = await fetch(`${API_URL}/api/panels/sticky-notes`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ note, color }),
    });
    if (res.ok) {
      const n = await res.json();
      setStickyNotes((prev) => [n, ...prev]);
    }
  };

  // ── Activity handler ──
  const handleDeleteActivity = async (id: number) => {
    await fetch(`${API_URL}/api/panels/activities/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    setActivities((prev) => prev.filter((a) => a.id !== id));
  };

  // ── Birthday card poster download (html2canvas screenshot) ──
  const studentPosterRef = useRef<HTMLDivElement>(null);
  const teacherPosterRef = useRef<HTMLDivElement>(null);

  const downloadCardAsImage = async (
    ref: React.RefObject<HTMLDivElement>,
    filename: string,
  ) => {
    const el = ref.current;
    if (!el) return;
    try {
      // html2canvas is bundled inside html2pdf.js which is already installed
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, {
        useCORS: true, // needed so the photo <img> from /uploads renders
        allowTaint: false,
        backgroundColor: null, // keep transparent bg if poster has border-radius
        scale: 2, // 2x for sharper social media image
        logging: false,
      });
      const link = document.createElement("a");
      link.download = `${filename}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error("Card download failed:", err);
    }
  };

  const bs = data?.todayBS ?? todayBS();

  // ── Birthday Carousel Logic ──
  const [studentCarouselIdx, setStudentCarouselIdx] = useState(0);
  const [teacherCarouselIdx, setTeacherCarouselIdx] = useState(0);

  // Backend already filters to today's BS birthdays — just use the array directly
  const m = useMemo(
    () => data?.studentBirthdays || [],
    [data?.studentBirthdays],
  );

  const h = useMemo(
    () => data?.teacherBirthdays || [],
    [data?.teacherBirthdays],
  );

  useEffect(() => {
    setStudentCarouselIdx(0);
  }, [m.length]);
  useEffect(() => {
    setTeacherCarouselIdx(0);
  }, [h.length]);

  const prevStudentBirthday = () => {
    if (m.length > 0) {
      setStudentCarouselIdx((prev) => (prev - 1 + m.length) % m.length);
    }
  };
  const nextStudentBirthday = () => {
    if (m.length > 0) {
      setStudentCarouselIdx((prev) => (prev + 1) % m.length);
    }
  };
  const prevTeacherBirthday = () => {
    if (h.length > 0) {
      setTeacherCarouselIdx((prev) => (prev - 1 + h.length) % h.length);
    }
  };
  const nextTeacherBirthday = () => {
    if (h.length > 0) {
      setTeacherCarouselIdx((prev) => (prev + 1) % h.length);
    }
  };

  function calculateAgeBS(
    dobStr: string | null | undefined,
    today: BSDate,
  ): string {
    if (!dobStr || !today) return "";
    const dob = parseBSDateString(dobStr);
    if (!dob) return "";
    let years = today.year - dob.year;
    let months = today.month - dob.month;
    let days = today.day - dob.day;
    if (days < 0) {
      months--;
      const prevMonth = today.month === 1 ? 12 : today.month - 1;
      const prevYear = today.month === 1 ? today.year - 1 : today.year;
      days += getDaysInBSMonth(prevYear, prevMonth);
    }
    if (months < 0) {
      years--;
      months += 12;
    }
    const parts: string[] = [];
    if (years > 0) parts.push(`${years} Y`);
    if (months > 0) parts.push(`${months} M`);
    if (days > 0) parts.push(`${days} D`);
    return parts.length === 0 ? "0 D" : parts.join(" ");
  }

  const att = data?.attendance ?? { present: 0, absent: 0, leave: 0, total: 0 };
  const attTotal = att.total || 0;
  const presentRate =
    attTotal > 0 ? Math.round((att.present / attTotal) * 100) : 0;
  const absentRate =
    attTotal > 0 ? Math.round((att.absent / attTotal) * 100) : 0;

  // Yesterday comparison logic
  const weeklyAtt = data?.weeklyAttendance || [];
  const yesterdayRec =
    weeklyAtt.length >= 2 ? weeklyAtt[weeklyAtt.length - 2] : null;
  const yesterdayTotal = yesterdayRec ? yesterdayRec.total : 0;
  const yesterdayPresent = yesterdayRec ? yesterdayRec.present : 0;
  const roundedYesterdayRate =
    yesterdayTotal > 0
      ? Math.round((yesterdayPresent / yesterdayTotal) * 100)
      : 0;

  const todayTotal = classAttendance.present + classAttendance.absent;
  const roundedTodayRate =
    todayTotal > 0
      ? Math.round((classAttendance.present / todayTotal) * 100)
      : 0;
  const rateDiff = roundedTodayRate - roundedYesterdayRate;

  // Student gender split (Teal and Orange)
  const boysCount = Number(
    data?.genderDist?.find((g) =>
      ["male", "boy", "boys"].includes(g.gender.toLowerCase()),
    )?.count || 0,
  );
  const girlsCount = Number(
    data?.genderDist?.find((g) =>
      ["female", "girl", "girls"].includes(g.gender.toLowerCase()),
    )?.count || 0,
  );
  const totalStudents = data?.totalStudents || boysCount + girlsCount || 0;

  const studentPieData: DonutSlice[] = [
    { label: "Boys", value: boysCount, color: "#0891b2" },
    { label: "Girls", value: girlsCount, color: "#f59e0b" },
  ];

  // Staff gender split (Purple and Yellow)
  const maleTeachers = Number(
    data?.teachersGenderDist?.find((t) =>
      ["male", "man", "men"].includes(t.gender.toLowerCase()),
    )?.count || 0,
  );
  const femaleTeachers = Number(
    data?.teachersGenderDist?.find((t) =>
      ["female", "woman", "women"].includes(t.gender.toLowerCase()),
    )?.count || 0,
  );
  const totalTeachers =
    data?.totalTeachers || maleTeachers + femaleTeachers || 0;

  const staffPieData: DonutSlice[] = [
    { label: "Male", value: maleTeachers, color: "#eab308" },
    { label: "Female", value: femaleTeachers, color: "#7c3aed" },
  ];

  const hour = new Date().getHours();
  let greeting = "Good Evening";
  if (hour < 12) greeting = "Good Morning";
  else if (hour < 18) greeting = "Good Afternoon";

  const todayQuote = QUOTES[new Date().getDay() % QUOTES.length];
  const displayQuote = data?.schoolInfo?.slogan
    ? `"${data.schoolInfo.slogan}"`
    : todayQuote;

  if (loading)
    return (
      <div className="dash-root">
        <div className="dash-header">
          <div>
            <div
              className="dash-skeleton"
              style={{ width: 200, height: 22, marginBottom: 6 }}
            />
            <div className="dash-skeleton" style={{ width: 260, height: 14 }} />
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 300px",
            gap: 16,
            marginTop: 16,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                style={{ height: 120, borderRadius: 12, overflow: "hidden" }}
              >
                <div className="dash-skeleton" style={{ height: "100%" }} />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                style={{ height: 100, borderRadius: 12, overflow: "hidden" }}
              >
                <div className="dash-skeleton" style={{ height: "100%" }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );

  // ── Coordinator / Teacher — simple welcome dashboard ──────────────────────
  if (userRole === "coordinator" || userRole === "teacher") {
    return (
      <div className="dash-root">
        <div className="dash-header">
          <div className="dash-header-left">
            <h1 className="dash-greeting-h1">Welcome, {displayName}!</h1>
            <p className="dash-quote">Use the menu on the left to navigate.</p>
          </div>
        </div>
        <div
          style={{
            padding: "2rem",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: "1rem",
          }}
        >
          {[
            {
              label: "Student Attendance",
              icon: "📋",
              path: "/attendance/student",
            },
            { label: "Exam Schedule", icon: "📅", path: "/exam/schedule" },
            {
              label: "Exam Seat Plan",
              icon: "🪑",
              path: "/exam/seat-plan/room",
            },
            {
              label: "Subject Setup",
              icon: "📚",
              path: "/subject-setup/subject",
            },
            { label: "Manage Schedule", icon: "🗓️", path: "/schedule/manage" },
          ].map((item) => (
            <div
              key={item.path}
              onClick={() => {
                window.location.href = item.path;
              }}
              style={{
                background: "white",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "1.5rem",
                cursor: "pointer",
                textAlign: "center",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                transition: "box-shadow 0.2s",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.boxShadow =
                  "0 4px 16px rgba(0,130,166,0.12)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)")
              }
            >
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>
                {item.icon}
              </div>
              <div
                style={{
                  fontWeight: 600,
                  color: "#1e293b",
                  fontSize: "0.95rem",
                }}
              >
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="dash-root">
      {/* Popup Splash Banner Modal on Load / Login */}
      {showBannerPopup &&
        banners.length > 0 &&
        (() => {
          const curBanner = banners[bannerIndex % banners.length];
          if (!curBanner) return null;
          const bImg = curBanner.image_url?.startsWith("http")
            ? curBanner.image_url
            : `${API_URL}${curBanner.image_url}`;
          const bText = curBanner.button_text || "Learn More";
          const bLink = curBanner.link_url || "#";

          return (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 999999,
                background: "rgba(51, 65, 85, 0.45)",
                backdropFilter: "blur(6px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "20px",
                animation: "fadeIn 0.25s ease-out",
              }}
              onClick={() => setShowBannerPopup(false)}
            >
              <div
                style={{
                  position: "relative",
                  background: "#ffffff",
                  borderRadius: "20px",
                  maxWidth: "520px",
                  width: "100%",
                  overflow: "hidden",
                  boxShadow: "0 20px 45px rgba(0, 0, 0, 0.18)",
                  display: "flex",
                  flexDirection: "column",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Banner Image with Floating X Close Button */}
                {bImg && (
                  <div
                    style={{
                      position: "relative",
                      width: "100%",
                      maxHeight: "300px",
                      overflow: "hidden",
                      background: "#f8fafc",
                    }}
                  >
                    <img
                      src={bImg}
                      alt={curBanner.title || "Banner"}
                      style={{
                        width: "100%",
                        height: "100%",
                        maxHeight: "300px",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />

                    {/* Circular Floating Close Button on Top-Right of Image */}
                    <button
                      onClick={() => setShowBannerPopup(false)}
                      style={{
                        position: "absolute",
                        top: "14px",
                        right: "14px",
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        background: "#ffffff",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
                        border: "none",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        zIndex: 10,
                        transition: "transform 0.2s ease",
                      }}
                      title="Close"
                    >
                      <X size={20} color="#0f172a" strokeWidth={2.5} />
                    </button>

                    {/* Multi-banner counter */}
                    {banners.length > 1 && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: "12px",
                          right: "12px",
                          background: "rgba(15, 23, 42, 0.75)",
                          color: "#fff",
                          padding: "4px 10px",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: "600",
                        }}
                      >
                        {bannerIndex + 1} / {banners.length}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Body Content */}
                <div
                  style={{
                    padding: "24px 28px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontSize: "20px",
                      fontWeight: "800",
                      color: "#0f172a",
                    }}
                  >
                    {curBanner.title || "Announcement"}
                  </h2>
                  {curBanner.description && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        color: "#334155",
                        lineHeight: "1.65",
                      }}
                    >
                      {curBanner.description}
                    </p>
                  )}

                  {/* Footer Meta & Controls */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: "16px",
                      paddingTop: "12px",
                      borderTop: "1px solid #f1f5f9",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "13px",
                        color: "#64748b",
                        fontWeight: "500",
                      }}
                    >
                      From Administration
                    </span>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      {banners.length > 1 && (
                        <div style={{ display: "flex", gap: "4px" }}>
                          <button
                            onClick={() =>
                              setBannerIndex((prev) =>
                                prev > 0 ? prev - 1 : banners.length - 1,
                              )
                            }
                            style={{
                              background: "#f1f5f9",
                              border: "none",
                              borderRadius: "6px",
                              padding: "5px 10px",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "600",
                              color: "#334155",
                            }}
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            onClick={() =>
                              setBannerIndex(
                                (prev) => (prev + 1) % banners.length,
                              )
                            }
                            style={{
                              background: "#f1f5f9",
                              border: "none",
                              borderRadius: "6px",
                              padding: "5px 10px",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: "600",
                              color: "#334155",
                            }}
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      )}

                      {bLink && bLink !== "#" && (
                        <a
                          href={bLink}
                          target={bLink.startsWith("http") ? "_blank" : "_self"}
                          rel="noreferrer"
                          style={{
                            background: "#0f172a",
                            color: "#fff",
                            padding: "7px 16px",
                            borderRadius: "8px",
                            fontSize: "12px",
                            fontWeight: "700",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          {bText} <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ── Header ── */}
      <div className="dash-header">
        <div className="dash-header-left">
          <h1 className="dash-greeting-h1">{greeting}! Admin!</h1>
          <p className="dash-quote">{displayQuote}</p>
        </div>
        <div className="dash-header-right-side">
          {data?.schoolInfo?.banner ? (
            <div className="dash-banner-container">
              <img
                src={data.schoolInfo.banner}
                alt="School Banner"
                className="dash-banner-image"
              />
            </div>
          ) : null}
          <div className="dash-header-actions">
            <div className="dash-date-badge">
              <Calendar size={13} />
              {BS_MONTH_NAMES_EN[bs.month - 1]} {bs.day}, {bs.year} BS
            </div>
            <button
              className={`dash-refresh-btn ${spinning ? "spinning" : ""}`}
              onClick={() => {
                fetchData();
                fetchPanels();
              }}
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Two-column grid ── */}
      <div className="new-dash-grid">
        {/* ════ LEFT MAIN ════ */}
        <div className="new-dash-main">
          {/* ── ROW 1: Student + Staff Stats ── */}
          <div className="stats-two-col">
            {/* Total Students Section */}
            <div className="stats-section-container student-section-bg">
              <div className="stats-pie-wrapper">
                <PieChart data={studentPieData} size={110} />
              </div>
              <div className="stats-info-card">
                <div className="stats-info-header">
                  <span className="stats-info-title">Total Students</span>
                </div>
                <div className="stats-info-row">
                  <span className="stats-info-value">{totalStudents}</span>
                  <div className="stats-info-icon-wrapper student-icon-color">
                    <Users size={22} />
                  </div>
                </div>
                <div className="stats-info-breakdown">
                  <div className="stats-breakdown-col">
                    <span className="breakdown-label">Boys</span>
                    <span className="breakdown-value">{boysCount || 0}</span>
                  </div>
                  <div className="stats-breakdown-col">
                    <span className="breakdown-label">Girls</span>
                    <span className="breakdown-value">{girlsCount || 0}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Total Staff Section */}
            <div className="stats-section-container staff-section-bg">
              <div className="stats-pie-wrapper">
                <PieChart data={staffPieData} size={110} />
              </div>
              <div className="stats-info-card">
                <div className="stats-info-header">
                  <span className="stats-info-title">Total Teachers</span>
                </div>
                <div className="stats-info-row">
                  <span className="stats-info-value">{totalTeachers}</span>
                  <div className="stats-info-icon-wrapper staff-icon-color">
                    <Presentation size={22} />
                  </div>
                </div>
                <div className="stats-info-breakdown">
                  <div className="stats-breakdown-col">
                    <span className="breakdown-label">Male</span>
                    <span className="breakdown-value">{maleTeachers || 0}</span>
                  </div>
                  <div className="stats-breakdown-col">
                    <span className="breakdown-label">Female</span>
                    <span className="breakdown-value">
                      {femaleTeachers || 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── ROW 2: Account Status ── */}
          <div className="section-card">
            <div className="section-header">
              <span className="section-title">
                <DollarSign size={15} />
                Account Status Summary
              </span>
              <span
                className="section-badge"
                style={{
                  background: "#f0f9ff",
                  color: "#0583ad",
                  border: "1px solid #bae6fd",
                  fontWeight: 600,
                }}
              >
                {data?.accountStatus?.collectionPct || 0}% Collected
              </span>
            </div>
            <div className="account-progress-wrap">
              <div className="account-progress-bar">
                <div
                  className="account-progress-fill"
                  style={{
                    width: `${data?.accountStatus?.collectionPct || 0}%`,
                  }}
                />
              </div>
              <span className="account-progress-pct">
                {data?.accountStatus?.collectionPct || 0}%
              </span>
            </div>
            <div className="account-cards-row">
              <div className="acc-card green-acc">
                <div className="acc-card-top">
                  <span className="acc-card-label">Fee Collected</span>
                  <TrendingUp size={14} color="#16a34a" />
                </div>
                <div className="acc-card-val">
                  Rs.{" "}
                  {(data?.accountStatus?.feeCollected || 0).toLocaleString()}
                </div>
              </div>
              <div className="acc-card red-acc">
                <div className="acc-card-top">
                  <span className="acc-card-label">Fee Pending</span>
                  <TrendingDown size={14} color="#dc2626" />
                </div>
                <div className="acc-card-val">
                  Rs. {(data?.accountStatus?.feePending || 0).toLocaleString()}
                </div>
              </div>
              <div className="acc-card cyan-acc">
                <div className="acc-card-top">
                  <span className="acc-card-label">Discount Given</span>
                  <Tag size={14} color="#0891b2" />
                </div>
                <div className="acc-card-val">
                  Rs.{" "}
                  {(data?.accountStatus?.discountGiven || 0).toLocaleString()}
                </div>
              </div>
              <div className="acc-card orange-acc">
                <div className="acc-card-top">
                  <span className="acc-card-label">Total Dues Billed</span>
                  <AlertTriangle size={14} color="#d97706" />
                </div>
                <div className="acc-card-val">
                  Rs. {(data?.accountStatus?.totalDues || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* ── ROW 3: Today Attendance ── */}
          <div className="section-card">
            <div className="section-header">
              <span className="section-title">
                <CheckCircle size={15} />
                Today Attendance
              </span>
            </div>
            <div className="attendance-row">
              {/* Present */}
              <div className="att-big-card present-card">
                <div className="att-big-top">
                  <span className="att-big-label">NO OF STUDENT PRESENT</span>
                  <div className="att-big-icon present-icon">
                    <CheckCircle size={16} />
                  </div>
                </div>
                <div className="att-big-val">{classAttendance.present}</div>
                <div className="att-big-rate">
                  {classAttendance.present + classAttendance.absent > 0
                    ? Math.round(
                        (classAttendance.present /
                          (classAttendance.present + classAttendance.absent)) *
                          100,
                      )
                    : 0}
                  % Present
                </div>
                <div className="att-mini-bar">
                  <div
                    className="att-mini-fill present-fill"
                    style={{
                      width: `${classAttendance.present + classAttendance.absent > 0 ? Math.round((classAttendance.present / (classAttendance.present + classAttendance.absent)) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>

              {/* Absent */}
              <div className="att-big-card absent-card">
                <div className="att-big-top">
                  <span className="att-big-label">NO OF ABSENT STUDENT</span>
                  <div className="att-big-icon absent-icon">
                    <XCircle size={16} />
                  </div>
                </div>
                <div className="att-big-val">{classAttendance.absent}</div>
                <div className="att-big-rate">
                  {classAttendance.present + classAttendance.absent > 0
                    ? Math.round(
                        (classAttendance.absent /
                          (classAttendance.present + classAttendance.absent)) *
                          100,
                      )
                    : 0}
                  % Absent
                </div>
                <div className="att-mini-bar">
                  <div
                    className="att-mini-fill absent-fill"
                    style={{
                      width: `${classAttendance.present + classAttendance.absent > 0 ? Math.round((classAttendance.absent / (classAttendance.present + classAttendance.absent)) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>

              {/* Pie chart mini */}
              <div
                className="att-donut-wrap"
                style={{ flexDirection: "column", gap: "8px" }}
              >
                <PieChart
                  data={[
                    {
                      label: "Present",
                      value: classAttendance.present,
                      color: "#10b981",
                    },
                    {
                      label: "Absent",
                      value: classAttendance.absent,
                      color: "#f97316",
                    },
                  ]}
                  size={100}
                />
                <div
                  style={{
                    fontSize: "11.5px",
                    fontWeight: 700,
                    color: "#64748b",
                  }}
                >
                  Total: {todayTotal}
                </div>
              </div>

              {/* Yesterday comparison */}
              <div className="att-big-card yesterday-card">
                <div className="att-big-top">
                  <span className="att-big-label">YESTERDAY VS TODAY</span>
                </div>
                <div
                  className="att-big-val"
                  style={{ color: "#0583ad", fontSize: "28px" }}
                >
                  {rateDiff > 0 ? "+" : ""}
                  {rateDiff}%
                </div>
                <div
                  className="att-big-rate"
                  style={{ display: "flex", alignItems: "center", gap: 4 }}
                >
                  {rateDiff > 0 ? (
                    <>
                      <TrendingUp size={13} color="#16a34a" />
                      <span style={{ color: "#16a34a" }}>
                        Increase in presence
                      </span>
                    </>
                  ) : rateDiff < 0 ? (
                    <>
                      <TrendingDown size={13} color="#dc2626" />
                      <span style={{ color: "#dc2626" }}>
                        Decrease in presence
                      </span>
                    </>
                  ) : (
                    <span style={{ color: "#64748b" }}>
                      No change in presence
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#64748b",
                    marginTop: "12px",
                    lineHeight: "1.5",
                  }}
                >
                  <strong>Yesterday:</strong> {roundedYesterdayRate}% Present
                  <br />
                  <strong>Today:</strong> {roundedTodayRate}% Present
                </div>
              </div>
            </div>
          </div>

          {/* ── ROW 4: Students Analysis ── */}
          <div className="section-card">
            <div className="section-header">
              <span className="section-title">
                <TrendingUp size={15} />
                Students Analysis
              </span>
              <span className="section-badge">By Class</span>
            </div>
            <StudentsBarChart data={data?.studentsByClass || []} />
          </div>

          {/* ── ROW 5: Student & Teacher Birthdays ── */}
          <div className="stats-two-col">
            {/* Student Birthday Card */}
            <div className="section-card">
              <div className="section-header">
                <span className="section-title">
                  <Gift size={15} /> Today's Student Birthdays ({m.length})
                </span>
                <div className="birthday-carousel-controls">
                  {m.length > 0 && (
                    <button
                      className="birthday-control-btn birthday-download-btn"
                      onClick={() =>
                        downloadCardAsImage(
                          studentPosterRef,
                          [
                            m[studentCarouselIdx]?.first_name,
                            m[studentCarouselIdx]?.last_name,
                          ]
                            .filter(Boolean)
                            .join("_") + "_Birthday",
                        )
                      }
                      title="Download birthday card"
                    >
                      <Download size={14} />
                    </button>
                  )}
                  <button
                    className="birthday-control-btn"
                    onClick={prevStudentBirthday}
                    disabled={m.length <= 1}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    className="birthday-control-btn"
                    onClick={nextStudentBirthday}
                    disabled={m.length <= 1}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
              <div className="birthday-card-body-container">
                {m.length === 0 ? (
                  <div className="birthday-empty-state">
                    <div className="birthday-empty-icon-wrap">
                      <svg
                        className="birthday-warning-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2"
                      >
                        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    </div>
                    <div className="birthday-empty-text">
                      No Student Has Birthday Today!
                    </div>
                  </div>
                ) : (
                  <div className="bd-poster" ref={studentPosterRef}>
                    <div className="bd-top-decoration">
                      <img src="/birthdayIcons/top-decoration.png" alt="top" />
                    </div>
                    <div className="bd-poster-title">Student Birthday</div>
                    <div className="bd-body-section">
                      <div className="bd-left-section">
                        <img src="/birthdayIcons/left-ballon.png" alt="left" />
                      </div>
                      <div className="bd-middle-section">
                        {m[studentCarouselIdx]?.photo ? (
                          <img
                            src={`${API_URL}${m[studentCarouselIdx].photo}`}
                            alt={m[studentCarouselIdx].first_name}
                            className="bd-profile-img"
                            onError={(e) => {
                              const target =
                                e.currentTarget as HTMLImageElement;
                              target.onerror = null;
                              target.src = studentPlaceholderPhoto(
                                m[studentCarouselIdx]?.gender,
                              );
                            }}
                          />
                        ) : (
                          <img
                            src={studentPlaceholderPhoto(
                              m[studentCarouselIdx]?.gender,
                            )}
                            alt="Student Placeholder"
                            className="bd-profile-img"
                          />
                        )}
                        <div className="bd-happy-birthday">
                          HAPPY BIRTHDAY !
                        </div>
                        <p className="bd-student-name">
                          {[
                            m[studentCarouselIdx]?.first_name,
                            m[studentCarouselIdx]?.middle_name,
                            m[studentCarouselIdx]?.last_name,
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        </p>
                        <p className="bd-class-section">
                          Class: {m[studentCarouselIdx]?.class_name || "—"}{" "}
                          {m[studentCarouselIdx]?.section_name
                            ? `"${m[studentCarouselIdx].section_name}"`
                            : ""}
                        </p>
                      </div>
                      <div className="bd-right-section">
                        <img
                          src="/birthdayIcons/right-ballon.png"
                          alt="right"
                        />
                      </div>
                    </div>
                    <div className="bd-bottom-decoration">
                      <img
                        src="/birthdayIcons/bottom-decoration.png"
                        alt="bottom"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Teacher Birthday Card */}
            <div className="section-card">
              <div className="section-header">
                <span className="section-title">
                  <Gift size={15} /> Today's Employee Birthdays ({h.length})
                </span>
                <div className="birthday-carousel-controls">
                  {h.length > 0 && (
                    <button
                      className="birthday-control-btn birthday-download-btn"
                      onClick={() =>
                        downloadCardAsImage(
                          teacherPosterRef,
                          [
                            h[teacherCarouselIdx]?.first_name,
                            h[teacherCarouselIdx]?.last_name,
                          ]
                            .filter(Boolean)
                            .join("_") + "_Birthday",
                        )
                      }
                      title="Download birthday card"
                    >
                      <Download size={14} />
                    </button>
                  )}
                  <button
                    className="birthday-control-btn"
                    onClick={prevTeacherBirthday}
                    disabled={h.length <= 1}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    className="birthday-control-btn"
                    onClick={nextTeacherBirthday}
                    disabled={h.length <= 1}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
              <div className="birthday-card-body-container">
                {h.length === 0 ? (
                  <div className="birthday-empty-state">
                    <div className="birthday-empty-icon-wrap">
                      <svg
                        className="birthday-warning-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2"
                      >
                        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    </div>
                    <div className="birthday-empty-text">
                      No Employee Has Birthday Today!
                    </div>
                  </div>
                ) : (
                  <div
                    className="bd-poster bd-poster-teacher"
                    ref={teacherPosterRef}
                  >
                    <div className="bd-top-decoration">
                      <img src="/birthdayIcons/top-decoration.png" alt="top" />
                    </div>
                    <div className="bd-poster-title">Employee Birthday</div>
                    <div className="bd-body-section">
                      <div className="bd-left-section">
                        <img src="/birthdayIcons/left-ballon.png" alt="left" />
                      </div>
                      <div className="bd-middle-section">
                        {h[teacherCarouselIdx]?.photo ? (
                          <img
                            src={`${API_URL}${h[teacherCarouselIdx].photo}`}
                            alt={h[teacherCarouselIdx].first_name}
                            className="bd-profile-img"
                            onError={(e) => {
                              const target =
                                e.currentTarget as HTMLImageElement;
                              target.onerror = null;
                              target.src = employeePlaceholderPhoto(
                                h[teacherCarouselIdx]?.gender,
                              );
                            }}
                          />
                        ) : (
                          <img
                            src={employeePlaceholderPhoto(
                              h[teacherCarouselIdx]?.gender,
                            )}
                            alt="Employee Placeholder"
                            className="bd-profile-img"
                          />
                        )}
                        <div className="bd-happy-birthday">
                          HAPPY BIRTHDAY !
                        </div>
                        <p className="bd-student-name">
                          {[
                            h[teacherCarouselIdx]?.first_name,
                            h[teacherCarouselIdx]?.middle_name,
                            h[teacherCarouselIdx]?.last_name,
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        </p>
                        <p className="bd-class-section">
                          {[
                            h[teacherCarouselIdx]?.designation,
                            h[teacherCarouselIdx]?.department,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Staff"}
                        </p>
                        <p className="bd-age-section">
                          Age:{" "}
                          {calculateAgeBS(h[teacherCarouselIdx]?.dob_bs, bs)}
                        </p>
                      </div>
                      <div className="bd-right-section">
                        <img
                          src="/birthdayIcons/right-ballon.png"
                          alt="right"
                        />
                      </div>
                    </div>
                    <div className="bd-bottom-decoration">
                      <img
                        src="/birthdayIcons/bottom-decoration.png"
                        alt="bottom"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* end stats-two-col Row 5 */}
        </div>
        {/* end new-dash-main */}

        {/* ════ RIGHT SIDEBAR ════ */}
        <div className="new-dash-sidebar">
          <StickyNotesPanel
            notes={stickyNotes}
            onToggle={handleToggleNote}
            onDelete={handleDeleteNote}
            onAdd={handleAddNote}
          />

          <ActivitiesPanel
            activities={activities}
            onDelete={handleDeleteActivity}
          />
        </div>
        {/* end new-dash-sidebar */}
      </div>
      {/* end new-dash-grid */}
    </div>
  );
}
