const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { emitNotification } = require('../../socketBus');
const { requireRole } = require('../../middleware/authorize');

const PORTAL_ROLES = ['teacher', 'coordinator', 'accountant'];
const isPortalUser = (user) => PORTAL_ROLES.includes(user?.role) && Boolean(user?.teacher_id);

// ─── Auto-create tables on startup ─────────────────────────────────────────
async function ensureTables() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      title       VARCHAR(255) DEFAULT NULL,
      message     TEXT NOT NULL,
      type        VARCHAR(50) DEFAULT 'info',
      category    VARCHAR(60) DEFAULT 'General',
      priority    VARCHAR(30) DEFAULT 'Normal',
      link        VARCHAR(255) DEFAULT NULL,
      is_read     TINYINT(1) DEFAULT 0,
      created_by  VARCHAR(100) DEFAULT 'system',
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).catch(console.error);

  // Guarded ALTERs for existing installs without running migration 0044 yet
  await db.query(`ALTER TABLE notifications ADD COLUMN title VARCHAR(255) DEFAULT NULL`).catch(() => {});
  await db.query(`ALTER TABLE notifications ADD COLUMN category VARCHAR(60) DEFAULT 'General'`).catch(() => {});
  await db.query(`ALTER TABLE notifications ADD COLUMN priority VARCHAR(30) DEFAULT 'Normal'`).catch(() => {});

  // `link` was added after the table already existed on some installs —
  // same guarded-ALTER pattern used for the IMAP columns in mailFetcher.js.
  await db.query(`ALTER TABLE notifications ADD COLUMN link VARCHAR(255) DEFAULT NULL`).catch(() => { /* column already exists */ });

  // `target_teacher_id` scopes a notification to one specific teacher-
  // portal user (NULL = Admin-only). See 0025_notifications_target_teacher_schema.sql.
  await db.query(`ALTER TABLE notifications ADD COLUMN target_teacher_id INT DEFAULT NULL`).catch(() => { /* column already exists */ });

  await db.query(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id           INT AUTO_INCREMENT PRIMARY KEY,
      action       VARCHAR(255) NOT NULL,
      module       VARCHAR(100) DEFAULT 'general',
      performed_by VARCHAR(100) DEFAULT 'admin',
      created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).catch(console.error);

  await db.query(`
    CREATE TABLE IF NOT EXISTS sticky_notes (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      note        TEXT NOT NULL,
      color       VARCHAR(20) DEFAULT '#fef9c3',
      is_done     TINYINT(1) DEFAULT 0,
      created_by  VARCHAR(100) DEFAULT 'admin',
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).catch(console.error);
}

ensureTables();

// ─── NOTIFICATIONS ─────────────────────────────────────────────────────────

// GET notifications (newest first, optional read/category/priority/search/limit filters)
// Admin sees every notification. A teacher-portal user (teacher /
// coordinator / accountant) only sees notifications explicitly targeted
// at them (target_teacher_id = their own id) — e.g. a message Admin sent
// them — never another teacher's notifications or admin-only ones
// (mail, helpdesk, feedback, bill reminders).
router.get('/notifications', async (req, res) => {
  try {
    const { read, category, priority, search, limit } = req.query;
    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 500);
    const clauses = [];
    const params = [];

    if (isPortalUser(req.user)) {
      clauses.push('target_teacher_id = ?');
      params.push(req.user.teacher_id);
    }
    if (read === 'unread') {
      clauses.push('is_read = 0');
    } else if (read === 'read') {
      clauses.push('is_read = 1');
    }
    if (category) {
      clauses.push('category = ?');
      params.push(category);
    }
    if (priority) {
      clauses.push('priority = ?');
      params.push(priority);
    }
    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      clauses.push('(COALESCE(title, "") LIKE ? OR message LIKE ?)');
      params.push(term, term);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ?`,
      [...params, parsedLimit]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create (Admin / Superadmin / Coordinator only)
router.post('/notifications', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  const { title, message, type, category, priority, created_by, link, target_teacher_id } = req.body;
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'message is required' });
  }
  try {
    const [result] = await db.query(
      `INSERT INTO notifications (title, message, type, category, priority, created_by, link, target_teacher_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title ? String(title).trim() : null,
        String(message).trim(),
        type || 'info',
        category || 'General',
        priority || 'Normal',
        created_by || req.user?.username || 'admin',
        link || null,
        target_teacher_id || null,
      ]
    );
    const [rows] = await db.query('SELECT * FROM notifications WHERE id = ?', [result.insertId]);
    emitNotification(rows[0]); // push to navbar bell instantly, no waiting for the next poll
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH mark one as read
router.patch('/notifications/:id/read', async (req, res) => {
  try {
    if (isPortalUser(req.user)) {
      await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND target_teacher_id = ?', [req.params.id, req.user.teacher_id]);
    } else {
      await db.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH mark all as read
router.patch('/notifications/read-all', async (req, res) => {
  try {
    if (isPortalUser(req.user)) {
      await db.query('UPDATE notifications SET is_read = 1 WHERE target_teacher_id = ?', [req.user.teacher_id]);
    } else {
      await db.query('UPDATE notifications SET is_read = 1');
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE all read notifications (must be registered BEFORE /notifications/:id)
router.delete('/notifications/read', async (req, res) => {
  try {
    if (isPortalUser(req.user)) {
      await db.query('DELETE FROM notifications WHERE is_read = 1 AND target_teacher_id = ?', [req.user.teacher_id]);
    } else {
      await db.query('DELETE FROM notifications WHERE is_read = 1');
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE one
router.delete('/notifications/:id', async (req, res) => {
  try {
    if (isPortalUser(req.user)) {
      await db.query('DELETE FROM notifications WHERE id = ? AND target_teacher_id = ?', [req.params.id, req.user.teacher_id]);
    } else {
      await db.query('DELETE FROM notifications WHERE id = ?', [req.params.id]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ACTIVITY LOGS ─────────────────────────────────────────────────────────

// GET recent (newest first, limit 100)
router.get('/activities', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 100'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST log activity
router.post('/activities', async (req, res) => {
  const { action, module, performed_by } = req.body;
  if (!action) return res.status(400).json({ error: 'action is required' });
  try {
    const [result] = await db.query(
      'INSERT INTO activity_logs (action, module, performed_by) VALUES (?, ?, ?)',
      [action, module || 'general', performed_by || 'admin']
    );
    const [rows] = await db.query('SELECT * FROM activity_logs WHERE id = ?', [result.insertId]);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE one activity
router.delete('/activities/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM activity_logs WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── STICKY NOTES ──────────────────────────────────────────────────────────

// GET all
router.get('/sticky-notes', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM sticky_notes ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create
router.post('/sticky-notes', async (req, res) => {
  const { note, color, created_by } = req.body;
  if (!note) return res.status(400).json({ error: 'note is required' });
  try {
    const [result] = await db.query(
      'INSERT INTO sticky_notes (note, color, created_by) VALUES (?, ?, ?)',
      [note, color || '#fef9c3', created_by || 'admin']
    );
    const [rows] = await db.query('SELECT * FROM sticky_notes WHERE id = ?', [result.insertId]);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH toggle done
router.patch('/sticky-notes/:id/toggle', async (req, res) => {
  try {
    await db.query(
      'UPDATE sticky_notes SET is_done = NOT is_done WHERE id = ?',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE one
router.delete('/sticky-notes/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM sticky_notes WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
