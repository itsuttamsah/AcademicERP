const db = require('../mysqlClient');

// Cache for system ledger IDs to avoid redundant DB queries (with 5-minute TTL)
const LEDGER_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedLedgerMap = null;
let cachedLedgerMapAt = 0;

function invalidateLedgerCache() {
  cachedLedgerMap = null;
  cachedLedgerMapAt = 0;
}

async function getSystemLedgerMap(queryable = db) {
  if (cachedLedgerMap && (Date.now() - cachedLedgerMapAt) < LEDGER_CACHE_TTL_MS) {
    return cachedLedgerMap;
  }

  const [ledgers] = await queryable.query('SELECT id, name, code, group_id FROM ledgers');
  const map = {
    cash: ledgers.find(l => l.code === 'CASH-001' || /cash/i.test(l.name))?.id || 1,
    bank: ledgers.find(l => l.code === 'BANK-001' || /bank/i.test(l.name))?.id || 2,
    receivables: ledgers.find(l => l.code === 'AR-001' || /receivable/i.test(l.name))?.id || 3,
    tuitionIncome: ledgers.find(l => l.code === 'INC-TUI-001' || /tuition/i.test(l.name))?.id || 4,
    transportIncome: ledgers.find(l => l.code === 'INC-TRN-001' || /transport/i.test(l.name))?.id || 5,
    fineIncome: ledgers.find(l => l.code === 'INC-FIN-001' || /fine/i.test(l.name))?.id || 6,
    advanceLiability: ledgers.find(l => l.code === 'ADV-001' || /advance/i.test(l.name))?.id || 7,
    discountExpense: ledgers.find(l => /discount|concession/i.test(l.name))?.id || null,
  };

  // If discount ledger doesn't exist, create it under Direct Expenses (group_id = 23)
  if (!map.discountExpense) {
    try {
      const [res] = await queryable.query(
        `INSERT INTO ledgers (name, code, group_id, opening_balance, dr_cr, status)
         VALUES ('Fee Discount & Concession', 'EXP-DISC-001', 23, 0.00, 'Dr', 'Active')`
      );
      map.discountExpense = res.insertId;
    } catch (e) {
      // If concurrent insert or group_id constraint, fall back to tuitionIncome or 4
      map.discountExpense = map.tuitionIncome || 4;
    }
  }

  cachedLedgerMap = map;
  cachedLedgerMapAt = Date.now();
  return map;
}

/**
 * Resolves the income ledger for a given fee item.
 */
async function resolveFeeItemLedger(feeItemId, queryable = db) {
  const map = await getSystemLedgerMap(queryable);
  if (!feeItemId) return map.tuitionIncome;

  try {
    const [rows] = await queryable.query(
      'SELECT id, fee_head_name, ledger_id FROM fee_items WHERE id = ?',
      [feeItemId]
    );
    if (rows.length > 0 && rows[0].ledger_id) {
      return rows[0].ledger_id;
    }
    if (rows.length > 0) {
      const name = rows[0].fee_head_name.toLowerCase();
      if (name.includes('transport') || name.includes('bus')) return map.transportIncome;
      if (name.includes('fine') || name.includes('late')) return map.fineIncome;
    }
  } catch (err) {
    console.error('[journalPosting] resolveFeeItemLedger error:', err.message);
  }

  return map.tuitionIncome;
}

/**
 * Resolves Cash or Bank ledger based on payment mode string.
 */
async function resolvePaymentLedger(cashBankMode, queryable = db) {
  const map = await getSystemLedgerMap(queryable);
  const mode = String(cashBankMode || '').toLowerCase();
  if (mode.includes('bank') || mode.includes('cheque') || mode.includes('online') || mode.includes('fonepay') || mode.includes('esewa') || mode.includes('khalti')) {
    return map.bank;
  }
  return map.cash;
}

/**
 * Posts Double-Entry Journal for a Student Bill (Generate Due).
 *
 * DR. Student Receivables (gross fee + fine - bill discount)
 *     CR. Fee Item Income Ledgers (e.g. Tuition, Transport, Exam)
 *     CR. Fine Income Ledger (if any)
 * DR. Discount Expense Ledger (if any bill discount applied)
 */
