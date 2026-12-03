// backend/routes/exams/mark_setup.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ── Validation Schemas ────────────────────────────────────────────────────────
const getMarkSetupSchema = z.object({
  class_id: z.union([z.number(), z.string().transform(Number)]),
  section_id: z.union([z.number(), z.string().transform(v => (v === 'null' || v === 'undefined' || v === '' ? null : Number(v)))]).optional().nullable(),
  exam_type_id: z.union([z.number(), z.string().transform(Number)])
});

const markSetupDetailRowSchema = z.object({
  id: z.number().optional().nullable(),
  subject_name: z.string().min(1, 'Subject name is required'),
  credit_th: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  credit_pr: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  full_th: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  full_pr: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  pass_th: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  pass_pr: z.union([z.number(), z.string().transform(v => Number(v) || 0)]).optional().default(0),
  include: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(true),
  obtain_th: z.string().optional().default('INPUT'),
  obtain_pr: z.string().optional().default('INPUT'),
  type: z.string().optional().default('MAJOR'),
  has_th: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(true),
  has_pr: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(false)
});

const saveMarkSetupSchema = z.object({
  classId: z.union([z.number(), z.string().transform(Number)]),
  sectionIds: z.array(z.union([z.number(), z.string().transform(Number)]).nullable()).optional().nullable(),
  examId: z.union([z.number(), z.string().transform(Number)]),
  autoSum: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(false),
  fullMarks: z.union([z.number(), z.string().transform(Number)]).optional().default(100),
  passMarks: z.union([z.number(), z.string().transform(Number)]).optional().default(40),
  showDecimals: z.union([z.boolean(), z.number(), z.string().transform(v => v === 'true' || v === '1' || v === 1)]).optional().default(true),
  rows: z.array(markSetupDetailRowSchema).optional().default([])
});

const statusQuerySchema = z.object({
  exam_id: z.union([z.number(), z.string().transform(Number)])
});

const transferMarkSetupSchema = z.object({
  fromExam: z.union([z.number(), z.string().transform(Number)]),
  toExam: z.union([z.number(), z.string().transform(Number)])
});

// ── GET mark setup (by class, section, exam_type) ─────────────────────────────
router.get('/', requireRole('admin', 'coordinator', 'teacher'), validate(getMarkSetupSchema, 'query'), async (req, res, next) => {
  const { class_id, section_id, exam_type_id } = req.query;
  try {
    const sec = (!section_id || section_id === 'null' || section_id === 'undefined') ? null : section_id;
    let [masters] = await db.query(
      `SELECT * FROM mark_setup_masters WHERE class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND exam_type_id = ?`,
      [class_id, sec, sec, exam_type_id]
    );
    // Fallback: if no exact match and section_id was null, grab the first master for this class+exam
    if (masters.length === 0 && sec === null) {
      [masters] = await db.query(
        `SELECT * FROM mark_setup_masters WHERE class_id = ? AND exam_type_id = ? ORDER BY id ASC LIMIT 1`,
        [class_id, exam_type_id]
      );
    }
    if (masters.length === 0) return res.json(null);
    const master = masters[0];
    const [details] = await db.query(`SELECT * FROM mark_setup_details WHERE master_id = ?`, [master.id]);
    res.json({ ...master, details });
  } catch (err) {
    next(err);
  }
});

