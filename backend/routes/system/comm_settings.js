// backend/routes/system/comm_settings.js
//
// Communication ▸ Setup — Email (SMTP) and SMS gateway configuration.
// Secrets are encrypted at rest (see ../../utils/commCrypto.js) and
// NEVER sent back to the frontend in plaintext — GET returns booleans
// (has_smtp_password / has_sms_api_key / has_sms_api_secret) instead,
// so the UI can show "••••••••" without ever holding the real value.
//
// PUT only overwrites a secret field if a new non-empty value is sent;
// omitting/blanking a secret field on save preserves the existing one.
// This lets the admin update, say, just the SMTP host without having
// to re-type the password every time.

const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { encrypt, decrypt } = require('../../utils/commCrypto');
const nodemailer = require('nodemailer');
const { ImapFlow } = require('imapflow');
const { requireRole } = require('../../middleware/authorize');

// Idempotent — see mailFetcher.js for why this is an ALTER-and-ignore rather
// than a versioned migration (this project doesn't keep a schema file).
async function ensureImapColumns() {
  const columns = [
    `ADD COLUMN imap_enabled TINYINT(1) NOT NULL DEFAULT 0`,
    `ADD COLUMN imap_host VARCHAR(255) DEFAULT NULL`,
    `ADD COLUMN imap_port INT DEFAULT 993`,
    `ADD COLUMN imap_secure TINYINT(1) NOT NULL DEFAULT 1`,
    `ADD COLUMN imap_username VARCHAR(255) DEFAULT NULL`,
    `ADD COLUMN imap_password_enc TEXT DEFAULT NULL`,
  ];
  for (const clause of columns) {
    await db.query(`ALTER TABLE comm_settings ${clause}`).catch(() => { /* column already exists */ });
  }
}
ensureImapColumns();

// Known provider presets — the admin can still edit every field after
// picking one; "custom" leaves everything blank for the admin to fill
// in from their own provider's docs.
const SMS_PRESETS = {
  sparrow_sms: {
    sms_api_url: 'http://api.sparrowsms.com/v2/sms/',
    sms_http_method: 'GET',
    // {api_key} / {sender_id} / {phone} / {message} are substituted at
    // send time. Sparrow's own field names are token/from/to/text.
    sms_payload_template: 'token={api_key}&from={sender_id}&to={phone}&text={message}',
  },
  custom: {
    sms_api_url: '',
    sms_http_method: 'POST',
    sms_payload_template: '',
  },
};

async function getRow() {
  const [rows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
  if (rows.length === 0) {
    await db.query('INSERT INTO comm_settings (id) VALUES (1)');
    const [seeded] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
    return seeded[0];
  }
  return rows[0];
}

// ── GET /api/comm-settings ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const row = await getRow();
    res.json({
      email_enabled: !!row.email_enabled,
      email_provider: row.email_provider,
      smtp_host: row.smtp_host,
      smtp_port: row.smtp_port,
      smtp_secure: !!row.smtp_secure,
      smtp_username: row.smtp_username,
      has_smtp_password: !!row.smtp_password_enc,
      from_email: row.from_email,
      from_name: row.from_name,

      imap_enabled: !!row.imap_enabled,
      imap_host: row.imap_host,
      imap_port: row.imap_port,
      imap_secure: !!row.imap_secure,
      imap_username: row.imap_username,
      has_imap_password: !!row.imap_password_enc,

      sms_enabled: !!row.sms_enabled,
      sms_provider: row.sms_provider,
      sms_api_url: row.sms_api_url,
      sms_http_method: row.sms_http_method,
      sms_payload_template: row.sms_payload_template,
      has_sms_api_key: !!row.sms_api_key_enc,
      has_sms_api_secret: !!row.sms_api_secret_enc,
      sms_sender_id: row.sms_sender_id,

      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('GET /api/comm-settings error:', err);
    res.status(500).json({ error: 'Failed to fetch communication settings' });
  }
});

// ── GET /api/comm-settings/sms-presets ───────────────────────────────
router.get('/sms-presets', (req, res) => {
  res.json(Object.keys(SMS_PRESETS).map(key => ({ key, ...SMS_PRESETS[key] })));
});

