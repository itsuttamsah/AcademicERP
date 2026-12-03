const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const getAcademicYear = (req) => req.query.academic_year || req.body.academic_year || null;

// ==========================================
// Zod Validation Schemas
// ==========================================

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.'),
  description: z.string().trim().optional().nullable(),
  is_full_waiver: z.union([z.boolean(), z.number()]).transform(Boolean).optional().default(false),
  fee_item_ids: z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])).optional().default([])
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid category ID').transform(Number)
});

const assignedQuerySchema = z.object({
  academic_year: z.string().min(1, 'academic_year is required.')
});

const studentParamSchema = z.object({
  studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number)
});

const studentQuerySchema = z.object({
  academic_year: z.string().min(1, 'academic_year is required.')
});

const studentExemptionBodySchema = z.object({
  academic_year: z.string().min(1, 'academic_year is required.'),
  tags: z.array(z.object({
    category_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    remarks: z.string().trim().optional().nullable()
  }))
});

// ── Categories ───────────────────────────────────────────────────────────
// GET /api/fee-exemptions/categories
// Returns every category with the list of fee item ids it exempts.
router.get('/categories', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [categories] = await db.query(
      'SELECT id, name, description, is_full_waiver, is_active FROM fee_exemption_categories WHERE is_active = 1 ORDER BY name ASC'
    );
    const [rules] = await db.query('SELECT exemption_category_id, fee_item_id FROM fee_exemption_rules');

    const rulesMap = {};
    rules.forEach(r => {
      if (!rulesMap[r.exemption_category_id]) rulesMap[r.exemption_category_id] = [];
      rulesMap[r.exemption_category_id].push(r.fee_item_id);
    });

    const result = categories.map(c => ({
      ...c,
      is_full_waiver: Boolean(c.is_full_waiver),
      fee_item_ids: rulesMap[c.id] || []
    }));
    res.json(result);
  } catch (error) {
    console.error('Error fetching exemption categories:', error);
    next(error);
  }
});

// POST /api/fee-exemptions/categories
// Body: { name, description, is_full_waiver, fee_item_ids: [] }
router.post('/categories', requireRole('admin', 'coordinator', 'accountant'), validate(categorySchema, 'body'), async (req, res, next) => {
  const { name, description, is_full_waiver, fee_item_ids } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO fee_exemption_categories (name, description, is_full_waiver) VALUES (?, ?, ?)',
      [name.trim(), description || null, is_full_waiver ? 1 : 0]
    );
    const categoryId = result.insertId;

    if (!is_full_waiver && Array.isArray(fee_item_ids) && fee_item_ids.length > 0) {
      const values = fee_item_ids.map(fiId => [categoryId, fiId]);
      await db.query('INSERT INTO fee_exemption_rules (exemption_category_id, fee_item_id) VALUES ?', [values]);
    }
    res.json({ id: categoryId, message: 'Exemption category created successfully.' });
  } catch (error) {
    console.error('Error creating exemption category:', error);
    next(error);
  }
});

// PUT /api/fee-exemptions/categories/:id
router.put('/categories/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), validate(categorySchema, 'body'), async (req, res, next) => {
  const { id } = req.params;
  const { name, description, is_full_waiver, fee_item_ids } = req.body;

  try {
    await db.query(
      'UPDATE fee_exemption_categories SET name = ?, description = ?, is_full_waiver = ? WHERE id = ?',
      [name.trim(), description || null, is_full_waiver ? 1 : 0, id]
    );

    // Replace the rule set wholesale — simpler and safe since rules have no other references.
    await db.query('DELETE FROM fee_exemption_rules WHERE exemption_category_id = ?', [id]);
    if (!is_full_waiver && Array.isArray(fee_item_ids) && fee_item_ids.length > 0) {
      const values = fee_item_ids.map(fiId => [id, fiId]);
      await db.query('INSERT INTO fee_exemption_rules (exemption_category_id, fee_item_id) VALUES ?', [values]);
    }
    res.json({ message: 'Exemption category updated successfully.' });
  } catch (error) {
    console.error('Error updating exemption category:', error);
    next(error);
  }
});

