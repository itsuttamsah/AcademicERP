const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// Zod Schemas
// ==========================================

const classWiseSummaryQuerySchema = z.object({
  fromMonth: z.string().min(1, 'fromMonth is required'),
  toMonth: z.string().min(1, 'toMonth is required'),
  academicYear: z.string().optional().default('2083'),
  studentStatus: z.string().optional().default('active')
});

const classDetailQuerySchema = z.object({
  class_id: z.string().min(1, 'class_id is required'),
  section_id: z.string().optional().nullable(),
  fromMonth: z.string().min(1, 'fromMonth is required'),
  toMonth: z.string().min(1, 'toMonth is required'),
  academicYear: z.string().optional().default('2083'),
  studentStatus: z.string().optional().default('active')
});

const feeHeadSummaryQuerySchema = z.object({
  fromMonth: z.string().min(1, 'fromMonth is required'),
  toMonth: z.string().min(1, 'toMonth is required'),
  academicYear: z.string().optional().default('2083'),
  feeItemId: z.string().optional(),
  studentStatus: z.string().optional().default('active')
});

const defaultersQuerySchema = z.object({
  fromMonth: z.string().min(1, 'fromMonth is required'),
  toMonth: z.string().min(1, 'toMonth is required'),
  academicYear: z.string().optional().default('2083'),
  classId: z.string().optional(),
  sectionId: z.string().optional(),
  minAmount: z.string().optional().default('1'),
  studentStatus: z.string().optional().default('active')
});

const discountsQuerySchema = z.object({
  dateFrom: z.string().min(1, 'dateFrom is required'),
  dateTo: z.string().min(1, 'dateTo is required'),
  classId: z.string().optional(),
  studentStatus: z.string().optional().default('active')
});

// GET /api/fee-summary/class-wise
router.get('/class-wise', requireRole('admin', 'coordinator', 'accountant'), validate(classWiseSummaryQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { fromMonth, toMonth, academicYear = '2083', studentStatus = 'active' } = req.query;

    if (!fromMonth || !toMonth) {
      return res.status(400).json({ error: 'fromMonth and toMonth are required.' });
    }

    // Convert to integers
    const fromIdx = Number(fromMonth);
    const toIdx = Number(toMonth);

    // Build the status condition
    let statusCondition = '';
    if (studentStatus.toLowerCase() === 'active') {
      statusCondition = "AND s.status = 'active'";
    } else if (studentStatus.toLowerCase() === 'left') {
      statusCondition = "AND (s.status = 'left' OR s.status = 'passout')";
    }
    // If 'all', do not append any status condition

    // We want to calculate class-wise totals.
    // 1. Total active students per class
    // 2. Total expected fees & discounts for the given month range
    // 3. Total collected (we'll include all credits up to toMonth ? No, let's include all credits in the given Nepali months. Actually, fee_ledger_credits stores entry_date as 'YYYY-MM-DD'. It's hard to match Nepali months exactly unless we use a rough approximation or we sum ALL collections and compare to ALL bills. 
    // To match ClassLedgerTab logic: it sums bills in the range, and ALL payments! But that's flawed. 
    // Usually, Fee Summary shows cumulative up to toMonth. Let's assume fromMonth to toMonth filters the BILLING MONTHS.
    // For collections, let's just sum all collections up to the end of the academic year, or we can sum all collections period.)

    const query = `
      SELECT 
        c.id AS class_id,
        c.name AS class_name,
        sec.id AS section_id,
        COALESCE(sec.name, '-') AS section_name,
        COUNT(DISTINCT s.id) AS total_students,
        COALESCE(SUM(sb.current_fee + sb.fine_amount), 0) AS expected_fees,
        COALESCE(SUM(sb.discount_amount), 0) AS discount_given,
        COALESCE((
          SELECT SUM(flc.amount)
          FROM fee_ledger_credits flc
          JOIN students st ON st.id = flc.student_id
          WHERE st.class_id = c.id AND (st.section_id = sec.id OR (st.section_id IS NULL AND sec.id IS NULL))
        ), 0) AS total_collected
      FROM classes c
      LEFT JOIN students s ON s.class_id = c.id ${statusCondition}
      LEFT JOIN sections sec ON s.section_id = sec.id
      LEFT JOIN student_bills sb ON sb.student_id = s.id 
          AND sb.academic_year = ? 
          AND sb.billing_month >= ? 
          AND sb.billing_month <= ?
      GROUP BY c.id, c.name, sec.id, sec.name
      ORDER BY c.id ASC, sec.id ASC
    `;

    const [rows] = await db.query(query, [academicYear, fromIdx, toIdx]);

    const result = rows.map(r => {
      return {
        class_id: r.class_id,
        class_name: r.class_name,
        section_id: r.section_id,
        section_name: r.section_name,
        total_students: Number(r.total_students),
        expected_fees: Number(r.expected_fees),
        discount_given: Number(r.discount_given),
        total_collected: Number(r.total_collected),
        total_dues: (Number(r.expected_fees) - Number(r.discount_given)) - Number(r.total_collected)
      };
    });

    res.json(result);
  } catch (err) {
    console.error('[fee-summary] class-wise error:', err);
    res.status(500).json({ error: 'Failed to generate class-wise summary.' });
  }
});

