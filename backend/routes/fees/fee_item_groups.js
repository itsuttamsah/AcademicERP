const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const feeItemGroupPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(100),
  description: z.string().trim().max(255).optional().nullable().default(''),
  fee_item_ids: z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])).min(1, 'Select at least one fee item for this group'),
});

const studentGroupTagsSchema = z.object({
  academic_year: z.union([z.number(), z.string()]).optional().nullable(),
  academic_year_id: z.union([z.number(), z.string()]).optional().nullable(),
  tags: z.array(z.object({
    group_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    remarks: z.string().trim().max(255).optional().nullable(),
  })).default([]),
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid ID parameter').transform(Number),
});

const studentIdParamSchema = z.object({
  studentId: z.string().regex(/^\d+$/, 'Invalid student ID parameter').transform(Number),
});

const getAcademicYear = (req) => req.query.academic_year || req.body.academic_year || req.body.academic_year_id || null;

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/fee-item-groups
 * Retrieves all active fee item groups with their assigned item IDs.
 */
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [groups] = await db.query(
      'SELECT id, name, description, is_active FROM fee_item_groups WHERE is_active = 1 ORDER BY name ASC'
    );
    const [items] = await db.query('SELECT group_id, fee_item_id FROM fee_item_group_items');

    const itemsMap = {};
    items.forEach(i => {
      if (!itemsMap[i.group_id]) itemsMap[i.group_id] = [];
      itemsMap[i.group_id].push(i.fee_item_id);
    });

    const result = groups.map(g => ({ ...g, fee_item_ids: itemsMap[g.id] || [] }));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/fee-item-groups/:id
 * Retrieves a single group by ID.
 */
