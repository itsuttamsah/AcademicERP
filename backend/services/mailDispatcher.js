// backend/services/mailDispatcher.js
//
// Dispatches a real email via SMTP when SchoolMailBox sends a message.
// - Reads SMTP config from comm_settings (encrypted, same as notificationSender.js)
// - Fetches school logo + info from school_info for the email signature
// - Sends a professional HTML email with subject bar, message body, and a
//   signature footer with the logo on the left and contact details on the right
// - Resolves real email addresses from the DB based on recipient_type/recipient_id
// - NEVER throws — email failure is non-blocking; internal mail always saves first.

const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
const db = require('../mysqlClient');
const { decrypt } = require('../utils/commCrypto');

// ── Fetch school info (logo, name, address, phone, email, slogan) ───────────
async function getSchoolInfo() {
    try {
        const [rows] = await db.query(
            'SELECT name, displayName, logo, slogan, address, phone, email, website FROM school_info LIMIT 1'
        );
        return rows[0] || {};
    } catch (_) {
        return {};
    }
}

// ── Resolve the absolute filesystem path for a logo URL ─────────────────────
function resolveLogoPath(logoUrl) {
    if (!logoUrl) return null;
    let rel = logoUrl;
    try {
        const parsed = new URL(logoUrl);
        rel = parsed.pathname;
    } catch (_) { /* relative path already */ }
    rel = rel.replace(/^\//, '');
    const absPath = path.join(__dirname, '..', rel);
    return fs.existsSync(absPath) ? absPath : null;
}

// ── Build clean simple HTML email ────────────────────────────────────────────
function buildHtmlEmail(school, subject, body, hasLogo, extraHtml) {
    const schoolName = school.displayName || school.name || 'School';
    const address = school.address || '';
    const phone = school.phone || '';
    const schoolEmail = school.email || '';
    const website = school.website || '';

    const htmlBody = (body || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

    // ── Signature footer: logo on the left, contact details on the right ──
    const contactLine = [phone, schoolEmail, website].filter(Boolean).join(' &nbsp;|&nbsp; ');

    const logoCell = hasLogo
        ? `<td valign="middle" style="padding-right:14px;">
         <img src="cid:school_logo" alt="${schoolName}" width="56" height="56" style="display:block;width:56px;height:56px;object-fit:contain;border-radius:6px;" />
       </td>`
        : '';

    const signatureTable = `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e5e7eb;padding-top:16px;margin-top:10px;width:100%;">
    <tr><td style="padding-top:16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          ${logoCell}
          <td valign="middle">
            <div style="font-size:14px;font-weight:600;color:#111827;">${schoolName}</div>
            ${address ? `<div style="font-size:13px;color:#4b5563;margin-top:2px;">${address}</div>` : ''}
            ${contactLine ? `<div style="font-size:13px;color:#4b5563;margin-top:2px;">${contactLine}</div>` : ''}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
</head>
<body style="margin:0;padding:20px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;background-color:#ffffff;">
  <!-- Message Body -->
  <div style="font-size:15px;line-height:1.6;color:#1f2937;margin-bottom:20px;">
    ${htmlBody}
  </div>

  ${extraHtml ? `<div style="margin-bottom:30px;">${extraHtml}</div>` : ''}

  <!-- Signature Footer -->
  ${signatureTable}
</body>
</html>`;
}

// ── Load & build transporter ─────────────────────────────────────────────────
async function buildTransporter() {
    try {
        const [rows] = await db.query('SELECT * FROM comm_settings WHERE id = 1');
        const s = rows[0];
        if (!s || !s.email_enabled || !s.smtp_host) return null;

        return {
            transporter: nodemailer.createTransport({
                pool: true,
                maxConnections: 3,
                maxMessages: 100,
                host: s.smtp_host,
                port: s.smtp_port || 587,
                secure: s.smtp_port === 465 || !!s.smtp_secure,
                auth: s.smtp_username
                    ? { user: s.smtp_username, pass: decrypt(s.smtp_password_enc) }
                    : undefined,
                connectionTimeout: 10000,
                greetingTimeout: 10000,
                socketTimeout: 15000,
            }),
            from: s.from_email
                ? `"${s.from_name || 'School'}" <${s.from_email}>`
                : s.smtp_username,
        };
    } catch (err) {
        console.warn('[MailDispatcher] Could not build transporter:', err.message);
        return null;
    }
}

// ── Resolve actual email addresses based on recipient_type / recipient_id ────
async function resolveEmails(recipient_type, recipient_id) {
    try {
        if (recipient_type === 'Individual Student') {
            const rawId = String(recipient_id).replace(/^std_/, '');
            const [rows] = await db.query(
                `SELECT email, father_email, mother_email, guardian_email FROM students WHERE id = ? LIMIT 1`,
                [rawId]
            );
            if (!rows.length) return [];
            const r = rows[0];
            return [r.email, r.father_email, r.mother_email, r.guardian_email].filter(Boolean);
        }

        if (recipient_type === 'Individual Teacher') {
            const rawId = String(recipient_id).replace(/^tch_/, '');
            const [rows] = await db.query(
                `SELECT office_email, personal_email FROM teachers WHERE id = ? LIMIT 1`,
                [rawId]
            );
            if (!rows.length) return [];
            const r = rows[0];
            return [r.office_email, r.personal_email].filter(Boolean);
        }

        if (recipient_type === 'Class / Section') {
            const rawId = String(recipient_id).replace(/^cls_/, '');
            const [rows] = await db.query(
                `SELECT email, father_email, mother_email, guardian_email FROM students WHERE class_id = ? AND status != 'passout'`,
                [rawId]
            );
            const emails = new Set();
            for (const r of rows) {
                [r.email, r.father_email, r.mother_email, r.guardian_email].filter(Boolean).forEach(e => emails.add(e));
            }
            return [...emails];
        }

        if (recipient_type === 'Department') {
            const deptMap = {
                dept_admin: 'Administration', dept_academic: 'Academic',
                dept_exam: 'Examination', dept_accounts: 'Accounts',
            };
            const dept = deptMap[recipient_id];
            if (!dept) return [];
            const [rows] = await db.query(
                `SELECT office_email, personal_email FROM teachers WHERE department LIKE ?`,
                [`%${dept}%`]
            );
            const emails = new Set();
            for (const r of rows) {
                [r.office_email, r.personal_email].filter(Boolean).forEach(e => emails.add(e));
            }
            return [...emails];
        }

        if (recipient_type === 'Entire Institution') {
            const [students] = await db.query(
                `SELECT email, father_email, mother_email, guardian_email FROM students WHERE status != 'passout'`
            );
            const [teachers] = await db.query(`SELECT office_email, personal_email FROM teachers`);
            const emails = new Set();
            for (const r of students) {
                [r.email, r.father_email, r.mother_email, r.guardian_email].filter(Boolean).forEach(e => emails.add(e));
            }
            for (const r of teachers) {
                [r.office_email, r.personal_email].filter(Boolean).forEach(e => emails.add(e));
            }
            return [...emails];
        }

        return [];
    } catch (err) {
        console.warn('[MailDispatcher] resolveEmails error:', err.message);
        return [];
    }
}

// ── Main export ──────────────────────────────────────────────────────────────
/**
 * Dispatch a real branded email for a mailbox message.
 * Always resolves (never throws) — returns { sent, count, total, reason? }.
 *
 * @param {object} opts
 * @param {string}   opts.recipient_type
 * @param {string}   opts.recipient_id
 * @param {string[]|null} opts.custom_emails  - if set, send to these addresses directly
 * @param {string}   opts.subject
 * @param {string}   opts.body
 * @param {string}   [opts.attachmentUrl]
 */
async function dispatchMailboxEmail({ recipient_type, recipient_id, custom_emails, subject, body, extraHtml, attachmentUrl }) {
    try {
        const smtp = await buildTransporter();
        if (!smtp) return { sent: false, count: 0, reason: 'smtp_not_configured' };

        // Custom free-form emails take priority over DB lookup
        const emails = (Array.isArray(custom_emails) && custom_emails.length > 0)
            ? custom_emails
            : await resolveEmails(recipient_type, recipient_id);

        if (emails.length === 0) return { sent: false, count: 0, reason: 'no_email_address' };

        // ── Fetch school info for branding ──
        const school = await getSchoolInfo();

        // ── Logo attached inline via CID — works in any environment, no public
        //     domain needed. Gmail's inbox list may show a small icon chip for
        //     it; that's normal for CID-embedded signature logos. ──
        const attachments = [];
        let hasLogo = false;
        if (school.logo) {
            const logoPath = resolveLogoPath(school.logo);
            if (logoPath) {
                const ext = path.extname(logoPath).toLowerCase().replace('.', '') || 'png';
                attachments.push({
                    filename: `school_logo.${ext}`,
                    path: logoPath,
                    cid: 'school_logo',
                    contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
                    contentDisposition: 'inline',
                });
                hasLogo = true;
            }
        }

        const htmlEmail = buildHtmlEmail(school, subject, body, hasLogo, extraHtml);

        // ── File attachment (if any) ──
        if (attachmentUrl) {
            const absPath = path.join(__dirname, '..', attachmentUrl.replace(/^\//, ''));
            if (fs.existsSync(absPath)) {
                attachments.push({ path: absPath, filename: path.basename(absPath) });
            }
        }

        // ── Single recipient: send directly ──
        if (emails.length === 1) {
            try {
                await smtp.transporter.sendMail({
                    from: smtp.from,
                    to: emails[0],
                    subject: subject || '(No Subject)',
                    text: body || '',
                    html: htmlEmail,
                    attachments,
                });
                return { sent: true, count: 1, total: 1 };
            } catch (err) {
                console.warn(`[MailDispatcher] Failed to send to ${emails[0]}:`, err.message);
                return { sent: false, count: 0, total: 1, reason: err.message };
            }
        }

        // ── Multiple recipients (broadcast): chunk into BCC batches for speed & privacy ──
        const BATCH_SIZE = 40;
        const batches = [];
        for (let i = 0; i < emails.length; i += BATCH_SIZE) {
            batches.push(emails.slice(i, i + BATCH_SIZE));
        }

        let successCount = 0;
        const sendBatch = async (batchEmails) => {
            try {
                await smtp.transporter.sendMail({
                    from: smtp.from,
                    to: smtp.from,
                    bcc: batchEmails,
                    subject: subject || '(No Subject)',
                    text: body || '',
                    html: htmlEmail,
                    attachments,
                });
                return batchEmails.length;
            } catch (err) {
                console.warn(`[MailDispatcher] Batch send failed (${batchEmails.length} recipients):`, err.message);
                // Fallback: try individual sends for this specific batch
                let batchSuccess = 0;
                for (const to of batchEmails) {
                    try {
                        await smtp.transporter.sendMail({
                            from: smtp.from,
                            to,
                            subject: subject || '(No Subject)',
                            text: body || '',
                            html: htmlEmail,
                            attachments,
                        });
                        batchSuccess++;
                    } catch (_) {}
                }
                return batchSuccess;
            }
        };

        const CONCURRENCY = 3;
        for (let i = 0; i < batches.length; i += CONCURRENCY) {
            const currentBatches = batches.slice(i, i + CONCURRENCY);
            const counts = await Promise.all(currentBatches.map(b => sendBatch(b)));
            successCount += counts.reduce((acc, c) => acc + c, 0);
        }

        return { sent: successCount > 0, count: successCount, total: emails.length };
    } catch (err) {
        console.error('[MailDispatcher] dispatchMailboxEmail error:', err.message);
        return { sent: false, count: 0, reason: err.message };
    }
}

module.exports = { dispatchMailboxEmail };