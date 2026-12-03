import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  TeacherProvider,
  useTeacher,
  TEACHER_TOKEN_KEY,
} from "./context/TeacherContext";
import { ScheduleProvider } from "../context/ScheduleContext";
import PageLister from "../components/PageLister";
import TeacherLoginPage from "./pages/Auth/TeacherLoginPage";
import TeacherSidebar from "./components/TeacherSidebar";
import TeacherNavbar from "./components/TeacherNavbar";
import TeacherDashboard from "./pages/Dashboard/TeacherDashboard";
import {
  TeacherProfilePage,
  TeacherChangePasswordPage,
} from "./pages/Profile/TeacherProfilePages";
import MyStudentsPage from "./pages/Student/MyStudentsPage";
import StudentListPage from "./pages/Student/StudentListPage";
import StudentRemarksPage from "./pages/Student/StudentRemarksPage";
import ClassTeacherRemarksPage from "./pages/Exams&Results/Remarks/ClassTeacherRemarksPage";
import StudentLeaveRequestPage from "./pages/Student/StudentLeaveRequestPage";
import AcademicYearPickerPage from "./pages/Academic/AcademicYearPickerPage";
import RecordsPage from "./pages/Student/RecordsPage";
import TeacherTabulationPage from "./pages/Exams&Results/Tabulation/TeacherTabulationPage";
import TeacherMarksheetPage from "./pages/Exams&Results/Marksheet/TeacherMarksheetPage";
import ExamAttendancePage from "./pages/Exams&Results/ExamAttendance/ExamAttendancePage";
import ExaminationDashboard from "./pages/Examination/ExaminationDashboard";
import TeacherRouterPatch from "./components/TeacherRouterPatch";
import "../index.css";
import "./TeacherPortal.css";
import NotFoundPage from "../components/NotFoundPage";

// ── Page imports (lazy-loaded on demand) ──────────────────────────────────
const SubjectPage = lazy(() => import("../pages/AcademicManagement/SubjectSetup/Subject/SubjectPage"));
const SubjectMappingPage = lazy(() => import("../pages/AcademicManagement/SubjectSetup/Mapping/SubjectMappingPage"));
const ManageSchedulePage = lazy(() => import("../pages/AcademicManagement/Schedule/Manage/ManageSchedulePage"));
const TimetablePage = lazy(() => import("./pages/Academic/Timetable/TimetablePage"));
const HomeworkPage = lazy(() => import("./pages/Academic/Homework/HomeworkPage"));
const OnlineClassesPage = lazy(() => import("./pages/Academic/OnlineClass/OnlineClassesPage"));
const CoordinatorUserCredentialPage = lazy(() => import("./pages/Academic/UserCredential/CoordinatorUserCredentialPage"));
const StudentAttendancePage = lazy(() => import("../pages/Attendance/StudentAttendance/StudentAttendancePage"));
const EmployeeAttendancePage = lazy(() => import("../pages/Attendance/EmployeeAttendance/EmployeeAttendancePage"));
const AttendanceDashboard = lazy(() => import("../pages/Attendance/AttendanceDashboard"));
const AttendancePage = lazy(() => import("./pages/Attendance/AttendancePage"));
const ClassAttendancePage = lazy(() => import("./pages/Attendance/ClassAttendance/ClassAttendancePage"));
const SubjectAttendancePage = lazy(() => import("./pages/Attendance/SubjectAttendance/SubjectAttendancePage"));
const ExamSchedulePage = lazy(() => import("../pages/ExaminationManagement/ExamSchedule/ExamSchedulePage"));
const ShiftPlanPage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/ShiftPlan/ShiftPlanPage"));
const RoomSetupPage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/RoomSetup/RoomSetupPage"));
const RoomDetailsPage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/RoomDetails/RoomDetailsPage"));
const AllocateStudentPage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/AllocateStudent/AllocateStudentPage"));
const OralSheetPage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/OralSheet/OralSheetPage"));
const ExaminerSchedulePage = lazy(() => import("../pages/ExaminationManagement/ExamSeatPlan/ExaminerSchedule/ExaminerSchedulePage"));
const MarkSetupPage = lazy(() => import("../pages/ExaminationManagement/MarkSetup/MarkSetupPage"));
const DivisionGradePage = lazy(() => import("../pages/ExaminationManagement/DivisionGrade/DivisionGradePage"));
const CommentSetupPage = lazy(() => import("../pages/ExaminationManagement/CommentSetup/CommentSetupPage"));
const ResultSetupPage = lazy(() => import("../pages/ExaminationManagement/ResultSetup/ResultSetupPage"));
const MarksheetPage = lazy(() => import("../pages/ExaminationManagement/Report/MarksheetPage"));

