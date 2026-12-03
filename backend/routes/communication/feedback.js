// backend/routes/communication/feedback.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { emitNotification } = require('../../socketBus');
const { requireRole } = require('../../middleware/authorize');

// ── GET /api/feedback ────────────────────────────────────────────────────────
// Optional ?category=&search= filters, newest first.
router.get('/', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const { category, search, role } = req.query;
    let sql = 'SELECT * FROM feedback WHERE 1=1';
    const params = [];
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (role && role !== 'All') {
      sql += ' AND submitter_role = ?';
      params.push(role);
    }
    if (search) {
      sql += ' AND (title LIKE ? OR message LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY created_at DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[Feedback] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// ── POST /api/feedback ───────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { category, title, message, rating, submitter_name, submitter_role } = req.body;
    if (!category || !title) {
      return res.status(400).json({ error: 'Category and title are required' });
    }

    const [result] = await db.query(
      `INSERT INTO feedback (category, title, message, rating, submitter_name, submitter_role)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [category, title, message || null, rating || null, submitter_name || 'Anonymous', submitter_role || null]
    );
    const [created] = await db.query('SELECT * FROM feedback WHERE id = ?', [result.insertId]);

    // Same pattern as inbound mail / new messages: drop a notification
    // row and push it over the socket so the bell updates immediately.
    try {
      const notifMessage = `New feedback from ${submitter_name || 'Anonymous'}: ${title}`;
      const [notifResult] = await db.query(
        'INSERT INTO notifications (message, type, created_by, link) VALUES (?, ?, ?, ?)',
        [notifMessage, 'feedback', submitter_name || 'anonymous', '/communication/feedback']
      );
      const [notifRows] = await db.query('SELECT * FROM notifications WHERE id = ?', [notifResult.insertId]);
      emitNotification(notifRows[0]);
    } catch (notifErr) {
      console.error('[Feedback] Failed to create notification:', notifErr.message);
    }

    res.status(201).json(created[0]);
  } catch (err) {
    console.error('[Feedback] POST / error:', err.message);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// ── PATCH /api/feedback/:id ──────────────────────────────────────────────────
// Admin response and/or status update.
router.patch('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const { status, admin_response } = req.body;
    const fields = [];
    const params = [];
    if (status) { fields.push('status = ?'); params.push(status); }
    if (admin_response !== undefined) { fields.push('admin_response = ?'); params.push(admin_response); }
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(req.params.id);
    await db.query(`UPDATE feedback SET ${fields.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.query('SELECT * FROM feedback WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Feedback not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[Feedback] PATCH /:id error:', err.message);
    res.status(500).json({ error: 'Failed to update feedback' });
  }
});

// ── DELETE /api/feedback/:id ─────────────────────────────────────────────────
router.delete('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    await db.query('DELETE FROM feedback WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('[Feedback] DELETE /:id error:', err.message);
    res.status(500).json({ error: 'Failed to delete feedback' });
  }
});

module.exports = router;
