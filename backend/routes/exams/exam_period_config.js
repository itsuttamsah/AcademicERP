const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const periodConfigQuerySchema = z.object({
  exam_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

const periodConfigBodySchema = z.object({
  exam_id:    z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  start_date: z.string().trim().optional().nullable(),
  end_date:   z.string().trim().optional().nullable(),
  holidays:   z.array(z.string()).optional().default([]),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET exam period config
router.get('/', validate(periodConfigQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id, class_id } = req.query;

  try {
    if (exam_id) {
      // Single record fetch
      const cId = class_id || 0;
      const [rows] = await db.query(
        'SELECT * FROM exam_period_config WHERE exam_id = ? AND class_id = ?',
        [exam_id, cId]
      );
      if (rows.length === 0) return res.json(null);

      const config = {
        ...rows[0],
        holidays: typeof rows[0].holidays === 'string' ? JSON.parse(rows[0].holidays) : (rows[0].holidays || []),
      };
      return res.json(config);
    } else {
      // List fetch
      const [rows] = await db.query(`
        SELECT ep.*, et.name as exam_name, COALESCE(c.name, 'All Classes') as class_name
        FROM exam_period_config ep
        JOIN exam_types et ON ep.exam_id = et.id
        LEFT JOIN classes c ON ep.class_id = c.id
        ORDER BY ep.exam_id, ep.class_id
      `);

      const list = rows.map(r => ({
        ...r,
        holidays: typeof r.holidays === 'string' ? JSON.parse(r.holidays) : (r.holidays || []),
      }));
      res.json(list);
    }
  } catch (err) {
    next(err);
  }
});

// POST exam period config (upsert)
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(periodConfigBodySchema),
  async (req, res, next) => {
    try {
      const { exam_id, class_id, start_date, end_date, holidays } = req.body;
      const cId = class_id || 0;
      const holidayJson = JSON.stringify(holidays || []);
      await db.query(
        `INSERT INTO exam_period_config (exam_id, class_id, start_date, end_date, holidays)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
         start_date = VALUES(start_date), end_date = VALUES(end_date), holidays = VALUES(holidays)`,
        [exam_id, cId, start_date || null, end_date || null, holidayJson]
      );
      res.json({ success: true, message: 'Exam period config saved successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE exam period config
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  async (req, res, next) => {
    try {
      await db.query('DELETE FROM exam_period_config WHERE id = ?', [req.params.id]);
      res.json({ success: true, message: 'Exam period config deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