// ── Fee & Billing pages (Accountant role — lazy loaded) ─────────────────────
const FeeItemPage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/FeeItemPage/FeeItemPage"));
const FeeItemCreatePage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/FeeItemPage/FeeItemCreatePage"));
const FeeMappingPage = lazy(() => import("../pages/FeeManagement/FeeMapping/FeeMappingPage"));
const DiscountSetupPage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/discount/DiscountSetupPage"));
const ConcessionWaiversPage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/ConcessionWaivers/ConcessionWaiversPage"));
const FineSetupPage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/FineSetup/FineSetupPage"));
const StudentOpeningPage = lazy(() => import("../pages/FeeManagement/FeeItemSetup/StudentOpening/StudentOpeningPage"));
const BillGeneratePage = lazy(() => import("../pages/FeeManagement/Billing/BillGeneratePage/BillGeneratePage"));
const ManualBillingPage = lazy(() => import("../pages/FeeManagement/Billing/ManualBilling/ManualBillingPage"));
const FeeDebitPage = lazy(() => import("../pages/FeeManagement/Billing/FeeDebitPage"));
const BillPrintPage = lazy(() => import("../pages/FeeManagement/Billing/BillPrintPage"));
const ReceiptBookPage = lazy(() => import("../pages/FeeManagement/ReceiptBook/ReceiptBookPage"));
const GroupReceiptBookPage = lazy(() => import("../pages/FeeManagement/GroupReceiptBook/GroupReceiptBookPage"));
const FeeReturnPage = lazy(() => import("../pages/FeeManagement/FeeReturn/FeeReturnPage"));
const StudentStatementPage = lazy(() => import("../pages/FeeManagement/StudentStatements/StudentStatementPage"));
const FeeSummaryPage = lazy(() => import("../pages/FeeManagement/Report/FeeSummary/FeeSummaryPage"));
const IncomeRegisterPage = lazy(() => import("../pages/FeeManagement/Report/IncomeRegisterPage"));
const FeeAdditionalReportPage = lazy(() => import("../pages/FeeManagement/Report/FeeAdditionalReportPage"));
const FeeSetupPage = lazy(() => import("../pages/FeeManagement/FeeSetupPage"));

// ── Communication pages ───────────────────────────────────────────────────
const MessagePage = lazy(() => import("../pages/Communication/Message/MessagePage"));
const FeedbackPage = lazy(() => import("../pages/Communication/FeedbackPage"));

// ── System/Employee pages ─────────────────────────────────────────────────
const TeacherEmployeeDirectoryPage = lazy(() => import("./pages/TeacherManagement/TeacherEmployeeDirectoryPage"));
const ExamScheduleTeacherPage = lazy(() => import("./pages/Exams&Results/ExamSchedule/ExamSchedule"));
const TeacherMarksEntryPage = lazy(() => import("./pages/Exams&Results/MarksEntry/MarksEntryPage"));

import { PageLoader as TeacherPageLoader } from "@/components/ui/Spinner";


// Coming soon placeholder
const ComingSoon: React.FC<{ label?: string }> = ({ label }) => (
  <div
    style={{
      padding: "3rem 2rem",
      textAlign: "center",
      color: "#94a3b8",
      fontFamily: "Outfit, Inter, sans-serif",
    }}
  >
    <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>🚧</div>
    <p style={{ fontSize: "1rem", fontWeight: 500, margin: 0 }}>
      {label || "Coming Soon"}
    </p>
  </div>
);

// Injects teacher token as erp_teacher_token so ScheduleContext works
// WITHOUT touching erp_token (which belongs to the admin portal)
const TeacherTokenBridge: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { token } = useTeacher();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Store teacher token under its own key — never overwrite erp_token
    if (token) {
      localStorage.setItem("erp_teacher_token", token);
      // Temporarily mirror to erp_token ONLY within this tab via sessionStorage flag
      // ScheduleContext reads erp_token, so we patch it just for this tab's lifetime
      sessionStorage.setItem("erp_token_override", token);
    } else {
      localStorage.removeItem("erp_teacher_token");
      sessionStorage.removeItem("erp_token_override");
    }
    setReady(true);
    return () => {
      sessionStorage.removeItem("erp_token_override");
      localStorage.removeItem("erp_teacher_token");
    };
  }, [token]);
  if (!ready) return null;
  return <>{children}</>;
};

