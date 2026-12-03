const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const { calculateStudentFee } = require('../../services/feeCalculationService');
const { collectFamilyStudentIds, filterRelevantGroupBillRows, selectElderMember } = require('../../services/groupBillService');
const { postReceiptJournal } = require('../../services/journalPostingService');

// ==========================================
// Zod Schemas
// ==========================================

const studentIdParamSchema = z.object({
  studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number)
});

const receiptPostSchema = z.object({
  studentId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  discountAllocations: z.array(z.object({
    item_name: z.string().optional(),
    amount: z.coerce.number().optional()
  })).optional().default([]),
  receiveAllocations: z.array(z.object({
    item_name: z.string().optional(),
    amount: z.coerce.number().optional()
  })).optional().default([]),
  entry_date: z.string().min(1, 'entry_date is required.'),
  remarks: z.string().optional().nullable(),
  reference_no: z.string().optional().nullable(),
  cash_bank_ledger: z.string().optional().nullable(),
  tender_amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  return_amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  academic_year: z.string().optional(),
  receipt_no: z.string().optional().nullable()
});

const creditsPostSchema = z.object({
  particulars: z.string().min(1, 'particulars is required.'),
  amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).refine(v => v > 0, 'Amount must be greater than 0'),
  entry_date: z.string().min(1, 'entry_date is required.'),
  remarks: z.string().optional().nullable(),
  reference_no: z.string().optional().nullable(),
  cash_bank_ledger: z.string().optional().nullable(),
  tender_amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  return_amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  academic_year: z.string().optional(),
  receipt_no: z.string().optional().nullable(),
  bill_upto: z.string().optional().nullable(),
  paidUptoMonth: z.string().optional().nullable(),
  allocations: z.array(z.object({
    item_name: z.string().optional(),
    amount: z.coerce.number().optional(),
    billing_month: z.union([z.number(), z.string()]).optional().nullable()
  })).optional().default([])
});

const creditsPutSchema = z.object({
  particulars: z.string().min(1, 'particulars is required.'),
  amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).refine(v => v > 0, 'Amount must be greater than 0'),
  remarks: z.string().optional().nullable()
});

const _nepaliDatePkg = require('nepali-date-converter');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

