const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================

const statusQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  academic_year: z.string().trim().optional(),
});

const scheduleQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  academic_year: z.string().trim().optional(),
});

const reportQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_ids:    z.string().trim().optional(),
  academic_year: z.string().trim().optional(),
});

const scheduleItemSchema = z.object({
  subject_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  name:       z.string().trim().max(200).optional().nullable(),
  exam_date:  z.string().trim().optional().nullable(),
  shift_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  start_time: z.string().trim().optional().nullable(),
  end_time:   z.string().trim().optional().nullable(),
});

const bulkScheduleSchema = z.object({
  exam_type_id:      z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_id:          z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id:        z.union([
    z.number(),
    z.string().regex(/^\d+$/).transform(Number),
    z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])),
  ]).optional().nullable(),
  copy_to_class_id:  z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  copy_to_section_ids: z.union([
    z.number(),
    z.string().regex(/^\d+$/).transform(Number),
    z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])),
  ]).optional().nullable(),
  schedules:         z.array(scheduleItemSchema).min(1),
  academic_year:     z.string().trim().optional(),
});

const deleteScheduleSchema = z.object({
  class_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id:   z.union([
    z.number(),
    z.string().regex(/^\d+$/).transform(Number),
    z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])),
  ]).optional().nullable(),
  academic_year: z.string().trim().optional(),
});

// ==========================================
// 2. Route Handlers
// ==========================================

