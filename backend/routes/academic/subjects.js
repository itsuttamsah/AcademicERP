const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const subjectPayloadSchema = z.object({
  subject_name: z.string().trim().min(1, 'Subject name is required').max(100),
  subject_code: z.string().trim().max(50).optional().nullable(),
  code_th: z.string().trim().max(50).optional().nullable(),
  code_pr: z.string().trim().max(50).optional().nullable(),
  is_eca: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(false),
});

const subjectParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid subject ID parameter').transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/academic/subjects
 * Retrieves all academic subjects.
 */
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM subjects ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/subjects
 * Adds a new subject.
 */
router.post('/', requireRole('admin', 'superadmin'), validate(subjectPayloadSchema), async (req, res, next) => {
  try {
    const { subject_name, subject_code, code_th, code_pr, is_eca } = req.body;
    const [result] = await db.query(
      'INSERT INTO subjects (subject_name, subject_code, code_th, code_pr, is_eca) VALUES (?, ?, ?, ?, ?)',
      [subject_name, subject_code || null, code_th || null, code_pr || null, is_eca ? 1 : 0]
    );

    res.status(201).json({
      success: true,
      id: result.insertId,
      subject_name,
      subject_code: subject_code || null,
      code_th: code_th || null,
      code_pr: code_pr || null,
      is_eca: is_eca ? 1 : 0,
      message: 'Subject created successfully'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/academic/subjects/:id
 * Updates an existing subject.
 */
router.put(
  '/:id',
  requireRole('admin', 'superadmin'),
  validate(subjectParamsSchema, 'params'),
  validate(subjectPayloadSchema),
  async (req, res, next) => {
    try {
      const { subject_name, subject_code, code_th, code_pr, is_eca } = req.body;
      const subjectId = req.params.id;

      await db.query(
        'UPDATE subjects SET subject_name = ?, subject_code = ?, code_th = ?, code_pr = ?, is_eca = ? WHERE id = ?',
        [subject_name, subject_code || null, code_th || null, code_pr || null, is_eca ? 1 : 0, subjectId]
      );

      res.json({
        success: true,
        id: subjectId,
        subject_name,
        subject_code: subject_code || null,
        code_th: code_th || null,
        code_pr: code_pr || null,
        is_eca: is_eca ? 1 : 0,
        message: 'Subject updated successfully'
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/academic/subjects/:id
 * Removes a subject if not referenced by mappings, mark setups, or schedules.
 */
router.delete('/:id', requireRole('admin', 'superadmin'), validate(subjectParamsSchema, 'params'), async (req, res, next) => {
  try {
    const subjectId = req.params.id;

    // Check if the subject is in use
    const [mappingCheck] = await db.query('SELECT COUNT(*) AS cnt FROM subject_mappings WHERE subject_id = ?', [subjectId]);
    const [markSetupCheck] = await db.query('SELECT COUNT(*) AS cnt FROM mark_setup_details WHERE subject_id = ?', [subjectId]);
    const [scheduleCheck] = await db.query('SELECT COUNT(*) AS cnt FROM class_schedule_entries WHERE subject_id = ?', [subjectId]);

    const usedInMappings = mappingCheck[0]?.cnt > 0;
    const usedInMarkSetups = markSetupCheck[0]?.cnt > 0;
    const usedInSchedules = scheduleCheck[0]?.cnt > 0;

    if (usedInMappings || usedInMarkSetups || usedInSchedules) {
      const parts = [];
      if (usedInMappings) parts.push('Subject Mappings');
      if (usedInMarkSetups) parts.push('Exam Mark Setups');
      if (usedInSchedules) parts.push('Class Schedules');

      return res.status(409).json({
        success: false,
        error: `Cannot delete this subject because it is in use by: ${parts.join(', ')}.`,
        code: 'FOREIGN_KEY_CONSTRAINT'
      });
    }

    await db.query('DELETE FROM subjects WHERE id = ?', [subjectId]);
    res.json({ success: true, message: 'Subject deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
