import React, { useMemo } from "react";
import {
  ClipboardList,
  FileText,
  LayoutDashboard,
  User,
  Calendar,
  Users,
  Mail,
  BookOpen,
  PencilLine,
  Wallet,
  MoreHorizontal,
  Settings as SettingsIcon,
} from "lucide-react";
import Sidebar from "../../components/Sidebar";
import type { SidebarMenuItem } from "../../components/Sidebar";
import { useTeacher } from "../context/TeacherContext";

interface TeacherSidebarProps {
  isCollapsed: boolean;
  onClose?: () => void;
}

const FEATURE_BY_MENU_ID: Record<string, string> = {
  'student-list': 'student_list',
  'my-students': 'student_list',
  'student-remarks': 'student_remarks',
  'student-leave-request': 'student_leave_request',
  'attendance': 'attendance_student',
  'att-class': 'attendance_class',
  'att-subject': 'attendance_subject',
  'att-dashboard': 'attendance_dashboard',
  'att-student': 'attendance_student',
  'att-employee': 'attendance_employee',
  'academic-timetable': 'academic_schedule',
  'academic-schedule': 'academic_schedule',
  'academic-schedule-report': 'academic_schedule_report',
  'academic-user-credential': 'academic_user_credential',
  'academic-subjects': 'academic_subjects',
  'academic-subject-mapping': 'academic_subject_mapping',
  'academic-homework': 'academic_schedule',
  'academic-online-class': 'academic_schedule',
  'academic-lesson-plan': 'academic_schedule',
  'academic-todays-class': 'academic_schedule',
  'academic-syllabus-status': 'academic_schedule',
  'academic-term-syllabus': 'academic_schedule',
  'class-test': 'exam_class_test',
  'ex-class-test': 'exam_class_test',
  'evaluation-area': 'exam_class_test',
  'ex-schedule': 'exam_schedule',
  'ex-dashboard': 'exam_dashboard',
  'exam-seat-plan': 'exam_seat_plan',
  'ex-shift': 'exam_seat_plan',
  'ex-room': 'exam_seat_plan',
  'ex-room-det': 'exam_seat_plan',
  'ex-allocate': 'exam_seat_plan',
  'ex-oral': 'exam_seat_plan',
  'ex-duty': 'exam_seat_plan',
  'ex-marks': 'exam_marks_entry',
  'exam-attendance': 'exam_marks_entry',
  'ex-bulk-att': 'exam_marks_entry',
  'ex-tabulation': 'exam_tabulation',
  'ex-marksheet': 'exam_marksheet',
  'ex-class-remarks': 'exam_class_remarks',
  'ex-student-achievement': 'exam_student_achievement',
  'comm-messages': 'communication_messages',
  'comm-announcements': 'communication_announcements',
  'comm-feedback': 'communication_feedback',
  'comm-student-remarks': 'student_remarks',
  'ap-att-log': 'attendance_student',
  'ap-att-yearly': 'attendance_student',
  'ap-leave-request': 'student_leave_request',
  'ap-leave-balance': 'student_leave_request',
  'ap-payslip': 'profile',
  'emp-att-log': 'attendance_student',
  'emp-att-yearly': 'attendance_student',
  'emp-leave-request': 'student_leave_request',
  'emp-leave-balance': 'student_leave_request',
  'emp-payslip': 'profile',
  'more-my-remarks': 'student_remarks',
  'more-employee-directory': 'employee_list',
  'more-notification-log': 'communication_messages',
  'fee-setup': 'fee_setup',
  'fee-item': 'fee_setup',
  'fee-mapping': 'fee_setup',
  'fee-discount': 'fee_setup',
  'fee-concession': 'fee_setup',
  'fee-fine': 'fee_setup',
  'fee-opening': 'fee_setup',
  'fee-config': 'fee_setup',
  'fee-billing': 'fee_billing',
  'fee-bill-generate': 'fee_billing',
  'fee-manual-billing': 'fee_billing',
  'fee-debit': 'fee_billing',
  'fee-bill-print': 'fee_billing',
  'fee-receipts': 'fee_receipt_book',
  'fee-receipt-individual': 'fee_receipt_book',
  'fee-receipt-family': 'fee_receipt_book',
  'fee-statement': 'fee_ledger',
  'fee-return': 'fee_returns',
  'fee-reports': 'fee_reports',
  'fee-report-summary': 'fee_reports',
  'fee-report-income': 'fee_reports',
  'fee-report-additional': 'fee_reports',
  'sys-employee-list': 'employee_list',
  'set-profile': 'profile',
  'set-password': 'change_password',
};

