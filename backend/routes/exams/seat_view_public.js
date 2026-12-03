const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
// NOTE: All routes in this file are intentionally PUBLIC (no requireRole).
// These endpoints serve the student-facing seat view portal.

const shiftsQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const classSectionsQuerySchema = z.object({
  exam_type_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  shift_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

const studentsQuerySchema = z.object({
  class_id:   z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id: z.string().optional(),
});

const seatLookupQuerySchema = z.object({
  exam_type_id:     z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  shift_id:         z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  class_section_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  student_name:     z.string().trim().min(1),
});

// ==========================================
// 2. Helpers
// ==========================================

// Clean full name — no double spaces for missing middle name
const fullNameExpr = `TRIM(CONCAT_WS(' ', NULLIF(first_name,''), NULLIF(middle_name,''), NULLIF(last_name,'')))`;

const normalizeLogoUrl = (logo) => {
  if (!logo) return '';
  if (logo.includes('localhost')) {
    try { return new URL(logo).pathname; } catch (_) { /* fall through */ }
  }
  if (!logo.startsWith('http') && !logo.startsWith('/')) return '/' + logo;
  return logo;
};

const normalizePhotoUrl = (photo) => {
  if (!photo) return null;
  if (photo.includes('localhost')) {
    try { return new URL(photo).pathname; } catch (_) { /* fall through */ }
  }
  if (!photo.startsWith('http') && !photo.startsWith('/')) {
    return `/uploads/students/${photo}`;
  }
  return photo;
};

// ==========================================
// 3. Route Handlers
// ==========================================

// GET /seat-view-public/exam-types — school details & published exam types
router.get('/exam-types', async (req, res, next) => {
  try {
    const [schoolInfoRows] = await db.query('SELECT name, logo FROM school_info LIMIT 1');
    const rawInfo = schoolInfoRows.length > 0 ? schoolInfoRows[0] : { name: 'SCHOOL NAME', logo: '' };

    const [examTypes] = await db.query(`
      SELECT DISTINCT et.id as value, et.name as label
      FROM exam_types et
      JOIN seat_view_publish svp ON et.id = svp.exam_type_id
      WHERE svp.is_published = 1 AND et.is_active = 1
      ORDER BY et.order_no ASC
    `);

    res.json({
      schoolInfo: { name: rawInfo.name, logo: normalizeLogoUrl(rawInfo.logo) },
      examTypes,
    });
  } catch (err) {
    next(err);
  }
});

// GET /seat-view-public/shifts — published shifts for a specific exam type
router.get('/shifts', validate(shiftsQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id } = req.query;
  try {
    const [shifts] = await db.query(`
      SELECT DISTINCT es.id as value, es.name as label
      FROM exam_shifts es
      JOIN seat_view_publish svp ON es.id = svp.shift_id
      WHERE svp.exam_type_id = ? AND svp.is_published = 1
      ORDER BY es.id ASC
    `, [exam_type_id]);

    res.json(shifts);
  } catch (err) {
    next(err);
  }
});

// GET /seat-view-public/class-sections — class-sections for a specific exam + shift
router.get('/class-sections', validate(classSectionsQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, shift_id } = req.query;
  try {
    const [plans] = await db.query(
      'SELECT class_ids FROM exam_shift_plans WHERE exam_id = ? AND shift_id = ?',
      [exam_type_id, shift_id]
    );

    if (plans.length === 0 || !plans[0].class_ids) return res.json([]);

    const classIds = (typeof plans[0].class_ids === 'string'
      ? JSON.parse(plans[0].class_ids)
      : plans[0].class_ids
    ).map(Number);

    if (!Array.isArray(classIds) || classIds.length === 0) return res.json([]);

    // Build placeholders manually: IN (?,?,?) — avoids mysql2 array expansion issues
    const placeholders = classIds.map(() => '?').join(',');
    const [classSections] = await db.query(`
      SELECT DISTINCT
        (st.class_id * 10000 + IFNULL(st.section_id, 0)) as value,
        st.class_id as class_id,
        st.section_id as section_id,
        IF(s.name IS NULL, c.name, CONCAT(c.name, '-', s.name)) as label
      FROM students st
      JOIN classes c ON st.class_id = c.id
      LEFT JOIN sections s ON st.section_id = s.id
      WHERE st.class_id IN (${placeholders}) AND (st.status != 'left' OR st.status IS NULL)
      ORDER BY label ASC
    `, classIds);

    res.json(classSections);
  } catch (err) {
    next(err);
  }
});

