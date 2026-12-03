import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { TeacherProvider, useTeacher } from '../teacher/context/TeacherContext';
import { MOBILE_TOKEN_KEY, MOBILE_USER_KEY } from '../teacher/context/TeacherContext';
import { ScheduleProvider } from '../context/ScheduleContext';
import SplashPage from './pages/SplashPage';
import NoInternetPage from './pages/NoInternetPage';
import API_URL from '../config/api';
import PreLoginPage from './pages/PreLoginPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DashboardOverviewPage from './pages/DashboardOverviewPage';
import {
  MyStudentsPage,
  StudentListPage,
  StudentLeaveRequestPage,
  StudentRemarksPage
} from './pages/modules/StudentManagement';
import {
  ClassAttendancePage,
  SubjectAttendancePage,
  ClassAttSummaryPage,
  BulkClassAttendancePage,
  AttendanceSummaryDashboard
} from './pages/modules/Attendance';
import {
  NotificationPage,
  AnnouncementsPage
} from './pages/modules/Communication';
import StudentQuickAccessPage from './pages/modules/StudentQuickAccessPage';
import TimetablePage from './pages/modules/Academic/TimetablePage';
import ScheduleReportPage from './pages/modules/Academic/ScheduleReportPage';
import AcademicYearPage from './pages/modules/Academic/AcademicYearPage';
import UserCredentialPage from './pages/modules/Academic/UserCredentialPage';
import ExamSchedule from './pages/modules/Examination/ExamSchedule';
import ExamTimetable from './pages/modules/Examination/ExamTimetable';
import ClassSecWiseMarksEntry from './pages/modules/Examination/ClassSecWiseMarksEntry';
import AsClassTeacherMarksEntry from './pages/modules/Examination/AsClassTeacherMarksEntry';
import RoomWiseAttendance from './pages/modules/Examination/RoomWiseAttendance';
import BulkExamAttendance from './pages/modules/Examination/BulkExamAttendance';
import ExamAbsentees from './pages/modules/Examination/ExamAbsentees';
import SeatView from './pages/modules/Examination/SeatView';
import MyProfilePage from './pages/modules/MyProfilePage';
import PublicSectionListPage from './pages/modules/PublicSectionListPage';
import FilterMenuPage from './pages/FilterMenuPage';
import ClassTimeTable from './pages/modules/Academic/ClassTimeTable';
import ClassTeacherRemarks from './pages/modules/Reports & Results/ClassTeacherRemarks';
import Tabulations from './pages/modules/Reports & Results/Tabulations';
import Marksheet from './pages/modules/Reports & Results/Marksheet';
import AboutUs from './pages/modules/Who We Are/AboutUs';
import StaffHierarchy from './pages/modules/Who We Are/StaffHierarchy';
import RulesRegulation from './pages/modules/Who We Are/RulesRegulation';
import EmployeeListPage from './pages/modules/EmployeeListPage';
import {
  SettingsPage,
  DateFormatPage,
  ChangePasswordPage,
  SwitchAcademicYearPage
} from './pages/modules/Settings';
import { AppUpdateModal } from './components';
import './MobileApp.css';
 
// Same bridge TeacherApp.tsx already uses: mirrors the teacher's token into
// sessionStorage under the key ScheduleContext reads, so shared components
// like NepaliDatePicker work here too — without ever touching the admin's
// erp_token in localStorage.
const TokenBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useTeacher();

  useEffect(() => {
    if (token) {
      sessionStorage.setItem('erp_token_override', token);
    } else {
      sessionStorage.removeItem('erp_token_override');
    }

    return () => sessionStorage.removeItem('erp_token_override');
  }, [token]);

  return <>{children}</>;
};
 
// Keeps a logged-out teacher out of /dashboard, and a logged-in teacher
// out of /home /login (bounces them straight to their dashboard instead).
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn } = useTeacher();
  if (!isLoggedIn) return <Navigate to="/mobile-app/home" replace />;
  return (
    <ScheduleProvider>
      <TokenBridge>{children}</TokenBridge>
    </ScheduleProvider>
  );
};

const RequireMobileFeature: React.FC<{ featureKey: string; children: React.ReactNode }> = ({ featureKey, children }) => {
  const { isFeatureEnabled } = useTeacher();
  if (!isFeatureEnabled(featureKey, 'mobile')) {
    return <Navigate to="/mobile-app/dashboard" replace state={{ unavailableOnMobile: true }} />;
  }
  return <>{children}</>;
};
 
// Module-level map: stores last *non-zero* scrollTop per pathname.
// Lives outside the component so navigation (remounting) never resets it.
const scrollPositionMap: Record<string, number> = {};

