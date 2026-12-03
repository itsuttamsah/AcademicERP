const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const shiftBodySchema = z.object({
  name:        z.string().trim().min(1).max(100),
  start_time:  z.string().trim().optional().nullable(),
  end_time:    z.string().trim().optional().nullable(),
  order_no:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().default(0),
  description: z.string().trim().max(500).optional().nullable(),
  is_active:   z.boolean().optional().default(true),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET all shifts
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM exam_shifts ORDER BY order_no ASC, id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST insert shift
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(shiftBodySchema),
  async (req, res, next) => {
    try {
      const { name, start_time, end_time, order_no, description, is_active } = req.body;
      const [result] = await db.query(
        'INSERT INTO exam_shifts (name, start_time, end_time, order_no, description, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [name, start_time || null, end_time || null, order_no ?? 0, description || '', is_active ? 1 : 0]
      );
      res.status(201).json({ success: true, id: result.insertId, ...req.body });
    } catch (err) {
      next(err);
    }
  }
);

// PUT update shift
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(shiftBodySchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { name, start_time, end_time, order_no, description, is_active } = req.body;
      await db.query(
        'UPDATE exam_shifts SET name = ?, start_time = ?, end_time = ?, order_no = ?, description = ?, is_active = ? WHERE id = ?',
        [name, start_time || null, end_time || null, order_no ?? 0, description || '', is_active ? 1 : 0, id]
      );
      res.json({ success: true, id, ...req.body });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE shift
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      await db.query('DELETE FROM exam_shifts WHERE id = ?', [id]);
      res.json({ success: true, message: 'Shift deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