// GET /api/fee-summary/class-detail
router.get('/class-detail', requireRole('admin', 'coordinator', 'accountant'), validate(classDetailQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { class_id, section_id, fromMonth, toMonth, academicYear = '2083', studentStatus = 'active' } = req.query;

    if (!class_id || !fromMonth || !toMonth) {
      return res.status(400).json({ error: 'class_id, fromMonth, and toMonth are required.' });
    }

    const fromIdx = Number(fromMonth);
    const toIdx = Number(toMonth);
    const classIdNum = Number(class_id);
    const sectionIdNum = (section_id && section_id !== 'null' && section_id !== 'undefined' && Number(section_id) > 0)
      ? Number(section_id)
      : null;

    let statusCondition = '';
    if (studentStatus.toLowerCase() === 'active') {
      statusCondition = "AND s.status = 'active'";
    } else if (studentStatus.toLowerCase() === 'left') {
      statusCondition = "AND (s.status = 'left' OR s.status = 'passout')";
    }

    const NEPALI_MONTHS = [
      'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
      'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
      'Poush', 'Magh', 'Falgun', 'Chaitra'
    ];
    const uptoMonthName = NEPALI_MONTHS[toIdx - 1] || 'Baishakh';

    // Get total count of matching students in this class/section
    const [studentCountRows] = await db.query(
      `SELECT COUNT(id) AS total_class_students FROM students s WHERE s.class_id = ? AND (? IS NULL OR s.section_id = ? OR (s.section_id IS NULL AND ? IS NULL)) ${statusCondition}`,
      [classIdNum, sectionIdNum, sectionIdNum, sectionIdNum]
    );
    const totalClassStudents = Number(studentCountRows[0]?.total_class_students || 0);

    const query = `
      SELECT 
        fi.id AS fee_item_id,
        COALESCE(fi.print_name, fi.fee_head_name) AS fee_item_name,
        fi.fee_head_name AS ledger_name,
        COALESCE((
          SELECT SUM(sbi.amount)
          FROM student_bill_items sbi
          JOIN student_bills sb ON sb.id = sbi.bill_id
          JOIN students s ON s.id = sb.student_id
          WHERE sbi.fee_item_id = fi.id
            AND s.class_id = ? 
            AND (? IS NULL OR s.section_id = ? OR (s.section_id IS NULL AND ? IS NULL))
            ${statusCondition}
            AND sb.academic_year = ?
            AND sb.billing_month >= ?
            AND sb.billing_month <= ?
        ), 0) AS expected_amount,
        COALESCE((
          SELECT SUM(sbi.discount)
          FROM student_bill_items sbi
          JOIN student_bills sb ON sb.id = sbi.bill_id
          JOIN students s ON s.id = sb.student_id
          WHERE sbi.fee_item_id = fi.id
            AND s.class_id = ? 
            AND (? IS NULL OR s.section_id = ? OR (s.section_id IS NULL AND ? IS NULL))
            ${statusCondition}
            AND sb.academic_year = ?
            AND sb.billing_month >= ?
            AND sb.billing_month <= ?
        ), 0) AS discount_amount,
        COALESCE((
          SELECT SUM(pa.amount)
          FROM payment_allocations pa
          JOIN fee_ledger_credits flc ON flc.id = pa.credit_id
          JOIN students st ON st.id = flc.student_id
          WHERE st.class_id = ? 
            AND (? IS NULL OR st.section_id = ? OR (st.section_id IS NULL AND ? IS NULL))
            AND pa.item_name COLLATE utf8mb4_general_ci = fi.fee_head_name COLLATE utf8mb4_general_ci
        ), 0) AS paid_amount
      FROM fee_items fi
      ORDER BY fi.id ASC
    `;

    const [rows] = await db.query(query, [
      classIdNum, sectionIdNum, sectionIdNum, sectionIdNum,
      academicYear, fromIdx, toIdx,
      classIdNum, sectionIdNum, sectionIdNum, sectionIdNum,
      academicYear, fromIdx, toIdx,
      classIdNum, sectionIdNum, sectionIdNum, sectionIdNum
    ]);

    const result = rows.map(r => {
      const exp = Number(r.expected_amount);
      const disc = Number(r.discount_amount);
      const paid = Number(r.paid_amount);
      return {
        fee_item_id: r.fee_item_id,
        fee_items: r.fee_item_name || 'Monthly Fee',
        ledger: r.ledger_name || 'Tuition Fee',
        total_student: totalClassStudents,
        total_amount: exp,
        dis_amount: disc,
        credit_paid: paid,
        rem_balance: (exp - disc) - paid,
        upto_month: uptoMonthName
      };
    });

    res.json(result);
  } catch (err) {
    console.error('[fee-summary] class-detail error:', err);
    res.status(500).json({ error: 'Failed to fetch class detail.' });
  }
});

