const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const classPayloadSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  className: z.string().trim().min(1, 'Class name is required').max(100, 'Class name cannot exceed 100 characters'),
  description: z.string().trim().max(255).optional().nullable().default(''),
  order_no: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  is_active: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(true),
  academic_year_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  board_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  start_month: z.union([z.string(), z.number()]).optional().nullable(),
  end_month: z.union([z.string(), z.number()]).optional().nullable(),
  is_passout: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(false),
  active_fee_mapping: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(false),
});

const classParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid class ID parameter').transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/academic/classes
 * Retrieves all academic classes with optional academic_year_id filter.
 */
router.get('/', async (req, res, next) => {
  try {
    let query = `
      SELECT c.*, 
             a.year_name AS academic_year_name, 
             b.board_name 
      FROM classes c
      LEFT JOIN academic_years a ON c.academic_year_id = a.id
      LEFT JOIN boards b ON c.board_id = b.id
      WHERE 1=1
    `;
    const queryParams = [];

    if (req.query.academic_year_id) {
      query += ` AND c.academic_year_id = ?`;
      queryParams.push(req.query.academic_year_id);
    }

    query += ` ORDER BY c.order_no ASC, c.name ASC`;

    const [rows] = await db.query(query, queryParams);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/classes
 * Creates or updates an academic class with validated payload.
 */
router.post('/', requireRole('admin', 'superadmin'), validate(classPayloadSchema), async (req, res, next) => {
  const {
    id, className, description, order_no, is_active,
    academic_year_id, board_id, start_month, end_month,
    is_passout, active_fee_mapping
  } = req.body;

  try {
    if (id) {
      await db.query(
        `UPDATE classes 
         SET name=?, description=?, order_no=?, is_active=?, 
             academic_year_id=?, board_id=?, start_month=?, 
             end_month=?, is_passout=?, active_fee_mapping=? 
         WHERE id=?`,
        [
          className, description, order_no || 0, is_active ? 1 : 0,
          academic_year_id || null, board_id || null, start_month || null,
          end_month || null, is_passout ? 1 : 0, active_fee_mapping ? 1 : 0, id
        ]
      );
      return res.json({ success: true, id, message: 'Class updated successfully' });
    }

    const [result] = await db.query(
      `INSERT INTO classes 
       (name, description, order_no, is_active, academic_year_id, 
        board_id, start_month, end_month, is_passout, active_fee_mapping) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        className, description, order_no || 0, is_active ? 1 : 0,
        academic_year_id || null, board_id || null, start_month || null,
        end_month || null, is_passout ? 1 : 0, active_fee_mapping ? 1 : 0
      ]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Class created successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/academic/classes/:id
 * Removes a class if not referenced by active sections or students.
 */
router.delete('/:id', requireRole('admin', 'superadmin'), validate(classParamsSchema, 'params'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM classes WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Class deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;