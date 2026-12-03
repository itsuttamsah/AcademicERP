// backend/routes/communication/mailbox.js
//
// Internal school mailbox (email-style, folder-based: Inbox / Sent / Drafts / Trash).
// There is currently no per-logged-in-user session wired into the Communication
// module anywhere in this app (Announcements and Messages both hardcode the
// operator as "Admin" too) — so this module follows the same convention: it is
// a single shared institutional mailbox operated as "Admin". Folder membership
// is derived from sender_name / recipient_name being 'Admin', which keeps the
// door open to swap in real per-user identity later without changing the schema.
//
// Folder rules:
//   inbox  -> recipient_name = viewer AND is_draft = 0 AND deleted_by_recipient = 0
//   sent   -> sender_name    = viewer AND is_draft = 0 AND deleted_by_sender    = 0
//   drafts -> sender_name    = viewer AND is_draft = 1 AND deleted_by_sender    = 0
//   trash  -> (sender_name = viewer AND deleted_by_sender = 1)
//          OR (recipient_name = viewer AND deleted_by_recipient = 1)

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');
const { dispatchMailboxEmail } = require('../../services/mailDispatcher');
const { emitNotification } = require('../../socketBus');
const { safeAttachmentFilter } = require('../../utils/uploadFilter');

const VIEWER = 'Admin'; // see note above