// ── PUT /api/comm-settings ─────────────────────────────────────────
router.put('/', requireRole('admin', 'superadmin'), async (req, res) => {
  const b = req.body || {};
  try {
    await getRow(); // ensure row exists

    const sets = [];
    const params = [];
    const setField = (col, val) => { sets.push(`${col} = ?`); params.push(val); };

    // Email — plain fields always overwrite if present in the request
    if ('email_enabled' in b) setField('email_enabled', b.email_enabled ? 1 : 0);
    if ('email_provider' in b) setField('email_provider', b.email_provider || 'custom');
    if ('smtp_host' in b) setField('smtp_host', b.smtp_host || null);
    if ('smtp_port' in b) setField('smtp_port', b.smtp_port || 587);
    if ('smtp_secure' in b) setField('smtp_secure', b.smtp_secure ? 1 : 0);
    if ('smtp_username' in b) setField('smtp_username', b.smtp_username || null);
    if ('from_email' in b) setField('from_email', b.from_email || null);
    if ('from_name' in b) setField('from_name', b.from_name || null);
    // Secret — only overwrite if a new, non-empty value was actually typed
    if (b.smtp_password) setField('smtp_password_enc', encrypt(b.smtp_password));

    // Incoming mail (IMAP) — powers the SchoolMailBox auto-import of mail
    // sent TO the school. Same overwrite-only-if-typed rule for the secret.
    if ('imap_enabled' in b) setField('imap_enabled', b.imap_enabled ? 1 : 0);
    if ('imap_host' in b) setField('imap_host', b.imap_host || null);
    if ('imap_port' in b) setField('imap_port', b.imap_port || 993);
    if ('imap_secure' in b) setField('imap_secure', b.imap_secure ? 1 : 0);
    if ('imap_username' in b) setField('imap_username', b.imap_username || null);
    if (b.imap_password) setField('imap_password_enc', encrypt(b.imap_password));

    // SMS
    if ('sms_enabled' in b) setField('sms_enabled', b.sms_enabled ? 1 : 0);
    if ('sms_provider' in b) setField('sms_provider', b.sms_provider || 'custom');
    if ('sms_api_url' in b) setField('sms_api_url', b.sms_api_url || null);
    if ('sms_http_method' in b) setField('sms_http_method', b.sms_http_method === 'GET' ? 'GET' : 'POST');
    if ('sms_payload_template' in b) setField('sms_payload_template', b.sms_payload_template || null);
    if ('sms_sender_id' in b) setField('sms_sender_id', b.sms_sender_id || null);
    if (b.sms_api_key) setField('sms_api_key_enc', encrypt(b.sms_api_key));
    if (b.sms_api_secret) setField('sms_api_secret_enc', encrypt(b.sms_api_secret));

    if ('updated_by' in b) setField('updated_by', b.updated_by || null);

    if (sets.length === 0) {
      return res.json({ success: true, message: 'Nothing to update' });
    }

    params.push(1); // WHERE id = 1
    await db.query(`UPDATE comm_settings SET ${sets.join(', ')} WHERE id = ?`, params);

    res.json({ success: true, message: 'Communication settings saved' });
  } catch (err) {
    console.error('PUT /api/comm-settings error:', err);
    res.status(500).json({ error: 'Failed to save communication settings' });
  }
});

// ── Build a nodemailer transporter from the saved (decrypted) settings ──
async function buildMailTransporter() {
  const row = await getRow();
  if (!row.email_enabled) throw new Error('Email is not enabled in Setup');
  if (!row.smtp_host) throw new Error('SMTP host is not configured');

  return nodemailer.createTransport({
    host: row.smtp_host,
    port: row.smtp_port || 587,
    secure: !!row.smtp_secure, // true for port 465, false for 587/STARTTLS
    auth: row.smtp_username
      ? { user: row.smtp_username, pass: decrypt(row.smtp_password_enc) }
      : undefined,
  });
}

