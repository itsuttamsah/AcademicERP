// backend/routes/schedule/class_periods.js
const express = require('express');
const router  = express.Router();
const { z } = require('zod');
const db      = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const shiftIdParamSchema = z.object({
  shift_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const savePeriodsBodySchema = z.object({
  periods: z.array(
    z.object({
      period_no: z.union([z.number(), z.string().transform(Number)]),
      start_time: z.string().trim().min(1),
      end_time: z.string().trim().min(1),
      duration_minutes: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      is_break: z.boolean().optional().default(false),
      break_label: z.string().trim().max(100).optional().nullable(),
    })
  ),
});

// GET all periods (optionally filter by shift)
router.get('/', async (req, res, next) => {
  try {
    const { shift_id } = req.query;
    let sql = `
      SELECT cp.*, cs.name AS shift_name
      FROM class_periods cp
      JOIN class_shifts cs ON cs.id = cp.shift_id
    `;
    const params = [];
    if (shift_id) { sql += ' WHERE cp.shift_id = ?'; params.push(shift_id); }
    sql += ' ORDER BY cp.shift_id ASC, cp.period_no ASC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET summary: one row per shift showing count
router.get('/summary', async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT cs.id AS shift_id, cs.name AS shift_name,
             COUNT(CASE WHEN cp.is_break=0 THEN 1 END) AS no_of_period
      FROM class_shifts cs
      LEFT JOIN class_periods cp ON cp.shift_id = cs.id
      GROUP BY cs.id, cs.name
      ORDER BY cs.id ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST — save full period set for a shift (replace all)
router.post(
  '/shift/:shift_id',
  requireRole('admin', 'coordinator'),
  validate(shiftIdParamSchema, 'params'),
  validate(savePeriodsBodySchema),
  async (req, res, next) => {
    const { shift_id } = req.params;
    const { periods } = req.body;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM class_periods WHERE shift_id = ?', [shift_id]);
      for (const p of periods) {
        await conn.query(
          `INSERT INTO class_periods
            (shift_id, period_no, start_time, end_time, duration_minutes, is_break, break_label)
           VALUES (?,?,?,?,?,?,?)`,
          [
            shift_id, p.period_no, p.start_time, p.end_time,
            p.duration_minutes, p.is_break ? 1 : 0, p.break_label || null
          ]
        );
      }
      await conn.commit();
      const [rows] = await db.query('SELECT * FROM class_periods WHERE shift_id = ? ORDER BY period_no ASC', [shift_id]);
      res.json(rows);
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// DELETE all periods for a shift
router.delete(
  '/shift/:shift_id',
  requireRole('admin', 'coordinator'),
  validate(shiftIdParamSchema, 'params'),
  async (req, res, next) => {
    try {
      await db.query('DELETE FROM class_periods WHERE shift_id = ?', [req.params.shift_id]);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
