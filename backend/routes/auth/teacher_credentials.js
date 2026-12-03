const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// Enforce that only admin or coordinator can view or manipulate teacher credentials
router.use(requireRole('admin', 'coordinator'));

// ── GET all teachers with their credential status ─────────────────────────────
router.get('/', async (req, res) => {
  try {
    // First try the full query with users join
    const [rows] = await db.query(`
      SELECT
        t.id,
        t.employee_code AS code,
        CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS name,
        COALESCE(t.perm_address, t.temp_address, '') AS address,
        t.designation,
        t.contact_no,
        u.id AS user_id,
        u.username,
        u.is_active,
        u.role,
        CASE WHEN ac.teacher_id IS NOT NULL THEN 1 ELSE 0 END AS is_coordinator
      FROM teachers t
      LEFT JOIN users u ON u.teacher_id = t.id
      LEFT JOIN assign_coordinators ac ON ac.teacher_id = t.id
      WHERE (t.status IS NULL OR LOWER(t.status) NOT IN ('left', 'inactive'))
      ORDER BY t.id ASC
    `);
    res.json(rows);
  } catch (err) {
    console.error('teacher-credentials GET error:', err.message);
    // If teacher_id column missing — migration not run yet, return teachers without credentials
    if (err.message && err.message.includes('teacher_id')) {
      try {
        const [rows] = await db.query(`
          SELECT
            t.id,
            t.employee_code AS code,
            CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS name,
            COALESCE(t.perm_address, t.temp_address, '') AS address,
            t.designation,
            t.contact_no,
            NULL AS user_id,
            NULL AS username,
            1 AS is_active,
            NULL AS role,
            0 AS is_coordinator
          FROM teachers t
          WHERE (t.status IS NULL OR LOWER(t.status) NOT IN ('left', 'inactive'))
          ORDER BY t.id ASC
        `);
        return res.json(rows);
      } catch (e2) {
        return res.status(500).json({ error: e2.message });
      }
    }
    res.status(500).json({ error: err.message });
  }
});

