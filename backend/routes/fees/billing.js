const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const { calculateStudentFee } = require('../../services/feeCalculationService');
const { getBillConfig, formatBillNumber } = require('../../services/billConfigService');
const { applyRangeFinesForStudent } = require('../../services/rangeFineService');
const {
  collectFamilyStudentIds,
  buildFamilyGroups,
  buildGroupwiseBillPayload,
} = require('../../services/groupBillService');
const { postBillJournal } = require('../../services/journalPostingService');

// ==========================================
// Zod Schemas
// ==========================================

const billingSearchQuerySchema = z.object({
  academic_year: z.string().min(1, 'academic_year is required.'),
  class_id: z.string().optional(),
  section_id: z.string().optional(),
  medium: z.string().optional(),
  from_month: z.string().optional(),
  to_month: z.string().optional(),
  from_seq: z.string().optional(),
  to_seq: z.string().optional(),
  groupwise: z.string().optional(),
  student_id: z.string().optional()
});

const generatePreviewQuerySchema = z.object({
  class_id: z.string().min(1, 'class_id is required.'),
  section_id: z.string().optional().nullable(),
  billing_month: z.string().min(1, 'billing_month is required.'),
  academic_year: z.string().optional(),
  group: z.string().optional()
});

const generateBillsBodySchema = z.object({
  academic_year: z.string().optional().default('2083'),
  billing_month: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  bill_date: z.string().optional(),
  due_date: z.string().optional(),
  bills: z.array(z.object({
    student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    previous_balance: z.coerce.number().optional(),
    current_fee: z.coerce.number().optional(),
    discount_amount: z.coerce.number().optional(),
    fine_amount: z.coerce.number().optional(),
    net_payable: z.coerce.number().optional(),
    fee_breakdown: z.array(z.any()).optional()
  })).min(1, 'No bills provided')
});

const generationReportQuerySchema = z.object({
  academic_year: z.string().optional()
});


// ─── Sequential billing guard ──────────────────────────────────────────────
// A student's bills must be generated in month order. previous_balance in
// feeCalculationService is carried forward from the immediately preceding
// bill — skip a month and that month's fee never enters anyone's balance,
// and the next bill's previous_balance ends up understated.
//
// Rule per student: their most recently billed month this academic year
// must be either (a) nonexistent — this is their first bill ever, or
// (b) >= billing_month - 1 — they're already caught up through the prior
// month (this also allows safely regenerating an already-billed month).
// Anything else means a month was skipped.
async function findSequenceGaps(queryable, studentIds, academicYear, billingMonth) {
  if (studentIds.length === 0) return [];

  const [rows] = await queryable.query(
    `SELECT student_id, MAX(billing_month) AS last_billed_month
     FROM student_bills
     WHERE student_id IN (?) AND academic_year = ?
     GROUP BY student_id`,
    [studentIds, academicYear]
  );
  const lastBilledMap = {};
  rows.forEach(r => { lastBilledMap[r.student_id] = Number(r.last_billed_month); });

  const gaps = [];
  studentIds.forEach(id => {
    const last = lastBilledMap[id];
    if (last === undefined) return;                 // first bill ever — fine
    if (last >= Number(billingMonth) - 1) return;    // caught up — fine
    gaps.push({ student_id: id, last_billed_month: last });
  });
  return gaps;
}

