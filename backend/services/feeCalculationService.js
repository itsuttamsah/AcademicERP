/**
 * feeCalculationService.js
 * ────────────────────────
 * Single source of truth for "what does this student actually owe?"
 *
 * Waterfall order:
 *  1. Load student info
 *  2. Base fee from Class Rules (class_fee_mappings)
 *  3. Fee Exception Groups — filter base set to group items only
 *  4. Individual Overrides — per-student amount / waive
 *  5. Month applicability — skip items that don't apply this month
 *  6. Discounts — percent / fixed per fee item
 *  7. Concessions / Waivers — approved waiver applications
 *  8. Fines — unpaid student fines
 *  9. Previous Balance — unpaid prior bills + opening balance
 *
 * Returns a fully itemised breakdown that any caller (Bill Generate,
 * Manual Billing, Fee Debit, Bill Print) can render directly.
 */

const db = require('../mysqlClient');

// ─── Helpers ────────────────────────────────────────────────────────────────

const NEPALI_MONTHS = [
  'Baishakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadau', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'
];

function monthToNumber(value) {
  const numericValue = Number(value);
  if (Number.isInteger(numericValue) && numericValue >= 1 && numericValue <= 12) return numericValue;
  const normalized = String(value || '').trim().toLowerCase();
  const aliases = { baishakh: 1, baisakh: 1, bhadau: 5, bhadra: 5 };
  if (aliases[normalized]) return aliases[normalized];
  const monthIndex = NEPALI_MONTHS.findIndex(month => month.toLowerCase() === normalized);
  return monthIndex < 0 ? null : monthIndex + 1;
}

/**
 * Parse the `selected_months` JSON column from fee_items.
 * Handles both arrays of numbers and arrays of month names (strings).
 * Returns an array of month numbers (1-12).
 */
function parseSelectedMonths(raw) {
  if (!raw) return [];

  const mapToNumber = (val) => {
    if (typeof val === 'number') return val;
    const num = Number(val);
    if (!isNaN(num)) return num;
    return monthToNumber(val);
  };

  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else {
    try {
      const parsed = JSON.parse(raw);
      arr = Array.isArray(parsed) ? parsed : [];
    } catch {
      arr = String(raw).split(',').map(s => s.trim());
    }
  }

  return arr.map(mapToNumber).filter(n => n !== null);
}

function discountAppliesInMonth(raw, month) {
  if (raw === null || raw === undefined || raw === '') return true;
  return parseSelectedMonths(raw).map(monthToNumber).includes(Number(month));
}

// ─── Main entry point ───────────────────────────────────────────────────────

/**
 * Calculate the complete fee breakdown for one student in one billing period.
 *
 * @param {number|string} studentId
 * @param {string}        academicYear  – e.g. '2083'
 * @param {number}        month         – 1-12 (Nepali month index)
 * @returns {Promise<Object>}  See return shape at bottom of function.
 */
