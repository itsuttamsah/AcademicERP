// backend/routes/schedule/assignments.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const assignmentPayloadSchema = z.object({
  examId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  roomId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  studentId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  seatRow: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  seatCol: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const sendTableFallback = (res, err, next, fallback = []) => {
  if (err && (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_TABLE_ERROR')) {
    return res.json(fallback);
  }
  return next(err);
};

// GET /api/assignments - list all assignments
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT id, exam_id, room_id, student_id, seat_row, seat_col FROM assignments');
    res.json(rows);
  } catch (err) {
    sendTableFallback(res, err, next);
  }
});

// POST /api/assignments - create a new assignment
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(assignmentPayloadSchema),
  async (req, res, next) => {
    const { examId, roomId, studentId, seatRow, seatCol } = req.body;
    try {
      const [result] = await db.query(
        'INSERT INTO assignments (exam_id, room_id, student_id, seat_row, seat_col) VALUES (?, ?, ?, ?, ?)',
        [examId, roomId, studentId, seatRow, seatCol]
      );
      const [rows] = await db.query('SELECT id, exam_id, room_id, student_id, seat_row, seat_col FROM assignments WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
