// backend/routes/fees/fee_setup_config.js
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

const TABLE = 'fee_setup_config';

const DEFAULT_CONFIG = {
  transport_fee_heading: '', hostel_fee_heading: '', library_fee_heading: '',
  canteen_fee_heading: '', fine_fee_heading_tag: '', tax_fee_heading_tag: '',
  fixed_student_fee_heading: '', advance_receipt_fee_heading: '',
  rename_fine_fee_heading: '', rename_tax_fee_heading: '', opening_fee_month_name: '',
  fee_receipt_ledger: '', discount_ledger: '', tax_ledger: '', fine_ledger: '',
  fixed_student_ledger: '', sales_party_ledger: '', round_off_ledger: '',
  voucher_bill_generate: '', voucher_fee_receipt: '', voucher_debit_note: '', voucher_credit_note: '',
  numbering_method: '', numerical_pad_width: 0, prefix: '', suffix: '', start_no: 0,
  receipt_month_as: 'PaidUpToMonth',
  fee_receipt_date_validate_in_bill_print: false, active_memo_billing_manual: false,
  show_rate_in_receipt: false, allow_discount: true,
  show_left_student_in_discount_setup: false, allow_discount_in_registration: false,
  allow_discount_in_enquiry: false, allow_fine: false, allow_multiple_payment_mode: false,
  show_opening_fee_headingwise_student_ledger: false, active_month_wise_online_payment: false,
  include_bill_discount_in_student_ledger: false, admit_date_effect_in_bill_generate: false,
  validate_total_dues_on_online_payment: false, active_month_wise_fee_heading_in_receipt: false,
  show_dues_feeheading_in_fee_receipt: false, show_only_generated_bill_in_receipt: false,
  month_name_as_bill_date_in_manual_billing: false,
  active_siblings_in_fee_receipt: false, active_siblings_summary_in_fee_receipt: false,
  print_parent_student_bill_only: false, sibling_student_ledger: false,
  sibling_student_voucher: false, sibling_fee_reminder: false,
  enable_online_payment: false, payment_gateway_test_mode: false,
  payment_gateway_provider: '', merchant_id: '', secret_key: '', callback_url: '',
  allow_partial_payment: false, minimum_partial_payment_amount: 0,
  minimum_partial_payment_percent: 0, payment_allocation_priority: 'Oldest Bill First',
  late_fee_grace_period_days: 0, reminder_days_before_due: 0, sms_template: '',
  date_style: 'B.S.', date_format: 'YYYY-MM-DD', no_of_decimals: 0,
  fee_mapping_applicable: 'ClassWise',
  fee_carry_forward_rule: 'Auto Carry Forward to Next Year',
  send_auto_sms_in_fee_receipt: false, active_fee_to_account: false, notes: '',
};

// ── Auto-create table + seed default row on startup ──────────────────────────
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS \`${TABLE}\` (
      \`id\`          INT(11)   NOT NULL DEFAULT 1,
      \`config_json\` LONGTEXT  NOT NULL,
      \`updated_at\`  DATETIME  DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);
  await db.query(
    `INSERT IGNORE INTO \`${TABLE}\` (\`id\`, \`config_json\`) VALUES (1, ?)`,
    [JSON.stringify(DEFAULT_CONFIG)]
  );
};

ensureTable().catch(err =>
  console.error('fee_setup_config table init error:', err.message)
);

// ── GET /api/fee-setup-config ─────────────────────────────────────────────────
router.get('/', requireRole('admin', 'coordinator', 'accountant', 'teacher'), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT config_json FROM \`${TABLE}\` WHERE id = 1`
    );
    if (!rows || rows.length === 0) return res.json(DEFAULT_CONFIG);
    let stored = {};
    try { stored = JSON.parse(rows[0].config_json || '{}'); } catch (_) { /* ignore parse errors */ }
    return res.json({ ...DEFAULT_CONFIG, ...stored });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/fee-setup-config ───────────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const config = { ...DEFAULT_CONFIG, ...req.body };
    await db.query(
      `INSERT INTO \`${TABLE}\` (id, config_json)
       VALUES (1, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [JSON.stringify(config)]
    );
    return res.json({ success: true, config });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
