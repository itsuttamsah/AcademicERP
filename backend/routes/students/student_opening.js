// backend/routes/students/student_opening.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// Ensure table exists
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS student_opening_balances (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      fee_item_id INT NOT NULL DEFAULT 0,
      opening_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      opening_date DATE DEFAULT NULL,
      academic_year VARCHAR(20),
      remarks TEXT,
      entered_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_student_fee_item (student_id, fee_item_id, academic_year),
      INDEX idx_student_id (student_id),
      INDEX idx_fee_item_id (fee_item_id)
    )
  `);
};
ensureTable().catch(() => {});

// ─── Validation Schemas ──────────────────────────────────────────────────────
const filterQuerySchema = z.object({
  student_id: z.string().trim().optional(),
  fee_item_id: z.string().trim().optional(),
  class_id: z.string().trim().optional(),
  section_id: z.string().trim().optional(),
  academic_year: z.string().trim().optional(),
});

const studentIdParamSchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const feeItemIdParamSchema = z.object({
  fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const classIdParamSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const idParamSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const postStudentBodySchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  academic_year: z.string().trim().optional().nullable(),
  items: z.array(
    z.object({
      fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
      opening_amount: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      remarks: z.string().trim().max(500).optional().nullable(),
    })
  ).min(1, 'items array cannot be empty'),
});

const postFeeItemBodySchema = z.object({
  fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  academic_year: z.string().trim().optional().nullable(),
  students: z.array(
    z.object({
      student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
      opening_amount: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      remarks: z.string().trim().max(500).optional().nullable(),
    })
  ).min(1, 'students array cannot be empty'),
});

const postClassBodySchema = z.object({
  academic_year: z.string().trim().optional().nullable(),
  students: z.array(
    z.object({
      student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
      opening_amount: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      opening_date: z.string().trim().optional().nullable(),
      remarks: z.string().trim().max(500).optional().nullable(),
    })
  ).min(1, 'students array cannot be empty'),
});

// ─── GET all openings (with filters) ────────────────────────────────────────
router.get('/', validate(filterQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { student_id, fee_item_id, class_id, section_id, academic_year } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (student_id) { where += ' AND sob.student_id = ?'; params.push(student_id); }
    if (fee_item_id) { where += ' AND sob.fee_item_id = ?'; params.push(fee_item_id); }
    if (class_id) { where += ' AND s.class_id = ?'; params.push(class_id); }
    if (section_id && section_id !== 'null') { where += ' AND s.section_id = ?'; params.push(section_id); }
    if (academic_year) { where += ' AND sob.academic_year = ?'; params.push(academic_year); }

    const [rows] = await db.query(`
      SELECT
        sob.id,
        sob.student_id,
        sob.fee_item_id,
        sob.opening_amount,
        sob.academic_year,
        sob.remarks,
        sob.created_at,
        CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
        s.registration_no,
        s.class_id,
        s.section_id,
        c.name AS class_name,
        sec.name AS section_name,
        fi.fee_head_name AS fee_item_name
      FROM student_opening_balances sob
      JOIN students s ON s.id = sob.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN fee_items fi ON fi.id = sob.fee_item_id
      ${where}
      ORDER BY c.name, CAST(NULLIF(s.roll_no, '') AS UNSIGNED), s.first_name, fi.fee_head_name
    `, params);

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ─── GET opening balances for a specific student ─────────────────────────────
router.get('/student/:student_id', validate(studentIdParamSchema, 'params'), async (req, res, next) => {
  try {
    const { student_id } = req.params;

    const [studentRows] = await db.query(`
      SELECT s.*, c.name AS class_name FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      WHERE s.id = ?`, [student_id]);

    if (!studentRows.length) return res.status(404).json({ error: 'Student not found' });
    const student = studentRows[0];

    const [feeItems] = await db.query(`SELECT id, fee_head_name AS name, code FROM fee_items WHERE is_active = 1 ORDER BY fee_head_name`);

    const [existing] = await db.query(
      `SELECT fee_item_id, opening_amount, opening_date, remarks FROM student_opening_balances WHERE student_id = ?`,
      [student_id]
    );
    const existingMap = {};
    existing.forEach(e => { existingMap[e.fee_item_id] = e; });

    const result = feeItems.map(fi => ({
      fee_item_id: fi.id,
      fee_item_name: fi.name,
      fee_item_code: fi.code,
      opening_amount: existingMap[fi.id]?.opening_amount ?? '',
      remarks: existingMap[fi.id]?.remarks ?? '',
    }));

    res.json({ student, fee_items: result });
  } catch (err) {
    next(err);
  }
});

// ─── GET opening balances for a specific fee item across students ────────────
router.get('/fee-item/:fee_item_id', validate(feeItemIdParamSchema, 'params'), async (req, res, next) => {
  try {
    const { fee_item_id } = req.params;
    const { class_id, section_id, academic_year } = req.query;

    if (!class_id) return res.status(400).json({ error: 'class_id is required' });

    let studentWhere = 'WHERE s.class_id = ?';
    const studentParams = [class_id];
    if (section_id && section_id !== 'null') {
      studentWhere += ' AND s.section_id = ?';
      studentParams.push(section_id);
    }

    const [students] = await db.query(`
      SELECT s.id, s.first_name, s.last_name, s.registration_no, s.roll_no
      FROM students s
      ${studentWhere}
      ORDER BY CAST(NULLIF(s.roll_no, '') AS UNSIGNED), s.first_name, s.last_name
    `, studentParams);

    const studentIds = students.map(s => s.id);
    let existingMap = {};
    if (studentIds.length > 0) {
      const [existing] = await db.query(
        `SELECT student_id, opening_amount, remarks FROM student_opening_balances
         WHERE fee_item_id = ? AND academic_year = ? AND student_id IN (?)`,
        [fee_item_id, academic_year || null, studentIds]
      );
      existing.forEach(e => { existingMap[e.student_id] = e; });
    }

    const result = students.map(s => ({
      student_id: s.id,
      student_name: `${s.first_name} ${s.last_name || ''}`.trim(),
      registration_no: s.registration_no,
      roll_no: s.roll_no,
      opening_amount: existingMap[s.id]?.opening_amount ?? '',
      remarks: existingMap[s.id]?.remarks ?? '',
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ─── UPSERT opening balance for one student (student-wise tab) ───────────────
router.post(
  '/student',
  requireRole('admin', 'coordinator', 'accountant'),
  validate(postStudentBodySchema),
  async (req, res, next) => {
    try {
      const { student_id, items, academic_year } = req.body;

      for (const item of items) {
        const amt = parseFloat(item.opening_amount) || 0;
        await db.query(`
          INSERT INTO student_opening_balances (student_id, fee_item_id, opening_amount, academic_year, remarks)
          VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE opening_amount = VALUES(opening_amount), remarks = VALUES(remarks), academic_year = VALUES(academic_year)
        `, [student_id, item.fee_item_id, amt, academic_year || null, item.remarks || null]);
      }

      res.json({ message: 'Opening balance saved successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// ─── UPSERT opening balances for a fee item across students (fee-item-wise tab)
router.post(
  '/fee-item',
  requireRole('admin', 'coordinator', 'accountant'),
  validate(postFeeItemBodySchema),
  async (req, res, next) => {
    try {
      const { fee_item_id, students, academic_year } = req.body;

      for (const s of students) {
        const amt = parseFloat(s.opening_amount) || 0;
        await db.query(`
          INSERT INTO student_opening_balances (student_id, fee_item_id, opening_amount, academic_year, remarks)
          VALUES (?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE opening_amount = VALUES(opening_amount), remarks = VALUES(remarks), academic_year = VALUES(academic_year)
        `, [s.student_id, fee_item_id, amt, academic_year || null, s.remarks || null]);
      }

      res.json({ message: 'Opening balances saved successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET opening balances for a class (No Fee Item) ────────────
router.get('/class/:class_id', validate(classIdParamSchema, 'params'), async (req, res, next) => {
  try {
    const { class_id } = req.params;
    const { section_id, academic_year } = req.query;

    let studentWhere = 'WHERE s.class_id = ? AND s.status = "active"';
    const studentParams = [class_id];
    if (section_id && section_id !== 'null' && section_id !== 'undefined') {
      studentWhere += ' AND s.section_id = ?';
      studentParams.push(section_id);
    }

    const [students] = await db.query(`
      SELECT s.id, s.first_name, s.last_name, s.registration_no, s.roll_no, s.ledger_pana_no
      FROM students s
      ${studentWhere}
      ORDER BY s.roll_no ASC, s.first_name ASC
    `, studentParams);

    const studentIds = students.map(s => s.id);
    let existingMap = {};
    if (studentIds.length > 0) {
      const [existing] = await db.query(
        `SELECT student_id, opening_amount, opening_date, remarks FROM student_opening_balances
         WHERE fee_item_id IS NULL AND academic_year = ? AND student_id IN (?)`,
        [academic_year || null, studentIds]
      );
      existing.forEach(e => { existingMap[e.student_id] = e; });
    }

    const result = students.map(s => ({
      student_id: s.id,
      student_name: `${s.first_name} ${s.last_name || ''}`.trim(),
      registration_no: s.registration_no,
      roll_no: s.roll_no,
      ledger_pana_no: s.ledger_pana_no,
      opening_amount: existingMap[s.id]?.opening_amount ?? '',
      opening_date: existingMap[s.id]?.opening_date ?? '',
      remarks: existingMap[s.id]?.remarks ?? '',
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ─── UPSERT opening balances for a class (class-wise tab) ───────────────
router.post(
  '/class',
  requireRole('admin', 'coordinator', 'accountant'),
  validate(postClassBodySchema),
  async (req, res, next) => {
    try {
      const { students, academic_year } = req.body;

      for (const s of students) {
        const amt = parseFloat(s.opening_amount) || 0;
        await db.query(`
          INSERT INTO student_opening_balances (student_id, fee_item_id, opening_amount, opening_date, academic_year, remarks)
          VALUES (?, NULL, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE opening_amount = VALUES(opening_amount), opening_date = VALUES(opening_date), remarks = VALUES(remarks), academic_year = VALUES(academic_year)
        `, [s.student_id, amt, s.opening_date || null, academic_year || null, s.remarks || null]);
      }

      res.json({ message: 'Opening balances saved successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// ─── DELETE a single opening balance entry ───────────────────────────────────
router.delete(
  '/:id',
  requireRole('admin', 'coordinator', 'accountant'),
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      await db.query(`DELETE FROM student_opening_balances WHERE id = ?`, [req.params.id]);
      res.json({ message: 'Deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
