// backend/routes/communication/student_remarks.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// ── GET /api/communication/student-remarks ──────────────────────────────────
// Filters: ?student_id=&teacher_id=&class_id=&section_id=&category=&search=
router.get('/', requireRole('admin', 'superadmin', 'coordinator', 'teacher'), async (req, res) => {
  try {
    const { student_id, teacher_id, class_id, section_id, category, search } = req.query;

    let sql = `
      SELECT sr.*,
             t.first_name AS teacher_first, t.last_name AS teacher_last, t.employee_code,
             sub.subject_name,
             st.first_name AS student_first, st.last_name AS student_last, st.roll_no, st.registration_no,
             c.name AS class_name, sec.name AS section_name
      FROM student_remarks sr
      LEFT JOIN teachers t ON t.id = sr.teacher_id
      LEFT JOIN subjects sub ON sub.id = sr.subject_id
      LEFT JOIN students st ON st.id = sr.student_id
      LEFT JOIN classes c ON c.id = st.class_id
      LEFT JOIN sections sec ON sec.id = st.section_id
      WHERE 1=1
    `;
    const params = [];

    if (student_id) {
      sql += ' AND sr.student_id = ?';
      params.push(student_id);
    }
    if (teacher_id) {
      sql += ' AND sr.teacher_id = ?';
      params.push(teacher_id);
    }
    if (class_id) {
      sql += ' AND st.class_id = ?';
      params.push(class_id);
    }
    if (section_id) {
      sql += ' AND st.section_id = ?';
      params.push(section_id);
    }
    if (category && category !== 'All' && category !== 'all') {
      sql += ' AND sr.category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (st.first_name LIKE ? OR st.last_name LIKE ? OR st.roll_no LIKE ? OR t.first_name LIKE ? OR t.last_name LIKE ? OR sr.remark LIKE ?)';
      const q = `%${search}%`;
      params.push(q, q, q, q, q, q);
    }

    sql += ' ORDER BY sr.created_at DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    if (err.code === 'ER_NO_SUCH_TABLE') return res.json([]);
    console.error('[StudentRemarks Admin] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch remarks' });
  }
});

// ── POST /api/communication/student-remarks ─────────────────────────────────
router.post('/', requireRole('admin', 'superadmin', 'coordinator', 'teacher'), async (req, res) => {
  try {
    const { student_id, teacher_id, remark, category, subject_id } = req.body;
    if (!student_id || !remark) {
      return res.status(400).json({ error: 'student_id and remark are required' });
    }

    // Teachers can only post as themselves; admins/coordinators can specify teacher_id
    const isTeacherOnly = req.user?.role === 'teacher';
    const tid = isTeacherOnly ? req.user.teacher_id : (teacher_id || req.user?.teacher_id || null);
    if (!tid) {
      return res.status(400).json({ error: 'teacher_id is required' });
    }

    const [result] = await db.query(
      'INSERT INTO student_remarks (student_id, teacher_id, remark, category, subject_id) VALUES (?, ?, ?, ?, ?)',
      [student_id, tid, remark, category || 'general', subject_id || null]
    );

    const [created] = await db.query(
      `SELECT sr.*,
              t.first_name AS teacher_first, t.last_name AS teacher_last,
              sub.subject_name,
              st.first_name AS student_first, st.last_name AS student_last, st.roll_no,
              c.name AS class_name, sec.name AS section_name
       FROM student_remarks sr
       LEFT JOIN teachers t ON t.id = sr.teacher_id
       LEFT JOIN subjects sub ON sub.id = sr.subject_id
       LEFT JOIN students st ON st.id = sr.student_id
       LEFT JOIN classes c ON c.id = st.class_id
       LEFT JOIN sections sec ON sec.id = st.section_id
       WHERE sr.id = ?`,
      [result.insertId]
    );

    res.status(201).json(created[0]);
  } catch (err) {
    console.error('[StudentRemarks Admin] POST / error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/communication/student-remarks/:id ──────────────────────────────
router.put('/:id', requireRole('admin', 'superadmin', 'coordinator', 'teacher'), async (req, res) => {
  try {
    if (req.user?.role === 'teacher') {
      const [[existing]] = await db.query('SELECT teacher_id FROM student_remarks WHERE id = ?', [req.params.id]);
      if (!existing) return res.status(404).json({ error: 'Remark not found' });
      if (existing.teacher_id !== req.user.teacher_id) {
        return res.status(403).json({ error: 'You can only edit your own remarks' });
      }
    }
    const { remark, category, subject_id, teacher_id } = req.body;
    const fields = [];
    const params = [];

    if (remark) { fields.push('remark = ?'); params.push(remark); }
    if (category) { fields.push('category = ?'); params.push(category); }
    if (subject_id !== undefined) { fields.push('subject_id = ?'); params.push(subject_id || null); }
    if (teacher_id && req.user?.role !== 'teacher') { fields.push('teacher_id = ?'); params.push(teacher_id); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(req.params.id);
    await db.query(`UPDATE student_remarks SET ${fields.join(', ')} WHERE id = ?`, params);

    const [updated] = await db.query(
      `SELECT sr.*,
              t.first_name AS teacher_first, t.last_name AS teacher_last,
              sub.subject_name,
              st.first_name AS student_first, st.last_name AS student_last, st.roll_no,
              c.name AS class_name, sec.name AS section_name
       FROM student_remarks sr
       LEFT JOIN teachers t ON t.id = sr.teacher_id
       LEFT JOIN subjects sub ON sub.id = sr.subject_id
       LEFT JOIN students st ON st.id = sr.student_id
       LEFT JOIN classes c ON c.id = st.class_id
       LEFT JOIN sections sec ON sec.id = st.section_id
       WHERE sr.id = ?`,
      [req.params.id]
    );

    if (!updated.length) return res.status(404).json({ error: 'Remark not found' });
    res.json(updated[0]);
  } catch (err) {
    console.error('[StudentRemarks Admin] PUT /:id error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/communication/student-remarks/:id ───────────────────────────
router.delete('/:id', requireRole('admin', 'superadmin', 'coordinator', 'teacher'), async (req, res) => {
  try {
    if (req.user?.role === 'teacher') {
      const [[existing]] = await db.query('SELECT teacher_id FROM student_remarks WHERE id = ?', [req.params.id]);
      if (!existing) return res.status(404).json({ error: 'Remark not found' });
      if (existing.teacher_id !== req.user.teacher_id) {
        return res.status(403).json({ error: 'You can only delete your own remarks' });
      }
    }
    await db.query('DELETE FROM student_remarks WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('[StudentRemarks Admin] DELETE /:id error:', err.message);
    res.status(500).json({ error: 'Failed to delete remark' });
  }
});

module.exports = router;
