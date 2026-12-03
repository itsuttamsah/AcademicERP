// backend/routes/academic/grades.js
const express = require('express');
const router  = express.Router();
const { z } = require('zod');
const db      = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ── Validation Schemas ──────────────────────────────────────────────
const gradePayloadSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  name: z.string().trim().min(1, 'Name is required.').max(50),
  description: z.string().trim().max(255).optional().nullable(),
  min_percent: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  max_percent: z.union([z.number(), z.string().transform(Number)]).optional().default(100),
  grade_point: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  subject_type: z.string().trim().max(50).optional().default('Major'),
  is_active: z.boolean().optional().default(true),
});

const idParamSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

// ── GET all grades (with class name join) ────────────────────
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT g.*, c.name AS class_name
      FROM exam_grades g
      LEFT JOIN classes c ON c.id = g.class_id
      ORDER BY g.id ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── POST create ───────────────────────────────────────────────
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(gradePayloadSchema),
  async (req, res, next) => {
    const { class_id, name, description, min_percent, max_percent, grade_point, subject_type, is_active } = req.body;
    try {
      const [result] = await db.query(
        'INSERT INTO exam_grades (class_id, name, description, min_percent, max_percent, grade_point, subject_type, is_active) VALUES (?,?,?,?,?,?,?,?)',
        [
          class_id || null, 
          name.trim(), 
          description || null, 
          min_percent ?? 0, 
          max_percent ?? 100, 
          grade_point ?? 0,
          subject_type || 'Major',
          is_active ? 1 : 0
        ]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      next(err);
    }
  }
);

// ── PUT update ────────────────────────────────────────────────
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(idParamSchema, 'params'),
  validate(gradePayloadSchema),
  async (req, res, next) => {
    const { class_id, name, description, min_percent, max_percent, grade_point, subject_type, is_active } = req.body;
    try {
      await db.query(
        'UPDATE exam_grades SET class_id=?, name=?, description=?, min_percent=?, max_percent=?, grade_point=?, subject_type=?, is_active=? WHERE id=?',
        [
          class_id || null, 
          name.trim(), 
          description || null, 
          min_percent ?? 0, 
          max_percent ?? 100, 
          grade_point ?? 0,
          subject_type || 'Major',
          is_active ? 1 : 0, 
          req.params.id
        ]
      );
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE ───────────────────────────────────────────────────
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      return res.status(409).json({ 
        error: 'Grades are foundational for result calculations. Please mark this grade as "Inactive" instead of deleting it to preserve historical report logic.' 
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