// GET /api/billing/search
// Powers the Bill Print page: searches already-generated bills by class,
// section, medium, billing month range, and the real sequential bill
// number range (bill_sequence_no — NOT the timestamp-based bill_no).
// Returns full student + line-item detail per bill in one call, since the
// PDF is built entirely client-side (same pattern as Admit Card).
// When groupwise=1, sibling bills are merged into a single entry shown
// under the eldest sibling — all bills are stored as individual records
// so grouping is computed dynamically from student_siblings relationships.
router.get('/search', requireRole('admin', 'coordinator', 'accountant'), validate(billingSearchQuerySchema, 'query'), async (req, res, next) => {
  const {
    academic_year, class_id, section_id, medium,
    from_month, to_month, from_seq, to_seq, groupwise, student_id
  } = req.query;

  if (!academic_year) return res.status(400).json({ error: 'academic_year is required.' });

  try {
    let query = `
      SELECT
        sb.id AS bill_id, sb.bill_no, sb.bill_sequence_no, sb.billing_month, sb.academic_year,
        sb.bill_date, sb.due_date, sb.previous_balance, sb.current_fee,
        sb.discount_amount, sb.fine_amount, sb.net_payable, sb.status,
        s.id AS student_id, s.first_name, s.middle_name, s.last_name, s.father_name, s.registration_no,
        s.roll_no, s.ledger_pana_no, s.medium,
        c.name AS class_name, sec.name AS section_name
      FROM student_bills sb
      JOIN students s ON s.id = sb.student_id
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN sections sec ON s.section_id = sec.id
      WHERE sb.academic_year = ?
    `;
    const params = [academic_year];

    if (class_id) { query += ' AND s.class_id = ?'; params.push(class_id); }
    if (section_id) { query += ' AND s.section_id = ?'; params.push(section_id); }
    if (medium) { query += ' AND s.medium = ?'; params.push(medium); }
    if (student_id) { query += ' AND sb.student_id = ?'; params.push(student_id); }
    if (from_month) { query += ' AND sb.billing_month >= ?'; params.push(from_month); }
    if (to_month) { query += ' AND sb.billing_month <= ?'; params.push(to_month); }
    if (from_seq) { query += ' AND sb.bill_sequence_no >= ?'; params.push(from_seq); }
    if (to_seq) { query += ' AND sb.bill_sequence_no <= ?'; params.push(to_seq); }

    query += ' ORDER BY sb.bill_sequence_no ASC';

    const [bills] = await db.query(query, params);
    if (bills.length === 0) return res.json([]);

    const billIds = bills.map(b => b.bill_id);
    const [items] = await db.query(
      `SELECT sbi.bill_id, sbi.amount, fi.fee_head_name
       FROM student_bill_items sbi
       JOIN fee_items fi ON fi.id = sbi.fee_item_id
       WHERE sbi.bill_id IN (?)`,
      [billIds]
    );
    const itemsByBill = {};
    items.forEach(i => {
      if (!itemsByBill[i.bill_id]) itemsByBill[i.bill_id] = [];
      itemsByBill[i.bill_id].push({ name: i.fee_head_name, amount: Number(i.amount) });
    });

    const result = bills.map(b => ({
      bill_id: b.bill_id,
      bill_no: b.bill_no,
      bill_sequence_no: b.bill_sequence_no,
      billing_month: b.billing_month,
      academic_year: b.academic_year,
      bill_date: b.bill_date,
      due_date: b.due_date,
      previous_balance: Number(b.previous_balance),
      current_fee: Number(b.current_fee),
      discount_amount: Number(b.discount_amount),
      fine_amount: Number(b.fine_amount),
      net_payable: Number(b.net_payable),
      status: b.status,
      student: {
        id: b.student_id,
        name: [b.first_name, b.middle_name, b.last_name].filter(Boolean).join(' '),
        father_name: b.father_name || '',
        registration_no: b.registration_no || '',
        roll_no: b.roll_no,
        ledger_pana_no: b.ledger_pana_no || null,
        medium: b.medium,
        class_name: b.class_name,
        section_name: b.section_name
      },
      items: itemsByBill[b.bill_id] || []
    }));

    // When group-wise print is requested, aggregate sibling bills so each
    // family appears once under the eldest member (highest class).
    if (groupwise === '1' || groupwise === 'true') {
      const studentIds = result.map(b => Number(b.student?.id)).filter(Boolean);
      if (studentIds.length > 0) {
        const { ids: familyStudentIds, edges } = await collectFamilyStudentIds(studentIds);
        const families = buildFamilyGroups(familyStudentIds, edges);
        const groupedResult = buildGroupwiseBillPayload(result, families);
        if (groupedResult.length > 0) {
          return res.json(groupedResult);
        }
      }
    }

    res.json(result);
  } catch (error) {
    console.error('[billing] GET search error:', error);
    res.status(500).json({ error: 'Failed to search bills.' });
  }
});