const filterMenuByFeatures = (
  items: SidebarMenuItem[],
  isFeatureEnabled: (key: string) => boolean,
  configuredFeatures?: Record<string, boolean> | null,
): SidebarMenuItem[] => items.reduce<SidebarMenuItem[]>((visible, item) => {
  const featureKey = FEATURE_BY_MENU_ID[item.id];
  const isPortalModule = item.id !== 'dashboard' && item.id !== 'settings';
  if (configuredFeatures && isPortalModule && !featureKey && !item.children) return visible;
  if (featureKey && !isFeatureEnabled(featureKey)) return visible;

  const children = item.children ? filterMenuByFeatures(item.children, isFeatureEnabled, configuredFeatures) : undefined;
  if (item.children && children?.length === 0) return visible;
  visible.push(children ? { ...item, children } : item);
  return visible;
}, []);

/**
 * Teacher Portal's sidebar — same shared Sidebar component as admin
 * (identical classes, styling, and behavior). Only the menu-building
 * logic here is portal-specific.
 *
 * The Teacher role (role === 'teacher') gets a fixed, purpose-built menu
 * matching the redesigned IA below. Several leaf pages referenced here
 * don't exist yet — those route to a <ComingSoon /> placeholder in
 * TeacherApp.tsx and are flagged inline with a `// TODO(page):` comment so
 * they're easy to find once each page is actually built. Coordinator and
 * Accountant keep the original feature-flag-driven menu unchanged.
 */
