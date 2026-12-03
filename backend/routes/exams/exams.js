const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const examBodySchema = z.object({
  date:     z.string().trim().min(1),
  subject:  z.string().trim().min(1).max(200),
  roomIds:  z.array(z.union([z.number(), z.string()])).optional().nullable(),
  classIds: z.array(z.union([z.number(), z.string()])).optional().nullable(),
});

// ==========================================
// 2. Helpers
// ==========================================

/**
 * If the `exams` table doesn't exist yet, fall back gracefully instead of 500ing.
 * Only used for the GET listing which is a non-critical read.
 */
const isTableMissingError = (err) =>
  err && (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_TABLE_ERROR');

// ==========================================
// 3. Route Handlers
// ==========================================

// GET /api/exams — list all exams
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT id, date, subject, room_ids, class_ids FROM exams');
    res.json(rows);
  } catch (err) {
    if (isTableMissingError(err)) return res.json([]);
    next(err);
  }
});

// POST /api/exams — create a new exam
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(examBodySchema),
  async (req, res, next) => {
    try {
      const { date, subject, roomIds, classIds } = req.body;
      const [result] = await db.query(
        'INSERT INTO exams (date, subject, room_ids, class_ids) VALUES (?, ?, ?, ?)',
        [date, subject, roomIds ? JSON.stringify(roomIds) : null, classIds ? JSON.stringify(classIds) : null]
      );
      const [rows] = await db.query(
        'SELECT id, date, subject, room_ids, class_ids FROM exams WHERE id = ?',
        [result.insertId]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
