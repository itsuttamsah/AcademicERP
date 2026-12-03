// backend/utils/notificationSender.js
//
// Shared utility for sending attendance notifications (late/absent) to
// teachers via Email and SMS. Uses the existing comm_settings (SMTP +
// SMS gateway) infrastructure and comm_templates for content.
//
// Template placeholders: {teacher_name}, {date}, {shift_name},
// {start_time}, {time_in}, {school_name}

const db = require('../mysqlClient');
const nodemailer = require('nodemailer');
const { decrypt } = require('./commCrypto');

// ── Load communication settings (single-row table) ──────────────────
async function getCommSettings() {
  const [rows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
  return rows[0] || null;
}

// ── Build nodemailer transporter ─────────────────────────────────────
async function buildMailTransporter(settings) {
  if (!settings || !settings.email_enabled) return null;
  if (!settings.smtp_host) return null;

  return nodemailer.createTransport({
    host: settings.smtp_host,
    port: settings.smtp_port || 587,
    secure: !!settings.smtp_secure,
    auth: settings.smtp_username
      ? { user: settings.smtp_username, pass: decrypt(settings.smtp_password_enc) }
      : undefined,
  });
}

// ── Load template by name (auto-creates default if missing) ───────────
async function getTemplateByName(name, type = 'late') {
  try {
    const [rows] = await db.query(
      'SELECT * FROM comm_templates WHERE name = ? LIMIT 1',
      [name]
    );
    if (rows.length > 0) return rows[0];

    // Seed default template if missing
    let defaultSubject = '';
    let defaultBody = '';
    if (type === 'late') {
      defaultSubject = 'Notice: Marked Late - {school_name}';
      defaultBody = 'Dear {teacher_name},\n\nYou have been marked LATE for shift "{shift_name}" on {date}.\nCheck-in Time: {time_in}\nShift Start Time: {start_time}\n\nPlease ensure punctual arrival.\n\nRegards,\n{school_name} Management';
    } else {
      defaultSubject = 'Notice: Marked Absent - {school_name}';
      defaultBody = 'Dear {teacher_name},\n\nYou have been marked ABSENT for shift "{shift_name}" on {date}.\n\nIf this is an error or you are on approved leave, please contact administration.\n\nRegards,\n{school_name} Management';
    }

    await db.query(
      `INSERT INTO comm_templates (name, type, subject, body)
       VALUES (?, 'notification', ?, ?)
       ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP`,
      [name, defaultSubject, defaultBody]
    );

    const [afterRows] = await db.query(
      'SELECT * FROM comm_templates WHERE name = ? LIMIT 1',
      [name]
    );
    return afterRows[0] || null;
  } catch (err) {
    console.error(`[NotificationSender] Failed to fetch/create template "${name}":`, err.message);
    return null;
  }
}

// ── Replace placeholders in a string ─────────────────────────────────
function fillPlaceholders(text, data) {
  if (!text) return '';
  return text
    .replace(/{teacher_name}/g, data.teacher_name || '')
    .replace(/{date}/g, data.date || '')
    .replace(/{shift_name}/g, data.shift_name || '')
    .replace(/{start_time}/g, data.start_time || '')
    .replace(/{time_in}/g, data.time_in || '')
    .replace(/{school_name}/g, data.school_name || 'School');
}

// ── Check if notification already sent (dedup) ───────────────────────
async function alreadySent(teacherId, date, type, channel) {
  const [rows] = await db.query(
    `SELECT id FROM attendance_notification_log
     WHERE teacher_id = ? AND attendance_date = ? AND notification_type = ? AND channel = ? AND status = 'sent'`,
    [teacherId, date, type, channel]
  );
  return rows.length > 0;
}

// ── Log a sent notification ──────────────────────────────────────────
async function logNotification(data) {
  try {
    await db.query(
      `INSERT INTO attendance_notification_log
        (teacher_id, attendance_date, notification_type, shift_id, channel, template_id, recipient, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), error_message = VALUES(error_message), sent_at = CURRENT_TIMESTAMP`,
      [
        data.teacher_id, data.attendance_date, data.notification_type,
        data.shift_id || null, data.channel, data.template_id || null,
        data.recipient || null, data.status || 'sent', data.error_message || null,
      ]
    );
  } catch (err) {
    console.error('[NotificationSender] Failed to log notification:', err.message);
  }
}

// ── Send Email notification ──────────────────────────────────────────
async function sendEmail(transporter, settings, template, placeholderData, teacher) {
  const recipient = teacher.office_email || teacher.personal_email;
  if (!recipient) return { sent: false, reason: 'no_email' };

  const subject = fillPlaceholders(template.subject || template.name, placeholderData);
  const body = fillPlaceholders(template.body, placeholderData);

  try {
    await transporter.sendMail({
      from: settings.from_email
        ? `"${settings.from_name || 'School'}" <${settings.from_email}>`
        : settings.smtp_username,
      to: recipient,
      subject,
      text: body,
      html: body.replace(/\n/g, '<br>'),
    });
    return { sent: true, recipient };
  } catch (err) {
    return { sent: false, recipient, error: err.message };
  }
}

// ── Send SMS notification ────────────────────────────────────────────
async function sendSms(settings, template, placeholderData, teacher) {
  const phone = teacher.contact_no;
  if (!phone) return { sent: false, reason: 'no_phone' };

  const message = fillPlaceholders(template.body, placeholderData);
  const apiKey = settings.sms_api_key_enc ? decrypt(settings.sms_api_key_enc) : '';
  const apiSecret = settings.sms_api_secret_enc ? decrypt(settings.sms_api_secret_enc) : '';

  const filled = (settings.sms_payload_template || '')
    .replace(/{api_key}/g, encodeURIComponent(apiKey))
    .replace(/{api_secret}/g, encodeURIComponent(apiSecret))
    .replace(/{sender_id}/g, encodeURIComponent(settings.sms_sender_id || ''))
    .replace(/{phone}/g, encodeURIComponent(phone))
    .replace(/{message}/g, encodeURIComponent(message));

  try {
    let response;
    if (settings.sms_http_method === 'GET') {
      const sep = settings.sms_api_url.includes('?') ? '&' : '?';
      response = await fetch(`${settings.sms_api_url}${sep}${filled}`);
    } else {
      const isJson = filled.trim().startsWith('{');
      response = await fetch(settings.sms_api_url, {
        method: 'POST',
        headers: { 'Content-Type': isJson ? 'application/json' : 'application/x-www-form-urlencoded' },
        body: filled,
      });
    }

    if (!response.ok) {
      const text = await response.text();
      return { sent: false, recipient: phone, error: `Gateway ${response.status}: ${text.substring(0, 200)}` };
    }
    return { sent: true, recipient: phone };
  } catch (err) {
    return { sent: false, recipient: phone, error: err.message };
  }
}

// ══════════════════════════════════════════════════════════════════════
// Main entry: send attendance notification to a single teacher
// ══════════════════════════════════════════════════════════════════════
/**
 * @param {object} opts
 * @param {object} opts.teacher        - Teacher row (id, first_name, last_name, office_email, contact_no, ...)
 * @param {string} opts.date           - Attendance date (BS string, e.g. "2083-04-10")
 * @param {string} opts.type           - 'late' or 'absent'
 * @param {object} opts.shift          - Shift row (id, name, start_time, ...)
 * @param {string} [opts.timeIn]       - Actual check-in time (for late notifications)
 */
async function sendAttendanceNotification({ teacher, date, type, shift, timeIn }) {
  const settings = await getCommSettings();
  if (!settings) {
    console.warn('[NotificationSender] No comm_settings found — skipping');
    return;
  }

  // Pick template name based on type
  const templateName = type === 'late' ? 'Teacher Late Notification' : 'Teacher Absent Notification';
  const template = await getTemplateByName(templateName, type);
  if (!template) {
    console.warn(`[NotificationSender] Template "${templateName}" not found — skipping`);
    return;
  }

  const teacherName = `${teacher.first_name || ''} ${teacher.last_name || ''}`.trim();
  const placeholderData = {
    teacher_name: teacherName,
    date,
    shift_name: shift?.name || '',
    start_time: shift?.start_time || '',
    time_in: timeIn || '',
    school_name: settings.from_name || 'School',
  };

  // ── Send Email ──
  if (settings.email_enabled && settings.smtp_host) {
    if (!(await alreadySent(teacher.id, date, type, 'email'))) {
      const transporter = await buildMailTransporter(settings);
      if (transporter) {
        const result = await sendEmail(transporter, settings, template, placeholderData, teacher);
        await logNotification({
          teacher_id: teacher.id, attendance_date: date, notification_type: type,
          shift_id: shift?.id, channel: 'email', template_id: template.id,
          recipient: result.recipient, status: result.sent ? 'sent' : 'failed',
          error_message: result.error || null,
        });
        if (result.sent) {
          console.log(`[NotificationSender] ✉️  ${type} email sent to ${result.recipient} for ${teacherName}`);
        } else if (result.reason !== 'no_email') {
          console.warn(`[NotificationSender] ✉️  ${type} email FAILED for ${teacherName}:`, result.error);
        }
      }
    }
  }

  // ── Send SMS ──
  if (settings.sms_enabled && settings.sms_api_url) {
    if (!(await alreadySent(teacher.id, date, type, 'sms'))) {
      const result = await sendSms(settings, template, placeholderData, teacher);
      await logNotification({
        teacher_id: teacher.id, attendance_date: date, notification_type: type,
        shift_id: shift?.id, channel: 'sms', template_id: template.id,
        recipient: result.recipient, status: result.sent ? 'sent' : 'failed',
        error_message: result.error || null,
      });
      if (result.sent) {
        console.log(`[NotificationSender] 📱 ${type} SMS sent to ${result.recipient} for ${teacherName}`);
      } else if (result.reason !== 'no_phone') {
        console.warn(`[NotificationSender] 📱 ${type} SMS FAILED for ${teacherName}:`, result.error);
      }
    }
  }
}

module.exports = { sendAttendanceNotification };
