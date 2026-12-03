// backend/routes/teacher_portal.js
// All teacher-specific data endpoints — filtered to only what that teacher owns
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../../mysqlClient");

// Helper: get teacher_id from authenticated user
const getTeacherId = (req) => req.user?.teacher_id;

const REMARK_FOR_VALUES = ["merit", "demerit", "others"];
const clampPoints = (p) => {
  if (p === undefined || p === null || p === "") return null;
  const n = parseInt(p, 10);
  if (Number.isNaN(n)) return null;
  return Math.min(10, Math.max(1, n));
};

const REMARKS_UPLOAD_DIR = path.join(
  __dirname,
  "..",
  "..",
  "uploads",
  "student_remarks",
);
if (!fs.existsSync(REMARKS_UPLOAD_DIR))
  fs.mkdirSync(REMARKS_UPLOAD_DIR, { recursive: true });

const remarksStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, REMARKS_UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = `remark-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safe);
  },
});

const remarksUpload = multer({
  storage: remarksStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
});

async function ensureRemarksSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS student_remarks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        teacher_id INT NOT NULL,
        subject_id INT DEFAULT NULL,
        category VARCHAR(50) DEFAULT 'general',
        remark_for VARCHAR(20) NOT NULL DEFAULT 'others',
        points TINYINT UNSIGNED DEFAULT NULL,
        remark TEXT NOT NULL,
        attachment_url VARCHAR(500) DEFAULT NULL,
        attachment_name VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_student (student_id),
        INDEX idx_teacher (teacher_id),
        INDEX idx_subject (subject_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await db
      .query(
        `ALTER TABLE student_remarks ADD COLUMN subject_id INT DEFAULT NULL`,
      )
      .catch(() => {
        /* already exists */
      });
    await db
      .query(
        `ALTER TABLE student_remarks ADD COLUMN remark_for VARCHAR(20) NOT NULL DEFAULT 'others'`,
      )
      .catch(() => {
        /* already exists */
      });
    await db
      .query(
        `ALTER TABLE student_remarks ADD COLUMN points TINYINT UNSIGNED DEFAULT NULL`,
      )
      .catch(() => {
        /* already exists */
      });
    await db
      .query(
        `ALTER TABLE student_remarks ADD COLUMN attachment_url VARCHAR(500) DEFAULT NULL`,
      )
      .catch(() => {
        /* already exists */
      });
    await db
      .query(
        `ALTER TABLE student_remarks ADD COLUMN attachment_name VARCHAR(255) DEFAULT NULL`,
      )
      .catch(() => {
        /* already exists */
      });
  } catch (err) {
    console.error("Error ensuring student_remarks table:", err.message);
  }
}
ensureRemarksSchema();

async function ensureExamRemarksSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS student_exam_remarks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        exam_id INT NOT NULL,
        teacher_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(50) DEFAULT NULL,
        comment TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_student_exam (student_id, exam_id),
        INDEX idx_student (student_id),
        INDEX idx_exam (exam_id),
        INDEX idx_class_section (class_id, section_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err) {
    console.error("Error ensuring student_exam_remarks table:", err.message);
  }
}
ensureExamRemarksSchema();

async function ensureOnlineClassesSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS online_classes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        teacher_id INT NOT NULL,
        subject_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        topic VARCHAR(255) NOT NULL,
        description TEXT DEFAULT NULL,
        date DATE NOT NULL,
        start_time VARCHAR(20) NOT NULL,
        end_time VARCHAR(20) NOT NULL,
        duration INT DEFAULT 0,
        repeat_type VARCHAR(50) DEFAULT 'does-not-repeat',
        platform VARCHAR(100) DEFAULT 'school-virtual-classroom',
        meeting_id VARCHAR(100) DEFAULT NULL,
        meeting_password VARCHAR(100) DEFAULT NULL,
        meeting_link VARCHAR(500) DEFAULT NULL,
        allow_students_to_join TINYINT(1) DEFAULT 1,
        allow_students_before_teacher TINYINT(1) DEFAULT 0,
        join_before_duration INT DEFAULT 10,
        mute_students_on_entry TINYINT(1) DEFAULT 0,
        allow_student_chat TINYINT(1) DEFAULT 1,
        allow_screen_sharing TINYINT(1) DEFAULT 1,
        status ENUM('UPCOMING', 'LIVE', 'COMPLETED', 'CANCELLED') DEFAULT 'UPCOMING',
        academic_year VARCHAR(50) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_teacher (teacher_id),
        INDEX idx_class_section (class_id, section_id),
        INDEX idx_date (date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err) {
    console.error("Error ensuring online_classes table:", err.message);
  }
}
ensureOnlineClassesSchema();



// Verifies a teacher actually teaches `subject_id` to `class_id`/`section_id` —
// reuses the same class_schedule_entries/optionals source of truth as
// /my-subjects and /students. Returns true/false.
async function teacherTeachesSubject(tid, classId, sectionId, subjectId) {
  const [[match]] = await db.query(
    `
    SELECT 1 FROM (
      SELECT cs.class_id, cs.section_id, cse.subject_id
      FROM class_schedule_entries cse
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      WHERE cse.teacher_id = ?
      UNION ALL
      SELECT cs.class_id, cs.section_id, cso.subject_id
      FROM class_schedule_optionals cso
      JOIN class_schedule_entries cse ON cse.id = cso.entry_id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      WHERE cso.teacher_id = ?
    ) AS t
    WHERE t.class_id = ? AND (t.section_id = ? OR (t.section_id IS NULL AND ? IS NULL))
      AND t.subject_id = ?
    LIMIT 1
  `,
    [tid, tid, classId, sectionId || null, sectionId || null, subjectId],
  );
  return !!match;
}

// ── GET /api/teacher-portal/me ────────────────────────────────────────────────
// Full teacher profile
router.get("/me", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [[teacher]] = await db.query("SELECT * FROM teachers WHERE id = ?", [
      tid,
    ]);
    if (!teacher) return res.status(404).json({ error: "Teacher not found" });
    res.json(teacher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Backward-compatible alias for profile lookups from mobile/dashboard screens.
router.get("/profile", async (req, res) => {
  return router.handle({
    ...req,
    url: "/me",
    originalUrl: "/api/teacher-portal/profile",
    method: "GET",
  }, res);
});

// ── GET /api/teacher-portal/my-classes ───────────────────────────────────────
// Classes this teacher is assigned to (supports class_teacher_only filter)
router.get("/my-classes", async (req, res) => {
  const tid = getTeacherId(req);
  // Non-teacher accounts: return empty array instead of 403
  if (!tid) return res.json([]);

  const classTeacherOnly =
    req.query.class_teacher_only === "true" ||
    req.query.is_class_teacher === "true" ||
    req.query.role === "class_teacher";

  try {
    if (classTeacherOnly) {
      const [rows] = await db.query(
        `
        SELECT DISTINCT act.class_id, act.section_id,
               c.name AS class_name,
               s.name AS section_name
        FROM assign_class_teachers act
        JOIN classes c ON c.id = act.class_id
        LEFT JOIN sections s ON s.id = act.section_id
        WHERE act.teacher_id = ?
        ORDER BY c.name, s.name
      `,
        [tid],
      );
      return res.json(rows);
    }

    const [rows] = await db.query(
      `
      SELECT DISTINCT class_id, section_id, class_name, section_name
      FROM (
        SELECT act.class_id, act.section_id,
               c.name AS class_name,
               s.name AS section_name
        FROM assign_class_teachers act
        JOIN classes c ON c.id = act.class_id
        LEFT JOIN sections s ON s.id = act.section_id
        WHERE act.teacher_id = ?

        UNION ALL

        SELECT cs.class_id, cs.section_id,
               c.name AS class_name,
               s.name AS section_name
        FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        JOIN classes c ON c.id = cs.class_id
        LEFT JOIN sections s ON s.id = cs.section_id
        WHERE cse.teacher_id = ?

        UNION ALL

        SELECT cs.class_id, cs.section_id,
               c.name AS class_name,
               s.name AS section_name
        FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        JOIN classes c ON c.id = cs.class_id
        LEFT JOIN sections s ON s.id = cs.section_id
        WHERE cso.teacher_id = ?
      ) AS t
      ORDER BY class_name, section_name
    `,
      [tid, tid, tid],
    );
    res.json(rows);
  } catch (err) {
    console.error("my-classes error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-schedule ──────────────────────────────────────
// This teacher's timetable entries across all classes
router.get("/my-schedule", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [entries] = await db.query(
      `
      SELECT
        cse.day_name, cse.period_id,
        cp.period_no AS period_name, cp.start_time, cp.end_time,
        c.name AS class_name, s.name AS section_name,
        sub.subject_name AS subject
      FROM class_schedule_entries cse
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections s ON s.id = cs.section_id
      LEFT JOIN class_periods cp ON cp.id = cse.period_id
      LEFT JOIN subjects sub ON sub.id = cse.subject_id
      WHERE cse.teacher_id = ?
      ORDER BY FIELD(cse.day_name,'Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'),
               cse.period_id ASC
    `,
      [tid],
    );

    // Also check optional entries
    const [optionals] = await db.query(
      `
      SELECT
        cse.day_name, cse.period_id,
        cp.period_no AS period_name, cp.start_time, cp.end_time,
        c.name AS class_name, s.name AS section_name,
        sub.subject_name AS subject
      FROM class_schedule_optionals cso
      JOIN class_schedule_entries cse ON cse.id = cso.entry_id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections s ON s.id = cs.section_id
      LEFT JOIN class_periods cp ON cp.id = cse.period_id
      LEFT JOIN subjects sub ON sub.id = cso.subject_id
      WHERE cso.teacher_id = ?
    `,
      [tid],
    );

    res.json({ entries, optionals });
  } catch (err) {
    console.error("my-schedule error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-students ──────────────────────────────────────
// Students in classes this teacher is class teacher of
router.get("/my-students", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [classes] = await db.query(
      "SELECT class_id, section_id FROM assign_class_teachers WHERE teacher_id = ?",
      [tid],
    );
    if (classes.length === 0) return res.json([]);

    const conditions = classes
      .map((c) =>
        c.section_id
          ? `(s.class_id = ${db.escape(c.class_id)} AND s.section_id = ${db.escape(c.section_id)})`
          : `(s.class_id = ${db.escape(c.class_id)})`,
      )
      .join(" OR ");

    const [students] = await db.query(`
      SELECT s.id, s.first_name, s.last_name, s.roll_no, s.symbol_no, s.registration_no,
             s.gender, s.contact_no, s.photo,
             s.father_name, s.guardian_name, s.guardian_relation,
             c.name AS class_name, sec.name AS section_name
      FROM students s
      JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE (${conditions}) AND s.status = 'active'
      ORDER BY c.name, s.roll_no, s.first_name
    `);
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/today-schedule ───────────────────────────────────
// Today's periods for this teacher
router.get("/today-schedule", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const today = days[new Date().getDay()];

    const [entries] = await db.query(
      `
      SELECT
        cse.period_id, cp.period_no AS period_name,
        cp.start_time, cp.end_time,
        c.name AS class_name, s.name AS section_name,
        sub.subject_name AS subject
      FROM class_schedule_entries cse
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections s ON s.id = cs.section_id
      LEFT JOIN class_periods cp ON cp.id = cse.period_id
      LEFT JOIN subjects sub ON sub.id = cse.subject_id
      WHERE cse.teacher_id = ? AND cse.day_name = ?
      ORDER BY cse.period_id ASC
    `,
      [tid, today],
    );

    res.json({ day: today, entries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/stats ────────────────────────────────────────────
router.get("/stats", async (req, res) => {
  const tid = getTeacherId(req);
  // Non-teacher accounts: return zeroed stats instead of 403
  if (!tid) return res.json({ my_classes: 0, today_periods: 0, my_students: 0 });
  try {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const today = days[new Date().getDay()];

    // Count my assigned classes
    const [[classCount]] = await db.query(
      "SELECT COUNT(*) AS cnt FROM assign_class_teachers WHERE teacher_id = ?",
      [tid],
    );

    // Count today's periods
    const [[periodCount]] = await db.query(
      `SELECT COUNT(*) AS cnt FROM class_schedule_entries cse
       JOIN class_schedules cs ON cs.id = cse.schedule_id
       WHERE cse.teacher_id = ? AND cse.day_name = ?`,
      [tid, today],
    );

    // Count my students
    const [classes] = await db.query(
      "SELECT class_id, section_id FROM assign_class_teachers WHERE teacher_id = ?",
      [tid],
    );
    let studentCount = 0;
    if (classes.length > 0) {
      const conditions = classes
        .map((c) =>
          c.section_id
            ? `(class_id = ${db.escape(c.class_id)} AND section_id = ${db.escape(c.section_id)})`
            : `(class_id = ${db.escape(c.class_id)})`,
        )
        .join(" OR ");
      const [[sc]] = await db.query(
        `SELECT COUNT(*) AS cnt FROM students WHERE (${conditions}) AND status = 'active'`,
      );
      studentCount = sc.cnt;
    }

    res.json({
      my_classes: classCount.cnt,
      today_periods: periodCount.cnt,
      my_students: studentCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-teaching-classes ──────────────────────────────
// Classes/sections where this teacher teaches ANY subject (from class schedule)
router.get("/my-teaching-classes", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [rows] = await db.query(
      `
      SELECT DISTINCT cs.class_id, cs.section_id,
             c.name AS class_name, s.name AS section_name
      FROM class_schedule_entries cse
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections s ON s.id = cs.section_id
      WHERE cse.teacher_id = ?
      UNION
      SELECT DISTINCT cs.class_id, cs.section_id,
             c.name AS class_name, s.name AS section_name
      FROM class_schedule_optionals cso
      JOIN class_schedule_entries cse ON cse.id = cso.entry_id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections s ON s.id = cs.section_id
      WHERE cso.teacher_id = ?
      ORDER BY class_name, section_name
    `,
      [tid, tid],
    );
    res.json(rows);
  } catch (err) {
    console.error("my-teaching-classes error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-coordinator-classes ──────────────────────────────
router.get("/my-coordinator-classes", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [rows] = await db.query(
      `
      SELECT acs.class_id, acs.section_id,
             c.name AS class_name, s.name AS section_name
      FROM assign_coordinators ac
      JOIN assign_coordinator_sections acs ON ac.id = acs.coordinator_id
      JOIN classes c ON c.id = acs.class_id
      LEFT JOIN sections s ON s.id = acs.section_id
      WHERE ac.teacher_id = ?
      ORDER BY class_name, section_name
    `,
      [tid],
    );
    res.json(rows);
  } catch (err) {
    console.error("my-coordinator-classes error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-coordinator ──────────────────────────────────────
router.get("/my-coordinator", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    // Get the first class/section this teacher teaches, then find its coordinator.
    // In a real scenario they might teach multiple classes with different coordinators,
    // but we'll return the first one found or a list. Let's return a list of all unique coordinators for their classes.
    const [coordinators] = await db.query(
      `
      SELECT DISTINCT t.id, t.first_name, t.last_name, t.photo
      FROM (
        SELECT cs.class_id, cs.section_id FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cse.teacher_id = ?
        UNION
        SELECT cs.class_id, cs.section_id FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cso.teacher_id = ?
      ) AS my_classes
      JOIN assign_coordinator_sections acs ON acs.class_id = my_classes.class_id 
           AND (acs.section_id = my_classes.section_id OR acs.section_id IS NULL)
      JOIN assign_coordinators ac ON ac.id = acs.coordinator_id
      JOIN teachers t ON t.id = ac.teacher_id
    `,
      [tid, tid],
    );
    res.json(coordinators);
  } catch (err) {
    console.error("my-coordinator error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/coordinator-teachers ────────────────────────────────
// Teachers that teach in any of the classes/sections coordinated by this coordinator
router.get("/coordinator-teachers", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [teachers] = await db.query(
      `
      SELECT DISTINCT
        t.id,
        t.employee_code AS code,
        CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS name,
        COALESCE(t.perm_address, t.temp_address, '') AS address,
        t.designation,
        t.contact_no,
        u.id AS user_id,
        u.username,
        u.is_active,
        u.role,
        CASE WHEN ac2.teacher_id IS NOT NULL THEN 1 ELSE 0 END AS is_coordinator
      FROM assign_coordinators ac
      JOIN assign_coordinator_sections acs ON ac.id = acs.coordinator_id
      JOIN class_schedules cs ON cs.class_id = acs.class_id
        AND (acs.section_id IS NULL OR cs.section_id = acs.section_id)
      JOIN class_schedule_entries cse ON cse.schedule_id = cs.id
      JOIN teachers t ON t.id = cse.teacher_id
      LEFT JOIN users u ON u.teacher_id = t.id
      LEFT JOIN assign_coordinators ac2 ON ac2.teacher_id = t.id
      WHERE ac.teacher_id = ?
      ORDER BY t.first_name, t.last_name
    `,
      [tid],
    );
    res.json(teachers);
  } catch (err) {
    console.error("coordinator-teachers error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/students?class_id=&section_id= ───────────────────
// Students for a specific class/section (must be one teacher teaches)
router.get("/students", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  const { class_id, section_id } = req.query;
  if (!class_id) return res.status(400).json({ error: "class_id required" });

  try {
    // Verify teacher actually teaches this class/section
    const [[check]] = await db.query(
      `
      SELECT 1 FROM (
        SELECT act.class_id, act.section_id
        FROM assign_class_teachers act
        WHERE act.teacher_id = ?
        UNION ALL
        SELECT cs.class_id, cs.section_id
        FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cse.teacher_id = ?
        UNION ALL
        SELECT cs.class_id, cs.section_id
        FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cso.teacher_id = ?
      ) AS t
      WHERE t.class_id = ?
        AND (t.section_id = ? OR (t.section_id IS NULL AND ? IS NULL))
      LIMIT 1
    `,
      [tid, tid, tid, class_id, section_id || null, section_id || null],
    );

    // Check if they are a coordinator for this class
    let isCoordinator = false;
    if (!check && req.user?.role === "coordinator") {
      const [[coordCheck]] = await db.query(
        `
        SELECT 1 FROM assign_coordinators ac
        JOIN assign_coordinator_sections acs ON acs.coordinator_id = ac.id
        WHERE ac.teacher_id = ? AND acs.class_id = ? 
          AND (acs.section_id = ? OR acs.section_id IS NULL OR ? IS NULL)
        LIMIT 1
      `,
        [tid, class_id, section_id || null, section_id || null],
      );
      isCoordinator = !!coordCheck;
    }

    if (!check && !isCoordinator)
      return res
        .status(403)
        .json({ error: "You do not teach or coordinate this class" });

    const [students] = await db.query(
      `
      SELECT s.id, s.registration_no, s.first_name, s.last_name, s.roll_no, s.symbol_no, s.photo,
             s.father_name, s.gender, s.contact_no, s.father_contact, s.dob_bs, s.dob_ad,
             s.perm_address, COALESCE(s.perm_address, s.curr_address, s.guardian_address) AS current_address,
             c.name AS class_name, sec.name AS section_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.class_id = ?
        AND (s.section_id = ? OR (s.section_id IS NULL AND ? IS NULL))
        AND s.status = 'active'
    `,
      [class_id, section_id || null, section_id || null],
    );

    res.json(students);
  } catch (err) {
    console.error("students fetch error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/remarks?student_id= ──────────────────────────────
router.get("/remarks", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  const { student_id } = req.query;
  try {
    let sql = `
      SELECT sr.*,
             t.first_name AS teacher_first, t.last_name AS teacher_last,
             sub.subject_name,
             st.first_name AS student_first, st.last_name AS student_last, st.roll_no,
             c.name AS class_name, sec.name AS section_name, st.class_id, st.section_id
      FROM student_remarks sr
      LEFT JOIN teachers t ON t.id = sr.teacher_id
      LEFT JOIN subjects sub ON sub.id = sr.subject_id
      LEFT JOIN students st ON st.id = sr.student_id
      LEFT JOIN classes c ON c.id = st.class_id
      LEFT JOIN sections sec ON sec.id = st.section_id
      WHERE sr.teacher_id = ?
    `;
    const params = [tid];
    if (student_id) {
      sql += " AND sr.student_id = ?";
      params.push(student_id);
    }
    sql += " ORDER BY sr.created_at DESC";
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") return res.json([]);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/teacher-portal/remarks/upload ──────────────────────────────────
// Attachment for a remark — uploaded separately, the returned url is then
// sent along with the POST/PUT below.
router.post("/remarks/upload", remarksUpload.single("file"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const fileUrl = `/uploads/student_remarks/${req.file.filename}`;
    res.json({
      url: fileUrl,
      filename: req.file.originalname,
      size: req.file.size,
    });
  } catch (err) {
    console.error("[TeacherPortal] POST /remarks/upload error:", err);
    res.status(500).json({ error: "File upload failed" });
  }
});

// ── POST /api/teacher-portal/remarks ──────────────────────────────────────────
// A teacher may only remark on a student who is in one of their own
// class-sections, and must tag the remark with a subject they actually
// teach that student — enforced server-side, not just hidden in the UI.
router.post("/remarks", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  const {
    student_id,
    remark,
    category,
    subject_id,
    remark_for,
    points,
    attachment_url,
    attachment_name,
  } = req.body;
  if (!student_id || !remark)
    return res.status(400).json({ error: "student_id and remark required" });
  if (!subject_id)
    return res.status(400).json({
      error: "subject_id is required — pick the subject this remark relates to",
    });
  if (remark_for && !REMARK_FOR_VALUES.includes(remark_for)) {
    return res.status(400).json({
      error: `remark_for must be one of: ${REMARK_FOR_VALUES.join(", ")}`,
    });
  }

  try {
    const [[student]] = await db.query(
      "SELECT class_id, section_id FROM students WHERE id = ?",
      [student_id],
    );
    if (!student) return res.status(404).json({ error: "Student not found" });

    const allowed = await teacherTeachesSubject(
      tid,
      student.class_id,
      student.section_id,
      subject_id,
    );
    if (!allowed) {
      return res.status(403).json({
        error: "You do not teach this subject to this student's class",
      });
    }

    const [result] = await db.query(
      `INSERT INTO student_remarks
        (student_id, teacher_id, remark, category, subject_id, remark_for, points, attachment_url, attachment_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student_id,
        tid,
        remark,
        category || "general",
        subject_id,
        remark_for || "others",
        clampPoints(points),
        attachment_url || null,
        attachment_name || null,
      ],
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/teacher-portal/remarks/:id ───────────────────────────────────────
router.put("/remarks/:id", async (req, res) => {
  const tid = getTeacherId(req);
  const {
    remark,
    category,
    subject_id,
    remark_for,
    points,
    attachment_url,
    attachment_name,
  } = req.body;
  if (remark_for && !REMARK_FOR_VALUES.includes(remark_for)) {
    return res.status(400).json({
      error: `remark_for must be one of: ${REMARK_FOR_VALUES.join(", ")}`,
    });
  }
  try {
    const [[existing]] = await db.query(
      "SELECT student_id, subject_id FROM student_remarks WHERE id = ? AND teacher_id = ?",
      [req.params.id, tid],
    );
    if (!existing) return res.status(404).json({ error: "Remark not found" });

    const nextSubjectId = subject_id || existing.subject_id;
    if (subject_id && subject_id !== existing.subject_id) {
      const [[student]] = await db.query(
        "SELECT class_id, section_id FROM students WHERE id = ?",
        [existing.student_id],
      );
      const allowed =
        student &&
        (await teacherTeachesSubject(
          tid,
          student.class_id,
          student.section_id,
          subject_id,
        ));
      if (!allowed)
        return res.status(403).json({
          error: "You do not teach this subject to this student's class",
        });
    }

    await db.query(
      `UPDATE student_remarks
       SET remark = ?, category = ?, subject_id = ?, remark_for = ?, points = ?, attachment_url = ?, attachment_name = ?
       WHERE id = ? AND teacher_id = ?`,
      [
        remark,
        category || "general",
        nextSubjectId,
        remark_for || "others",
        clampPoints(points),
        attachment_url || null,
        attachment_name || null,
        req.params.id,
        tid,
      ],
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/teacher-portal/remarks/:id ────────────────────────────────────
router.delete("/remarks/:id", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  try {
    const [result] = await db.query(
      "DELETE FROM student_remarks WHERE id = ? AND teacher_id = ?",
      [req.params.id, tid],
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Remark not found or not owned by you" });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/exam-remarks ──────────────────────────────────────
router.get("/exam-remarks", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  const { class_id, exam_id, section_id, academic_year } = req.query;
  if (!class_id || !exam_id) {
    return res.status(400).json({ error: "class_id and exam_id are required" });
  }
  try {
    let sql = `
      SELECT student_id, comment FROM student_exam_remarks
      WHERE class_id = ? AND exam_id = ?
    `;
    const params = [class_id, exam_id];
    if (section_id && section_id !== "null") {
      sql += " AND (section_id = ? OR section_id IS NULL)";
      params.push(section_id);
    }
    if (academic_year) {
      sql += " AND academic_year = ?";
      params.push(academic_year);
    }
    const [rows] = await db.query(sql, params);
    // Return as a key-value map for easier lookup in frontend: { [student_id]: comment }
    const remarksMap = {};
    rows.forEach(r => {
      remarksMap[r.student_id] = r.comment;
    });
    res.json(remarksMap);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/teacher-portal/exam-remarks ─────────────────────────────────────
router.post("/exam-remarks", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });
  const { exam_id, class_id, section_id, academic_year, remarks } = req.body;
  if (!exam_id || !class_id || !Array.isArray(remarks)) {
    return res.status(400).json({ error: "exam_id, class_id and remarks array are required" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const r of remarks) {
      await conn.query(
        `INSERT INTO student_exam_remarks
          (student_id, exam_id, teacher_id, class_id, section_id, academic_year, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           teacher_id = VALUES(teacher_id),
           comment = VALUES(comment),
           updated_at = CURRENT_TIMESTAMP`,
        [
          r.student_id,
          exam_id,
          tid,
          class_id,
          section_id || null,
          academic_year || null,
          r.comment || ""
        ]
      );
    }
    await conn.commit();
    conn.release();
    res.json({ success: true, message: "Exam remarks saved successfully" });
  } catch (err) {
    await conn.rollback();
    conn.release();
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/my-subjects ────────────────────────────────────────
// Subjects taught by the logged-in teacher for a specific class/section
router.get("/my-subjects", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { class_id, section_id } = req.query;
  if (!class_id) return res.status(400).json({ error: "class_id required" });

  try {
    const [subjects] = await db.query(
      `
      SELECT DISTINCT sub.id, sub.subject_name
      FROM subjects sub
      JOIN class_schedule_entries cse ON cse.subject_id = sub.id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      WHERE cse.teacher_id = ? AND cs.class_id = ? AND (cs.section_id = ? OR (cs.section_id IS NULL AND ? IS NULL))
      UNION
      SELECT DISTINCT sub.id, sub.subject_name
      FROM subjects sub
      JOIN class_schedule_optionals cso ON cso.subject_id = sub.id
      JOIN class_schedule_entries cse ON cse.id = cso.entry_id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      WHERE cso.teacher_id = ? AND cs.class_id = ? AND (cs.section_id = ? OR (cs.section_id IS NULL AND ? IS NULL))
      ORDER BY subject_name
    `,
      [
        tid,
        class_id,
        section_id || null,
        section_id || null,
        tid,
        class_id,
        section_id || null,
        section_id || null,
      ],
    );
    res.json(subjects);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/class-subjects ─────────────────────────────────────
// All subjects assigned to a class/section, accessible only if the teacher is the Class Teacher
// ── GET /api/teacher-portal/tabulation-access ────────────────────────────────
// Enforces the Teacher-role rule for viewing tabulation: a plain teacher may
// only see it for a section where they're the assigned class-teacher, AND
// only once the coordinator has published results for that exam.
// Coordinator/admin/accountant are always allowed (they're not restricted by
// this rule — see the Teacher vs Coordinator role design).
// The frontend (TeacherTabulationPage) should call this BEFORE fetching/
// rendering any marks data, and hide the page entirely on { allowed: false }
// rather than showing a locked/greyed view.
router.get("/tabulation-access", async (req, res) => {
  const { exam_type_id, class_id, section_id, platform } = req.query;
  const role = req.user?.role;
  const isMobile = platform === "mobile" || req.headers["x-platform"] === "mobile";

  try {
    // On mobile app, marksheet and tabulation are strictly restricted until marks are published
    if (isMobile && exam_type_id) {
      const [[exam]] = await db.query(
        "SELECT is_marks_published FROM exam_types WHERE id = ?",
        [exam_type_id],
      );
      if (!exam || (exam.is_marks_published !== 1 && exam.is_marks_published !== true)) {
        return res.json({ allowed: false, reason: "not_published" });
      }
    }

    if (role !== "teacher") {
      // Coordinator/admin/accountant: not restricted by class teacher assignment rule
      return res.json({ allowed: true });
    }

  const tid = getTeacherId(req);
  if (!tid)
    return res
      .status(403)
      .json({ allowed: false, reason: "Not a teacher account" });

    let classTeacherOf = null;
    if (class_id) {
      const [[assignment]] = await db.query(
        `SELECT id, class_id, section_id FROM assign_class_teachers
           WHERE teacher_id = ? AND class_id = ?
           AND (section_id = ? OR (section_id IS NULL AND ? IS NULL))`,
        [tid, class_id, section_id || null, section_id || null],
      );
      classTeacherOf = assignment || null;
    } else {
      // No class specified — just report whether they're a class-teacher of ANY section.
      const [[any]] = await db.query(
        "SELECT id FROM assign_class_teachers WHERE teacher_id = ? LIMIT 1",
        [tid],
      );
      classTeacherOf = any || null;
    }

    if (!classTeacherOf) {
      return res.json({ allowed: false, reason: "not_class_teacher" });
    }

    if (exam_type_id) {
      const [[exam]] = await db.query(
        "SELECT is_marks_published FROM exam_types WHERE id = ?",
        [exam_type_id],
      );
      if (!exam || exam.is_marks_published !== 1) {
        return res.json({ allowed: false, reason: "not_published" });
      }
    }

    return res.json({ allowed: true });
  } catch (err) {
    res.status(500).json({ allowed: false, error: err.message });
  }
});

router.get("/class-subjects", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { class_id, section_id } = req.query;
  if (!class_id) return res.status(400).json({ error: "class_id required" });

  try {
    const sectionValue =
      section_id && section_id !== "null" && section_id !== "undefined"
        ? section_id
        : null;

    const [subjects] = await db.query(
      `
      SELECT DISTINCT s.id, s.subject_name
      FROM (
        SELECT cse.subject_id AS subject_id
        FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cse.teacher_id = ?
          AND cs.class_id = ?
          AND (cs.section_id = ? OR ? IS NULL OR cs.section_id IS NULL)

        UNION ALL

        SELECT cso.subject_id AS subject_id
        FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cso.teacher_id = ?
          AND cs.class_id = ?
          AND (cs.section_id = ? OR ? IS NULL OR cs.section_id IS NULL)
      ) AS t
      JOIN subjects s ON s.id = t.subject_id
      WHERE t.subject_id IS NOT NULL
      GROUP BY s.id, s.subject_name
      ORDER BY s.subject_name
    `,
      [
        tid,
        class_id,
        sectionValue,
        sectionValue,
        tid,
        class_id,
        sectionValue,
        sectionValue,
      ],
    );

    if (subjects.length === 0) {
      // If no schedule entries exist yet for this teacher, check if they are the assigned class teacher
      const [[ctCheck]] = await db.query(
        "SELECT 1 FROM assign_class_teachers WHERE teacher_id = ? AND class_id = ? LIMIT 1",
        [tid, class_id],
      );
      if (ctCheck) {
        const [mappedSubjects] = await db.query(
          `SELECT DISTINCT s.id, s.subject_name
           FROM subjects s
           JOIN subject_mappings sm ON sm.subject_name = s.subject_name
           JOIN classes c ON c.name = sm.class_name
           WHERE c.id = ?
           ORDER BY s.subject_name`,
          [class_id],
        );
        if (mappedSubjects.length > 0) {
          return res.json(mappedSubjects);
        }
        const [allSubjects] = await db.query(
          "SELECT id, subject_name FROM subjects ORDER BY subject_name",
        );
        return res.json(allSubjects);
      }
    }

    res.json(subjects);
  } catch (err) {
    console.error("class-subjects error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── Ensure student_leave_requests table exists ────────────────────────────────
async function ensureLeaveRequestsSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS student_leave_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        teacher_id INT NOT NULL,
        from_date DATE NOT NULL,
        to_date DATE NOT NULL,
        reason TEXT NOT NULL,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_student (student_id),
        INDEX idx_teacher (teacher_id),
        INDEX idx_status (status),
        FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
        FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } catch (err) {
    console.error("Error ensuring student_leave_requests table:", err.message);
  }
}
ensureLeaveRequestsSchema();

// ── GET /api/teacher-portal/student-leave-requests ──────────────────────────
// Fetch leave requests for students in classes this teacher is class teacher of
router.get("/student-leave-requests", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { fromDate, toDate } = req.query;

  try {
    // Get all classes this teacher is class teacher of
    const [classes] = await db.query(
      "SELECT class_id, section_id FROM assign_class_teachers WHERE teacher_id = ?",
      [tid],
    );

    if (classes.length === 0) return res.json([]);

    // Build OR conditions for all classes
    const classConditions = classes
      .map((c) =>
        c.section_id
          ? `(s.class_id = ${db.escape(c.class_id)} AND s.section_id = ${db.escape(c.section_id)})`
          : `(s.class_id = ${db.escape(c.class_id)})`,
      )
      .join(" OR ");

    // Build date filter
    let dateFilter = "";
    const params = [];
    if (fromDate) {
      dateFilter += " AND slr.from_date >= ?";
      params.push(fromDate);
    }
    if (toDate) {
      dateFilter += " AND slr.to_date <= ?";
      params.push(toDate);
    }

    const query = `
      SELECT 
        slr.id,
        s.symbol_no AS studentId,
        CONCAT(s.first_name, ' ', s.last_name) AS studentName,
        c.name AS class,
        sec.name AS section,
        s.roll_no AS rollNo,
        DATE_FORMAT(slr.from_date, '%Y-%m-%d') AS fromDate,
        DATE_FORMAT(slr.to_date, '%Y-%m-%d') AS toDate,
        slr.reason,
        slr.status,
        DATE_FORMAT(slr.created_at, '%Y-%m-%d') AS requestDate
      FROM student_leave_requests slr
      JOIN students s ON s.id = slr.student_id
      JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE (${classConditions}) AND s.status = 'active'
      ${dateFilter}
      ORDER BY slr.created_at DESC
    `;

    const [requests] = await db.query(query, params);
    res.json(requests);
  } catch (err) {
    console.error("Error fetching leave requests:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/teacher-portal/student-leave-requests/:id/approve ──────────────
// Approve a leave request
router.post("/student-leave-requests/:id/approve", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { id } = req.params;

  try {
    // Verify the request belongs to a student in this teacher's class
    const [[request]] = await db.query(
      `
      SELECT slr.*, s.class_id, s.section_id
      FROM student_leave_requests slr
      JOIN students s ON s.id = slr.student_id
      WHERE slr.id = ?
    `,
      [id],
    );

    if (!request) {
      return res.status(404).json({ error: "Leave request not found" });
    }

    // Verify class teacher
    const [[isClassTeacher]] = await db.query(
      `
      SELECT 1 FROM assign_class_teachers 
      WHERE teacher_id = ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL))
    `,
      [tid, request.class_id, request.section_id || null, request.section_id || null],
    );

    if (!isClassTeacher) {
      return res.status(403).json({
        error: "You are not authorized to approve this request",
      });
    }

    // Update status
    await db.query(
      "UPDATE student_leave_requests SET status = 'approved', updated_at = NOW() WHERE id = ?",
      [id],
    );

    res.json({ success: true, message: "Leave request approved" });
  } catch (err) {
    console.error("Error approving leave request:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/teacher-portal/student-leave-requests/:id/reject ───────────────
// Reject a leave request
router.post("/student-leave-requests/:id/reject", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { id } = req.params;

  try {
    // Verify the request belongs to a student in this teacher's class
    const [[request]] = await db.query(
      `
      SELECT slr.*, s.class_id, s.section_id
      FROM student_leave_requests slr
      JOIN students s ON s.id = slr.student_id
      WHERE slr.id = ?
    `,
      [id],
    );

    if (!request) {
      return res.status(404).json({ error: "Leave request not found" });
    }

    // Verify class teacher
    const [[isClassTeacher]] = await db.query(
      `
      SELECT 1 FROM assign_class_teachers 
      WHERE teacher_id = ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL))
    `,
      [tid, request.class_id, request.section_id || null, request.section_id || null],
    );

    if (!isClassTeacher) {
      return res.status(403).json({
        error: "You are not authorized to reject this request",
      });
    }

    // Update status
    await db.query(
      "UPDATE student_leave_requests SET status = 'rejected', updated_at = NOW() WHERE id = ?",
      [id],
    );

    res.json({ success: true, message: "Leave request rejected" });
  } catch (err) {
    console.error("Error rejecting leave request:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/teacher-portal/online-classes ────────────────────────────────────
router.get("/online-classes", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { academic_year, class_id, section_id, status } = req.query;

  try {
    let sql = `
      SELECT oc.*,
             sub.subject_name AS subject,
             c.name AS class_name,
             sec.name AS section_name,
             (SELECT COUNT(*) FROM students st WHERE st.class_id = oc.class_id AND (st.section_id = oc.section_id OR oc.section_id IS NULL) AND st.status = 'active') AS student_count
      FROM online_classes oc
      LEFT JOIN subjects sub ON sub.id = oc.subject_id
      LEFT JOIN classes c ON c.id = oc.class_id
      LEFT JOIN sections sec ON sec.id = oc.section_id
      WHERE oc.teacher_id = ?
    `;
    const params = [tid];

    if (academic_year) {
      sql += " AND (oc.academic_year = ? OR oc.academic_year IS NULL)";
      params.push(academic_year);
    }
    if (class_id) {
      sql += " AND oc.class_id = ?";
      params.push(class_id);
    }
    if (section_id) {
      sql += " AND (oc.section_id = ? OR (oc.section_id IS NULL AND ? IS NULL))";
      params.push(section_id, section_id);
    }
    if (status) {
      sql += " AND oc.status = ?";
      params.push(status);
    }

    sql += " ORDER BY oc.date DESC, oc.start_time DESC";

    const [rows] = await db.query(sql, params);

    // Auto-update status for display. Use UTC-safe date parsing so stored YYYY-MM-DD values
    // are not shifted by the server/browser timezone when compared to the current date.
    const normalizeDateKey = (value) => {
      if (!value || typeof value !== "string") return "";
      const [year, month, day] = value.split("-").map(Number);
      if (!year || !month || !day) return "";
      return new Date(Date.UTC(year, month - 1, day)).toISOString().split("T")[0];
    };

    // Use Nepal Standard Time (UTC+5:45) for the "today" reference so that
    // online-class live status is correct for the school's local date.
    const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
    const nowNPT = new Date(Date.now() + NEPAL_OFFSET_MS);
    const today = nowNPT.toISOString().split("T")[0]; // already offset-adjusted
    const currentMinutes = nowNPT.getUTCHours() * 60 + nowNPT.getUTCMinutes();

    const formatted = rows.map((r) => {
      let liveStatus = r.status;
      if (r.status !== "CANCELLED") {
        const classDate = r.date ? normalizeDateKey(r.date) : "";
        if (classDate === today) {
          const [sh, sm] = (r.start_time || "00:00").split(":").map(Number);
          const [eh, em] = (r.end_time || "23:59").split(":").map(Number);
          const startM = (sh || 0) * 60 + (sm || 0);
          const endM = (eh || 0) * 60 + (em || 0);

          if (currentMinutes >= startM && currentMinutes <= endM) {
            liveStatus = "LIVE";
          } else if (currentMinutes > endM) {
            liveStatus = "COMPLETED";
          } else {
            liveStatus = "UPCOMING";
          }
        } else if (classDate < today) {
          liveStatus = "COMPLETED";
        } else {
          liveStatus = "UPCOMING";
        }
      }

      return {
        id: r.id,
        online_class_id: r.id,
        teacher_id: r.teacher_id,
        subject_id: r.subject_id,
        subject: r.subject || "Subject",
        subject_name: r.subject || "Subject",
        topic: r.topic,
        description: r.description || "",
        class_id: r.class_id,
        class_name: r.class_name || "",
        section_id: r.section_id,
        section_name: r.section_name || "",
        date: r.date ? new Date(r.date).toISOString().split("T")[0] : "",
        start_time: r.start_time,
        end_time: r.end_time,
        duration: r.duration || 0,
        student_count: r.student_count || 0,
        repeat_type: r.repeat_type || "does-not-repeat",
        platform: r.platform || "School Virtual Classroom",
        meeting_id: r.meeting_id || "",
        meeting_password: r.meeting_password || "",
        meeting_link: r.meeting_link || "",
        allow_students_to_join: !!r.allow_students_to_join,
        allow_students_before_teacher: !!r.allow_students_before_teacher,
        join_before_duration: r.join_before_duration || 10,
        mute_students_on_entry: !!r.mute_students_on_entry,
        allow_student_chat: !!r.allow_student_chat,
        allow_screen_sharing: !!r.allow_screen_sharing,
        status: liveStatus,
        academic_year: r.academic_year,
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error("Error fetching online classes:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/teacher-portal/online-classes ───────────────────────────────────
router.post("/online-classes", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const {
    subject_id,
    class_id,
    section_id,
    topic,
    description,
    date,
    start_time,
    end_time,
    repeat,
    platform,
    allow_students_to_join,
    allow_students_before_teacher,
    join_before_duration,
    mute_students_on_entry,
    allow_student_chat,
    allow_screen_sharing,
    academic_year,
  } = req.body;

  if (!subject_id || !class_id || !topic || !date || !start_time || !end_time) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    let duration = 0;
    try {
      const [sh, sm] = start_time.split(":").map(Number);
      const [eh, em] = end_time.split(":").map(Number);
      const diff = (eh * 60 + em) - (sh * 60 + sm);
      duration = diff > 0 ? diff : 0;
    } catch {
      duration = 60;
    }

    const randomMeetingId = `${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}`;
    const randomPassword = Math.random().toString(36).substring(2, 8);
    const roomSlug = `SchoolClass-${class_id}-${section_id || 'all'}-${topic.replace(/[^a-zA-Z0-9]/g, '').substring(0, 15)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const meetingLink = `https://meet.jit.si/${roomSlug}`;

    const [result] = await db.query(
      `INSERT INTO online_classes
        (teacher_id, subject_id, class_id, section_id, topic, description, date, start_time, end_time, duration, repeat_type, platform, meeting_id, meeting_password, meeting_link, allow_students_to_join, allow_students_before_teacher, join_before_duration, mute_students_on_entry, allow_student_chat, allow_screen_sharing, status, academic_year)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING', ?)`,
      [
        tid,
        subject_id,
        class_id,
        section_id || null,
        topic,
        description || "",
        date,
        start_time,
        end_time,
        duration,
        repeat || "does-not-repeat",
        platform || "School Virtual Classroom",
        randomMeetingId,
        randomPassword,
        meetingLink,
        allow_students_to_join !== false ? 1 : 0,
        allow_students_before_teacher ? 1 : 0,
        join_before_duration || 10,
        mute_students_on_entry ? 1 : 0,
        allow_student_chat !== false ? 1 : 0,
        allow_screen_sharing !== false ? 1 : 0,
        academic_year || null,
      ]
    );

    res.json({ success: true, id: result.insertId, meeting_id: randomMeetingId, meeting_link: meetingLink });
  } catch (err) {
    console.error("Error creating online class:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/teacher-portal/online-classes/:id ────────────────────────────────
router.put("/online-classes/:id", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { id } = req.params;
  const { status, topic, description, date, start_time, end_time } = req.body;

  try {
    const [[existing]] = await db.query(
      "SELECT id FROM online_classes WHERE id = ? AND teacher_id = ?",
      [id, tid]
    );
    if (!existing) return res.status(404).json({ error: "Online class not found" });

    const updates = [];
    const params = [];

    if (status) {
      updates.push("status = ?");
      params.push(status);
    }
    if (topic) {
      updates.push("topic = ?");
      params.push(topic);
    }
    if (description !== undefined) {
      updates.push("description = ?");
      params.push(description);
    }
    if (date) {
      updates.push("date = ?");
      params.push(date);
    }
    if (start_time) {
      updates.push("start_time = ?");
      params.push(start_time);
    }
    if (end_time) {
      updates.push("end_time = ?");
      params.push(end_time);
    }

    if (updates.length > 0) {
      params.push(id, tid);
      await db.query(
        `UPDATE online_classes SET ${updates.join(", ")}, updated_at = NOW() WHERE id = ? AND teacher_id = ?`,
        params
      );
    }

    res.json({ success: true, message: "Online class updated successfully" });
  } catch (err) {
    console.error("Error updating online class:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/teacher-portal/online-classes/:id ─────────────────────────────
router.delete("/online-classes/:id", async (req, res) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: "Not a teacher account" });

  const { id } = req.params;

  try {
    const [result] = await db.query(
      "DELETE FROM online_classes WHERE id = ? AND teacher_id = ?",
      [id, tid]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Online class not found" });
    }
    res.json({ success: true, message: "Online class deleted successfully" });
  } catch (err) {
    console.error("Error deleting online class:", err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

