// backend/routes/schedule/class_shifts.js
const express = require('express');
const router  = express.Router();
const { z } = require('zod');
const db      = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// Ensure late_notification_time column exists in class_shifts table
(async () => {
  try {
    const [cols] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'class_shifts' AND COLUMN_NAME = 'late_notification_time'`
    );
    if (cols.length === 0) {
      await db.query(`ALTER TABLE class_shifts ADD COLUMN late_notification_time TIME DEFAULT NULL AFTER absent_notification_time`);
    }
  } catch (_) {
    // safe ignore
  }
})();

const shiftPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  first_weekly_off: z.string().trim().optional().nullable(),
  second_weekly_off: z.string().trim().optional().nullable(),
  start_time: z.string().trim().min(1),
  end_time: z.string().trim().min(1),
  no_of_break: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  absent_notification_time: z.string().trim().optional().nullable(),
  late_notification_time: z.string().trim().optional().nullable(),
  for_online: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
});

const idParamSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

// GET all
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM class_shifts ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(shiftPayloadSchema),
  async (req, res, next) => {
    try {
      const { name, first_weekly_off, second_weekly_off, start_time, end_time,
              no_of_break, absent_notification_time, late_notification_time, for_online, is_active } = req.body;
      const [r] = await db.query(
        `INSERT INTO class_shifts
          (name, first_weekly_off, second_weekly_off, start_time, end_time,
           no_of_break, absent_notification_time, late_notification_time, for_online, is_active)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [name.trim(), first_weekly_off || null, second_weekly_off || null,
         start_time, end_time, no_of_break || 0,
         absent_notification_time || null, late_notification_time || null, for_online ? 1 : 0, is_active ? 1 : 0]
      );
      const [rows] = await db.query('SELECT * FROM class_shifts WHERE id = ?', [r.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// PUT
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(idParamSchema, 'params'),
  validate(shiftPayloadSchema),
  async (req, res, next) => {
    try {
      const { name, first_weekly_off, second_weekly_off, start_time, end_time,
              no_of_break, absent_notification_time, late_notification_time, for_online, is_active } = req.body;
      await db.query(
        `UPDATE class_shifts SET
          name=?, first_weekly_off=?, second_weekly_off=?, start_time=?, end_time=?,
          no_of_break=?, absent_notification_time=?, late_notification_time=?, for_online=?, is_active=?
         WHERE id=?`,
        [name.trim(), first_weekly_off || null, second_weekly_off || null,
         start_time, end_time, no_of_break || 0,
         absent_notification_time || null, late_notification_time || null, for_online ? 1 : 0, is_active ? 1 : 0, req.params.id]
      );
      const [rows] = await db.query('SELECT * FROM class_shifts WHERE id = ?', [req.params.id]);
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      await db.query('DELETE FROM class_shifts WHERE id = ?', [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
