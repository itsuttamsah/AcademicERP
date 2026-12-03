// backend/routes/schedule/rooms.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const roomPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  capacity: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  layout: z.any().optional().nullable(),
});

const sendTableFallback = (res, err, next, fallback = []) => {
  if (err && (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_TABLE_ERROR')) {
    return res.json(fallback);
  }
  return next(err);
};

// GET /api/rooms - list all rooms
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT id, name, capacity, layout FROM rooms');
    res.json(rows);
  } catch (err) {
    sendTableFallback(res, err, next);
  }
});

// POST /api/rooms - create a new room
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(roomPayloadSchema),
  async (req, res, next) => {
    const { name, capacity, layout } = req.body;
    try {
      const [result] = await db.query(
        'INSERT INTO rooms (name, capacity, layout) VALUES (?, ?, ?)',
        [name, capacity, layout ? JSON.stringify(layout) : null]
      );
      const [rows] = await db.query('SELECT id, name, capacity, layout FROM rooms WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