// ── POST (create/update) mark setup ──────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator'), validate(saveMarkSetupSchema), async (req, res, next) => {
  const { classId, sectionIds, examId, autoSum, fullMarks, passMarks, showDecimals, rows } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const secs = (sectionIds && sectionIds.length > 0) ? sectionIds : [null];

    for (const secId of secs) {
      const [existingMaster] = await conn.query(
        `SELECT id FROM mark_setup_masters WHERE class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND exam_type_id = ?`,
        [classId, secId, secId, examId]
      );
      let masterId;
      if (existingMaster.length > 0) {
        masterId = existingMaster[0].id;
        await conn.query(
          `UPDATE mark_setup_masters SET auto_sum=?, total_full_marks=?, total_pass_marks=?, show_decimals=?, updated_at=NOW() WHERE id=?`,
          [autoSum ? 1 : 0, fullMarks, passMarks, showDecimals ? 1 : 0, masterId]
        );
      } else {
        const [result] = await conn.query(
          `INSERT INTO mark_setup_masters (class_id, section_id, exam_type_id, auto_sum, total_full_marks, total_pass_marks, show_decimals) VALUES (?,?,?,?,?,?,?)`,
          [classId, secId, examId, autoSum ? 1 : 0, fullMarks, passMarks, showDecimals ? 1 : 0]
        );
        masterId = result.insertId;
      }

      // Upsert subject detail rows (prevent duplicates by ID or by subject_name)
      if (rows && rows.length > 0) {
        const [existingDetails] = await conn.query(
          `SELECT id, subject_name FROM mark_setup_details WHERE master_id = ?`, [masterId]
        );
        const existingById = new Map(existingDetails.map(d => [d.id, d]));
        const existingByName = new Map(existingDetails.map(d => [d.subject_name.trim().toLowerCase(), d]));
        const keptIds = new Set();

        for (const r of rows) {
          const values = [
            r.subject_name, r.credit_th || 0, r.credit_pr || 0,
            r.full_th || 0, r.full_pr || 0, r.pass_th || 0, r.pass_pr || 0,
            r.include ? 1 : 0, r.obtain_th || 'INPUT', r.obtain_pr || 'INPUT',
            r.type || 'MAJOR', r.has_th ? 1 : 0, r.has_pr ? 1 : 0
          ];

          const subKey = (r.subject_name || '').trim().toLowerCase();
          const targetDetail = (r.id && existingById.has(r.id))
            ? existingById.get(r.id)
            : existingByName.get(subKey);

          if (targetDetail) {
            await conn.query(
              `UPDATE mark_setup_details SET
                 subject_name=?, credit_th=?, credit_pr=?, full_th=?, full_pr=?,
                 pass_th=?, pass_pr=?, is_included=?, obtain_th=?, obtain_pr=?,
                 subject_type=?, has_th=?, has_pr=?
               WHERE id = ? AND master_id = ?`,
              [...values, targetDetail.id, masterId]
            );
            keptIds.add(targetDetail.id);
            existingByName.delete(subKey);
          } else {
            const [inserted] = await conn.query(
              `INSERT INTO mark_setup_details
                 (master_id, subject_name, credit_th, credit_pr, full_th, full_pr, pass_th, pass_pr, is_included, obtain_th, obtain_pr, subject_type, has_th, has_pr)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [masterId, ...values]
            );
            keptIds.add(inserted.insertId);
          }
        }

        const removedIds = existingDetails.map(d => d.id).filter(id => !keptIds.has(id));
        if (removedIds.length > 0) {
          const [inUse] = await conn.query(
            `SELECT DISTINCT setup_detail_id FROM mark_entries WHERE setup_detail_id IN (?)`,
            [removedIds]
          );
          const inUseIds = new Set(inUse.map(r => r.setup_detail_id));
          const safeToDelete = removedIds.filter(id => !inUseIds.has(id));
          if (safeToDelete.length > 0) {
            await conn.query(
              `DELETE FROM mark_setup_details WHERE id IN (?)`, [safeToDelete]
            );
          }
          // For any old rows that have marks entries and cannot be deleted, mark them as is_included = 0
          const undeletable = removedIds.filter(id => inUseIds.has(id));
          if (undeletable.length > 0) {
            await conn.query(
              `UPDATE mark_setup_details SET is_included = 0 WHERE id IN (?)`, [undeletable]
            );
          }
        }
      }
    }

    await conn.commit();
    res.json({ message: 'Mark setup saved successfully' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// ── GET mark setup status ─────────────────────────────────────────────────────
router.get('/status', requireRole('admin', 'coordinator', 'teacher'), validate(statusQuerySchema, 'query'), async (req, res, next) => {
  const { exam_id } = req.query;
  try {
    const [pairings] = await db.query(`
      SELECT DISTINCT s.class_id, s.section_id,
             c.name as className, sec.name as sectionName
      FROM students s
      INNER JOIN classes c ON s.class_id = c.id
      LEFT JOIN sections sec ON s.section_id = sec.id
      WHERE s.status = 'active' AND s.class_id IS NOT NULL AND s.class_id != 0
    `);

    const [setups] = await db.query(
      `SELECT class_id, section_id, total_full_marks, total_pass_marks, show_decimals, created_at FROM mark_setup_masters WHERE exam_type_id = ?`,
      [exam_id]
    );

    const result = pairings.map(p => {
      const setup = setups.find(s => s.class_id === p.class_id && (s.section_id === p.section_id || s.section_id === null));
      return {
        ...p,
        status: setup ? 'Completed' : 'Pending',
        total_full_marks: setup ? setup.total_full_marks : 0,
        total_pass_marks: setup ? setup.total_pass_marks : 0,
        show_decimals: setup ? setup.show_decimals : 1,
        created_at: setup ? setup.created_at : null
      };
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ── GET transfer logs ─────────────────────────────────────────────────────────
router.get('/transfer', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const [logs] = await db.query(`
      SELECT t.id, t.from_exam_id, t.to_exam_id, t.transfer_date,
             e1.name as from_exam, e2.name as to_exam
      FROM mark_setup_transfers t
      JOIN exam_types e1 ON t.from_exam_id = e1.id
      JOIN exam_types e2 ON t.to_exam_id = e2.id
      ORDER BY t.transfer_date DESC
    `);
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

// ── POST transfer mark setup ──────────────────────────────────────────────────
router.post('/transfer', requireRole('admin', 'coordinator'), validate(transferMarkSetupSchema), async (req, res, next) => {
  const { fromExam, toExam } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [fromMasters] = await conn.query('SELECT * FROM mark_setup_masters WHERE exam_type_id = ?', [fromExam]);

    for (const master of fromMasters) {
      const secVal = master.section_id === null ? null : master.section_id;
      const [existing] = await conn.query(
        'SELECT id FROM mark_setup_masters WHERE class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND exam_type_id = ?',
        [master.class_id, secVal, secVal, toExam]
      );

      let newMasterId;
      if (existing.length > 0) {
        newMasterId = existing[0].id;
        await conn.query(
          'UPDATE mark_setup_masters SET auto_sum=?, total_full_marks=?, total_pass_marks=?, show_decimals=?, updated_at=NOW() WHERE id=?',
          [master.auto_sum, master.total_full_marks, master.total_pass_marks, master.show_decimals, newMasterId]
        );
        await conn.query('DELETE FROM mark_setup_details WHERE master_id = ?', [newMasterId]);
      } else {
        const [result] = await conn.query(
          'INSERT INTO mark_setup_masters (class_id, section_id, exam_type_id, auto_sum, total_full_marks, total_pass_marks, show_decimals) VALUES (?,?,?,?,?,?,?)',
          [master.class_id, secVal, toExam, master.auto_sum, master.total_full_marks, master.total_pass_marks, master.show_decimals]
        );
        newMasterId = result.insertId;
      }

      const [details] = await conn.query('SELECT * FROM mark_setup_details WHERE master_id = ?', [master.id]);
      if (details.length > 0) {
        const detailValues = details.map(d => [
          newMasterId, d.subject_name, d.credit_th, d.credit_pr,
          d.full_th, d.full_pr, d.pass_th, d.pass_pr,
          d.is_included, d.obtain_th, d.obtain_pr, d.subject_type, d.has_th, d.has_pr
        ]);
        await conn.query(
          'INSERT INTO mark_setup_details (master_id, subject_name, credit_th, credit_pr, full_th, full_pr, pass_th, pass_pr, is_included, obtain_th, obtain_pr, subject_type, has_th, has_pr) VALUES ?',
          [detailValues]
        );
      }
    }

    await conn.query('INSERT INTO mark_setup_transfers (from_exam_id, to_exam_id) VALUES (?, ?)', [fromExam, toExam]);
    await conn.commit();
    res.json({ message: 'Mark setup transferred successfully!' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;