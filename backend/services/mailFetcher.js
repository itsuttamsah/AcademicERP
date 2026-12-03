// backend/services/mailFetcher.js
//
// Polls the school's real mailbox over IMAP (configured in Communication ▸
// Setup ▸ Email, alongside the outgoing SMTP settings) and copies any new
// mail sent TO the school into the internal SchoolMailBox inbox
// (comm_mailbox), so people who email the school see their message appear
// right inside the ERP instead of only in a real inbox nobody checks.
//
// - Only ever reads UNSEEN messages, then flags them \Seen so the same
//   mail is never imported twice.
// - Never throws — a poll failure (bad credentials, network hiccup, IMAP
//   server down) is logged and skipped; it just gets retried next cycle.
// - Every imported mail also creates a row in `notifications` and fires
//   the same 'notification:new' + 'mail:new' socket events used
//   everywhere else, so the navbar bell + SchoolMailBox page both update
//   immediately without a page refresh.

const path = require('path');
const fs = require('fs');
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const db = require('../mysqlClient');
const { decrypt } = require('../utils/commCrypto');
const { emitNotification, emitNewMail } = require('../socketBus');

const VIEWER = 'Admin'; // same convention as backend/routes/communication/mailbox.js

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'mailbox');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Ensure the imap_* columns exist on comm_settings — same idempotent
// ALTER-TABLE-and-ignore-the-error pattern already used in mailbox.js for
// custom_emails, since this project doesn't keep a versioned schema file.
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

function decodeAddress(addrObj) {
  if (!addrObj || !addrObj.value || !addrObj.value.length) return { name: '', email: '' };
  const first = addrObj.value[0];
  return { name: first.name || first.address || 'Unknown Sender', email: first.address || '' };
}

async function pollInboundMail() {
  let settingsRows;
  try {
    [settingsRows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
  } catch (err) {
    return; // comm_settings not set up yet
  }
  const settings = settingsRows[0];
  if (!settings || !settings.imap_enabled || !settings.imap_host || !settings.imap_username) {
    return; // IMAP not configured — nothing to do
  }

  const client = new ImapFlow({
    host: settings.imap_host,
    port: settings.imap_port || 993,
    secure: settings.imap_secure !== 0,
    auth: {
      user: settings.imap_username,
      pass: decrypt(settings.imap_password_enc),
    },
    logger: false,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      // Only ever grab what hasn't been imported yet.
      const uids = await client.search({ seen: false }, { uid: true });
      if (!uids || uids.length === 0) return;

      for (const uid of uids) {
        try {
          const { content } = await client.download(uid, undefined, { uid: true });
          const parsed = await simpleParser(content);
          const from = decodeAddress(parsed.from);
          const subject = parsed.subject || '(No Subject)';
          const body = (parsed.text || '').trim() || '(This message has no text content)';

          // Save the first attachment only — comm_mailbox has a single
          // attachment_url column, same limitation as the compose form.
          let attachmentUrl = null;
          if (parsed.attachments && parsed.attachments.length > 0) {
            const att = parsed.attachments[0];
            const ext = path.extname(att.filename || '') || '';
            const safeName = `mail-in-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
            fs.writeFileSync(path.join(UPLOAD_DIR, safeName), att.content);
            attachmentUrl = `/uploads/mailbox/${safeName}`;
          }

          const displaySender = from.name && from.email && from.name !== from.email
            ? `${from.name} <${from.email}>`
            : (from.email || from.name || 'Unknown Sender');

          const [result] = await db.query(
            `INSERT INTO comm_mailbox
               (sender_name, sender_role, recipient_type, recipient_id, recipient_name, subject, body, attachment_url, is_draft, is_read)
             VALUES (?, 'External', 'Entire Institution', 'all', ?, ?, ?, ?, 0, 0)`,
            [displaySender, VIEWER, subject, body, attachmentUrl]
          );

          const [createdRows] = await db.query('SELECT * FROM comm_mailbox WHERE id = ?', [result.insertId]);
          emitNewMail(createdRows[0]);

          const notifMessage = `New mail from ${from.name || from.email || 'someone'}: ${subject}`;
          const [notifResult] = await db.query(
            'INSERT INTO notifications (message, type, created_by, link) VALUES (?, ?, ?, ?)',
            [notifMessage, 'mail', 'schoolmail', '/communication/mailbox']
          );
          const [notifRows] = await db.query('SELECT * FROM notifications WHERE id = ?', [notifResult.insertId]);
          emitNotification(notifRows[0]);

          // Mark as read on the real mail server so it's never re-imported.
          await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });

          console.log(`[MailFetcher] Imported inbound mail from ${displaySender}: "${subject}"`);
        } catch (perMessageErr) {
          console.error('[MailFetcher] Failed to import one message, skipping it:', perMessageErr.message);
        }
      }
    } finally {
      lock.release();
    }
  } catch (err) {
    console.error('[MailFetcher] IMAP poll error:', err.message);
  } finally {
    try { await client.logout(); } catch (_) { /* connection may already be closed */ }
  }
}

module.exports = { pollInboundMail };
