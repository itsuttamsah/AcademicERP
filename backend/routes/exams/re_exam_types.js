const express = require('express');
const router = express.Router();
const { z } = require('zod');
const pool = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const reExamTypePayloadSchema = z.object({
  name: z.string().trim().min(1, 'Exam name is required').max(150),
  display_name: z.string().trim().max(150).optional().nullable().default(''),
  order_no: z
    .union([z.number(), z.string().transform(Number)])
    .optional()
    .default(0),
  for_exam_id: z
    .union([z.number(), z.string().transform(v => (v ? Number(v) : null))])
    .optional()
    .nullable(),
  result_date: z.string().trim().max(50).optional().nullable().default(''),
  result_time: z.string().trim().max(50).optional().nullable().default(''),
  classwise_result: z
    .union([z.boolean(), z.number().transform(v => Boolean(v))])
    .optional()
    .default(false),
  is_active: z
    .union([z.boolean(), z.number().transform(v => Boolean(v))])
    .optional()
    .default(true),
  display_year_bs: z.string().trim().max(50).optional().nullable().default(''),
  display_year_ad: z.string().trim().max(50).optional().nullable().default(''),
  teacher_deadline_date: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(''),
  teacher_deadline_time: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(''),
  admin_deadline_date: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(''),
  admin_deadline_time: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(''),
  for_online_exam: z
    .union([z.boolean(), z.number().transform(v => Boolean(v))])
    .optional()
    .default(false),
  academic_year: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .default('')
});

const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'Invalid re-exam type ID parameter')
    .transform(Number)
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/re-exam-types
 * Retrieves all re-exam types with optional academic_year and for_exam_id filters.
 */
router.get('/', async (req, res, next) => {
  try {
    const { academic_year, for_exam_id } = req.query;
    let query = `
      SELECT ret.*, et.name AS for_exam_name, et.display_name AS for_exam_display_name
      FROM re_exam_types ret
      LEFT JOIN exam_types et ON et.id = ret.for_exam_id
      WHERE 1=1
    `;
    const params = [];

    if (academic_year) {
      query += ' AND ret.academic_year = ?';
      params.push(academic_year);
    }
    if (for_exam_id) {
      query += ' AND ret.for_exam_id = ?';
      params.push(for_exam_id);
    }

    query += ' ORDER BY ret.order_no ASC, ret.id ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/re-exam-types/:id
 * Retrieves a single re-exam type by ID.
 */
router.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT ret.*, et.name AS for_exam_name, et.display_name AS for_exam_display_name
       FROM re_exam_types ret
       LEFT JOIN exam_types et ON et.id = ret.for_exam_id
       WHERE ret.id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Re-exam type not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/re-exam-types
 * Creates a new re-exam type.
 */
router.post(
  '/',
  requireRole('admin', 'superadmin', 'coordinator'),
  validate(reExamTypePayloadSchema),
  async (req, res, next) => {
    try {
      const {
        name,
        display_name,
        order_no,
        for_exam_id,
        result_date,
        result_time,
        classwise_result,
        is_active,
        teacher_deadline_date,
        teacher_deadline_time,
        admin_deadline_date,
        admin_deadline_time,
        for_online_exam,
        display_year_bs,
        display_year_ad,
        academic_year
      } = req.body;

      const [result] = await pool.query(
        `INSERT INTO re_exam_types
          (name, display_name, order_no, for_exam_id, result_date, result_time,
           classwise_result, is_active, teacher_deadline_date, teacher_deadline_time,
           admin_deadline_date, admin_deadline_time, for_online_exam,
           display_year_bs, display_year_ad, academic_year)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          name,
          display_name || '',
          order_no || 0,
          for_exam_id || null,
          result_date || '',
          result_time || '',
          classwise_result ? 1 : 0,
          is_active ? 1 : 0,
          teacher_deadline_date || '',
          teacher_deadline_time || '',
          admin_deadline_date || '',
          admin_deadline_time || '',
          for_online_exam ? 1 : 0,
          display_year_bs || '',
          display_year_ad || '',
          academic_year || ''
        ]
      );

      const [rows] = await pool.query(
        `SELECT ret.*, et.name AS for_exam_name
         FROM re_exam_types ret
         LEFT JOIN exam_types et ON et.id = ret.for_exam_id
         WHERE ret.id = ?`,
        [result.insertId]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/re-exam-types/:id
 * Updates an existing re-exam type.
 */
router.put(
  '/:id',
  requireRole('admin', 'superadmin', 'coordinator'),
  validate(idParamSchema, 'params'),
  validate(reExamTypePayloadSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const {
        name,
        display_name,
        order_no,
        for_exam_id,
        result_date,
        result_time,
        classwise_result,
        is_active,
        teacher_deadline_date,
        teacher_deadline_time,
        admin_deadline_date,
        admin_deadline_time,
        for_online_exam,
        display_year_bs,
        display_year_ad,
        academic_year
      } = req.body;

      const [existing] = await pool.query('SELECT id FROM re_exam_types WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ success: false, error: 'Re-exam type not found' });
      }

      await pool.query(
        `UPDATE re_exam_types SET
          name = ?, display_name = ?, order_no = ?, for_exam_id = ?,
          result_date = ?, result_time = ?, classwise_result = ?, is_active = ?,
          teacher_deadline_date = ?, teacher_deadline_time = ?,
          admin_deadline_date = ?, admin_deadline_time = ?, for_online_exam = ?,
          display_year_bs = ?, display_year_ad = ?, academic_year = ?
         WHERE id = ?`,
        [
          name,
          display_name || '',
          order_no || 0,
          for_exam_id || null,
          result_date || '',
          result_time || '',
          classwise_result ? 1 : 0,
          is_active ? 1 : 0,
          teacher_deadline_date || '',
          teacher_deadline_time || '',
          admin_deadline_date || '',
          admin_deadline_time || '',
          for_online_exam ? 1 : 0,
          display_year_bs || '',
          display_year_ad || '',
          academic_year || '',
          id
        ]
      );

      const [rows] = await pool.query(
        `SELECT ret.*, et.name AS for_exam_name
         FROM re_exam_types ret
         LEFT JOIN exam_types et ON et.id = ret.for_exam_id
         WHERE ret.id = ?`,
        [id]
      );
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/re-exam-types/:id
 * Removes a re-exam type if no operational records depend on it.
 */
router.delete(
  '/:id',
  requireRole('admin', 'superadmin'),
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      const dependencies = [
        ['Examiner Schedules', 'SELECT COUNT(*) AS cnt FROM examiner_schedules WHERE re_exam_id = ?'],
        ['Re-Exam Rooms', 'SELECT COUNT(*) AS cnt FROM re_exam_rooms WHERE re_exam_id = ?'],
        ['Re-Exam Shift Plans', 'SELECT COUNT(*) AS cnt FROM re_exam_shift_plans WHERE re_exam_id = ?']
      ];

      const checks = await Promise.all(
        dependencies.map(async ([label, query]) => {
          try {
            const [rows] = await pool.query(query, [id]);
            return rows[0]?.cnt > 0 ? label : null;
          } catch {
            return null;
          }
        })
      );
      const usedBy = checks.filter(Boolean);

      if (usedBy.length > 0) {
        return res.status(409).json({
          success: false,
          error: `Cannot delete this re-exam type because it is in use by: ${usedBy.join(', ')}. Deactivate it instead.`,
          code: 'FOREIGN_KEY_CONSTRAINT'
        });
      }

      const [result] = await pool.query('DELETE FROM re_exam_types WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, error: 'Re-exam type not found' });
      }

      res.json({ success: true, message: 'Re-exam type deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