// ── POST generate/create credentials for a teacher ───────────────────────────
router.post('/generate', async (req, res) => {
  const { teacher_id, username, plain_password } = req.body;
  if (!teacher_id || !username || !plain_password) {
    return res.status(400).json({ error: 'teacher_id, username, and plain_password required' });
  }

  try {
    // Check if teacher already has a user account
    const [[existing]] = await db.query('SELECT id FROM users WHERE teacher_id = ?', [teacher_id]);

    // Determine role: coordinator if assigned, else teacher
    const [[coordRow]] = await db.query(
      'SELECT id FROM assign_coordinators WHERE teacher_id = ?', [teacher_id]
    );
    const role = coordRow ? 'coordinator' : 'teacher';

    const hashed = await bcrypt.hash(plain_password, 10);

    if (existing) {
      // Update existing credentials
      await db.query(
        'UPDATE users SET username = ?, password = ?, role = ?, is_active = 1 WHERE teacher_id = ?',
        [username, hashed, role, teacher_id]
      );
    } else {
      // Create new user account
      await db.query(
        'INSERT INTO users (username, password, role, teacher_id, is_active) VALUES (?, ?, ?, ?, 1)',
        [username, hashed, role, teacher_id]
      );
    }
    res.json({ success: true, role });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already taken. Choose a different one.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// ── POST bulk generate for all teachers ──────────────────────────────────────
router.post('/generate-bulk', async (req, res) => {
  const { prefix, suffix, overwrite_username } = req.body;

  try {
    const [teachers] = await db.query(`
      SELECT t.id, t.employee_code,
        CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS name,
        CASE WHEN ac.teacher_id IS NOT NULL THEN 'coordinator' ELSE 'teacher' END AS role
      FROM teachers t
      LEFT JOIN assign_coordinators ac ON ac.teacher_id = t.id
      WHERE (t.status IS NULL OR LOWER(t.status) NOT IN ('left', 'inactive'))
      ORDER BY t.id ASC
    `);

    let created = 0;
    let updated = 0;
    const credentials = [];

    for (const t of teachers) {
      const username = `${prefix || ''}${t.id}${suffix || ''}`;
      const plain_password = String(Math.floor(100000 + Math.random() * 900000));
      const hashed = await bcrypt.hash(plain_password, 10);

      const [[existing]] = await db.query('SELECT id, username FROM users WHERE teacher_id = ?', [t.id]);
      const finalUsername = existing ? (overwrite_username ? username : existing.username) : username;

      if (existing) {
        await db.query(
          'UPDATE users SET username = ?, password = ?, role = ?, is_active = 1 WHERE teacher_id = ?',
          [finalUsername, hashed, t.role, t.id]
        );
        updated++;
      } else {
        await db.query(
          'INSERT INTO users (username, password, role, teacher_id, is_active) VALUES (?, ?, ?, ?, 1)',
          [finalUsername, hashed, t.role, t.id]
        );
        created++;
      }
      credentials.push({ name: t.name, username: finalUsername, password: plain_password, status: existing ? 'Updated' : 'Created' });
    }

    res.json({ success: true, created, updated, credentials });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST reset password for a single teacher ──────────────────────────────────
router.post('/reset/:teacher_id', async (req, res) => {
  const { teacher_id } = req.params;
  const { plain_password } = req.body;

  if (!plain_password) {
    return res.status(400).json({ error: 'plain_password required' });
  }

  try {
    const hashed = await bcrypt.hash(plain_password, 10);
    await db.query(
      'UPDATE users SET password = ? WHERE teacher_id = ?',
      [hashed, teacher_id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST bulk reset passwords ─────────────────────────────────────────────────
router.post('/reset-bulk', async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT u.id, u.teacher_id, u.username,
        CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS name
      FROM users u
      JOIN teachers t ON t.id = u.teacher_id
      WHERE u.teacher_id IS NOT NULL
    `);
    const credentials = [];
    for (const u of users) {
      const plain_password = String(Math.floor(100000 + Math.random() * 900000));
      const hashed = await bcrypt.hash(plain_password, 10);
      await db.query(
        'UPDATE users SET password = ? WHERE id = ?',
        [hashed, u.id]
      );
      credentials.push({ name: u.name, username: u.username, password: plain_password });
    }
    res.json({ success: true, reset: users.length, credentials });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT update username for a teacher ────────────────────────────────────────
router.put('/:teacher_id', async (req, res) => {
  const { teacher_id } = req.params;
  const { username, plain_password } = req.body;

  try {
    const [[existing]] = await db.query('SELECT id FROM users WHERE teacher_id = ?', [teacher_id]);
    if (!existing) return res.status(404).json({ error: 'No credentials found for this teacher' });

    const fields = [];
    const values = [];

    if (username) { fields.push('username = ?'); values.push(username); }
    if (plain_password) {
      const hashed = await bcrypt.hash(plain_password, 10);
      fields.push('password = ?');
      values.push(hashed);
    }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    values.push(teacher_id);
    await db.query(`UPDATE users SET ${fields.join(', ')} WHERE teacher_id = ?`, values);
    res.json({ success: true });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already taken.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE credentials for a teacher ─────────────────────────────────────────
router.delete('/:teacher_id', async (req, res) => {
  try {
    await db.query('DELETE FROM users WHERE teacher_id = ?', [req.params.teacher_id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH toggle active status ────────────────────────────────────────────────
router.patch('/toggle/:teacher_id', async (req, res) => {
  try {
    await db.query(
      'UPDATE users SET is_active = NOT is_active WHERE teacher_id = ?',
      [req.params.teacher_id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST set same password for all teachers ───────────────────────────────────
router.post('/set-password-all', async (req, res) => {
  const { plain_password } = req.body;
  if (!plain_password || plain_password.trim().length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters.' });
  }
  try {
    const hashed = await bcrypt.hash(plain_password, 10);
    const [result] = await db.query(
      'UPDATE users SET password = ? WHERE teacher_id IS NOT NULL',
      [hashed]
    );
    res.json({ success: true, updated: result.affectedRows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
