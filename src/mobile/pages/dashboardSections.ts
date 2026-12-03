import type { LucideIcon } from 'lucide-react';
import {
  Zap,
  CalendarClock,
  Users,
  ClipboardList,
  CalendarX2,
  ClipboardEdit,
  CalendarCheck2,
  ClipboardCheck,
  FileCheck2,
  Clock,
  Calendar,
  FilePlus2,
  BookOpen,
  Award,
  User,
  UserCheck,
  MessageSquare,
  BarChart3,
  FileText,
  Info,
  Briefcase,
  Settings,
  KeyRound,
  ListFilter,
  MapPin,
  UserX,
} from 'lucide-react';

export type DashboardTile = {
  label: string;
  icon: LucideIcon;
  to?: string;
  // Role and permission-based visibility
  roles?: ('teacher' | 'coordinator' | 'accountant')[];
  requiredFeatures?: string[];
  // For coordinator: check if has this assignment
  requiresTeachingAssignment?: boolean;
  requiresClassTeacherAssignment?: boolean;
};

export type DashboardSection = {
  title: string;
  tiles: DashboardTile[];
  roles?: ('teacher' | 'coordinator' | 'accountant')[];
  colorScheme?: 'blue' | 'gold' | 'rose' | 'green' | 'amber' | 'violet' | 'orange' | 'emerald' | 'purple' | 'slate';
};

const MOBILE_FEATURE_BY_PATH: Record<string, string> = {
  '/mobile-app/attendance/summary': 'attendance_class_summary',
  '/mobile-app/attendance/summary-dashboard': 'attendance_dashboard',
  '/mobile-app/academics/schedule-report': 'academic_schedule_report',
  '/mobile-app/academics/user-credential': 'academic_user_credential',
  '/mobile-app/examination/schedule': 'exam_schedule',
  '/mobile-app/examination/seat-view': 'exam_seat_plan',
  '/mobile-app/examination/marks-entry/class-sec': 'exam_marks_entry',
  '/mobile-app/examination/marks-entry/class-teacher': 'exam_marks_entry',
  '/mobile-app/reports-results/tabulation': 'exam_tabulation',
  '/mobile-app/reports-results/marksheet': 'exam_marksheet',
  '/mobile-app/employee/list': 'employee_list',
  '/mobile-app/students/list': 'student_list_all',
  '/mobile-app/students': 'student_list',
  '/mobile-app/students/remarks': 'student_remarks',
  '/mobile-app/students/leave': 'student_leave_request',
  '/mobile-app/attendance/class': 'attendance_class',
  '/mobile-app/attendance/subject': 'attendance_subject',
  '/mobile-app/academics/timetable': 'academic_timetable',
  '/mobile-app/academics/class-timetable': 'academic_class_timetable',
  '/mobile-app/examination/exam-timetable': 'exam_timetable',
  '/mobile-app/examination/attendance/roomwise': 'exam_room_attendance',
  '/mobile-app/examination/attendance/bulk': 'exam_bulk_attendance',
  '/mobile-app/examination/attendance/absentees': 'exam_room_attendance',
  '/mobile-app/examination/absentees': 'exam_room_attendance',
  '/mobile-app/reports-results/class-teacher-remarks': 'exam_class_remarks',
  '/mobile-app/settings/change-password': 'change_password',
  '/mobile-app/settings/profile': 'profile',
  '/mobile-app/students/quick-access': 'student_quick_access',
  '/mobile-app/academic-year': 'switch_academic_year',
  '/mobile-app/settings': 'settings',
  '/mobile-app/settings/date-format': 'date_format',
  '/mobile-app/who-we-are/about-us': 'about_us',
  '/mobile-app/who-we-are/staff-hierarchy': 'staff_hierarchy',
  '/mobile-app/who-we-are/rules-regulations': 'rules_regulations',
  '/mobile-app/academics/lesson-topic': 'academic_lesson_topic',
  '/mobile-app/academics/lesson-plan': 'academic_lesson_plan',
  '/mobile-app/academics/syllabus-status': 'academic_syllabus_status',
};