// Defense in depth: Mailbox is admin portal only. The frontend already
// hides/removes it from the Teacher Portal (sidebar, routes, feature
// defaults), but a teacher/coordinator/accountant token could otherwise
// still call these endpoints directly and read/send from the shared Admin
// inbox — block that at the API layer too.
router.use((req, res, next) => {
  if (['teacher', 'coordinator', 'accountant'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Mailbox is only available in the Admin portal' });
  }
  next();
});

// custom_emails wasn't part of the original comm_mailbox schema — added here
// so a draft composed with one-off addresses still has them when it's later
// edited and actually sent. Stored as a JSON-stringified array. Safe/idempotent,
// same pattern as fee_ledger.js's own ADD COLUMN.
db.query(`ALTER TABLE comm_mailbox ADD COLUMN custom_emails TEXT DEFAULT NULL`)
  .catch(() => { /* column may already exist */ });
db.query(`ALTER TABLE comm_mailbox ADD COLUMN created_by_user_id INT DEFAULT NULL`)
  .catch(() => {});
db.query(`ALTER TABLE comm_mailbox ADD COLUMN created_by_name VARCHAR(150) DEFAULT NULL`)
  .catch(() => {});

// Basic RFC-5322-ish sanity check — not exhaustive, just enough to catch typos
// before we hand an address to SMTP.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanEmails = (arr) => {
  if (!Array.isArray(arr)) return { emails: [], invalid: [] };
  const seen = new Set();
  const emails = [];
  const invalid = [];
  for (const raw of arr) {
    const e = String(raw || '').trim();
    if (!e) continue;
    if (!EMAIL_RE.test(e)) { invalid.push(e); continue; }
    const key = e.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    emails.push(e);
  }
  return { emails, invalid };
};

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'mailbox');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = `mail-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safe);
  }
});

const upload = multer({
  storage,
  fileFilter: safeAttachmentFilter,
  limits: { fileSize: 20 * 1024 * 1024 }
});

// custom_emails is stored as a JSON string; these keep every route consistent
// about the shape (always an array in/out, regardless of whether the column
// happens to be NULL, empty, or from a row written before this column existed).
const serializeCustomEmails = (arr) => (Array.isArray(arr) && arr.length ? JSON.stringify(arr) : null);
const withParsedCustomEmails = (mail) => {
  if (!mail) return mail;
  let custom_emails = [];
  try { custom_emails = mail.custom_emails ? JSON.parse(mail.custom_emails) : []; } catch { custom_emails = []; }
  return { ...mail, custom_emails };
};

// ── POST /api/mailbox/upload ─────────────────────────────────────────────────
router.post('/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const fileUrl = `/uploads/mailbox/${req.file.filename}`;
    res.json({ url: fileUrl, filename: req.file.originalname, size: req.file.size });
  } catch (err) {
    console.error('[Mailbox] POST /upload error:', err);
    res.status(500).json({ error: 'File upload failed' });
  }
});

// ── GET /api/mailbox/recipients ──────────────────────────────────────────────
// Same recipient directory shape used by the Messages module, kept as its own
// copy here so this module has no cross-module dependency.
router.get('/recipients', async (req, res) => {
  try {
    const [students] = await db.query(`
      SELECT s.id,
             CONCAT(s.first_name,
                    IF(s.middle_name IS NOT NULL AND s.middle_name != '', CONCAT(' ', s.middle_name), ''),
                    ' ', s.last_name) AS full_name,
             s.registration_no,
             s.photo,
             s.email,
             s.father_email,
             s.mother_email,
             c.name AS class_name,
             sec.name AS section_name
      FROM students s
      LEFT JOIN classes c   ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.status != 'passout'
      LIMIT 200
    `);

    const [teachers] = await db.query(`
      SELECT id,
             CONCAT(first_name, IF(middle_name IS NOT NULL AND middle_name != '', CONCAT(' ', middle_name), ''), ' ', last_name) AS full_name,
             employee_code,
             department,
             photo,
             office_email,
             personal_email
      FROM teachers
      WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive'))
      LIMIT 200
    `);

    const [classes] = await db.query(`SELECT id, name FROM classes ORDER BY order_no ASC`);

    res.json({
      students: students.map(s => {
        const parts = [s.full_name, s.registration_no, s.class_name, s.section_name].filter(Boolean);
        const hasEmail = !!(s.email || s.father_email || s.mother_email);
        return {
          id: `std_${s.id}`,
          name: parts.join(' – '),
          photo: s.photo ? `/uploads/students/${s.photo}` : null,
          type: 'Individual Student',
          has_email: hasEmail,
        };
      }),
      teachers: teachers.map(t => ({
        id: `tch_${t.id}`,
        name: `${t.full_name} (${t.department || t.employee_code || 'Teacher'})`,
        photo: t.photo ? `/uploads/teachers/${t.photo}` : null,
        type: 'Individual Teacher',
        has_email: !!(t.office_email || t.personal_email),
      })),
      classes: classes.map(c => ({
        id: `cls_${c.id}`,
        name: `Class: ${c.name}`,
        type: 'Class / Section',
        has_email: true, // resolved at send-time
      })),
      departments: [
        { id: 'dept_admin', name: 'Department: Administration', type: 'Department', has_email: true },
        { id: 'dept_academic', name: 'Department: Academic Affairs', type: 'Department', has_email: true },
        { id: 'dept_exam', name: 'Department: Examination Cell', type: 'Department', has_email: true },
        { id: 'dept_accounts', name: 'Department: Accounts & Fees', type: 'Department', has_email: true }
      ],
      institution: [
        { id: 'all', name: 'Entire Institution', type: 'Entire Institution', has_email: true }
      ]
    });
  } catch (err) {
    console.error('[Mailbox] GET /recipients error:', err.message);
    res.status(500).json({ error: 'Failed to load recipients' });
  }
});

// ── GET /api/mailbox?folder=inbox|sent|drafts|trash&search=&starred=1 ───────
router.get('/', async (req, res) => {
  try {
    const folder = (req.query.folder || 'inbox').toLowerCase();
    const { search, starred } = req.query;

    let where;
    const params = [];

    if (folder === 'inbox') {
      where = `recipient_name = ? AND is_draft = 0 AND deleted_by_recipient = 0`;
      params.push(VIEWER);
    } else if (folder === 'sent') {
      where = `sender_name = ? AND is_draft = 0 AND deleted_by_sender = 0`;
      params.push(VIEWER);
    } else if (folder === 'drafts') {
      where = `sender_name = ? AND is_draft = 1 AND deleted_by_sender = 0`;
      params.push(VIEWER);
    } else if (folder === 'trash') {
      where = `((sender_name = ? AND deleted_by_sender = 1) OR (recipient_name = ? AND deleted_by_recipient = 1))`;
      params.push(VIEWER, VIEWER);
    } else {
      return res.status(400).json({ error: 'Invalid folder. Use inbox, sent, drafts, or trash.' });
    }

    if (starred === 'true' || starred === '1') {
      where += ` AND is_starred = 1`;
    }

    if (search) {
      where += ` AND (subject LIKE ? OR body LIKE ? OR sender_name LIKE ? OR recipient_name LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [rows] = await db.query(
      `SELECT * FROM comm_mailbox WHERE ${where} ORDER BY created_at DESC`,
      params
    );

    const [unreadRows] = await db.query(
      `SELECT COUNT(*) as count FROM comm_mailbox WHERE recipient_name = ? AND is_draft = 0 AND deleted_by_recipient = 0 AND is_read = 0`,
      [VIEWER]
    );

    res.json({ mails: rows.map(withParsedCustomEmails), unread_count: unreadRows[0].count });
  } catch (err) {
    console.error('[Mailbox] GET / error:', err.message);
    res.status(500).json({ error: 'Failed to fetch mail' });
  }
});

