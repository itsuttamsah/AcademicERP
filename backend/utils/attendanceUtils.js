require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('mysql2/promise').createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  port: process.env.DB_PORT || 3306,
  database: process.env.DB_NAME || 'medhavan_academic_erp',
  waitForConnections: true,
  connectionLimit: 10,
});

/**
 * Computes overall dashboard summary for a given academic year.
 * Returns overall attendance rate, per‑class stats and monthly trend.
 */
async function getDashboardSummary({ academicYear }) {
  // Overall present/absent counts
  const [overallRows] = await pool.query(
    `SELECT 
        SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) AS absent,
        COUNT(*) AS total
     FROM student_attendance
     WHERE academic_year = ?`,
    [academicYear]
  );
  const overall = overallRows[0];
  const overallRate = overall.total ? (overall.present / overall.total) * 100 : 0;

  // Per‑class aggregation (class name, present, absent, total, rate)
  const [classRows] = await pool.query(
    `SELECT 
        c.id AS class_id,
        c.name AS class_name,
        SUM(CASE WHEN sa.status = 'P' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN sa.status = 'A' THEN 1 ELSE 0 END) AS absent,
        COUNT(sa.id) AS total
     FROM student_attendance sa
     JOIN classes c ON sa.class_id = c.id
     WHERE sa.academic_year = ?
     GROUP BY c.id, c.name
     ORDER BY c.order_no`,
    [academicYear]
  );
  const classStats = classRows.map(r => ({
    classId: r.class_id,
    className: r.class_name,
    present: Number(r.present),
    absent: Number(r.absent),
    total: Number(r.total),
    rate: r.total ? (r.present / r.total) * 100 : 0,
  }));

  // Monthly trend (month string "MM", present, absent, total, rate)
  const [trendRows] = await pool.query(
    `SELECT 
        SUBSTRING(attendance_date, 6, 2) AS month,
        SUM(CASE WHEN status = 'P' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN status = 'A' THEN 1 ELSE 0 END) AS absent,
        COUNT(*) AS total
     FROM student_attendance
     WHERE academic_year = ?
     GROUP BY month
     ORDER BY month`,
    [academicYear]
  );
  const trend = trendRows.map(r => ({
    month: r.month,
    present: Number(r.present),
    absent: Number(r.absent),
    total: Number(r.total),
    rate: r.total ? (r.present / r.total) * 100 : 0,
  }));

  return { overallRate, classStats, trend };
}

/**
 * Retrieves detailed attendance for a class.
 * Supports optional filters: sections, date range, month.
 * Returns student list with daily status and aggregates.
 */
async function getClassDetail({
  classId,
  academicYear,
  month,
  sectionIds = [],
  startDate,
  endDate,
}) {
  const conditions = ['class_id = ?', 'academic_year = ?'];
  const params = [classId, academicYear];

  if (sectionIds.length) {
    conditions.push(`section_id IN (${sectionIds.map(() => '?').join(',')})`);
    params.push(...sectionIds);
  }
  if (month) {
    const monthPadded = String(month).padStart(2, '0');
    conditions.push(`SUBSTRING(attendance_date, 6, 2) = ?`);
    params.push(monthPadded);
  }
  if (startDate && endDate) {
    conditions.push('attendance_date BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // Fetch per‑student daily rows
  const [rows] = await pool.query(
    `SELECT 
        student_id,
        attendance_date,
        status,
        remarks
     FROM student_attendance
     ${whereClause}
     ORDER BY student_id, attendance_date`,
    params
  );

  // Build structure { studentId: { dates: {...}, aggregates: {...} }
  const result = {};
  rows.forEach(row => {
    if (!result[row.student_id]) {
      result[row.student_id] = { dates: {}, aggregates: { present: 0, absent: 0, leave: 0, total: 0 } };
    }
    const day = row.attendance_date;
    result[row.student_id].dates[day] = { status: row.status, remarks: row.remarks };
    if (row.status === 'P') result[row.student_id].aggregates.present++;
    else if (row.status === 'A') result[row.student_id].aggregates.absent++;
    else if (row.status === 'L') result[row.student_id].aggregates.leave++;
    result[row.student_id].aggregates.total++;
  });

  return result;
}

module.exports = { getDashboardSummary, getClassDetail };
