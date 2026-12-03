// backend/routes/exams/exam_attendance.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const _nepaliDatePkg = require('nepali-date-converter');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

// ==========================================
// 1. Helpers
// ==========================================

function adToBsStr(adDateStr) {
  if (!adDateStr) return null;
  try {
    const nd = new NepaliDate(new Date(adDateStr));
    const y = nd.getYear();
    const m = String(nd.getMonth() + 1).padStart(2, '0');
    const d = String(nd.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch (e) {
    return null;
  }
}

// ==========================================
// 2. Table Bootstrap (runs once on startup)
// ==========================================

(async () => {
  try {
    const conn = await db.getConnection();
    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        exam_id INT NOT NULL,
        student_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_exam_student_date (exam_id, student_id, attendance_date, academic_year)
      )
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_attendance_bulk (
        id INT AUTO_INCREMENT PRIMARY KEY,
        exam_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        attendance_date VARCHAR(50) NOT NULL,
        present_count INT DEFAULT 0,
        absent_count INT DEFAULT 0,
        total_students INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_bulk (exam_id, class_id, section_id, attendance_date, academic_year)
      )
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_attendance_summary (
        id INT AUTO_INCREMENT PRIMARY KEY,
        exam_id INT NOT NULL,
        class_id INT NOT NULL,
        section_id INT DEFAULT NULL,
        academic_year VARCHAR(100),
        from_date VARCHAR(50),
        to_date VARCHAR(50),
        working_days INT DEFAULT 0,
        student_id INT NOT NULL,
        present_days INT DEFAULT 0,
        absent_days INT DEFAULT 0,
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_exam_student_summary (exam_id, class_id, student_id, academic_year)
      )
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS exam_attendance_individual (
        id         INT           AUTO_INCREMENT PRIMARY KEY,
        exam_id    INT           NOT NULL,
        exam_date  DATE          NOT NULL,
        shift_id   INT           DEFAULT NULL,
        room_id    INT           DEFAULT NULL,
        student_id INT           NOT NULL,
        status     ENUM('P','A') NOT NULL DEFAULT 'P',
        created_at TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_individual_att (exam_id, exam_date, shift_id, student_id)
      )
    `);
    // Add section_id column if missing (existing installations)
    try {
      await conn.query(`ALTER TABLE exam_attendance_summary ADD COLUMN section_id INT DEFAULT NULL AFTER class_id`);
    } catch (e) { /* column already exists */ }
    conn.release();
    console.log('✅ Exam attendance tables ready');
  } catch (err) {
    console.error('❌ Failed to create exam attendance tables:', err.message);
  }
})();

// ==========================================
// 3. Zod Validation Schemas
// ==========================================

const individualGetQuerySchema = z.object({
  exam_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_date: z.string().trim().min(1),
  shift_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  room_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

const individualRecordSchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  attendance: z.string().trim().optional(),
});

const individualPostBodySchema = z.object({
  exam_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_date: z.string().trim().min(1),
  shift_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  room_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  records:   z.array(individualRecordSchema).min(1),
});

const attendanceGetQuerySchema = z.object({
  exam_id:       z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  date:          z.string().trim().min(1),
  class_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  section_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  academic_year: z.string().trim().optional(),
});

const attendanceRecordSchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  status:     z.enum(['P', 'A', 'L']).optional().default('P'),
  remarks:    z.string().trim().max(500).optional().default(''),
});

const attendancePostBodySchema = z.object({
  exam_id:       z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  date:          z.string().trim().min(1),
  section_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  academic_year: z.string().trim().optional().nullable(),
  records:       z.array(attendanceRecordSchema).min(1),
});

const bulkGetQuerySchema = z.object({
  exam_id:       z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  date:          z.string().trim().min(1),
  academic_year: z.string().trim().optional(),
});

const bulkRecordSchema = z.object({
  class_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  present_count: z.number().optional().default(0),
  absent_count:  z.number().optional().default(0),
  total_students: z.number().optional().default(0),
});

const bulkPostBodySchema = z.object({
  exam_id:       z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  date:          z.string().trim().min(1),
  academic_year: z.string().trim().optional().nullable(),
  records:       z.array(bulkRecordSchema).min(1),
});

const optionalNum = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional()
);

const bulkSummaryGetQuerySchema = z.object({
  class_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_type_id:  optionalNum,
  section_id:    optionalNum,
  academic_year: z.string().trim().optional(),
});

const bulkSummaryStudentSchema = z.object({
  student_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  present_days: z.number().optional().default(0),
  absent_days:  z.number().optional().default(0),
  remarks:      z.string().trim().max(500).optional().default(''),
});

const bulkSummaryPostBodySchema = z.object({
  exam_type_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  academic_year: z.string().trim().optional().nullable(),
  from_date:     z.string().trim().optional().nullable(),
  to_date:       z.string().trim().optional().nullable(),
  working_days:  z.number().optional().default(0),
  records:       z.array(bulkSummaryStudentSchema).min(1),
});

const reportRoomsQuerySchema = z.object({
  exam_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const classSummaryQuerySchema = z.object({
  exam_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  section_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

const dailyLedgerQuerySchema = z.object({
  exam_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_date:  z.string().trim().min(1),
  shift_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  room_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

const absenteesQuerySchema = z.object({
  exam_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_date:  z.string().trim().optional(),
  class_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  shift_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  room_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

// ==========================================
// 4. Route Handlers
// ==========================================

// GET / — individual attendance for a specific exam + date + shift + room
router.get('/', validate(individualGetQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, exam_date, shift_id, room_id } = req.query;
  try {
    let query = `
      SELECT student_id, status
      FROM exam_attendance_individual
      WHERE exam_id = ? AND exam_date = ?
    `;
    const params = [exam_id, exam_date];
    if (shift_id) { query += ' AND shift_id = ?'; params.push(shift_id); }
    if (room_id)  { query += ' AND room_id = ?';  params.push(room_id);  }
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST / — save/upsert individual attendance records
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(individualPostBodySchema),
  async (req, res, next) => {
    const { exam_id, exam_date, shift_id, room_id, records } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const bsDateStr = adToBsStr(exam_date);

      for (const r of records) {
        const status = r.attendance === 'A' ? 'A' : 'P';

        await conn.query(
          `INSERT INTO exam_attendance_individual (exam_id, exam_date, shift_id, room_id, student_id, status)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             status     = VALUES(status),
             room_id    = VALUES(room_id),
             updated_at = CURRENT_TIMESTAMP`,
          [exam_id, exam_date, shift_id || null, room_id || null, r.student_id, status]
        );

        // Sync to student_attendance using BS date
        const [stuRows] = await conn.query(
          'SELECT class_id, section_id, academic_year FROM students WHERE id = ?',
          [r.student_id]
        );
        if (stuRows.length > 0 && bsDateStr) {
          const student = stuRows[0];
          await conn.query(
            `INSERT INTO student_attendance
              (student_id, class_id, section_id, academic_year, attendance_date, status, remarks)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               status     = VALUES(status),
               remarks    = VALUES(remarks),
               updated_at = CURRENT_TIMESTAMP`,
            [r.student_id, student.class_id, student.section_id || null, student.academic_year || null, bsDateStr, status, 'Sync from Exam Attendance']
          );
        }
      }
      await conn.commit();
      res.json({ success: true, message: 'Individual attendance saved and synchronized successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// GET /attendance — retrieve attendance for a specific exam date
router.get('/attendance', validate(attendanceGetQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, date, class_id, section_id, academic_year } = req.query;
  try {
    let query = `SELECT student_id, status, remarks FROM exam_attendance WHERE exam_id = ? AND attendance_date = ?`;
    const params = [exam_id, date];
    if (class_id)      { query += ' AND class_id = ?';      params.push(class_id); }
    if (section_id)    { query += ' AND section_id = ?';    params.push(section_id); }
    if (academic_year) { query += ' AND academic_year = ?'; params.push(academic_year); }
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /attendance — upsert exam attendance records
router.post(
  '/attendance',
  requireRole('admin', 'coordinator'),
  validate(attendancePostBodySchema),
  async (req, res, next) => {
    const { exam_id, class_id, section_id, date, academic_year, records } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const r of records) {
        await conn.query(
          `INSERT INTO exam_attendance (exam_id, student_id, class_id, section_id, academic_year, attendance_date, status, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), updated_at = CURRENT_TIMESTAMP`,
          [exam_id, r.student_id, class_id, section_id || null, academic_year || null, date, r.status, r.remarks]
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Exam attendance saved' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// GET /bulk — bulk attendance summary (class/section counts)
router.get('/bulk', validate(bulkGetQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, date, academic_year } = req.query;
  try {
    const [classRows] = await db.query(`
      SELECT c.id AS class_id, c.name AS class_name,
             s.id AS section_id, s.name AS section_name,
             COUNT(st.id) AS total_students
      FROM students st
      JOIN classes c ON st.class_id = c.id
      LEFT JOIN sections s ON st.section_id = s.id
      WHERE st.status IS NULL OR st.status != 'passout'
      GROUP BY c.id, s.id
      ORDER BY c.order_no, c.name, s.name
    `);

    const bulkQuery = `
      SELECT class_id, section_id, present_count, absent_count, total_students
      FROM exam_attendance_bulk
      WHERE exam_id = ? AND attendance_date = ?
      ${academic_year ? 'AND academic_year = ?' : ''}
    `;
    const bulkParams = academic_year ? [exam_id, date, academic_year] : [exam_id, date];
    const [bulkRows] = await db.query(bulkQuery, bulkParams);

    const bulkMap = {};
    bulkRows.forEach(r => {
      bulkMap[`${r.class_id}-${r.section_id ?? 'null'}`] = r;
    });

    const result = classRows.map(r => {
      const saved = bulkMap[`${r.class_id}-${r.section_id ?? 'null'}`] || {};
      return {
        class_id:            r.class_id,
        class_name:          r.class_name,
        section_id:          r.section_id,
        section_name:        r.section_name,
        total_students:      r.total_students,
        present_count:       saved.present_count ?? null,
        absent_count:        saved.absent_count  ?? null,
        total_students_saved: saved.total_students ?? null,
      };
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /bulk — save bulk attendance
router.post(
  '/bulk',
  requireRole('admin', 'coordinator'),
  validate(bulkPostBodySchema),
  async (req, res, next) => {
    const { exam_id, date, academic_year, records } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const r of records) {
        await conn.query(
          `INSERT INTO exam_attendance_bulk (exam_id, class_id, section_id, academic_year, attendance_date, present_count, absent_count, total_students)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE present_count = VALUES(present_count), absent_count = VALUES(absent_count), total_students = VALUES(total_students), updated_at = CURRENT_TIMESTAMP`,
          [exam_id, r.class_id, r.section_id ?? null, academic_year ?? null, date, r.present_count ?? 0, r.absent_count ?? 0, r.total_students ?? 0]
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Bulk exam attendance saved' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// GET /bulk-summary and /bulk — student-wise attendance summary
router.get(['/bulk-summary', '/bulk'], validate(bulkSummaryGetQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, class_id, section_id, academic_year } = req.query;
  try {
    let studentQuery = `
      SELECT s.id AS student_id, s.roll_no, s.registration_no AS admission_no,
             CONCAT(COALESCE(s.first_name,''), ' ', COALESCE(s.middle_name,''), ' ', COALESCE(s.last_name,'')) AS student_name
      FROM students s
      WHERE s.class_id = ? AND (s.status IS NULL OR s.status != 'passout')
    `;
    const studentParams = [class_id];
    if (section_id)    { studentQuery += ' AND s.section_id = ?';    studentParams.push(section_id); }
    if (academic_year) { studentQuery += ' AND s.academic_year = ?'; studentParams.push(academic_year); }
    studentQuery += ' ORDER BY CAST(s.roll_no AS UNSIGNED), s.id';
    const [students] = await db.query(studentQuery, studentParams);

    let summaryMap = {};
    let savedMeta = { from_date: '', to_date: '', working_days: 0 };

    if (exam_type_id) {
      let sumQuery = `
        SELECT student_id, present_days, absent_days, remarks, from_date, to_date, working_days
        FROM exam_attendance_summary
        WHERE exam_id = ? AND class_id = ?
      `;
      const sumParams = [exam_type_id, class_id];
      if (section_id)    { sumQuery += ' AND (section_id = ? OR section_id IS NULL)'; sumParams.push(section_id); }
      if (academic_year) { sumQuery += ' AND academic_year = ?'; sumParams.push(academic_year); }
      const [sumRows] = await db.query(sumQuery, sumParams);
      sumRows.forEach(r => {
        summaryMap[r.student_id] = r;
        if (r.from_date)    savedMeta.from_date    = r.from_date;
        if (r.to_date)      savedMeta.to_date      = r.to_date;
        if (r.working_days) savedMeta.working_days = r.working_days;
      });
    }

    const result = students.map(s => {
      const saved = summaryMap[s.student_id] || {};
      const present = saved.present_days ?? 0;
      const absent = saved.absent_days ?? 0;
      const working = saved.working_days ?? savedMeta.working_days ?? (present + absent);
      return {
        student_id:   s.student_id,
        roll_no:      s.roll_no,
        admission_no: s.admission_no,
        student_name: (s.student_name || '').replace(/\s+/g, ' ').trim(),
        present_days: present,
        absent_days:  absent,
        working_days: working,
        remarks:      saved.remarks || '',
      };
    });

    res.json({ students: result, meta: savedMeta });
  } catch (err) {
    next(err);
  }
});

// POST /bulk-summary — save student-wise attendance summary
router.post(
  '/bulk-summary',
  requireRole('admin', 'coordinator'),
  validate(bulkSummaryPostBodySchema),
  async (req, res, next) => {
    const { exam_type_id, class_id, section_id, academic_year, from_date, to_date, working_days, records } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const r of records) {
        await conn.query(
          `INSERT INTO exam_attendance_summary (exam_id, class_id, section_id, academic_year, from_date, to_date, working_days, student_id, present_days, absent_days, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             section_id   = VALUES(section_id),
             from_date    = VALUES(from_date),
             to_date      = VALUES(to_date),
             working_days = VALUES(working_days),
             present_days = VALUES(present_days),
             absent_days  = VALUES(absent_days),
             remarks      = VALUES(remarks),
             updated_at   = CURRENT_TIMESTAMP`,
          [exam_type_id, class_id, section_id || null, academic_year || null, from_date || null, to_date || null, working_days || 0, r.student_id, r.present_days ?? 0, r.absent_days ?? 0, r.remarks || '']
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Bulk attendance summary saved' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// GET /report/exam-rooms — rooms used in a given exam (for filter dropdown)
router.get('/report/exam-rooms', validate(reportRoomsQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id } = req.query;
  try {
    const [rows] = await db.query(
      'SELECT id, room_no, shift_id FROM exam_rooms WHERE exam_id = ? ORDER BY CAST(room_no AS UNSIGNED), id',
      [exam_id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /report/class-summary
router.get('/report/class-summary', validate(classSummaryQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, class_id, section_id } = req.query;
  try {
    let query = `
      SELECT
        s.id AS student_id,
        s.symbol_no,
        s.registration_no AS admission_no,
        CONCAT(s.first_name, ' ', s.last_name) AS student_name,
        c.name AS class_name,
        sec.name AS section_name,
        COUNT(CASE WHEN att.status = 'P' THEN 1 END) AS present_days,
        COUNT(CASE WHEN att.status = 'A' THEN 1 END) AS absent_days,
        COUNT(att.status) AS total_days
      FROM students s
      JOIN exam_attendance_individual att ON s.id = att.student_id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN sections sec ON s.section_id = sec.id
      WHERE att.exam_id = ?
    `;
    const params = [exam_id];
    if (class_id)   { query += ' AND s.class_id = ?';   params.push(class_id); }
    if (section_id) { query += ' AND s.section_id = ?'; params.push(section_id); }
    query += ' GROUP BY s.id ORDER BY c.name, sec.name, student_name';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /report/daily-ledger
router.get('/report/daily-ledger', validate(dailyLedgerQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, exam_date, shift_id, room_id } = req.query;
  try {
    let query = `
      SELECT
        s.id AS student_id,
        s.symbol_no,
        s.registration_no AS admission_no,
        CONCAT(s.first_name, ' ', s.last_name) AS student_name,
        c.name AS class_name,
        sec.name AS section_name,
        att.status,
        er.room_no AS room_name,
        sh.name AS shift_name
      FROM exam_attendance_individual att
      JOIN students s ON s.id = att.student_id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN sections sec ON s.section_id = sec.id
      LEFT JOIN exam_rooms er ON att.room_id = er.id
      LEFT JOIN exam_shifts sh ON att.shift_id = sh.id
      WHERE att.exam_id = ? AND att.exam_date = ?
    `;
    const params = [exam_id, exam_date];
    if (shift_id) { query += ' AND att.shift_id = ?'; params.push(shift_id); }
    if (room_id)  { query += ' AND att.room_id = ?';  params.push(room_id); }
    query += ' ORDER BY er.room_no, sh.name, student_name';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /report/absentees
router.get('/report/absentees', validate(absenteesQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, exam_date, class_id, shift_id, room_id } = req.query;
  try {
    let query = `
      SELECT
        s.id AS student_id,
        s.symbol_no,
        s.roll_no,
        s.registration_no AS admission_no,
        CONCAT(s.first_name, ' ', s.last_name) AS student_name,
        s.photo,
        s.gender,
        c.name AS class_name,
        sec.name AS section_name,
        att.exam_date,
        att.shift_id,
        sh.name AS shift_name,
        att.room_id,
        er.room_no AS room_name
      FROM exam_attendance_individual att
      JOIN students s ON s.id = att.student_id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN sections sec ON s.section_id = sec.id
      LEFT JOIN exam_rooms er ON att.room_id = er.id
      LEFT JOIN exam_shifts sh ON att.shift_id = sh.id
      WHERE att.exam_id = ? AND att.status = 'A'
    `;
    const params = [exam_id];
    if (exam_date) { query += ' AND att.exam_date = ?'; params.push(exam_date); }
    if (shift_id)  { query += ' AND att.shift_id = ?';  params.push(shift_id); }
    if (room_id)   { query += ' AND att.room_id = ?';   params.push(room_id); }
    if (class_id)  { query += ' AND s.class_id = ?';    params.push(class_id); }
    query += ' ORDER BY att.exam_date, er.room_no, c.name, sec.name, student_name';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