// ── GET /api/mailbox/:id ─────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Mail not found' });

    const mail = rows[0];

    // Auto mark-as-read only when the viewer is opening it as the recipient
    if (mail.recipient_name === VIEWER && !mail.is_read) {
      await db.query(`UPDATE comm_mailbox SET is_read = 1 WHERE id = ?`, [req.params.id]);
      mail.is_read = 1;
    }

    res.json(withParsedCustomEmails(mail));
  } catch (err) {
    console.error('[Mailbox] GET /:id error:', err.message);
    res.status(500).json({ error: 'Failed to fetch mail' });
  }
});

// ── POST /api/mailbox ─────────────────────────────────────────────────────────
// Body: { recipient_type, recipient_id, recipient_name, custom_emails, subject, body, attachment_url, is_draft, parent_mail_id }
router.post('/', async (req, res) => {
  try {
    const {
      recipient_type,
      recipient_id,
      recipient_name,
      custom_emails,   // array of email strings when recipient_mode === 'custom'
      subject,
      body,
      attachment_url,
      is_draft,
      parent_mail_id
    } = req.body;

    const draft = is_draft ? 1 : 0;
    const { emails: cleanedCustomEmails, invalid: invalidCustomEmails } = cleanEmails(custom_emails);
    const isCustomType = recipient_type === 'Custom / External Email';

    if (!draft) {
      if (invalidCustomEmails.length > 0) {
        return res.status(400).json({ error: `Invalid email address: ${invalidCustomEmails[0]}` });
      }
      // A "Custom / External Email" mail has no institutional recipient_name —
      // it's valid as long as at least one custom email was supplied. Every
      // other recipient_type still needs a resolved recipient_name.
      if (isCustomType) {
        if (cleanedCustomEmails.length === 0) return res.status(400).json({ error: 'At least one email address is required' });
      } else if (!recipient_name) {
        return res.status(400).json({ error: 'Recipient is required' });
      }
      if (!body || !body.trim()) return res.status(400).json({ error: 'Mail body is required' });
    }

    // Display name for a custom-recipient mail: derived from the addresses
    // themselves since there's no institutional name to fall back on.
    const resolvedRecipientName = isCustomType
      ? (cleanedCustomEmails.length > 1
        ? `${cleanedCustomEmails[0]} (+${cleanedCustomEmails.length - 1} more)`
        : (cleanedCustomEmails[0] || ''))
      : (recipient_name || '');

    const [result] = await db.query(
      `INSERT INTO comm_mailbox
         (parent_mail_id, sender_name, sender_role, created_by_user_id, created_by_name, recipient_type, recipient_id, recipient_name, custom_emails, subject, body, attachment_url, is_draft, is_read)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parent_mail_id || null,
        VIEWER,
        'Admin',
        req.user?.id || null,
        req.user?.username || 'Admin',
        recipient_type || 'Individual Student',
        recipient_id || '',
        resolvedRecipientName,
        serializeCustomEmails(cleanedCustomEmails),
        (subject && subject.trim()) || '(No Subject)',
        (body || '').trim(),
        attachment_url || null,
        draft,
        draft ? 1 : 0
      ]
    );

    const [created] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [result.insertId]);
    const mail = created[0];

    // Same pattern as messages.js / helpdesk.js / feedback.js: every sent
    // (non-draft) mail also drops a row in `notifications` and pushes it
    // over the socket, so the navbar bell updates immediately. No `link`
    // yet — there's no teacher-portal mailbox viewing page to send people
    // to, so this just surfaces the alert without a broken click-through.
    if (!draft) {
      try {
        const notifMessage = `New mail from Admin to ${resolvedRecipientName || 'recipient'}${mail.subject ? `: ${mail.subject}` : ''}`;
        const [notifResult] = await db.query(
          'INSERT INTO notifications (message, type, created_by, link) VALUES (?, ?, ?, ?)',
          [notifMessage, 'mail', 'admin', null]
        );
        const [notifRows] = await db.query('SELECT * FROM notifications WHERE id = ?', [notifResult.insertId]);
        emitNotification(notifRows[0]);
      } catch (notifErr) {
        console.error('[Mailbox] Failed to create notification for sent mail:', notifErr.message);
      }
    }

    // ── Dispatch real email (non-blocking) ──────────────────────────────────
    let emailResult = { sent: false, reason: 'draft' };
    if (!draft) {
      emailResult = await dispatchMailboxEmail({
        recipient_type: recipient_type || 'Individual Student',
        recipient_id: recipient_id || '',
        custom_emails: cleanedCustomEmails.length ? cleanedCustomEmails : null,
        subject: mail.subject,
        body: mail.body,
        attachmentUrl: mail.attachment_url,
      });
      console.log(`[Mailbox] Email dispatch:`, emailResult);
    }

    res.status(201).json({ ...withParsedCustomEmails(mail), email_sent: emailResult.sent, email_count: emailResult.count || 0, email_reason: emailResult.reason || null });
  } catch (err) {
    console.error('[Mailbox] POST / error:', err.message);
    res.status(500).json({ error: 'Failed to send mail' });
  }
});


// ── PUT /api/mailbox/:id ──────────────────────────────────────────────────────
// Edit a draft in place, or send it (is_draft: false flips it out of Drafts into Sent).
router.put('/:id', async (req, res) => {
  try {
    const { recipient_type, recipient_id, recipient_name, custom_emails, subject, body, attachment_url, is_draft } = req.body;

    const [existingRows] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!existingRows.length) return res.status(404).json({ error: 'Mail not found' });
    if (existingRows[0].sender_name !== VIEWER) return res.status(403).json({ error: 'Only the sender can edit this mail' });

    const draft = is_draft ? 1 : 0;
    const isCustomType = recipient_type === 'Custom / External Email';

    // custom_emails: keep whatever was already stored on this row if the
    // caller didn't send the field at all (undefined) — e.g. a plain
    // "mark read" style partial update shouldn't wipe it. An explicit []
    // or omission-with-intent-to-clear still clears it, since that's a
    // real empty array, not undefined.
    let cleanedCustomEmails = [];
    let nextCustomEmails;
    if (custom_emails === undefined) {
      nextCustomEmails = existingRows[0].custom_emails;
      try { cleanedCustomEmails = nextCustomEmails ? JSON.parse(nextCustomEmails) : []; } catch { cleanedCustomEmails = []; }
    } else {
      const { emails, invalid } = cleanEmails(custom_emails);
      if (!draft && invalid.length > 0) return res.status(400).json({ error: `Invalid email address: ${invalid[0]}` });
      cleanedCustomEmails = emails;
      nextCustomEmails = serializeCustomEmails(emails);
    }

    if (!draft) {
      if (isCustomType) {
        if (cleanedCustomEmails.length === 0) return res.status(400).json({ error: 'At least one email address is required' });
      } else if (!recipient_name) {
        return res.status(400).json({ error: 'Recipient is required' });
      }
      if (!body || !body.trim()) return res.status(400).json({ error: 'Mail body is required' });
    }

    const resolvedRecipientName = isCustomType
      ? (cleanedCustomEmails.length > 1
        ? `${cleanedCustomEmails[0]} (+${cleanedCustomEmails.length - 1} more)`
        : (cleanedCustomEmails[0] || ''))
      : (recipient_name || '');

    await db.query(
      `UPDATE comm_mailbox SET
         recipient_type = ?, recipient_id = ?, recipient_name = ?, custom_emails = ?,
         subject = ?, body = ?, attachment_url = ?, is_draft = ?
       WHERE id = ?`,
      [
        recipient_type || 'Individual Student',
        recipient_id || '',
        resolvedRecipientName,
        nextCustomEmails,
        (subject && subject.trim()) || '(No Subject)',
        (body || '').trim(),
        attachment_url || null,
        draft,
        req.params.id
      ]
    );

    const [updated] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    const mail = updated[0];

    // ── Dispatch real email when a draft is being sent (non-blocking) ───────
    // This is the fix for the gap where custom_emails was silently dropped
    // on the draft→sent path: it's now read back off the row itself (mail.custom_emails),
    // not from req.body, so it survives regardless of how many edits happened in between.
    let emailResult = { sent: false, reason: 'draft' };
    if (!draft) {
      emailResult = await dispatchMailboxEmail({
        recipient_type: mail.recipient_type,
        recipient_id: mail.recipient_id,
        custom_emails: mail.custom_emails ? JSON.parse(mail.custom_emails) : null,
        subject: mail.subject,
        body: mail.body,
        attachmentUrl: mail.attachment_url,
      });
      console.log(`[Mailbox] Email dispatch (draft→sent):`, emailResult);
    }

    res.json({ ...withParsedCustomEmails(mail), email_sent: emailResult.sent, email_count: emailResult.count || 0, email_reason: emailResult.reason || null });
  } catch (err) {
    console.error('[Mailbox] PUT /:id error:', err.message);
    res.status(500).json({ error: 'Failed to update mail' });
  }
});

// ── PUT /api/mailbox/:id/star ────────────────────────────────────────────────
router.put('/:id/star', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT is_starred FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Mail not found' });

    const newStarred = rows[0].is_starred ? 0 : 1;
    await db.query(`UPDATE comm_mailbox SET is_starred = ? WHERE id = ?`, [newStarred, req.params.id]);
    res.json({ id: Number(req.params.id), is_starred: !!newStarred });
  } catch (err) {
    console.error('[Mailbox] PUT /:id/star error:', err.message);
    res.status(500).json({ error: 'Failed to toggle star' });
  }
});

// ── PUT /api/mailbox/:id/read ────────────────────────────────────────────────
// Body: { is_read: boolean } — lets the UI mark unread again, not just read.
router.put('/:id/read', async (req, res) => {
  try {
    const isRead = req.body.is_read === false ? 0 : 1;
    await db.query(`UPDATE comm_mailbox SET is_read = ? WHERE id = ?`, [isRead, req.params.id]);
    res.json({ id: Number(req.params.id), is_read: !!isRead });
  } catch (err) {
    console.error('[Mailbox] PUT /:id/read error:', err.message);
    res.status(500).json({ error: 'Failed to update read status' });
  }
});

// ── PUT /api/mailbox/:id/restore ─────────────────────────────────────────────
// Pulls a mail back out of Trash for whichever side (sender/recipient) the viewer was.
router.put('/:id/restore', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Mail not found' });
    const mail = rows[0];

    if (mail.sender_name === VIEWER) {
      await db.query(`UPDATE comm_mailbox SET deleted_by_sender = 0 WHERE id = ?`, [req.params.id]);
    }
    if (mail.recipient_name === VIEWER) {
      await db.query(`UPDATE comm_mailbox SET deleted_by_recipient = 0 WHERE id = ?`, [req.params.id]);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[Mailbox] PUT /:id/restore error:', err.message);
    res.status(500).json({ error: 'Failed to restore mail' });
  }
});

// ── DELETE /api/mailbox/:id/permanent ────────────────────────────────────────
// Permanently removes a mail that is already sitting in Trash for this viewer.
// This mailbox is single-operator (see note at top of file — sender_name is
// always 'Admin'), so the two-sided soft-delete flags below never both flip to
// 1 through normal use; a message the viewer already moved to Trash needs an
// explicit "delete forever" action to actually leave the database.
router.delete('/:id/permanent', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Mail not found' });
    const mail = rows[0];

    const inTrash =
      (mail.sender_name === VIEWER && mail.deleted_by_sender) ||
      (mail.recipient_name === VIEWER && mail.deleted_by_recipient);

    if (!inTrash) {
      return res.status(400).json({ error: 'Mail must be in Trash before it can be permanently deleted' });
    }

    await db.query(`DELETE FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    res.json({ success: true, permanently_deleted: true });
  } catch (err) {
    console.error('[Mailbox] DELETE /:id/permanent error:', err.message);
    res.status(500).json({ error: 'Failed to permanently delete mail' });
  }
});

// ── DELETE /api/mailbox/:id ──────────────────────────────────────────────────
// Soft delete: moves to Trash for whichever side the viewer is on.
// A mail already in Trash for both sides is purged for real.
router.delete('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT * FROM comm_mailbox WHERE id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Mail not found' });
    const mail = rows[0];

    const willDeleteBySender = mail.sender_name === VIEWER ? 1 : mail.deleted_by_sender;
    const willDeleteByRecipient = mail.recipient_name === VIEWER ? 1 : mail.deleted_by_recipient;

    // Drafts have no "other side" — deleting a draft removes it outright.
    if (mail.is_draft || (willDeleteBySender && willDeleteByRecipient)) {
      await db.query(`DELETE FROM comm_mailbox WHERE id = ?`, [req.params.id]);
      return res.json({ success: true, permanently_deleted: true });
    }

    await db.query(
      `UPDATE comm_mailbox SET deleted_by_sender = ?, deleted_by_recipient = ? WHERE id = ?`,
      [willDeleteBySender, willDeleteByRecipient, req.params.id]
    );
    res.json({ success: true, permanently_deleted: false });
  } catch (err) {
    console.error('[Mailbox] DELETE /:id error:', err.message);
    res.status(500).json({ error: 'Failed to delete mail' });
  }
});

module.exports = router;