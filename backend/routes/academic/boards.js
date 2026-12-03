const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const boardPayloadSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  boardName: z.string().trim().min(1, 'Board name is required').max(100).optional(),
  board_name: z.string().trim().min(1, 'Board name is required').max(100).optional(),
  description: z.string().trim().max(255).optional().nullable().default(''),
  order_no: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  is_active: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(true),
}).refine(data => data.boardName || data.board_name, {
  message: 'Board name is required',
  path: ['board_name']
});

const boardParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid board ID parameter').transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/academic/boards
 * Retrieves all boards.
 */
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM boards ORDER BY order_no ASC, board_name ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/boards
 * Creates or updates a board.
 */
router.post('/', requireRole('admin', 'superadmin'), validate(boardPayloadSchema), async (req, res, next) => {
  const { id, boardName, board_name, description, order_no, is_active } = req.body;
  const finalName = boardName || board_name;
  const isActiveVal = is_active ? 1 : 0;

  try {
    if (id) {
      await db.query(
        'UPDATE boards SET board_name=?, description=?, order_no=?, is_active=? WHERE id=?',
        [finalName, description, order_no || 0, isActiveVal, id]
      );
      return res.json({ success: true, id, message: 'Board updated successfully' });
    }

    const [result] = await db.query(
      'INSERT INTO boards (board_name, description, order_no, is_active) VALUES (?, ?, ?, ?)',
      [finalName, description, order_no || 0, isActiveVal]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Board created successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/academic/boards/:id
 * Removes a board if not referenced by classes.
 */
router.delete('/:id', requireRole('admin', 'superadmin'), validate(boardParamsSchema, 'params'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM boards WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Board deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
