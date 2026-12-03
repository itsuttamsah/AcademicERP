// backend/routes/students/student_history.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const historyQuerySchema = z.object({
  academicYear: z.string().trim().optional(),
});

/**
 * GET /api/student-history/passout
 * Query: academicYear (optional) — filters by exact passout_year_id
 */
router.get(
  '/passout',
  requireRole('admin', 'coordinator', 'teacher'),
  validate(historyQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { academicYear } = req.query;
      const params = [];

      let query = `
        SELECT
          s.id,
          s.registration_no,
          CONCAT(s.first_name, ' ', COALESCE(s.middle_name, ''), ' ', s.last_name) AS student_name,
          c_current.name  AS current_class,
          c_passout.name  AS passout_class,
          ay.year_name    AS passout_year_name,
          s.passout_symbol_no,
          s.passout_gpa,
          s.passout_grade,
          s.passout_remarks,
          s.contact_no,
          s.email,
          s.status
        FROM students s
        LEFT JOIN classes       c_current ON c_current.id = s.class_id
        LEFT JOIN classes       c_passout ON c_passout.id = s.passout_class_id
        LEFT JOIN academic_years ay        ON ay.id        = s.passout_year_id
        WHERE s.status = 'passout'
      `;

      if (academicYear) {
        query += ` AND s.passout_year_id = ?`;
        params.push(academicYear);
      }

      query += ` ORDER BY ay.year_name DESC, s.first_name ASC`;

      const [rows] = await db.query(query, params);
      res.json(rows);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/student-history/left
 * Query: academicYear (optional) — filters by left_date falling within that academic year.
 * If omitted, returns ALL left students across all years.
 */
router.get(
  '/left',
  requireRole('admin', 'coordinator', 'teacher'),
  validate(historyQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { academicYear } = req.query;
      const params = [];

      let query = `
        SELECT
          s.id,
          s.registration_no,
          CONCAT(s.first_name, ' ', COALESCE(s.middle_name, ''), ' ', s.last_name) AS student_name,
          c.name AS current_class,
          s.left_date,
          s.left_reason,
          s.academic_year,
          s.status,
          s.contact_no,
          s.email
        FROM students s
        LEFT JOIN classes c ON c.id = s.class_id
        WHERE s.status = 'left'
      `;

      // Filter by the academic year the student LEFT (using left_date),
      // NOT their admission year (academic_year column).
      // academicYear format: "2081-82" where "2081" is the BS start year.
      if (academicYear) {
        const startBsYear = parseInt(String(academicYear).split('-')[0]);
        if (!isNaN(startBsYear)) {
          // BS year 2081 roughly = AD year 2024-25
          // Approximate AD calendar range: startBsYear - 56 to startBsYear - 55
          const adStart = `${startBsYear - 57}-04-01`;
          const adEnd   = `${startBsYear - 56}-03-31`;
          query += ` AND (s.left_date BETWEEN ? AND ? OR s.academic_year = ?)`;
          params.push(adStart, adEnd, academicYear);
        }
      }

      query += ` ORDER BY s.left_date DESC, s.first_name ASC`;

      const [rows] = await db.query(query, params);
      res.json(rows);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/student-history/count
 * Query: academicYear (optional)
 */
router.get(
  '/count',
  requireRole('admin', 'coordinator', 'teacher'),
  validate(historyQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { academicYear } = req.query;

      let passoutWhere = `WHERE status = 'passout'`;
      let leftWhere = `WHERE status = 'left'`;
      const passoutParams = [];
      const leftParams = [];

      if (academicYear) {
        passoutWhere += ` AND passout_year_id = ?`;
        passoutParams.push(academicYear);
        leftWhere += ` AND academic_year = ?`;
        leftParams.push(academicYear);
      }

      const [[passoutRow]] = await db.query(
        `SELECT COUNT(*) AS count FROM students ${passoutWhere}`,
        passoutParams
      );
      const [[leftRow]] = await db.query(
        `SELECT COUNT(*) AS count FROM students ${leftWhere}`,
        leftParams
      );

      res.json({
        passout: passoutRow?.count || 0,
        left: leftRow?.count || 0,
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;