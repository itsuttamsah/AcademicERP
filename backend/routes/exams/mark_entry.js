// backend/routes/exams/mark_entry.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const _nepaliDatePkg = require('nepali-date-converter');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

// ── Helpers ───────────────────────────────────────────────────────────────────
const getDeadlineDate = (value, time, dateStyle) => {
  if (!value) return null;
  const normalized = String(value).replace(/\//g, '-');
  const [year, month, day] = normalized.split('-').map(Number);
  if (![year, month, day].every(Number.isFinite)) return null;

  const [hours = 23, minutes = 59] = String(time || '23:59').split(':').map(Number);
  if (![hours, minutes].every(Number.isFinite)) return null;

  try {
    if (dateStyle === 'A.D.' || dateStyle === 'AD') {
      return new Date(year, month - 1, day, hours, minutes, 59, 999);
    }

    const date = new NepaliDate(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`).toJsDate();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes, 59, 999);
  } catch (err) {
    return null;
  }
};

const enforceMarkEntryDeadline = async (req, examTypeId) => {
  const [[examType]] = await db.query(
    `SELECT teacher_deadline_date, teacher_deadline_time,
            admin_deadline_date, admin_deadline_time
       FROM exam_types WHERE id = ?`,
    [examTypeId]
  );
  if (!examType) return null;

  const [[schoolInfo]] = await db.query(
    'SELECT base_date_style FROM school_info LIMIT 1'
  );
  const isTeacher = req.user?.role === 'teacher';
  const deadline = isTeacher
    ? getDeadlineDate(examType.teacher_deadline_date, examType.teacher_deadline_time, schoolInfo?.base_date_style)
    : getDeadlineDate(examType.admin_deadline_date, examType.admin_deadline_time, schoolInfo?.base_date_style);

  if (deadline && new Date() > deadline) {
    return isTeacher
      ? 'The teacher marks-entry deadline has passed for this exam.'
      : 'The admin marks-entry deadline has passed for this exam.';
  }
  return null;
};

// ── Validation Schemas ────────────────────────────────────────────────────────
const getMarksQuerySchema = z.object({
  class_id: z.union([z.number(), z.string().transform(Number)]),
  section_id: z.union([z.number(), z.string().transform(v => (v === 'null' || v === 'undefined' || v === '' ? null : Number(v)))]).optional().nullable(),
  exam_type_id: z.union([z.number(), z.string().transform(Number)])
});

const markItemSchema = z.object({
  student_id: z.union([z.number(), z.string().transform(Number)]),
  setup_detail_id: z.union([z.number(), z.string().transform(Number)]),
  master_id: z.union([z.number(), z.string().transform(Number)]),
  th: z.union([z.number(), z.string()]).optional().nullable(),
  pr: z.union([z.number(), z.string()]).optional().nullable(),
  grace_th: z.union([z.number(), z.string()]).optional().nullable(),
  grace_pr: z.union([z.number(), z.string()]).optional().nullable(),
  remarks: z.string().optional().nullable()
});

const postMarksSchema = z.object({
  exam_type_id: z.union([z.number(), z.string().transform(Number)]),
  marks: z.array(markItemSchema).min(1, 'At least one mark record is required')
});

const submissionStatusSchema = z.object({
  exam_id: z.union([z.number(), z.string().transform(Number)])
});

// ── GET existing marks for a class/section/exam ──────────────────────────────
router.get('/', requireRole('admin', 'coordinator', 'teacher'), validate(getMarksQuerySchema, 'query'), async (req, res, next) => {
  const { class_id, section_id, exam_type_id } = req.query;
  try {
    const sec = (!section_id || section_id === 'null' || section_id === 'undefined') ? null : section_id;

    // Find the master record
    let [masters] = await db.query(
      `SELECT id FROM mark_setup_masters
         WHERE class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? IS NULL)) AND exam_type_id = ?`,
      [class_id, sec, sec, exam_type_id]
    );

    if (masters.length === 0) {
      const [fallback] = await db.query(
        `SELECT id FROM mark_setup_masters WHERE class_id = ? AND exam_type_id = ? ORDER BY id ASC LIMIT 1`,
        [class_id, exam_type_id]
      );
      if (fallback.length > 0) masters = fallback;
    }

    if (masters.length === 0) return res.json([]);
    const masterId = masters[0].id;

    let masterIdsToFetch = [masterId];
    if (sec === null) {
      const [allMasters] = await db.query(
        `SELECT id FROM mark_setup_masters WHERE class_id = ? AND exam_type_id = ?`,
        [class_id, exam_type_id]
      );
      if (allMasters.length > 0) {
        masterIdsToFetch = allMasters.map(m => m.id);
      }
    }

    const [entries] = await db.query(
      `SELECT me.*, d.subject_name as detail_subject_name,
              s.first_name, s.last_name, s.registration_no, s.board_reg_no, s.roll_no,
              s.symbol_no, s.section_id as student_section_id,
              sec.name as section_name
       FROM mark_entries me
       JOIN mark_setup_details d ON me.setup_detail_id = d.id
       JOIN students s ON me.student_id = s.id
       LEFT JOIN sections sec ON s.section_id = sec.id
       WHERE me.master_id IN (?)`,
      [masterIdsToFetch]
    );

    // If class-wide, map the setup_detail_id of other sections back to primary master's IDs
    if (sec === null && masterIdsToFetch.length > 1) {
      const [primaryDetails] = await db.query(
        `SELECT id, subject_name FROM mark_setup_details WHERE master_id = ?`,
        [masterId]
      );
      const subjectNameToPrimaryId = {};
      primaryDetails.forEach(pd => subjectNameToPrimaryId[pd.subject_name] = pd.id);

      entries.forEach(e => {
        if (e.master_id !== masterId) {
          const primaryId = subjectNameToPrimaryId[e.detail_subject_name];
          if (primaryId) {
            e.setup_detail_id = primaryId;
            e.master_id = masterId;
          }
        }
      });
    }

    res.json(entries);
  } catch (err) {
    next(err);
  }
});

// ── POST bulk upsert marks ───────────────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator', 'teacher'), validate(postMarksSchema), async (req, res, next) => {
  const { exam_type_id, marks } = req.body;

  try {
    const deadlineError = await enforceMarkEntryDeadline(req, exam_type_id);
    if (deadlineError) return res.status(403).json({ error: deadlineError });
  } catch (err) {
    return next(err);
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const setupCache = {};
    const getStudentInfo = async (studentId) => {
       const [rows] = await conn.query('SELECT section_id, class_id FROM students WHERE id = ?', [studentId]);
       return rows.length > 0 ? rows[0] : null;
    };
    const resolveSetupDetail = async (origMasterId, origDetailId, classId, sectionId, examId) => {
       if (!sectionId) return { master_id: origMasterId, setup_detail_id: origDetailId };
       
       const cacheKey = `${origDetailId}_${sectionId}`;
       if (setupCache[cacheKey]) return setupCache[cacheKey];

       const [origRows] = await conn.query('SELECT subject_name FROM mark_setup_details WHERE id = ?', [origDetailId]);
       if (origRows.length === 0) {
         setupCache[cacheKey] = { master_id: origMasterId, setup_detail_id: origDetailId };
         return setupCache[cacheKey];
       }
       const subjectName = origRows[0].subject_name;

       const [targetMaster] = await conn.query(
         'SELECT id FROM mark_setup_masters WHERE class_id = ? AND section_id = ? AND exam_type_id = ?',
         [classId, sectionId, examId]
       );
       if (targetMaster.length === 0) {
         setupCache[cacheKey] = { master_id: origMasterId, setup_detail_id: origDetailId };
         return setupCache[cacheKey];
       }
       const newMasterId = targetMaster[0].id;

       const [targetDetail] = await conn.query(
         'SELECT id FROM mark_setup_details WHERE master_id = ? AND subject_name = ?',
         [newMasterId, subjectName]
       );
       if (targetDetail.length === 0) {
         setupCache[cacheKey] = { master_id: origMasterId, setup_detail_id: origDetailId };
         return setupCache[cacheKey];
       }

       setupCache[cacheKey] = { master_id: newMasterId, setup_detail_id: targetDetail[0].id };
       return setupCache[cacheKey];
    };

    for (const m of marks) {
      const [detailRows] = await conn.query(
        'SELECT full_th, full_pr FROM mark_setup_details WHERE id = ?',
        [m.setup_detail_id]
      );
      const detail = detailRows[0];
      const numericTh = m.th !== '' && m.th !== null && m.th !== undefined && !/^[aA][bB]?$/.test(String(m.th))
        ? Number(m.th) : null;
      const numericPr = m.pr !== '' && m.pr !== null && m.pr !== undefined && !/^[aA][bB]?$/.test(String(m.pr))
        ? Number(m.pr) : null;
      if (detail && ((numericTh !== null && (!Number.isFinite(numericTh) || numericTh > Number(detail.full_th))) ||
        (numericPr !== null && (!Number.isFinite(numericPr) || numericPr > Number(detail.full_pr))))) {
        await conn.rollback();
        return res.status(400).json({ error: 'Marks cannot be greater than the configured full marks.' });
      }

      // Detect absent: user types "A" or "AB" (any case)
      const thStr = String(m.th ?? '').trim().toUpperCase();
      const prStr = String(m.pr ?? '').trim().toUpperCase();
      const isAbTh = thStr === 'A' || thStr === 'AB';
      const isAbPr = prStr === 'A' || prStr === 'AB';
      const valTh = isAbTh ? null : (m.th !== '' && m.th !== undefined ? m.th : null);
      const valPr = isAbPr ? null : (m.pr !== '' && m.pr !== undefined ? m.pr : null);

      // Dynamically resolve target master_id and setup_detail_id
      const studentInfo = await getStudentInfo(m.student_id);
      let targetMasterId = m.master_id;
      let targetDetailId = m.setup_detail_id;

      if (studentInfo && studentInfo.section_id) {
        const resolved = await resolveSetupDetail(m.master_id, m.setup_detail_id, studentInfo.class_id, studentInfo.section_id, exam_type_id);
        targetMasterId = resolved.master_id;
        targetDetailId = resolved.setup_detail_id;
      }

      await conn.query(
        `INSERT INTO mark_entries
             (student_id, master_id, setup_detail_id, obtain_th, obtain_pr, grace_th, grace_pr, is_absent_th, is_absent_pr, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             master_id = VALUES(master_id),
             obtain_th = VALUES(obtain_th),
             obtain_pr = VALUES(obtain_pr),
             grace_th = VALUES(grace_th),
             grace_pr = VALUES(grace_pr),
             is_absent_th = VALUES(is_absent_th),
             is_absent_pr = VALUES(is_absent_pr),
             remarks = VALUES(remarks),
             updated_at = NOW()`,
        [
          m.student_id, targetMasterId, targetDetailId,
          valTh,
          valPr,
          m.grace_th !== '' && m.grace_th !== undefined ? m.grace_th : null,
          m.grace_pr !== '' && m.grace_pr !== undefined ? m.grace_pr : null,
          isAbTh ? 1 : 0,
          isAbPr ? 1 : 0,
          m.remarks || null
        ]
      );
    }

    await conn.commit();
    res.json({ success: true, message: 'Marks saved successfully', count: marks.length });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// ── GET submission status (per class-section-subject) ────────────────────────
router.get('/submission-status', requireRole('admin', 'coordinator', 'teacher'), validate(submissionStatusSchema, 'query'), async (req, res, next) => {
  const { exam_id } = req.query;
  try {
    const [masters] = await db.query(
      `SELECT m.id as master_id, m.class_id, m.section_id,
              c.name as className, sec.name as sectionName,
              d.id as detail_id, d.subject_name as subjectName, d.is_included
       FROM mark_setup_masters m
       JOIN classes c ON m.class_id = c.id
       LEFT JOIN sections sec ON m.section_id = sec.id
       JOIN mark_setup_details d ON d.master_id = m.id
       WHERE m.exam_type_id = ? AND d.is_included = 1`,
      [exam_id]
    );

    if (masters.length === 0) return res.json([]);

    const result = [];
    for (const row of masters) {
      const secCond = row.section_id ? 'AND s.section_id = ?' : 'AND (s.section_id IS NULL OR 1=1)';
      const params = row.section_id
        ? [row.class_id, row.section_id]
        : [row.class_id];

      const [students] = await db.query(
        `SELECT COUNT(*) as total FROM students s WHERE s.class_id = ? AND s.status = 'active' ${secCond}`,
        params
      );

      const [entries] = await db.query(
        `SELECT COUNT(*) as submitted FROM mark_entries WHERE setup_detail_id = ?`,
        [row.detail_id]
      );

      const total = students[0].total;
      const submitted = entries[0].submitted;

      const [lastUpdated] = await db.query(
        `SELECT MAX(updated_at) as last_updated FROM mark_entries WHERE setup_detail_id = ?`,
        [row.detail_id]
      );

      result.push({
        class_id: row.class_id,
        section_id: row.section_id,
        className: row.className,
        sectionName: row.sectionName,
        subjectName: row.subjectName,
        total_students: total,
        submitted_count: submitted,
        status: submitted >= total && total > 0 ? 'Completed' : submitted > 0 ? 'In Progress' : 'Pending',
        last_updated: lastUpdated[0].last_updated,
        teacherName: null,
        classTeacherName: null
      });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;