import React from 'react';
import Sidebar from './Sidebar';
import type { SidebarMenuItem } from './Sidebar';
import { menuData } from '../utils/menuData';
import { useSchedule } from '../context/ScheduleContext';
import { getCurrentRole } from '../utils/authUtils';

interface AdminSidebarProps {
  isCollapsed: boolean;
}

// Menu IDs accessible to coordinators
const COORDINATOR_ALLOWED = new Set([
  'dashboard',
  // Academic — only subject, schedule
  'academic-mgmt',
  'subject-setup-parent', 'subject-setup', 'subject-mapping',
  'schedule', 'schedule-manage', 'schedule-report',
  // Attendance — all
  'attendance', 'attendance-dashboard', 'attendance-analysis',
  'student-attendance', 'employee-attendance', 'attendance-reports',
  // Examination — schedule + seat plan only
  'exam-mgmt',
  'exam-schedule',
  'exam-seat-plan',
  'exam-shift', 'exam-room', 'exam-room-details',
  'exam-allocate', 'exam-oral', 'exam-duty',
]);

// Menu IDs accessible to regular teachers (unused here — teacher/coordinator/
// accountant log into the separate Teacher Portal, not this admin shell;
// kept only so isAllowedByRole below stays defensive if a teacher token
// ever ends up on this route by mistake).
const TEACHER_ALLOWED = new Set<string>();

// Admin has a handful of routes where several distinct pages should all
// highlight the same parent sidebar item — preserved from the original
// Sidebar.tsx implementation.
const ADMIN_ACTIVE_OVERRIDES: Array<[string, (pathname: string) => boolean]> = [
  ['/class-setup/class', (p) => p.startsWith('/class-setup/')],
  ['/teacher/add', (p) => p === '/teacher/quick-add' || p === '/teacher/list'],
  ['/teacher/update', (p) => p === '/teacher/left'],
  ['/student/add', (p) => p === '/student/quick-add' || p === '/student/list' || p === '/student/family'],
  ['/student/update', (p) =>
    p === '/student/update-left' || p === '/student/update-passout' ||
    p === '/student/update-board' || p === '/student/update-ledger-pana'],
  ['/student/record', (p) =>
    p === '/student/record-new-admission' || p === '/student/record-left' ||
    p === '/student/record-sibling'],
  ['/teacher/report', (p) => p === '/teacher/report-left' || p === '/teacher/report-bank'],
  ['/schedule/manage', (p) => p.startsWith('/schedule/manage/')],
  ['/schedule/assign-role/class-teacher', (p) => p.startsWith('/schedule/assign-role/')],
  ['/schedule/report/class-wise', (p) => p.startsWith('/schedule/report/')],
  ['/setup/user-credential', (p) => p.startsWith('/setup/user-credential')],
  ['/setup/configuration/academic', (p) => p.startsWith('/setup/configuration')],
];

const adminMatchActive = (itemPath: string, pathname: string): boolean => {
  if (itemPath === '/transportation') return pathname === '/transportation';
  if (pathname === itemPath || pathname.startsWith(itemPath + '/')) return true;
  const override = ADMIN_ACTIVE_OVERRIDES.find(([p]) => p === itemPath);
  return override ? override[1](pathname) : false;
};

const AdminSidebar: React.FC<AdminSidebarProps> = ({ isCollapsed }) => {
  const { menuVisibility, feeSetupConfig } = useSchedule() as any;
  const role = getCurrentRole();

  const isVisible = (id: string) => {
    if (menuVisibility[id] === false) return false;
    if (id === 'fee-receipt' && feeSetupConfig?.receipt_mode === 'family') return false;
    if (id === 'family-fee' && (feeSetupConfig?.receipt_mode === 'student' || !feeSetupConfig?.receipt_mode)) return false;
    return true;
  };

  const isAllowedByRole = (id: string): boolean => {
    if (role === 'admin') return true;
    if (role === 'coordinator') return COORDINATOR_ALLOWED.has(id);
    if (role === 'teacher') return TEACHER_ALLOWED.has(id);
    return false;
  };

  const filterItems = (items: any[]): SidebarMenuItem[] =>
    items
      .filter(item => isVisible(item.id) && isAllowedByRole(item.id))
      .map(item => {
        if (!item.children) return item;
        const visibleChildren = filterItems(item.children);
        if (visibleChildren.length === 0) return null;
        return { ...item, children: visibleChildren };
      })
      .filter(Boolean) as SidebarMenuItem[];

  const visibleMenu = filterItems(menuData);

  return (
    <Sidebar
      isCollapsed={isCollapsed}
      menu={visibleMenu}
      matchActive={adminMatchActive}
      brand={{
        logoSmallSrc: '/company-small-logo.png',
        logoFullSrc: '/company-logo.png',
        homePath: '/dashboard',
      }}
    />
  );
};

export default AdminSidebar;
