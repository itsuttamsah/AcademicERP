// backend/routes/attendance/employee_attendance.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// Ensure table exists on startup (safe no-op if the migration already created it)
(async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS employee_attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        teacher_id INT NOT NULL,
        department VARCHAR(100) DEFAULT NULL,
        shift_id INT DEFAULT NULL,
        attendance_date VARCHAR(50) NOT NULL,
        status ENUM('P','A','L') NOT NULL DEFAULT 'P',
        time_in VARCHAR(20) DEFAULT '',
        remarks VARCHAR(500) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_teacher_date (teacher_id, attendance_date)
      )
    `);
  } catch (_) {
    // safe ignore on table check
  }
})();

// ── Validation Schemas ───────────────────────────────────────────────
const employeeAttendanceQuerySchema = z.object({
  date: z.string().trim().min(1, 'date is required'),
  department: z.string().trim().optional(),
  shift_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
});

const employeeAttendanceBodySchema = z.object({
  date: z.string().trim().min(1, 'date is required'),
  sendNotifications: z.boolean().optional(),
  records: z.array(
    z.object({
      teacher_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
      department: z.string().trim().max(100).optional().nullable(),
      shift_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
      status: z.enum(['P', 'A', 'L']),
      time_in: z.string().trim().max(20).optional().nullable(),
      remarks: z.string().trim().max(500).optional().nullable(),
    })
  ).min(1, 'records array cannot be empty'),
});

// ── GET /api/attendance/employee ─────────────────────────────────────
router.get(
  '/employee',
  requireRole('admin', 'coordinator', 'teacher'),
  validate(employeeAttendanceQuerySchema, 'query'),
  async (req, res, next) => {
    const { date, department, shift_id } = req.query;
    try {
      let query = `
        SELECT teacher_id, department, shift_id, status, time_in, remarks
        FROM employee_attendance
        WHERE attendance_date = ?
      `;
      const params = [date];

      if (department) {
        query += ' AND department = ?';
        params.push(department);
      }
      if (shift_id) {
        query += ' AND shift_id = ?';
        params.push(shift_id);
      }

      const [rows] = await db.query(query, params);
      res.json(rows);
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /api/attendance/employee ────────────────────────────────────
router.post(
  '/employee',
  requireRole('admin', 'coordinator'),
  validate(employeeAttendanceBodySchema),
  async (req, res, next) => {
    const { date, records, sendNotifications } = req.body;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const r of records) {
        if (!r.teacher_id || !['P', 'A', 'L'].includes(r.status)) continue;
        await conn.query(
          `INSERT INTO employee_attendance
            (teacher_id, department, shift_id, attendance_date, status, time_in, remarks)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
            department = VALUES(department),
            shift_id = VALUES(shift_id),
            status = VALUES(status),
            time_in = VALUES(time_in),
            remarks = VALUES(remarks),
            updated_at = CURRENT_TIMESTAMP`,
          [
            r.teacher_id,
            r.department || null,
            r.shift_id || null,
            date,
            r.status,
            r.time_in || '',
            (r.remarks || '').substring(0, 500),
          ]
        );
      }
      await conn.commit();

      // ── Instant Notification Trigger ─────────────────────────────────
      // Trigger notification send in background for any saved late/absent records (only if toggle is ON)
      if (sendNotifications !== false) {
        (async () => {
          try {
            const { sendAttendanceNotification } = require('../../utils/notificationSender');

            // Fetch shift details if available
            let shiftMap = {};
            const [shifts] = await db.query('SELECT * FROM class_shifts');
            shifts.forEach(s => { shiftMap[s.id] = s; });

            // Fetch teacher contact details
            const teacherIds = records.map(r => r.teacher_id).filter(Boolean);
            if (teacherIds.length > 0) {
              const [teachers] = await db.query(
                `SELECT id, first_name, last_name, contact_no, personal_email, office_email FROM teachers WHERE id IN (?)`,
                [teacherIds]
              );
              const teacherMap = {};
              teachers.forEach(t => { teacherMap[t.id] = t; });

              for (const r of records) {
                const teacher = teacherMap[r.teacher_id];
                if (!teacher || !['P', 'A', 'L'].includes(r.status)) continue;
                const shift = shiftMap[r.shift_id] || shifts[0] || null;

                const shiftStart = shift?.start_time ? String(shift.start_time).substring(0, 5) : null;
                const lateTime   = shift?.late_notification_time ? String(shift.late_notification_time).substring(0, 5) : null;

                const isLate = r.status === 'P' && r.time_in && (
                  (lateTime && r.time_in >= lateTime) ||
                  (shiftStart && r.time_in > shiftStart)
                );
                const isAbsent = r.status === 'A';

                if (isLate) {
                  sendAttendanceNotification({ teacher, date, type: 'late', shift, timeIn: r.time_in });
                } else if (isAbsent) {
                  sendAttendanceNotification({ teacher, date, type: 'absent', shift, timeIn: '' });
                }
              }
            }
          } catch (_) {
            // notification error ignored in background
          }
        })();
      }

      res.json({ success: true, message: 'Employee attendance saved successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// ── GET /api/attendance/reports/employee-monthly-register ─────────────────
// Day-by-day 1..32 attendance register for employees in a month
router.get('/reports/employee-monthly-register', async (req, res, next) => {
  const { year, month, department, shift_id } = req.query;
  if (!year || !month) {
    return res.status(400).json({ error: 'year and month are required' });
  }

  try {
    const formattedMonth = String(month).padStart(2, '0');
    let teacherQuery = `
      SELECT t.id, t.first_name, t.last_name, t.employee_code, t.department, t.designation
      FROM teachers t
      WHERE (t.status IS NULL OR t.status != 'left')
    `;
    const teacherParams = [];

    if (department && department !== 'all') {
      teacherQuery += ' AND t.department = ?';
      teacherParams.push(department);
    }
    teacherQuery += ' ORDER BY t.first_name, t.last_name';

    const [teachers] = await db.query(teacherQuery, teacherParams);

    // Fetch attendance records for this month
    let attQuery = `
      SELECT
        ea.teacher_id,
        SUBSTRING(ea.attendance_date, 9, 2) AS day_no,
        ea.status,
        ea.time_in,
        ea.remarks
      FROM employee_attendance ea
      WHERE SUBSTRING(ea.attendance_date, 1, 4) = ?
        AND SUBSTRING(ea.attendance_date, 6, 2) = ?
    `;
    const attParams = [String(year), formattedMonth];

    if (department && department !== 'all') {
      attQuery += ' AND ea.department = ?';
      attParams.push(department);
    }
    if (shift_id) {
      attQuery += ' AND ea.shift_id = ?';
      attParams.push(shift_id);
    }

    const [attRows] = await db.query(attQuery, attParams);

    // Group attendance by teacher_id
    const attMap = {};
    attRows.forEach(r => {
      if (!attMap[r.teacher_id]) attMap[r.teacher_id] = {};
      const dayKey = String(Number(r.day_no));
      attMap[r.teacher_id][dayKey] = r.status;
    });

    const report = teachers.map(t => {
      const days = attMap[t.id] || {};
      let present = 0;
      let absent = 0;
      let leave = 0;
      let total = 0;

      Object.values(days).forEach(status => {
        total++;
        if (status === 'P') present++;
        else if (status === 'A') absent++;
        else if (status === 'L') leave++;
      });

      const rate = total > 0 ? Number(((present / total) * 100).toFixed(1)) : null;

      return {
        id: t.id,
        name: [t.first_name, t.last_name].filter(Boolean).join(' '),
        code: t.employee_code || '—',
        department: t.department || 'General',
        designation: t.designation || 'Staff',
        days,
        present,
        absent,
        leave,
        total,
        rate,
      };
    });

    res.json(report);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/reports/employee-summary ──────────────────────────
// Aggregate summary per staff member across academic year, month, or date range
router.get('/reports/employee-summary', async (req, res, next) => {
  const { year, month, start_date, end_date, department, shift_id } = req.query;

  try {
    const conditions = [];
    const params = [];

    if (start_date && end_date) {
      conditions.push('ea.attendance_date >= ? AND ea.attendance_date <= ?');
      params.push(start_date, end_date);
    } else if (year) {
      conditions.push('SUBSTRING(ea.attendance_date, 1, 4) = ?');
      params.push(String(year));
      if (month) {
        conditions.push('SUBSTRING(ea.attendance_date, 6, 2) = ?');
        params.push(String(month).padStart(2, '0'));
      }
    }

    if (department && department !== 'all') {
      conditions.push('(ea.department = ? OR t.department = ?)');
      params.push(department, department);
    }
    if (shift_id) {
      conditions.push('ea.shift_id = ?');
      params.push(shift_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await db.query(
      `SELECT
         t.id AS teacher_id,
         CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS name,
         t.employee_code AS code,
         COALESCE(ea.department, t.department, 'General') AS department,
         t.designation,
         SUM(CASE WHEN ea.status='P' THEN 1 ELSE 0 END) AS present,
         SUM(CASE WHEN ea.status='A' THEN 1 ELSE 0 END) AS absent,
         SUM(CASE WHEN ea.status='L' THEN 1 ELSE 0 END) AS \`leave\`,
         COUNT(ea.id) AS total,
         ROUND(SUM(CASE WHEN ea.status='P' THEN 1 ELSE 0 END)/COUNT(ea.id)*100, 1) AS rate
       FROM teachers t
       LEFT JOIN employee_attendance ea ON t.id = ea.teacher_id
       ${whereClause}
       GROUP BY t.id, name, code, department, t.designation
       ORDER BY t.department, name`,
      params
    );

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/attendance/reports/employee-daily-register ────────────────────
// Daily attendance roster for all staff on a specific date
router.get('/reports/employee-daily-register', async (req, res, next) => {
  const { date, department, shift_id } = req.query;
  if (!date) {
    return res.status(400).json({ error: 'date is required' });
  }

  try {
    let query = `
      SELECT
        t.id AS teacher_id,
        CONCAT(COALESCE(t.first_name,''),' ',COALESCE(t.last_name,'')) AS name,
        t.employee_code AS code,
        t.department,
        t.designation,
        t.contact_no,
        ea.status,
        ea.time_in,
        ea.remarks
      FROM teachers t
      LEFT JOIN employee_attendance ea ON t.id = ea.teacher_id AND ea.attendance_date = ?
      WHERE (t.status IS NULL OR t.status != 'left')
    `;
    const params = [date];

    if (department && department !== 'all') {
      query += ' AND (t.department = ? OR ea.department = ?)';
      params.push(department, department);
    }
    if (shift_id) {
      query += ' AND ea.shift_id = ?';
      params.push(shift_id);
    }

    query += ' ORDER BY t.department, t.first_name';

    const [rows] = await db.query(query, params);
    res.json(rows.map(r => ({ ...r, name: r.name.trim(), status: r.status || 'Not Marked' })));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