// GET /api/billing/generate-preview
// Generates a preview of the bills for students in a specific class
router.get('/generate-preview', requireRole('admin', 'coordinator', 'accountant'), validate(generatePreviewQuerySchema, 'query'), async (req, res, next) => {
  const { class_id, section_id, billing_month, academic_year, group } = req.query;

  if (!class_id || !billing_month) {
    return res.status(400).json({ error: 'class_id and billing_month are required' });
  }

  try {
    const sec = (!section_id || section_id === 'null' || section_id === 'undefined') ? null : section_id;
    const year = academic_year || '2083';
    const groupMode = group === 'true' || group === '1';

    const studentQuery = `
      SELECT s.id, s.first_name, s.middle_name, s.last_name, s.registration_no, s.roll_no,
             s.ledger_pana_no, c.name AS class_name, sec.name AS section_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.class_id = ? AND s.status != 'left'
    `;
    const params = [class_id];
    let students = [];
    if (sec) {
      const [rows] = await db.query(`${studentQuery} AND s.section_id = ?`, [...params, sec]);
      students = rows;
    } else {
      const [rows] = await db.query(studentQuery, params);
      students = rows;
    }

    if (students.length === 0) {
      return res.json([]);
    }

    const selectedStudentIds = students.map(s => s.id);
    const previewData = [];

      const [existingBills] = await db.query(
        `SELECT student_id, bill_no FROM student_bills
         WHERE student_id IN (?) AND academic_year = ? AND billing_month = ?`,
        [selectedStudentIds, year, billing_month]
      );
      const existingBillMap = {};
      existingBills.forEach(b => { existingBillMap[b.student_id] = b; });

      const gaps = await findSequenceGaps(db, selectedStudentIds, year, billing_month);
      const gapMap = {};
      gaps.forEach(g => { gapMap[g.student_id] = g.last_billed_month; });

      for (const s of students) {
        const feeData = await calculateStudentFee(s.id, year, billing_month);
        if (feeData.error) continue;

        const existing = existingBillMap[s.id];
        const lastBilledMonth = gapMap[s.id];

        previewData.push({
          student_id: feeData.student_id,
          registration_no: feeData.registration_no,
          student_name: feeData.student_name,
          roll_no: feeData.roll_no,
          ledger_pana_no: feeData.ledger_pana_no,
          class_name: feeData.class_name,
          section_name: feeData.section_name,

          previous_balance: feeData.previous_balance,
          current_fee: feeData.current_fee,
          discount_amount: Math.abs(feeData.discount_total + feeData.waiver_total),
          fine_amount: feeData.fine_total,
          net_payable: feeData.net_payable,

          fee_breakdown: feeData.items,
          warnings: feeData.warnings,

          already_billed: !!existing,
          existing_bill_no: existing ? existing.bill_no : null,

          sequence_blocked: lastBilledMonth !== undefined,
          last_billed_month: lastBilledMonth !== undefined ? lastBilledMonth : null,
        });
      }

      return res.json(previewData);
    } catch (err) {
      console.error('[billing] GET generate-preview error:', err);
      res.status(500).json({ error: 'Failed to generate preview' });
    }
  });