// ── POST /api/comm-settings/test-email ───────────────────────────────
router.post('/test-email', requireRole('admin', 'superadmin'), async (req, res) => {
  const { to } = req.body;
  if (!to) return res.status(400).json({ error: 'A recipient email (to) is required' });

  try {
    const row = await getRow();
    const transporter = await buildMailTransporter();
    await transporter.sendMail({
      from: row.from_email ? `"${row.from_name || 'School'}" <${row.from_email}>` : row.smtp_username,
      to,
      subject: 'Test Email — Communication Setup',
      text: 'This is a test email from your Academic ERP Communication Setup. If you received this, your SMTP settings are working correctly.',
    });
    res.json({ success: true, message: `Test email sent to ${to}` });
  } catch (err) {
    console.error('POST /api/comm-settings/test-email error:', err);
    res.status(500).json({ error: err.message || 'Failed to send test email' });
  }
});

// ── POST /api/comm-settings/test-imap ────────────────────────────────
// Verifies the incoming-mail (IMAP) credentials by logging in and
// checking the inbox message count — doesn't import anything, just confirms
// the connection works so the admin isn't guessing before the poller runs.
router.post('/test-imap', requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const row = await getRow();
    if (!row.imap_host || !row.imap_username) {
      throw new Error('IMAP host and username are required');
    }

    const client = new ImapFlow({
      host: row.imap_host,
      port: row.imap_port || 993,
      secure: row.imap_secure !== 0,
      auth: { user: row.imap_username, pass: decrypt(row.imap_password_enc) },
      logger: false,
    });

    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    let messageCount = 0;
    try {
      messageCount = client.mailbox.exists;
    } finally {
      lock.release();
    }
    await client.logout();

    res.json({ success: true, message: `Connected successfully — INBOX has ${messageCount} message(s).` });
  } catch (err) {
    console.error('POST /api/comm-settings/test-imap error:', err);
    res.status(500).json({ error: err.message || 'Failed to connect to IMAP server' });
  }
});

// ── POST /api/comm-settings/test-sms ─────────────────────────────────
router.post('/test-sms', requireRole('admin', 'superadmin'), async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'A recipient phone number is required' });

  try {
    const row = await getRow();
    if (!row.sms_enabled) throw new Error('SMS is not enabled in Setup');
    if (!row.sms_api_url || !row.sms_payload_template) {
      throw new Error('SMS gateway URL / payload template is not configured');
    }

    const apiKey = decrypt(row.sms_api_key_enc);
    const apiSecret = decrypt(row.sms_api_secret_enc);
    const message = 'This is a test SMS from your Academic ERP Communication Setup.';

    const filled = row.sms_payload_template
      .replace(/{api_key}/g, encodeURIComponent(apiKey))
      .replace(/{api_secret}/g, encodeURIComponent(apiSecret))
      .replace(/{sender_id}/g, encodeURIComponent(row.sms_sender_id || ''))
      .replace(/{phone}/g, encodeURIComponent(phone))
      .replace(/{message}/g, encodeURIComponent(message));

    let response;
    if (row.sms_http_method === 'GET') {
      const sep = row.sms_api_url.includes('?') ? '&' : '?';
      response = await fetch(`${row.sms_api_url}${sep}${filled}`);
    } else {
      // POST — payload template is treated as a JSON body if it looks
      // like JSON, otherwise as a URL-encoded form body.
      const isJson = filled.trim().startsWith('{');
      response = await fetch(row.sms_api_url, {
        method: 'POST',
        headers: { 'Content-Type': isJson ? 'application/json' : 'application/x-www-form-urlencoded' },
        body: filled,
      });
    }

    const resultText = await response.text();
    if (!response.ok) {
      throw new Error(`Gateway responded ${response.status}: ${resultText.substring(0, 300)}`);
    }

    res.json({ success: true, message: `Test SMS request sent to ${phone}`, gateway_response: resultText.substring(0, 500) });
  } catch (err) {
    console.error('POST /api/comm-settings/test-sms error:', err);
    res.status(500).json({ error: err.message || 'Failed to send test SMS' });
  }
});

module.exports = router;