async function postBillJournal(queryable, {
  billId,
  billNo,
  studentId,
  academicYear,
  billDate,
  feeBreakdown = [],
  fineAmount = 0,
  discountAmount = 0,
  createdBy = 'System'
}) {
  try {
    const map = await getSystemLedgerMap(queryable);
    const dateToUse = billDate || new Date().toISOString().slice(0, 10);

    // Delete any prior un-reversed journal entry for this bill (in case of regeneration)
    const [existing] = await queryable.query(
      'SELECT id FROM journal_entries WHERE ref_type = "bill" AND ref_id = ? AND is_reversed = 0',
      [billId]
    );
    if (existing.length > 0) {
      for (const e of existing) {
        await queryable.query('DELETE FROM journal_entries WHERE id = ?', [e.id]);
      }
    }

    // Calculate itemized totals
    let grossItemTotal = 0;
    const itemLines = [];

    for (const item of feeBreakdown) {
      const amt = Number(item.amount || item.net_amount || 0);
      if (amt <= 0) continue;
      const targetLedgerId = item.ledger_id || await resolveFeeItemLedger(item.fee_item_id, queryable);
      grossItemTotal += amt;
      itemLines.push({
        ledger_id: targetLedgerId,
        dr_cr: 'Cr',
        amount: amt,
        narration: `${item.fee_head_name || item.item_name || 'Fee Item'} - Bill #${billNo}`
      });
    }

    const fine = Math.max(0, Number(fineAmount || 0));
    if (fine > 0) {
      itemLines.push({
        ledger_id: map.fineIncome,
        dr_cr: 'Cr',
        amount: fine,
        narration: `Late Fine - Bill #${billNo}`
      });
    }

    const discount = Math.max(0, Number(discountAmount || 0));
    const netReceivable = Math.max(0, grossItemTotal + fine - discount);

    if (netReceivable <= 0 && itemLines.length === 0) return null;

    // Create journal entry header
    const [jeResult] = await queryable.query(
      `INSERT INTO journal_entries
         (voucher_no, ref_type, ref_id, ref_student_id, academic_year, entry_date, narration, created_by)
       VALUES (?, 'bill', ?, ?, ?, ?, ?, ?)`,
      [
        billNo,
        billId,
        studentId,
        academicYear || '2083',
        dateToUse,
        `Student Fee Bill #${billNo} - Month Fee Billing`,
        createdBy
      ]
    );
    const journalEntryId = jeResult.insertId;

    // Line 1: DR. Student Receivables
    if (netReceivable > 0) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, 'Dr', ?, ?)`,
        [journalEntryId, map.receivables, netReceivable, `Student Receivable - Bill #${billNo}`]
      );
    }

    // Line 2: DR. Discount Expense (if any discount given on bill)
    if (discount > 0) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, 'Dr', ?, ?)`,
        [journalEntryId, map.discountExpense, discount, `Fee Concession/Discount - Bill #${billNo}`]
      );
    }

    // Lines 3+: CR. Fee Incomes
    for (const line of itemLines) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, ?, ?, ?)`,
        [journalEntryId, line.ledger_id, line.dr_cr, line.amount, line.narration]
      );
    }

    return journalEntryId;
  } catch (err) {
    console.error('[journalPosting] postBillJournal error:', err);
    // Non-fatal — returns null so billing doesn't fail
    return null;
  }
}

/**
 * Posts Double-Entry Journal for a Student Fee Receipt Collection.
 *
 * DR. Cash-in-Hand / Bank Account (total money collected)
 *     CR. Student Receivables (clears student debt)
 *
 * If receipt has discount given:
 * DR. Fee Discount & Concession (discount amount)
 *     CR. Student Receivables (clears discount portion)
 */
async function postReceiptJournal(queryable, {
  creditId,
  receiptNo,
  studentId,
  academicYear,
  entryDate,
  receiveTotal = 0,
  discountTotal = 0,
  cashBankLedger = 'CASH',
  remarks = '',
  createdBy = 'System'
}) {
  try {
    const map = await getSystemLedgerMap(queryable);
    const dateToUse = entryDate || new Date().toISOString().slice(0, 10);
    const received = Math.max(0, Number(receiveTotal || 0));
    const discount = Math.max(0, Number(discountTotal || 0));

    if (received <= 0 && discount <= 0) return null;

    // Delete any prior un-reversed journal entry for this credit ID
    const [existing] = await queryable.query(
      'SELECT id FROM journal_entries WHERE ref_type = "receipt" AND ref_id = ? AND is_reversed = 0',
      [creditId]
    );
    if (existing.length > 0) {
      for (const e of existing) {
        await queryable.query('DELETE FROM journal_entries WHERE id = ?', [e.id]);
      }
    }

    // Resolve Cash or Bank ledger
    const cashBankLedgerId = await resolvePaymentLedger(cashBankLedger, queryable);

    // Create journal entry header
    const [jeResult] = await queryable.query(
      `INSERT INTO journal_entries
         (voucher_no, ref_type, ref_id, ref_student_id, academic_year, entry_date, narration, created_by)
       VALUES (?, 'receipt', ?, ?, ?, ?, ?, ?)`,
      [
        receiptNo,
        creditId,
        studentId,
        academicYear || '2083',
        dateToUse,
        `Fee Collection Receipt #${receiptNo}${remarks ? ` - ${remarks}` : ''}`,
        createdBy
      ]
    );
    const journalEntryId = jeResult.insertId;

    // 1. DR. Cash/Bank
    if (received > 0) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, 'Dr', ?, ?)`,
        [journalEntryId, cashBankLedgerId, received, `Payment received via ${cashBankLedger || 'Cash'} - Receipt #${receiptNo}`]
      );
    }

    // 2. DR. Discount Expense (if discount applied at counter)
    if (discount > 0) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, 'Dr', ?, ?)`,
        [journalEntryId, map.discountExpense, discount, `Counter Discount - Receipt #${receiptNo}`]
      );
    }

    // 3. CR. Student Receivables (total cleared = cash received + discount)
    const totalCreditToReceivables = received + discount;
    if (totalCreditToReceivables > 0) {
      await queryable.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
         VALUES (?, ?, 'Cr', ?, ?)`,
        [journalEntryId, map.receivables, totalCreditToReceivables, `Student debt cleared - Receipt #${receiptNo}`]
      );
    }

    return journalEntryId;
  } catch (err) {
    console.error('[journalPosting] postReceiptJournal error:', err);
    return null;
  }
}