// 1. GET /api/exam-schedules/status
router.get('/status', validate(statusQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, academic_year } = req.query;

  try {
    let hasStatus = false;
    try {
      await db.query('SELECT status FROM students LIMIT 1');
      hasStatus = true;
    } catch (e) { /* column doesn't exist */ }

    const whereClause = hasStatus ? "WHERE st.status = 'active' OR st.status IS NULL" : '';

    const query = `
      SELECT
        st.class_id,
        st.section_id,
        IFNULL(c.name, 'Unknown Class') as className,
        IFNULL(s.name, '') as sectionName,
        MIN(es.exam_date) as exam_date,
        MIN(es.created_at) as created_at,
        CASE WHEN COUNT(es.id) > 0 THEN 'Completed' ELSE 'Pending' END as status
      FROM students st
      JOIN classes c ON st.class_id = c.id
      LEFT JOIN sections s ON st.section_id = s.id
      LEFT JOIN exam_schedules es ON (es.class_id = st.class_id
                                  AND (es.section_id = st.section_id OR es.section_id IS NULL)
                                  AND es.exam_type_id = ?
                                  AND es.academic_year = ?)
      ${whereClause}
      GROUP BY st.class_id, st.section_id
      ORDER BY st.class_id ASC, s.id ASC
    `;
    const [rows] = await db.query(query, [exam_type_id, academic_year || '']);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/exam-schedules
router.get('/', validate(scheduleQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, class_id, section_id, academic_year } = req.query;

  try {
    const sId = section_id || null;
    const query = `
      SELECT s.id as subject_id, s.subject_name as name, sm.paper_type as subject_type,
             COALESCE(es.id, es_g.id) as schedule_id,
             COALESCE(es.exam_date, es_g.exam_date) as exam_date,
             COALESCE(es.shift_id, es_g.shift_id) as shift_id,
             COALESCE(es.start_time, es_g.start_time) as start_time,
             COALESCE(es.end_time, es_g.end_time) as end_time
      FROM subjects s
      JOIN subject_mappings sm ON s.subject_name = sm.subject_name
      JOIN classes c ON sm.class_name = c.name
      LEFT JOIN exam_schedules es ON s.id = es.subject_id
           AND es.exam_type_id = ?
           AND es.class_id = ?
           AND es.section_id = ?
           AND es.academic_year = ?
      LEFT JOIN exam_schedules es_g ON s.id = es_g.subject_id
           AND es_g.exam_type_id = ?
           AND es_g.class_id = ?
           AND es_g.section_id IS NULL
           AND es_g.academic_year = ?
      WHERE c.id = ?
      GROUP BY s.id
      ORDER BY s.subject_name ASC
    `;
    const [rows] = await db.query(query, [
      exam_type_id, class_id, sId, academic_year || '',
      exam_type_id, class_id, academic_year || '',
      class_id,
    ]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 3. GET /api/exam-schedules/report
router.get('/report', validate(reportQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, class_ids, academic_year } = req.query;

  try {
    let query = `
      SELECT es.*, s.subject_name, c.name as class_name, sh.name as shift_name
      FROM exam_schedules es
      JOIN subjects s ON es.subject_id = s.id
      JOIN classes c ON es.class_id = c.id
      LEFT JOIN exam_shifts sh ON es.shift_id = sh.id
      WHERE es.exam_type_id = ? AND es.academic_year = ?
    `;

    const params = [exam_type_id, academic_year || ''];
    if (class_ids) {
      const idArray = class_ids.split(',').map(Number).filter(Boolean);
      query += ` AND es.class_id IN (?)`;
      params.push(idArray);
    }

    query += ` ORDER BY c.order_no ASC, es.exam_date ASC`;

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 4. POST /api/exam-schedules/bulk
router.post(
  '/bulk',
  requireRole('admin', 'coordinator'),
  validate(bulkScheduleSchema),
  async (req, res, next) => {
    const { exam_type_id, class_id, section_id, copy_to_class_id, copy_to_section_ids, schedules, academic_year } = req.body;

    const sectionIds     = Array.isArray(section_id)           ? section_id           : (section_id           != null ? [section_id]           : [null]);
    const copySectionIds = Array.isArray(copy_to_section_ids)  ? copy_to_section_ids  : (copy_to_section_ids  != null ? [copy_to_section_ids]  : [null]);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      for (const sId of sectionIds) {
        for (const item of schedules) {
          if (!item.subject_id) continue;

          const [existing] = await conn.query(
            'SELECT id FROM exam_schedules WHERE exam_type_id = ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND subject_id = ? AND academic_year = ?',
            [exam_type_id, class_id, sId, sId, item.subject_id, academic_year]
          );

          const scheduleData = {
            exam_type_id,
            class_id,
            section_id: sId,
            subject_id: item.subject_id,
            exam_date:  item.exam_date  || null,
            shift_id:   item.shift_id   || null,
            start_time: item.start_time || null,
            end_time:   item.end_time   || null,
            academic_year,
          };

          if (existing.length > 0) {
            await conn.query('UPDATE exam_schedules SET ? WHERE id = ?', [scheduleData, existing[0].id]);
          } else {
            await conn.query('INSERT INTO exam_schedules SET ?', [scheduleData]);
          }
        }
      }

      if (copy_to_class_id) {
        const [targetSubjects] = await conn.query(`
          SELECT s.id as subject_id, s.subject_name as name
          FROM subjects s
          JOIN subject_mappings sm ON s.subject_name = sm.subject_name
          JOIN classes c ON sm.class_name = c.name
          WHERE c.id = ?
        `, [copy_to_class_id]);

        for (const cSId of copySectionIds) {
          for (const item of schedules) {
            if (!item.name) continue;

            const targetSubject = targetSubjects.find(ts => ts.name === item.name);
            if (!targetSubject) continue;

            const [existingCopy] = await conn.query(
              'SELECT id FROM exam_schedules WHERE exam_type_id = ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND subject_id = ? AND academic_year = ?',
              [exam_type_id, copy_to_class_id, cSId, cSId, targetSubject.subject_id, academic_year]
            );

            const copyScheduleData = {
              exam_type_id,
              class_id:   copy_to_class_id,
              section_id: cSId,
              subject_id: targetSubject.subject_id,
              exam_date:  item.exam_date  || null,
              shift_id:   item.shift_id   || null,
              start_time: item.start_time || null,
              end_time:   item.end_time   || null,
              academic_year,
            };

            if (existingCopy.length > 0) {
              await conn.query('UPDATE exam_schedules SET ? WHERE id = ?', [copyScheduleData, existingCopy[0].id]);
            } else {
              await conn.query('INSERT INTO exam_schedules SET ?', [copyScheduleData]);
            }
          }
        }
      }

      await conn.commit();
      res.json({ success: true, message: 'Schedules updated successfully for all selected sections' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// 5. DELETE /api/exam-schedules
router.delete(
  '/',
  requireRole('admin', 'coordinator'),
  validate(deleteScheduleSchema),
  async (req, res, next) => {
    const { class_id, exam_type_id, section_id, academic_year } = req.body;

    const sectionIds = Array.isArray(section_id) ? section_id : (section_id != null ? [section_id] : [null]);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      for (const sId of sectionIds) {
        if (sId === null) {
          await conn.query(
            'DELETE FROM exam_schedules WHERE exam_type_id = ? AND class_id = ? AND section_id IS NULL AND academic_year = ?',
            [exam_type_id, class_id, academic_year]
          );
        } else {
          await conn.query(
            'DELETE FROM exam_schedules WHERE exam_type_id = ? AND class_id = ? AND section_id = ? AND academic_year = ?',
            [exam_type_id, class_id, sId, academic_year]
          );
        }
      }

      await conn.commit();
      res.json({ success: true, message: 'Schedules deleted successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
