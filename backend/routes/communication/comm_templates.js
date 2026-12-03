// backend/routes/communication/comm_templates.js
//
// Communication ▸ Templates — reusable Email/SMS/Notification content.
// Simple CRUD; no send logic lives here (that belongs to whatever
// compose screen — Announcements/Notifications — references a template
// by id later in Phase 1).

const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

const VALID_TYPES = ['email', 'sms', 'notification'];

const DEFAULT_PRESET_TEMPLATES = [
  {
    name: 'Student Absent Alert (SMS)',
    type: 'sms',
    subject: null,
    body: 'Dear Parent, your child {student_name} of Class {class_name}-{section_name} was marked ABSENT today ({date}). If you have not sent an absence note, please contact {school_name}.'
  },
  {
    name: 'Student Absent Alert (Notification)',
    type: 'notification',
    subject: 'Absence Notice: {student_name} - {date}',
    body: 'Dear Parent, {student_name} ({class_name}-{section_name}) was recorded ABSENT on {date}. Please submit an excuse letter or contact the school administration.'
  },
  {
    name: 'Fee Payment Reminder (SMS)',
    type: 'sms',
    subject: null,
    body: 'Dear Parent, this is a friendly reminder that pending school fees of Rs. {amount} for {student_name} ({class_name}) are due by {due_date}. Please clear dues to avoid late fine. - {school_name}'
  },
  {
    name: 'Fee Payment Reminder (Email)',
    type: 'email',
    subject: 'Fee Payment Reminder: {student_name} ({class_name}) - {school_name}',
    body: 'Dear {parent_name},\n\nThis is a gentle reminder regarding the outstanding school fee for your ward {student_name} studying in Class {class_name}-{section_name}.\n\nTotal Due Amount: Rs. {amount}\nDue Date: {due_date}\n\nKindly make the payment through the student portal, online banking, or at the school fee counter before the due date to avoid any late penalty.\n\nFor fee-related queries, please contact the accounts department.\n\nWarm regards,\nAccounts Section\n{school_name}'
  },
  {
    name: 'Exam Schedule Announcement (Notification)',
    type: 'notification',
    subject: '{exam_name} Schedule Published',
    body: 'Dear Students and Parents, the routine for {exam_name} for Class {class_name} has been published. Please check the student portal or examination board for full details.'
  },
  {
    name: 'Exam Result & Marksheet Published (Notification)',
    type: 'notification',
    subject: 'Result Published: {exam_name}',
    body: 'Dear Parent, results for {exam_name} have been officially declared. You can view and download the terminal marksheet of {student_name} from the student portal.'
  },
  {
    name: 'Emergency School Closure Notice (SMS)',
    type: 'sms',
    subject: null,
    body: 'Notice: {school_name} will remain CLOSED on {date} due to unforeseen circumstances / adverse weather. Regular classes will resume on the next working day.'
  },
  {
    name: 'General School Holiday Notice (Email)',
    type: 'email',
    subject: 'School Holiday Notice: {date} - {school_name}',
    body: 'Dear Parents and Students,\n\nPlease be informed that {school_name} will remain closed on {date} on the occasion of holiday.\n\nRegular academic activities and classes will resume on the next working day as per schedule.\n\nWishing you a safe and pleasant holiday.\n\nSincerely,\nAdministration\n{school_name}'
  }
];

// ── POST /api/comm-templates/seed-defaults ───────────────────────────
// Seeds missing standard default templates
router.post('/seed-defaults', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const [existingRows] = await db.query('SELECT name FROM comm_templates');
    const existingNames = new Set(existingRows.map(r => r.name.toLowerCase().trim()));

    const toInsert = DEFAULT_PRESET_TEMPLATES.filter(
      p => !existingNames.has(p.name.toLowerCase().trim())
    );

    if (toInsert.length === 0) {
      return res.json({
        success: true,
        seededCount: 0,
        message: 'All default templates are already present.'
      });
    }

    for (const tpl of toInsert) {
      await db.query(
        `INSERT INTO comm_templates (name, type, subject, body, created_by)
         VALUES (?, ?, ?, ?, NULL)`,
        [tpl.name, tpl.type, tpl.subject, tpl.body]
      );
    }

    res.json({
      success: true,
      seededCount: toInsert.length,
      message: `Successfully loaded ${toInsert.length} default template(s).`
    });
  } catch (err) {
    console.error('POST /api/comm-templates/seed-defaults error:', err);
    res.status(500).json({ error: 'Failed to seed default templates' });
  }
});

// ── GET /api/comm-templates ──────────────────────────────────────────
// Optional ?type=email|sms|notification filter
router.get('/', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  const { type } = req.query;
  try {
    let query = `
      SELECT t.id, t.name, t.type, t.subject, t.body, t.created_by,
             u.username AS created_by_username, t.created_at, t.updated_at
      FROM comm_templates t
      LEFT JOIN users u ON t.created_by = u.id
    `;
    const params = [];
    if (type) {
      query += ' WHERE t.type = ?';
      params.push(type);
    }
    query += ' ORDER BY t.updated_at DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /api/comm-templates error:', err);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

// ── GET /api/comm-templates/:id ──────────────────────────────────────
router.get('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM comm_templates WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /api/comm-templates/:id error:', err);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

// ── POST /api/comm-templates ─────────────────────────────────────────
router.post('/', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  const { name, type, subject, body, created_by } = req.body;

  if (!name || !name.trim()) return res.status(400).json({ error: 'Template name is required' });
  if (!VALID_TYPES.includes(type)) return res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(', ')}` });
  if (!body || !body.trim()) return res.status(400).json({ error: 'Template body is required' });

  try {
    const [existing] = await db.query(
      'SELECT id FROM comm_templates WHERE LOWER(TRIM(name)) = LOWER(?) AND type = ? LIMIT 1',
      [name.trim(), type]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A template with this name and type already exists.' });
    }

    const [result] = await db.query(
      `INSERT INTO comm_templates (name, type, subject, body, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), type, subject || null, body, created_by || null]
    );
    res.status(201).json({ success: true, id: result.insertId, message: 'Template created' });
  } catch (err) {
    console.error('POST /api/comm-templates error:', err);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

// ── PUT /api/comm-templates/:id ──────────────────────────────────────
router.put('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  const { name, type, subject, body } = req.body;

  if (!name || !name.trim()) return res.status(400).json({ error: 'Template name is required' });
  if (!VALID_TYPES.includes(type)) return res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(', ')}` });
  if (!body || !body.trim()) return res.status(400).json({ error: 'Template body is required' });

  try {
    const [existing] = await db.query(
      'SELECT id FROM comm_templates WHERE LOWER(TRIM(name)) = LOWER(?) AND type = ? AND id != ? LIMIT 1',
      [name.trim(), type, req.params.id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Another template with this name and type already exists.' });
    }

    const [result] = await db.query(
      `UPDATE comm_templates SET name = ?, type = ?, subject = ?, body = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name.trim(), type, subject || null, body, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Template not found' });
    res.json({ success: true, message: 'Template updated' });
  } catch (err) {
    console.error('PUT /api/comm-templates/:id error:', err);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

// ── DELETE /api/comm-templates/:id ───────────────────────────────────
router.delete('/:id', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM comm_templates WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Template not found' });
    res.json({ success: true, message: 'Template deleted' });
  } catch (err) {
    console.error('DELETE /api/comm-templates/:id error:', err);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

module.exports = router;
