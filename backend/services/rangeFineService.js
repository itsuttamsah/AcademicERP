const _nepaliDatePkg = require('nepali-date-converter');

const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseBsDate(value) {
  if (!value) return null;
  try {
    const date = new NepaliDate(String(value).slice(0, 10));
    return date.toJsDate();
  } catch {
    return null;
  }
}

function todayBs() {
  const date = new NepaliDate();
  return `${date.getYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

async function applyRangeFinesForStudent(queryable, studentId, academicYear) {
  const [[activation]] = await queryable.query(
    `SELECT setting_value FROM fee_fine_general_settings
     WHERE setting_key = 'active_range_fine' LIMIT 1`
  );
  if (activation && activation.setting_value !== 'true') return 0;

  const [[student]] = await queryable.query(
    'SELECT class_id FROM students WHERE id = ?',
    [studentId]
  );
  if (!student) return 0;

  const [[setting]] = await queryable.query(
    `SELECT r.*, fm.fine_type, fm.is_active
     FROM fee_range_fine_settings r
     JOIN fee_fine_master fm ON fm.id = r.fine_id
     WHERE r.class_id = ? AND fm.is_active = 1`,
    [student.class_id]
  );
  if (!setting) return 0;

  const [intervals] = await queryable.query(
    `SELECT days_from, days_to, amount
     FROM fee_range_fine_intervals
     WHERE setting_id = ?
     ORDER BY days_from ASC`,
    [setting.id]
  );
  if (intervals.length === 0) return 0;

  const [bills] = await queryable.query(
    `SELECT id, bill_no, due_date, net_payable
     FROM student_bills
     WHERE student_id = ? AND academic_year = ?
       AND status IN ('unpaid', 'partial')`,
    [studentId, academicYear]
  );

  const now = new Date();
  const appliedDate = todayBs();
  let createdCount = 0;

  for (const bill of bills) {
    const dueDate = parseBsDate(bill.due_date);
    if (!dueDate) continue;
    const overdueDays = Math.floor((now - dueDate) / DAY_MS);
    if (overdueDays <= Number(setting.skip_days || 0)) continue;

    const interval = intervals.find(({ days_from, days_to }) =>
      overdueDays >= Number(days_from) && overdueDays <= Number(days_to)
    );
    if (!interval || Number(interval.amount) <= 0) continue;

    if (setting.fine_frequency === 'One Time') {
      const [[existingOneTime]] = await queryable.query(
        `SELECT id FROM fee_student_fines
         WHERE student_id = ? AND fine_id = ? AND academic_year = ?
           AND status <> 'waived' LIMIT 1`,
        [studentId, setting.fine_id, academicYear]
      );
      if (existingOneTime) continue;
    }

    const baseAmount = Number(bill.net_payable) || 0;
    const amount = setting.fine_basis === 'Percentage'
      ? baseAmount * Number(interval.amount) / 100
      : Number(interval.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    try {
      const [result] = await queryable.query(
        `INSERT INTO fee_student_fines
         (student_id, fine_id, academic_year, amount, days_count, base_amount,
          applied_date, remarks, status, source_bill_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?)`,
        [studentId, setting.fine_id, academicYear, amount, overdueDays,
          setting.fine_basis === 'Percentage' ? baseAmount : null,
          appliedDate,
          
          `Range fine for overdue bill ${bill.bill_no} (${overdueDays} days overdue)`,
          bill.id]
      );
      if (result.affectedRows > 0) createdCount++;
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
    }
  }

  return createdCount;
}

module.exports = { applyRangeFinesForStudent };