async function calculateStudentFee(studentId, academicYear, month) {
  const warnings = [];

  // ── Step 1: Student info ────────────────────────────────────────────────
  const [[student]] = await db.query(
    `SELECT s.id, s.first_name, s.middle_name, s.last_name,
            s.registration_no, s.roll_no, s.ledger_pana_no, s.class_id, s.section_id,
            c.name AS class_name, sec.name AS section_name
     FROM students s
     LEFT JOIN classes c   ON c.id   = s.class_id
     LEFT JOIN sections sec ON sec.id = s.section_id
     WHERE s.id = ?`,
    [studentId]
  );
  if (!student) {
    return { error: `Student ${studentId} not found.` };
  }

  const studentName = [student.first_name, student.middle_name, student.last_name]
    .filter(Boolean).join(' ');

  // Fetch the numeric ID for the academic year string
  const [yearRows] = await db.query(
    `SELECT id FROM academic_years WHERE year_name = ? LIMIT 1`,
    [academicYear]
  );
  const academicYearId = yearRows[0]?.id || null;

  // This array accumulates every line item through the waterfall.
  let items = [];

  // ── Step 2: Base fee from Class Rules ───────────────────────────────────
  const [classRules] = await db.query(
    `SELECT cfm.fee_item_id, cfm.amount,
            fi.fee_head_name, fi.all_months, fi.selected_months, fi.transport_only,
            fi.one_time, fi.is_extra_fee, fi.apply_fine
     FROM (
       SELECT cfm.fee_item_id, cfm.amount
       FROM class_fee_mappings cfm
       JOIN fee_items cfi ON cfi.id = cfm.fee_item_id
       WHERE cfi.head_for <> 'Miscellaneous Fee'
         AND cfm.class_id = ?
         AND cfm.academic_year_id = ?
       UNION ALL
       SELECT mcfm.fee_item_id, mcfm.amount
       FROM miscellaneous_class_fee_mappings mcfm
       JOIN fee_items mfi ON mfi.id = mcfm.fee_item_id
       WHERE mfi.head_for = 'Miscellaneous Fee'
         AND mcfm.class_id = ?
         AND mcfm.academic_year_id = ?
     ) cfm
     JOIN fee_items fi ON fi.id = cfm.fee_item_id
     WHERE fi.is_active = 1
     ORDER BY fi.order_no ASC, fi.id ASC`,
    [student.class_id, academicYearId, student.class_id, academicYearId]
  );

  const [[dayBoarderStatus]] = await db.query(
    `SELECT is_day_boarder
     FROM student_day_boarder_status
     WHERE student_id = ? AND academic_year_id = ?
     LIMIT 1`,
    [studentId, academicYearId]
  );
  const isDayBoarder = Boolean(dayBoarderStatus?.is_day_boarder);

  // Build fee item map: fee_item_id → { fee_item_id, name, amount, meta }
  const feeMap = new Map();
  classRules.forEach(r => {
    if (r.fee_head_name === 'Day Boarders Fee' && !isDayBoarder) return;
    feeMap.set(r.fee_item_id, {
      fee_item_id: r.fee_item_id,
      name: r.fee_head_name,
      amount: Number(r.amount),
      transport_only: Boolean(r.transport_only),
      all_months: r.all_months,
      selected_months: parseSelectedMonths(r.selected_months),
      one_time: Boolean(r.one_time),
      is_extra_fee: Boolean(r.is_extra_fee),
      apply_fine: Boolean(r.apply_fine),
    });
  });

  // ── Step 3: Fee Exception Groups ────────────────────────────────────────
  // If the student is in a Fee Item Group, they are billed ONLY for the
  // fee items in that group — the group *replaces* the default class set.
  const [groupRows] = await db.query(
    `SELECT sfig.group_id, fig.name AS group_name
     FROM student_fee_item_groups sfig
     JOIN fee_item_groups fig ON fig.id = sfig.group_id
     WHERE sfig.student_id = ? AND sfig.academic_year_id = ?`,
    [studentId, academicYearId]
  );

  if (groupRows.length > 0) {
    // Collect every allowed fee_item_id across all groups the student belongs to.
    const groupIds = groupRows.map(g => g.group_id);
    const [groupItemRows] = await db.query(
      `SELECT DISTINCT fee_item_id FROM fee_item_group_items WHERE group_id IN (?)`,
      [groupIds]
    );
    const allowedSet = new Set(groupItemRows.map(r => r.fee_item_id));

    // Remove any fee item not in the allowed set.
    for (const feeItemId of [...feeMap.keys()]) {
      if (!allowedSet.has(feeItemId)) {
        feeMap.delete(feeItemId);
      }
    }

    warnings.push(`Student is in fee group(s): ${groupRows.map(g => g.group_name).join(', ')} — base set filtered.`);
  }

  // Transport-only charges are driven by the student's historical transport
  // assignment. The assignment supplies the amount; ordinary fee mappings
  // still determine which transport fee item is available for billing.
  const [[transportAssignment]] = await db.query(
    `SELECT monthly_fee, status
     FROM transport_student_assignments
     WHERE student_id = ? AND academic_year = ? AND status = 'Active'
     LIMIT 1`,
    [studentId, academicYear]
  );
  const [transportFeeItems] = await db.query(
    `SELECT id, fee_head_name, all_months, selected_months, one_time, is_extra_fee, apply_fine
     FROM fee_items WHERE is_active = 1 AND transport_only = 1`
  );
  const assignedTransportFee = transportAssignment ? Number(transportAssignment.monthly_fee || 0) : 0;
  const transportItemIds = new Set(transportFeeItems.map(item => item.id));
  for (const [feeItemId, entry] of feeMap) {
    if (!entry.transport_only && !transportItemIds.has(feeItemId)) continue;
    if (!transportAssignment) {
      feeMap.delete(feeItemId);
    } else {
      entry.amount = assignedTransportFee;
    }
  }
  if (transportAssignment) {
    transportFeeItems.forEach(item => {
      if (feeMap.has(item.id)) return;
      feeMap.set(item.id, {
        fee_item_id: item.id,
        name: item.fee_head_name,
        amount: assignedTransportFee,
        all_months: item.all_months,
        selected_months: parseSelectedMonths(item.selected_months),
        one_time: Boolean(item.one_time),
        is_extra_fee: Boolean(item.is_extra_fee),
        apply_fine: Boolean(item.apply_fine),
        transport_only: true,
      });
    });
  }

  // ── Step 4: Individual Overrides ────────────────────────────────────────
  const [overrides] = await db.query(
    `SELECT fee_item_id, amount, is_waived, reason
     FROM student_fee_mappings
     WHERE student_id = ? AND academic_year_id = ?`,
    [studentId, academicYearId]
  );

  overrides.forEach(o => {
    // Day Boarders Fee is controlled by class rules. The boarding-plan tab
    // only records eligibility, so legacy student amount overrides must not
    // replace the class-defined charge.
    const overriddenItem = classRules.find(r => r.fee_item_id === o.fee_item_id);
    if (overriddenItem?.fee_head_name === 'Day Boarders Fee') return;
    if (feeMap.has(o.fee_item_id)) {
      const entry = feeMap.get(o.fee_item_id);
      if (o.is_waived) {
        entry.amount = 0;
        entry.waived = true;
        entry.override_reason = o.reason || 'Waived';
      } else {
        entry.original_amount = entry.amount;
        entry.amount = Number(o.amount);
        entry.override_reason = o.reason || 'Individual override';
      }
    } else {
      // Override for an item not in the base set — this could be an extra fee
      // that was individually assigned. We need to look up the fee item info.
      // We'll add it as a new entry; the month-applicability check in Step 6
      // will still run on it.
      // For now, queue a lookup.
      feeMap.set(o.fee_item_id, {
        fee_item_id: o.fee_item_id,
        name: `Override item #${o.fee_item_id}`,  // will be enriched below
        amount: o.is_waived ? 0 : Number(o.amount),
        all_months: true,
        selected_months: [],
        one_time: false,
        is_extra_fee: true,
        apply_fine: false,
        override_reason: o.reason || 'Individual override',
        waived: Boolean(o.is_waived),
        _needsLookup: true,
      });
    }
  });

  // Enrich any override items that weren't in the class rules.
  const lookupIds = [...feeMap.values()].filter(e => e._needsLookup).map(e => e.fee_item_id);
  if (lookupIds.length > 0) {
    const [lookupRows] = await db.query(
      `SELECT id, fee_head_name, all_months, selected_months, one_time, is_extra_fee, apply_fine
       FROM fee_items WHERE id IN (?)`,
      [lookupIds]
    );
    lookupRows.forEach(r => {
      const entry = feeMap.get(r.id);
      if (entry) {
        entry.name = r.fee_head_name;
        entry.all_months = r.all_months;
        entry.selected_months = parseSelectedMonths(r.selected_months);
        entry.one_time = Boolean(r.one_time);
        entry.is_extra_fee = Boolean(r.is_extra_fee);
        entry.apply_fine = Boolean(r.apply_fine);
        delete entry._needsLookup;
      }
    });
  }

  // ── Step 5: Month applicability ─────────────────────────────────────────
  // Remove fee items that don't apply to the requested billing month.
  for (const [feeItemId, entry] of feeMap) {
    if (entry.all_months) continue; // applies every month
    const months = entry.selected_months;
    if (months.length > 0 && !months.includes(Number(month))) {
      feeMap.delete(feeItemId);
    }
  }

  // ── Build the base items array ──────────────────────────────────────────
  for (const entry of feeMap.values()) {
    items.push({
      code: 'FEE',
      fee_item_id: entry.fee_item_id,
      description: entry.name,
      amount: entry.amount,
      override_reason: entry.override_reason || null,
      waived: entry.waived || false,
    });
  }

  // ── Step 6: Discounts ───────────────────────────────────────────────────
  // Find which discount schemes this student is mapped to, then apply the
  // per-fee-item percent / fixed amount from fee_discount_items.
  if (!academicYearId) {
    warnings.push('No academic year was resolved; discounts were not applied.');
  }
  const [studentDiscounts] = academicYearId ? await db.query(
    `SELECT a.discount_id, d.name AS discount_name
     FROM fee_discount_student_assignments a
     JOIN fee_discount_master d ON d.id = a.discount_id
     WHERE a.student_id = ? AND a.academic_year_id = ? AND d.is_active = 1`,
    [studentId, academicYearId]
  ) : [[]];

  if (studentDiscounts.length > 0 || academicYearId) {
    const discountIds = studentDiscounts.map(d => d.discount_id);
    const [discountItemRows] = discountIds.length ? await db.query(
      `SELECT di.discount_id, di.fee_item_id, di.discount_percent, di.discount_amount, di.custom_month, di.custom_months,
              d.name AS discount_name
       FROM fee_discount_items di
       JOIN fee_discount_master d ON d.id = di.discount_id
       WHERE di.discount_id IN (?)`,
      [discountIds]
    ) : [[]];

    const bestDiscounts = new Map();
    discountItemRows.forEach(di => {
      if (di.custom_month && monthToNumber(di.custom_month) !== Number(month)) return;
      if (di.custom_months && !discountAppliesInMonth(di.custom_months, month)) return;
      const feeEntry = feeMap.get(di.fee_item_id);
      if (!feeEntry || feeEntry.amount === 0) return;
      const discountPercent = Number(di.discount_percent) || 0;
      const discountAmount = discountPercent > 0
        ? Math.min(Math.round((feeEntry.amount * Math.min(discountPercent, 100) / 100) * 100) / 100, feeEntry.amount)
        : Math.min(Number(di.discount_amount) || 0, feeEntry.amount);
      const current = bestDiscounts.get(di.fee_item_id);
      if (!current || discountAmount > current.amount) {
        bestDiscounts.set(di.fee_item_id, { amount: discountAmount, name: di.discount_name });
      }
    });

    if (academicYearId) {
      const [overrides] = await db.query(
        `SELECT fee_item_id, discount_percent, discount_amount, selected_months
         FROM fee_discount_student_overrides
         WHERE student_id = ? AND academic_year_id = ?`,
        [studentId, academicYearId]
      );
      overrides.forEach(override => {
        if (override.selected_months && !discountAppliesInMonth(override.selected_months, month)) return;
        const feeEntry = feeMap.get(override.fee_item_id);
        if (!feeEntry || feeEntry.amount === 0) return;
        const percent = Number(override.discount_percent) || 0;
        const amount = percent > 0
          ? Math.min(Math.round((feeEntry.amount * Math.min(percent, 100) / 100) * 100) / 100, feeEntry.amount)
          : Math.min(Number(override.discount_amount) || 0, feeEntry.amount);
        const current = bestDiscounts.get(override.fee_item_id);
        if (!current || amount > current.amount) {
          bestDiscounts.set(override.fee_item_id, { amount, name: 'Student Override' });
        }
      });
    }

    bestDiscounts.forEach((discount, feeItemId) => {
      if (discount.amount > 0) {
        const feeEntry = feeMap.get(feeItemId);
        items.push({ code: 'DISC', fee_item_id: feeItemId, description: `Discount: ${discount.name} on ${feeEntry.name}`, amount: -discount.amount });
      }
    });
  }

  // ── Step 7: Recurring concessions ──────────────────────────────────────
  // Bill-linked waivers are posted as adjustments and must not be recreated
  // when a future bill preview is calculated.
  const [waiverRows] = await db.query(
    `SELECT wa.id, wa.fee_item_id, wa.waiver_type, wa.waiver_value, wa.applied_month,
            wa.academic_year, wa.effective_from_month, wa.effective_to_month,
            wc.name AS category_name, fi.fee_head_name
     FROM fee_waiver_applications wa
     JOIN fee_waiver_categories wc ON wc.id = wa.category_id
     JOIN fee_items fi ON fi.id = wa.fee_item_id
     WHERE wa.student_id = ? AND wa.status = 'approved'
       AND wa.adjustment_type = 'concession' AND wa.bill_id IS NULL
       AND (wa.academic_year IS NULL OR wa.academic_year = ?)`,
    [studentId, academicYear]
  );

  const reductionsByFeeItem = new Map();
  items.filter(item => item.fee_item_id && item.amount < 0).forEach(item => {
    reductionsByFeeItem.set(item.fee_item_id, (reductionsByFeeItem.get(item.fee_item_id) || 0) + Math.abs(Number(item.amount)));
  });

  waiverRows.forEach(w => {
    // Check month applicability (applied_month = 'All' means every month).
    if (w.applied_month && w.applied_month !== 'All' && monthToNumber(w.applied_month) !== Number(month)) return;
    if (w.effective_from_month && Number(month) < Number(w.effective_from_month)) return;
    if (w.effective_to_month && Number(month) > Number(w.effective_to_month)) return;

    const feeEntry = feeMap.get(w.fee_item_id);
    if (!feeEntry || feeEntry.amount === 0) return;

    let waiverAmt = 0;
    if (w.waiver_type === 'percentage') {
      waiverAmt = Math.round((feeEntry.amount * Math.min(Number(w.waiver_value), 100) / 100) * 100) / 100;
    } else {
      // 'amount' is the canonical database value.
      waiverAmt = Number(w.waiver_value);
    }

    const remainingAmount = Math.max(0, feeEntry.amount - (reductionsByFeeItem.get(w.fee_item_id) || 0));
    waiverAmt = Math.min(Math.max(0, waiverAmt), remainingAmount);

    if (waiverAmt > 0) {
      items.push({
        code: 'WAIVER',
        fee_item_id: w.fee_item_id,
        description: `Waiver: ${w.category_name} on ${w.fee_head_name}`,
        amount: -waiverAmt,
      });
      reductionsByFeeItem.set(w.fee_item_id, (reductionsByFeeItem.get(w.fee_item_id) || 0) + waiverAmt);
    }
  });

  // ── Step 8: Fines ───────────────────────────────────────────────────────
  // Fines are one-time charges. A fine is ONLY added as a current line item
  // on the bill for the specific month in which it was applied (applied_date).
  // In subsequent months, any unpaid fine balance is automatically carried forward
  // as part of Previous Balance, preventing the fine from being double-charged.
  const [fineRows] = await db.query(
    `SELECT sf.id AS fine_record_id, sf.fine_id, sf.amount, sf.remarks, sf.applied_date,
            fm.name AS fine_name
     FROM fee_student_fines sf
     JOIN fee_fine_master fm ON fm.id = sf.fine_id
     WHERE sf.student_id = ? AND sf.status = 'unpaid'
       AND (sf.academic_year IS NULL OR sf.academic_year = ?)`,
    [studentId, academicYear]
  );

  fineRows.forEach(f => {
    let fineMonth = null;
    if (f.applied_date) {
      const dateStr = typeof f.applied_date === 'string'
        ? f.applied_date
        : f.applied_date.toISOString().split('T')[0];
      const parts = dateStr.split('-');
      if (parts.length >= 2) {
        fineMonth = parseInt(parts[1], 10);
      }
    }

    // Only include fine as a fresh line item if it was applied in this billing month
    if (fineMonth !== null && fineMonth !== Number(month)) {
      return;
    }

    items.push({
      code: 'FINE',
      fine_id: f.fine_id,
      fine_record_id: f.fine_record_id,
      description: `Fine: ${f.fine_name}${f.remarks ? ' — ' + f.remarks : ''}`,
      amount: Number(f.amount),
    });
  });

  const [debitRows] = await db.query(
    `SELECT fd.id, fd.fee_item_id, fd.amount, fd.remarks, fd.billing_month, fi.fee_head_name
     FROM fee_debits fd JOIN fee_items fi ON fi.id = fd.fee_item_id
     WHERE fd.student_id = ? AND fd.academic_year = ? AND fd.amount > 0`,
    [studentId, academicYear]
  );
  debitRows.forEach(debit => {
    if (Number(debit.billing_month) !== Number(month)) return;
    items.push({ code: 'DEBIT', fee_item_id: debit.fee_item_id, debit_id: debit.id,
      description: `Debit: ${debit.fee_head_name}${debit.remarks ? ' — ' + debit.remarks : ''}`, amount: Number(debit.amount) });
  });

  // ── Step 9: Previous Balance ───────────────────────────────────────────
  // Calculate the TRUE running balance for the student across all time up to this month.
  // We sum all historical fees (debits) and subtract all historical payments (credits).
  
  // 9a. Sum all past billed amounts (current_fee + fine_amount) for this academic year
  //     strictly before the current billing month.
  const [pastFeesRows] = await db.query(
    `SELECT COALESCE(SUM(current_fee + fine_amount), 0) AS total_past_fees
     FROM student_bills
     WHERE student_id = ?
       AND academic_year = ?
       AND billing_month < ?`,
    [studentId, academicYear, month]
  );
  const [[pastDebitRow]] = await db.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_past_debits FROM fee_debits WHERE student_id = ? AND academic_year = ? AND billing_month < ?`,
    [studentId, academicYear, month]
  );
  const totalPastFees = Number(pastFeesRows[0]?.total_past_fees || 0) + Number(pastDebitRow?.total_past_debits || 0);

  // 9b. Sum all manual payments and discounts recorded in the Ledger BEFORE this billing month.
  //     This ensures that if we generate or view a bill for month 2, a payment made in month 3
  //     is NOT deducted from month 2's previous balance (chronological integrity).
  const cutoffDate = `${academicYear}-${String(month).padStart(2, '0')}-01`;
  const [pastCreditsRows] = await db.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_credits
     FROM fee_ledger_credits
     WHERE student_id = ? AND entry_date < ?`,
    [studentId, cutoffDate]
  );
  const totalCredits = Number(pastCreditsRows[0]?.total_credits || 0);

  // 9c. Static opening balance from student_opening_balances (carried over from previous years).
  const [openingRows] = await db.query(
    `SELECT COALESCE(SUM(opening_amount), 0) AS total_opening
     FROM student_opening_balances
     WHERE student_id = ?`,
    [studentId]
  );
  const openingBalance = Number(openingRows[0]?.total_opening || 0);

  // The true previous balance is exactly what they owed minus what they paid.
  // Note: if totalCredits > (totalPastFees + openingBalance), this correctly becomes negative (advance payment).
  const previousBalance = openingBalance + totalPastFees - totalCredits;

  if (previousBalance !== 0) {
    items.push({
      code: 'PREV_BAL',
      description: previousBalance > 0 ? 'Unpaid previous bills & balance' : 'Advance payment',
      amount: previousBalance,
    });
  }

  // ── Compute totals ─────────────────────────────────────────────────────
  const feeTotal = items.filter(i => i.code === 'FEE' || i.code === 'DEBIT').reduce((s, i) => s + i.amount, 0);
  const discountTotal = items.filter(i => i.code === 'DISC').reduce((s, i) => s + i.amount, 0);   // negative
  const waiverTotal = items.filter(i => i.code === 'WAIVER').reduce((s, i) => s + i.amount, 0); // negative
  const fineTotal = items.filter(i => i.code === 'FINE').reduce((s, i) => s + i.amount, 0);
  const currentFee = feeTotal + discountTotal + waiverTotal; // net current period fee
  const netPayable = currentFee + fineTotal + previousBalance;

  return {
    student_id: student.id,
    student_name: studentName,
    registration_no: student.registration_no,
    roll_no: student.roll_no,
    ledger_pana_no: student.ledger_pana_no,
    class_name: student.class_name,
    section_name: student.section_name,

    items,

    fee_total: feeTotal,
    discount_total: discountTotal,
    waiver_total: waiverTotal,
    fine_total: fineTotal,
    current_fee: currentFee,
    previous_balance: previousBalance,
    net_payable: netPayable,

    warnings,
  };
}

module.exports = { calculateStudentFee };