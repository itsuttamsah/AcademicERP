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
  exam_type_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  per_percent:      z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  display_name:     z.string().trim().max(200).optional().default(''),
  calc_attendance:  z.boolean().optional().default(false),
  show_grading_sub: z.boolean().optional().default(false),
});

const groupBodySchema = z.object({
  name:             z.string().trim().min(1).max(200),
  display_name:     z.string().trim().max(200).optional().default(''),
  current_exam_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  result_date:      z.string().trim().optional().default(''),
  result_time:      z.string().trim().optional().default(''),
  order_no:         z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().default(0),
  is_active:        z.boolean().optional().default(true),
  display_year_bs:  z.string().trim().optional().default(''),
  display_year_ad:  z.string().trim().optional().default(''),
  academic_year:    z.string().trim().optional().default(''),
  rows:             z.array(groupItemSchema).optional().default([]),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// GET all exam type groups
router.get('/', validate(listQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { academic_year } = req.query;
    let query = 'SELECT * FROM exam_type_groups';
    const params = [];
    if (academic_year) {
      query += ' WHERE academic_year = ?';
      params.push(academic_year);
    }
    query += ' ORDER BY order_no ASC, id ASC';
    const [groups] = await db.query(query, params);

    // Fetch items for each group
    for (const group of groups) {
      const [rows] = await db.query(
        'SELECT * FROM exam_type_group_items WHERE group_id = ?',
        [group.id]
      );
      group.rows = rows.map(r => ({
        id:               r.id,
        exam_type_id:     r.exam_type_id,
        per_percent:      String(r.per_percent),
        display_name:     r.display_name || '',
        calc_attendance:  !!r.calc_attendance,
        show_grading_sub: !!r.show_grading_sub,
      }));
    }

    res.json(groups);
  } catch (err) {
    next(err);
  }
});

// POST create exam type group
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(groupBodySchema),
  async (req, res, next) => {
    const { name, display_name, current_exam_id, result_date, result_time, order_no, is_active, display_year_bs, display_year_ad, rows, academic_year } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [groupRes] = await conn.query(
        `INSERT INTO exam_type_groups
          (name, display_name, current_exam_id, result_date, result_time, order_no, is_active, display_year_bs, display_year_ad, academic_year)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [name, display_name, current_exam_id || null, result_date, result_time, order_no, is_active ? 1 : 0, display_year_bs, display_year_ad, academic_year]
      );
      const groupId = groupRes.insertId;

      for (const item of rows) {
        await conn.query(
          `INSERT INTO exam_type_group_items
            (group_id, exam_type_id, per_percent, display_name, calc_attendance, show_grading_sub)
           VALUES (?,?,?,?,?,?)`,
          [groupId, item.exam_type_id || null, parseFloat(item.per_percent) || 0, item.display_name, item.calc_attendance ? 1 : 0, item.show_grading_sub ? 1 : 0]
        );
      }

      await conn.commit();
      res.status(201).json({ success: true, id: groupId });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// PUT update exam type group
router.put(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(groupBodySchema),
  async (req, res, next) => {
    const { id } = req.params;
    const { name, display_name, current_exam_id, result_date, result_time, order_no, is_active, display_year_bs, display_year_ad, rows, academic_year } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `UPDATE exam_type_groups SET
          name=?, display_name=?, current_exam_id=?, result_date=?, result_time=?, order_no=?, is_active=?, display_year_bs=?, display_year_ad=?, academic_year=?
         WHERE id=?`,
        [name, display_name, current_exam_id || null, result_date, result_time, order_no, is_active ? 1 : 0, display_year_bs, display_year_ad, academic_year, id]
      );

      // Replace items (delete + re-insert)
      await conn.query('DELETE FROM exam_type_group_items WHERE group_id = ?', [id]);
      for (const item of rows) {
        await conn.query(
          `INSERT INTO exam_type_group_items
            (group_id, exam_type_id, per_percent, display_name, calc_attendance, show_grading_sub)
           VALUES (?,?,?,?,?,?)`,
          [id, item.exam_type_id || null, parseFloat(item.per_percent) || 0, item.display_name, item.calc_attendance ? 1 : 0, item.show_grading_sub ? 1 : 0]
        );
      }

      await conn.commit();
      res.json({ success: true, message: 'Exam type group updated successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// DELETE exam type group
router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  async (req, res, next) => {
    const { id } = req.params;
    try {
      // Dependency check before deletion
      const [[parentCheck], [blockedCheck], [templateCheck]] = await Promise.all([
        db.query('SELECT COUNT(*) AS cnt FROM parent_exam_group_items WHERE exam_group_id = ?', [id]),
        db.query('SELECT COUNT(*) AS cnt FROM exam_blocked_group_marksheets WHERE group_id = ?', [id]),
        db.query('SELECT COUNT(*) AS cnt FROM exam_template_mappings WHERE group_id = ?', [id]),
      ]);

      const usedIn = [];
      if (parentCheck[0]?.cnt  > 0) usedIn.push('Parent Exam Groups');
      if (blockedCheck[0]?.cnt > 0) usedIn.push('Blocked Marksheets Configuration');
      if (templateCheck[0]?.cnt > 0) usedIn.push('Template Mappings');

      if (usedIn.length > 0) {
        return res.status(409).json({
          error: `Cannot delete this group because it is in use by: ${usedIn.join(', ')}.`,
        });
      }

      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM exam_type_group_items WHERE group_id = ?', [id]);
        await conn.query('DELETE FROM exam_type_groups WHERE id = ?', [id]);
        await conn.commit();
        res.json({ success: true, message: 'Exam type group deleted successfully' });
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