/**
 * Posts Double-Entry Journal for a Fee Return / Refund.
 *
 * DR. Student Receivables / Return (or direct Dr. Fee Income)
 *     CR. Cash / Bank (money returned to student/parent)
 */
async function postFeeReturnJournal(queryable, {
  returnId,
  receiptNo,
  studentId,
  academicYear,
  returnDate,
  returnTotal,
  cashBankLedger = 'CASH',
  remarks = '',
  createdBy = 'System'
}) {
  try {
    const map = await getSystemLedgerMap(queryable);
    const dateToUse = returnDate || new Date().toISOString().slice(0, 10);
    const total = Math.max(0, Number(returnTotal || 0));
    if (total <= 0) return null;

    // Delete any prior un-reversed journal entry for this fee return ID to prevent duplicates
    const [existing] = await queryable.query(
      'SELECT id FROM journal_entries WHERE ref_type = "fee_return" AND ref_id = ? AND is_reversed = 0',
      [returnId]
    );
    if (existing.length > 0) {
      for (const e of existing) {
        await queryable.query('DELETE FROM journal_entry_lines WHERE journal_entry_id = ?', [e.id]);
        await queryable.query('DELETE FROM journal_entries WHERE id = ?', [e.id]);
      }
    }

    const cashBankLedgerId = await resolvePaymentLedger(cashBankLedger, queryable);

    const [jeResult] = await queryable.query(
      `INSERT INTO journal_entries
         (voucher_no, ref_type, ref_id, ref_student_id, academic_year, entry_date, narration, created_by)
       VALUES (?, 'fee_return', ?, ?, ?, ?, ?, ?)`,
      [
        receiptNo,
        returnId,
        studentId,
        academicYear || '2083',
        dateToUse,
        `Fee Return Voucher #${receiptNo}${remarks ? ` - ${remarks}` : ''}`,
        createdBy
      ]
    );
    const journalEntryId = jeResult.insertId;

    // DR. Student Receivables
    await queryable.query(
      `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
       VALUES (?, ?, 'Dr', ?, ?)`,
      [journalEntryId, map.receivables, total, `Fee Refund/Return - #${receiptNo}`]
    );

    // CR. Cash/Bank
    await queryable.query(
      `INSERT INTO journal_entry_lines (journal_entry_id, ledger_id, dr_cr, amount, narration)
       VALUES (?, ?, 'Cr', ?, ?)`,
      [journalEntryId, cashBankLedgerId, total, `Cash refund paid out - #${receiptNo}`]
    );

    return journalEntryId;
  } catch (err) {
    console.error('[journalPosting] postFeeReturnJournal error:', err);
    return null;
  }
}

module.exports = {
  getSystemLedgerMap,
  invalidateLedgerCache,
  resolveFeeItemLedger,
  resolvePaymentLedger,
  postBillJournal,
  postReceiptJournal,
  postFeeReturnJournal
};
