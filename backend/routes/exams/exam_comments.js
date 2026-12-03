const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const commentBodySchema = z.object({
  title:        z.string().trim().min(1).max(200),
  comment_text: z.string().trim().min(1).max(1000),
  category:     z.string().trim().max(100).optional().default('General'),
  is_active:    z.boolean().optional().default(true),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET all comments
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM exam_comments ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST new comment
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(commentBodySchema),
  async (req, res, next) => {
    try {
      const { title, comment_text, category, is_active } = req.body;
      const [result] = await db.query(
        'INSERT INTO exam_comments (title, comment_text, category, is_active) VALUES (?, ?, ?, ?)',
        [title, comment_text, category, is_active ? 1 : 0]
      );
      res.json({ success: true, id: result.insertId });
    } catch (err) {
      next(err);
    }
  }
);

// PUT update comment
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(commentBodySchema),
  async (req, res, next) => {
    try {
      const { title, comment_text, category, is_active } = req.body;
      await db.query(
        'UPDATE exam_comments SET title = ?, comment_text = ?, category = ?, is_active = ? WHERE id = ?',
        [title, comment_text, category, is_active ? 1 : 0, req.params.id]
      );
      res.json({ success: true, message: 'Comment updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE comment
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  async (req, res, next) => {
    try {
      await db.query('DELETE FROM exam_comments WHERE id = ?', [req.params.id]);
      res.json({ success: true, message: 'Comment deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
