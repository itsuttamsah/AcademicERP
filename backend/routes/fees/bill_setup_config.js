// backend/routes/fees/bill_setup_config.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const TABLE = 'bill_setup_config';

// ── Default configuration keys ────────────────────────────────────────────────
const DEFAULT_CONFIG = {
  date_style: 'A.D.', date_format: 'YYYY-MM-DD', no_of_decimals: 2,
  discount_effect_as: 'Expense/Loss',
  active_student_type_in_bill_generate: true,
  active_force_discount_in_bill_generate: true,
  active_round_off_for_discount_setup: false,
  active_tax_on_manual_billing: true,
  numbering_method: 'Automatic', bill_no_as: 'Financial Year Wise', numerical_pad_width: 0,
  prefix: '', suffix: '', start_no: 0, manual_bill_effect_upto: '<= To Month',
  show_left_student_in_fee_mapping: false,
  show_pre_dues_fee_heading_in_bill_print: false,
  show_left_student_in_student_opening: false,
  ignore_cash_sales_receipt_in_bill_print: false,
  billing_heading: '', billing_notes: '', opening_dues_heading: 'Previous Dues',
  reminder_slip_note: '',
  default_billing_cycle: 'Monthly', generation_day_of_month: 1,
  auto_generate_bills: false,
  enable_generate_due_bill_generation: true,
  enable_group_bill_generation: false,
  use_elder_member_as_bill_payer: true,
  group_bill_label: 'Family Bill',
  group_bill_note: 'This bill is generated in the name of the elder member and includes all linked family dues.',
  enable_bill_generation_reminder: true, reminder_generation_day: 25,
  reminder_notification_time: '09:00', include_generation_day_itself: true,
  repeat_reminder_until_generated: false, repeat_every_days: 2,
  notify_via_email: true, notify_via_sms: false,
  notify_role: 'Accountant', notify_emails: '',
  due_date_rule_type: 'Days After Generation', due_date_offset_days: 7,
  fixed_due_day_of_month: 10, overdue_grace_period_days: 0,
  print_template: 'Standard',
  group_wise_bill_print: false,
  show_previous_dues: true,
  show_itemized_fee_breakdown: true,
  show_school_logo: true,
  show_signature_line: false,
  print_on_pre_printed_paper: false,
  allow_bill_edit_after_generation: false,
  allow_bill_delete: false,
  require_note_for_correction: false,
  require_cancellation_remark: false,
  round_bill_total_to: 'Nearest Rupee',
  notes: '',
};

// ── Auto-create table on startup ──────────────────────────────────────────────
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS \`${TABLE}\` (
      \`id\` INT(11) NOT NULL DEFAULT 1,
      \`config_json\` LONGTEXT NOT NULL,
      \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);
  await db.query(`INSERT IGNORE INTO \`${TABLE}\` (\`id\`, \`config_json\`) VALUES (1, '{}')`);
};

ensureTable().catch(err => console.error('bill_setup_config table init error:', err.message));

// ── Validation Schemas ────────────────────────────────────────────────────────
const configBodySchema = z.record(z.any()).refine(
  (obj) => typeof obj === 'object' && obj !== null,
  { message: 'Configuration body must be a JSON object' }
);

// ── GET /api/bill-setup-config ────────────────────────────────────────────────
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT config_json FROM \`${TABLE}\` WHERE id = 1`);
    if (rows.length === 0) return res.json(DEFAULT_CONFIG);

    let savedConfig = {};
    try {
      savedConfig = JSON.parse(rows[0].config_json || '{}');
    } catch (e) {
      console.warn('Failed to parse bill_setup_config JSON', e);
    }

    res.json({ ...DEFAULT_CONFIG, ...savedConfig });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/bill-setup-config ───────────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const jsonString = JSON.stringify(req.body);
    await db.query(
      `INSERT INTO \`${TABLE}\` (id, config_json) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
      [jsonString]
    );
    res.json({ success: true, message: 'Configuration saved successfully.' });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/bill-setup-config/test-reminder ─────────────────────────────────
router.post('/test-reminder', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const { runBillGenerationReminder } = require('../../services/billReminderService');
    const result = await runBillGenerationReminder({ force: true });
    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