// DELETE /api/fee-exemptions/categories/:id
// Blocks deletion if any student is currently tagged with this category —
// same guard philosophy as fee_items delete: don't silently orphan data.
router.delete('/categories/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
  const { id } = req.params;
  try {
    const [[{ count }]] = await db.query(
      'SELECT COUNT(*) AS count FROM student_exemptions WHERE exemption_category_id = ?',
      [id]
    );
    if (count > 0) {
      return res.status(409).json({
        error: `This category is assigned to ${count} student(s) and cannot be deleted. Remove those assignments first, or deactivate the category instead.`
      });
    }
    await db.query('DELETE FROM fee_exemption_categories WHERE id = ?', [id]);
    res.json({ message: 'Exemption category deleted successfully.' });
  } catch (error) {
    console.error('Error deleting exemption category:', error);
    next(error);
  }
});

// ── Student assignment ──────────────────────────────────────────────────
// GET /api/fee-exemptions/assigned?academic_year=
// Summary list: every student who has at least one exemption tag this year.
// Must be registered before '/student/:studentId' for the same routing
// reason as elsewhere in fee_mappings.js.
router.get('/assigned', requireRole('admin', 'coordinator', 'accountant'), validate(assignedQuerySchema, 'query'), async (req, res, next) => {
  const academicYear = getAcademicYear(req);

  try {
    const [rows] = await db.query(`
      SELECT
        s.id AS student_id,
        s.first_name, s.middle_name, s.last_name,
        s.roll_no,
        c.name AS class_name,
        GROUP_CONCAT(DISTINCT fec.name ORDER BY fec.name SEPARATOR ', ') AS categories,
        MAX(se.created_at) AS last_updated
      FROM student_exemptions se
      JOIN students s ON s.id = se.student_id
      JOIN fee_exemption_categories fec ON fec.id = se.exemption_category_id
      LEFT JOIN classes c ON s.class_id = c.id
      WHERE se.academic_year_id = ?
      GROUP BY s.id, s.first_name, s.middle_name, s.last_name, s.roll_no, c.name
      ORDER BY last_updated DESC
    `, [academicYear]);

    const result = rows.map(r => ({
      student_id: r.student_id,
      student_name: [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' '),
      roll_no: r.roll_no,
      class_name: r.class_name,
      categories: r.categories,
      last_updated: r.last_updated
    }));
    res.json(result);
  } catch (error) {
    console.error('Error fetching assigned exemptions:', error);
    next(error);
  }
});

// GET /api/fee-exemptions/student/:studentId?academic_year=
// A student's info + which category ids they're currently tagged with.
router.get('/student/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentParamSchema, 'params'), validate(studentQuerySchema, 'query'), async (req, res, next) => {
  const { studentId } = req.params;
  const academicYear = getAcademicYear(req);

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
    if (!studentRow) return res.status(404).json({ error: 'Student not found.' });

    const student = {
      id: studentRow.id,
      name: [studentRow.first_name, studentRow.middle_name, studentRow.last_name].filter(Boolean).join(' '),
      roll_no: studentRow.roll_no,
      class_name: studentRow.class_name,
      section_name: studentRow.section_name
    };

    const [tags] = await db.query(
      'SELECT exemption_category_id, remarks FROM student_exemptions WHERE student_id = ? AND academic_year_id = ?',
      [studentId, academicYear]
    );

    res.json({
      student,
      categoryIds: tags.map(t => t.exemption_category_id),
      remarksByCategory: Object.fromEntries(tags.map(t => [t.exemption_category_id, t.remarks || '']))
    });
  } catch (error) {
    console.error('Error fetching student exemptions:', error);
    next(error);
  }
});

// POST /api/fee-exemptions/student/:studentId
// Body: { academic_year, tags: [{ category_id, remarks }, ...] }
// Replaces the student's full tag set for this year with exactly what's sent.
router.post('/student/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentParamSchema, 'params'), validate(studentExemptionBodySchema, 'body'), async (req, res, next) => {
  const { studentId } = req.params;
  const { academic_year, tags } = req.body;

  try {
    await db.query(
      'DELETE FROM student_exemptions WHERE student_id = ? AND academic_year_id = ?',
      [studentId, academic_year]
    );
    if (tags.length > 0) {
      const values = tags.map(t => [studentId, t.category_id, academic_year, t.remarks || null]);
      await db.query(
        'INSERT INTO student_exemptions (student_id, exemption_category_id, academic_year_id, remarks) VALUES ?',
        [values]
      );
    }
    res.json({ message: 'Exemptions updated successfully.' });
  } catch (error) {
    console.error('Error saving student exemptions:', error);
    next(error);
  }
});

module.exports = router;