// POST /api/billing/generate
// Commits the generated bills to the database
router.post('/generate', requireRole('admin', 'coordinator', 'accountant'), validate(generateBillsBodySchema, 'body'), async (req, res, next) => {
  const { academic_year, billing_month, bill_date, due_date, bills } = req.body;
  const year = academic_year || '2083';

  if (!bills || !Array.isArray(bills) || bills.length === 0) {
    return res.status(400).json({ error: 'No bills provided' });
  }

  const conn = await db.getConnection();
  try {
    const studentIds = bills.map(b => b.student_id);
    const uniqueStudentIds = [...new Set(studentIds.map(id => Number(id)).filter(Boolean))];
    const gaps = await findSequenceGaps(conn, uniqueStudentIds, year, billing_month);
    if (gaps.length > 0) {
      const [names] = await conn.query(
        `SELECT id, registration_no,
                CONCAT(COALESCE(first_name,''), ' ', COALESCE(last_name,'')) AS name
         FROM students WHERE id IN (?)`,
        [gaps.map(g => g.student_id)]
      );
      const nameMap = {};
      names.forEach(n => { nameMap[n.id] = n; });

      return res.status(409).json({
        error: "Cannot generate this month's bills — some students are missing an earlier month's bill.",
        blocked_students: gaps.map(g => ({
          student_id: g.student_id,
          student_name: nameMap[g.student_id]?.name?.trim() || null,
          registration_no: nameMap[g.student_id]?.registration_no || null,
          last_billed_month: g.last_billed_month,
        })),
      });
    }

    for (const studentId of uniqueStudentIds) {
      await applyRangeFinesForStudent(db, studentId, year);
    }

    await conn.beginTransaction();

    const config = await getBillConfig();

    // Compute the starting sequence number once for this whole batch —
    // only new bills consume a number; regenerated (existing) bills keep
    // whatever sequence they were already assigned.
    let maxSeqQuery = 'SELECT COALESCE(MAX(bill_sequence_no), 0) AS maxSeq FROM student_bills';
    const maxSeqParams = [];
    if (config.bill_no_as === 'Academic Year Wise' || config.bill_no_as === 'Financial Year Wise') {
      maxSeqQuery += ' WHERE academic_year = ?';
      maxSeqParams.push(year);
    }
    const [[{ maxSeq }]] = await conn.query(maxSeqQuery, maxSeqParams);
    let nextSeq = Math.max(maxSeq + 1, Number(config.start_no) || 1);

    let processedCount = 0;
    for (let i = 0; i < bills.length; i++) {
      const b = bills[i];

      const calculatedBill = await calculateStudentFee(b.student_id, year, billing_month);
      const bill = calculatedBill.error ? b : {
        ...b,
        previous_balance: calculatedBill.previous_balance,
        current_fee: calculatedBill.current_fee,
        discount_amount: Math.abs(calculatedBill.discount_total + calculatedBill.waiver_total),
        fine_amount: calculatedBill.fine_total,
        net_payable: calculatedBill.net_payable,
        fee_breakdown: calculatedBill.items,
      };

      // Check if bill already exists for this student/year/month
      const [existing] = await conn.query(
        `SELECT id, bill_no FROM student_bills
         WHERE student_id = ? AND academic_year = ? AND billing_month = ?`,
        [b.student_id, year, billing_month]
      );

      let billId;
      let finalBillNo;
      if (existing.length > 0) {
        // Update existing bill (Regenerate)
        billId = existing[0].id;
        finalBillNo = existing[0].bill_no;
        await conn.query(
          `UPDATE student_bills
           SET bill_date = ?, due_date = ?, previous_balance = ?, current_fee = ?,
               discount_amount = ?, fine_amount = ?, net_payable = ?
           WHERE id = ?`,
          [
            bill_date, due_date, bill.previous_balance, bill.current_fee,
            bill.discount_amount, bill.fine_amount, bill.net_payable, billId
          ]
        );
        // Delete old items
        await conn.query(`DELETE FROM student_bill_items WHERE bill_id = ?`, [billId]);
      } else {
        const billNo = formatBillNumber(config, nextSeq);
        finalBillNo = billNo;
        const sequenceNo = nextSeq++;
        const [result] = await conn.query(
          `INSERT INTO student_bills
           (student_id, academic_year, bill_no, bill_sequence_no, billing_month, bill_date, due_date, previous_balance, current_fee, discount_amount, fine_amount, net_payable, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
          [
            bill.student_id, year, billNo, sequenceNo, billing_month, bill_date, due_date,
            bill.previous_balance, bill.current_fee, bill.discount_amount, bill.fine_amount, bill.net_payable
          ]
        );
        billId = result.insertId;
      }

      // Insert fee items breakdown — only items that reference an actual fee_item_id.
      // Fines (FINE), previous balance (PREV_BAL), and opening balance (OPENING)
      // are already stored in the bill header columns, so skip them here.
      if (bill.fee_breakdown && Array.isArray(bill.fee_breakdown)) {
        for (const item of bill.fee_breakdown) {
          if (!item.fee_item_id) continue; // skip non-fee-item entries
          await conn.query(
            `INSERT INTO student_bill_items (bill_id, fee_item_id, amount, net_amount, student_id) VALUES (?, ?, ?, ?, ?)`,
            [billId, item.fee_item_id, item.amount, item.amount, bill.student_id]
          );
        }
      }

      // Double-Entry Journal Posting
      await postBillJournal(conn, {
        billId,
        billNo: finalBillNo,
        studentId: bill.student_id,
        academicYear: year,
        billDate: bill_date,
        feeBreakdown: bill.fee_breakdown || [],
        fineAmount: bill.fine_amount || 0,
        discountAmount: bill.discount_amount || 0,
        createdBy: req.user?.displayName || req.user?.username || 'System'
      });

      processedCount++;
    }

    await conn.commit();
    res.json({ message: 'Bills generated successfully', count: processedCount });
  } catch (err) {
    await conn.rollback();
    console.error('[billing] POST generate error:', err);
    res.status(500).json({ error: 'Failed to generate bills' });
  } finally {
    conn.release();
  }
});

// GET /api/billing/generation-report
// Returns a summary list of generated bills grouped by class, section, and month
router.get('/generation-report', requireRole('admin', 'coordinator', 'accountant'), validate(generationReportQuerySchema, 'query'), async (req, res, next) => {
  const { academic_year } = req.query;
  const year = academic_year || '2083';

  try {
    const query = `
      SELECT
        s.class_id,
        s.section_id,
        sb.billing_month,
        MAX(sb.bill_date) AS latest_bill_date
      FROM student_bills sb
      JOIN students s ON s.id = sb.student_id
      WHERE sb.academic_year = ?
      GROUP BY s.class_id, s.section_id, sb.billing_month
    `;
    const [reportRows] = await db.query(query, [year]);
    res.json(reportRows);
  } catch (err) {
    console.error('[billing] GET generation-report error:', err);
    res.status(500).json({ error: 'Failed to fetch bill generation report.' });
  }
});

module.exports = router;



