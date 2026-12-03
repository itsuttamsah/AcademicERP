const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const publishQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const toggleBodySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  shift_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  is_published: z.boolean().optional().default(false),
  user_name:    z.string().trim().max(200).optional().nullable(),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET publish status for shifts of a specific exam type
router.get('/', validate(publishQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id } = req.query;
  try {
    const [rows] = await db.query(
      'SELECT shift_id, is_published FROM seat_view_publish WHERE exam_type_id = ?',
      [exam_type_id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST toggle publish status
router.post(
  '/toggle',
  requireRole('admin', 'coordinator'),
  validate(toggleBodySchema),
  async (req, res, next) => {
    try {
      const { exam_type_id, shift_id, is_published, user_name } = req.body;
      const publishValue = is_published ? 1 : 0;
      const publishedAt  = is_published ? new Date() : null;

      await db.query(
        `INSERT INTO seat_view_publish (exam_type_id, shift_id, is_published, published_at, published_by)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
         is_published = VALUES(is_published),
         published_at = VALUES(published_at),
         published_by = VALUES(published_by)`,
        [exam_type_id, shift_id, publishValue, publishedAt, user_name || 'Admin']
      );
      res.json({ success: true, message: 'Publish status updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
