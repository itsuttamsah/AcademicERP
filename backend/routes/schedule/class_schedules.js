// backend/routes/class_schedules.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { dispatchMailboxEmail } = require('../../services/mailDispatcher');

// Temp storage for teacher-routine PDFs generated client-side (html2pdf.js)
// and uploaded here just long enough to attach + email, then deleted —
// same disk-storage pattern as routes/communication/mailbox.js's /upload.
const ROUTINE_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'schedule_routines');
if (!fs.existsSync(ROUTINE_UPLOAD_DIR)) fs.mkdirSync(ROUTINE_UPLOAD_DIR, { recursive: true });

const routineStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, ROUTINE_UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `routine-${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`)
});
const uploadRoutine = multer({ storage: routineStorage, limits: { fileSize: 10 * 1024 * 1024 } });

// ── Shared helpers for building an inline HTML routine table for emails ────
const ALL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const ordinalSuffix = (n) => {
  const v = n % 100;
  if (v >= 11 && v <= 13) return 'th';
  switch (n % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
};

// Re-fetches exactly what /teacher-report + /class-periods return, so the
// inline email table always matches the attached PDF.
async function getTeacherRoutineData(teacherId, shiftId) {
  const [[shiftRows], [periodsRaw], [entries], [optionals]] = await Promise.all([
    db.query('SELECT * FROM class_shifts WHERE id = ?', [shiftId]),
    db.query('SELECT * FROM class_periods WHERE shift_id = ? ORDER BY period_no ASC', [shiftId]),
    db.query(
      `SELECT cse.day_name, cse.period_id, s.subject_name, c.name AS class_name, sec.name AS section_name
       FROM class_schedule_entries cse
       JOIN class_schedules cs ON cs.id = cse.schedule_id
       JOIN classes c ON c.id = cs.class_id
       LEFT JOIN sections sec ON sec.id = cs.section_id
       LEFT JOIN subjects s ON s.id = cse.subject_id
       WHERE cse.teacher_id = ? AND cs.shift_id = ?
       ORDER BY cse.day_name ASC, cse.period_id ASC`,
      [teacherId, shiftId]
    ),
    db.query(
      `SELECT cse.day_name, cse.period_id, s.subject_name, c.name AS class_name, sec.name AS section_name
       FROM class_schedule_optionals cso
       JOIN class_schedule_entries cse ON cse.id = cso.entry_id
       JOIN class_schedules cs ON cs.id = cse.schedule_id
       JOIN classes c ON c.id = cs.class_id
       LEFT JOIN sections sec ON sec.id = cs.section_id
       LEFT JOIN subjects s ON s.id = cso.subject_id
       WHERE cso.teacher_id = ? AND cs.shift_id = ?
       ORDER BY cse.day_name ASC, cse.period_id ASC`,
      [teacherId, shiftId]
    ),
  ]);

  const shift = shiftRows[0];
  const periods = (periodsRaw || []).filter(p => !p.is_break);
  const workingDays = ALL_DAYS.filter(d => d !== shift?.first_weekly_off && d !== shift?.second_weekly_off);

  const map = {};
  (entries || []).forEach(e => {
    const key = `${e.day_name}_${e.period_id}`;
    if (!map[key]) map[key] = [];
    map[key].push({ subject_name: e.subject_name, className: `${e.class_name}${e.section_name ? '-' + e.section_name : ''}`, optional: false });
  });
  (optionals || []).forEach(o => {
    const key = `${o.day_name}_${o.period_id}`;
    if (!map[key]) map[key] = [];
    map[key].push({ subject_name: o.subject_name, className: `${o.class_name}${o.section_name ? '-' + o.section_name : ''}`, optional: true });
  });

  return { shift, periods, workingDays, scheduleMap: map, hasEntries: (entries.length + optionals.length) > 0 };
}

const escHtml = (s) => String(s || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Renders the same Day × Period grid as the PDF, as an email-safe inline
// HTML table (inline styles only — no external CSS, since most mail clients
// strip <style> blocks).
function buildRoutineHtmlTable({ periods, workingDays, scheduleMap }) {
  const cellStyle = 'border:1px solid #999;padding:6px 5px;text-align:center;vertical-align:middle;font-size:12px;font-family:Arial,Helvetica,sans-serif;';
  const headStyle = 'border:1px solid #999;padding:8px 5px;text-align:center;background:#dbeafe;font-weight:700;font-family:Arial,Helvetica,sans-serif;font-size:12px;';

  const headerCells = periods.map(p => `
    <th style="${headStyle}">
      ${p.period_no}${escHtml(ordinalSuffix(p.period_no))} Period<br/>
      <span style="font-weight:400;font-size:10.5px;">${escHtml((p.start_time || '').slice(0, 5))}-${escHtml((p.end_time || '').slice(0, 5))}</span>
    </th>`).join('');

  const bodyRows = workingDays.map(day => {
    const dayCells = periods.map(p => {
      const cells = scheduleMap[`${day}_${p.id}`];
      if (!cells || cells.length === 0) return `<td style="${cellStyle}color:#ccc;">-</td>`;
      const inner = cells.map(c =>
        `<div style="font-weight:700;">${escHtml(c.subject_name)}</div><div style="font-style:italic;font-size:11px;">${escHtml(c.className)}${c.optional ? ' (Optional)' : ''}</div>`
      ).join('<div style="border-bottom:1px dashed #ccc;margin:3px 0;"></div>');
      return `<td style="${cellStyle}">${inner}</td>`;
    }).join('');
    return `<tr><td style="${cellStyle}font-weight:600;text-align:left;">${escHtml(day)}</td>${dayCells}</tr>`;
  }).join('');

  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;margin-top:6px;">
    <thead>
      <tr>
        <th style="${headStyle}text-align:left;">Day / Period</th>
        ${headerCells}
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
    </tbody>
  </table>`;
}


// ========================
// GET /lookup — all class-sections that have a saved schedule (for dropdown)
// ========================
router.get('/lookup', async (req, res, next) => {
  try {
    const { shift_id } = req.query;
    let query = `
      SELECT cs.id, cs.class_id, cs.section_id, cs.shift_id,
             c.name AS class_name,
             sec.name AS section_name
      FROM class_schedules cs
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections sec ON sec.id = cs.section_id
    `;
    const params = [];
    if (shift_id) {
      query += ' WHERE cs.shift_id = ?';
      params.push(shift_id);
    }
    query += ' ORDER BY c.name ASC, sec.name ASC';
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ========================
// GET /teacher-report — all periods assigned to a teacher in a given shift
// ========================
router.get('/teacher-report', async (req, res, next) => {
  try {
    const { teacher_id, shift_id } = req.query;
    if (!teacher_id || !shift_id) {
      return res.status(400).json({ error: 'teacher_id and shift_id are required' });
    }

    // Main entries assigned to this teacher
    const [entries] = await db.query(
      `SELECT cse.day_name, cse.period_id,
              s.subject_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM class_schedule_entries cse
       JOIN class_schedules cs ON cs.id = cse.schedule_id
       JOIN classes c ON c.id = cs.class_id
       LEFT JOIN sections sec ON sec.id = cs.section_id
       LEFT JOIN subjects s ON s.id = cse.subject_id
       WHERE cse.teacher_id = ? AND cs.shift_id = ?
       ORDER BY cse.day_name ASC, cse.period_id ASC`,
      [teacher_id, shift_id]
    );

    // Optional (alternate) periods assigned to this teacher
    const [optionals] = await db.query(
      `SELECT cse.day_name, cse.period_id,
              s.subject_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM class_schedule_optionals cso
       JOIN class_schedule_entries cse ON cse.id = cso.entry_id
       JOIN class_schedules cs ON cs.id = cse.schedule_id
       JOIN classes c ON c.id = cs.class_id
       LEFT JOIN sections sec ON sec.id = cs.section_id
       LEFT JOIN subjects s ON s.id = cso.subject_id
       WHERE cso.teacher_id = ? AND cs.shift_id = ?
       ORDER BY cse.day_name ASC, cse.period_id ASC`,
      [teacher_id, shift_id]
    );

    res.json({ entries, optionals });
  } catch (err) {
    next(err);
  }
});

// ========================
// POST /email-teacher-routine — attach the client-generated routine PDF and
// email it to this teacher via the same dispatch service Communication
// Management already uses (Individual Teacher recipient type resolves to
// office_email + personal_email from the teachers table; both get it).
// ========================
router.post('/email-teacher-routine', requireRole('admin', 'coordinator', 'teacher'), uploadRoutine.single('file'), async (req, res, next) => {
  const cleanup = () => {
    if (req.file) fs.unlink(req.file.path, () => { });
  };

  try {
    const { teacher_id, shift_id, shift_label, message } = req.body;
    if (!teacher_id) {
      cleanup();
      return res.status(400).json({ error: 'teacher_id is required' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    const [teacherRows] = await db.query(
      `SELECT first_name, last_name FROM teachers WHERE id = ? LIMIT 1`,
      [teacher_id]
    );
    const teacher = teacherRows[0];
    const teacherName = teacher
      ? (`${teacher.first_name || ''} ${teacher.last_name || ''}`.trim() || 'Teacher')
      : 'Teacher';

    const subject = 'Your Weekly Class Routine';
    const customNote = (message || '').trim();

    // Build the same Day × Period grid shown in the PDF as an inline HTML
    // table, so a teacher can see it right in the email without downloading
    // the attachment. If this fails for any reason, we still send the email
    // with the PDF attached — the inline table is a nice-to-have, not a
    // blocker.
    let extraHtml = null;
    if (shift_id) {
      try {
        const routineData = await getTeacherRoutineData(teacher_id, shift_id);
        if (routineData.hasEntries) {
          extraHtml = buildRoutineHtmlTable(routineData);
        }
      } catch (tableErr) {
        console.warn('[class-schedules] Could not build inline routine table:', tableErr.message);
      }
    }

    const body = `Dear ${teacherName},\nPlease find attached your weekly class routine${shift_label ? ` for ${shift_label}` : ''}.${customNote ? `\n${customNote}` : ''}${extraHtml ? `\nFor convenience, it's also laid out in the table below — no need to open the attachment.` : ''}`;

    const result = await dispatchMailboxEmail({
      recipient_type: 'Individual Teacher',
      recipient_id: teacher_id,
      subject,
      body,
      extraHtml,
      attachmentUrl: `/uploads/schedule_routines/${req.file.filename}`
    });

    cleanup();

    if (!result.sent) {
      // Distinguish "nothing configured" / "no email on file" from a genuine
      // send failure so the button's error message can be specific.
      return res.status(200).json({ sent: false, reason: result.reason || 'send_failed' });
    }
    res.json({ sent: true, count: result.count, total: result.total });
  } catch (err) {
    next(err);
  }
});


router.get('/by-shift', async (req, res, next) => {
  try {
    const { shift_id, day_name } = req.query;
    if (!shift_id) {
      return res.status(400).json({ error: 'shift_id required' });
    }

    let sql = `
      SELECT cse.*,
             cs.class_id, cs.section_id, cs.shift_id,
             c.name AS class_name,
             sec.name AS section_name
      FROM class_schedule_entries cse
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      JOIN classes c ON c.id = cs.class_id
      LEFT JOIN sections sec ON sec.id = cs.section_id
      WHERE cs.shift_id = ?
    `;
    const params = [shift_id];
    if (day_name) {
      sql += ' AND cse.day_name = ?';
      params.push(day_name);
    }

    const [entries] = await db.query(sql, params);

    let optSql = `
      SELECT cso.*, cse.day_name, cse.period_id, cs.class_id, cs.section_id
      FROM class_schedule_optionals cso
      JOIN class_schedule_entries cse ON cse.id = cso.entry_id
      JOIN class_schedules cs ON cs.id = cse.schedule_id
      WHERE cs.shift_id = ?
    `;
    const optParams = [shift_id];
    if (day_name) {
      optSql += ' AND cse.day_name = ?';
      optParams.push(day_name);
    }
    const [optionals] = await db.query(optSql, optParams);

    res.json({ entries, optionals });
  } catch (err) {
    next(err);
  }
});

// ========================
// POST /save-teacher-schedule — save teacher grid directly into schedule database
// ========================
router.post('/save-teacher-schedule', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { shift_id, day_name, grid } = req.body;
  if (!shift_id || !day_name) {
    return res.status(400).json({ error: 'shift_id and day_name are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const classSecMap = {};

    Object.entries(grid || {}).forEach(([cellKey, val]) => {
      if (!val.cs_key) return;
      const [teacher_id, period_id] = cellKey.split('_');
      const [class_id, section_id] = val.cs_key.split('|');

      const groupKey = `${class_id}_${section_id || 'null'}`;
      if (!classSecMap[groupKey]) {
        classSecMap[groupKey] = {
          class_id: Number(class_id),
          section_id: section_id ? Number(section_id) : null,
          entries: []
        };
      }

      classSecMap[groupKey].entries.push({
        day_name,
        period_id: Number(period_id),
        teacher_id: Number(teacher_id),
        subject_id: val.subject_id ? Number(val.subject_id) : null,
        co_subject_id: val.co_subject_id ? Number(val.co_subject_id) : null
      });
    });

    for (const group of Object.values(classSecMap)) {
      let schedule_id;
      const [existing] = await conn.query(
        `SELECT id FROM class_schedules
         WHERE class_id=?
         AND (
           (section_id = ?)
           OR (section_id IS NULL AND ? IS NULL)
         )
         LIMIT 1`,
        [group.class_id, group.section_id, group.section_id]
      );

      if (existing.length) {
        schedule_id = existing[0].id;
        await conn.query(
          `UPDATE class_schedules SET shift_id=?, updated_at=NOW() WHERE id=?`,
          [shift_id, schedule_id]
        );
      } else {
        const [r] = await conn.query(
          `INSERT INTO class_schedules (class_id, section_id, shift_id) VALUES (?,?,?)`,
          [group.class_id, group.section_id, shift_id]
        );
        schedule_id = r.insertId;
      }

      const [oldEntries] = await conn.query(
        `SELECT id FROM class_schedule_entries WHERE schedule_id=? AND day_name=?`,
        [schedule_id, day_name]
      );
      const oldIds = oldEntries.map(e => e.id);
      if (oldIds.length > 0) {
        await conn.query(`DELETE FROM class_schedule_optionals WHERE entry_id IN (?)`, [oldIds]);
        await conn.query(`DELETE FROM class_schedule_entries WHERE schedule_id=? AND day_name=?`, [schedule_id, day_name]);
      }

      for (const e of group.entries) {
        const [resEntry] = await conn.query(
          `INSERT INTO class_schedule_entries
           (schedule_id, day_name, period_id, subject_id, teacher_id, is_optional)
           VALUES (?,?,?,?,?,?)`,
          [schedule_id, day_name, e.period_id, e.subject_id, e.teacher_id, 0]
        );

        if (e.co_subject_id) {
          await conn.query(
            `INSERT INTO class_schedule_optionals
             (entry_id, subject_id, teacher_id)
             VALUES (?,?,?)`,
            [resEntry.insertId, e.co_subject_id, e.teacher_id]
          );
        }
      }
    }

    await conn.commit();
    res.json({ success: true, message: 'Teacher schedule saved successfully.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// ========================
// GET schedule
// ========================
router.get('/', async (req, res, next) => {
  try {
    const { class_id } = req.query;
    const section_id = req.query.section_id || null; // '' from a query string must behave like NULL, not like an empty-string match

    if (!class_id) {
      return res.status(400).json({ error: 'class_id required' });
    }

    const [schedRows] = await db.query(
      `SELECT * FROM class_schedules
       WHERE class_id=?
       AND (
         (section_id = ?)
         OR (section_id IS NULL AND ? IS NULL)
       )
       ORDER BY id DESC
       LIMIT 1`,
      [class_id, section_id, section_id]
    );

    if (!schedRows || schedRows.length === 0) {
      return res.json({ shift_id: null, entries: [], optionals: [] });
    }

    const schedule = schedRows[0];
    const scheduleId = schedule.id;

    const [entries] = await db.query(
      `SELECT cse.*,
              s.subject_name,
              CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS teacher_name
       FROM class_schedule_entries cse
       LEFT JOIN subjects s ON s.id = cse.subject_id
       LEFT JOIN teachers t ON t.id = cse.teacher_id
       WHERE cse.schedule_id = ?
       ORDER BY cse.day_name ASC, cse.period_id ASC`,
      [scheduleId]
    );

    const [optionals] = await db.query(
      `SELECT cso.*, cse.day_name, cse.period_id,
              COALESCE(s.subject_name, '') AS subject_name,
              CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS teacher_name
       FROM class_schedule_optionals cso
       JOIN class_schedule_entries cse ON cse.id = cso.entry_id
       LEFT JOIN subjects s ON s.id = cso.subject_id
       LEFT JOIN teachers t ON t.id = cso.teacher_id
       WHERE cse.schedule_id = ?`,
      [scheduleId]
    );

    res.json({
      ...schedule,
      entries,
      optionals
    });

  } catch (err) {
    next(err);
  }
});


// ========================
// POST (create / update)
// ========================
router.post('/', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { class_id, section_id, shift_id, entries, optionals } = req.body;

  if (!class_id || !shift_id) {
    return res.status(400).json({
      error: 'class_id and shift_id required'
    });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // ========================
    // Upsert schedule header
    // ========================
    let schedule_id;

    const [existing] = await conn.query(
      `SELECT id FROM class_schedules
       WHERE class_id=?
       AND (
         (section_id = ?)
         OR (section_id IS NULL AND ? IS NULL)
       )
       LIMIT 1`,
      [class_id, section_id, section_id]
    );

    if (existing.length) {
      schedule_id = existing[0].id;

      await conn.query(
        `UPDATE class_schedules
         SET shift_id=?, updated_at=NOW()
         WHERE id=?`,
        [shift_id, schedule_id]
      );
    } else {
      const [r] = await conn.query(
        `INSERT INTO class_schedules (class_id, section_id, shift_id)
         VALUES (?,?,?)`,
        [class_id, section_id || null, shift_id]
      );

      schedule_id = r.insertId;
    }

    // ========================
    // Delete old entries
    // ========================
    await conn.query(
      'DELETE FROM class_schedule_entries WHERE schedule_id=?',
      [schedule_id]
    );

    // ========================
    // Insert entries
    // ========================
    const entryIdMap = {};

    for (const e of (entries || [])) {
      const [r] = await conn.query(
        `INSERT INTO class_schedule_entries
         (schedule_id, day_name, period_id, subject_id, teacher_id, is_optional)
         VALUES (?,?,?,?,?,?)`,
        [
          schedule_id,
          e.day_name,
          e.period_id,
          e.subject_id || null,
          e.teacher_id || null,
          e.is_optional ? 1 : 0
        ]
      );

      entryIdMap[`${e.day_name}_${e.period_id}`] = r.insertId;
    }

    // ========================
    // Insert optionals
    // ========================
    for (const o of (optionals || [])) {
      const entry_id = entryIdMap[`${o.day_name}_${o.period_id}`];
      if (!entry_id) continue;

      await conn.query(
        `INSERT INTO class_schedule_optionals
         (entry_id, subject_id, teacher_id)
         VALUES (?,?,?)`,
        [
          entry_id,
          o.subject_id || null,
          o.teacher_id || null
        ]
      );
    }

    await conn.commit();

    res.json({
      success: true,
      schedule_id
    });

  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});


// ========================
// DELETE schedule
// ========================
router.delete('/', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const { class_id, section_id } = req.query;

    if (!class_id) {
      return res.status(400).json({ error: 'class_id required' });
    }

    if (section_id) {
      await db.query(
        `DELETE FROM class_schedules
         WHERE class_id=? AND section_id=?`,
        [class_id, section_id]
      );
    } else {
      await db.query(
        `DELETE FROM class_schedules
         WHERE class_id=? AND section_id IS NULL`,
        [class_id]
      );
    }

    res.json({ success: true });

  } catch (err) {
    next(err);
  }
});

module.exports = router;