// backend/routes/communication/dispatch.js
// Communication → Dispatch Center API for broadcast announcements via Email & SMS
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');
const { dispatchMailboxEmail } = require('../../services/mailDispatcher');
const { decrypt } = require('../../utils/commCrypto');

// ── Ensure schema ─────────────────────────────────────────────────────────────
async function ensureDispatchSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS dispatch_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        dispatch_type VARCHAR(50) NOT NULL DEFAULT 'custom',
        subject VARCHAR(255) NOT NULL,
        body TEXT NOT NULL,
        audience VARCHAR(100) NOT NULL,
        channels JSON NOT NULL,
        class_id INT NULL,
        section_id INT NULL,
        attachment_url VARCHAR(500) NULL,
        sent INT NOT NULL DEFAULT 0,
        failed INT NOT NULL DEFAULT 0,
        email_sent INT NOT NULL DEFAULT 0,
        sms_sent INT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'sent',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) {
    console.error('[Dispatch] Error ensuring dispatch_logs table:', err.message);
  }
}
ensureDispatchSchema();

// ── Resolve recipient contact details ─────────────────────────────────────────
async function resolveRecipients({ audience, class_id, section_id }) {
  const emails = new Set();
  const phones = new Set();

  const addEmail = (e) => {
    if (e && typeof e === 'string') {
      const trimmed = e.trim().toLowerCase();
      if (trimmed.includes('@') && trimmed.includes('.')) emails.add(trimmed);
    }
  };

  const addPhone = (p) => {
    if (p && typeof p === 'string') {
      const digits = p.trim().replace(/[^0-9+]/g, '');
      if (digits.length >= 7) phones.add(digits);
    }
  };

  const aud = (audience || '').toLowerCase();

  // If audience includes students, parents, class group, or broad broadcast
  const isStudentOrParent =
    aud.includes('parent') ||
    aud.includes('student') ||
    aud.includes('class') ||
    aud.includes('everyone') ||
    aud.includes('all') ||
    !aud;

  if (isStudentOrParent) {
    let sql = `
      SELECT email, father_email, mother_email, guardian_email,
             contact_no, father_contact, mother_contact, guardian_contact
      FROM students
      WHERE status != 'passout' OR status IS NULL
    `;
    const params = [];
    if (class_id) {
      sql += ' AND class_id = ?';
      params.push(class_id);
    }
    if (section_id) {
      sql += ' AND section_id = ?';
      params.push(section_id);
    }

    try {
      const [rows] = await db.query(sql, params);
      for (const r of rows) {
        // Parent details
        if (
          aud.includes('parent') ||
          aud.includes('class group') ||
          aud.includes('everyone') ||
          aud.includes('all parents') ||
          aud.includes('notice') ||
          aud.includes('fee') ||
          aud.includes('attendance') ||
          aud.includes('custom') ||
          !aud
        ) {
          addEmail(r.father_email);
          addEmail(r.mother_email);
          addEmail(r.guardian_email);
          addPhone(r.father_contact);
          addPhone(r.mother_contact);
          addPhone(r.guardian_contact);
        }

        // Student details
        if (
          aud.includes('student') ||
          aud.includes('class group') ||
          aud.includes('everyone') ||
          aud.includes('all students') ||
          aud.includes('schedule') ||
          aud.includes('exam') ||
          aud.includes('custom')
        ) {
          addEmail(r.email);
          addPhone(r.contact_no);
        }
      }
    } catch (err) {
      console.warn('[Dispatch] Error querying students for recipients:', err.message);
    }
  }

  // If audience includes teachers, staff, or broad broadcast
  const isTeacherOrStaff =
    aud.includes('teacher') ||
    aud.includes('staff') ||
    aud.includes('everyone') ||
    aud.includes('custom');

  if (isTeacherOrStaff) {
    try {
      const [tRows] = await db.query(
        "SELECT office_email, personal_email, contact_no FROM teachers WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive'))"
      );
      for (const r of tRows) {
        addEmail(r.office_email);
        addEmail(r.personal_email);
        addPhone(r.contact_no);
      }
    } catch (err) {
      console.warn('[Dispatch] Error querying teachers for recipients:', err.message);
    }
  }

  return {
    emails: [...emails],
    phones: [...phones],
  };
}

// ── SMS sender helper ─────────────────────────────────────────────────────────
async function sendSmsToPhone(settings, phone, message) {
  const apiKey = settings.sms_api_key_enc ? decrypt(settings.sms_api_key_enc) : '';
  const apiSecret = settings.sms_api_secret_enc ? decrypt(settings.sms_api_secret_enc) : '';

  const filled = (settings.sms_payload_template || '')
    .replace(/{api_key}/g, encodeURIComponent(apiKey))
    .replace(/{api_secret}/g, encodeURIComponent(apiSecret))
    .replace(/{sender_id}/g, encodeURIComponent(settings.sms_sender_id || ''))
    .replace(/{phone}/g, encodeURIComponent(phone))
    .replace(/{message}/g, encodeURIComponent(message));

  if (settings.sms_http_method === 'GET') {
    const sep = settings.sms_api_url.includes('?') ? '&' : '?';
    const res = await fetch(`${settings.sms_api_url}${sep}${filled}`);
    return res.ok;
  } else {
    const isJson = filled.trim().startsWith('{');
    const res = await fetch(settings.sms_api_url, {
      method: 'POST',
      headers: { 'Content-Type': isJson ? 'application/json' : 'application/x-www-form-urlencoded' },
      body: filled,
    });
    return res.ok;
  }
}