// GET /seat-view-public/students — students for a given class-section
router.get('/students', validate(studentsQuerySchema, 'query'), async (req, res, next) => {
  const { class_id, section_id } = req.query;
  try {
    let query = `SELECT id as value, ${fullNameExpr} as label FROM students WHERE class_id = ? AND (status != 'left' OR status IS NULL)`;
    const params = [class_id];

    if (section_id && section_id !== 'null' && section_id !== '0') {
      query += ' AND section_id = ?';
      params.push(section_id);
    }
    query += ' ORDER BY first_name ASC, middle_name ASC, last_name ASC';

    const [students] = await db.query(query, params);
    res.json(students);
  } catch (err) {
    next(err);
  }
});

// GET /seat-view-public — public seat lookup (student_name may be an ID or a name string)
router.get('/', validate(seatLookupQuerySchema, 'query'), async (req, res, next) => {
  const { exam_type_id, shift_id, class_section_id, student_name } = req.query;
  try {
    // 1. Check publish status
    const [publishStatus] = await db.query(
      'SELECT is_published FROM seat_view_publish WHERE exam_type_id = ? AND shift_id = ?',
      [exam_type_id, shift_id]
    );
    if (publishStatus.length === 0 || !publishStatus[0].is_published) {
      return res.status(403).json({ message: 'Seat plan for this shift is not currently available.' });
    }

    // 2. Decode class_id and section_id from the combined key (class_id * 10000 + section_id)
    const combined  = parseInt(class_section_id);
    const class_id  = Math.floor(combined / 10000);
    const section_id = combined % 10000;

    // 3. Find student (dropdown may send student ID as the student_name param)
    let students = [];
    if (!isNaN(student_name)) {
      const [rows] = await db.query(
        `SELECT id, ${fullNameExpr} as name, roll_no, class_id, photo, gender
         FROM students
         WHERE id = ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? = 0))`,
        [student_name, class_id, section_id, section_id]
      );
      students = rows;
    } else {
      const [rows] = await db.query(
        `SELECT id, ${fullNameExpr} as name, roll_no, class_id, photo, gender
         FROM students
         WHERE ${fullNameExpr} LIKE ? AND class_id = ? AND (section_id = ? OR (section_id IS NULL AND ? = 0))`,
        [`%${student_name}%`, class_id, section_id, section_id]
      );
      students = rows;
    }

    if (students.length === 0) return res.status(404).json({ error: 'Student not found.' });
    const student = students[0];

    // 4. Class and section names
    const [classRows] = await db.query('SELECT name FROM classes WHERE id = ?', [student.class_id]);
    const className = classRows.length > 0 ? classRows[0].name : '';

    let sectionName = '';
    if (section_id && section_id !== 0) {
      const [sectionRows] = await db.query('SELECT name FROM sections WHERE id = ?', [section_id]);
      sectionName = sectionRows.length > 0 ? sectionRows[0].name : '';
    }

    // 5. Find seat allocation
    const [allocationsRows] = await db.query(
      `SELECT era.allocations, er.room_no
       FROM exam_room_allocations era
       JOIN exam_rooms er ON era.room_id = er.id
       WHERE er.exam_id = ? AND er.shift_id = ?`,
      [exam_type_id, shift_id]
    );

    let foundAllocation = null;
    let assignedRoomNo  = null;

    for (const row of allocationsRows) {
      const allocations = typeof row.allocations === 'string'
        ? JSON.parse(row.allocations)
        : (row.allocations || {});

      for (const [seatKey, seatData] of Object.entries(allocations)) {
        if (String(seatData.student_id) === String(student.id)) {
          foundAllocation = { seatKey, ...seatData };
          assignedRoomNo  = row.room_no;
          break;
        }
      }
      if (foundAllocation) break;
    }

    if (!foundAllocation) return res.status(404).json({ error: 'Seat not assigned yet.' });

    // 6. Parse seat key — format: "side-benchNumber-slotIndex" e.g. "left-1-0", "right-2-1", "single-3-0"
    const parts = foundAllocation.seatKey.split('-');
    const sideMap  = { left: 'Left', right: 'Right', single: 'Single' };
    const benchSide = sideMap[parts[0]] || 'N/A';
    const benchNo   = parts[1] || 'N/A';
    const seatNo    = parts[2] !== undefined ? String(parseInt(parts[2], 10) + 1) : 'N/A'; // 0-based slot → 1-based seat

    const [examTypeRows] = await db.query('SELECT name FROM exam_types WHERE id = ?', [exam_type_id]);
    const examTypeName = examTypeRows.length > 0 ? examTypeRows[0].name : '';

    res.json({
      student_name:   student.name,
      student_id:     student.id,
      roll_no:        student.roll_no,
      gender:         student.gender || null,
      class_name:     className,
      section_name:   sectionName,
      exam_type_name: examTypeName,
      room_no:        assignedRoomNo,
      bench_side:     benchSide,
      bench_no:       benchNo,
      seat_no:        seatNo,
      photo:          normalizePhotoUrl(student.photo),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;