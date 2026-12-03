
import { LayoutDashboard, GraduationCap, Users, BookOpen, Calendar, ClipboardList, FileText, BarChart2, MessageSquare, Settings, CalendarDays, Tag, MapPin, SlidersHorizontal, CreditCard, Globe, BusFront } from 'lucide-react';

export const menuData = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: <LayoutDashboard size={18} strokeWidth={2} />,
  },
  {
    id: 'academic-mgmt',
    label: 'Academic Management',
    icon: <GraduationCap size={18} strokeWidth={2} />,
    children: [
      {
        id: 'class-setup',
        label: 'Class Setup',
        path: '/class-setup/class',
        icon: <GraduationCap size={18} strokeWidth={2} />,
      },
      {
        id: 'category-mgmt-parent',
        label: 'Category',
        children: [
          { id: 'cat-student', label: 'Student', path: '/category/student' },
          { id: 'cat-teacher', label: 'Teacher', path: '/category/teacher' },
          { id: 'cat-other', label: 'Other', path: '/category/other' },
        ],
      },
      {
        id: 'student-mgmt-parent',
        label: 'Student Record',
        children: [
          { id: 'student-add', label: 'Add Student', path: '/student/add' },
          { id: 'student-update', label: 'Update Student', path: '/student/update' },
          { id: 'student-record', label: 'Student Report', path: '/student/record' },
          { id: 'student-portfolio', label: 'Student Portfolio', path: '/student/portfolio' },
          { id: 'student-promote', label: 'Student Promotion', path: '/student/promote' },
        ],
      },
      {
        id: 'teacher',
        label: 'Employee Record',
        icon: <Users size={18} strokeWidth={2} />,
        children: [
          { id: 'teacher-add', label: 'Add Employee', path: '/teacher/add' },
          { id: 'teacher-update', label: 'Update Employee', path: '/teacher/update' },
          { id: 'teacher-report', label: 'Employee Report', path: '/teacher/report' },
          { id: 'teacher-profile', label: 'Employee Profile', path: '/teacher/profile' },
        ],
      },
      {
        id: 'subject-setup-parent',
        label: 'Subject Setup',
        icon: <BookOpen size={18} strokeWidth={2} />,
        children: [
          { id: 'subject-setup', label: 'Subject', path: '/subject-setup/subject' },
          { id: 'subject-mapping', label: 'Subject Mapping', path: '/subject-mapping' },
        ],
      },

      //IDENTITY CAR
      {
        id: 'identity-card-parent',
        label: 'Identity Card',
        icon: <CreditCard size={18} strokeWidth={2} />,
        children: [
          { id: 'identity-card-student', label: 'Student', path: '/academic/identity-card/student' },
          { id: 'identity-card-employee', label: 'Employee', path: '/academic/identity-card/employee' },
        ],
      },

      // ── SCHEDULE ──────────────────────────────────────────────────────────
      {
        id: 'schedule',
        label: 'Schedule',
        icon: <Calendar size={18} strokeWidth={2} />,
        children: [
          {
            id: 'schedule-manage',
            label: 'Manage Schedule',
            path: '/schedule/manage',
          },
          {
            id: 'schedule-assign-role',
            label: 'Assign Role',
            path: '/schedule/assign-role',
          },
          {
            id: 'schedule-report',
            label: 'Schedule Report',
            path: '/schedule/report',
          },
        ],
      },
      // ─────────────────────────────────────────────────────────────────────
      // ── SETUP ─────────────────────────────────────────────────────────────
      {
        id: 'setup-parent',
        label: 'Setup',
        icon: <Settings size={18} strokeWidth={2} />,
        children: [
          {
            id: 'user-credential',
            label: 'User Credential',
            path: '/setup/user-credential',
          },
          {
            id: 'upload-signature',
            label: 'Upload Signature',
            path: '/academic/setup/upload-signature',
          },
          {
            id: 'academic-configuration',
            label: 'Configuration',
            path: '/setup/configuration/academic',
          },
        ],
      },
      // ─────────────────────────────────────────────────────────────────────
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: <CalendarDays size={18} strokeWidth={2} />,
    path: '/attendance',
    children: [
      { id: 'attendance-dashboard', label: 'Attendance Dashboard', path: '/attendance/dashboard' },
      { id: 'attendance-analysis', label: 'Attendance Analysis', path: '/attendance/analysis' },
      { id: 'student-attendance', label: 'Student Attendance', path: '/attendance/student' },
      { id: 'employee-attendance', label: 'Employee Attendance', path: '/attendance/employee' },
      { id: 'attendance-reports', label: 'Reports', path: '/attendance/reports' }
    ]
  },
  {
    id: 'fee-billing-mgmt',
    label: 'Fee & Billing Management',
    icon: <ClipboardList size={18} strokeWidth={2} />,
    path: '/fee-management',
    children: [
      {
        id: 'fee-item-setup',
        label: 'Fee Item Setup',
        children: [
          { id: 'fee-item', label: 'Fee Item', path: '/fee-management/fee-item' },
          { id: 'fee-mapping', label: 'Fee Mapping', path: '/fee-management/fee-mapping' },
          { id: 'discount-setup', label: 'Discount Setup', path: '/fee-management/discount-setup' },
          { id: 'concession-waivers', label: 'Concession Waivers', path: '/fee-management/concession-waivers' },
          { id: 'fine-setup', label: 'Fine Setup', path: '/fee-management/fine-setup' },
          { id: 'student-opening', label: 'Student Opening', path: '/fee-management/student-opening' },
        ],
      },
      {
        id: 'billing',
        label: 'Billing',
        children: [
          { id: 'bill-generate', label: 'Bill Generate', path: '/fee-management/bill-generate' },
          { id: 'manual-billing', label: 'Manual Billing', path: '/fee-management/manual-billing' },
          { id: 'fee-debit', label: 'Fee Debit', path: '/fee-management/fee-debit' },
          { id: 'bill-print', label: 'Bill Print', path: '/fee-management/bill-print' },
        ],
      },
      { id: 'fee-receipt', label: 'Receipt Book', path: '/fee-management/fee-receipt' },
      { id: 'family-fee', label: 'Group Receipt Book', path: '/fee-management/family-fee' },
      { id: 'fee-return', label: 'Fee Return', path: '/fee-management/fee-return' },
      {
        id: 'fee-report',
        label: 'Report',
        children: [
          { id: 'student-statement', label: 'Student Statement', path: '/fee-management/report/student-statement' },
          { id: 'fee-summary', label: 'Fee Summary', path: '/fee-management/report/fee-summary' },
          { id: 'income-register', label: 'Income Register', path: '/fee-management/report/income-register' },
          { id: 'additional-report', label: 'Additional', path: '/fee-management/report/additional' },
        ],
      },
      { id: 'fee-setup', label: 'Setup', path: '/fee-management/setup' },
    ],
  },
  {
    id: 'transportation',
    label: 'Transportation',
    icon: <BusFront size={18} strokeWidth={2} />,
    path: '/transportation',
    children: [
      { id: 'transportation-dashboard', label: 'Dashboard', path: '/transportation' },
      { id: 'transportation-routes', label: 'Routes & Stops', path: '/transportation/routes' },
      { id: 'transportation-vehicles', label: 'Vehicles', path: '/transportation/vehicles' },
      { id: 'transportation-staff', label: 'Transport Staff', path: '/transportation/staff' },
      { id: 'transportation-students', label: 'Student Assignment', path: '/transportation/students' },
      { id: 'transportation-route-assignments', label: 'Route-Vehicle Setup', path: '/transportation/route-assignments' },
      { id: 'transportation-expenses', label: 'Vehicle Expenses', path: '/transportation/expenses' },
      { id: 'transportation-passes', label: 'Bus Pass', path: '/transportation/passes' },
      { id: 'transportation-reports', label: 'Reports', path: '/transportation/reports' },
    ],
  },
  {
    id: 'exam-mgmt',

    label: 'Examination Management',
    icon: <ClipboardList size={18} strokeWidth={2} />,
    children: [
      { id: 'exam-dashboard', label: 'Examination Dashboard', path: '/exam/dashboard', icon: <LayoutDashboard size={18} strokeWidth={2} /> },
      { id: 'exam-type', label: 'Exam Type', path: '/exam/type', icon: <FileText size={18} strokeWidth={2} /> },
      { id: 'exam-division', label: 'Division & Grade', path: '/exam/division', icon: <BarChart2 size={18} strokeWidth={2} /> },
      { id: 'exam-comment', label: 'Comment Setup', path: '/exam/comment', icon: <MessageSquare size={18} strokeWidth={2} /> },
      { id: 'exam-re-eligibility', label: 'Re-Exam Eligibility', path: '/exam/re-eligibility', icon: <ClipboardList size={18} strokeWidth={2} /> },
      { id: 'exam-schedule', label: 'Exam Schedule', path: '/exam/schedule', icon: <CalendarDays size={18} strokeWidth={2} /> },
      { id: 'exam-symbol', label: 'Symbol Number', path: '/exam/symbol', icon: <Tag size={18} strokeWidth={2} /> },
      {
        id: 'exam-seat-plan',
        label: 'Exam Seat Plan',
        icon: <MapPin size={18} strokeWidth={2} />,
        children: [
          { id: 'exam-shift', label: 'Shift Plan', path: '/exam/seat-plan/shift' },
          { id: 'exam-room', label: 'Room Setup', path: '/exam/seat-plan/room' },
          { id: 'exam-room-details', label: 'Room Details', path: '/exam/seat-plan/room-details' },
          { id: 'exam-allocate', label: 'Allocate Student', path: '/exam/seat-plan/allocate' },
          { id: 'exam-oral', label: 'Oral Sheet', path: '/exam/seat-plan/oral' },
          { id: 'exam-duty', label: 'Examiner Schedule', path: '/exam/seat-plan/duty' },
        ]
      },
      { id: 'exam-mark-cfg', label: 'Mark Setup', path: '/exam/mark-setup', icon: <SlidersHorizontal size={18} strokeWidth={2} /> },
      { id: 'exam-att', label: 'Exam Attendance', path: '/exam/attendance', icon: <Users size={18} strokeWidth={2} /> },
      { id: 'exam-marks-entry', label: 'Marks Entry', path: '/exam/marks-entry', icon: <FileText size={18} strokeWidth={2} /> },
      { id: 'exam-re-marks', label: 'Re-Exam Marks Entry', path: '/exam/re-marks-entry', icon: <FileText size={18} strokeWidth={2} /> },
      {
        id: 'exam-reports',
        label: 'Report',
        icon: <BarChart2 size={18} strokeWidth={2} />,
        children: [
          { id: 'exam-tabulation', label: 'Tabulation Chart', path: '/exam/report/tabulation' },
          { id: 'exam-cas-tab', label: 'CAS Tabulation', path: '/exam/report/cas' },
          { id: 'exam-marksheet', label: 'Marksheet', path: '/exam/report/marksheet' },
          { id: 'exam-analysis', label: 'Analysis', path: '/exam/report/analysis' },
        ]
      },
      { id: 'exam-setup', label: 'Exam Setup', path: '/exam/setup', icon: <Settings size={18} strokeWidth={2} /> },
      { id: 'exam-class-test', label: 'Class Test', path: '/exam/class-test', icon: <FileText size={18} strokeWidth={2} /> },
      { id: 'exam-cas', label: 'CAS', path: '/exam/cas', icon: <BookOpen size={18} strokeWidth={2} /> },
      { id: 'exam-integrated', label: 'Integrated Curriculum', path: '/exam/integrated', icon: <BookOpen size={18} strokeWidth={2} /> },
      { id: 'exam-result-cfg', label: 'Result Setup', path: '/exam/result-setup', icon: <Settings size={18} strokeWidth={2} /> },
    ],
  },
  {
    id: 'communication',
    label: 'Communication',
    icon: <MessageSquare size={18} strokeWidth={2} />,
    children: [

      { id: 'comm-dashboard',     label: 'Communication Dashboard', path: '/communication/dashboard' },
      { id: 'comm-announcements', label: 'Announcements',           path: '/communication/announcements' },
      { id: 'comm-messages',      label: 'Messages',                path: '/communication/messages' },
      { id: 'comm-notifications', label: 'Notifications',           path: '/communication/notifications' },
      { id: 'comm-mailbox',       label: 'School Mailbox',          path: '/communication/mailbox' },
      { id: 'comm-dispatch',      label: 'Dispatch Center',         path: '/communication/dispatch' },
      { id: 'comm-templates',     label: 'Templates',               path: '/communication/templates' },
      { id: 'comm-discussion',    label: 'Discussion Forum',        path: '/communication/discussion' },
      { id: 'comm-feedback',      label: 'Feedback',                path: '/communication/feedback' },
      { id: 'comm-helpdesk',      label: 'Help Desk',               path: '/communication/helpdesk' },
      { id: 'comm-remarks',       label: 'Remarks',                 path: '/communication/remarks' },
      { id: 'comm-setup',         label: 'Setup',                   path: '/communication/setup' },
      { id: 'comm-reports',       label: 'Reports',                 path: '/communication/reports' },
    ],
  },
  {
    id: 'website-mgmt',
    label: 'Website Management',
    icon: <Globe size={18} strokeWidth={2} />,
    children: [
      {
        id: 'website-core',
        label: 'Core Information',
        children: [
          { id: 'website-about', label: 'About Us', path: '/website/core/about' },
          { id: 'website-vision', label: 'Vision Statement', path: '/website/core/vision' },
          { id: 'website-message', label: 'Message', path: '/website/core/message' },
          { id: 'website-team', label: 'Our Team', path: '/website/core/team' },
          { id: 'website-committee', label: 'Committee Member', path: '/website/core/committee' },
          { id: 'website-grievance', label: 'Grievance Redressal Team', path: '/website/core/grievance' },
        ]
      },
      {
        id: 'website-academic',
        label: 'Academic Information',
        children: [
          { id: 'website-acad-programs', label: 'Academic Program', path: '/website/academic/academic-programs' },
          { id: 'website-acad-syllabus', label: 'Academic Syllabus', path: '/website/academic/syllabus' },
          { id: 'website-acad-admission', label: 'Admission Procedures', path: '/website/academic/admission' },
          { id: 'website-acad-rules', label: 'Rules & Regulations', path: '/website/academic/rules' },
          { id: 'website-acad-facilities', label: 'Service & Facilities', path: '/website/academic/facilities' },
        ]
      },
      {
        id: 'website-engagement',
        label: 'Engagement & Communication',
        children: [
          { id: 'website-eng-notice', label: 'Notice', path: '/website/engagement/notice' },
          { id: 'website-eng-news', label: 'News', path: '/website/engagement/news' },
          { id: 'website-eng-feedback', label: 'Feedback & Suggestions', path: '/website/engagement/feedback' },
          { id: 'website-eng-contact', label: 'Contact Us', path: '/website/engagement/contact' },
        ]
      },
      {
        id: 'website-media',
        label: 'Media',
        children: [
          { id: 'website-media-gallery', label: 'Gallery', path: '/website/media/gallery' },
          { id: 'website-media-videos', label: 'Videos', path: '/website/media/videos' },
          { id: 'website-media-slider', label: 'Slider', path: '/website/media/slider' },
          { id: 'website-media-banner', label: 'Banner', path: '/website/media/banner' },
          { id: 'website-media-quotes', label: 'Quotes', path: '/website/media/quotes' },
          { id: 'website-media-testimonial', label: 'Testimonial', path: '/website/media/testimonial' },
        ]
      },
      {
        id: 'website-achievements',
        label: 'Achievements & Compliance',
        children: [
          { id: 'website-ach-alumni-record', label: 'Alumni Record', path: '/website/achievements/alumni-record' },
          { id: 'website-ach-proud-alumni', label: 'Proud Alumni', path: '/website/achievements/proud-alumni' },
          { id: 'website-ach-merit', label: 'Merit Achievers', path: '/website/achievements/merit' },
          { id: 'website-ach-our-ach', label: 'Our Achievement', path: '/website/achievements/our-achievement' },
          { id: 'website-ach-public-mand', label: 'Public Mandatory Disclosure', path: '/website/achievements/public-mandatory' },
          { id: 'website-ach-downloads', label: 'Downloads', path: '/website/achievements/downloads' },
        ]
      },
      {
        id: 'website-social',
        label: 'Social Media',
        path: '/website/social',
      },
      {
        id: 'website-setup',
        label: 'Setup',
        children: [
          { id: 'website-setup-header', label: 'Header Details', path: '/website/setup/header' },
          { id: 'website-setup-menu', label: 'Menu Configuration', path: '/website/setup/menu' },
          { id: 'website-setup-theme', label: 'Theme Configuration', path: '/website/setup/theme' },
          { id: 'website-setup-footer', label: 'Footer Details', path: '/website/setup/footer' },
          { id: 'website-setup-category', label: 'Category', path: '/website/setup/category' },
          { id: 'website-setup-email', label: 'Email Setup', path: '/website/setup/email' },
        ]
      }
    ],
  },

  {
    id: 'system-config',
    label: 'System Configuration',
    icon: <Settings size={18} strokeWidth={2} />,
    children: [
      {
        id: 'sys-general-parent',
        label: 'General Setup',
        children: [
          { id: 'sys-company', label: 'Company Details', path: '/system-config/general/company' },
          { id: 'sys-info', label: 'General Information', path: '/system-config/general/info' },
          { id: 'sys-branch', label: 'Branch', path: '/system-config/placeholder/branch' },
          { id: 'sys-year-close', label: 'Year Closing', path: '/system-config/general/year-closing' },
          { id: 'sys-reyear-close', label: 'Re-Year Closing', path: '/system-config/placeholder/re-year-closing' },
          { id: 'sys-coll-year', label: 'College Year Closing', path: '/system-config/placeholder/college-year-closing' },
          { id: 'sys-coll-reopen', label: 'College Re-Closing', path: '/system-config/placeholder/college-re-closing' },
          { id: 'sys-income-exp', label: 'Income Expense Closing', path: '/system-config/placeholder/income-expense' },
          { id: 'sys-gen-cfg', label: 'General Configuration', path: '/system-config/general/config' },
        ]
      },
      {
        id: 'sys-customization-parent',
        label: 'Data & System Customization',
        children: [
          { id: 'sys-form-setup', label: 'Form Setup', path: '/system-config/customization/form' },
          { id: 'sys-menu-setup', label: 'Menu Customization', path: '/system-config/customization/menu-setup' },
        ]
      },
      {
        id: 'sys-data-mgmt',
        label: 'Data Management',
        children: [
          { id: 'sys-import', label: 'Import & Export', path: '/system-config/data/import' },
          { id: 'sys-data-share', label: 'Data Share', path: '/system-config/data/share' },
        ]
      },
      {
        id: 'sys-security',
        label: 'Security & Auth',
        children: [
          { id: 'sys-user-cred', label: 'User Credentials', path: '/system-config/security/credentials' },
          { id: 'sys-security-setup', label: 'Security Setup', path: '/system-config/security/setup' },
          { id: 'sys-login-activity', label: 'Login Activity', path: '/system-config/login-activity' },
        ]
      },
      {
        id: 'sys-finance',
        label: 'Finance',
        children: [
          { id: 'sys-finance-ledger-group', label: 'Ledger Group', path: '/system-config/finance/ledger-group' },
          { id: 'sys-finance-ledger', label: 'Ledger', path: '/system-config/finance/ledger' },
          { id: 'sys-finance-sub-ledger', label: 'Sub-Ledger', path: '/system-config/finance/sub-ledger' },
          { id: 'sys-finance-voucher', label: 'Voucher', path: '/system-config/finance/voucher' },
        ]
      }
    ]
  },
];
