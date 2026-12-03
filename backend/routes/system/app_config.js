const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

const MOBILE_UNSUPPORTED_FEATURES = new Set([]);

// All teacher-portal-accessible features with labels (source of truth).
// Three roles share this table: teacher, coordinator, accountant.
const TEACHER_FEATURES = [
  { key: 'dashboard',                label: 'Dashboard',           group: 'General',      coordinator_default: true,  teacher_default: true,  accountant_default: true  },
  { key: 'student_list',              label: 'Student List',         group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_leave_request',     label: 'Student Leave Request',group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_subjects',        label: 'Subjects',            group: 'Academic',     coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'academic_subject_mapping', label: 'Subject Mapping',     group: 'Academic',     coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'academic_schedule',        label: 'Manage Schedule',     group: 'Academic',     coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'academic_schedule_report', label: 'Schedule Report',     group: 'Academic',     coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'academic_user_credential', label: 'User Credential',     group: 'Academic',     coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'attendance_dashboard',     label: 'Attendance Overview', group: 'Attendance',   coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'attendance_student',       label: 'Student Attendance',  group: 'Attendance',   coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'attendance_class',         label: 'Class Attendance',    group: 'Attendance',   coordinator_default: true,  teacher_default: true, accountant_default: false },
  { key: 'attendance_subject',       label: 'Subject Attendance',  group: 'Attendance',   coordinator_default: true,  teacher_default: true, accountant_default: false },
  { key: 'attendance_employee',      label: 'Employee Attendance', group: 'Attendance',   coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_dashboard',            label: 'Examination Dashboard', group: 'Examination', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'exam_schedule',            label: 'Exam Schedule',       group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_seat_plan',           label: 'Exam Seat Plan',      group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_mark_setup',          label: 'Mark Setup',          group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_marks_entry',         label: 'Marks Entry',         group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_tabulation',          label: 'Tabulation',          group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_marksheet',           label: 'Marksheet',           group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_division_grade',      label: 'Division & Grade',    group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_comment_setup',       label: 'Comment Setup',       group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_class_remarks',       label: 'Class Remarks',       group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_student_achievement', label: 'Student Achievement', group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_class_test',          label: 'Class Test',          group: 'Examination',  coordinator_default: true,  teacher_default: false, accountant_default: false },
  { key: 'exam_setup',               label: 'Exam Setup',          group: 'Examination',  coordinator_default: false, teacher_default: false, accountant_default: false },
  { key: 'exam_result_setup',        label: 'Result Setup',        group: 'Examination',  coordinator_default: false, teacher_default: false, accountant_default: false },

  // Fee & Billing — Accountant's domain. Coordinator/Teacher excluded by
  // default per the role design (fee-blind), can still be toggled on
  // per-school from the admin app-config UI if ever needed.
  { key: 'fee_setup',                label: 'Fee Setup',                 group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'fee_billing',              label: 'Billing',                   group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'fee_receipt_book',         label: 'Receipt Book',              group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'fee_ledger',               label: 'Fee Ledger / Statements',   group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'fee_returns',              label: 'Fee Returns',               group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'fee_reports',              label: 'Fee Reports',               group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },
  { key: 'student_list_billing',     label: 'Student List (billing)',    group: 'Fee & Billing', coordinator_default: false, teacher_default: false, accountant_default: true },

  // Communication — Messages/Feedback open to all three roles. Mailbox is
  // deliberately NOT listed here: it's a single shared institutional inbox
  // (operated as "Admin", see backend/routes/communication/mailbox.js) and
  // stays admin portal only — not offered as a per-role toggle at all.
  // Announcements is open to Teacher too, but scoped server-side to their
  // own classes only (see backend/routes/communication/announcements.js) —
  // unlike Coordinator/Admin, a Teacher can never announce institution-wide.
  { key: 'communication_messages',     label: 'Messages',      group: 'Communication', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'communication_announcements',label: 'Announcements', group: 'Communication', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'communication_feedback',     label: 'Feedback',      group: 'Communication', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_remarks',          label: 'Student Remarks',     group: 'Communication', coordinator_default: true, teacher_default: false, accountant_default: false },

  { key: 'employee_list',            label: 'Employee List',       group: 'System',       coordinator_default: true, teacher_default: false, accountant_default: false },

  { key: 'profile',                  label: 'Profile',             group: 'Settings',     coordinator_default: true,  teacher_default: true,  accountant_default: true  },
  { key: 'change_password',          label: 'Change Password',     group: 'Settings',     coordinator_default: true,  teacher_default: true,  accountant_default: true  },
];

const MOBILE_FEATURES = [
  { key: 'dashboard', label: 'Dashboard', group: 'Quick Access', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'academic_year', label: 'Switch Academic Year', group: 'Quick Access', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'student_list', label: 'My Students', group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_list_all', label: 'Student List', group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_leave_request', label: 'Student Leave Request', group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_remarks', label: 'Student Remarks', group: 'Student Management', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'student_quick_access', label: 'Student Quick Access', group: 'Quick Access', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'attendance_class', label: 'Class-wise Attendance', group: 'Attendance', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'attendance_subject', label: 'Subject-wise Attendance', group: 'Attendance', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'attendance_dashboard', label: 'Attendance Summary', group: 'Attendance', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'attendance_bulk_class', label: 'Bulk Class Attendance', group: 'Attendance', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'attendance_class_summary', label: 'Class-wise Attendance Summary', group: 'Attendance', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_timetable', label: 'Time Table', group: 'Academics', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_class_timetable', label: 'Class Routine', group: 'Academics', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_lesson_topic', label: 'Add Lesson/Topic', group: 'Academics', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_lesson_plan', label: 'Lesson Plan', group: 'Academics', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_syllabus_status', label: 'Syllabus Status', group: 'Academics', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'academic_schedule_report', label: 'Schedule Report', group: 'Academics', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'academic_user_credential', label: 'User Credential', group: 'Academics', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_schedule', label: 'Exam Schedule', group: 'Examination', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'exam_timetable', label: 'Exam Timetable', group: 'Examination', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'exam_marks_entry', label: 'Marks Entry', group: 'Examination', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_attendance', label: 'Exam Attendance', group: 'Examination', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_room_attendance', label: 'Room-wise Attendance', group: 'Examination', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_bulk_attendance', label: 'Bulk Exam Attendance', group: 'Examination', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_seat_plan', label: 'Exam Seat Plan', group: 'Examination', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_tabulation', label: 'Tabulations', group: 'Reports & Results', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_marksheet', label: 'Marksheet', group: 'Reports & Results', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'exam_class_remarks', label: 'Class Teacher Remarks', group: 'Reports & Results', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'communication_messages', label: 'Messages', group: 'Communication', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'employee_list', label: 'Employee List', group: 'Employee', coordinator_default: true, teacher_default: false, accountant_default: false },
  { key: 'about_us', label: 'About Us', group: 'Who We Are', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'staff_hierarchy', label: 'Staff Hierarchy', group: 'Who We Are', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'rules_regulations', label: 'Rules & Regulation', group: 'Who We Are', coordinator_default: true, teacher_default: true, accountant_default: false },
  { key: 'settings', label: 'Settings', group: 'Settings', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'date_format', label: 'Date Format', group: 'Settings', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'profile', label: 'Profile', group: 'Settings', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'change_password', label: 'Change Password', group: 'Settings', coordinator_default: true, teacher_default: true, accountant_default: true },
  { key: 'switch_academic_year', label: 'Switch Academic Year', group: 'Settings', coordinator_default: true, teacher_default: true, accountant_default: true },
];

const getFeatureCatalog = (platform) => platform === 'mobile' ? MOBILE_FEATURES : TEACHER_FEATURES;

const DEFAULT_KEY_BY_ROLE = {
  coordinator: 'coordinator_default',
  hod: 'coordinator_default',
  teacher: 'teacher_default',
  accountant: 'accountant_default',
};

// GET /api/app-config/version — check for latest mobile app version & Play Store update info
router.get('/version', async (req, res) => {
  try {
    let latestVersion = '1.0.5';
    let forceUpdate = false;
    let playStoreUrl = 'https://play.google.com/store/apps/details?id=com.suhanitechnologies.suhanischool';
    let releaseNotes = 'New features, improved performance, and bug fixes.';

    try {
      const [rows] = await db.query(
        "SELECT config_key, config_value FROM form_config WHERE config_key IN ('mobile_app_version', 'mobile_force_update', 'mobile_playstore_url', 'mobile_release_notes')"
      );
      rows.forEach(r => {
        if (r.config_key === 'mobile_app_version' && r.config_value) latestVersion = r.config_value;
        if (r.config_key === 'mobile_force_update') forceUpdate = r.config_value === '1' || r.config_value === 'true';
        if (r.config_key === 'mobile_playstore_url' && r.config_value) playStoreUrl = r.config_value;
        if (r.config_key === 'mobile_release_notes' && r.config_value) releaseNotes = r.config_value;
      });
    } catch (_) {}

    res.json({
      latestVersion,
      forceUpdate,
      playStoreUrl,
      releaseNotes,
    });
  } catch (err) {
    res.json({
      latestVersion: '1.0.5',
      forceUpdate: false,
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.suhanitechnologies.suhanischool',
      releaseNotes: 'Update available.',
    });
  }
});

// GET /api/app-config/teachers — get list of teachers (optionally filtered by is_coordinator)
// IMPORTANT: must be registered BEFORE /:role to avoid being captured as role='teachers'
router.get('/teachers', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const { is_coordinator } = req.query;
    let query = "SELECT id, first_name, last_name, code, is_coordinator FROM teachers WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive'))";
    const params = [];
    
    if (is_coordinator === '1') {
      query += ' AND is_coordinator = 1';
    } else if (is_coordinator === '0') {
      query += ' AND (is_coordinator IS NULL OR is_coordinator = 0)';
    }
    
    query += ' ORDER BY first_name, last_name';
    
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/app-config/features/list — get all features list (for admin UI)
router.get('/features/list', async (req, res) => {
  res.json(getFeatureCatalog(req.query.platform));
});

// GET /api/app-config/:role — get feature config for a role
router.get('/:role', async (req, res) => {
  try {
    const { role } = req.params;
    const platform = req.query.platform === 'mobile' ? 'mobile' : 'web';
    const [rows] = await db.query(
      'SELECT feature_key, is_enabled, web_enabled, mobile_enabled FROM app_config WHERE role = ?', [role]
    );

    // Build map from DB
    const dbMap = {};
    rows.forEach(r => {
      dbMap[r.feature_key] = {
        web: r.web_enabled === undefined ? r.is_enabled === 1 : r.web_enabled === 1,
        mobile: r.mobile_enabled === undefined ? r.is_enabled === 1 : r.mobile_enabled === 1,
      };
    });

    // Merge with defaults for any missing keys
    const defaultKey = DEFAULT_KEY_BY_ROLE[role] || 'teacher_default';
    const features = getFeatureCatalog(platform).map(f => ({
      key: f.key,
      label: f.label,
      group: f.group,
      is_enabled: dbMap[f.key]?.web ?? !!f[defaultKey],
      web_enabled: dbMap[f.key]?.web ?? !!f[defaultKey],
      mobile_enabled: MOBILE_UNSUPPORTED_FEATURES.has(f.key)
        ? false
        : (dbMap[f.key]?.mobile ?? !!f[defaultKey]),
      platform_supported: platform === 'mobile' ? !MOBILE_UNSUPPORTED_FEATURES.has(f.key) : true,
    }));

    res.json({ role, platform, features });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/app-config/:role — save feature config for a role
router.put('/:role', requireRole('admin', 'superadmin'), async (req, res) => {
  const { role } = req.params;
  const { features } = req.body; // [{ key, is_enabled, web_enabled, mobile_enabled }]

  if (!Array.isArray(features)) {
    return res.status(400).json({ error: 'features must be an array' });
  }

  try {
    for (const f of features) {
      await db.query(
        `INSERT INTO app_config (role, feature_key, is_enabled, web_enabled, mobile_enabled)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled), web_enabled = VALUES(web_enabled), mobile_enabled = VALUES(mobile_enabled)`,
        [role, f.key, f.web_enabled ?? f.is_enabled ? 1 : 0, f.web_enabled ?? f.is_enabled ? 1 : 0, MOBILE_UNSUPPORTED_FEATURES.has(f.key) ? 0 : (f.mobile_enabled ?? f.is_enabled ? 1 : 0)]
      );
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/app-config/user/:userId — get per-user feature config
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [rows] = await db.query(
      'SELECT feature_key, is_enabled FROM user_app_config WHERE user_id = ?',
      [userId]
    );

    // Build map from DB
    const dbMap = {};
    rows.forEach(r => { dbMap[r.feature_key] = r.is_enabled === 1; });

    // Merge with defaults from user's role
    const [[user]] = await db.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // For now, assume user has a role. We'll use teacher as default.
    const defaultKey = 'teacher_default';

    const features = TEACHER_FEATURES.map(f => ({
      key: f.key,
      label: f.label,
      group: f.group,
      is_enabled: dbMap.hasOwnProperty(f.key)
        ? dbMap[f.key]
        : !!f[defaultKey]
    }));

    res.json({ user_id: userId, features });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/app-config/user/:userId — save per-user feature config
router.put('/user/:userId', requireRole('admin', 'superadmin'), async (req, res) => {
  const { userId } = req.params;
  const { features } = req.body;

  if (!Array.isArray(features)) {
    return res.status(400).json({ error: 'features must be an array' });
  }

  try {
    for (const f of features) {
      await db.query(
        `INSERT INTO user_app_config (user_id, feature_key, is_enabled)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled)`,
        [userId, f.key, f.is_enabled ? 1 : 0]
      );
    }
    res.json({ message: 'User app config updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