// Teacher menu items for tab tracking
const TEACHER_MENU = [
  {
    id: "teacher-dashboard",
    label: "Dashboard",
    path: "/teacher-portal/dashboard",
  },
  {
    id: "teacher-my-students",
    label: "My Students",
    path: "/teacher-portal/my-students",
  },
  {
    id: "teacher-student-list",
    label: "Student List",
    path: "/teacher-portal/student/list",
  },
  {
    id: "teacher-student-records",
    label: "Records",
    path: "/teacher-portal/student/records",
  },
  {
    id: "teacher-subjects",
    label: "Subjects",
    path: "/teacher-portal/academic/subjects",
  },
  {
    id: "teacher-subject-mapping",
    label: "Subject Mapping",
    path: "/teacher-portal/academic/subject-mapping",
  },
  {
    id: "teacher-att-dashboard",
    label: "Attendance Overview",
    path: "/teacher-portal/attendance/dashboard",
  },
  {
    id: "teacher-att-student",
    label: "Student Attendance",
    path: "/teacher-portal/attendance/student",
  },
  {
    id: "teacher-att-employee",
    label: "Employee Attendance",
    path: "/teacher-portal/attendance/employee",
  },
  {
    id: "teacher-exam-schedule",
    label: "Exam Schedule",
    path: "/teacher-portal/exam/schedule",
  },
  {
    id: "teacher-exam-shift",
    label: "Shift Plan",
    path: "/teacher-portal/exam/seat-plan/shift",
  },
  {
    id: "teacher-exam-room",
    label: "Room Setup",
    path: "/teacher-portal/exam/seat-plan/room",
  },
  {
    id: "teacher-exam-room-det",
    label: "Room Details",
    path: "/teacher-portal/exam/seat-plan/room-details",
  },
  {
    id: "teacher-exam-allocate",
    label: "Allocate Student",
    path: "/teacher-portal/exam/seat-plan/allocate",
  },
  {
    id: "teacher-exam-oral",
    label: "Oral Sheet",
    path: "/teacher-portal/exam/seat-plan/oral",
  },
  {
    id: "teacher-exam-duty",
    label: "Examiner Schedule",
    path: "/teacher-portal/exam/seat-plan/duty",
  },
  {
    id: "teacher-mark-setup",
    label: "Mark Setup",
    path: "/teacher-portal/exam/mark-setup",
  },
  {
    id: "teacher-marks-entry",
    label: "Marks Entry",
    path: "/teacher-portal/exam/marks-entry",
  },
  {
    id: "teacher-tabulation",
    label: "Tabulation",
    path: "/teacher-portal/exam/tabulation",
  },
  {
    id: "teacher-marksheet",
    label: "Marksheet",
    path: "/teacher-portal/exam/marksheet/normal",
  },
  {
    id: "teacher-class-remarks",
    label: "Class Teacher Remarks",
    path: "/teacher-portal/exam/class-remarks",
  },
  {
    id: "teacher-student-achievement",
    label: "Student Achievement",
    path: "/teacher-portal/exam/student-achievement",
  },
  {
    id: "teacher-class-test",
    label: "Class Test",
    path: "/teacher-portal/exam/class-test",
  },
  {
    id: "teacher-bulk-att",
    label: "Bulk Attendance",
    path: "/teacher-portal/exam/bulk-attendance",
  },
  {
    id: "teacher-division",
    label: "Division & Grade",
    path: "/teacher-portal/exam/division",
  },
  {
    id: "teacher-comment",
    label: "Comment Setup",
    path: "/teacher-portal/exam/comment",
  },
  {
    id: "teacher-result",
    label: "Result Setup",
    path: "/teacher-portal/exam/result-setup",
  },
  { id: "teacher-profile", label: "Profile", path: "/teacher-portal/profile" },
  {
    id: "teacher-change-pwd",
    label: "Change Password",
    path: "/teacher-portal/change-password",
  },

  // ── New Teacher-role sidebar entries (tab labels for the redesigned menu) ──
  {
    id: "teacher-messages",
    label: "Messages",
    path: "/teacher-portal/communication/messages",
  },
  {
    id: "teacher-student-remarks",
    label: "Student Remarks",
    path: "/teacher-portal/student/remarks",
  },
  {
    id: "teacher-student-leave-request",
    label: "Student Leave Request",
    path: "/teacher-portal/student/leave-request",
  },
  {
    id: "teacher-att-class",
    label: "Class Attendance",
    path: "/teacher-portal/attendance/class",
  },
  {
    id: "teacher-att-subject",
    label: "Subject Attendance",
    path: "/teacher-portal/attendance/subject",
  },
  {
    id: "teacher-timetable",
    label: "Timetable",
    path: "/teacher-portal/academic/timetable",
  },
  {
    id: "teacher-homework",
    label: "Homework",
    path: "/teacher-portal/academic/homework",
  },
  {
    id: "teacher-online-classes",
    label: "Online Classes",
    path: "/teacher-portal/academic/online-classes",
  },
  {
    id: "teacher-lesson-plans",
    label: "Lesson Plans",
    path: "/teacher-portal/academic/lesson-plans",
  },
  {
    id: "teacher-todays-classes",
    label: "Today's Classes",
    path: "/teacher-portal/academic/todays-classes",
  },
  {
    id: "teacher-syllabus-status",
    label: "Syllabus Status",
    path: "/teacher-portal/academic/syllabus-status",
  },
  {
    id: "teacher-term-syllabus",
    label: "Term Syllabus",
    path: "/teacher-portal/academic/term-syllabus",
  },
  {
    id: "teacher-class-tests",
    label: "Class Tests",
    path: "/teacher-portal/assessment/class-tests",
  },
  {
    id: "teacher-evaluation-area",
    label: "Evaluation Area",
    path: "/teacher-portal/assessment/evaluation-area",
  },
  {
    id: "teacher-exam-schedule",
    label: "Exam Schedule",
    path: "/teacher-portal/exams-results/schedule",
  },
  {
    id: "teacher-marks-entry",
    label: "Marks Entry",
    path: "/teacher-portal/exams-results/marks-entry",
  },
  {
    id: "teacher-exam-attendance",
    label: "Exam Attendance",
    path: "/teacher-portal/exams-results/exam-attendance",
  },
  {
    id: "teacher-tabulation",
    label: "Tabulation",
    path: "/teacher-portal/exams-results/tabulation",
  },
  {
    id: "teacher-marksheet",
    label: "Marksheet",
    path: "/teacher-portal/exams-results/marksheet",
  },
  {
    id: "teacher-class-remarks",
    label: "Class Teacher Remarks",
    path: "/teacher-portal/exams-results/class-remarks",
  },
  {
    id: "teacher-student-achievements",
    label: "Student Achievements",
    path: "/teacher-portal/exams-results/student-achievements",
  },
  {
    id: "teacher-att-log",
    label: "Attendance Log",
    path: "/teacher-portal/my-employment/attendance-log",
  },
  {
    id: "teacher-att-yearly-summary",
    label: "Attendance Yearly Summary",
    path: "/teacher-portal/my-employment/attendance-yearly-summary",
  },
  {
    id: "teacher-leave-request",
    label: "Leave Request",
    path: "/teacher-portal/my-employment/leave-request",
  },
  {
    id: "teacher-leave-balance",
    label: "Leave Balance",
    path: "/teacher-portal/my-employment/leave-balance",
  },
  {
    id: "teacher-payslip",
    label: "Payslip",
    path: "/teacher-portal/my-employment/payslip",
  },
  {
    id: "teacher-my-remarks",
    label: "My Remarks",
    path: "/teacher-portal/more/my-remarks",
  },
  {
    id: "teacher-employee-directory",
    label: "Employee Directory",
    path: "/teacher-portal/more/employee-directory",
  },
  {
    id: "teacher-notification-log",
    label: "Send Notification Log",
    path: "/teacher-portal/more/notification-log",
  },
];

