const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const { postFeeReturnJournal } = require('../../services/journalPostingService');

// ==========================================
// Zod Schemas
// ==========================================

const academicYearQuerySchema = z.object({
  academic_year: z.string().optional()
});

const studentIdParamSchema = z.object({
  studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number)
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid return ID').transform(Number)
});

const postFeeReturnSchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  return_date: z.string().min(1, 'return_date is required'),
  reference_no: z.string().optional().nullable(),
  cash_bank_ledger: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
  paid_upto_month: z.string().optional().nullable(),
  academic_year: z.string().optional().nullable(),
  items: z.array(z.object({
    item_name: z.string().min(1, 'item_name is required'),
    amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).refine(v => v > 0, 'amount must be positive')
  })).min(1, 'At least one return item is required')
});

const cancelFeeReturnSchema = z.object({
  cancel_remarks: z.string().trim().optional().nullable()
});

const filterQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  recNoFrom: z.string().optional(),
  recNoTo: z.string().optional(),
  cancelOnly: z.string().optional()
});

// ─── Ensure fee_returns / fee_return_items tables exist ─────────────────────
// A "Fee Return" is money given back to a student (overpayment, refund,
// cancelled transport, etc). It is recorded here for its own audit trail
// (receipt no, reason, who cancelled it, ...) AND mirrored as a single
// negative-amount row in fee_ledger_credits (particulars = 'Fee Return') so
// it flows straight into the existing ledger/statement/receipt-book
// balance calculations without those needing to know a return table exists.
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS fee_returns (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      receipt_no VARCHAR(40) UNIQUE,
      reference_no VARCHAR(100),
      return_date VARCHAR(20) NOT NULL,
      paid_upto_month VARCHAR(20),
      cash_bank_ledger VARCHAR(100),
      reason VARCHAR(500),
      total_amount DECIMAL(12,2) NOT NULL,
      academic_year VARCHAR(10),
      linked_credit_id INT,
      is_cancelled TINYINT(1) NOT NULL DEFAULT 0,
      cancel_remarks VARCHAR(500),
      cancel_by VARCHAR(100),
      cancel_at TIMESTAMP NULL,
      created_by VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_student_id (student_id),
      INDEX idx_return_date (return_date)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS fee_return_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      return_id INT NOT NULL,
      item_name VARCHAR(255) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      FOREIGN KEY (return_id) REFERENCES fee_returns(id) ON DELETE CASCADE
    )
  `);
};
ensureTable().catch(console.error);

// Payments that actually represent money received (used both to compute
// "Total Received" per item and to list Previous Receipt Details). Kept
// separate from 'Discount' (never returnable — it was never collected)
// and from 'Fee Return' itself (a return isn't a receipt to display here).
const RECEIVED_PARTICULARS = ['Cash Receive', 'Bank Cheque', 'Online Pay'];

// ─── GET /api/fee-returns/left-students?academic_year= ──────────────────────
// Quick-pick list for the "Show Left Students" panel: left/passout/etc.
// students with their outstanding dues, so a returned/left student with a
// balance can be found and selected without typing their name.
router.get('/left-students', requireRole('admin', 'coordinator', 'accountant'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
  try {
    const academicYear = req.query.academic_year || '2083';
    const [rows] = await db.query(`
      SELECT s.id,
             CONCAT(IFNULL(c.name,''), ' - ', IFNULL(sec.name,'')) AS class_sec,
             s.registration_no AS regd_no,
             CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS name,
             s.roll_no,
             (IFNULL(bills_sum.total_bill, 0) - IFNULL(credits_sum.total_paid, 0)) AS dues_amount
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN (
        SELECT student_id, SUM(current_fee + fine_amount - discount_amount) AS total_bill
        FROM student_bills WHERE academic_year = ? GROUP BY student_id
      ) bills_sum ON bills_sum.student_id = s.id
      LEFT JOIN (
        SELECT student_id, SUM(amount) AS total_paid FROM fee_ledger_credits GROUP BY student_id
      ) credits_sum ON credits_sum.student_id = s.id
      WHERE s.status IN ('left', 'passout', 'dropout', 'suspended', 'withdrawn', 'transferred')
      ORDER BY s.id DESC
      LIMIT 50
    `, [academicYear]);

    res.json(rows.map(r => ({ ...r, dues_amount: Math.max(0, Number(r.dues_amount) || 0) })));
  } catch (err) {
    console.error('[fee-returns] left-students error:', err);
    res.status(500).json({ error: 'Failed to load left students' });
  }
});

// ─── GET /api/fee-returns/next-receipt-no?academic_year=2083 ────────────────
// Same sequential-per-year convention as fee-ledger receipts, but with an
// "R-" prefix so return receipts and payment receipts never collide.
router.get('/next-receipt-no', requireRole('admin', 'coordinator', 'accountant'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
  try {
    const year = req.query.academic_year || '2083';
    const prefix = `R-${year}-`;

    const [rows] = await db.query(
      `SELECT receipt_no FROM fee_returns WHERE receipt_no LIKE ?`,
      [`${prefix}%`]
    );

    let maxSeq = 0;
    rows.forEach(r => {
      const numPart = parseInt(String(r.receipt_no).slice(prefix.length), 10);
      if (!isNaN(numPart) && numPart > maxSeq) maxSeq = numPart;
    });

    res.json({ receipt_no: `${prefix}${String(maxSeq + 1).padStart(5, '0')}` });
  } catch (err) {
    console.error('[fee-returns] next-receipt-no error:', err);
    res.status(500).json({ error: 'Failed to generate next receipt number' });
  }
});

// ─── GET /api/fee-returns/:studentId/summary?academic_year= ─────────────────
// Everything the Fee Return entry form needs for one student: profile,
// recent real payments, and — per fee item — how much has actually been
// received minus how much of that has already been returned (so a second
// return against the same item can't exceed what's still returnable).
router.get('/:studentId/summary', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const academicYear = req.query.academic_year || '2083';

    const [[student]] = await db.query(`
      SELECT s.id, CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS name,
             s.registration_no, s.roll_no, s.photo, s.status, s.ledger_pana_no,
             s.is_new_student, s.father_name, s.contact_no,
             IFNULL(s.curr_address, s.perm_address) AS address,
             c.name AS class_name, sec.name AS section_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.id = ?
    `, [studentId]);

    if (!student) return res.status(404).json({ error: 'Student not found' });
    if (student.photo) student.photo = `/uploads/students/${student.photo}`;

    // Previous receipts — real payments only, most recent last (matches
    // the Receipt Book's own "past receipts" convention).
    const [prevReceipts] = await db.query(
      `SELECT id, entry_date AS date, receipt_no AS recNo, amount
       FROM fee_ledger_credits
       WHERE student_id = ? AND particulars IN (?)
       ORDER BY entry_date ASC, id ASC`,
      [studentId, RECEIVED_PARTICULARS]
    );

    // Total received per item (from payment_allocations, i.e. what the
    // Collect Payment page actually recorded against each fee item).
    const [receivedByItem] = await db.query(
      `SELECT pa.item_name, SUM(pa.amount) AS total_received
       FROM payment_allocations pa
       JOIN fee_ledger_credits c ON pa.credit_id = c.id
       WHERE c.student_id = ? AND c.particulars IN (?)
       GROUP BY pa.item_name`,
      [studentId, RECEIVED_PARTICULARS]
    );

    // Total already returned per item, across all non-cancelled returns —
    // a cancelled return no longer counts against how much is returnable.
    const [returnedByItem] = await db.query(
      `SELECT fri.item_name, SUM(fri.amount) AS total_returned
       FROM fee_return_items fri
       JOIN fee_returns fr ON fri.return_id = fr.id
       WHERE fr.student_id = ? AND fr.is_cancelled = 0`,
      [studentId]
    );
    const returnedMap = {};
    returnedByItem.forEach(r => { returnedMap[r.item_name] = Number(r.total_returned) || 0; });

    const feeItems = receivedByItem
      .map(r => ({
        item_name: r.item_name,
        total_received: Math.max(0, Number(r.total_received || 0) - (returnedMap[r.item_name] || 0))
      }))
      .filter(item => item.total_received > 0.004);

    // All active fee item names, for the "Add Row" custom-item dropdown.
    const [feeItemRows] = await db.query('SELECT fee_head_name FROM fee_items WHERE is_active = 1');

    res.json({
      student,
      previousReceipts: prevReceipts,
      feeItems,
      allFeeItemNames: feeItemRows.map(r => r.fee_head_name)
    });
  } catch (err) {
    console.error('[fee-returns] summary error:', err);
    res.status(500).json({ error: 'Failed to load fee return summary' });
  }
});

// ─── POST /api/fee-returns ───────────────────────────────────────────────────
// Body: { student_id, return_date, reference_no, cash_bank_ledger, reason,
//         paid_upto_month, academic_year, items: [{ item_name, amount }] }
router.post('/', requireRole('admin', 'coordinator', 'accountant'), validate(postFeeReturnSchema, 'body'), async (req, res, next) => {
  try {
    const {
      student_id, return_date, reference_no, cash_bank_ledger, reason,
      paid_upto_month, academic_year, items
    } = req.body;

    if (!student_id) return res.status(400).json({ error: 'student_id is required' });
    if (!return_date) return res.status(400).json({ error: 'return_date is required' });
    const cleanItems = (items || []).filter(i => i && i.item_name && Number(i.amount) > 0);
    if (cleanItems.length === 0) {
      return res.status(400).json({ error: 'At least one return amount is required' });
    }

    // Re-check each item against real receivable-minus-already-returned on
    // the server — the client's numbers could be stale by the time Save is
    // clicked (another receipt/return may have landed in between).
    const [receivedByItem] = await db.query(
      `SELECT pa.item_name, SUM(pa.amount) AS total_received
       FROM payment_allocations pa
       JOIN fee_ledger_credits c ON pa.credit_id = c.id
       WHERE c.student_id = ? AND c.particulars IN (?)
       GROUP BY pa.item_name`,
      [student_id, RECEIVED_PARTICULARS]
    );
    const [returnedByItem] = await db.query(
      `SELECT fri.item_name, SUM(fri.amount) AS total_returned
       FROM fee_return_items fri
       JOIN fee_returns fr ON fri.return_id = fr.id
       WHERE fr.student_id = ? AND fr.is_cancelled = 0`,
      [student_id]
    );
    const receivedMap = {};
    receivedByItem.forEach(r => { receivedMap[r.item_name] = Number(r.total_received) || 0; });
    const returnedMap = {};
    returnedByItem.forEach(r => { returnedMap[r.item_name] = Number(r.total_returned) || 0; });

    for (const item of cleanItems) {
      const receivable = Math.max(0, (receivedMap[item.item_name] || 0) - (returnedMap[item.item_name] || 0));
      if (Number(item.amount) > receivable + 0.01) {
        return res.status(400).json({
          error: `Return amount for "${item.item_name}" exceeds what's still returnable (${receivable.toFixed(2)})`
        });
      }
    }

    const totalAmount = cleanItems.reduce((sum, i) => sum + Number(i.amount), 0);
    const year = academic_year || '2083';
    const createdBy = req.user?.displayName || req.user?.username || 'System';

    const conn = await db.getConnection();
    let returnId, receiptNo, linkedCreditId;
    try {
      await conn.beginTransaction();

      // Linked ledger entry first, so the return row can reference it.
      const [creditResult] = await conn.query(
        `INSERT INTO fee_ledger_credits
            (student_id, entry_date, particulars, amount, remarks, created_by, reference_no, cash_bank_ledger)
         VALUES (?, ?, 'Fee Return', ?, ?, ?, ?, ?)`,
        [student_id, return_date, -totalAmount, reason || null, createdBy, reference_no || null, cash_bank_ledger || null]
      );
      linkedCreditId = creditResult.insertId;

      const [returnResult] = await conn.query(
        `INSERT INTO fee_returns
            (student_id, reference_no, return_date, paid_upto_month, cash_bank_ledger,
             reason, total_amount, academic_year, linked_credit_id, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [student_id, reference_no || null, return_date, paid_upto_month || null, cash_bank_ledger || null,
         reason || null, totalAmount, year, linkedCreditId, createdBy]
      );
      returnId = returnResult.insertId;

      receiptNo = `R-${year}-${String(returnId).padStart(5, '0')}`;
      await conn.query(`UPDATE fee_returns SET receipt_no = ? WHERE id = ?`, [receiptNo, returnId]);
      await conn.query(`UPDATE fee_ledger_credits SET receipt_no = ? WHERE id = ?`, [receiptNo, linkedCreditId]);

      for (const item of cleanItems) {
        await conn.query(
          `INSERT INTO fee_return_items (return_id, item_name, amount) VALUES (?, ?, ?)`,
          [returnId, item.item_name, Number(item.amount)]
        );
      }

      // Double-Entry Journal Posting for Fee Return
      await postFeeReturnJournal(conn, {
        returnId,
        receiptNo,
        studentId: student_id,
        academicYear: year,
        returnDate: return_date,
        returnTotal: totalAmount,
        cashBankLedger: cash_bank_ledger || 'CASH',
        remarks: reason || '',
        createdBy
      });

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ id: returnId, receipt_no: receiptNo, linked_credit_id: linkedCreditId, total_amount: totalAmount, saved: true });
  } catch (err) {
    console.error('[fee-returns] save error:', err);
    res.status(500).json({ error: 'Failed to save fee return' });
  }
});

// ─── GET /api/fee-returns ─────────────────────────────────────────────────
// Fee Return Collection report: query params from, to (return_date range),
// recNoFrom, recNoTo, cancelOnly.
router.get('/', requireRole('admin', 'coordinator', 'accountant'), validate(filterQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { from, to, recNoFrom, recNoTo } = req.query;
    const cancelOnly = req.query.cancelOnly === 'true';

    let where = '1=1';
    const params = [];
    if (from) { where += ' AND fr.return_date >= ?'; params.push(from); }
    if (to) { where += ' AND fr.return_date <= ?'; params.push(to); }
    if (recNoFrom) { where += ' AND fr.receipt_no >= ?'; params.push(recNoFrom); }
    if (recNoTo) { where += ' AND fr.receipt_no <= ?'; params.push(recNoTo); }
    if (cancelOnly) { where += ' AND fr.is_cancelled = 1'; }

    const [rows] = await db.query(`
      SELECT fr.id, fr.return_date AS date, fr.paid_upto_month AS paidUptoMonth,
             s.registration_no AS regdNo, CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS name,
             s.roll_no AS rollNo, c.name AS class, sec.name AS section,
             fr.reference_no AS refNo, fr.receipt_no AS recNo, fr.total_amount AS amount,
             s.father_name AS fatherName, s.contact_no AS contactNo,
             IFNULL(s.curr_address, s.perm_address) AS address, s.dob_bs AS dob,
             fr.created_by AS user, fr.reason AS narration, fr.cash_bank_ledger AS receiptAs,
             fr.cancel_remarks AS cancelRemarks, fr.cancel_at AS cancelDateTime, fr.cancel_by AS cancelBy,
             fr.academic_year AS academicYear, fr.created_at AS logDateTime,
             s.is_new_student AS isNewStudent, s.ledger_pana_no AS ledgerPanaNo, fr.is_cancelled AS isCancelled
      FROM fee_returns fr
      LEFT JOIN students s ON s.id = fr.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE ${where}
      ORDER BY fr.id DESC
    `, params);

    if (rows.length === 0) return res.json({ rows: [] });

    const returnIds = rows.map(r => r.id);
    const [itemRows] = await db.query(
      `SELECT return_id, item_name, amount FROM fee_return_items WHERE return_id IN (?)`,
      [returnIds]
    );
    const discountByReturn = {}, fineByReturn = {};
    itemRows.forEach(it => {
      const name = (it.item_name || '').toLowerCase();
      if (name.includes('discount')) discountByReturn[it.return_id] = (discountByReturn[it.return_id] || 0) + Number(it.amount);
      if (name.includes('fine')) fineByReturn[it.return_id] = (fineByReturn[it.return_id] || 0) + Number(it.amount);
    });

    res.json({
      rows: rows.map(r => ({
        ...r,
        isCancelled: !!r.isCancelled,
        discountAmt: discountByReturn[r.id] || 0,
        fineAmt: fineByReturn[r.id] || 0
      }))
    });
  } catch (err) {
    console.error('[fee-returns] list error:', err);
    res.status(500).json({ error: 'Failed to load fee return collection' });
  }
});

// ─── PATCH /api/fee-returns/:id/cancel ──────────────────────────────────────
// Cancelling a return voids its effect on the ledger (deletes the linked
// negative credit, restoring the student's balance) but keeps the fee_returns
// row itself, marked cancelled, for audit history.
router.patch('/:id/cancel', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), validate(cancelFeeReturnSchema, 'body'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { cancel_remarks } = req.body;
    const cancelledBy = req.user?.displayName || req.user?.username || 'System';

    const [[record]] = await db.query('SELECT * FROM fee_returns WHERE id = ?', [id]);
    if (!record) return res.status(404).json({ error: 'Return not found' });
    if (record.is_cancelled) return res.status(400).json({ error: 'This return is already cancelled' });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      if (record.linked_credit_id) {
        await conn.query('DELETE FROM fee_ledger_credits WHERE id = ?', [record.linked_credit_id]);
      }
      await conn.query(
        `UPDATE fee_returns SET is_cancelled = 1, cancel_remarks = ?, cancel_by = ?, cancel_at = NOW() WHERE id = ?`,
        [cancel_remarks || null, cancelledBy, id]
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ message: 'Return cancelled successfully' });
  } catch (err) {
    console.error('[fee-returns] cancel error:', err);
    res.status(500).json({ error: 'Failed to cancel fee return' });
  }
});

module.exports = router;
