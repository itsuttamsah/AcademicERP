const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

const tok = (req) => req.user?.id || null;

// ─── ASSIGN CLASS TEACHER ─────────────────────────────────────────────────────

// GET all
router.get('/class-teachers', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT act.*,
        c.name  AS class_name,
        s.name  AS section_name,
        CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS teacher_name,
        t.employee_code
      FROM assign_class_teachers act
      JOIN classes  c ON c.id = act.class_id
      LEFT JOIN sections s ON s.id = act.section_id
      JOIN teachers t ON t.id = act.teacher_id
      ORDER BY c.order_no ASC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST (upsert)
router.post('/class-teachers', requireRole('admin', 'coordinator'), async (req, res) => {
  try {
    const { class_id, section_id, teacher_id } = req.body;
    if (!class_id || !teacher_id)
      return res.status(400).json({ error: 'class_id and teacher_id are required' });

    // Check if already exists first
    const [existing] = await db.query(
      'SELECT id FROM assign_class_teachers WHERE class_id=? AND (section_id=? OR (section_id IS NULL AND ? IS NULL))',
      [class_id, section_id || null, section_id || null]
    );
    if (existing.length) {
      await db.query(
        'UPDATE assign_class_teachers SET teacher_id=?, updated_at=NOW() WHERE id=?',
        [teacher_id, existing[0].id]
      );
    } else {
      await db.query(
        'INSERT INTO assign_class_teachers (class_id, section_id, teacher_id) VALUES (?,?,?)',
        [class_id, section_id || null, teacher_id]
      );
    }
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
// PUT (update existing)
router.put('/class-teachers/:id', requireRole('admin', 'coordinator'), async (req, res) => {
  try {
    const { class_id, section_id, teacher_id } = req.body;
    if (!class_id || !teacher_id)
      return res.status(400).json({ error: 'class_id and teacher_id are required' });

    await db.query(
      'UPDATE assign_class_teachers SET class_id=?, section_id=?, teacher_id=?, updated_at=NOW() WHERE id=?',
      [class_id, section_id || null, teacher_id, req.params.id]
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});
// DELETE
router.delete('/class-teachers/:id', requireRole('admin', 'coordinator'), async (req, res) => {
  try {
    await db.query('DELETE FROM assign_class_teachers WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── ASSIGN HOD ───────────────────────────────────────────────────────────────

// GET all HODs with their sections
router.get('/hod', async (req, res) => {
  try {
    const [hods] = await db.query(`
      SELECT ah.*,
        CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS teacher_name,
        t.employee_code,
        cs.name AS shift_name,
        su.subject_name AS subject_name
      FROM assign_hod ah
      JOIN teachers t ON t.id = ah.teacher_id
      LEFT JOIN class_shifts cs ON cs.id = ah.shift_id
      LEFT JOIN subjects su ON su.id = ah.subject_id
      ORDER BY ah.id DESC
    `);

    // For each HOD, get their class/sections
    for (const hod of hods) {
      const [sections] = await db.query(`
        SELECT ahs.*, c.name AS class_name, s.name AS section_name
        FROM assign_hod_sections ahs
        JOIN classes  c ON c.id = ahs.class_id
        LEFT JOIN sections s ON s.id = ahs.section_id
        WHERE ahs.hod_id = ?
      `, [hod.id]);
      hod.sections = sections;
    }
    res.json(hods);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST HOD
router.post('/hod', requireRole('admin', 'coordinator'), async (req, res) => {
  const { teacher_id, department, shift_id, subject_id, sections } = req.body;
  if (!teacher_id) return res.status(400).json({ error: 'teacher_id required' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO assign_hod (teacher_id, department, shift_id, subject_id)
       VALUES (?,?,?,?)`,
      [teacher_id, department || null, shift_id || null, subject_id || null]
    );
    const hod_id = r.insertId;
    for (const sec of (sections || [])) {
      if (!sec.class_id) continue;
      await conn.query(
        'INSERT INTO assign_hod_sections (hod_id, class_id, section_id) VALUES (?,?,?)',
        [hod_id, sec.class_id, sec.section_id]
      );
    }
    await conn.commit();
    res.json({ success: true, hod_id });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// PUT HOD
router.put('/hod/:id', requireRole('admin', 'coordinator'), async (req, res) => {
  const { teacher_id, department, shift_id, subject_id, sections } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'UPDATE assign_hod SET teacher_id=?, department=?, shift_id=?, subject_id=?, updated_at=NOW() WHERE id=?',
      [teacher_id, department || null, shift_id || null, subject_id || null, req.params.id]
    );
    await conn.query('DELETE FROM assign_hod_sections WHERE hod_id=?', [req.params.id]);
    for (const sec of (sections || [])) {
      if (!sec.class_id) continue;
      await conn.query(
        'INSERT INTO assign_hod_sections (hod_id, class_id, section_id) VALUES (?,?,?)',
        [req.params.id, sec.class_id, sec.section_id]
      );
    }
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// DELETE HOD
router.delete('/hod/:id', requireRole('admin', 'coordinator'), async (req, res) => {
  try {
    await db.query('DELETE FROM assign_hod WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── COORDINATOR / INCHARGE ───────────────────────────────────────────────────

// GET all coordinators
router.get('/coordinators', async (req, res) => {
  try {
    const [coords] = await db.query(`
      SELECT ac.*,
        CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS teacher_name,
        t.employee_code
      FROM assign_coordinators ac
      JOIN teachers t ON t.id = ac.teacher_id
      ORDER BY ac.id DESC
    `);
    for (const c of coords) {
      const [sections] = await db.query(`
        SELECT acs.*, cl.name AS class_name, s.name AS section_name,
          ay.year_name AS class_year, cl.start_month AS semester
        FROM assign_coordinator_sections acs
        JOIN classes cl ON cl.id = acs.class_id
        LEFT JOIN sections s ON s.id = acs.section_id
        LEFT JOIN academic_years ay ON ay.id = cl.academic_year_id
        WHERE acs.coordinator_id = ?
      `, [c.id]);
      c.sections = sections;
    }
    res.json(coords);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET assigned sections for a specific teacher (for the form table)
router.get('/coordinators/sections/:teacher_id', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT asn.class_id, asn.section_id,
        c.name AS class_name, s.name AS section_name,
        ay.year_name AS class_year, c.start_month AS semester,
        c.order_no
      FROM assigned_sections asn
      JOIN classes  c ON c.id = asn.class_id
      JOIN sections s ON s.id = asn.section_id
      LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
      ORDER BY c.order_no ASC, s.order_no ASC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST coordinator (Admin only)
router.post('/coordinators', requireRole('admin'), async (req, res) => {
  const { teacher_id, sections } = req.body;
  if (!teacher_id) return res.status(400).json({ error: 'teacher_id required' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    // upsert coordinator
    await conn.query(
      `INSERT INTO assign_coordinators (teacher_id) VALUES (?)
       ON DUPLICATE KEY UPDATE updated_at=NOW()`,
      [teacher_id]
    );
    const [[coord]] = await conn.query('SELECT id FROM assign_coordinators WHERE teacher_id=?', [teacher_id]);
    const coord_id = coord.id;
    await conn.query('DELETE FROM assign_coordinator_sections WHERE coordinator_id=?', [coord_id]);
    for (const sec of (sections || [])) {
      if (!sec.class_id) continue;
      await conn.query(
        'INSERT INTO assign_coordinator_sections (coordinator_id, class_id, section_id) VALUES (?,?,?)',
        [coord_id, sec.class_id, sec.section_id]
      );
    }
    await conn.commit();
    res.json({ success: true, coordinator_id: coord_id });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// PUT coordinator (Admin only)
router.put('/coordinators/:id', requireRole('admin'), async (req, res) => {
  const { teacher_id, sections } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE assign_coordinators SET teacher_id=?, updated_at=NOW() WHERE id=?', [teacher_id, req.params.id]);
    await conn.query('DELETE FROM assign_coordinator_sections WHERE coordinator_id=?', [req.params.id]);
    for (const sec of (sections || [])) {
      if (!sec.class_id) continue;
      await conn.query(
        'INSERT INTO assign_coordinator_sections (coordinator_id, class_id, section_id) VALUES (?,?,?)',
        [req.params.id, sec.class_id, sec.section_id]
      );
    }
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally { conn.release(); }
});

// DELETE coordinator (Admin only)
router.delete('/coordinators/:id', requireRole('admin'), async (req, res) => {
  try {
    await db.query('DELETE FROM assign_coordinators WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
