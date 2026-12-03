const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const academicYearPayloadSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  yearName: z.string().trim().min(1, 'Year name is required').max(100).optional(),
  year_name: z.string().trim().min(1, 'Year name is required').max(100).optional(),
  start_date: z.string().trim().max(50).optional().nullable(),
  end_date: z.string().trim().max(50).optional().nullable(),
  start_month: z.union([z.string(), z.number()]).optional().nullable(),
  end_month: z.union([z.string(), z.number()]).optional().nullable(),
  fiscal_year: z.string().trim().max(50).optional().nullable().default(''),
  order_no: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  is_active: z.union([z.boolean(), z.number().transform(v => Boolean(v))]).optional().default(false),
}).refine(data => data.yearName || data.year_name, {
  message: 'Year name is required',
  path: ['year_name']
});

const activateYearSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const academicYearParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid academic year ID parameter').transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/academic/academic-years
 * Retrieves all academic years.
 */
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM academic_years ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/academic-years
 * Creates or updates an academic year.
 */
router.post('/', requireRole('admin', 'superadmin'), validate(academicYearPayloadSchema), async (req, res, next) => {
  const {
    id, yearName, year_name, start_date, end_date,
    start_month, end_month, fiscal_year, order_no, is_active
  } = req.body;
  const finalName = yearName || year_name;
  const isActiveVal = is_active ? 1 : 0;

  try {
    // Guard: block activation if another year is active and not closed
    if (isActiveVal === 1) {
      const [activeYears] = await db.query(
        'SELECT id, year_name FROM academic_years WHERE is_active = 1 AND is_closed = 0 AND id != ?',
        [id || 0]
      );
      if (activeYears.length > 0) {
        return res.status(400).json({
          success: false,
          error: `Cannot activate a new year while "${activeYears[0].year_name}" is still open. Please close the current year first.`,
          code: 'YEAR_ALREADY_ACTIVE'
        });
      }
      await db.query('UPDATE academic_years SET is_active = 0');
    }

    if (id) {
      await db.query(
        'UPDATE academic_years SET year_name=?, start_date=?, end_date=?, start_month=?, end_month=?, fiscal_year=?, order_no=?, is_active=? WHERE id=?',
        [finalName, start_date || null, end_date || null, start_month || null, end_month || null, fiscal_year || '', order_no || 0, isActiveVal, id]
      );
      return res.json({ success: true, id, message: 'Academic Year updated successfully' });
    }

    const [result] = await db.query(
      'INSERT INTO academic_years (year_name, start_date, end_date, start_month, end_month, fiscal_year, order_no, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [finalName, start_date || null, end_date || null, start_month || null, end_month || null, fiscal_year || '', order_no || 0, isActiveVal]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Academic Year created successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/academic/academic-years/activate
 * Sets the active academic year.
 */
router.post('/activate', requireRole('admin', 'superadmin'), validate(activateYearSchema), async (req, res, next) => {
  const { id } = req.body;
  try {
    const [[targetYear]] = await db.query('SELECT * FROM academic_years WHERE id = ?', [id]);
    if (!targetYear) {
      return res.status(404).json({ success: false, error: 'Academic Year not found' });
    }

    if (targetYear.is_closed === 1) {
      return res.status(400).json({
        success: false,
        error: `Academic Year "${targetYear.year_name}" is closed. Re-activating historical closed years as the global current year is restricted.`,
        code: 'YEAR_CLOSED'
      });
    }

    await db.query('UPDATE academic_years SET is_active = 0');
    await db.query('UPDATE academic_years SET is_active = 1 WHERE id = ?', [id]);
    res.json({ success: true, activeYear: targetYear.year_name, message: 'Academic Year activated successfully' });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/academic/academic-years/:id
 * Deletes an inactive academic year.
 */
router.delete('/:id', requireRole('admin', 'superadmin'), validate(academicYearParamsSchema, 'params'), async (req, res, next) => {
  try {
    const [[targetYear]] = await db.query('SELECT is_active, is_closed FROM academic_years WHERE id = ?', [req.params.id]);
    if (targetYear?.is_active === 1) {
      return res.status(400).json({ success: false, error: 'Cannot delete the currently active Academic Year.' });
    }
    await db.query('DELETE FROM academic_years WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Academic Year deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