const TeacherSidebar: React.FC<TeacherSidebarProps> = ({
  isCollapsed,
  onClose,
}) => {
  const { isFeatureEnabled, user } = useTeacher();

  const teacherMenu: SidebarMenuItem[] = useMemo(
    () => [
      {
        id: "dashboard",
        label: "Dashboard",
        path: "/teacher-portal/dashboard",
        icon: <LayoutDashboard size={18} strokeWidth={1.75} />,
      },
      {
        id: "students",
        label: "Students",
        icon: <Users size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "my-students",
            label: "My Students",
            path: "/teacher-portal/my-students",
          },
          {
            id: "student-list",
            label: "Student List",
            path: "/teacher-portal/student/list",
          },
          {
            id: "student-remarks",
            label: "Student Remarks",
            path: "/teacher-portal/student/remarks",
          },
          {
            id: "student-leave-request",
            label: "Student Leave Request",
            path: "/teacher-portal/student/leave-request",
          },
        ],
      },
      {
        id: "attendance",
        label: "Attendance",
        icon: <ClipboardList size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "att-class",
            label: "Class Attendance",
            path: "/teacher-portal/attendance/class",
          },
          {
            id: "att-subject",
            label: "Subject Attendance",
            path: "/teacher-portal/attendance/subject",
          },
        ],
      },
      {
        id: "academic",
        label: "Academic",
        icon: <BookOpen size={18} strokeWidth={1.75} />,
        children: [
          // TODO(page): tabs "My TimeTable" / "Class TimeTable" (for the
          // section this teacher is class-teacher of) / "Exam TimeTable"
          // (room + date this teacher is assigned as examiner).
          {
            id: "academic-timetable",
            label: "Timetable",
            path: "/teacher-portal/academic/timetable",
          },
          // TODO(page): tabs "Add Homework" / "Homework List" / "Student Evaluation"
          {
            id: "academic-homework",
            label: "Homework",
            path: "/teacher-portal/academic/homework",
          },
          {
            id: "academic-online-class",
            label: "Online Classes",
            path: "/teacher-portal/academic/online-classes",
          },
          {
            id: "academic-lesson-plan",
            label: "Lesson Plans",
            path: "/teacher-portal/academic/lesson-plans",
          },
          {
            id: "academic-todays-class",
            label: "Today's Classes",
            path: "/teacher-portal/academic/todays-classes",
          },
          // TODO(page): Syllabus Status
          {
            id: "academic-syllabus-status",
            label: "Syllabus Status",
            path: "/teacher-portal/academic/syllabus-status",
          },
          // TODO(page): Term Syllabus
          {
            id: "academic-term-syllabus",
            label: "Term Syllabus",
            path: "/teacher-portal/academic/term-syllabus",
          },
        ],
      },
      {
        id: "assessment",
        label: "Assessment",
        icon: <PencilLine size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "class-test",
            label: "Class Tests",
            path: "/teacher-portal/assessment/class-tests",
          },
          {
            id: "evaluation-area",
            label: "Evaluation Area",
            path: "/teacher-portal/assessment/evaluation-area",
          },
        ],
      },
      {
        id: "exams-results",
        label: "Exams & Results",
        icon: <FileText size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "ex-schedule",
            label: "Exam Schedule",
            path: "/teacher-portal/exams-results/schedule",
          },
          isFeatureEnabled("exam_seat_plan") && {
            id: "exam-seat-plan",
            label: "Exam Seat Plan",
            children: [
              {
                id: "ex-shift",
                label: "Shift Plan",
                path: "/teacher-portal/exam/seat-plan/shift",
              },
              {
                id: "ex-room",
                label: "Room Setup",
                path: "/teacher-portal/exam/seat-plan/room",
              },
              {
                id: "ex-room-det",
                label: "Room Details",
                path: "/teacher-portal/exam/seat-plan/room-details",
              },
              {
                id: "ex-allocate",
                label: "Allocate Student",
                path: "/teacher-portal/exam/seat-plan/allocate",
              },
              {
                id: "ex-oral",
                label: "Oral Sheet",
                path: "/teacher-portal/exam/seat-plan/oral",
              },
              {
                id: "ex-duty",
                label: "Examiner Schedule",
                path: "/teacher-portal/exam/seat-plan/duty",
              },
            ],
          },
          {
            id: "ex-marks",
            label: "Marks Entry",
            path: "/teacher-portal/exams-results/marks-entry",
          },
          {
            id: "exam-attendance",
            label: "Exam Attendance",
            path: "/teacher-portal/exams-results/exam-attendance",
          },
          {
            id: "ex-tabulation",
            label: "Tabulation",
            path: "/teacher-portal/exams-results/tabulation",
          },
          {
            id: "ex-marksheet",
            label: "Marksheet",
            path: "/teacher-portal/exams-results/marksheet",
          },
          {
            id: "ex-class-remarks",
            label: "Class Teacher Remarks",
            path: "/teacher-portal/exams-results/class-remarks",
          },
          {
            id: "ex-student-achievement",
            label: "Student Achievements",
            path: "/teacher-portal/exams-results/student-achievements",
          },
        ].filter(Boolean),
      },
      {
        id: "my-employment",
        label: "My Employment",
        icon: <Wallet size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "ap-att-log",
            label: "Attendance Log",
            path: "/teacher-portal/my-employment/attendance-log",
          },
          {
            id: "ap-att-yearly",
            label: "Attendance Yearly Summary",
            path: "/teacher-portal/my-employment/attendance-yearly-summary",
          },
          {
            id: "ap-leave-request",
            label: "Leave Request",
            path: "/teacher-portal/my-employment/leave-request",
          },
          {
            id: "ap-leave-balance",
            label: "Leave Balance",
            path: "/teacher-portal/my-employment/leave-balance",
          },
          {
            id: "ap-payslip",
            label: "Payslip",
            path: "/teacher-portal/my-employment/payslip",
          },
        ],
      },
      {
        id: "communication",
        label: "Communication",
        icon: <Mail size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "comm-messages",
            label: "Messages",
            path: "/teacher-portal/communication/messages",
          },
        ],
      },
      {
        id: "more",
        label: "More",
        icon: <MoreHorizontal size={18} strokeWidth={1.75} />,
        children: [
          // TODO(page): My Remarks
          {
            id: "more-my-remarks",
            label: "My Remarks",
            path: "/teacher-portal/more/my-remarks",
          },
          // TODO(page): Employee Directory
          {
            id: "more-employee-directory",
            label: "Employee Directory",
            path: "/teacher-portal/more/employee-directory",
          },
          // TODO(page): Send Notification Log
          {
            id: "more-notification-log",
            label: "Send Notification Log",
            path: "/teacher-portal/more/notification-log",
          },
        ],
      },
      // Not part of the requested redesign, kept so Profile/Change Password
      // remain reachable — the navbar profile panel doesn't link to either.
      {
        id: "settings",
        label: "Settings",
        icon: <SettingsIcon size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "set-profile",
            label: "Profile",
            path: "/teacher-portal/profile",
          },
          {
            id: "set-password",
            label: "Change Password",
            path: "/teacher-portal/change-password",
          },
        ],
      },
    ],
    [isFeatureEnabled],
  );

  // Coordinator Portal menu: structured like Teacher but with feature-based conditions
  // and always includes Communication (with remarks), My Employment, and More sections
  const coordinatorMenu: SidebarMenuItem[] = useMemo(
    () => [
      {
        id: "dashboard",
        label: "Dashboard",
        path: "/teacher-portal/dashboard",
        icon: <LayoutDashboard size={18} strokeWidth={1.75} />,
      },
      {
        id: "students",
        label: "Students",
        icon: <Users size={18} strokeWidth={1.75} />,
        children: [
          // "My Students" only visible if coordinator is also teaching
          (isFeatureEnabled("academic_subjects") ||
            isFeatureEnabled("academic_subject_mapping")) && {
            id: "my-students",
            label: "My Students",
            path: "/teacher-portal/my-students",
          },
          {
            id: "student-list",
            label: "Student List",
            path: "/teacher-portal/student/list",
          },
          isFeatureEnabled("student_remarks") && {
            id: "student-remarks",
            label: "Student Remarks",
            path: "/teacher-portal/student/remarks",
          },
          {
            id: "student-leave-request",
            label: "Student Leave Request",
            path: "/teacher-portal/student/leave-request",
          },
        ].filter(Boolean),
      },
      (isFeatureEnabled("attendance_dashboard") ||
        isFeatureEnabled("attendance_student")) && {
        id: "attendance",
        label: "Attendance",
        icon: <ClipboardList size={18} strokeWidth={1.75} />,
        children: [
          isFeatureEnabled("attendance_dashboard") && {
            id: "att-dashboard",
            label: "Overview",
            path: "/teacher-portal/attendance/dashboard",
          },
          isFeatureEnabled("attendance_student") && {
            id: "att-student",
            label: "Student Attendance",
            path: "/teacher-portal/attendance/student",
          },
        ].filter(Boolean),
      },
      // Academic section: only show if coordinator has teaching or setup features
      (isFeatureEnabled("academic_subjects") ||
        isFeatureEnabled("academic_subject_mapping") ||
        isFeatureEnabled("academic_schedule") ||
        isFeatureEnabled("academic_schedule_report") ||
        isFeatureEnabled("academic_user_credential")) && {
        id: "academic",
        label: "Academic",
        icon: <BookOpen size={18} strokeWidth={1.75} />,
        children: [
          (isFeatureEnabled("academic_subjects") ||
            isFeatureEnabled("academic_subject_mapping") ||
            isFeatureEnabled("academic_schedule") ||
            isFeatureEnabled("academic_schedule_report")) && {
            id: "academic-management",
            label: "Management",
            children: [
              isFeatureEnabled("academic_subjects") && {
                id: "academic-subjects",
                label: "Subjects",
                path: "/teacher-portal/academic/subjects",
              },
              isFeatureEnabled("academic_subject_mapping") && {
                id: "academic-subject-mapping",
                label: "Subject Mapping",
                path: "/teacher-portal/academic/subject-mapping",
              },
              isFeatureEnabled("academic_schedule") && {
                id: "academic-schedule",
                label: "Manage Schedule",
                path: "/teacher-portal/academic/manage-schedule",
              },
              isFeatureEnabled("academic_schedule_report") && {
                id: "academic-schedule-report",
                label: "Schedule Report",
                path: "/teacher-portal/academic/schedule-report",
              },
            ].filter(Boolean),
          },
          isFeatureEnabled("academic_user_credential") && {
            id: "academic-setup",
            label: "Setup",
            children: [
              {
                id: "academic-user-credential",
                label: "User Credential",
                path: "/teacher-portal/academic/user-credential",
              },
            ],
          },
        ].filter(Boolean),
      },
      // Examination section
      (isFeatureEnabled("exam_dashboard") ||
        isFeatureEnabled("exam_schedule") ||
        isFeatureEnabled("exam_seat_plan") ||
        isFeatureEnabled("exam_marks_entry") ||
        isFeatureEnabled("exam_tabulation") ||
        isFeatureEnabled("exam_marksheet") ||
        isFeatureEnabled("exam_class_remarks") ||
        isFeatureEnabled("exam_student_achievement") ||
        isFeatureEnabled("exam_class_test")) && {
        id: "examination",
        label: "Examination",
        icon: <FileText size={18} strokeWidth={1.75} />,
        children: [
          isFeatureEnabled("exam_dashboard") && {
            id: "ex-dashboard",
            label: "Examination Dashboard",
            path: "/teacher-portal/exam/dashboard",
          },
          isFeatureEnabled("exam_schedule") && {
            id: "ex-schedule",
            label: "Exam Schedule",
            path: "/teacher-portal/exam/schedule",
          },
          isFeatureEnabled("exam_seat_plan") && {
            id: "exam-seat-plan",
            label: "Exam Seat Plan",
            children: [
              {
                id: "ex-shift",
                label: "Shift Plan",
                path: "/teacher-portal/exam/seat-plan/shift",
              },
              {
                id: "ex-room",
                label: "Room Setup",
                path: "/teacher-portal/exam/seat-plan/room",
              },
              {
                id: "ex-room-det",
                label: "Room Details",
                path: "/teacher-portal/exam/seat-plan/room-details",
              },
              {
                id: "ex-allocate",
                label: "Allocate Student",
                path: "/teacher-portal/exam/seat-plan/allocate",
              },
              {
                id: "ex-oral",
                label: "Oral Sheet",
                path: "/teacher-portal/exam/seat-plan/oral",
              },
              {
                id: "ex-duty",
                label: "Examiner Schedule",
                path: "/teacher-portal/exam/seat-plan/duty",
              },
            ],
          },
          isFeatureEnabled("exam_marks_entry") && {
            id: "ex-marks",
            label: "Marks Entry",
            path: "/teacher-portal/exam/marks-entry",
          },
          isFeatureEnabled("exam_tabulation") && {
            id: "ex-tabulation",
            label: "Tabulation",
            path: "/teacher-portal/exam/tabulation",
          },
          isFeatureEnabled("exam_marksheet") && {
            id: "ex-marksheet",
            label: "Marksheet",
            path: "/teacher-portal/exam/marksheet",
          },
          isFeatureEnabled("exam_class_remarks") && {
            id: "ex-class-remarks",
            label: "Class Remarks",
            path: "/teacher-portal/exam/class-remarks",
          },
          isFeatureEnabled("exam_student_achievement") && {
            id: "ex-student-achievement",
            label: "Student Achievement",
            path: "/teacher-portal/exam/student-achievement",
          },
          isFeatureEnabled("exam_class_test") && {
            id: "ex-class-test",
            label: "Class Test",
            path: "/teacher-portal/exam/class-test",
          },
        ].filter(Boolean),
      },
      {
        id: "my-employment",
        label: "My Employment",
        icon: <Wallet size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "emp-att-log",
            label: "Attendance Log",
            path: "/teacher-portal/my-employment/attendance-log",
          },
          {
            id: "emp-att-yearly",
            label: "Attendance Yearly Summary",
            path: "/teacher-portal/my-employment/attendance-yearly-summary",
          },
          {
            id: "emp-leave-request",
            label: "Leave Request",
            path: "/teacher-portal/my-employment/leave-request",
          },
          {
            id: "emp-leave-balance",
            label: "Leave Balance",
            path: "/teacher-portal/my-employment/leave-balance",
          },
          {
            id: "emp-payslip",
            label: "Payslip",
            path: "/teacher-portal/my-employment/payslip",
          },
        ],
      },
      (isFeatureEnabled("communication_messages") ||
        isFeatureEnabled("communication_announcements") ||
        isFeatureEnabled("communication_feedback") ||
        isFeatureEnabled("student_remarks")) && {
        id: "communication",
        label: "Communication",
        icon: <Mail size={18} strokeWidth={1.75} />,
        children: [
          isFeatureEnabled("communication_messages") && {
            id: "comm-messages",
            label: "Messages",
            path: "/teacher-portal/communication/messages",
          },
          isFeatureEnabled("communication_announcements") && {
            id: "comm-announcements",
            label: "Announcements",
            path: "/teacher-portal/communication/announcements",
          },
          isFeatureEnabled("communication_feedback") && {
            id: "comm-feedback",
            label: "Feedback",
            path: "/teacher-portal/communication/feedback",
          },
          isFeatureEnabled("student_remarks") && {
            id: "comm-student-remarks",
            label: "Remarks (Student)",
            path: "/teacher-portal/student/remarks",
          },
        ].filter(Boolean),
      },
      {
        id: "more",
        label: "More",
        icon: <MoreHorizontal size={18} strokeWidth={1.75} />,
        children: [
          isFeatureEnabled("employee_list") && {
            id: "more-employee-directory",
            label: "Employee List",
            path: "/teacher-portal/more/employee-directory",
          },
        ].filter(Boolean),
      },
      {
        id: "settings",
        label: "Settings",
        icon: <SettingsIcon size={18} strokeWidth={1.75} />,
        children: [
          {
            id: "set-profile",
            label: "Profile",
            path: "/teacher-portal/profile",
          },
          {
            id: "set-password",
            label: "Change Password",
            path: "/teacher-portal/change-password",
          },
        ],
      },
    ].filter(Boolean) as SidebarMenuItem[],
    [isFeatureEnabled],
  );
  // Accountant Portal menu: feature-flag driven for fee/billing features
  const accountantMenu: SidebarMenuItem[] = useMemo(
    () => [
        {
          id: "dashboard",
          label: "Dashboard",
          path: "/teacher-portal/dashboard",
          icon: <LayoutDashboard size={18} strokeWidth={1.75} />,
        },
        {
          id: "student",
          label: "Student",
          icon: <Users size={18} strokeWidth={1.75} />,
          children: [
            {
              id: "student-list",
              label: "Student List",
              path: "/teacher-portal/student/list",
            },
            {
              id: "student-records",
              label: "Records",
              path: "/teacher-portal/student/records",
            },
          ],
        },
        (isFeatureEnabled("attendance_dashboard") ||
          isFeatureEnabled("attendance_student") ||
          isFeatureEnabled("attendance_employee")) && {
          id: "attendance",
          label: "Attendance",
          icon: <ClipboardList size={18} strokeWidth={1.75} />,
          children: [
            isFeatureEnabled("attendance_dashboard") && {
              id: "att-dash",
              label: "Overview",
              path: "/teacher-portal/attendance/dashboard",
            },
            isFeatureEnabled("attendance_student") && {
              id: "att-student",
              label: "Student Attendance",
              path: "/teacher-portal/attendance/student",
            },
            isFeatureEnabled("attendance_employee") && {
              id: "att-employee",
              label: "Employee Attendance",
              path: "/teacher-portal/attendance/employee",
            },
          ].filter(Boolean),
        },
        (isFeatureEnabled("exam_schedule") ||
          isFeatureEnabled("exam_seat_plan") ||
          isFeatureEnabled("exam_marks_entry")) && {
          id: "exam",
          label: "Examination",
          icon: <FileText size={18} strokeWidth={1.75} />,
          children: [
            isFeatureEnabled("exam_schedule") && {
              id: "ex-schedule",
              label: "Exam Schedule",
              path: "/teacher-portal/exam/schedule",
            },
            isFeatureEnabled("exam_seat_plan") && {
              id: "exam-seat-plan",
              label: "Exam Seat Plan",
              children: [
                {
                  id: "ex-shift",
                  label: "Shift Plan",
                  path: "/teacher-portal/exam/seat-plan/shift",
                },
                {
                  id: "ex-room",
                  label: "Room Setup",
                  path: "/teacher-portal/exam/seat-plan/room",
                },
                {
                  id: "ex-room-det",
                  label: "Room Details",
                  path: "/teacher-portal/exam/seat-plan/room-details",
                },
                {
                  id: "ex-allocate",
                  label: "Allocate Student",
                  path: "/teacher-portal/exam/seat-plan/allocate",
                },
                {
                  id: "ex-oral",
                  label: "Oral Sheet",
                  path: "/teacher-portal/exam/seat-plan/oral",
                },
                {
                  id: "ex-duty",
                  label: "Examiner Schedule",
                  path: "/teacher-portal/exam/seat-plan/duty",
                },
              ],
            },
            (isFeatureEnabled("exam_seat_plan") ||
              isFeatureEnabled("exam_marks_entry")) && {
              id: "ex-marks",
              label: "Marks Entry",
              path: "/teacher-portal/exam/marks-entry",
            },
            {
              id: "ex-tabulation",
              label: "Tabulation",
              path: "/teacher-portal/exam/tabulation",
            },
            {
              id: "ex-bulk-att",
              label: "Exam Attendance",
              path: "/teacher-portal/exam/bulk-attendance",
            },
            {
              id: "ex-marksheet",
              label: "Marksheet",
              path: "/teacher-portal/exam/marksheet/normal",
            },
            {
              id: "ex-class-remarks",
              label: "Class Teacher Remarks",
              path: "/teacher-portal/exam/class-remarks",
            },
            {
              id: "ex-student-achievement",
              label: "Student Achievement",
              path: "/teacher-portal/exam/student-achievement",
            },
            {
              id: "ex-class-test",
              label: "Class Test",
              path: "/teacher-portal/exam/class-test",
            },
          ].filter(Boolean),
        },
        // NOTE: Fee/Billing menu items for the Accountant role are intentionally
        // not added here yet — those routes don't exist under /teacher-portal/
        // until FeeManagement pages are wired in (a later step).
        // Fee & Billing — Accountant role
        (isFeatureEnabled("fee_setup") ||
          isFeatureEnabled("fee_billing") ||
          isFeatureEnabled("fee_receipt_book") ||
          isFeatureEnabled("fee_ledger") ||
          isFeatureEnabled("fee_returns") ||
          isFeatureEnabled("fee_reports")) && {
          id: "fee-management",
          label: "Fee & Billing",
          icon: <FileText size={18} strokeWidth={1.75} />,
          children: [
            isFeatureEnabled("fee_setup") && {
              id: "fee-setup",
              label: "Fee Setup",
              children: [
                {
                  id: "fee-item",
                  label: "Fee Items",
                  path: "/teacher-portal/fee-management/fee-item",
                },
                {
                  id: "fee-mapping",
                  label: "Fee Mapping",
                  path: "/teacher-portal/fee-management/fee-mapping",
                },
                {
                  id: "fee-discount",
                  label: "Discount Setup",
                  path: "/teacher-portal/fee-management/discount-setup",
                },
                {
                  id: "fee-concession",
                  label: "Concession/Waivers",
                  path: "/teacher-portal/fee-management/concession-waivers",
                },
                {
                  id: "fee-fine",
                  label: "Fine Setup",
                  path: "/teacher-portal/fee-management/fine-setup",
                },
                {
                  id: "fee-opening",
                  label: "Student Opening",
                  path: "/teacher-portal/fee-management/student-opening",
                },
                {
                  id: "fee-config",
                  label: "Config",
                  path: "/teacher-portal/fee-management/setup",
                },
              ],
            },
            isFeatureEnabled("fee_billing") && {
              id: "fee-billing",
              label: "Billing",
              children: [
                {
                  id: "fee-bill-generate",
                  label: "Generate Bill",
                  path: "/teacher-portal/fee-management/bill-generate",
                },
                {
                  id: "fee-manual-billing",
                  label: "Manual Billing",
                  path: "/teacher-portal/fee-management/manual-billing",
                },
                {
                  id: "fee-debit",
                  label: "Fee Debit",
                  path: "/teacher-portal/fee-management/fee-debit",
                },
                {
                  id: "fee-bill-print",
                  label: "Bill Print",
                  path: "/teacher-portal/fee-management/bill-print",
                },
              ],
            },
            isFeatureEnabled("fee_receipt_book") && {
              id: "fee-receipts",
              label: "Receipt Book",
              children: [
                {
                  id: "fee-receipt-individual",
                  label: "Individual",
                  path: "/teacher-portal/fee-management/fee-receipt",
                },
                {
                  id: "fee-receipt-family",
                  label: "Family / Group",
                  path: "/teacher-portal/fee-management/family-fee",
                },
              ],
            },
            isFeatureEnabled("fee_ledger") && {
              id: "fee-statement",
              label: "Student Statement",
              path: "/teacher-portal/fee-management/report/student-statement",
            },
            isFeatureEnabled("fee_returns") && {
              id: "fee-return",
              label: "Fee Returns",
              path: "/teacher-portal/fee-management/fee-return",
            },
            isFeatureEnabled("fee_reports") && {
              id: "fee-reports",
              label: "Reports",
              children: [
                {
                  id: "fee-report-summary",
                  label: "Fee Summary",
                  path: "/teacher-portal/fee-management/report/fee-summary",
                },
                {
                  id: "fee-report-income",
                  label: "Income Register",
                  path: "/teacher-portal/fee-management/report/income-register",
                },
                {
                  id: "fee-report-additional",
                  label: "Additional",
                  path: "/teacher-portal/fee-management/report/additional",
                },
              ],
            },
          ].filter(Boolean),
        },
        // Communication — Mailbox is intentionally NOT offered here: it's a
        // single shared institutional inbox (operated as "Admin"), kept admin
        // portal only.
        (isFeatureEnabled("communication_messages") ||
          isFeatureEnabled("communication_announcements") ||
          isFeatureEnabled("communication_feedback") ||
          isFeatureEnabled("student_remarks")) && {
          id: "communication",
          label: "Communication",
          icon: <Mail size={18} strokeWidth={1.75} />,
          children: [
            isFeatureEnabled("communication_messages") && {
              id: "comm-messages",
              label: "Messages",
              path: "/teacher-portal/communication/messages",
            },
            isFeatureEnabled("communication_announcements") && {
              id: "comm-announcements",
              label: "Announcements",
              path: "/teacher-portal/communication/announcements",
            },
            isFeatureEnabled("communication_feedback") && {
              id: "comm-feedback",
              label: "Feedback",
              path: "/teacher-portal/communication/feedback",
            },
            isFeatureEnabled("student_remarks") && {
              id: "comm-student-remarks",
              label: "Remarks (Student)",
              path: "/teacher-portal/student/remarks",
            },
          ].filter(Boolean),
        },
        isFeatureEnabled("employee_list") && {
          id: "system",
          label: "System",
          icon: <SettingsIcon size={18} strokeWidth={1.75} />,
          children: [
            {
              id: "sys-employee-list",
              label: "Employee List",
              path: "/teacher-portal/more/employee-directory",
            },
          ],
        },
        {
          id: "settings",
          label: "Settings",
          icon: <User size={18} strokeWidth={1.75} />,
          children: [
            {
              id: "set-profile",
              label: "Profile",
              path: "/teacher-portal/profile",
            },
            {
              id: "set-password",
              label: "Change Password",
              path: "/teacher-portal/change-password",
            },
          ],
        },
      ].filter(Boolean) as SidebarMenuItem[],
    [isFeatureEnabled],
  );

  const rawMenu =
    user?.role === "teacher"
      ? teacherMenu
      : user?.role === "coordinator"
        ? coordinatorMenu
        : accountantMenu;
  const menu = filterMenuByFeatures(rawMenu, isFeatureEnabled, user?.features);

  const subtitle =
    user?.role === "coordinator"
      ? "Coordinator Portal"
      : user?.role === "accountant"
        ? "Accountant Portal"
        : "Teacher Portal";

  return (
    <Sidebar
      isCollapsed={isCollapsed}
      onClose={onClose}
      menu={menu}
      showSearch={false}
      brand={{
        logoSmallSrc: "/company-small-logo.png",
        logoFullSrc: "/company-logo.png",
        subtitle,
        homePath: "/teacher-portal/dashboard",
      }}
    />
  );
};

export default TeacherSidebar;
