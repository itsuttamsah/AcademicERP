// backend/routes/attendance.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// Ensure tables exist on startup
(async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS student_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_student_date (student_id, attendance_date, academic_year)
      )
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS subject_student_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        subject_id INT NOT NULL,
        teacher_id INT NOT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_subject_attendance (student_id, subject_id, attendance_date, academic_year),
        KEY idx_class_subject_date (class_id, subject_id, attendance_date),
        KEY idx_teacher_subject_date (teacher_id, subject_id, attendance_date)
      )
    `);
  } catch (_) {}
})();
// NOTE: db (../../mysqlClient) is the shared connection pool for this module.

// Ensure tables exist on startup
(async () => {
  try {
    const conn = await db.getConnection();
    await conn.query(`
      CREATE TABLE IF NOT EXISTS student_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_student_date (student_id, attendance_date, academic_year)
      )
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS subject_student_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        subject_id INT NOT NULL,
        teacher_id INT NOT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_subject_attendance (student_id, subject_id, attendance_date, academic_year),
        KEY idx_class_subject_date (class_id, subject_id, attendance_date),
        KEY idx_teacher_subject_date (teacher_id, subject_id, attendance_date)
      )
    `);
    conn.release();
    console.log('✅ Tables "student_attendance" and "subject_student_attendance" ready');
  } catch (err) {
    console.error('❌ Failed to ensure attendance tables:', err);
  }
})();

// ── POST /api/attendance/student ─────────────────────────────────────────────
// Upsert attendance records (INSERT or UPDATE on duplicate)
// Optional: subject_id for subject-wise attendance, teacher_id for subject tracking
router.post('/student', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  const { class_id, section_id, date, academic_year, subject_id, teacher_id, records } = req.body;

  console.log('📍 POST /student - Received:', { class_id, section_id, date, subject_id, teacher_id, recordCount: records?.length });

  if (!class_id || !date || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'class_id, date, and records[] are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    if (subject_id && teacher_id) {
      for (const r of records) {
        const query = `INSERT INTO subject_student_attendance
            (student_id, class_id, section_id, subject_id, teacher_id, academic_year, attendance_date, status, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            status = VALUES(status),
            remarks = VALUES(remarks),
            updated_at = CURRENT_TIMESTAMP`;
        const values = [
          r.student_id,
          class_id,
          section_id || null,
          subject_id,
          teacher_id,
          academic_year || null,
          date,
          r.status || 'P',
          r.remarks || '',
        ];
        await conn.query(query, values);
      }
    } else {
      for (const r of records) {
        await conn.query(
          `INSERT INTO student_attendance
            (student_id, class_id, section_id, academic_year, attendance_date, status, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            status = VALUES(status),
            remarks = VALUES(remarks),
            updated_at = CURRENT_TIMESTAMP`,
          [
            r.student_id,
            class_id,
            section_id || null,
            academic_year || null,
            date,
            r.status || 'P',
            r.remarks || '',
          ]
        );
      }
    }
    await conn.commit();
    res.json({ success: true, message: 'Attendance saved successfully' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// ── GET /api/attendance/student/monthly-summary ───────────────────────────────
// Aggregates P / A / L counts from the daily student_attendance table
// Returns { student_id: { month_no: { present_days, absent_days, leave_days, total_days } } }
// Optional: subject_id for subject-wise monthly summary
router.get('/student/monthly-summary', async (req, res, next) => {
  const { class_id, section_id, month, academic_year, subject_id } = req.query;
  if (!class_id || !month) return res.status(400).json({ error: 'class_id and month are required' });

  const upToMonth = parseInt(month, 10);
  try {
    const monthPadded = String(upToMonth).padStart(2, '0');
    
    let table, query, params, conditions;
    
    if (subject_id) {
      // Subject-wise attendance summary
      table = 'subject_student_attendance';
      conditions = ['class_id = ?', `subject_id = ?`];
      params = [class_id, subject_id];
    } else {
      // Class-wise attendance summary
      table = 'student_attendance';
      conditions = ['class_id = ?'];
      params = [class_id];
    }
    
    if (section_id) { conditions.push('section_id = ?'); params.push(section_id); }
    if (academic_year) { conditions.push('academic_year = ?'); params.push(academic_year); }
    conditions.push(`SUBSTRING(attendance_date, 6, 2) = '${monthPadded}'`);

    const [rows] = await db.query(
      `SELECT
         student_id,
         CAST(SUBSTRING(attendance_date, 6, 2) AS UNSIGNED) AS month_no,
         SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) AS present_days,
         SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) AS absent_days,
         SUM(CASE WHEN status = 'L' THEN 1 ELSE 0 END) AS leave_days,
         COUNT(*) AS total_days
       FROM ${table}
       WHERE ${conditions.join(' AND ')}
       GROUP BY student_id, month_no`,
      params
    );

    // Reshape → { student_id: { month_no: { present_days, absent_days, leave_days, total_days } } }
    const map = {};
    rows.forEach(({ student_id, month_no, present_days, absent_days, leave_days, total_days }) => {
      if (!map[student_id]) map[student_id] = {};
      map[student_id][month_no] = { present_days, absent_days, leave_days, total_days };
    });
    res.json(map);
  } catch (err) {
    next(err);
  }
});

// ── POST /api/attendance/student/monthly-summary ──────────────────────────────
router.post('/student/monthly-summary', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { class_id, section_id, academic_year, records } = req.body;
  if (!class_id || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'class_id and records[] are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const r of records) {
      await conn.query(
        `INSERT INTO student_monthly_attendance
           (student_id, class_id, section_id, academic_year, month_no, present_days, absent_days, leave_days)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           present_days = VALUES(present_days),
           absent_days  = VALUES(absent_days),
           leave_days   = VALUES(leave_days),
           updated_at   = CURRENT_TIMESTAMP`,
        [
          r.student_id, class_id, section_id || null, academic_year || null,
          r.month_no, r.present_days || 0, r.absent_days || 0, r.leave_days || 0,
        ]
      );
    }
    await conn.commit();
    res.json({ success: true, message: 'Monthly attendance saved' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// ── GET /api/attendance/bulk-class ───────────────────────────────────────────
// Returns all class/section combinations with student counts + saved present for a date
router.get('/bulk-class', async (req, res, next) => {
  const { date, academic_year } = req.query;
  if (!date) return res.status(400).json({ error: 'date is required' });

  try {
    // All classes/sections that have students, with their counts
    const [rows] = await db.query(`
      SELECT
        c.id          AS class_id,
        c.name        AS class_name,
        s.id          AS section_id,
        s.name        AS section_name,
        COUNT(st.id)  AS total_students
      FROM students st
      JOIN classes c  ON st.class_id  = c.id
      LEFT JOIN sections s ON st.section_id = s.id
      WHERE st.status IS NULL OR st.status != 'passout'
      GROUP BY c.id, c.name, c.order_no, s.id, s.name
      ORDER BY c.order_no, c.name, s.name
    `);

    // Fetch saved bulk attendance for this date
    let savedMap = {};
    const savedParams = [date];
    let savedQuery = `
      SELECT class_id, section_id, present_count
      FROM bulk_class_attendance
      WHERE attendance_date = ?
    `;
    if (academic_year) { savedQuery += ' AND academic_year = ?'; savedParams.push(academic_year); }

    try {
      const [saved] = await db.query(savedQuery, savedParams);
      saved.forEach(r => {
        const key = `${r.class_id}-${r.section_id ?? 'null'}`;
        savedMap[key] = r.present_count;
      });
    } catch (_) { /* table may not exist yet */ }

    const result = rows.map(r => ({
      class_id: r.class_id,
      class_name: r.class_name,
      section_id: r.section_id,
      section_name: r.section_name,
      total_students: r.total_students,
      present_count: savedMap[`${r.class_id}-${r.section_id ?? 'null'}`] ?? null,
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ── POST /api/attendance/bulk-class ──────────────────────────────────────────
// Upsert present/absent per class/section for a date
router.post('/bulk-class', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  const { date, academic_year, records } = req.body;
  if (!date || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'date and records[] are required' });
  }

  const conn = await db.getConnection();
  try {
    // Ensure table exists
    await conn.query(`
      CREATE TABLE IF NOT EXISTS bulk_class_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        present_count INT DEFAULT 0,
        absent_count INT DEFAULT 0,
        total_students INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_bulk (class_id, section_id, attendance_date, academic_year)
      )
    `);

    await conn.beginTransaction();
    for (const r of records) {
      await conn.query(
        `INSERT INTO bulk_class_attendance
           (class_id, section_id, academic_year, attendance_date, present_count, absent_count, total_students)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           present_count  = VALUES(present_count),
           absent_count   = VALUES(absent_count),
           total_students = VALUES(total_students),
           updated_at     = CURRENT_TIMESTAMP`,
        [
          r.class_id, r.section_id ?? null, academic_year ?? null,
          date, r.present_count ?? 0, r.absent_count ?? 0, r.total_students ?? 0,
        ]
      );
    }
    await conn.commit();
    res.json({ success: true, message: 'Bulk attendance saved' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

const { getDashboardSummary, getClassDetail } = require('../../utils/attendanceUtils');

// ── GET /api/attendance/summary ───────────────────────────────────────────
// Daily attendance summary for a specific BS date.
// Used by the mobile AttendanceSummaryDashboard component.
// Returns: { date, present, absent, leave, total }
router.get('/summary', async (req, res, next) => {
  const { date, academic_year } = req.query;
  if (!date) return res.status(400).json({ error: 'date is required' });
  try {
    const conditions = ['attendance_date = ?'];
    const params = [date];
    if (academic_year) { conditions.push('academic_year = ?'); params.push(academic_year); }

    const [[totals]] = await db.query(
      `SELECT
         SUM(CASE WHEN status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total
       FROM student_attendance
       WHERE ${conditions.join(' AND ')}`,
      params
    );

    res.json({
      date,
      present: Number(totals?.present || 0),
      absent:  Number(totals?.absent  || 0),
      leave:   Number(totals?.leave   || 0),
      total:   Number(totals?.total   || 0),
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/dashboard-summary ─────────────────────────────────
// Yearly summary (overallRate, classStats, trend) for a given academic year
router.get('/dashboard-summary', async (req, res, next) => {
  const { academic_year } = req.query;
  if (!academic_year) {
    return res.status(400).json({ error: 'academic_year is required' });
  }
  try {
    const data = await getDashboardSummary({ academicYear: academic_year });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/dashboard-date ────────────────────────────────────
// Daily summary for a specific BS date.
// Returns individual student attendance + bulk class attendance for that date.
router.get('/dashboard-date', async (req, res, next) => {
  const { date, academic_year } = req.query;
  if (!date) return res.status(400).json({ error: 'date is required' });
  try {
    const conditions = ['sa.attendance_date = ?'];
    const params = [date];
    if (academic_year) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }

    // ── Overall totals (individual student_attendance) ────────────────────
    const [[totals]] = await db.query(
      `SELECT
         SUM(CASE WHEN status='P' THEN 1 ELSE 0 END) AS totalPresent,
         SUM(CASE WHEN status='A' THEN 1 ELSE 0 END) AS totalAbsent,
         SUM(CASE WHEN status='L' THEN 1 ELSE 0 END) AS totalLeave,
         COUNT(*) AS totalStudents
       FROM student_attendance sa
       WHERE ${conditions.join(' AND ')}`,
      params
    );

    // ── Per-class breakdown (individual) ─────────────────────────────────
    const [classRows] = await db.query(
      `SELECT
         c.id AS class_id, c.name AS class_name,
         SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN sa.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN sa.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total
       FROM student_attendance sa
       JOIN classes c ON sa.class_id = c.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.id, c.name
       ORDER BY c.order_no, c.name`,
      params
    );

    // ── Bulk class attendance for this date ────────────────────────────────
    let bulkStats = [];
    try {
      const bulkConds = ['b.attendance_date = ?'];
      const bulkParams = [date];
      if (academic_year) { bulkConds.push('b.academic_year = ?'); bulkParams.push(academic_year); }

      const [bulkRows] = await db.query(
        `SELECT
           c.id AS class_id, c.name AS class_name, c.order_no,
           sec.id AS section_id, sec.name AS section_name,
           b.present_count, b.absent_count, b.total_students
         FROM bulk_class_attendance b
         JOIN classes c ON b.class_id = c.id
         LEFT JOIN sections sec ON b.section_id = sec.id
         WHERE ${bulkConds.join(' AND ')}
         ORDER BY b.id DESC`,
        bulkParams
      );

      const seenClasses = new Set();
      const uniqueBulkRows = [];
      bulkRows.forEach(r => {
        const key = `${r.class_id}_${r.section_id || 0}`;
        if (!seenClasses.has(key)) {
          seenClasses.add(key);
          uniqueBulkRows.push(r);
        }
      });

      // Sort by class order after de-duplication
      uniqueBulkRows.sort((a, b) => {
        if (a.order_no !== b.order_no) return (a.order_no || 0) - (b.order_no || 0);
        const nameA = a.class_name || '';
        const nameB = b.class_name || '';
        if (nameA !== nameB) return nameA.localeCompare(nameB);
        const secA = a.section_name || '';
        const secB = b.section_name || '';
        return secA.localeCompare(secB);
      });

      bulkStats = uniqueBulkRows.map(r => ({
        classId: r.class_id,
        className: r.class_name,
        sectionId: r.section_id,
        sectionName: r.section_name,
        present: Number(r.present_count || 0),
        absent: Number(r.absent_count || 0),
        total: Number(r.total_students || 0),
        rate: r.total_students ? (r.present_count / r.total_students) * 100 : null,
      }));
    } catch (_) { /* bulk_class_attendance table may not exist yet */ }

    res.json({
      date,
      totalPresent: Number(totals?.totalPresent || 0),
      totalAbsent: Number(totals?.totalAbsent || 0),
      totalLeave: Number(totals?.totalLeave || 0),
      totalStudents: Number(totals?.totalStudents || 0),
      classStats: classRows.map(r => ({
        classId: r.class_id,
        className: r.class_name,
        present: Number(r.present),
        absent: Number(r.absent),
        leave: Number(r['leave']),
        total: Number(r.total),
        rate: r.total ? (r.present / r.total) * 100 : null,
      })),
      bulkStats,
    });
  } catch (err) {
    next(err);
  }
});

// Class Detail endpoint (student level)
router.get('/class-detail', async (req, res, next) => {
  const { class_id, academic_year, month, section_ids, start_date, end_date } = req.query;
  if (!class_id || !academic_year) {
    return res.status(400).json({ error: 'class_id and academic_year are required' });
  }
  try {
    const data = await getClassDetail({
      classId: class_id,
      academicYear: academic_year,
      month,
      sectionIds: section_ids ? section_ids.split(',') : [],
      startDate: start_date,
      endDate: end_date,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// Export endpoint placeholder (Excel/PDF)
router.post('/export', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  // TODO: implement export logic using existing PDFViewer utilities
  res.json({ fileUrl: '' });
});

// Refresh cache endpoint placeholder
router.post('/refresh', requireRole('admin', 'coordinator'), async (req, res, next) => {
  res.json({ success: true });
});

// ── date-range helper ──────────────────────────────────────────────────────
// Many analysis endpoints support an optional custom date range
// (start_date, end_date, format YYYY-MM-DD) as an alternative to filtering
// by whole academic_year / month. When both are supplied they take
// precedence over the year-based filter for that query.
function applyDateRange(conditions, params, req) {
  const { start_date, end_date } = req.query;
  if (start_date && end_date) {
    conditions.push('sa.attendance_date BETWEEN ? AND ?');
    params.push(start_date, end_date);
    return true;
  }
  return false;
}

// ── GET /api/attendance/analysis/student-report ───────────────────────────
// Per-student monthly breakdown for a class/section/year (or custom date range).
// Returns: [{ student_id, name, registration_no, roll_no, months: { "01": { present, absent, leave, total }, ... } }]
router.get('/analysis/student-report', async (req, res, next) => {
  const { class_id, section_id, academic_year, start_date, end_date } = req.query;
  if (!class_id || (!academic_year && !(start_date && end_date))) {
    return res.status(400).json({ error: 'class_id and (academic_year or start_date/end_date) are required' });
  }
  try {
    const conditions = ['sa.class_id = ?'];
    const params = [class_id];
    const usingRange = applyDateRange(conditions, params, req);
    if (!usingRange) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         sa.student_id,
         CONCAT(COALESCE(st.first_name,''),' ',COALESCE(st.middle_name,''),' ',COALESCE(st.last_name,'')) AS name,
         st.registration_no,
         st.roll_no,
         SUBSTRING(sa.attendance_date,6,2)  AS month_no,
         SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN sa.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN sa.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total
       FROM student_attendance sa
       JOIN students st ON sa.student_id = st.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY sa.student_id, st.first_name, st.middle_name, st.last_name,
                st.registration_no, st.roll_no, month_no
       ORDER BY st.roll_no, month_no`,
      params
    );

    // Group by student
    const map = {};
    rows.forEach(r => {
      if (!map[r.student_id]) {
        map[r.student_id] = {
          student_id: r.student_id,
          name: r.name.trim(),
          registration_no: r.registration_no,
          roll_no: r.roll_no,
          months: {},
          totals: { present: 0, absent: 0, leave: 0, total: 0 },
        };
      }
      map[r.student_id].months[r.month_no] = {
        present: Number(r.present), absent: Number(r.absent),
        leave: Number(r.leave), total: Number(r.total),
      };
      map[r.student_id].totals.present += Number(r.present);
      map[r.student_id].totals.absent += Number(r.absent);
      map[r.student_id].totals.leave += Number(r.leave);
      map[r.student_id].totals.total += Number(r.total);
    });

    res.json(Object.values(map));
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/analysis/low-attendance ───────────────────────────
// Students below a threshold % for a class/year (or custom date range).
router.get('/analysis/low-attendance', async (req, res, next) => {
  const { class_id, section_id, academic_year, threshold = 75, start_date, end_date } = req.query;
  if (!academic_year && !(start_date && end_date)) {
    return res.status(400).json({ error: 'academic_year or start_date/end_date is required' });
  }
  try {
    const conditions = [];
    const params = [];
    const usingRange = applyDateRange(conditions, params, req);
    if (!usingRange) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }
    if (class_id) { conditions.push('sa.class_id = ?'); params.push(class_id); }
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         sa.student_id,
         CONCAT(COALESCE(st.first_name,''),' ',COALESCE(st.middle_name,''),' ',COALESCE(st.last_name,'')) AS name,
         st.registration_no, st.roll_no,
         c.name AS class_name,
         sec.name AS section_name,
         SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN sa.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN sa.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total,
         ROUND(SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END)/COUNT(*)*100,1) AS rate
       FROM student_attendance sa
       JOIN students st  ON sa.student_id  = st.id
       JOIN classes  c   ON sa.class_id    = c.id
       LEFT JOIN sections sec ON sa.section_id = sec.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY sa.student_id, name, st.registration_no, st.roll_no, c.name, sec.name
       HAVING rate < ?
       ORDER BY rate ASC`,
      [...params, Number(threshold)]
    );
    res.json(rows.map(r => ({ ...r, name: r.name.replace(/\s+/g, ' ').trim() })));
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/analysis/month-comparison ────────────────────────
// Class-wise attendance % for two selected months.
router.get('/analysis/month-comparison', async (req, res, next) => {
  const { academic_year, month_a, month_b, class_id, section_id } = req.query;
  if (!academic_year || !month_a || !month_b) {
    return res.status(400).json({ error: 'academic_year, month_a and month_b required' });
  }
  try {
    const conditions = ['sa.academic_year = ?', 'SUBSTRING(sa.attendance_date,6,2) IN (?,?)'];
    const params = [academic_year, month_a, month_b];
    if (class_id) { conditions.push('sa.class_id = ?'); params.push(class_id); }
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         c.name AS class_name,
         c.order_no,
         SUBSTRING(sa.attendance_date,6,2) AS month_no,
         ROUND(SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END)/COUNT(*)*100,1) AS rate
       FROM student_attendance sa
       JOIN classes c ON sa.class_id = c.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.id, c.name, c.order_no, month_no
       ORDER BY c.order_no, month_no`,
      params
    );

    // Pivot: { class_name, monthA_rate, monthB_rate }
    const classMap = {};
    rows.forEach(r => {
      if (!classMap[r.class_name]) classMap[r.class_name] = { class_name: r.class_name, order_no: r.order_no };
      if (r.month_no === month_a) classMap[r.class_name].month_a = r.rate;
      if (r.month_no === month_b) classMap[r.class_name].month_b = r.rate;
    });
    res.json(Object.values(classMap).sort((a, b) => a.order_no - b.order_no));
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/analysis/top-absentees ───────────────────────────
// Top N most-absent students school-wide or per class.
router.get('/analysis/top-absentees', async (req, res, next) => {
  const { academic_year, class_id, section_id, limit = 20, start_date, end_date } = req.query;
  if (!academic_year && !(start_date && end_date)) {
    return res.status(400).json({ error: 'academic_year or start_date/end_date is required' });
  }
  try {
    const conditions = ["sa.status = 'A'"];
    const params = [];
    const usingRange = applyDateRange(conditions, params, req);
    if (!usingRange) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }
    if (class_id) { conditions.push('sa.class_id = ?'); params.push(class_id); }
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         sa.student_id,
         CONCAT(COALESCE(st.first_name,''),' ',COALESCE(st.middle_name,''),' ',COALESCE(st.last_name,'')) AS name,
         st.registration_no, st.roll_no,
         c.name AS class_name,
         COUNT(*) AS absent_days
       FROM student_attendance sa
       JOIN students st ON sa.student_id = st.id
       JOIN classes  c  ON sa.class_id   = c.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY sa.student_id, name, st.registration_no, st.roll_no, c.name
       ORDER BY absent_days DESC
       LIMIT ?`,
      [...params, Number(limit)]
    );
    res.json(rows.map(r => ({ ...r, name: r.name.replace(/\s+/g, ' ').trim() })));
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/analysis/day-of-week ─────────────────────────────
// Absence count grouped by day-of-week (Mon-Fri) for a year/class.
router.get('/analysis/day-of-week', async (req, res, next) => {
  const { academic_year, class_id, section_id, start_date, end_date } = req.query;
  if (!academic_year && !(start_date && end_date)) {
    return res.status(400).json({ error: 'academic_year or start_date/end_date is required' });
  }
  try {
    const conditions = ["sa.status = 'A'"];
    const params = [];
    const usingRange = applyDateRange(conditions, params, req);
    if (!usingRange) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }
    if (class_id) { conditions.push('sa.class_id = ?'); params.push(class_id); }
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         DAYNAME(STR_TO_DATE(sa.attendance_date,'%Y-%m-%d')) AS day_name,
         DAYOFWEEK(STR_TO_DATE(sa.attendance_date,'%Y-%m-%d')) AS day_num,
         COUNT(*) AS absent_count
       FROM student_attendance sa
       WHERE ${conditions.join(' AND ')}
       GROUP BY day_name, day_num
       ORDER BY day_num`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// ATTENDANCE REPORTS — formal/printable documents (register, summaries)
// as distinct from the interactive dashboards under /analysis above.
// ═══════════════════════════════════════════════════════════════════════════

// ── GET /api/attendance/reports/monthly-register ──────────────────────────
// Per-student day-by-day grid (1..31) for one class/section/month — the
// classic printed "attendance register" sheet.
// Returns: { students: [{ student_id, roll_no, registration_no, name,
//              days: { "1": "P", "2": "A", ... }, present, absent, leave, total }] }
router.get('/reports/monthly-register', async (req, res, next) => {
  const { class_id, section_id, academic_year, month } = req.query;
  if (!class_id || !academic_year || !month) {
    return res.status(400).json({ error: 'class_id, academic_year and month are required' });
  }
  try {
    const conditions = ['sa.class_id = ?', 'sa.academic_year = ?', "SUBSTRING(sa.attendance_date,6,2) = ?"];
    const params = [class_id, academic_year, month];
    if (section_id) { conditions.push('sa.section_id = ?'); params.push(section_id); }

    const [rows] = await db.query(
      `SELECT
         sa.student_id,
         CONCAT(COALESCE(st.first_name,''),' ',COALESCE(st.middle_name,''),' ',COALESCE(st.last_name,'')) AS name,
         st.registration_no, st.roll_no,
         SUBSTRING(sa.attendance_date,9,2) AS day_no,
         sa.status
       FROM student_attendance sa
       JOIN students st ON sa.student_id = st.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY st.roll_no, day_no`,
      params
    );

    const map = {};
    rows.forEach(r => {
      if (!map[r.student_id]) {
        map[r.student_id] = {
          student_id: r.student_id,
          name: r.name.replace(/\s+/g, ' ').trim(),
          registration_no: r.registration_no,
          roll_no: r.roll_no,
          days: {},
          present: 0, absent: 0, leave: 0, total: 0,
        };
      }
      const s = map[r.student_id];
      const dayKey = String(Number(r.day_no)); // strip leading zero, e.g. "05" -> "5"
      s.days[dayKey] = r.status;
      s.total += 1;
      if (r.status === 'P') s.present += 1;
      else if (r.status === 'A') s.absent += 1;
      else if (r.status === 'L') s.leave += 1;
    });

    const students = Object.values(map).sort((a, b) => (Number(a.roll_no) || 0) - (Number(b.roll_no) || 0));
    res.json({ students });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/reports/class-summary ──────────────────────────────
// Aggregate present/absent/leave/rate per class (and section, where present)
// for a whole academic_year or a custom date range — a printable overview
// of every class side by side.
router.get('/reports/class-summary', async (req, res, next) => {
  const { academic_year, class_id, start_date, end_date } = req.query;
  if (!academic_year && !(start_date && end_date)) {
    return res.status(400).json({ error: 'academic_year or start_date/end_date is required' });
  }
  try {
    const conditions = [];
    const params = [];
    const usingRange = applyDateRange(conditions, params, req);
    if (!usingRange) { conditions.push('sa.academic_year = ?'); params.push(academic_year); }
    if (class_id) { conditions.push('sa.class_id = ?'); params.push(class_id); }
    if (req.query.section_id) { conditions.push('sa.section_id = ?'); params.push(req.query.section_id); }
    if (req.query.month) { conditions.push('SUBSTRING(sa.attendance_date,6,2) = ?'); params.push(String(req.query.month).padStart(2, '0')); }

    const [rows] = await db.query(
      `SELECT
         c.id AS class_id, c.name AS class_name, c.order_no,
         sec.id AS section_id, sec.name AS section_name,
         SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN sa.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN sa.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total,
         ROUND(SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END)/COUNT(*)*100,1) AS rate,
         COUNT(DISTINCT sa.student_id) AS student_count
       FROM student_attendance sa
       JOIN classes c ON sa.class_id = c.id
       LEFT JOIN sections sec ON sa.section_id = sec.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.id, c.name, c.order_no, sec.id, sec.name
       ORDER BY c.order_no, sec.name`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/reports/student-statement ─────────────────────────
// Detailed student attendance profile, 12-month summary, and absence/leave log
router.get('/reports/student-statement', async (req, res, next) => {
  const { student_id, academic_year, month } = req.query;
  if (!student_id || !academic_year) {
    return res.status(400).json({ error: 'student_id and academic_year are required' });
  }

  try {
    // 1. Student Profile
    const [students] = await db.query(
      `SELECT
         s.id, s.first_name, s.middle_name, s.last_name, s.registration_no, s.roll_no,
         s.father_name, s.father_contact, s.mother_name, s.mother_contact,
         c.name AS class_name, sec.name AS section_name
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.id
       LEFT JOIN sections sec ON s.section_id = sec.id
       WHERE s.id = ? LIMIT 1`,
      [student_id]
    );

    if (!students.length) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const st = students[0];
    const fullName = [st.first_name, st.middle_name, st.last_name].filter(Boolean).join(' ');

    // 2. Monthly Summary (12 Nepali BS months)
    const [monthlyRows] = await db.query(
      `SELECT
         SUBSTRING(sa.attendance_date,6,2) AS month_no,
         SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN sa.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN sa.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(*) AS total,
         ROUND(SUM(CASE WHEN sa.status='P' THEN 1 ELSE 0 END)/COUNT(*)*100,1) AS rate
       FROM student_attendance sa
       WHERE sa.student_id = ? AND sa.academic_year = ?
       GROUP BY month_no
       ORDER BY month_no`,
      [student_id, academic_year]
    );

    // 3. Absence & Leave Log
    const logConditions = [
      'sa.student_id = ?',
      'sa.academic_year = ?',
      "sa.status IN ('A', 'L')"
    ];
    const logParams = [student_id, academic_year];

    if (month) {
      logConditions.push('SUBSTRING(sa.attendance_date,6,2) = ?');
      logParams.push(String(month).padStart(2, '0'));
    }

    const [absenceLogs] = await db.query(
      `SELECT
         sa.attendance_date,
         sa.status,
         sa.remarks,
         DAYNAME(STR_TO_DATE(sa.attendance_date,'%Y-%m-%d')) AS day_name
       FROM student_attendance sa
       WHERE ${logConditions.join(' AND ')}
       ORDER BY sa.attendance_date DESC`,
      logParams
    );

    // Overall Totals
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLeave = 0;
    let totalDays = 0;

    monthlyRows.forEach(m => {
      totalPresent += Number(m.present) || 0;
      totalAbsent += Number(m.absent) || 0;
      totalLeave += Number(m.leave) || 0;
      totalDays += Number(m.total) || 0;
    });

    const overallRate = totalDays > 0 ? Number(((totalPresent / totalDays) * 100).toFixed(1)) : null;

    res.json({
      student: {
        id: st.id,
        name: fullName,
        roll_no: st.roll_no,
        registration_no: st.registration_no,
        class_name: st.class_name,
        section_name: st.section_name,
        guardian_name: st.father_name || st.mother_name || '',
        guardian_contact: st.father_contact || st.mother_contact || '',
      },
      overall: {
        present: totalPresent,
        absent: totalAbsent,
        leave: totalLeave,
        total: totalDays,
        rate: overallRate,
      },
      monthly: monthlyRows,
      absence_logs: absenceLogs,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;