// ── Main teacher layout with full PageLister tab management ──────────────────
const TeacherLayout: React.FC = () => {
  const { isLoggedIn, isFeatureEnabled, logout } = useTeacher();
  const MOBILE_BREAKPOINT = 1024;
  const [isCollapsed, setIsCollapsed] = useState(
    () =>
      typeof window !== "undefined" && window.innerWidth <= MOBILE_BREAKPOINT,
  );
  const location = useLocation();
  const navigate = useNavigate();
  const tabLocations = useRef<Record<string, any>>({});

  // ── Responsive sidebar: on mobile it behaves as an overlay drawer that
  // starts closed; on desktop it stays open and pushes content over. ────────
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > MOBILE_BREAKPOINT) {
        setIsCollapsed(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobileViewport = () =>
    typeof window !== "undefined" && window.innerWidth <= MOBILE_BREAKPOINT;

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    if (isMobileViewport() && !isCollapsed) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isCollapsed]);

  // Only auto-close the drawer on link taps when we're actually on mobile
  const closeMobileSidebar = () => {
    if (isMobileViewport()) setIsCollapsed(true);
  };

  // ── Security: inactivity, tab-close, browser-close logout ──────────────────
  useEffect(() => {
    if (!isLoggedIn) return;

    const INACTIVITY_MIN = 15;
    const TAB_CLOSE_MIN = 2;

    // Restore from tab-close timestamp
    const tabClosedAt = localStorage.getItem("teacher_tab_closed_at");
    if (tabClosedAt) {
      const elapsed = Date.now() - Number(tabClosedAt);
      localStorage.removeItem("teacher_tab_closed_at");
      if (elapsed > TAB_CLOSE_MIN * 60 * 1000) {
        logout();
        return;
      }
    }

    // Set session cookie and activity timestamp
    document.cookie = "teacher_session_active=true; path=/";
    localStorage.setItem("teacher_last_active", Date.now().toString());

    // Activity tracking
    const updateActivity = () =>
      localStorage.setItem("teacher_last_active", Date.now().toString());
    ["mousemove", "keydown", "mousedown", "scroll", "click"].forEach((e) =>
      window.addEventListener(e, updateActivity),
    );

    // Inactivity check every 10s
    const inactivityInterval = setInterval(() => {
      const last = localStorage.getItem("teacher_last_active");
      if (last && Date.now() - Number(last) > INACTIVITY_MIN * 60 * 1000) {
        logout();
      }
    }, 10000);

    // Tab/browser close
    const handleUnload = () => {
      localStorage.setItem("teacher_tab_closed_at", Date.now().toString());
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      ["mousemove", "keydown", "mousedown", "scroll", "click"].forEach((e) =>
        window.removeEventListener(e, updateActivity),
      );
      clearInterval(inactivityInterval);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [isLoggedIn, logout]);
  // ───────────────────────────────────────────────────────────────────────────

  const [tabs, setTabs] = useState([
    {
      id: "teacher-dashboard",
      label: "Dashboard",
      path: "/teacher-portal/dashboard",
    },
  ]);

  const findMenuItem = useCallback((path: string) => {
    return TEACHER_MENU.find(
      (m) => path === m.path || path.startsWith(m.path + "/"),
    );
  }, []);

  // Add tab when navigating to a new page
  useEffect(() => {
    const path = location.pathname;
    const item = findMenuItem(path);
    if (item) {
      setTabs((prev) => {
        if (prev.find((t) => t.id === item.id)) return prev;
        return [...prev, { id: item.id, label: item.label, path: item.path }];
      });
    }
  }, [location.pathname, findMenuItem]);

  const closeTab = (e: React.MouseEvent, tabPath: string) => {
    e.stopPropagation();
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.path === tabPath);
      const newTabs = prev.filter((t) => t.path !== tabPath);
      if (newTabs.length === 0) {
        navigate("/teacher-portal/dashboard");
        return [
          {
            id: "teacher-dashboard",
            label: "Dashboard",
            path: "/teacher-portal/dashboard",
          },
        ];
      }
      if (
        location.pathname === tabPath ||
        location.pathname.startsWith(tabPath + "/")
      ) {
        navigate(newTabs[Math.max(0, idx - 1)].path);
      }
      return newTabs;
    });
  };

  const isTabActive = (tab: any, path: string) =>
    path === tab.path || path.startsWith(tab.path + "/");

  // Refresh icon: increments the refresh counter for the currently active
  // tab only, which changes that tab's React `key` and forces it to
  // unmount + remount (rerunning its data-fetching useEffects) — same
  // mechanism as admin's App.tsx handleSiteRefresh. Without this, the
  // navbar refresh button only re-triggers ScheduleContext's admin-wide
  // dataset fetch, which has nothing to do with whatever teacher-portal
  // page is actually on screen.
  const [tabRefreshKeys, setTabRefreshKeys] = useState<Record<string, number>>(
    {},
  );
  const handleSiteRefresh = useCallback(() => {
    const activeTab = tabs.find((tab) => isTabActive(tab, location.pathname));
    if (activeTab) {
      setTabRefreshKeys((prev) => ({
        ...prev,
        [activeTab.id]: (prev[activeTab.id] || 0) + 1,
      }));
    }
  }, [tabs, location.pathname]);
  const activeTabId =
    tabs.find((tab) => isTabActive(tab, location.pathname))?.id || "default";
  const activeTabRefreshKey = tabRefreshKeys[activeTabId] || 0;

  const FeatureGuard: React.FC<{
    featureKey: string;
    children: React.ReactNode;
  }> = ({ featureKey, children }) => {
    if (!isFeatureEnabled(featureKey))
      return <Navigate to="/teacher-portal/dashboard" replace />;
    return <>{children}</>;
  };

  return (
    <TeacherTokenBridge>
      <ScheduleProvider>
        {/* Root layout */}
        <div className={`tp-layout${isCollapsed ? " sidebar-collapsed" : ""}`}>
          {/* Fixed sidebar */}
          <TeacherSidebar
            isCollapsed={isCollapsed}
            onClose={closeMobileSidebar}
          />

          {/* Mobile backdrop — only rendered/visible below the breakpoint via CSS */}
          <div
            className={`tp-sidebar-overlay${!isCollapsed ? " open" : ""}`}
            onClick={() => setIsCollapsed(true)}
            aria-hidden="true"
          />

          {/* Scrollable content area, offset by sidebar */}
          <div className="tp-content">
            {/* Sticky top bar */}
            <div style={{ position: "sticky", top: 0, zIndex: 30 }}>
              <TeacherNavbar
                onToggleSidebar={() => setIsCollapsed(!isCollapsed)}
                onSiteRefresh={handleSiteRefresh}
              />
              <PageLister
                tabs={tabs}
                activePath={location.pathname}
                isTabActive={isTabActive}
                onTabClick={(path) => {
                  const tab = tabs.find((t) => t.path === path);
                  const saved = tab ? tabLocations.current[tab.id] : null;
                  navigate(saved?.pathname || path, {
                    state: saved?.state || null,
                  });
                }}
                onTabClose={closeTab}
              />
            </div>
            {/* Page content */}
            <main className="page-content">
              <Suspense fallback={<TeacherPageLoader />}>
                <Routes key={`${activeTabId}-${activeTabRefreshKey}`}>
                <Route path="dashboard" element={<TeacherDashboard />} />
                <Route path="my-students" element={<FeatureGuard featureKey="student_list"><MyStudentsPage /></FeatureGuard>} />
                <Route path="student/list" element={<FeatureGuard featureKey="student_list"><StudentListPage /></FeatureGuard>} />
                <Route path="student/records/*" element={<RecordsPage />} />
                <Route path="exam/marks-entry/*" element={<TeacherMarksEntryPage />} />

                {/* All reused admin pages wrapped with TeacherRouterPatch
                    so navigate() and TabNavigation auto-prefix /teacher-portal */}
                <Route
                  path="academic/subjects"
                  element={
                    <FeatureGuard featureKey="academic_subjects">
                      <TeacherRouterPatch>
                        <SubjectPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="academic/subject-mapping"
                  element={
                    <FeatureGuard featureKey="academic_subject_mapping">
                      <TeacherRouterPatch>
                        <SubjectMappingPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="academic/user-credential/*"
                  element={
                    <FeatureGuard featureKey="academic_user_credential">
                      <TeacherRouterPatch>
                        <CoordinatorUserCredentialPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="academic/user-credential/employee"
                  element={
                    <FeatureGuard featureKey="academic_user_credential">
                      <TeacherRouterPatch>
                        <CoordinatorUserCredentialPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="academic/user-credential/parent"
                  element={
                    <FeatureGuard featureKey="academic_user_credential">
                      <TeacherRouterPatch>
                        <CoordinatorUserCredentialPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="attendance/dashboard"
                  element={
                    <FeatureGuard featureKey="attendance_dashboard">
                      <TeacherRouterPatch>
                        <AttendanceDashboard />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="attendance/student"
                  element={
                    <FeatureGuard featureKey="attendance_student">
                      <TeacherRouterPatch>
                        <StudentAttendancePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="attendance/employee"
                  element={
                    <FeatureGuard featureKey="attendance_employee">
                      <TeacherRouterPatch>
                        <EmployeeAttendancePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="attendance/*"
                  element={
                    <FeatureGuard featureKey="attendance">
                      <AttendancePage />
                    </FeatureGuard>
                  }
                />

                <Route
                  path="exam/dashboard"
                  element={
                    <FeatureGuard featureKey="exam_dashboard">
                      <ExaminationDashboard />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/schedule/*"
                  element={
                    <FeatureGuard featureKey="exam_schedule">
                      <TeacherRouterPatch>
                        <ExamSchedulePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/shift/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <ShiftPlanPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/room/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <RoomSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/room-details/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <RoomDetailsPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/allocate/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <AllocateStudentPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/oral/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <OralSheetPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan/duty/*"
                  element={
                    <FeatureGuard featureKey="exam_seat_plan">
                      <TeacherRouterPatch>
                        <ExaminerSchedulePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/seat-plan"
                  element={
                    <Navigate
                      to="/teacher-portal/exam/seat-plan/room"
                      replace
                    />
                  }
                />
                <Route
                  path="exam/mark-setup/*"
                  element={
                    <FeatureGuard featureKey="exam_mark_setup">
                      <TeacherRouterPatch>
                        <MarkSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/division/*"
                  element={
                    <FeatureGuard featureKey="exam_division_grade">
                      <TeacherRouterPatch>
                        <DivisionGradePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/comment/*"
                  element={
                    <FeatureGuard featureKey="exam_comment_setup">
                      <TeacherRouterPatch>
                        <CommentSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/result-setup/*"
                  element={
                    <FeatureGuard featureKey="exam_result_setup">
                      <TeacherRouterPatch>
                        <ResultSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="exam/class-test"
                  element={<Navigate to="/teacher-portal/assessment/class-tests" replace />}
                />
                <Route
                  path="exam/bulk-attendance"
                  element={<Navigate to="/teacher-portal/exams-results/exam-attendance" replace />}
                />

                {/* New Exams & Results routes (redesigned sidebar) */}
                <Route
                  path="exams-results/schedule"
                  element={<ExamScheduleTeacherPage />}
                />
                <Route
                  path="exams-results/marks-entry/*"
                  element={<TeacherMarksEntryPage />}
                />
                <Route
                  path="exams-results/exam-attendance"
                  element={<ExamAttendancePage />}
                />
                <Route
                  path="exams-results/tabulation"
                  element={<TeacherTabulationPage />}
                />
                <Route
                  path="exams-results/marksheet"
                  element={<TeacherMarksheetPage />}
                />
                <Route
                  path="exams-results/class-remarks"
                  element={<ClassTeacherRemarksPage />}
                />
                <Route
                  path="exams-results/student-achievements"
                  element={<ComingSoon label="Student Achievements" />}
                />
                
                {/* Legacy exam paths for backward compatibility */}
                <Route
                  path="exam/schedule"
                  element={<Navigate to="/teacher-portal/exams-results/schedule" replace />}
                />
                <Route
                  path="exam/marks-entry"
                  element={<Navigate to="/teacher-portal/exams-results/marks-entry" replace />}
                />
                <Route
                  path="exam/tabulation"
                  element={<TeacherTabulationPage />}
                />
                <Route
                  path="exam/class-remarks"
                  element={<Navigate to="/teacher-portal/exams-results/class-remarks" replace />}
                />
                <Route
                  path="exam/student-achievement"
                  element={<Navigate to="/teacher-portal/exams-results/student-achievements" replace />}
                />

                {/* ── New Teacher-role sidebar (redesigned) — pages below are not
                    built yet, so each is a placeholder until its own page is
                    implemented. Routes are grouped to match the new sidebar
                    structure exactly. */}
                <Route
                  path="student/remarks"
                  element={<StudentRemarksPage />}
                />
                <Route
                  path="student/leave-request"
                  element={<StudentLeaveRequestPage />}
                />

                <Route
                  path="attendance/class"
                  element={<ClassAttendancePage />}
                />
                <Route
                  path="attendance/subject"
                  element={<SubjectAttendancePage />}
                />
                
                {/* Legacy paths for backward compatibility */}
                <Route
                  path="attendance/classwise"
                  element={<Navigate to="/teacher-portal/attendance/class" replace />}
                />
                <Route
                  path="attendance/subjectwise"
                  element={<Navigate to="/teacher-portal/attendance/subject" replace />}
                />

                <Route
                  path="academic-year"
                  element={<AcademicYearPickerPage />}
                />
                <Route
                  path="academic/timetable"
                  element={<TimetablePage />}
                />
                <Route
                  path="academic/homework"
                  element={<HomeworkPage />}
                />
                <Route
                  path="academic/online-classes"
                  element={<OnlineClassesPage />}
                />
                <Route
                  path="academic/lesson-plans"
                  element={<ComingSoon label="Lesson Plans" />}
                />
                <Route
                  path="academic/todays-classes"
                  element={<ComingSoon label="Today's Classes" />}
                />
                <Route
                  path="academic/syllabus-status"
                  element={<ComingSoon label="Syllabus Status" />}
                />
                <Route
                  path="academic/term-syllabus"
                  element={<ComingSoon label="Term Syllabus" />}
                />
                
                {/* Legacy paths for backward compatibility */}
                <Route
                  path="academic/online-class/list"
                  element={<Navigate to="/teacher-portal/academic/online-classes" replace />}
                />
                <Route
                  path="academic/lesson-plan/add-lesson"
                  element={<Navigate to="/teacher-portal/academic/lesson-plans" replace />}
                />
                <Route
                  path="academic/lesson-plan/add"
                  element={<Navigate to="/teacher-portal/academic/lesson-plans" replace />}
                />
                <Route
                  path="academic/lesson-plan/update"
                  element={<Navigate to="/teacher-portal/academic/lesson-plans" replace />}
                />
                <Route
                  path="academic/todays-class"
                  element={<Navigate to="/teacher-portal/academic/todays-classes" replace />}
                />

                <Route
                  path="assessment/class-tests"
                  element={<ComingSoon label="Class Tests" />}
                />
                <Route
                  path="assessment/evaluation-area"
                  element={<ComingSoon label="Evaluation Area" />}
                />
                
                {/* Legacy path for backward compatibility */}
                <Route
                  path="class-test-ic/evaluation-area"
                  element={<Navigate to="/teacher-portal/assessment/evaluation-area" replace />}
                />
                <Route
                  path="exam/class-test"
                  element={<Navigate to="/teacher-portal/assessment/class-tests" replace />}
                />

                <Route
                  path="my-employment/attendance-log"
                  element={<ComingSoon label="Attendance Log" />}
                />
                <Route
                  path="my-employment/attendance-yearly-summary"
                  element={<ComingSoon label="Attendance Yearly Summary" />}
                />
                <Route
                  path="my-employment/leave-request"
                  element={<ComingSoon label="Leave Request" />}
                />
                <Route
                  path="my-employment/leave-balance"
                  element={<ComingSoon label="Leave Balance" />}
                />
                <Route
                  path="my-employment/payslip"
                  element={<ComingSoon label="Payslip" />}
                />
                
                {/* Legacy paths for backward compatibility */}
                <Route
                  path="attendance-payroll/attendance-log"
                  element={<Navigate to="/teacher-portal/my-employment/attendance-log" replace />}
                />
                <Route
                  path="attendance-payroll/yearly-summary"
                  element={<Navigate to="/teacher-portal/my-employment/attendance-yearly-summary" replace />}
                />
                <Route
                  path="attendance-payroll/leave-request"
                  element={<Navigate to="/teacher-portal/my-employment/leave-request" replace />}
                />
                <Route
                  path="attendance-payroll/leave-balance"
                  element={<Navigate to="/teacher-portal/my-employment/leave-balance" replace />}
                />
                <Route
                  path="attendance-payroll/payslip"
                  element={<Navigate to="/teacher-portal/my-employment/payslip" replace />}
                />

                <Route
                  path="more/my-remarks"
                  element={<ComingSoon label="My Remarks" />}
                />
                <Route
                  path="more/employee-directory"
                  element={
                    <FeatureGuard featureKey="employee_list">
                      <TeacherEmployeeDirectoryPage />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="more/notification-log"
                  element={<ComingSoon label="Send Notification Log" />}
                />

                {/* Fee & Billing — Accountant role. Route paths mirror admin's
                    /fee-management/* exactly so TeacherRouterPatch correctly
                    rewrites the pages' internal TabNavigation/navigate() calls
                    without any changes to the Fee pages themselves. */}
                <Route
                  path="fee-management"
                  element={
                    <Navigate
                      to="/teacher-portal/fee-management/fee-item"
                      replace
                    />
                  }
                />
                <Route
                  path="fee-management/fee-item/*"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FeeItemPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/fee-item/new"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FeeItemCreatePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/fee-item/:id/edit"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FeeItemCreatePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/fee-mapping"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FeeMappingPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/discount-setup"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <DiscountSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/concession-waivers"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <ConcessionWaiversPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/fine-setup"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FineSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/student-opening"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <StudentOpeningPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/setup/*"
                  element={
                    <FeatureGuard featureKey="fee_setup">
                      <TeacherRouterPatch>
                        <FeeSetupPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />

                <Route
                  path="fee-management/bill-generate"
                  element={
                    <FeatureGuard featureKey="fee_billing">
                      <TeacherRouterPatch>
                        <BillGeneratePage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/manual-billing/*"
                  element={
                    <FeatureGuard featureKey="fee_billing">
                      <TeacherRouterPatch>
                        <ManualBillingPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/fee-debit"
                  element={
                    <FeatureGuard featureKey="fee_billing">
                      <TeacherRouterPatch>
                        <FeeDebitPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/bill-print"
                  element={
                    <FeatureGuard featureKey="fee_billing">
                      <TeacherRouterPatch>
                        <BillPrintPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />

                <Route
                  path="fee-management/fee-receipt"
                  element={
                    <FeatureGuard featureKey="fee_receipt_book">
                      <TeacherRouterPatch>
                        <ReceiptBookPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/family-fee/*"
                  element={
                    <FeatureGuard featureKey="fee_receipt_book">
                      <TeacherRouterPatch>
                        <GroupReceiptBookPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/sibling-fee-receipt/*"
                  element={
                    <Navigate
                      to="/teacher-portal/fee-management/family-fee"
                      replace
                    />
                  }
                />

                <Route
                  path="fee-management/fee-return"
                  element={
                    <FeatureGuard featureKey="fee_returns">
                      <TeacherRouterPatch>
                        <FeeReturnPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />

                <Route
                  path="fee-management/report/student-statement"
                  element={
                    <FeatureGuard featureKey="fee_ledger">
                      <TeacherRouterPatch>
                        <StudentStatementPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/report/fee-summary"
                  element={
                    <FeatureGuard featureKey="fee_reports">
                      <TeacherRouterPatch>
                        <FeeSummaryPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/report/income-register"
                  element={
                    <FeatureGuard featureKey="fee_reports">
                      <TeacherRouterPatch>
                        <IncomeRegisterPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />
                <Route
                  path="fee-management/report/additional"
                  element={
                    <FeatureGuard featureKey="fee_reports">
                      <TeacherRouterPatch>
                        <FeeAdditionalReportPage />
                      </TeacherRouterPatch>
                    </FeatureGuard>
                  }
                />

                {/* Communication — Mailbox stays admin portal only; no route here. */}
                <Route
                  path="communication/messages"
                  element={
                    <FeatureGuard featureKey="communication_messages">
                      <MessagePage />
                    </FeatureGuard>
                  }
                />
                <Route
                  path="communication/feedback"
                  element={
                    <FeatureGuard featureKey="communication_feedback">
                      <FeedbackPage />
                    </FeatureGuard>
                  }
                />

                <Route path="profile" element={<TeacherProfilePage />} />
                <Route
                  path="change-password"
                  element={<TeacherChangePasswordPage />}
                />

                <Route path="" element={<Navigate to="dashboard" replace />} />
                <Route path="*" element={<NotFoundPage portal="teacher" />} />
              </Routes>
              </Suspense>
            </main>
          </div>
        </div>
      </ScheduleProvider>
    </TeacherTokenBridge>
  );
};

// ── Valid teacher-portal subroute prefixes (used to detect 404 before auth) ──
const VALID_TEACHER_PREFIXES = [
  '/teacher-portal/login',
  '/teacher-portal/dashboard',
  '/teacher-portal/my-students',
  '/teacher-portal/student/',
  '/teacher-portal/academic/',
  '/teacher-portal/attendance/',
  '/teacher-portal/exam/',
  '/teacher-portal/exams-results/',
  '/teacher-portal/assessment/',
  '/teacher-portal/fee-management/',
  '/teacher-portal/communication/',
  '/teacher-portal/my-employment/',
  '/teacher-portal/more/',
  '/teacher-portal/profile',
  '/teacher-portal/change-password',
];

const isValidTeacherRoute = (pathname: string): boolean => {
  const clean = pathname.replace(/\/+$/, '') || '/teacher-portal';
  if (clean === '/teacher-portal') return true;
  return VALID_TEACHER_PREFIXES.some(
    (prefix) => clean === prefix.replace(/\/+$/, '') || clean.startsWith(prefix),
  );
};

// ── Root app router ──────────────────────────────────────────────────────────
const TeacherAppInner: React.FC = () => {
  const { isLoggedIn } = useTeacher();
  const location = useLocation();

  // Show 404 for completely invalid subroutes BEFORE the auth check,
  // so /teacher-portal/made-up-path never silently falls back to the login page.
  if (!isValidTeacherRoute(location.pathname)) {
    return <NotFoundPage portal="teacher" />;
  }

  if (!isLoggedIn) {
    return <TeacherLoginPage />;
  }

  return <TeacherLayout />;
};

const TeacherApp: React.FC = () => (
  <TeacherProvider>
    <TeacherAppInner />
  </TeacherProvider>
);

export default TeacherApp;
