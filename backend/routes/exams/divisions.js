// backend/routes/exams/divisions.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ── Validation Schemas ────────────────────────────────────────────────────────
const divisionSchema = z.object({
  class_id: z.union([z.number(), z.string().transform(v => (v ? Number(v) : null))]).optional().nullable(),
  name: z.string().min(1, 'Division name is required'),
  description: z.string().optional().nullable(),
  min_percent: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  max_percent: z.union([z.number(), z.string().transform(Number)]).optional().default(100),
  is_active: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(true)
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid division ID').transform(Number)
});

// ── GET all divisions (with class name join) ─────────────────
router.get('/', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT d.*, c.name AS class_name
      FROM exam_divisions d
      LEFT JOIN classes c ON c.id = d.class_id
      ORDER BY d.id ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── POST create ───────────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator'), validate(divisionSchema), async (req, res, next) => {
  const { class_id, name, description, min_percent, max_percent, is_active } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO exam_divisions (class_id, name, description, min_percent, max_percent, is_active) VALUES (?,?,?,?,?,?)',
      [class_id || null, name.trim(), description || null, min_percent ?? 0, max_percent ?? 100, is_active ? 1 : 0]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    next(err);
  }
});

// ── PUT update ────────────────────────────────────────────────
router.put('/:id', requireRole('admin', 'coordinator'), validate(idParamSchema, 'params'), validate(divisionSchema), async (req, res, next) => {
  const { class_id, name, description, min_percent, max_percent, is_active } = req.body;
  try {
    await db.query(
      'UPDATE exam_divisions SET class_id=?, name=?, description=?, min_percent=?, max_percent=?, is_active=? WHERE id=?',
      [class_id || null, name.trim(), description || null, min_percent ?? 0, max_percent ?? 100, is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ── DELETE division (Protected) ──────────────────────────────
router.delete('/:id', requireRole('admin'), validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    return res.status(409).json({ 
      error: 'Divisions are foundational for result calculations. Please mark this division as "Inactive" instead of deleting it to preserve historical report logic.' 
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