// ── GET /api/dispatch/logs ────────────────────────────────────────────────────
router.get('/logs', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 200);

    const [logs] = await db.query(
      'SELECT * FROM dispatch_logs ORDER BY created_at DESC LIMIT ?',
      [limit]
    );

    const normalizedLogs = logs.map(l => {
      let channels = l.channels;
      if (typeof channels === 'string') {
        try {
          channels = JSON.parse(channels);
        } catch (_) {
          channels = [];
        }
      }
      return {
        ...l,
        channels: Array.isArray(channels) ? channels : [],
      };
    });

    const [[stats]] = await db.query(`
      SELECT 
        COALESCE(SUM(sent), 0) AS total_sent,
        COALESCE(SUM(email_sent), 0) AS email_sent,
        COALESCE(SUM(sms_sent), 0) AS sms_sent,
        COALESCE(SUM(failed), 0) AS failed
      FROM dispatch_logs
    `);

    res.json({
      logs: normalizedLogs,
      total_sent: Number(stats?.total_sent || 0),
      email_sent: Number(stats?.email_sent || 0),
      sms_sent: Number(stats?.sms_sent || 0),
      failed: Number(stats?.failed || 0),
    });
  } catch (err) {
    console.error('[Dispatch] GET /logs error:', err);
    res.status(500).json({ error: 'Failed to fetch dispatch logs' });
  }
});

// ── POST /api/dispatch/send ───────────────────────────────────────────────────
router.post('/send', requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const {
      dispatch_type = 'custom',
      channels = [],
      audience = '',
      class_id = null,
      section_id = null,
      subject = '',
      body = '',
      attachment_url = null,
    } = req.body;

    if (!subject || !subject.trim() || !body || !body.trim()) {
      return res.status(400).json({ error: 'Subject and body are required' });
    }
    if (!Array.isArray(channels) || channels.length === 0) {
      return res.status(400).json({ error: 'At least one channel (email or sms) is required' });
    }

    const { emails, phones } = await resolveRecipients({ audience, class_id, section_id });

    let emailSent = 0;
    let emailFailed = 0;
    let smsSent = 0;
    let smsFailed = 0;

    // ── Email channel ──
    if (channels.includes('email')) {
      if (emails.length > 0) {
        const mailRes = await dispatchMailboxEmail({
          custom_emails: emails,
          subject: subject.trim(),
          body: body.trim(),
          attachmentUrl: attachment_url,
        });
        emailSent = mailRes.count || 0;
        emailFailed = emails.length - emailSent;
      } else {
        emailFailed = 1; // No target email addresses found
      }
    }

    // ── SMS channel ──
    if (channels.includes('sms')) {
      if (phones.length > 0) {
        const [settingsRows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
        const settings = settingsRows[0];
        if (settings && settings.sms_enabled && settings.sms_api_url) {
          const SMS_BATCH = 15;
          for (let i = 0; i < phones.length; i += SMS_BATCH) {
            const batch = phones.slice(i, i + SMS_BATCH);
            const results = await Promise.all(
              batch.map(phone => sendSmsToPhone(settings, phone, body.trim()).catch(() => false))
            );
            results.forEach(ok => {
              if (ok) smsSent++;
              else smsFailed++;
            });
          }
        } else {
          smsFailed = phones.length;
        }
      } else {
        smsFailed = 1; // No phone numbers found
      }
    }

    const totalSent = emailSent + smsSent;
    const totalFailed = emailFailed + smsFailed;
    const status = totalFailed === 0 && totalSent > 0 ? 'sent' : totalSent > 0 ? 'partial' : 'failed';
    console.log(`[Dispatch] "${subject}" completed: ${totalSent} sent, ${totalFailed} failed (Email: ${emailSent}, SMS: ${smsSent})`);

    const [insertResult] = await db.query(
      `INSERT INTO dispatch_logs 
        (dispatch_type, subject, body, audience, channels, class_id, section_id, attachment_url, sent, failed, email_sent, sms_sent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dispatch_type,
        subject.trim(),
        body.trim(),
        audience || 'General',
        JSON.stringify(channels),
        class_id || null,
        section_id || null,
        attachment_url || null,
        totalSent,
        totalFailed,
        emailSent,
        smsSent,
        status,
      ]
    );

    res.json({
      success: true,
      id: insertResult.insertId,
      sent: totalSent,
      failed: totalFailed,
      email_sent: emailSent,
      sms_sent: smsSent,
      status,
    });
  } catch (err) {
    console.error('[Dispatch] POST /send error:', err);
    res.status(500).json({ error: err.message || 'Failed to send dispatch' });
  }
});

module.exports = router;