const NEPALI_MONTHS = [
    'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadau', 'Ashwin',
    'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];


// Today's real BS month, 1-based (Baishakh=1 .. Chaitra=12).
function getTodayBSMonth() {
    const nd = new NepaliDate();
    return nd.getMonth() + 1; // library returns 0-indexed
}

// "Current running month" only means something inside the academic year
// that is actually open right now — for a closed/historic or not-yet-active
// year there's no "today" to compare against, so callers get null back and
// simply skip any Billed/Current/Advance distinction for that ledger.
async function getCurrentMonthForYear(academicYear) {
    try {
        const [[yearRow]] = await db.query(
            `SELECT is_active FROM academic_years WHERE year_name = ? LIMIT 1`,
            [academicYear]
        );
        if (!yearRow || !(yearRow.is_active === 1 || yearRow.is_active === true)) {
            return null;
        }
        return getTodayBSMonth();
    } catch (err) {
        console.error('[fee-ledger] getCurrentMonthForYear error:', err);
        return null;
    }
}

// ─── Ensure credit-entries table exists ─────────────────────────────────────
const ensureTable = async () => {
    await db.query(`
    CREATE TABLE IF NOT EXISTS fee_ledger_credits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      entry_date VARCHAR(20) NOT NULL,
      particulars VARCHAR(50) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      remarks VARCHAR(255),
      created_by VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_student_id (student_id)
    )
  `);
  
  // Try adding remarks column to existing table safely
  try {
    await db.query(`ALTER TABLE fee_ledger_credits ADD COLUMN remarks VARCHAR(255)`);
  } catch (err) {
    // Column might already exist
  }

  // ─── Receipt Book columns — added safely on top of existing installs ──────
  const receiptBookColumns = [
    `ADD COLUMN receipt_no VARCHAR(40)`,
    `ADD COLUMN reference_no VARCHAR(100)`,
    `ADD COLUMN cash_bank_ledger VARCHAR(100)`,
    `ADD COLUMN tender_amount DECIMAL(12,2)`,
    `ADD COLUMN return_amount DECIMAL(12,2)`,
  ];
  for (const clause of receiptBookColumns) {
    try {
      await db.query(`ALTER TABLE fee_ledger_credits ${clause}`);
    } catch (err) {
      // Column might already exist
    }
  }
  try {
    await db.query(`ALTER TABLE fee_ledger_credits ADD UNIQUE KEY uniq_receipt_no (receipt_no)`);
  } catch (err) {
    // Index might already exist
  }

  // ─── Ensure payment_allocations table exists ────────────────────────────────
  await db.query(`
    CREATE TABLE IF NOT EXISTS payment_allocations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      credit_id INT NOT NULL,
      item_name VARCHAR(255) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_credit_id (credit_id),
      FOREIGN KEY (credit_id) REFERENCES fee_ledger_credits(id) ON DELETE CASCADE
    )
  `);

  // billing_month — which Nepali month (1-12) this allocation belongs to.
  // Only populated for advance/projected payments (months beyond the last
  // generated bill), so the ledger can show a proper "Item (Month)" charge
  // line for money collected ahead of billing. NULL for ordinary allocations
  // against already-billed/outstanding items.
  try {
    await db.query(`ALTER TABLE payment_allocations ADD COLUMN billing_month TINYINT NULL`);
  } catch (err) {
    // Column might already exist
  }

  // bill_upto — stores which month the receipt covers (e.g. "SHRAWAN-83")
  try {
    await db.query(`ALTER TABLE fee_ledger_credits ADD COLUMN bill_upto VARCHAR(100)`);
  } catch (err) {
    // Column might already exist
  }
};
ensureTable().catch(console.error);

const ALLOWED_PARTICULARS = ['Cash Receive', 'Bank Cheque', 'Online Pay', 'Discount', 'Fee Return'];

// Group/family bills and receipts are always issued in the name of the
// eldest family member studying at the school — never whichever sibling
// happens to be open in the ledger UI at the time. This resolves that
// authoritative elder for a given student's family + academic year.
//
// Preference order:
//   1. elder_student_id already recorded on this family's group bill(s)
//      for the year (the same id the bills themselves were generated
//      under, so payments line up with what was billed).
//   2. Fall back to computing it fresh from class rank, for families
//      that have members but no group bill generated yet this year.
async function resolveFamilyElderId(seedStudentId, academicYear) {
    const seedId = Number(seedStudentId);
    if (!seedId) return null;

    const { ids: familyIds } = await collectFamilyStudentIds([seedId]);
    const familyMemberIds = Array.from(new Set([seedId, ...familyIds].map(id => Number(id)).filter(Boolean)));
    if (familyMemberIds.length <= 1) return null;

    const [memberRows] = await db.query(
        `SELECT s.id, s.first_name, s.middle_name, s.last_name, c.name AS class_name
         FROM students s
         LEFT JOIN classes c ON c.id = s.class_id
         WHERE s.id IN (?)`,
        [familyMemberIds]
    );
    if (memberRows.length === 0) return null;
    const elder = selectElderMember(memberRows);
    return elder ? Number(elder.id) : null;
}

async function buildGroupBillLedgerSnapshot(studentId, familyMemberIds = [], academicYear) {
    const selectedStudentId = Number(studentId);
    const familyIds = Array.from(new Set([selectedStudentId, ...(familyMemberIds || [])].map(id => Number(id)).filter(Boolean)));

    const [bills] = await db.query(
        `SELECT sb.id, sb.bill_no, sb.billing_month, sb.bill_date, sb.due_date, sb.previous_balance, sb.current_fee, sb.discount_amount, sb.fine_amount, sb.net_payable, sb.student_id
         FROM student_bills sb
         WHERE sb.student_id IN (?) AND sb.academic_year = ?
         ORDER BY sb.billing_month ASC, sb.id ASC`,
        [familyIds, academicYear]
    );

    if (bills.length === 0) {
        return { bills: [], debits: [], mappedFeeItems: [], outstandingItems: [], currentMonth: await getCurrentMonthForYear(academicYear), hasGroupBills: false };
    }

    const [studentRow] = await db.query(`SELECT id, class_id FROM students WHERE id = ?`, [selectedStudentId]);
    const student = studentRow[0] || null;
    if (!student) return null;

    const billIds = bills.map(b => b.id);
    let debits = [];
    if (bills.length > 0) {
        const [billItems] = await db.query(
            `SELECT sbi.bill_id, sbi.amount, fi.fee_head_name, sbi.fee_item_id
             FROM student_bill_items sbi
             JOIN fee_items fi ON fi.id = sbi.fee_item_id
             WHERE sbi.bill_id IN (?)`,
            [billIds]
        );

        const itemsByBill = {};
        billItems.forEach(item => {
            if (!itemsByBill[item.bill_id]) itemsByBill[item.bill_id] = [];
            itemsByBill[item.bill_id].push(item);
        });

        bills.forEach(b => {
            const monthName = NEPALI_MONTHS[b.billing_month - 1] || 'Month ' + b.billing_month;
            const items = itemsByBill[b.id] || [];
            items.forEach(item => {
                debits.push({
                    id: `group-bill-item-${item.bill_id}-${item.fee_item_id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `${item.fee_head_name} (${monthName})`,
                    amount: Number(item.amount),
                    refNo: b.bill_no,
                    type: 'debit'
                });
            });
            if (Number(b.fine_amount) > 0) {
                debits.push({
                    id: `group-bill-fine-${b.id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `Fine Charge (${monthName})`,
                    amount: Number(b.fine_amount),
                    refNo: b.bill_no,
                    type: 'debit'
                });
            }
            if (Number(b.discount_amount) > 0) {
                debits.push({
                    id: `group-bill-discount-${b.id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `Discount (${monthName})`,
                    amount: Number(b.discount_amount),
                    refNo: b.bill_no,
                    type: 'credit'
                });
            }
        });
    }

    const [feeDebitRows] = await db.query(
        `SELECT fd.id, fd.fee_item_id, fd.amount, fd.discount_amount, fd.billing_month,
                fi.fee_head_name
         FROM fee_debits fd
         JOIN fee_items fi ON fi.id = fd.fee_item_id
         WHERE fd.student_id = ? AND fd.academic_year = ? AND fd.amount > 0
         ORDER BY fd.billing_month ASC, fd.id ASC`,
        [studentId, academicYear]
    );
    feeDebitRows.forEach(debit => {
        const monthName = NEPALI_MONTHS[Number(debit.billing_month) - 1] || `Month ${debit.billing_month}`;
        debits.push({
            id: `fee-debit-${debit.id}`,
            date: `${academicYear}-${String(debit.billing_month).padStart(2, '0')}-01`,
            billing_month: Number(debit.billing_month),
            particulars: `Debit: ${debit.fee_head_name} (${monthName})`,
            amount: Number(debit.amount),
            refNo: `DEBIT-${debit.id}`,
            type: 'debit'
        });
        if (Number(debit.discount_amount) > 0) {
            debits.push({
                id: `fee-debit-discount-${debit.id}`,
                date: `${academicYear}-${String(debit.billing_month).padStart(2, '0')}-01`,
                billing_month: Number(debit.billing_month),
                particulars: `Discount: ${debit.fee_head_name} (${monthName})`,
                amount: Number(debit.discount_amount),
                refNo: `DEBIT-${debit.id}`,
                type: 'credit'
            });
        }
    });

    const [mappedFeeItems] = await db.query(
        `SELECT DISTINCT fi.id, fi.fee_head_name AS name
         FROM class_fee_mappings cfm
         JOIN fee_items fi ON fi.id = cfm.fee_item_id
         WHERE cfm.class_id = ? AND cfm.academic_year_id = (SELECT id FROM academic_years WHERE year_name = ? LIMIT 1)
         ORDER BY fi.order_no ASC, fi.id ASC`,
        [student.class_id, academicYear]
    );

    const [billedRows] = await db.query(
        `SELECT fi.fee_head_name AS item_name, SUM(bi.net_amount) AS amount
         FROM student_bill_items bi
         JOIN fee_items fi ON bi.fee_item_id = fi.id
         JOIN student_bills b ON bi.bill_id = b.id
         WHERE b.id IN (?)
         GROUP BY fi.fee_head_name`,
        [billIds]
    );
    const [fineRows] = await db.query(
        `SELECT 'Fine' AS item_name, SUM(fine_amount) AS amount FROM student_bills WHERE id IN (?)`,
        [billIds]
    );
    const [allocatedRows] = await db.query(
        `SELECT a.item_name, SUM(a.amount) AS amount
         FROM payment_allocations a
         JOIN fee_ledger_credits c ON a.credit_id = c.id
         WHERE c.student_id IN (?)
         GROUP BY a.item_name`,
        [familyIds]
    );

    const outstandingMap = {};
    [...billedRows, ...fineRows].forEach(r => {
        if (r.amount > 0) outstandingMap[r.item_name] = (outstandingMap[r.item_name] || 0) + Number(r.amount);
    });
    allocatedRows.forEach(r => {
        if (outstandingMap[r.item_name]) {
            outstandingMap[r.item_name] -= Number(r.amount);
        }
    });

    const outstandingItems = Object.entries(outstandingMap)
        .filter(([_, amt]) => amt > 0.01)
        .map(([item_name, amount]) => ({ item_name, amount }));

    const currentMonth = await getCurrentMonthForYear(academicYear);

    return { bills, debits, mappedFeeItems, outstandingItems, currentMonth, hasGroupBills: true };
}

async function buildStudentLedgerSnapshot(studentId, academicYear, includeGroupBills = false) {
    const [[student]] = await db.query(`
      SELECT s.*, s.ledger_pana_no, c.name AS class_name, sec.name AS section_name, a.year_name AS academic_year_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN academic_years a ON a.id = c.academic_year_id
      WHERE s.id = ?
    `, [studentId]);

    if (!student) return null;
    if (student.photo) student.photo = `/uploads/students/${student.photo}`;

    let openingBalance = 0;
    try {
        const [[sum]] = await db.query(
            `SELECT COALESCE(SUM(opening_amount),0) AS total FROM student_opening_balances WHERE student_id = ?`,
            [studentId]
        );
        openingBalance = Number(sum.total) || 0;
    } catch (e) { /* table may not have rows yet — default 0 */ }

    let siblings = [];
    const [sibRows] = await db.query(`
      SELECT DISTINCT s.id, CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS name,
             s.registration_no, s.photo, c.name AS class_name, sec.name AS section_name
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.id != ? AND s.status = 'active'
        AND (
          s.id IN (
            SELECT sibling_student_id FROM student_siblings WHERE student_id = ? AND sibling_student_id IS NOT NULL
          )
          OR s.id IN (
            SELECT student_id FROM student_siblings WHERE sibling_student_id = ?
          )
        )
    `, [studentId, studentId, studentId]);
    siblings = sibRows.map(r => ({ ...r, photo: r.photo ? `/uploads/students/${r.photo}` : null }));

    const [credits] = await db.query(
        `SELECT id, entry_date AS date, particulars, amount, remarks, created_by,
                receipt_no, reference_no, cash_bank_ledger, tender_amount, return_amount,
                'credit' AS type
         FROM fee_ledger_credits
         WHERE student_id = ?
         ORDER BY entry_date ASC, id ASC`,
        [studentId]
    );

    const billQuery = `
        SELECT sb.id, sb.bill_no, sb.billing_month, sb.bill_date, sb.due_date, sb.previous_balance, sb.current_fee, sb.discount_amount, sb.fine_amount, sb.net_payable
        FROM student_bills sb
        WHERE (sb.student_id = ? ${includeGroupBills ? `OR EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = sb.id AND JSON_CONTAINS(gbg.group_member_ids, CAST(? AS CHAR)))` : ''})
          AND sb.academic_year = ?
          ${includeGroupBills ? '' : 'AND NOT EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = sb.id)'}
        ORDER BY sb.billing_month ASC, sb.id ASC
    `;
    const billParams = includeGroupBills ? [studentId, studentId, academicYear] : [studentId, academicYear];
    const [bills] = await db.query(billQuery, billParams);

    let debits = [];
    if (bills.length > 0) {
        const billIds = bills.map(b => b.id);
        const [billItems] = await db.query(
            `SELECT sbi.bill_id, sbi.amount, fi.fee_head_name, sbi.fee_item_id
             FROM student_bill_items sbi
             JOIN fee_items fi ON fi.id = sbi.fee_item_id
             WHERE sbi.bill_id IN (?) AND (sbi.student_id = ? OR (sbi.student_id IS NULL AND (SELECT student_id FROM student_bills WHERE id = sbi.bill_id) = ?))`,
            [billIds, studentId, studentId]
        );

        const itemsByBill = {};
        billItems.forEach(item => {
            if (!itemsByBill[item.bill_id]) itemsByBill[item.bill_id] = [];
            itemsByBill[item.bill_id].push(item);
        });

        const MONTH_NAMES = [
            'Baishakh', 'Jestha', 'Ashadh', 'Shrawan',
            'Bhadau', 'Ashwin', 'Kartik', 'Mangsir',
            'Poush', 'Magh', 'Falgun', 'Chaitra'
        ];

        bills.forEach(b => {
            const monthName = MONTH_NAMES[b.billing_month - 1] || 'Month ' + b.billing_month;
            const items = itemsByBill[b.id] || [];
            items.forEach(item => {
                debits.push({
                    id: `bill-item-${item.bill_id}-${item.fee_item_id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `${item.fee_head_name} (${monthName})`,
                    amount: Number(item.amount),
                    refNo: b.bill_no,
                    type: 'debit'
                });
            });
            if (Number(b.fine_amount) > 0) {
                debits.push({
                    id: `bill-fine-${b.id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `Fine Charge (${monthName})`,
                    amount: Number(b.fine_amount),
                    refNo: b.bill_no,
                    type: 'debit'
                });
            }
            if (Number(b.discount_amount) > 0) {
                debits.push({
                    id: `bill-discount-${b.id}`,
                    date: b.bill_date,
                    billing_month: b.billing_month,
                    particulars: `Discount (${monthName})`,
                    amount: Number(b.discount_amount),
                    refNo: b.bill_no,
                    type: 'credit'
                });
            }
        });
    }

    const billedMonthsSet = new Set(bills.map(b => Number(b.billing_month)));
    const [advanceAllocRows] = await db.query(
        `SELECT pa.id, pa.item_name, pa.amount, pa.billing_month, c.entry_date, c.id AS credit_id, c.receipt_no
         FROM payment_allocations pa
         JOIN fee_ledger_credits c ON pa.credit_id = c.id
         WHERE c.student_id = ? AND pa.billing_month IS NOT NULL`,
        [studentId]
    );
    advanceAllocRows
        .filter(a => !billedMonthsSet.has(Number(a.billing_month)))
        .forEach(a => {
            const monthName = NEPALI_MONTHS[a.billing_month - 1] || `Month ${a.billing_month}`;
            debits.push({
                id: `advance-alloc-${a.id}`,
                date: a.entry_date,
                billing_month: a.billing_month,
                particulars: `${a.item_name} (${monthName})`,
                amount: Number(a.amount),
                refNo: a.receipt_no || `ADV-${a.credit_id}`,
                receiptNo: a.receipt_no || `ADV-${a.credit_id}`,
                type: 'debit',
                isAdvance: true
            });
        });

    const [mappedFeeItems] = await db.query(
        `SELECT DISTINCT fi.id, fi.fee_head_name AS name
         FROM class_fee_mappings cfm
         JOIN fee_items fi ON fi.id = cfm.fee_item_id
         WHERE cfm.class_id = ? AND cfm.academic_year_id = (SELECT id FROM academic_years WHERE year_name = ? LIMIT 1)
         ORDER BY fi.order_no ASC, fi.id ASC`,
        [student.class_id, academicYear]
    );

    const [billedRows] = await db.query(
        `SELECT fi.fee_head_name AS item_name, SUM(bi.net_amount) AS amount
         FROM student_bill_items bi
         JOIN fee_items fi ON bi.fee_item_id = fi.id
         JOIN student_bills b ON bi.bill_id = b.id
         WHERE (bi.student_id = ? OR (bi.student_id IS NULL AND b.student_id = ?))
           ${includeGroupBills ? '' : 'AND NOT EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = b.id)'}
         GROUP BY fi.fee_head_name`,
        [studentId, studentId]
    );
    const [feeDebitTotals] = await db.query(
        `SELECT fi.fee_head_name AS item_name, SUM(fd.amount) AS amount
         FROM fee_debits fd
         JOIN fee_items fi ON fi.id = fd.fee_item_id
         WHERE fd.student_id = ? AND fd.academic_year = ?
         GROUP BY fi.fee_head_name`,
        [studentId, academicYear]
    );
    const [feeDebitDiscountTotals] = await db.query(
        `SELECT fi.fee_head_name AS item_name, SUM(fd.discount_amount) AS amount
         FROM fee_debits fd
         JOIN fee_items fi ON fi.id = fd.fee_item_id
         WHERE fd.student_id = ? AND fd.academic_year = ? AND fd.discount_amount > 0
         GROUP BY fi.fee_head_name`,
        [studentId, academicYear]
    );
    const [fineRows] = await db.query(
        `SELECT 'Fine' AS item_name, SUM(sb.fine_amount) AS amount
         FROM student_bills sb
         WHERE sb.student_id = ?
           ${includeGroupBills ? '' : 'AND NOT EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = sb.id)'}`,
        [studentId]
    );
    const [openingRows] = await db.query(
        `SELECT 'Opening Balance' AS item_name, SUM(opening_amount) AS amount FROM student_opening_balances WHERE student_id = ?`,
        [studentId]
    );
    const [allocatedRows] = await db.query(
        `SELECT a.item_name, SUM(a.amount) AS amount
         FROM payment_allocations a
         JOIN fee_ledger_credits c ON a.credit_id = c.id
         WHERE c.student_id = ?
         GROUP BY a.item_name`,
        [studentId]
    );

    const outstandingMap = {};
    [...billedRows, ...feeDebitTotals, ...fineRows, ...openingRows].forEach(r => {
        if (r.amount > 0) outstandingMap[r.item_name] = (outstandingMap[r.item_name] || 0) + Number(r.amount);
    });
    feeDebitDiscountTotals.forEach(r => {
        if (outstandingMap[r.item_name]) outstandingMap[r.item_name] -= Number(r.amount);
    });
    allocatedRows.forEach(r => {
        if (outstandingMap[r.item_name]) {
            outstandingMap[r.item_name] -= Number(r.amount);
        }
    });

    const outstandingItems = Object.entries(outstandingMap)
        .filter(([_, amt]) => amt > 0.01)
        .map(([item_name, amount]) => ({ item_name, amount }));

    const currentMonth = await getCurrentMonthForYear(academicYear);

    return { student, openingBalance, siblings, credits, debits, mappedFeeItems, outstandingItems, bills, currentMonth };
}

// ─── Helper to sync fee_student_fines status based on payment_allocations ───
const syncStudentFineStatuses = async (studentId) => {
    if (!studentId) return;
    try {
        // Total amount allocated to 'Fine' / 'fine' items for this student
        const [[allocRes]] = await db.query(
            `SELECT COALESCE(SUM(pa.amount), 0) AS total_fine_paid
             FROM payment_allocations pa
             JOIN fee_ledger_credits c ON pa.credit_id = c.id
             WHERE c.student_id = ? AND (LOWER(pa.item_name) LIKE '%fine%')`,
            [studentId]
        );
        let totalPaid = Number(allocRes.total_fine_paid || 0);

        // Fetch non-waived fines for this student in order
        const [fines] = await db.query(
            `SELECT id, amount, status FROM fee_student_fines
             WHERE student_id = ? AND status != 'waived'
             ORDER BY applied_date ASC, id ASC`,
            [studentId]
        );

        for (const f of fines) {
            const fineAmt = Number(f.amount);
            if (totalPaid >= fineAmt - 0.01) {
                if (f.status !== 'paid') {
                    await db.query(`UPDATE fee_student_fines SET status = 'paid' WHERE id = ?`, [f.id]);
                }
                totalPaid -= fineAmt;
            } else {
                if (f.status !== 'unpaid') {
                    await db.query(`UPDATE fee_student_fines SET status = 'unpaid' WHERE id = ?`, [f.id]);
                }
            }
        }
    } catch (err) {
        console.error('[fee-ledger] syncStudentFineStatuses error:', err);
    }
};

// ─── GET /api/fee-ledger ───────────────────────────────────────────────────
router.get('/', (req, res) => {
    return res.status(400).json({ error: 'Student ID is required to fetch ledger data.' });
});

// ─── GET /api/fee-ledger/search?q=xxx ───────────────────────────────────────
router.get('/search', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        const showLeft = req.query.showLeft === 'true';

        let whereClause = showLeft ? "s.status IN ('active', 'left')" : "s.status = 'active'";
        let params = [];

        if (q) {
            whereClause += ` AND (
                CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) LIKE ?
                OR s.registration_no LIKE ?
                OR s.father_name LIKE ?
                OR c.name LIKE ?
                OR sec.name LIKE ?
            )`;
            const like = `%${q}%`;
            params.push(like, like, like, like, like);
        }

        const [rows] = await db.query(`
      SELECT s.id, CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS name,
             s.registration_no, s.photo, s.status, s.ledger_pana_no,
             c.name AS class_name, sec.name AS section_name,
             s.father_name, s.perm_address,
             (SELECT father_contact FROM students WHERE id = s.id) AS father_contact,
             (SELECT guardian_contact FROM students WHERE id = s.id) AS guardian_contact,
             (SELECT contact_no FROM students WHERE id = s.id) AS contact_no
      FROM students s
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE ${whereClause}
      ORDER BY s.id DESC
      LIMIT 20
    `, params);

        res.json(rows.map(r => ({ ...r, photo: r.photo ? `/uploads/students/${r.photo}` : null })));
    } catch (err) {
        console.error('[fee-ledger] search error:', err);
        res.status(500).json({ error: 'Failed to search students' });
    }
});

// ─── GET /api/fee-ledger/next-receipt-no?academic_year=2083 ─────────────────
// Receipt numbers are sequential per fiscal (academic) year, formatted as
// "<year>-00001", "<year>-00005", etc. This is read-only/display-only on the
// client — the number is only reserved once the payment actually saves, so a
// browser refresh without saving does not burn a number.
router.get('/next-receipt-no', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const year = req.query.academic_year || '2083';
        const prefixFromReq = req.query.prefix;
        const prefix = prefixFromReq ? prefixFromReq : `${year}-`;

        // Only count real "Cash Receive" receipts, not the "-DISC" companion
        // rows written alongside a discount, so numbering stays a clean
        // per-receipt sequence.
        const [rows] = await db.query(
            `SELECT receipt_no FROM fee_ledger_credits
             WHERE receipt_no LIKE ? AND receipt_no NOT LIKE '%-DISC'`,
            [`${prefix}%`]
        );

        let maxSeq = 0;
        rows.forEach(r => {
            const numPart = parseInt(String(r.receipt_no).slice(prefix.length), 10);
            if (!isNaN(numPart) && numPart > maxSeq) maxSeq = numPart;
        });

        const nextSeq = maxSeq + 1;
        res.json({ receipt_no: `${prefix}${String(nextSeq).padStart(5, '0')}` });
    } catch (err) {
        console.error('[fee-ledger] next-receipt-no error:', err);
        res.status(500).json({ error: 'Failed to generate next receipt number' });
    }
});

// ─── GET /api/fee-ledger/all-receipts ───────────────────────────────────────
router.get('/all-receipts', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
  try {
    const [credits] = await db.query(
      `SELECT c.id, c.student_id, c.entry_date AS date, c.particulars, c.amount,
              c.remarks, c.created_by, c.receipt_no, c.reference_no,
              c.cash_bank_ledger, c.tender_amount, c.return_amount, c.bill_upto,
              CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS student_name,
              s.registration_no, s.ledger_pana_no,
              cl.name AS class_name, sec.name AS section_name
       FROM fee_ledger_credits c
       JOIN students s ON s.id = c.student_id
       LEFT JOIN classes cl ON cl.id = s.class_id
       LEFT JOIN sections sec ON sec.id = s.section_id
       ORDER BY c.entry_date ASC, c.id ASC`
    );
        if (credits.length) {
            const [allocations] = await db.query(
                `SELECT credit_id, item_name, amount, billing_month
                 FROM payment_allocations
                 WHERE credit_id IN (?)
                 ORDER BY id ASC`,
                [credits.map(credit => credit.id)]
            );
            const allocationsByCredit = {};
            allocations.forEach(allocation => {
                if (!allocationsByCredit[allocation.credit_id]) allocationsByCredit[allocation.credit_id] = [];
                allocationsByCredit[allocation.credit_id].push({
                    item_name: allocation.item_name,
                    amount: Number(allocation.amount),
                    billing_month: allocation.billing_month
                });
            });
            credits.forEach(credit => { credit.allocations = allocationsByCredit[credit.id] || []; });
        }
        res.json(credits);
  } catch (err) {
    console.error('[fee-ledger] all-receipts error:', err);
    res.status(500).json({ error: 'Failed to fetch all receipt records' });
  }
});
// ─── GET /api/fee-ledger/receipt-consistency ───────────────────────────────────────
router.get('/receipt-consistency', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        // 1️⃣ Fetch all credit rows (excluding discount rows) – this is the raw receipt record view.
        const [credits] = await db.query(
            `SELECT c.id, c.student_id, c.entry_date AS date, c.particulars, c.amount,
                    c.receipt_no, c.reference_no, c.cash_bank_ledger, c.tender_amount,
                    c.return_amount, c.bill_upto,
                    CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS student_name,
                    s.registration_no, cl.name AS class_name, sec.name AS section_name
             FROM fee_ledger_credits c
             JOIN students s ON s.id = c.student_id
             LEFT JOIN classes cl ON cl.id = s.class_id
             LEFT JOIN sections sec ON sec.id = s.section_id
             WHERE c.particulars <> 'Discount'
             ORDER BY c.entry_date ASC, c.id ASC`
        );

        // 2️⃣ Build a map of receipt_no → total amount (summing all rows belonging to the same receipt).
        const individualMap = {};
        credits.forEach(c => {
            const key = c.receipt_no || `NO_RECEIPT_${c.id}`;
            if (!individualMap[key]) individualMap[key] = { total: 0, rows: [] };
            individualMap[key].total += Number(c.amount);
            individualMap[key].rows.push(c);
        });

        // 3️⃣ Compute grouped receipts – the UI groups a discount row with its sibling payment row using the base receipt_no.
        const groupedMap = {};
        credits.forEach(c => {
            // Use base receipt number (strip "-DISC" if present). Discount rows are excluded already, but keep logic generic.
            const baseNo = (c.receipt_no || '').replace(/-DISC$/i, '');
            const key = baseNo || `NO_RECEIPT_${c.id}`;
            if (!groupedMap[key]) groupedMap[key] = { total: 0, rows: [] };
            groupedMap[key].total += Number(c.amount);
            groupedMap[key].rows.push(c);
        });

        // 4️⃣ Compare the two sets.
        const mismatched = [];
        const allKeys = new Set([...Object.keys(individualMap), ...Object.keys(groupedMap)]);
        let totalIndividual = 0,
            totalGrouped = 0;
        allKeys.forEach(k => {
            const ind = individualMap[k] ? individualMap[k].total : 0;
            const grp = groupedMap[k] ? groupedMap[k].total : 0;
            totalIndividual += ind;
            totalGrouped += grp;
            if (Math.abs(ind - grp) > 0.01) { // allow minor rounding diff
                mismatched.push({ receipt_no: k, individual_total: ind, grouped_total: grp });
            }
        });

        res.json({
            individual_count: Object.keys(individualMap).length,
            grouped_count: Object.keys(groupedMap).length,
            total_individual_amount: totalIndividual,
            total_grouped_amount: totalGrouped,
            mismatched_receipts: mismatched
        });
    } catch (err) {
        console.error('[fee-ledger] receipt-consistency error:', err);
        res.status(500).json({ error: 'Failed to evaluate receipt consistency' });
    }
});

// Existing /all-receipts endpoint follows unchanged.

// ─── GET /api/fee-ledger/reports/collection-summary ─────────────────────────
// Daily cash/bank collection totals, grouped by date and by the accountant
// who took the payment (created_by is stored as a plain display-name string,
// not a FK, since that's what fee_ledger_credits already records).
router.get('/reports/collection-summary', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const { date_from, date_to, created_by } = req.query;

        const conditions = [];
        const params = [];
        if (date_from) { conditions.push('entry_date >= ?'); params.push(date_from); }
        if (date_to) { conditions.push('entry_date <= ?'); params.push(date_to); }
        if (created_by) { conditions.push('created_by = ?'); params.push(created_by); }
        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const [rows] = await db.query(
            `SELECT
                entry_date AS date,
                created_by,
                SUM(CASE WHEN particulars <> 'Discount' AND (cash_bank_ledger = 'BANK') THEN amount ELSE 0 END) AS bank_total,
                SUM(CASE WHEN particulars <> 'Discount' AND (cash_bank_ledger IS NULL OR cash_bank_ledger <> 'BANK') THEN amount ELSE 0 END) AS cash_total,
                SUM(CASE WHEN particulars = 'Discount' THEN amount ELSE 0 END) AS discount_total,
                COUNT(DISTINCT REPLACE(receipt_no, '-DISC', '')) AS receipt_count
             FROM fee_ledger_credits
             ${whereClause}
             GROUP BY entry_date, created_by
             ORDER BY entry_date DESC, created_by ASC`,
            params
        );

        res.json(rows);
    } catch (err) {
        console.error('[fee-ledger] collection-summary error:', err);
        res.status(500).json({ error: 'Failed to load collection summary' });
    }
});

// ─── GET /api/fee-ledger/:studentId/projected-dues?academic_year=&upto_month= ──
// When a parent wants to pay beyond the last month a bill was actually
// generated for (e.g. bills only exist up to Jestha but they select Ashadh),
// this computes what WOULD be owed for the in-between, not-yet-billed months
// — monthly fees, exam fees, any other Fee Item/Fee Mapping charges — reusing
// the same waterfall as real bill generation. Nothing is written to the
// database; it's a pure projection so Collect Payment can show/accept it,
// including partial payment against it.
router.get('/:studentId/projected-dues', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), async (req, res) => {
    try {
        const { studentId } = req.params;
        const academicYear = req.query.academic_year || '2083';
        const uptoMonth = Number(req.query.upto_month);
        const isFamilyFlow = req.query.flow === 'family';

        if (!uptoMonth || uptoMonth < 1 || uptoMonth > 12) {
            return res.status(400).json({ error: 'A valid upto_month (1-12) is required.' });
        }

        const familyMemberIds = [];
        if (isFamilyFlow) {
            const { ids: familyIds } = await collectFamilyStudentIds([studentId]);
            const ids = Array.from(new Set([studentId, ...familyIds].map(id => Number(id)).filter(Boolean)));
            familyMemberIds.push(...ids);
        } else {
            familyMemberIds.push(Number(studentId));
        }

        // Latest month a real bill already exists for the selected view scope.
        // Family flow (Group Receipt Book) only considers group-generated bills;
        // individual flow only considers individually-generated bills.
        const groupBillFilter = isFamilyFlow
            ? 'AND EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = sb.id)'
            : 'AND NOT EXISTS (SELECT 1 FROM group_bill_generations gbg WHERE gbg.bill_id = sb.id)';
        const [[lastBillRow]] = await db.query(
            `SELECT COALESCE(MAX(sb.billing_month), 0) AS last_billed_month
             FROM student_bills sb
             WHERE sb.student_id IN (?) AND sb.academic_year = ?
               ${groupBillFilter}`,
            [familyMemberIds, academicYear]
        );
        const lastBilledMonth = Number(lastBillRow?.last_billed_month || 0);

        const currentMonth = await getCurrentMonthForYear(academicYear);
        const isAdvancePayment = currentMonth != null && uptoMonth > currentMonth;

        if (uptoMonth <= lastBilledMonth) {
            return res.json({ lastBilledMonth, uptoMonth, items: [], itemsByMonth: [], total: 0, months: [], currentMonth, isAdvancePayment: false });
        }

        const perMonthItems = [];
        const monthsBreakdown = [];

        // In family mode, also track per-member breakdowns for the UI
        const perMemberData = {}; // { studentId: { name, class_name, itemsByMonth: [] } }
        if (isFamilyFlow && familyMemberIds.length > 0) {
            const [memberRows] = await db.query(
                `SELECT s.id, CONCAT(s.first_name, ' ', COALESCE(s.last_name,'')) AS name, c.name AS class_name, sec.name AS section_name
                 FROM students s
                 LEFT JOIN classes c ON c.id = s.class_id
                 LEFT JOIN sections sec ON sec.id = s.section_id
                 WHERE s.id IN (?)`,
                [familyMemberIds]
            );
            memberRows.forEach(r => {
                perMemberData[r.id] = { name: r.name?.trim(), class_name: r.class_name, section_name: r.section_name, itemsByMonth: [] };
            });
        }

        for (let m = lastBilledMonth + 1; m <= uptoMonth; m++) {
            const monthItemMap = {};
            const monthWarnings = [];

            for (const familyMemberId of familyMemberIds) {
                let feeData;
                try {
                    feeData = await calculateStudentFee(familyMemberId, academicYear, m);
                } catch (calcErr) {
                    console.error('[fee-ledger] calculateStudentFee error for member', familyMemberId, 'month', m, calcErr);
                    continue;
                }
                if (feeData && feeData.error) continue;

                const isFuture = currentMonth != null && m > currentMonth;
                const memberItems = [];

                if (feeData && Array.isArray(feeData.items)) {
                    feeData.items
                        .filter(i => i.code === 'FEE' || i.code === 'DISC' || i.code === 'WAIVER' || i.code === 'FINE')
                        .forEach(i => {
                            const name = i.code === 'FINE' ? 'Fine' : i.description;
                            const amount = Number(i.amount || 0);
                            monthItemMap[name] = (monthItemMap[name] || 0) + amount;
                            if (isFamilyFlow && amount > 0.001) {
                                memberItems.push({ item_name: name, amount: Math.round(amount * 100) / 100 });
                            }
                        });
                }

                // Attach to per-member breakdown safely
                if (isFamilyFlow && perMemberData[familyMemberId] && memberItems.length > 0) {
                    if (!Array.isArray(perMemberData[familyMemberId].itemsByMonth)) {
                        perMemberData[familyMemberId].itemsByMonth = [];
                    }
                    perMemberData[familyMemberId].itemsByMonth.push({
                        month: m,
                        month_name: NEPALI_MONTHS[m - 1],
                        isFuture,
                        items: memberItems
                    });
                }

                if (feeData && Array.isArray(feeData.warnings) && feeData.warnings.length > 0) {
                    feeData.warnings.forEach(w => {
                        if (!monthWarnings.includes(w)) monthWarnings.push(w);
                    });
                }
            }

            const isFuture = currentMonth != null && m > currentMonth;

            Object.entries(monthItemMap)
                .filter(([, amt]) => amt > 0.001)
                .forEach(([item_name, amount]) => {
                    perMonthItems.push({
                        item_name,
                        month: m,
                        month_name: NEPALI_MONTHS[m - 1],
                        amount: Math.round(amount * 100) / 100,
                        isFuture,
                    });
                });

            monthsBreakdown.push({
                month: m,
                month_name: NEPALI_MONTHS[m - 1],
                current_fee: 0,
                fine_total: 0,
                warnings: monthWarnings,
                isFuture,
            });
        }

        const total = perMonthItems.reduce((s, i) => s + i.amount, 0);
        const summedMap = {};
        perMonthItems.forEach(i => { summedMap[i.item_name] = (summedMap[i.item_name] || 0) + i.amount; });
        const items = Object.entries(summedMap).map(([item_name, amount]) => ({ item_name, amount: Math.round(amount * 100) / 100 }));

        // Build byMember array (only for family flow, only members with items)
        const byMember = isFamilyFlow
            ? familyMemberIds
                .filter(id => perMemberData[id] && perMemberData[id].itemsByMonth.length > 0)
                .map(id => ({ studentId: id, ...perMemberData[id] }))
            : [];

        res.json({ lastBilledMonth, uptoMonth, items, itemsByMonth: perMonthItems, total, months: monthsBreakdown, currentMonth, isAdvancePayment, byMember });
    } catch (err) {
        console.error('[fee-ledger] projected-dues error:', err);
        res.status(500).json({ error: 'Failed to calculate projected dues' });
    }
});

// ─── GET /api/fee-ledger/:studentId ─────────────────────────────────────────
router.get('/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), async (req, res) => {
    try {
        const { studentId } = req.params;
        const academicYear = req.query.academic_year || '2083';
        const workflowMode = req.query.flow === 'family' ? 'family' : null;

        // Sync fine statuses first
        await syncStudentFineStatuses(studentId);

        const snapshot = await buildStudentLedgerSnapshot(studentId, academicYear);
        if (!snapshot) return res.status(404).json({ error: 'Student not found' });

        // Which ledger view this is — single/per-student Receipt Book vs.
        // Group Receipt Book — is decided ENTIRELY by which page made the
        // request (flow=family, sent only by the Group Receipt Book UI).
        // It must never be inferred from a global config flag: doing so
        // meant that once group billing was enabled anywhere in the
        // school, every single student's Receipt Book silently turned
        // into the Group Receipt Book, regardless of which tab was open.
        const familyMode = workflowMode === 'family';
        let familyContext = null;

        if (familyMode) {
            const { ids: familyIds } = await collectFamilyStudentIds([studentId]);
            const familyMemberIds = Array.from(new Set([studentId, ...familyIds].map(id => Number(id)).filter(Boolean)));
            const familyMemberSnapshots = [];
            for (const familyStudentId of familyMemberIds) {
                const memberSnapshot = await buildStudentLedgerSnapshot(familyStudentId, academicYear, true);
                if (memberSnapshot) familyMemberSnapshots.push(memberSnapshot);
            }

            const groupBillSnapshot = await buildGroupBillLedgerSnapshot(studentId, familyMemberIds, academicYear);
            if (groupBillSnapshot) {
                snapshot.bills = groupBillSnapshot.bills || [];
                snapshot.debits = groupBillSnapshot.debits || [];
                snapshot.outstandingItems = groupBillSnapshot.outstandingItems || [];
                snapshot.mappedFeeItems = groupBillSnapshot.mappedFeeItems || [];
                snapshot.currentMonth = groupBillSnapshot.currentMonth ?? snapshot.currentMonth;
            }

            // `aggregatedOutstandingItems` is a sum of each member's own
            // INDIVIDUAL dues — i.e. bills generated via Generate Due, per
            // student. It is informational only (shown as "Family
            // Outstanding" in the Fee Details popup, via familyContext
            // below). It must NEVER be assigned to `snapshot.outstandingItems`,
            // because that field drives what "COLLECT GROUP PAYMENT"
            // actually collects — which must stay scoped to the
            // group-generated bill set from `groupBillSnapshot` (assigned
            // above). Mixing the two is what caused the Group Receipt Book
            // and the regular Receipt Book to show identical figures.
            const aggregateOutstandingMap = {};
            familyMemberSnapshots.forEach(member => {
                (member.outstandingItems || []).forEach(item => {
                    aggregateOutstandingMap[item.item_name] = (aggregateOutstandingMap[item.item_name] || 0) + Number(item.amount || 0);
                });
            });
            const aggregatedOutstandingItems = Object.entries(aggregateOutstandingMap)
                .filter(([_, amt]) => amt > 0.01)
                .map(([item_name, amount]) => ({ item_name, amount }));

            const familyMembers = familyMemberSnapshots.map(member => {
                const totalOutstanding = (member.outstandingItems || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
                const totalPaidTillDate = (member.credits || []).reduce((sum, credit) => sum + Number(credit.amount || 0), 0);
                const familyBillCount = Array.isArray(snapshot.bills) ? snapshot.bills.length : 0;
                const memberDebits = Array.isArray(member.debits) ? member.debits : [];
                const fineCharges = memberDebits.filter(d => d.type === 'debit' && /fine/i.test(d.particulars || ''));
                return {
                    student: member.student,
                    outstandingItems: member.outstandingItems || [],
                    bills: member.bills || [],
                    mappedFeeItems: member.mappedFeeItems || [],
                    openingBalance: Number(member.openingBalance || 0),
                    debits: memberDebits,
                    credits: member.credits || [],
                    currentMonth: member.currentMonth,
                    fineCharges,
                    totalOutstanding,
                    totalPaidTillDate,
                    receiptCount: (member.credits || []).length,
                    billCount: familyBillCount,
                };
            });

            const elderStudentId = await resolveFamilyElderId(studentId, academicYear);
            const elderSnapshot = elderStudentId ? await buildStudentLedgerSnapshot(elderStudentId, academicYear, true) : null;
            const elderCredits = elderSnapshot?.credits || [];
            const groupReceipts = elderCredits.filter(credit => credit.particulars === 'Cash Receive');

            familyMembers.forEach(member => {
                member.isElder = elderStudentId != null && Number(member.student?.id) === Number(elderStudentId);
            });

            familyContext = {
                enabled: true,
                elderStudentId,
                elderStudent: elderSnapshot?.student || null,
                familyMembers,
                cashReceipts: groupReceipts,
                groupReceipts,
                summary: {
                    totalOutstandingAll: familyMembers.reduce((sum, member) => sum + Number(member.totalOutstanding || 0), 0),
                    totalPaidTillDate: familyMembers.reduce((sum, member) => sum + Number(member.totalPaidTillDate || 0), 0),
                    totalBillsGenerated: Array.isArray(snapshot.bills) ? snapshot.bills.length : 0,
                    totalReceiptsIssued: groupReceipts.length,
                    outstandingItems: aggregatedOutstandingItems,
                    groupBills: snapshot.bills,
                }
            };

            snapshot.familyMembers = familyMembers;
            snapshot.groupBills = snapshot.bills;
            snapshot.elderStudentId = elderStudentId;
        } else {
            try {
                const [[configRow]] = await db.query(`SELECT config_json FROM bill_setup_config LIMIT 1`);
                const billConfig = configRow ? JSON.parse(configRow.config_json || '{}') : {};
                if (billConfig.enable_group_bill_generation) {
                    const { ids: familyIds } = await collectFamilyStudentIds([studentId]);
                    if (familyIds && familyIds.length > 1) {
                        snapshot.restricted_family_account = true;
                    }
                }
            } catch (cfgErr) {
                // If config can't be read, skip the restriction check
            }
        }

        res.json({
            ...snapshot,
            familyContext,
            familyMode,
        });
    } catch (err) {
        console.error('[fee-ledger] get error:', err);
        res.status(500).json({ error: 'Failed to fetch ledger' });
    }
});

// ─── POST /api/fee-ledger/:studentId/receipt ────────────────────────────────
router.post('/:studentId/receipt', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(receiptPostSchema, 'body'), async (req, res) => {
    const {
        studentId: rawStudentId,
        discountAllocations = [],
        receiveAllocations = [],
        entry_date,
        remarks,
        reference_no,
        cash_bank_ledger,
        tender_amount,
        return_amount,
        academic_year,
        receipt_no,
    } = req.body;
    const year = academic_year || '2083';

    if (!entry_date || !Array.isArray(discountAllocations) || !Array.isArray(receiveAllocations)) {
        return res.status(400).json({ error: 'entry_date and receipt allocation arrays are required.' });
    }

    const discountTotal = discountAllocations.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    const receiveTotal = receiveAllocations.reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
    if (discountTotal <= 0 && receiveTotal <= 0) {
        return res.status(400).json({ error: 'Payment or discount must be greater than 0.' });
    }

    let studentId = rawStudentId;
    if (req.query.flow === 'family') {
        const elderId = await resolveFamilyElderId(rawStudentId, year);
        if (elderId) studentId = String(elderId);
    }

    const conn = await db.getConnection();
    let receiptLockAcquired = false;
    try {
        const [[configRow]] = await conn.query('SELECT config_json FROM bill_setup_config LIMIT 1');
        let receiptConfig = {};
        try { receiptConfig = JSON.parse(configRow?.config_json || '{}'); } catch { receiptConfig = {}; }
        const isManualNumbering = receiptConfig.numbering_method === 'Manual';
        let baseReceiptNo = receipt_no;
        if (!isManualNumbering) {
            const lockName = `fee_receipt_number_${year}`;
            const [[lockResult]] = await conn.query('SELECT GET_LOCK(?, 5) AS acquired', [lockName]);
            receiptLockAcquired = Number(lockResult?.acquired) === 1;
            if (!receiptLockAcquired) throw new Error('Could not reserve a receipt number. Please try again.');
            const prefix = receiptConfig.numbering_method === 'Prefix + Auto Number' && receiptConfig.prefix
                ? receiptConfig.prefix
                : `${year}-`;
            const [existingNumbers] = await conn.query(
                `SELECT receipt_no FROM fee_ledger_credits WHERE receipt_no LIKE ? AND receipt_no NOT LIKE '%-DISC'`,
                [`${prefix}%`]
            );
            const requestedTaken = baseReceiptNo && existingNumbers.some(row => row.receipt_no === baseReceiptNo);
            if (!baseReceiptNo || requestedTaken) {
                const maxSeq = existingNumbers.reduce((max, row) => {
                    const sequence = Number.parseInt(String(row.receipt_no).slice(prefix.length), 10);
                    return Number.isNaN(sequence) ? max : Math.max(max, sequence);
                }, Number(receiptConfig.start_no) || 0);
                const padWidth = Math.max(0, Number(receiptConfig.numerical_pad_width) || 5);
                baseReceiptNo = `${prefix}${String(maxSeq + 1).padStart(padWidth, '0')}`;
            }
        }
        await conn.beginTransaction();
        const rows = [];
        const createdBy = req.user?.displayName || req.user?.username || 'System';
        baseReceiptNo = baseReceiptNo || `RCPT-${year}-${Date.now()}`;

        const insertCredit = async (particulars, amount, allocations, rowReceiptNo, ledger, tender, returned) => {
            const [result] = await conn.query(
                `INSERT INTO fee_ledger_credits
                    (student_id, entry_date, particulars, amount, remarks, created_by,
                     receipt_no, reference_no, cash_bank_ledger, tender_amount, return_amount, bill_upto)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [studentId, entry_date, particulars, amount, remarks || null, createdBy,
                    rowReceiptNo, reference_no || null, ledger || null,
                    tender != null && tender !== '' ? Number(tender) : null,
                    returned != null && returned !== '' ? Number(returned) : null,
                    req.body.bill_upto || req.body.paidUptoMonth || null]
            );
            for (const allocation of allocations) {
                const allocationAmount = Math.max(0, Number(allocation.amount) || 0);
                if (!allocation.item_name || allocationAmount <= 0) continue;
                await conn.query(
                    `INSERT INTO payment_allocations (credit_id, item_name, amount, billing_month) VALUES (?, ?, ?, ?)`,
                    [result.insertId, allocation.item_name, allocationAmount,
                        allocation.billing_month != null && allocation.billing_month !== '' ? Number(allocation.billing_month) : null]
                );
            }
            rows.push({ id: result.insertId, particulars, amount, receipt_no: rowReceiptNo });
        };

        if (discountTotal > 0) await insertCredit('Discount', discountTotal, discountAllocations, `${baseReceiptNo}-DISC`, '', 0, 0);
        if (receiveTotal > 0) await insertCredit('Cash Receive', receiveTotal, receiveAllocations, baseReceiptNo, cash_bank_ledger || 'CASH', tender_amount, return_amount);

        // Double-Entry Journal Posting for Receipt Collection
        const creditRecordId = rows[rows.length - 1]?.id;
        if (creditRecordId) {
          await postReceiptJournal(conn, {
            creditId: creditRecordId,
            receiptNo: baseReceiptNo,
            studentId,
            academicYear: year,
            entryDate: entry_date,
            receiveTotal,
            discountTotal,
            cashBankLedger: cash_bank_ledger || 'CASH',
            remarks: remarks || '',
            createdBy
          });
        }

        await conn.commit();
        await syncStudentFineStatuses(studentId);
        res.json({ id: rows[rows.length - 1].id, student_id: studentId, receipt_no: baseReceiptNo, rows, type: 'credit', saved: true });
    } catch (err) {
        await conn.rollback();
        console.error('[fee-ledger] save receipt error:', err);
        res.status(500).json({ error: 'Failed to save receipt.' });
    } finally {
        if (receiptLockAcquired) {
            try { await conn.query('SELECT RELEASE_LOCK(?)', [`fee_receipt_number_${year}`]); } catch { /* connection release will clear the lock */ }
        }
        conn.release();
    }
});

// ─── POST /api/fee-ledger/:studentId/credits ────────────────────────────────
router.post('/:studentId/credits', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(creditsPostSchema, 'body'), async (req, res) => {
    try {
        const { studentId: rawStudentId } = req.params;
        const {
            particulars, amount, entry_date, remarks,
            reference_no, cash_bank_ledger, tender_amount, return_amount, academic_year,
        } = req.body;
        const year = academic_year || '2083';

        // Group/family payments must always be recorded — and later printed
        // — against the eldest family member, regardless of which sibling's
        // ledger happened to be open when the payment was taken. Without
        // this, outstanding balances and receipts end up split across
        // whichever student was active at the time.
        let studentId = rawStudentId;
        if (req.query.flow === 'family') {
            const elderId = await resolveFamilyElderId(rawStudentId, year);
            if (elderId) studentId = String(elderId);
        }

        // Fetch active fee item names to validate particulars
        const [feeItemRows] = await db.query('SELECT fee_head_name FROM fee_items WHERE is_active = 1');
        const validParticulars = [...ALLOWED_PARTICULARS, ...feeItemRows.map(r => r.fee_head_name)];

        if (!validParticulars.includes(particulars)) {
            return res.status(400).json({ error: 'Invalid particulars' });
        }
        const amt = Number(amount);
        if (!amt || amt <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        const createdBy = req.user?.displayName || req.user?.username || 'System';

        let resultId;
        let receiptNo;
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [result] = await conn.query(
                `INSERT INTO fee_ledger_credits
                    (student_id, entry_date, particulars, amount, remarks, created_by,
                     reference_no, cash_bank_ledger, tender_amount, return_amount, bill_upto)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    studentId, entry_date, particulars, amt, remarks || null, createdBy,
                    reference_no || null, cash_bank_ledger || null,
                    tender_amount != null && tender_amount !== '' ? Number(tender_amount) : null,
                    return_amount != null && return_amount !== '' ? Number(return_amount) : null,
                    req.body.bill_upto || req.body.paidUptoMonth || null,
                ]
            );
            resultId = result.insertId;

            let manualReceipt = req.body.receipt_no;
            // Receipt No. is derived from the row's own id if not provided
            receiptNo = manualReceipt || `RCPT-${year}-${String(resultId).padStart(6, '0')}`;
            await conn.query(`UPDATE fee_ledger_credits SET receipt_no = ? WHERE id = ?`, [receiptNo, resultId]);

            // Save Allocations if provided
            const allocations = req.body.allocations || [];
            for (const alloc of allocations) {
                if (Number(alloc.amount) > 0) {
                    const billingMonth = alloc.billing_month != null && alloc.billing_month !== ''
                        ? Number(alloc.billing_month)
                        : null;
                    await conn.query(
                        `INSERT INTO payment_allocations (credit_id, item_name, amount, billing_month) VALUES (?, ?, ?, ?)`,
                        [resultId, alloc.item_name, Number(alloc.amount), billingMonth]
                    );
                }
            }
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }

        // Sync fine status
        await syncStudentFineStatuses(studentId);

        res.json({
            id: resultId, student_id: studentId, date: entry_date, particulars, amount: amt, remarks,
            created_by: createdBy, receipt_no: receiptNo, reference_no: reference_no || null,
            cash_bank_ledger: cash_bank_ledger || null,
            tender_amount: tender_amount || null, return_amount: return_amount || null,
            bill_upto: req.body.bill_upto || req.body.paidUptoMonth || null,
            type: 'credit', saved: true,
        });
    } catch (err) {
        console.error('[fee-ledger] save credit error:', err);
        res.status(500).json({ error: 'Failed to save credit entry' });
    }
});

// ─── PUT /api/fee-ledger/:studentId/credits/:creditId ───────────────────────
router.put('/:studentId/credits/:creditId', requireRole('admin', 'coordinator', 'accountant'), validate(creditsPutSchema, 'body'), async (req, res) => {
    try {
        const { creditId } = req.params;
        const { particulars, amount, remarks } = req.body;

    const [[allocationSummary]] = await db.query(
        'SELECT COUNT(*) AS allocation_count FROM payment_allocations WHERE credit_id = ?',
        [creditId]
    );
    if (Number(allocationSummary?.allocation_count || 0) > 0) {
        return res.status(409).json({ error: 'Allocated receipts cannot be edited. Delete and re-enter the receipt instead.' });
    }

        const [feeItemRows] = await db.query('SELECT fee_head_name FROM fee_items WHERE is_active = 1');
        const validParticulars = [...ALLOWED_PARTICULARS, ...feeItemRows.map(r => r.fee_head_name)];

        if (!validParticulars.includes(particulars)) {
            return res.status(400).json({ error: 'Invalid particulars' });
        }
        const amt = Number(amount);
        if (!amt || amt <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        await db.query(
            `UPDATE fee_ledger_credits SET particulars = ?, amount = ?, remarks = ? WHERE id = ?`,
            [particulars, amt, remarks || null, creditId]
        );

        res.json({ message: 'Updated successfully' });
    } catch (err) {
        console.error('[fee-ledger] update credit error:', err);
        res.status(500).json({ error: 'Failed to update credit entry' });
    }
});

// ─── DELETE /api/fee-ledger/:studentId/credits/:creditId ────────────────────
router.delete('/:studentId/credits/:creditId', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const { studentId, creditId } = req.params;
        await db.query(`DELETE FROM fee_ledger_credits WHERE id = ?`, [creditId]);
        await syncStudentFineStatuses(studentId);
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        console.error('[fee-ledger] delete credit error:', err);
        res.status(500).json({ error: 'Failed to delete credit entry' });
    }
});

// ─── DELETE /api/fee-ledger/credits/:creditId ────────────────────────────────
router.delete('/credits/:creditId', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const { creditId } = req.params;
        const [[credit]] = await db.query('SELECT student_id FROM fee_ledger_credits WHERE id = ?', [creditId]);
        const studentId = credit?.student_id;
        await db.query('DELETE FROM fee_ledger_credits WHERE id = ?', [creditId]);
        if (studentId) {
            await syncStudentFineStatuses(studentId);
        }
        res.json({ message: 'Transaction removed successfully' });
    } catch (err) {
        console.error('[fee-ledger] delete credit error:', err);
        res.status(500).json({ error: 'Failed to delete credit entry' });
    }
});

module.exports = router;