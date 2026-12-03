// backend/routes/communication/helpdesk.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { emitNotification } = require('../../socketBus');
const { requireRole } = require('../../middleware/authorize');

// Generates the next TKT-#### number by looking at the highest existing one.
// Not perfectly race-proof under heavy concurrent submission, but tickets
// are a low-frequency, human-submitted flow, so this matches the simplicity
// of the rest of this codebase (no dedicated sequence table).
async function nextTicketNo() {
  const [rows] = await db.query(
    `SELECT ticket_no FROM helpdesk_tickets ORDER BY id DESC LIMIT 1`
  );
  if (!rows.length) return 'TKT-1001';
  const lastNum = parseInt(String(rows[0].ticket_no).replace('TKT-', ''), 10) || 1000;
  return `TKT-${lastNum + 1}`;
}

// ── GET /api/helpdesk ─────────────────────────────────────────────────────────
// Optional ?category=&search= filters, newest first.
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    let sql = 'SELECT * FROM helpdesk_tickets WHERE 1=1';
    const params = [];
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (title LIKE ? OR ticket_no LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY created_at DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[HelpDesk] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

// ── POST /api/helpdesk ────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { category, title, description, priority, requester_name, requester_role } = req.body;
    if (!category || !title) {
      return res.status(400).json({ error: 'Category and title are required' });
    }

    const ticketNo = await nextTicketNo();
    const [result] = await db.query(
      `INSERT INTO helpdesk_tickets (ticket_no, category, title, description, priority, requester_name, requester_role)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ticketNo, category, title, description || null, priority || 'Medium', requester_name || 'Anonymous', requester_role || null]
    );
    const [created] = await db.query('SELECT * FROM helpdesk_tickets WHERE id = ?', [result.insertId]);

    try {
      const notifMessage = `New support ticket ${ticketNo} from ${requester_name || 'Anonymous'}: ${title}`;
      const [notifResult] = await db.query(
        'INSERT INTO notifications (message, type, created_by, link) VALUES (?, ?, ?, ?)',
        [notifMessage, 'helpdesk', requester_name || 'anonymous', '/communication/helpdesk']
      );
      const [notifRows] = await db.query('SELECT * FROM notifications WHERE id = ?', [notifResult.insertId]);
      emitNotification(notifRows[0]);
    } catch (notifErr) {
      console.error('[HelpDesk] Failed to create notification:', notifErr.message);
    }

    res.status(201).json(created[0]);
  } catch (err) {
    console.error('[HelpDesk] POST / error:', err.message);
    res.status(500).json({ error: 'Failed to raise ticket' });
  }
});

// ── PATCH /api/helpdesk/:id ───────────────────────────────────────────────────
// Status, priority, and/or assignment update.
router.patch('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const { status, priority, assigned_to } = req.body;
    const fields = [];
    const params = [];
    if (status) { fields.push('status = ?'); params.push(status); }
    if (priority) { fields.push('priority = ?'); params.push(priority); }
    if (assigned_to !== undefined) { fields.push('assigned_to = ?'); params.push(assigned_to); }
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(req.params.id);
    await db.query(`UPDATE helpdesk_tickets SET ${fields.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.query('SELECT * FROM helpdesk_tickets WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Ticket not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[HelpDesk] PATCH /:id error:', err.message);
    res.status(500).json({ error: 'Failed to update ticket' });
  }
});

// ── DELETE /api/helpdesk/:id ──────────────────────────────────────────────────
router.delete('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    await db.query('DELETE FROM helpdesk_tickets WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('[HelpDesk] DELETE /:id error:', err.message);
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
});

module.exports = router;
