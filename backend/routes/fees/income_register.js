const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const parseNumber = (value) => Number(value || 0);

// ==========================================
// Zod Schemas
// ==========================================

const incomeRegisterQuerySchema = z.object({
  academic_year: z.string().optional(),
  from_date: z.string().optional(),
  to_date: z.string().optional(),
  ledger_id: z.string().optional(),
  class_id: z.string().optional(),
  section_id: z.string().optional(),
  ref_type: z.string().optional()
});

// Income is read from posted journal credits. Receipts are intentionally not
// included here because they settle receivables rather than create income.
router.get('/', requireRole('admin', 'coordinator', 'accountant'), validate(incomeRegisterQuerySchema, 'query'), async (req, res, next) => {
  try {
    const {
      academic_year: academicYear,
      from_date: fromDate,
      to_date: toDate,
      ledger_id: ledgerId,
      class_id: classId,
      section_id: sectionId,
      ref_type: refType,
    } = req.query;

    const incomeConditions = [
      "lg.type = 'Income'",
      "jel.dr_cr = 'Cr'",
      'je.is_reversed = 0',
    ];
    const incomeParams = [];

    if (academicYear) { incomeConditions.push('je.academic_year = ?'); incomeParams.push(academicYear); }
    if (fromDate) { incomeConditions.push('je.entry_date >= ?'); incomeParams.push(fromDate); }
    if (toDate) { incomeConditions.push('je.entry_date <= ?'); incomeParams.push(toDate); }
    if (ledgerId) { incomeConditions.push('jel.ledger_id = ?'); incomeParams.push(ledgerId); }
    if (classId) { incomeConditions.push('s.class_id = ?'); incomeParams.push(classId); }
    if (sectionId) { incomeConditions.push('s.section_id = ?'); incomeParams.push(sectionId); }
    if (refType) { incomeConditions.push('je.ref_type = ?'); incomeParams.push(refType); }

    const [incomeRows] = await db.query(
      `SELECT
         jel.id,
         je.id AS journal_entry_id,
         je.entry_date AS date,
         je.voucher_no,
         je.ref_type,
         je.ref_id,
         je.academic_year,
         je.created_by,
         l.id AS ledger_id,
         l.name AS ledger_name,
         jel.amount AS gross_amount,
         jel.narration,
         s.id AS student_id,
         CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
         s.registration_no,
         c.name AS class_name,
         sec.name AS section_name
       FROM journal_entry_lines jel
       JOIN journal_entries je ON je.id = jel.journal_entry_id
       JOIN ledgers l ON l.id = jel.ledger_id
       JOIN ledger_groups lg ON lg.id = l.group_id
       LEFT JOIN students s ON s.id = je.ref_student_id
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN sections sec ON sec.id = s.section_id
       WHERE ${incomeConditions.join(' AND ')}
       ORDER BY je.entry_date ASC, je.id ASC, jel.id ASC`,
      incomeParams,
    );

    const returnConditions = ['fr.is_cancelled = 0'];
    const returnParams = [];
    if (academicYear) { returnConditions.push('fr.academic_year = ?'); returnParams.push(academicYear); }
    if (fromDate) { returnConditions.push('fr.return_date >= ?'); returnParams.push(fromDate); }
    if (toDate) { returnConditions.push('fr.return_date <= ?'); returnParams.push(toDate); }
    if (classId) { returnConditions.push('s.class_id = ?'); returnParams.push(classId); }
    if (sectionId) { returnConditions.push('s.section_id = ?'); returnParams.push(sectionId); }
    if (ledgerId) returnConditions.push('1 = 0');
    if (refType && refType !== 'fee_return') returnConditions.push('1 = 0');

    const [returnRows] = await db.query(
      `SELECT
         CONCAT('return-', fr.id) AS id,
         NULL AS journal_entry_id,
         fr.return_date AS date,
         fr.receipt_no AS voucher_no,
         'fee_return' AS ref_type,
         fr.id AS ref_id,
         fr.academic_year,
         fr.created_by,
         NULL AS ledger_id,
         'Fee Return' AS ledger_name,
         -fr.total_amount AS gross_amount,
         fr.reason AS narration,
         s.id AS student_id,
         CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
         s.registration_no,
         c.name AS class_name,
         sec.name AS section_name
       FROM fee_returns fr
       JOIN students s ON s.id = fr.student_id
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN sections sec ON sec.id = s.section_id
       WHERE ${returnConditions.join(' AND ')}
       ORDER BY fr.return_date ASC, fr.id ASC`,
      returnParams,
    );

    const rows = [...incomeRows, ...returnRows]
      .map((row) => ({
        ...row,
        gross_amount: parseNumber(row.gross_amount),
        discount_amount: 0,
        return_amount: row.ref_type === 'fee_return' ? Math.abs(parseNumber(row.gross_amount)) : 0,
        net_amount: parseNumber(row.gross_amount),
      }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(a.ref_id || 0) - Number(b.ref_id || 0));

    const billConditions = ['sb.status <> \'cancelled\''];
    const billParams = [];
    if (academicYear) { billConditions.push('sb.academic_year = ?'); billParams.push(academicYear); }
    if (fromDate) { billConditions.push('sb.bill_date >= ?'); billParams.push(fromDate); }
    if (toDate) { billConditions.push('sb.bill_date <= ?'); billParams.push(toDate); }
    if (classId) { billConditions.push('s.class_id = ?'); billParams.push(classId); }
    if (sectionId) { billConditions.push('s.section_id = ?'); billParams.push(sectionId); }

    const [[discountTotals]] = await db.query(
      `SELECT COALESCE(SUM(sb.discount_amount), 0) AS discounts
       FROM student_bills sb
       JOIN students s ON s.id = sb.student_id
       WHERE ${billConditions.join(' AND ')}`,
      billParams,
    );

    const collectionConditions = [
      "c.particulars IN ('Cash Receive', 'Bank Cheque', 'Online Pay')",
    ];
    const collectionParams = [];
    if (fromDate) { collectionConditions.push('c.entry_date >= ?'); collectionParams.push(fromDate); }
    if (toDate) { collectionConditions.push('c.entry_date <= ?'); collectionParams.push(toDate); }
    if (classId) { collectionConditions.push('s.class_id = ?'); collectionParams.push(classId); }
    if (sectionId) { collectionConditions.push('s.section_id = ?'); collectionParams.push(sectionId); }

    let collected = null;
    if (!academicYear) {
      const [[collectionTotals]] = await db.query(
        `SELECT COALESCE(SUM(c.amount), 0) AS collected
         FROM fee_ledger_credits c
         JOIN students s ON s.id = c.student_id
         WHERE ${collectionConditions.join(' AND ')}`,
        collectionParams,
      );
      collected = parseNumber(collectionTotals.collected);
    }

    const grossIncome = rows.reduce((sum, row) => sum + (row.gross_amount > 0 ? row.gross_amount : 0), 0);
    const returns = rows.reduce((sum, row) => sum + row.return_amount, 0);
    const discounts = parseNumber(discountTotals.discounts);

    res.json({
      rows,
      summary: {
        gross_income: grossIncome,
        discounts,
        returns,
        net_income: grossIncome - discounts - returns,
        collected,
        entries: rows.length,
        students: new Set(rows.map((row) => row.student_id).filter(Boolean)).size,
      },
    });
  } catch (err) {
    console.error('[income-register] report error:', err);
    next(err);
  }
});

module.exports = router;