// GET /api/fee-summary/fee-head
router.get('/fee-head', requireRole('admin', 'coordinator', 'accountant'), validate(feeHeadSummaryQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { fromMonth, toMonth, academicYear = '2083', feeItemId, studentStatus = 'active' } = req.query;

    if (!fromMonth || !toMonth) {
      return res.status(400).json({ error: 'fromMonth and toMonth are required.' });
    }

    const fromIdx = Number(fromMonth);
    const toIdx = Number(toMonth);

    const NEPALI_MONTHS = [
      'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
      'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
      'Poush', 'Magh', 'Falgun', 'Chaitra'
    ];
    const uptoMonthName = NEPALI_MONTHS[toIdx - 1] || 'Baishakh';

    let statusCondition = '';
    if (studentStatus?.toLowerCase() === 'active') {
      statusCondition = "AND s.status = 'active'";
    } else if (studentStatus?.toLowerCase() === 'left') {
      statusCondition = "AND (s.status = 'left' OR s.status = 'passout')";
    }

    // If a specific fee item is selected, return class-wise breakdown for that fee item
    if (feeItemId && feeItemId !== 'all') {
      const selectedItemParam = Number(feeItemId);
      const query = `
        SELECT 
          c.id AS class_id,
          c.name AS class_name,
          sec.id AS section_id,
          COALESCE(sec.name, '-') AS section_name,
          COUNT(DISTINCT s.id) AS total_student,
          COALESCE(SUM(sbi.amount), 0) AS expected_amount,
          COALESCE(SUM(sbi.discount), 0) AS total_discount,
          COALESCE(SUM(sbi.net_amount), 0) AS net_amount,
          COALESCE((
            SELECT SUM(pa.amount)
            FROM payment_allocations pa
            JOIN fee_ledger_credits flc ON flc.id = pa.credit_id
            JOIN students st ON st.id = flc.student_id
            JOIN fee_items fi ON fi.fee_head_name = pa.item_name COLLATE utf8mb4_unicode_ci
            WHERE st.class_id = c.id 
              AND (st.section_id = sec.id OR (st.section_id IS NULL AND sec.id IS NULL))
              AND fi.id = ?
          ), 0) AS total_collected
        FROM classes c
        LEFT JOIN students s ON s.class_id = c.id ${statusCondition}
        LEFT JOIN sections sec ON s.section_id = sec.id
        LEFT JOIN student_bills sb ON sb.student_id = s.id 
            AND sb.academic_year = ? 
            AND sb.billing_month >= ? 
            AND sb.billing_month <= ?
        LEFT JOIN student_bill_items sbi ON sbi.bill_id = sb.id AND sbi.fee_item_id = ?
        GROUP BY c.id, c.name, sec.id, sec.name
        ORDER BY c.id ASC, sec.id ASC
      `;

      const [rows] = await db.query(query, [selectedItemParam, academicYear, fromIdx, toIdx, selectedItemParam]);
      const result = rows.map(r => {
        const expected = Number(r.expected_amount);
        const discount = Number(r.total_discount);
        const net = Number(r.net_amount);
        const collected = Number(r.total_collected);
        return {
          class_id: r.class_id,
          class_name: r.class_name,
          section_id: r.section_id,
          section_name: r.section_name,
          total_student: Number(r.total_student),
          expected_amount: expected,
          total_discount: discount,
          net_amount: net,
          total_collected: collected,
          rem_balance: net - collected,
          upto_month: uptoMonthName
        };
      });
      return res.json({ type: 'class-breakdown', data: result, uptoMonth: uptoMonthName });
    }

    // Default: Summary across all fee heads

    // Get expected & discount from student_bill_items
    const expectedQuery = `
      SELECT 
        fi.id AS fee_item_id,
        fi.fee_head_name,
        COALESCE(SUM(sbi.amount), 0) AS expected_amount,
        COALESCE(SUM(sbi.discount), 0) AS total_discount,
        COALESCE(SUM(sbi.net_amount), 0) AS net_amount
      FROM fee_items fi
      LEFT JOIN student_bill_items sbi ON sbi.fee_item_id = fi.id
      LEFT JOIN student_bills sb ON sb.id = sbi.bill_id 
          AND sb.academic_year = ? 
          AND sb.billing_month >= ? 
          AND sb.billing_month <= ?
      GROUP BY fi.id, fi.fee_head_name
    `;

    const [expectedRows] = await db.query(expectedQuery, [academicYear, fromIdx, toIdx]);

    // Get collections from payment_allocations
    // We match by item_name. We don't filter collections by month because collections
    // can happen at any time. We just sum total collections for this item.
    // (If the user wants collection by date range, that's what Daily Collection report is for!)
    const [collectionRows] = await db.query(`
      SELECT item_name, SUM(amount) AS collected_amount 
      FROM payment_allocations 
      GROUP BY item_name
    `);
    
    const collectionMap = {};
    collectionRows.forEach(r => {
      collectionMap[r.item_name] = Number(r.collected_amount);
    });

    const result = expectedRows.map(row => {
      const collected = collectionMap[row.fee_head_name] || 0;
      const expected = Number(row.expected_amount);
      const discount = Number(row.total_discount);
      const net = Number(row.net_amount);
      return {
        fee_item_id: row.fee_item_id,
        fee_head_name: row.fee_head_name,
        expected_amount: expected,
        total_discount: discount,
        net_amount: net,
        total_collected: collected,
        total_dues: net - collected
      };
    });

    res.json({ type: 'summary', data: result });
  } catch (err) {
    console.error('[fee-summary] fee-head error:', err);
    res.status(500).json({ error: 'Failed to generate fee-head summary.' });
  }
});

