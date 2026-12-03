const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const listQuerySchema = z.object({
  academic_year: z.string().trim().optional(),
});

const groupItemSchema = z.object({
  exam_group_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  per_percent:     z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  display_name:    z.string().trim().max(200).optional().default(''),
  calc_attendance: z.boolean().optional().default(false),
});

const groupBodySchema = z.object({
  name:             z.string().trim().min(1).max(200),
  display_name:     z.string().trim().max(200).optional().default(''),
  result_date:      z.string().trim().optional().default(''),
  result_time:      z.string().trim().optional().default(''),
  order_no:         z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().default(0),
  display_year_bs:  z.string().trim().optional().default(''),
  display_year_ad:  z.string().trim().optional().default(''),
  academic_year:    z.string().trim().optional().default(''),
  rows:             z.array(groupItemSchema).optional().default([]),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET all parent groups
router.get('/', validate(listQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { academic_year } = req.query;
    let query = 'SELECT * FROM parent_exam_groups';
    const params = [];
    if (academic_year) {
      query += ' WHERE academic_year = ?';
      params.push(academic_year);
    }
    query += ' ORDER BY order_no ASC, id ASC';
    const [groups] = await db.query(query, params);

    // Fetch items for each parent group
    for (const group of groups) {
      const [rows] = await db.query(
        'SELECT * FROM parent_exam_group_items WHERE parent_group_id = ?',
        [group.id]
      );
      group.rows = rows.map(r => ({
        id:              r.id,
        exam_group_id:   r.exam_group_id,
        per_percent:     String(r.per_percent),
        display_name:    r.display_name || '',
        calc_attendance: !!r.calc_attendance,
      }));
    }

    res.json(groups);
  } catch (err) {
    next(err);
  }
});

// POST create parent group
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(groupBodySchema),
  async (req, res, next) => {
    const { name, display_name, result_date, result_time, order_no, display_year_bs, display_year_ad, rows, academic_year } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [groupRes] = await conn.query(
        `INSERT INTO parent_exam_groups
          (name, display_name, result_date, result_time, order_no, display_year_bs, display_year_ad, academic_year)
         VALUES (?,?,?,?,?,?,?,?)`,
        [name, display_name, result_date, result_time, order_no, display_year_bs, display_year_ad, academic_year]
      );
      const parentGroupId = groupRes.insertId;

      for (const item of rows) {
        await conn.query(
          `INSERT INTO parent_exam_group_items
            (parent_group_id, exam_group_id, per_percent, display_name, calc_attendance)
           VALUES (?,?,?,?,?)`,
          [parentGroupId, item.exam_group_id || null, parseFloat(item.per_percent) || 0, item.display_name, item.calc_attendance ? 1 : 0]
        );
      }

      await conn.commit();
      res.status(201).json({ success: true, id: parentGroupId });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// PUT update parent group
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(groupBodySchema),
  async (req, res, next) => {
    const { id } = req.params;
    const { name, display_name, result_date, result_time, order_no, display_year_bs, display_year_ad, rows, academic_year } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `UPDATE parent_exam_groups SET
          name=?, display_name=?, result_date=?, result_time=?, order_no=?, display_year_bs=?, display_year_ad=?, academic_year=?
         WHERE id=?`,
        [name, display_name, result_date, result_time, order_no, display_year_bs, display_year_ad, academic_year, id]
      );

      // Replace items (delete + re-insert)
      await conn.query('DELETE FROM parent_exam_group_items WHERE parent_group_id = ?', [id]);
      for (const item of rows) {
        await conn.query(
          `INSERT INTO parent_exam_group_items
            (parent_group_id, exam_group_id, per_percent, display_name, calc_attendance)
           VALUES (?,?,?,?,?)`,
          [id, item.exam_group_id || null, parseFloat(item.per_percent) || 0, item.display_name, item.calc_attendance ? 1 : 0]
        );
      }

      await conn.commit();
      res.json({ success: true, message: 'Parent exam group updated successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// DELETE parent group
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  async (req, res, next) => {
    const { id } = req.params;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM parent_exam_group_items WHERE parent_group_id = ?', [id]);
      await conn.query('DELETE FROM parent_exam_groups WHERE id = ?', [id]);
      await conn.commit();
      res.json({ success: true, message: 'Parent exam group deleted successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