router.get('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
  const { id } = req.params;
  try {
    const [[group]] = await db.query(
      'SELECT id, name, description, is_active FROM fee_item_groups WHERE id = ?',
      [id]
    );
    if (!group) {
      return res.status(404).json({ success: false, error: 'Fee item group not found.' });
    }

    const [items] = await db.query('SELECT fee_item_id FROM fee_item_group_items WHERE group_id = ?', [id]);
    res.json({ ...group, fee_item_ids: items.map(i => i.fee_item_id) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/fee-item-groups
 * Creates a new fee item group.
 */
router.post('/', requireRole('admin', 'accountant', 'superadmin'), validate(feeItemGroupPayloadSchema), async (req, res, next) => {
  const { name, description, fee_item_ids } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO fee_item_groups (name, description) VALUES (?, ?)',
      [name.trim(), description || null]
    );
    const groupId = result.insertId;

    const values = fee_item_ids.map(fiId => [groupId, fiId]);
    await db.query('INSERT INTO fee_item_group_items (group_id, fee_item_id) VALUES ?', [values]);

    res.status(201).json({ success: true, id: groupId, message: 'Fee item group created successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/fee-item-groups/:id
 * Updates an existing fee item group.
 */
router.put('/:id', requireRole('admin', 'accountant', 'superadmin'), validate(idParamSchema, 'params'), validate(feeItemGroupPayloadSchema), async (req, res, next) => {
  const { id } = req.params;
  const { name, description, fee_item_ids } = req.body;

  try {
    await db.query(
      'UPDATE fee_item_groups SET name = ?, description = ? WHERE id = ?',
      [name.trim(), description || null, id]
    );

    await db.query('DELETE FROM fee_item_group_items WHERE group_id = ?', [id]);
    const values = fee_item_ids.map(fiId => [id, fiId]);
    await db.query('INSERT INTO fee_item_group_items (group_id, fee_item_id) VALUES ?', [values]);

    res.json({ success: true, message: 'Fee item group updated successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/fee-item-groups/:id
 * Removes a group if not assigned to any student.
 */
router.delete('/:id', requireRole('admin', 'accountant', 'superadmin'), validate(idParamSchema, 'params'), async (req, res, next) => {
  const { id } = req.params;
  try {
    const [[{ count }]] = await db.query(
      'SELECT COUNT(*) AS count FROM student_fee_item_groups WHERE group_id = ?',
      [id]
    );
    if (count > 0) {
      return res.status(409).json({
        success: false,
        error: `This group is assigned to ${count} student(s) and cannot be deleted. Remove those assignments first, or deactivate the group instead.`,
        code: 'FOREIGN_KEY_CONSTRAINT'
      });
    }
    await db.query('DELETE FROM fee_item_groups WHERE id = ?', [id]);
    res.json({ success: true, message: 'Fee item group deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/fee-item-groups/assigned/list?academic_year=
 */
router.get('/assigned/list', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  const academicYear = getAcademicYear(req);
  if (!academicYear) {
    return res.status(400).json({ success: false, error: 'academic_year is required.' });
  }

  try {
    const [rows] = await db.query(`
      SELECT
        s.id AS student_id,
        s.first_name, s.middle_name, s.last_name,
        s.roll_no,
        c.name AS class_name,
        GROUP_CONCAT(DISTINCT fig.name ORDER BY fig.name SEPARATOR ', ') AS groups,
        MAX(sfig.created_at) AS last_updated,
        GROUP_CONCAT(DISTINCT sfig.group_id ORDER BY sfig.group_id SEPARATOR ',') AS group_ids
      FROM student_fee_item_groups sfig
      JOIN students s ON s.id = sfig.student_id
      JOIN fee_item_groups fig ON fig.id = sfig.group_id
      LEFT JOIN classes c ON s.class_id = c.id
      WHERE sfig.academic_year_id = ?
      GROUP BY s.id, s.first_name, s.middle_name, s.last_name, s.roll_no, c.name
      ORDER BY last_updated DESC
    `, [academicYear]);

    const result = rows.map(r => ({
      student_id: r.student_id,
      student_name: [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' '),
      roll_no: r.roll_no,
      class_name: r.class_name,
      groups: r.groups,
      group_ids: r.group_ids ? r.group_ids.split(',').map(Number) : [],
      last_updated: r.last_updated
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/fee-item-groups/student/:studentId
 */
router.get('/student/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), async (req, res, next) => {
  const { studentId } = req.params;
  const academicYear = getAcademicYear(req);
  if (!academicYear) {
    return res.status(400).json({ success: false, error: 'academic_year is required.' });
  }

  try {
    const [[studentRow]] = await db.query(
      `SELECT s.id, s.first_name, s.middle_name, s.last_name, s.roll_no,
              c.name AS class_name, sec.name AS section_name
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.id
       LEFT JOIN sections sec ON s.section_id = sec.id
       WHERE s.id = ?`,
      [studentId]
    );
    if (!studentRow) {
      return res.status(404).json({ success: false, error: 'Student not found.' });
    }

    const student = {
      id: studentRow.id,
      name: [studentRow.first_name, studentRow.middle_name, studentRow.last_name].filter(Boolean).join(' '),
      roll_no: studentRow.roll_no,
      class_name: studentRow.class_name,
      section_name: studentRow.section_name
    };

    const [tags] = await db.query(
      'SELECT group_id, remarks FROM student_fee_item_groups WHERE student_id = ? AND academic_year_id = ?',
      [studentId, academicYear]
    );

    res.json({
      student,
      groupIds: tags.map(t => t.group_id),
      remarksByGroup: Object.fromEntries(tags.map(t => [t.group_id, t.remarks || '']))
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/fee-item-groups/student/:studentId
 */
router.post(
  '/student/:studentId',
  requireRole('admin', 'accountant', 'superadmin'),
  validate(studentIdParamSchema, 'params'),
  validate(studentGroupTagsSchema),
  async (req, res, next) => {
    const { studentId } = req.params;
    const { tags } = req.body;
    const academicYear = getAcademicYear(req);
    if (!academicYear) {
      return res.status(400).json({ success: false, error: 'academic_year is required.' });
    }

    try {
      await db.query(
        'DELETE FROM student_fee_item_groups WHERE student_id = ? AND academic_year_id = ?',
        [studentId, academicYear]
      );
      if (tags.length > 0) {
        const values = tags.map(t => [studentId, t.group_id, academicYear, t.remarks || null]);
        await db.query(
          'INSERT INTO student_fee_item_groups (student_id, group_id, academic_year_id, remarks) VALUES ?',
          [values]
        );
      }
      res.json({ success: true, message: 'Group assignments updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;