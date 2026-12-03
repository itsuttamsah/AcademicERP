// backend/services/billConfigService.js
const db = require('../mysqlClient');

const DEFAULT_CONFIG = {
  // General Configuration
  date_style: 'A.D.', date_format: 'YYYY-MM-DD', no_of_decimals: 2,
  discount_effect_as: 'Expense/Loss',
  active_student_type_in_bill_generate: true,
  active_force_discount_in_bill_generate: true,
  active_round_off_for_discount_setup: false,
  active_tax_on_manual_billing: true,

  // Bill Number Configuration
  numbering_method: 'Automatic', bill_no_as: 'Financial Year Wise', numerical_pad_width: 0,
  prefix: '', suffix: '', start_no: 0, manual_bill_effect_upto: '<= To Month',
  show_left_student_in_fee_mapping: false,
  show_pre_dues_fee_heading_in_bill_print: false,
  show_left_student_in_student_opening: false,
  ignore_cash_sales_receipt_in_bill_print: false,

  // Bill Heading
  billing_heading: '', billing_notes: '', opening_dues_heading: 'Previous Dues',

  // Reminder Slip
  reminder_slip_note: '',

  // Bill Generation Schedule
  default_billing_cycle: 'Monthly', generation_day_of_month: 1,
  auto_generate_bills: false,
  enable_generate_due_bill_generation: true,
  enable_group_bill_generation: false,
  use_elder_member_as_bill_payer: true,
  group_bill_label: 'Family Bill',
  group_bill_note: 'This bill is generated in the name of the elder member and includes all linked family dues.',

  // Bill Generation Reminder & Notification
  enable_bill_generation_reminder: true, reminder_generation_day: 25,
  reminder_notification_time: '09:00', include_generation_day_itself: true,
  repeat_reminder_until_generated: false, repeat_every_days: 2,
  notify_via_email: true, notify_via_sms: false,
  notify_role: 'Accountant', notify_emails: '',

  // Due Date Rules
  due_date_rule_type: 'Days After Generation', due_date_offset_days: 7,
  fixed_due_day_of_month: 10, overdue_grace_period_days: 0,

  // Bill Print Configuration
  print_template: 'Standard',
  group_wise_bill_print: false,
  show_previous_dues: true,
  show_itemized_fee_breakdown: true,
  show_school_logo: true,
  show_signature_line: false,
  print_on_pre_printed_paper: false,

  // Bill Revision Rules
  allow_bill_edit_after_generation: false,
  allow_bill_delete: false,
  require_note_for_correction: false,
  require_cancellation_remark: false,

  // Rounding & Totals
  round_bill_total_to: 'Nearest Rupee',
  notes: '',
};

async function getBillConfig() {
  try {
    const [rows] = await db.query('SELECT config_json FROM bill_setup_config WHERE id = 1');
    if (rows.length === 0) return DEFAULT_CONFIG;
    const savedConfig = JSON.parse(rows[0].config_json || '{}');
    return { ...DEFAULT_CONFIG, ...savedConfig };
  } catch (err) {
    console.error('getBillConfig error:', err);
    return DEFAULT_CONFIG;
  }
}

function formatBillNumber(config, sequenceNumber) {
  let seqStr = String(sequenceNumber);
  const padWidth = Number(config.numerical_pad_width) || 0;
  if (padWidth > 0) {
    seqStr = seqStr.padStart(padWidth, '0');
  }
  const prefix = config.prefix || '';
  const suffix = config.suffix || '';
  return `${prefix}${seqStr}${suffix}`;
}

async function getNextManualSequence(year, config) {
  let countQuery = 'SELECT COUNT(*) AS count FROM manual_bills';
  const params = [];
  if (config.bill_no_as === 'Academic Year Wise' || config.bill_no_as === 'Financial Year Wise') {
    countQuery += ' WHERE academic_year = ?';
    params.push(year);
  }
  const [[{ count }]] = await db.query(countQuery, params);
  const maxSeq = Number(count) || 0;
  return Math.max(maxSeq + 1, Number(config.start_no) || 1);
}

module.exports = {
  getBillConfig,
  formatBillNumber,
  getNextManualSequence,
  DEFAULT_CONFIG
};