const MobileAppInner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn } = useTeacher();
  const shellRef = useRef<HTMLDivElement>(null);
  const lastBackPressRef = useRef(0);
  const backHintTimeoutRef = useRef<number | null>(null);
  const [backHint, setBackHint] = React.useState('');
  // Stores the pathname being left BEFORE the effect re-runs with the new pathname
  const prevPathnameRef = useRef<string>(location.pathname);

  // Splash overlay: only show on very first app launch, not on page refresh at deep routes like /dashboard
  const [showSplash, setShowSplash] = React.useState(() => {
    const p = window.location.pathname;
    const isNative = typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.();
    const isLaunchPath = p === '/' || p === '/mobile-app' || p === '/mobile-app/' || p === '/mobile-app/splash';
    return isNative || isLaunchPath;
  });
  const [splashFading, setSplashFading] = React.useState(false);
  // Shown after splash when server is unreachable
  const [isOffline, setIsOffline] = React.useState(false);

  // Robust connectivity check: tries the app server first, then falls back
  // to a reliable public endpoint so a temporarily slow backend doesn't
  // false-trigger the No-Internet screen on a connected device.
  const checkConnectivity = React.useCallback(async (): Promise<boolean> => {
    // Fast out if browser itself says offline
    if (!navigator.onLine) return false;

    // 1. Try our own server (primary)
    try {
      const res = await fetch(`${API_URL}/api/ping`, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return true;
    } catch { /* server unreachable, try fallback */ }

    // 2. Fallback: try a reliable public URL to confirm real internet access
    try {
      await fetch('https://www.google.com/generate_204', {
        method: 'GET',
        cache: 'no-store',
        mode: 'no-cors',   // avoids CORS errors; any response = connected
        signal: AbortSignal.timeout(5000),
      });
      // If we reach here, device has internet — just our server is slow/down.
      // Don't block the user; let the app load and individual API calls will handle errors.
      return true;
    } catch { /* truly offline */ }

    return false;
  }, []);

  React.useEffect(() => {
    if (!showSplash) return;

    const pingAndFade = async () => {
      const online = await checkConnectivity();
      setSplashFading(true);
      window.setTimeout(() => {
        setShowSplash(false);
        if (!online) setIsOffline(true);
      }, 350);
    };

    const timer = window.setTimeout(pingAndFade, 1300);
    return () => window.clearTimeout(timer);
  }, [showSplash, checkConnectivity]);

  // Real-time online/offline listeners — auto-clear No-Internet when reconnected
  React.useEffect(() => {
    const handleOnline = () => {
      if (isOffline) setIsOffline(false);
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isOffline]);

  const locationRef = useRef(location.pathname);
  useEffect(() => {
    locationRef.current = location.pathname;
    setBackHint('');
    if (backHintTimeoutRef.current) {
      window.clearTimeout(backHintTimeoutRef.current);
      backHintTimeoutRef.current = null;
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let active = true;
    let removeListener: (() => void) | undefined;
    const rootPaths = new Set([
      '/mobile-app/splash',
      '/mobile-app/home',
      '/mobile-app/login',
      '/mobile-app/dashboard',
    ]);

    void CapacitorApp.addListener('backButton', () => {
      const currentPath = locationRef.current;
      if (!rootPaths.has(currentPath)) {
        navigate(-1);
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapacitorApp.exitApp();
        return;
      }

      lastBackPressRef.current = now;
      setBackHint('Press back again to exit');
      if (backHintTimeoutRef.current) window.clearTimeout(backHintTimeoutRef.current);
      backHintTimeoutRef.current = window.setTimeout(() => setBackHint(''), 2000);
    }).then(listener => {
      if (!active) {
        void listener.remove();
        return;
      }
      removeListener = () => { void listener.remove(); };
    });

    return () => {
      active = false;
      removeListener?.();
      if (backHintTimeoutRef.current) window.clearTimeout(backHintTimeoutRef.current);
    };
  }, [navigate]);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell) return undefined;

    const currentPath = location.pathname;
    const savedPosition = scrollPositionMap[currentPath] ?? 0;

    const findScrollable = (): HTMLElement => {
      const candidates = shell.querySelectorAll<HTMLElement>('.mob-dash, .mob-prelogin, .mob-page, .mob-content, [class*="-page"]');
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (el.scrollHeight > el.clientHeight) return el;
      }
      return (shell.querySelector<HTMLElement>('.mob-dash, .mob-prelogin, .mob-page') || shell);
    };

    // Scroll listener on capture phase to catch scroll events from child containers (.mob-dash, etc.)
    const onScroll = (e: Event) => {
      const target = (e.target as HTMLElement) || shell;
      if (target && target.scrollTop > 0) {
        scrollPositionMap[currentPath] = target.scrollTop;
      }
    };
    shell.addEventListener('scroll', onScroll, { capture: true, passive: true });

    // Instant position restoration
    const tryRestore = () => {
      const el = findScrollable();
      if (!el) return false;

      if (savedPosition > 0) {
        el.scrollTop = savedPosition;
        return el.scrollTop > 0;
      }
      el.scrollTop = 0;
      return true;
    };

    // Immediate attempt
    const restored = tryRestore();

    // Fast micro-retries if content wasn't ready immediately
    const frames = [20, 60, 140, 260].map(delay =>
      window.setTimeout(tryRestore, delay)
    );

    // Watch for content height changes until restored
    let observer: ResizeObserver | null = null;
    if (!restored && savedPosition > 0 && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (tryRestore()) {
          observer?.disconnect();
        }
      });
      observer.observe(shell);
    }

    prevPathnameRef.current = currentPath;

    return () => {
      frames.forEach(window.clearTimeout);
      observer?.disconnect();
      shell.removeEventListener('scroll', onScroll, true);
    };
  }, [location.pathname]);

  const isHomePage = location.pathname === '/mobile-app/home';

  return (
  <div className="mob-viewport">
    <div className="mob-shell" ref={shellRef}>
      {showSplash && <SplashPage fading={splashFading} />}
      {isOffline && (
        <NoInternetPage
          onRetry={async () => {
            // Actually re-check connectivity before dismissing the screen
            const online = await checkConnectivity();
            if (online) setIsOffline(false);
          }}
        />
      )}
      <div className="mob-route-enter" key={location.pathname}>
      <Routes>
        <Route index element={<Navigate to={isLoggedIn ? "/mobile-app/dashboard" : "/mobile-app/home"} replace />} />
        <Route path="/" element={<Navigate to={isLoggedIn ? "/mobile-app/dashboard" : "/mobile-app/home"} replace />} />
        <Route path="splash" element={<Navigate to={isLoggedIn ? "/mobile-app/dashboard" : "/mobile-app/home"} replace />} />
        <Route path="home" element={<PreLoginPage />} />
        <Route path="section/:section" element={<PublicSectionListPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="dashboard/overview" element={<RequireAuth><DashboardOverviewPage /></RequireAuth>} />
        <Route path="attendance/class" element={<RequireAuth><RequireMobileFeature featureKey="attendance_class"><ClassAttendancePage /></RequireMobileFeature></RequireAuth>} />
        <Route path="attendance/bulk" element={<RequireAuth><RequireMobileFeature featureKey="attendance_class"><BulkClassAttendancePage /></RequireMobileFeature></RequireAuth>} />
        <Route path="attendance/subject" element={<RequireAuth><RequireMobileFeature featureKey="attendance_subject"><SubjectAttendancePage /></RequireMobileFeature></RequireAuth>} />
        <Route path="attendance/summary" element={<RequireAuth><RequireMobileFeature featureKey="attendance_class_summary"><ClassAttSummaryPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="attendance/summary-dashboard" element={<RequireAuth><RequireMobileFeature featureKey="attendance_dashboard"><AttendanceSummaryDashboard /></RequireMobileFeature></RequireAuth>} />
        <Route path="students" element={<RequireAuth><RequireMobileFeature featureKey="student_list"><MyStudentsPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="students/list" element={<RequireAuth><RequireMobileFeature featureKey="student_list_all"><StudentListPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="students/quick-access" element={<RequireAuth><RequireMobileFeature featureKey="student_quick_access"><StudentQuickAccessPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="students/leave" element={<RequireAuth><RequireMobileFeature featureKey="student_leave_request"><StudentLeaveRequestPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="students/remarks" element={<RequireAuth><RequireMobileFeature featureKey="student_remarks"><StudentRemarksPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="academics/timetable" element={<RequireAuth><RequireMobileFeature featureKey="academic_timetable"><TimetablePage /></RequireMobileFeature></RequireAuth>} />
        <Route path="academics/class-timetable" element={<RequireAuth><RequireMobileFeature featureKey="academic_class_timetable"><ClassTimeTable /></RequireMobileFeature></RequireAuth>} />
        <Route path="academics/schedule-report" element={<RequireAuth><RequireMobileFeature featureKey="academic_schedule_report"><ScheduleReportPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="academic-year" element={<RequireAuth><RequireMobileFeature featureKey="switch_academic_year"><SwitchAcademicYearPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="academics/user-credential" element={<RequireAuth><RequireMobileFeature featureKey="academic_user_credential"><UserCredentialPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/schedule" element={<RequireAuth><RequireMobileFeature featureKey="exam_schedule"><ExamSchedule /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/exam-timetable" element={<RequireAuth><RequireMobileFeature featureKey="exam_timetable"><ExamTimetable /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/marks-entry/class-sec" element={<RequireAuth><RequireMobileFeature featureKey="exam_marks_entry"><ClassSecWiseMarksEntry /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/marks-entry/class-teacher" element={<RequireAuth><RequireMobileFeature featureKey="exam_marks_entry"><AsClassTeacherMarksEntry /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/attendance/roomwise" element={<RequireAuth><RequireMobileFeature featureKey="exam_room_attendance"><RoomWiseAttendance /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/attendance/bulk" element={<RequireAuth><RequireMobileFeature featureKey="exam_bulk_attendance"><BulkExamAttendance /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/attendance/absentees" element={<RequireAuth><RequireMobileFeature featureKey="exam_room_attendance"><ExamAbsentees /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/absentees" element={<RequireAuth><RequireMobileFeature featureKey="exam_room_attendance"><ExamAbsentees /></RequireMobileFeature></RequireAuth>} />
        <Route path="examination/seat-view" element={<RequireAuth><RequireMobileFeature featureKey="exam_seat_plan"><SeatView /></RequireMobileFeature></RequireAuth>} />
        <Route path="reports-results/class-teacher-remarks" element={<RequireAuth><RequireMobileFeature featureKey="exam_class_remarks"><ClassTeacherRemarks /></RequireMobileFeature></RequireAuth>} />
        <Route path="reports-results/tabulation" element={<RequireAuth><RequireMobileFeature featureKey="exam_tabulation"><Tabulations /></RequireMobileFeature></RequireAuth>} />
        <Route path="reports-results/marksheet" element={<RequireAuth><RequireMobileFeature featureKey="exam_marksheet"><Marksheet /></RequireMobileFeature></RequireAuth>} />
        <Route path="who-we-are/about-us" element={<RequireAuth><RequireMobileFeature featureKey="about_us"><AboutUs /></RequireMobileFeature></RequireAuth>} />
        <Route path="who-we-are/staff-hierarchy" element={<RequireAuth><RequireMobileFeature featureKey="staff_hierarchy"><StaffHierarchy /></RequireMobileFeature></RequireAuth>} />
        <Route path="who-we-are/rules-regulations" element={<RequireAuth><RequireMobileFeature featureKey="rules_regulations"><RulesRegulation /></RequireMobileFeature></RequireAuth>} />
        <Route path="employee/list" element={<RequireAuth><RequireMobileFeature featureKey="employee_list"><EmployeeListPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="notifications" element={<RequireAuth><NotificationPage /></RequireAuth>} />
        <Route path="announcement" element={<RequireAuth><AnnouncementsPage /></RequireAuth>} />
        <Route path="announcements" element={<RequireAuth><AnnouncementsPage /></RequireAuth>} />
        <Route path="settings/menu-setup" element={<RequireAuth><FilterMenuPage /></RequireAuth>} />
        <Route path="profile" element={<RequireAuth><RequireMobileFeature featureKey="profile"><MyProfilePage /></RequireMobileFeature></RequireAuth>} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/date-format" element={<RequireAuth><RequireMobileFeature featureKey="date_format"><DateFormatPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="settings/change-password" element={<RequireAuth><RequireMobileFeature featureKey="change_password"><ChangePasswordPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="settings/academic-year" element={<RequireAuth><RequireMobileFeature featureKey="switch_academic_year"><SwitchAcademicYearPage /></RequireMobileFeature></RequireAuth>} />
        <Route path="*" element={<Navigate to="/mobile-app/splash" replace />} />
      </Routes>
      </div>
    </div>
    {/* Login FAB — outside mob-shell so position:fixed works despite overflow-y:auto on the shell */}
    {isHomePage && (
      <button className="mob-pl-fab" onClick={() => navigate('/mobile-app/login')}>
        <LogIn size={17} /> Login
      </button>
    )}
    {backHint && <div className="mob-back-hint" role="status">{backHint}</div>}
    <AppUpdateModal />
  </div>
  );
};

// Uses its OWN tokenKey/userKey (erp_mobile_token / erp_mobile_user) —
// completely isolated from the web Teacher Portal's erp_teacher_token.
// Logging into the web portal never auto-authenticates the mobile app.
const MobileApp: React.FC = () => (
  <TeacherProvider tokenKey={MOBILE_TOKEN_KEY} userKey={MOBILE_USER_KEY}>
    <MobileAppInner />
  </TeacherProvider>
);

export default MobileApp;