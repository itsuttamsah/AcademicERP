const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const sectionPayloadSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  sectionName: z.string().trim().min(1, 'Section name is required').max(100).optional(),
  name: z.string().trim().min(1, 'Section name is required').max(100).optional(),
  description: z.string().trim().max(255).optional().nullable().default(''),
  order_no: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  is_active: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(true),
}).refine(data => data.sectionName || data.name, {
  message: 'Section name is required',
  path: ['name']
});

const sectionAssignmentSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_ids: z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])).default([]),
});

const sectionParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid section ID parameter').transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/academic/sections
 * Fetches all academic sections ordered by order_no.
 */
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM sections ORDER BY order_no ASC, name ASC');
    const normalized = rows.map(r => ({
      ...r,
      orderNo: r.order_no ?? 0,
      isRunning: r.is_active === 1 || r.is_active === true
    }));
    res.json(normalized);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/academic/sections/assignments
 * Fetches class-section associations and active student section assignments.
 */
router.get('/assignments', async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT cs.id, cs.class_id, cs.section_id, c.name as class_name, s.name as section_name
      FROM class_sections cs
      JOIN classes c ON cs.class_id = c.id
      JOIN sections s ON cs.section_id = s.id
      UNION
      SELECT DISTINCT 
        (st.class_id * 10000 + IFNULL(st.section_id, 0)) as id,
        st.class_id, 
        st.section_id, 
        c.name as class_name,
        s.name as section_name
      FROM students st
      JOIN classes c ON st.class_id = c.id
      JOIN sections s ON st.section_id = s.id
      WHERE st.status != 'left' OR st.status IS NULL
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/sections
 * Creates or updates an academic section.
 */
router.post('/', requireRole('admin', 'superadmin'), validate(sectionPayloadSchema), async (req, res, next) => {
  const { id, sectionName, name, description, order_no, is_active } = req.body;
  const finalName = sectionName || name;
  const isActiveVal = is_active ? 1 : 0;

  try {
    if (id) {
      await db.query(
        'UPDATE sections SET name=?, description=?, order_no=?, is_active=? WHERE id=?',
        [finalName, description, order_no || 0, isActiveVal, id]
      );
      return res.json({
        success: true,
        id,
        name: finalName,
        description,
        order_no: order_no || 0,
        is_active: isActiveVal,
        orderNo: order_no || 0,
        isRunning: isActiveVal === 1,
        message: 'Section updated successfully'
      });
    }

    const [result] = await db.query(
      'INSERT INTO sections (name, description, order_no, is_active) VALUES (?, ?, ?, ?)',
      [finalName, description, order_no || 0, isActiveVal]
    );

    res.status(201).json({
      success: true,
      id: result.insertId,
      name: finalName,
      description,
      order_no: order_no || 0,
      is_active: isActiveVal,
      orderNo: order_no || 0,
      isRunning: isActiveVal === 1,
      message: 'Section created successfully'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/sections/assignments
 * Atomically updates assigned sections for a given class.
 */
router.post('/assignments', requireRole('admin', 'superadmin'), validate(sectionAssignmentSchema), async (req, res, next) => {
  const { class_id, section_ids } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM class_sections WHERE class_id=?', [class_id]);
    
    if (section_ids && section_ids.length > 0) {
      const values = section_ids.map(sid => [class_id, sid]);
      await conn.query('INSERT INTO class_sections (class_id, section_id) VALUES ?', [values]);
    }
    
    await conn.commit();
    res.json({ success: true, message: 'Class section assignments updated successfully' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

/**
 * DELETE /api/academic/sections/:id
 * Removes a section by ID.
 */
router.delete('/:id', requireRole('admin', 'superadmin'), validate(sectionParamsSchema, 'params'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM sections WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Section deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
