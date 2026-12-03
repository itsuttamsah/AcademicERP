// backend/services/billReminderService.js
//
// Checks whether this month bills have been generated for ALL active
// class-sections. For any section whose bill is missing it:
//   1. Pushes a bell notification (notifications table + socket)
//   2. Sends an email via the school SMTP settings
//
// Called by scheduler.js every minute; decides internally whether to fire
// based on the reminder_notification_time saved in Bill Config.

const db = require('../mysqlClient');
const nodemailer = require('nodemailer');
const { decrypt } = require('../utils/commCrypto');
const { emitNotification } = require('../socketBus');
const { getBillConfig } = require('./billConfigService');

const _nepaliDatePkg = require('nepali-date-converter');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

const BS_MONTHS = [
  'Baishakh','Jestha','Ashadh','Shrawan',
  'Bhadau','Ashwin','Kartik','Mangsir',
  'Poush','Magh','Falgun','Chaitra'
];

// -- Parse "02:45 AM" / "14:30" => { hour, minute } in 24h --------------------
function parseNotificationTime(timeStr) {
  if (!timeStr) return { hour: 9, minute: 0 };
  const clean = timeStr.trim().toUpperCase();
  const ampm = clean.endsWith('AM') || clean.endsWith('PM') ? clean.slice(-2) : null;
  const parts = clean.replace(/AM|PM/,'').trim().split(':');
  let hour = parseInt(parts[0],10) || 0;
  const minute = parseInt(parts[1],10) || 0;
  if (ampm === 'PM' && hour !== 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  return { hour, minute };
}

// -- Dedup: only fire once per (bsYear, bsMonth) per day ---------------------
// We store a flag in the notifications table by checking for a record today
async function alreadySentToday(bsYear, bsMonth) {
  try {
    const marker = `BILL_REMINDER_${bsYear}_${bsMonth}`;
    const [rows] = await db.query(
      `SELECT id FROM notifications WHERE created_by = ? AND DATE(created_at) = CURDATE() LIMIT 1`,
      [marker]
    );
    return rows.length > 0;
  } catch (_) { return false; }
}

async function getCommSettings() {
  try {
    const [rows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
    return rows[0] || null;
  } catch (_) { return null; }
}

async function buildMailTransporter(settings) {
  if (!settings || !settings.email_enabled || !settings.smtp_host) return null;
  return nodemailer.createTransport({
    host: settings.smtp_host,
    port: settings.smtp_port || 587,
    secure: !!settings.smtp_secure,
    auth: settings.smtp_username
      ? { user: settings.smtp_username, pass: decrypt(settings.smtp_password_enc) }
      : undefined,
  });
}

async function getSchoolInfo() {
  try {
    const [rows] = await db.query('SELECT name, displayName, address, phone, email FROM school_info LIMIT 1');
    return rows[0] || {};
  } catch (_) { return {}; }
}

// -- Resolve recipients from notify_emails only (users table has no email col) -
// The role field ("Accountant & Admin") is stored in Bill Config only for display.
// Actual email recipients come from notify_emails (comma-separated list).
async function resolveRecipientEmails(config) {
  const emails = new Set();
  // From the direct email list in Bill Config
  if (config.notify_emails) {
    config.notify_emails.split(',').map(e => e.trim()).filter(Boolean).forEach(e => emails.add(e));
  }
  return [...emails];
}

// -- Find class-sections with no bills this BS month --------------------------
async function findMissingSections(bsYear, bsMonth, academicYear) {
  const [activeSections] = await db.query(`
    SELECT DISTINCT c.id AS class_id, c.name AS class_name,
           COALESCE(sec.id, 0) AS section_id,
           COALESCE(sec.name, '') AS section_name
    FROM students s
    JOIN classes c ON c.id = s.class_id
    LEFT JOIN sections sec ON sec.id = s.section_id
    WHERE s.status = 'active'
    ORDER BY c.name, sec.name
  `);
  if (activeSections.length === 0) return [];

  const missing = [];
  for (const row of activeSections) {
    let query = `
      SELECT COUNT(*) AS cnt
      FROM student_bills sb
      JOIN students s ON s.id = sb.student_id
      WHERE sb.academic_year = ? AND sb.billing_month = ?
        AND s.class_id = ? AND s.status = 'active'
    `;
    const params = [academicYear, bsMonth, row.class_id];
    if (row.section_id) { query += ' AND s.section_id = ?'; params.push(row.section_id); }
    const [[{ cnt }]] = await db.query(query, params);
    if (Number(cnt) === 0) missing.push(row);
  }
  return missing;
}

// -- Push bell notification ---------------------------------------------------
async function pushBellNotification(message, link, marker) {
  try {
    const [result] = await db.query(
      'INSERT INTO notifications (message, type, created_by, link) VALUES (?, ?, ?, ?)',
      [message, 'warning', marker, link || null]
    );
    const [rows] = await db.query('SELECT * FROM notifications WHERE id = ?', [result.insertId]);
    if (rows[0]) emitNotification(rows[0]);
    console.log('[BillReminder] Bell notification pushed.');
  } catch (err) {
    console.error('[BillReminder] Bell push failed:', err.message);
  }
}

// -- Build email HTML ---------------------------------------------------------
function buildEmailHtml(school, missingSections, monthName, bsYear) {
  const schoolName = school.displayName || school.name || 'School';
  const rows = missingSections.map(s => `
    <tr>
      <td style="padding:6px 12px;border:1px solid #e2e8f0;">${s.class_name}</td>
      <td style="padding:6px 12px;border:1px solid #e2e8f0;">${s.section_name || '\u2014'}</td>
    </tr>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
<div style="max-width:600px;margin:32px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.1);">
  <div style="background:#1e40af;padding:24px 32px;">
    <h2 style="margin:0;color:#fff;font-size:18px;">&#128203; Bill Generation Reminder</h2>
    <p style="margin:4px 0 0;color:#bfdbfe;font-size:13px;">${schoolName}</p>
  </div>
  <div style="padding:28px 32px;">
    <p style="color:#1e293b;font-size:14px;margin:0 0 16px;">
      This is an automated reminder that bills for <strong>${monthName} ${bsYear} BS</strong>
      have <strong>not yet been generated</strong> for the following class-sections:
    </p>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead><tr style="background:#f8fafc;">
        <th style="padding:8px 12px;border:1px solid #e2e8f0;text-align:left;">Class</th>
        <th style="padding:8px 12px;border:1px solid #e2e8f0;text-align:left;">Section</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin:20px 0 0;color:#475569;font-size:13px;">
      Please log in and generate the missing bills under<br>
      <strong>Fee Management &rarr; Billing &rarr; Bill Generate</strong>.
    </p>
  </div>
  <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;">
    <p style="margin:0;color:#94a3b8;font-size:11px;">Automated reminder from Academic ERP System.</p>
  </div>
</div></body></html>`;
}

// -- MAIN ---------------------------------------------------------------------
async function runBillGenerationReminder({ force = false } = {}) {
  try {
    const config = await getBillConfig();

    if (!config.enable_bill_generation_reminder && !force) {
      console.log('[BillReminder] Reminders disabled in Bill Config.');
      return { skipped: true, reason: 'disabled' };
    }

    const todayBS   = new NepaliDate();
    const bsDay    = todayBS.getDate();
    const bsMonth  = todayBS.getMonth() + 1;
    const bsYear   = todayBS.getYear();
    const monthName = BS_MONTHS[bsMonth - 1] || `Month ${bsMonth}`;
    const fiscalStart  = bsMonth >= 4 ? bsYear : bsYear - 1;
    // Match the active academic year format stored in academic_years / student_bills (e.g. "2083")
    let academicYear = String(fiscalStart);
    try {
      const [[activeYr]] = await db.query('SELECT year_name FROM academic_years WHERE is_active = 1 LIMIT 1');
      if (activeYr?.year_name) academicYear = activeYr.year_name;
    } catch (_) {}
    const reminderDay  = Number(config.reminder_generation_day) || 25;
    const includeToday = config.include_generation_day_itself !== false;
    const marker = `BILL_REMINDER_${bsYear}_${bsMonth}`;

    if (!force) {
      // -- Time check: only fire when current time matches notification time --
      const { hour: cfgHour, minute: cfgMin } = parseNotificationTime(config.reminder_notification_time);
      const now = new Date();
      const nowHour = now.getHours();
      const nowMin  = now.getMinutes();
      if (nowHour !== cfgHour || nowMin !== cfgMin) {
        // Not the right minute � silent exit (runs every minute)
        return { skipped: true, reason: 'not_time' };
      }

      // -- Day check --
      if (bsDay < reminderDay) {
        console.log(`[BillReminder] Day ${bsDay} < reminderDay ${reminderDay} � skipping.`);
        return { skipped: true, reason: 'not_day' };
      }
      if (bsDay === reminderDay && !includeToday) {
        console.log('[BillReminder] include_generation_day_itself=false � skipping today.');
        return { skipped: true, reason: 'exclude_today' };
      }
      if (bsDay > reminderDay) {
        if (!config.repeat_reminder_until_generated) {
          console.log('[BillReminder] Repeat disabled and past reminder day � skipping.');
          return { skipped: true, reason: 'no_repeat' };
        }
        const daysSince = bsDay - reminderDay;
        const every = Number(config.repeat_every_days) || 2;
        if (daysSince % every !== 0) {
          return { skipped: true, reason: 'repeat_interval' };
        }
      }

      // -- Dedup: already sent today? --
      if (await alreadySentToday(bsYear, bsMonth)) {
        console.log('[BillReminder] Already sent today � skipping.');
        return { skipped: true, reason: 'already_sent' };
      }
    }

    // -- Find missing sections --
    const missing = await findMissingSections(bsYear, bsMonth, academicYear);
    if (missing.length === 0) {
      console.log('[BillReminder] All sections have bills generated � no reminder needed.');
      return { skipped: false, missing: 0 };
    }

    console.log(`[BillReminder] ${missing.length} section(s) missing bills for ${monthName} ${bsYear}.`);
    const sectionList = missing.map(s =>
      `${s.class_name}${s.section_name ? '-' + s.section_name : ''}`
    ).join(', ');
    const bellMsg = `Bills not generated for ${monthName} ${bsYear}: ${sectionList}. Go to Fee Management > Bill Generate.`;

    // 1. Bell notification
    await pushBellNotification(bellMsg, '/fee-management/bill-generate', marker);

    // 2. Email
    if (config.notify_via_email) {
      const commSettings = await getCommSettings();
      const transporter  = await buildMailTransporter(commSettings);
      if (!transporter) {
        console.warn('[BillReminder] SMTP not configured � skipping email.');
        return { skipped: false, missing: missing.length, emailSent: false, reason: 'no_smtp' };
      }
      const school     = await getSchoolInfo();
      const recipients = await resolveRecipientEmails(config);
      if (recipients.length === 0) {
        console.warn('[BillReminder] No recipients in notify_emails � skipping email.');
        return { skipped: false, missing: missing.length, emailSent: false, reason: 'no_recipients' };
      }
      const subject = `[Reminder] ${missing.length} section(s) bills not generated � ${monthName} ${bsYear}`;
      const html = buildEmailHtml(school, missing, monthName, bsYear);
      try {
        await transporter.sendMail({
          from: commSettings.from_email
            ? `"${commSettings.from_name || school.displayName || 'School'}" <${commSettings.from_email}>`
            : commSettings.smtp_username,
          to: recipients.join(', '),
          subject,
          html,
        });
        console.log(`[BillReminder] Email sent to: ${recipients.join(', ')}`);
        return { skipped: false, missing: missing.length, emailSent: true, recipients };
      } catch (err) {
        console.error('[BillReminder] Email send failed:', err.message);
        return { skipped: false, missing: missing.length, emailSent: false, error: err.message };
      }
    }
    return { skipped: false, missing: missing.length };
  } catch (err) {
    console.error('[BillReminder] Unexpected error:', err);
    return { error: err.message };
  }
}

module.exports = { runBillGenerationReminder };