// GET /api/fee-summary/defaulters
// Lists students whose outstanding balance (fees billed in the selected
// month range, minus discounts, minus ALL-time collections — same
// collected-to-date convention already used by /class-wise) exceeds
// `minAmount`. Built for the accounts team to pull a call-list, so it also
// surfaces a contact number and the date of last payment.
router.get('/defaulters', requireRole('admin', 'coordinator', 'accountant'), validate(defaultersQuerySchema, 'query'), async (req, res, next) => {
  try {
    const {
      fromMonth, toMonth, academicYear = '2083',
      classId, sectionId, minAmount = '1', studentStatus = 'active',
    } = req.query;

    if (!fromMonth || !toMonth) {
      return res.status(400).json({ error: 'fromMonth and toMonth are required.' });
    }

    const fromIdx = Number(fromMonth);
    const toIdx = Number(toMonth);
    const minDue = Number(minAmount) || 0;

    let statusCondition = '';
    if (studentStatus.toLowerCase() === 'active') {
      statusCondition = "AND s.status = 'active'";
    } else if (studentStatus.toLowerCase() === 'left') {
      statusCondition = "AND (s.status = 'left' OR s.status = 'passout')";
    }

    let classCondition = '';
    const params = [academicYear, fromIdx, toIdx];
    if (classId) { classCondition += ' AND s.class_id = ?'; params.push(Number(classId)); }
    if (sectionId) { classCondition += ' AND s.section_id = ?'; params.push(Number(sectionId)); }

    const query = `
      SELECT
        s.id AS student_id,
        s.registration_no,
        CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS student_name,
        s.father_name,
        COALESCE(s.father_contact, s.guardian_contact, s.contact_no) AS contact_no,
        c.name AS class_name,
        sec.name AS section_name,
        COALESCE(SUM(sb.current_fee + sb.fine_amount), 0) AS expected_fees,
        COALESCE(SUM(sb.discount_amount), 0) AS discount_given,
        COALESCE((
          SELECT SUM(flc.amount) FROM fee_ledger_credits flc
          WHERE flc.student_id = s.id AND flc.particulars <> 'Discount'
        ), 0) AS total_collected,
        (
          SELECT MAX(flc.entry_date) FROM fee_ledger_credits flc
          WHERE flc.student_id = s.id AND flc.particulars <> 'Discount'
        ) AS last_payment_date
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN student_bills sb ON sb.student_id = s.id
          AND sb.academic_year = ?
          AND sb.billing_month >= ?
          AND sb.billing_month <= ?
      WHERE 1=1 ${statusCondition} ${classCondition}
      GROUP BY s.id, s.registration_no, s.first_name, s.last_name, s.father_name,
               s.father_contact, s.guardian_contact, s.contact_no, c.name, sec.name
      HAVING (expected_fees - discount_given - total_collected) >= ?
      ORDER BY (expected_fees - discount_given - total_collected) DESC
    `;
    params.push(minDue);

    const [rows] = await db.query(query, params);

    const result = rows.map(r => {
      const outstanding = Number(r.expected_fees) - Number(r.discount_given) - Number(r.total_collected);
      return {
        student_id: r.student_id,
        registration_no: r.registration_no,
        student_name: r.student_name,
        father_name: r.father_name,
        contact_no: r.contact_no,
        class_name: r.class_name,
        section_name: r.section_name,
        expected_fees: Number(r.expected_fees),
        discount_given: Number(r.discount_given),
        total_collected: Number(r.total_collected),
        outstanding,
        last_payment_date: r.last_payment_date,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('[fee-summary] defaulters error:', err);
    res.status(500).json({ error: 'Failed to generate defaulters list.' });
  }
});

// GET /api/fee-summary/discounts
// Every discount/concession actually posted through Collect Payment (i.e.
// a "Discount" credit in fee_ledger_credits), broken down per fee item via
// its payment_allocations rows. Date-ranged since discounts are ledger
// transactions tied to an entry_date, not a billing month.
router.get('/discounts', requireRole('admin', 'coordinator', 'accountant'), validate(discountsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { dateFrom, dateTo, classId, studentStatus = 'active' } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ error: 'dateFrom and dateTo are required.' });
    }

    let statusCondition = '';
    if (studentStatus.toLowerCase() === 'active') {
      statusCondition = "AND s.status = 'active'";
    } else if (studentStatus.toLowerCase() === 'left') {
      statusCondition = "AND (s.status = 'left' OR s.status = 'passout')";
    }

    const params = [dateFrom, dateTo];
    let classCondition = '';
    if (classId) { classCondition = ' AND s.class_id = ?'; params.push(Number(classId)); }

    const query = `
      SELECT
        flc.id AS credit_id,
        flc.entry_date AS date,
        flc.receipt_no,
        flc.remarks,
        s.id AS student_id,
        s.registration_no,
        CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS student_name,
        c.name AS class_name,
        sec.name AS section_name,
        COALESCE(pa.item_name, flc.particulars) AS item_name,
        COALESCE(pa.amount, flc.amount) AS amount
      FROM fee_ledger_credits flc
      JOIN students s ON s.id = flc.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN payment_allocations pa ON pa.credit_id = flc.id
      WHERE flc.particulars = 'Discount'
        AND flc.entry_date >= ? AND flc.entry_date <= ?
        ${statusCondition} ${classCondition}
      ORDER BY flc.entry_date DESC, flc.id DESC
    `;

    const [rows] = await db.query(query, params);
    res.json(rows.map(r => ({ ...r, amount: Number(r.amount) })));
  } catch (err) {
    console.error('[fee-summary] discounts error:', err);
    res.status(500).json({ error: 'Failed to generate discount report.' });
  }
});

module.exports = router;