export const SECTIONS: DashboardSection[] = [
  {
    title: 'Student Management',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'rose',
    tiles: [
      { label: 'Student Quick Access', icon: Zap, to: '/mobile-app/students/quick-access', roles: ['teacher', 'coordinator'] },
      { label: 'My Students', icon: Users, to: '/mobile-app/students', roles: ['teacher', 'coordinator'], requiresClassTeacherAssignment: true },
      { label: 'Student List', icon: ClipboardList, to: '/mobile-app/students/list', roles: ['teacher', 'coordinator'] },
      { label: 'Student Leave Request', icon: CalendarX2, to: '/mobile-app/students/leave', roles: ['teacher', 'coordinator'] },
      { label: 'Student Remarks', icon: ClipboardEdit, to: '/mobile-app/students/remarks', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
    ],
  },
  {
    title: 'Attendance',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'green',
    tiles: [
      { label: 'ClassWise Attendance', icon: CalendarCheck2, to: '/mobile-app/attendance/class', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'SubjectWise Attendance', icon: ClipboardCheck, to: '/mobile-app/attendance/subject', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'ClassWise Att. Summary', icon: FileCheck2, to: '/mobile-app/attendance/summary', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Bulk Class Attendance', icon: ClipboardCheck, to: '/mobile-app/attendance/bulk', roles: ['coordinator'] },
      { label: 'Attendance Summary', icon: BarChart3, to: '/mobile-app/attendance/summary-dashboard', roles: ['coordinator'] },
    ],
  },
  {
    title: 'Academics',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'amber',
    tiles: [
      { label: 'Time Table', icon: Clock, to: '/mobile-app/academics/timetable', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Class Routine', icon: Calendar, to: '/mobile-app/academics/class-timetable', roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Add Lesson/Topic', icon: FilePlus2, requiredFeatures: ['academic_lesson_topic'], roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Lesson Plan', icon: BookOpen, requiredFeatures: ['academic_lesson_plan'], roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Syllabus Status', icon: ClipboardList, requiredFeatures: ['academic_syllabus_status'], roles: ['teacher', 'coordinator'], requiresTeachingAssignment: true },
      { label: 'Schedule Report', icon: BarChart3, to: '/mobile-app/academics/schedule-report', roles: ['coordinator'] },
      { label: 'User Credential', icon: User, to: '/mobile-app/academics/user-credential', roles: ['coordinator'] },
    ],
  },
  {
    title: 'Employee',
    roles: ['coordinator'],
    colorScheme: 'violet',
    tiles: [
      { label: 'Employee List', icon: Briefcase, to: '/mobile-app/employee/list', roles: ['coordinator'] },
    ],
  },
  {
    title: 'Examination',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'orange',
    tiles: [
      { label: 'Exam Schedule', icon: Award, to: '/mobile-app/examination/schedule', roles: ['teacher', 'coordinator'] },
      { label: 'Exam Timetable', icon: CalendarClock, to: '/mobile-app/examination/exam-timetable', roles: ['teacher', 'coordinator'] },
      { label: 'ClassSecWise MarksEntry', icon: ClipboardEdit, to: '/mobile-app/examination/marks-entry/class-sec', roles: ['teacher', 'coordinator'] },
      { label: 'AsClassTeacher MarksEntry', icon: User, to: '/mobile-app/examination/marks-entry/class-teacher', roles: ['teacher', 'coordinator'] },
      { label: 'RoomWise Attendance', icon: UserCheck, to: '/mobile-app/examination/attendance/roomwise', roles: ['teacher', 'coordinator'] },
      { label: 'Bulk Attendance', icon: ClipboardCheck, to: '/mobile-app/examination/attendance/bulk', roles: ['teacher', 'coordinator'] },
      { label: 'Exam Absentees', icon: UserX, to: '/mobile-app/examination/attendance/absentees', roles: ['teacher', 'coordinator'] },
      { label: 'Exam Seat View', icon: MapPin, to: '/mobile-app/examination/seat-view', roles: ['teacher', 'coordinator'] },
    ],
  },
  {
    title: 'Reports & Results',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'emerald',
    tiles: [
      { label: 'ClassTeacher Remarks', icon: MessageSquare, to: '/mobile-app/reports-results/class-teacher-remarks', roles: ['teacher', 'coordinator'] },
      { label: 'Tabulations', icon: BarChart3, to: '/mobile-app/reports-results/tabulation', roles: ['teacher', 'coordinator'] },
      { label: 'Marksheet', icon: FileText, to: '/mobile-app/reports-results/marksheet', roles: ['teacher', 'coordinator'] },
    ],
  },
  {
    title: 'Who We Are',
    roles: ['teacher', 'coordinator'],
    colorScheme: 'purple',
    tiles: [
      { label: 'About Us', icon: Info, to: '/mobile-app/who-we-are/about-us', roles: ['teacher', 'coordinator'] },
      { label: 'Staff Hierarchy', icon: Users, to: '/mobile-app/who-we-are/staff-hierarchy', roles: ['teacher', 'coordinator'] },
      { label: 'Rules & Regulation', icon: BookOpen, to: '/mobile-app/who-we-are/rules-regulations', roles: ['teacher', 'coordinator'] },
    ],
  },
  {
    title: 'Settings',
    roles: ['teacher', 'coordinator', 'accountant'],
    colorScheme: 'slate',
    tiles: [
      { label: 'Settings', icon: Settings, to: '/mobile-app/settings', roles: ['teacher', 'coordinator', 'accountant'] },
      { label: 'Date Format', icon: Calendar, to: '/mobile-app/settings/date-format', roles: ['teacher', 'coordinator', 'accountant'] },
      { label: 'Change Password', icon: KeyRound, to: '/mobile-app/settings/change-password', roles: ['teacher', 'coordinator', 'accountant'] },
      { label: 'Switch Academic Year', icon: CalendarClock, to: '/mobile-app/academic-year', roles: ['teacher', 'coordinator', 'accountant'] },
      { label: 'Menu Setup', icon: ListFilter, to: '/mobile-app/settings/menu-setup', roles: ['teacher', 'coordinator', 'accountant'] },
    ],
  },
];

/**
 * Filter dashboard sections and tiles based on user role and permissions
 * @param userRole - The user's role ('teacher', 'coordinator', etc.)
 * @param userAssignments - Object containing assignment information
 * @param isTeachingAnything - Whether the user has any teaching assignments
 * @param isClassTeacher - Whether the user is assigned as a class teacher
 * @returns Filtered sections ready for display
 */
export function getFilteredSections(
  userRole: string,
  userAssignments: { isTeachingAnything?: boolean; isClassTeacher?: boolean } = {},
  isTeachingAnything = false,
  isClassTeacher = false,
  isFeatureEnabled: (key: string, platform?: 'web' | 'mobile') => boolean = () => true
): DashboardSection[] {
  return SECTIONS.map((section) => ({
    ...section,
    tiles: section.tiles.filter((tile) => {
      // Check role visibility
      if (tile.roles && !tile.roles.includes(userRole as any)) {
        return false;
      }

      const mobileFeature = tile.requiredFeatures?.[0] || (tile.to ? MOBILE_FEATURE_BY_PATH[tile.to] : undefined);
      if (mobileFeature && !isFeatureEnabled(mobileFeature, 'mobile')) {
        return false;
      }

      // Check teaching assignment requirements
      if (tile.requiresTeachingAssignment && !isTeachingAnything) {
        return false;
      }

      // Check class teacher assignment requirements
      if (tile.requiresClassTeacherAssignment && !isClassTeacher) {
        return false;
      }

      return true;
    }),
  })).filter((section) => {
    // Check if section should be visible for this role
    if (section.roles && !section.roles.includes(userRole as any)) {
      return false;
    }
    // Filter out empty sections
    return section.tiles.length > 0;
  });
}
