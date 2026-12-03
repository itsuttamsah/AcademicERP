// backend/routes/academic/subject_mappings.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ── Validation Schemas ──────────────────────────────────────────────
const subjectMappingQuerySchema = z.object({
  academic_year: z.string().trim().optional(),
});

const subjectMappingBodySchema = z.object({
  academic_year: z.string().trim().min(1, 'academic_year is required'),
  destinations: z.array(
    z.object({
      class: z.string().trim().min(1, 'class name is required'),
      section: z.string().trim().optional().nullable(),
    })
  ).min(1, 'destinations must contain at least one class'),
  rows: z.array(
    z.object({
      subject: z.string().trim().min(1),
      paperType: z.string().trim().optional().default('TH'),
      code_th: z.string().trim().optional().nullable(),
      code_pr: z.string().trim().optional().nullable(),
      ch_th: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      ch_pr: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
      isOptional: z.boolean().optional().default(false),
      isExtra: z.boolean().optional().default(false),
    })
  ).default([]),
});

// Get subject mappings for academic year
router.get('/', validate(subjectMappingQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { academic_year } = req.query;
    let sql = 'SELECT * FROM subject_mappings';
    const params = [];
    if (academic_year) {
      sql += ' WHERE academic_year = ?';
      params.push(academic_year);
    }
    const [rows] = await db.query(sql, params);
    
    // Group rows by class and section for the frontend structure
    const mappings = rows.reduce((acc, row) => {
      const key = `${row.class_name}-${row.section_name}`;
      if (!acc[key]) acc[key] = { class: row.class_name, section: row.section_name, rows: [] };
      acc[key].rows.push({
        subject: row.subject_name,
        paperType: row.paper_type,
        code_th: row.code_th,
        code_pr: row.code_pr,
        ch_th: row.ch_th,
        ch_pr: row.ch_pr,
        isOptional: !!row.is_optional,
        isExtra: !!row.is_extra
      });
      return acc;
    }, {});
    res.json(Object.values(mappings));
  } catch (err) {
    next(err);
  }
});

// Save subject mappings
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(subjectMappingBodySchema),
  async (req, res, next) => {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const { destinations, rows, academic_year } = req.body;

      for (const dest of destinations) {
        const { class: className, section: sectionName } = dest;
        
        // 1. Clear existing mappings for this class/section and year
        await connection.query(
          'DELETE FROM subject_mappings WHERE class_name = ? AND section_name = ? AND academic_year = ?',
          [className, sectionName || '', academic_year]
        );

        // 2. Insert new rows for this class/section
        for (const row of rows) {
          if (!row.subject) continue;
          await connection.query(
            `INSERT INTO subject_mappings (
              class_name, section_name, subject_name, paper_type, 
              code_th, code_pr, ch_th, ch_pr, is_optional, is_extra, academic_year
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              className, sectionName || '', row.subject, row.paperType || 'TH',
              row.code_th || '', row.code_pr || '', row.ch_th || 0, row.ch_pr || 0,
              row.isOptional ? 1 : 0, row.isExtra ? 1 : 0, academic_year
            ]
          );
        }
      }

      await connection.commit();
      res.json({ message: 'Mappings saved successfully' });
    } catch (err) {
      await connection.rollback();
      next(err);
    } finally {
      connection.release();
    }
  }
);

module.exports = router;
