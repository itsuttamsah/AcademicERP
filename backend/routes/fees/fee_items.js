const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Helpers & Parsers
// ==========================================
const toBoolean = (value) => value === true || value === 1 || value === '1' || value === 'true';

const parseMonths = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
};

const stringifyMonths = (value) => {
  if (!value) return null;
  const months = Array.isArray(value) ? value : [];
  return JSON.stringify(months);
};

// ==========================================
// 2. Zod Validation Schemas
// ==========================================
const feeItemPayloadSchema = z.object({
  fee_head_name: z.string().trim().min(1, 'Fee head name is required').max(100).optional(),
  feeHeadName: z.string().trim().min(1, 'Fee head name is required').max(100).optional(),
  print_name: z.string().trim().max(100).optional().nullable(),
  printName: z.string().trim().max(100).optional().nullable(),
  code: z.string().trim().max(50).optional().nullable(),
  head_for: z.string().trim().max(50).optional().default('General Fees'),
  headFor: z.string().trim().max(50).optional(),
  ledger_tag: z.string().trim().max(100).optional().nullable(),
  ledgerTag: z.string().trim().max(100).optional().nullable(),
  product_tag: z.string().trim().max(100).optional().nullable(),
  productTag: z.string().trim().max(100).optional().nullable(),
  apply_tax: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  applyTax: z.union([z.boolean(), z.number(), z.string()]).optional(),
  tax_rate: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  taxRate: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]).optional().nullable(),
  order_no: z.union([z.number(), z.string().transform(Number)]).optional(),
  one_time: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  new_students: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  old_students: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  hostel_only: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  transport_only: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  fixed_student: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  is_extra_fee: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  security_deposit: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  scholarship_applicable: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  apply_fine: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  not_applicable_hostel: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  not_applicable_transport: z.union([z.boolean(), z.number(), z.string()]).optional().default(false),
  all_months: z.union([z.boolean(), z.number(), z.string()]).optional().default(true),
  selected_months: z.union([z.array(z.string()), z.string()]).optional(),
  selectedMonths: z.union([z.array(z.string()), z.string()]).optional(),
  is_active: z.union([z.boolean(), z.number(), z.string()]).optional().default(true),
  isActive: z.union([z.boolean(), z.number(), z.string()]).optional(),
  ledger_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  ledgerId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  voucher_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  voucherId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
}).refine(data => data.fee_head_name || data.feeHeadName, {
  message: 'fee_head_name is required',
  path: ['fee_head_name']
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid fee item ID parameter').transform(Number),
});

// ==========================================
// 3. Route Handlers
// ==========================================

/**
 * GET /api/fee-items
 * Retrieves all fee items.
 */
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT fi.*,
             l.name  AS ledger_name,
             l.code  AS ledger_code,
             lg.name AS group_name,
             v.name  AS voucher_name,
             v.code  AS voucher_code
      FROM fee_items fi
      LEFT JOIN ledgers       l  ON l.id  = fi.ledger_id
      LEFT JOIN ledger_groups lg ON lg.id = l.group_id
      LEFT JOIN vouchers      v  ON v.id  = fi.voucher_id
      ORDER BY fi.order_no ASC, fi.id ASC
    `);
    const data = rows.map((row) => ({
      ...row,
      selected_months: parseMonths(row.selected_months)
    }));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/fee-items/:id
 * Retrieves a single fee item by ID.
 */
router.get('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT fi.*,
             l.name  AS ledger_name,
             l.code  AS ledger_code,
             lg.name AS group_name,
             v.name  AS voucher_name,
             v.code  AS voucher_code
      FROM fee_items fi
      LEFT JOIN ledgers       l  ON l.id  = fi.ledger_id
      LEFT JOIN ledger_groups lg ON lg.id = l.group_id
      LEFT JOIN vouchers      v  ON v.id  = fi.voucher_id
      WHERE fi.id = ?
    `, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Fee item not found' });
    }
    const item = rows[0];
    item.selected_months = parseMonths(item.selected_months);
    res.json(item);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/fee-items
 * Creates a new fee item.
 */
router.post('/', requireRole('admin', 'accountant', 'superadmin'), validate(feeItemPayloadSchema), async (req, res, next) => {
  const payload = req.body || {};

  try {
    const [orderRows] = await db.query(
      'SELECT COALESCE(MAX(order_no), 0) + 1 AS next_order_no FROM fee_items'
    );
    const orderNo = payload.order_no !== undefined && payload.order_no !== '' && payload.order_no !== null
      ? Number(payload.order_no)
      : (orderRows[0]?.next_order_no || 1);

    const values = [
      (payload.fee_head_name || payload.feeHeadName || '').trim(),
      payload.print_name || payload.printName || null,
      payload.code || null,
      payload.head_for || payload.headFor || 'General Fees',
      payload.ledger_tag || payload.ledgerTag || null,
      payload.product_tag || payload.productTag || null,
      toBoolean(payload.apply_tax ?? payload.applyTax),
      payload.tax_rate !== undefined && payload.tax_rate !== '' && payload.tax_rate !== null ? Number(payload.tax_rate) : null,
      orderNo,
      toBoolean(payload.one_time ?? payload.oneTime),
      toBoolean(payload.new_students ?? payload.newStudents),
      toBoolean(payload.old_students ?? payload.oldStudents),
      toBoolean(payload.hostel_only ?? payload.hostelOnly),
      toBoolean(payload.transport_only ?? payload.transportOnly),
      toBoolean(payload.fixed_student ?? payload.fixedStudent),
      toBoolean(payload.is_extra_fee ?? payload.isExtraFee),
      toBoolean(payload.security_deposit ?? payload.securityDeposit),
      toBoolean(payload.scholarship_applicable ?? payload.scholarshipApplicable),
      toBoolean(payload.apply_fine ?? payload.applyFine),
      toBoolean(payload.not_applicable_hostel ?? payload.notApplicableHostel),
      toBoolean(payload.not_applicable_transport ?? payload.notApplicableTransport),
      toBoolean(payload.all_months ?? payload.allMonths),
      stringifyMonths(payload.selected_months ?? payload.selectedMonths),
      payload.is_active !== undefined || payload.isActive !== undefined
        ? toBoolean(payload.is_active ?? payload.isActive)
        : true,
      payload.ledger_id  || payload.ledgerId  || null,
      payload.voucher_id || payload.voucherId || null,
    ];

    const [result] = await db.query(`
      INSERT INTO fee_items (
        fee_head_name, print_name, code, head_for, ledger_tag, product_tag,
        apply_tax, tax_rate, order_no, one_time, new_students, old_students,
        hostel_only, transport_only, fixed_student, is_extra_fee,
        security_deposit, scholarship_applicable, apply_fine,
        not_applicable_hostel, not_applicable_transport, all_months, selected_months,
        is_active, ledger_id, voucher_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, values);

    const [rows] = await db.query('SELECT * FROM fee_items WHERE id = ?', [result.insertId]);
    const item = rows[0];
    item.selected_months = parseMonths(item.selected_months);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/fee-items/:id
 * Updates an existing fee item.
 */
router.put('/:id', requireRole('admin', 'accountant', 'superadmin'), validate(idParamSchema, 'params'), validate(feeItemPayloadSchema), async (req, res, next) => {
  const payload = req.body || {};

  try {
    const values = [
      (payload.fee_head_name || payload.feeHeadName || '').trim(),
      payload.print_name || payload.printName || null,
      payload.code || null,
      payload.head_for || payload.headFor || 'General Fees',
      payload.ledger_tag || payload.ledgerTag || null,
      payload.product_tag || payload.productTag || null,
      toBoolean(payload.apply_tax ?? payload.applyTax),
      payload.tax_rate !== undefined && payload.tax_rate !== '' && payload.tax_rate !== null ? Number(payload.tax_rate) : null,
      payload.order_no !== undefined && payload.order_no !== '' && payload.order_no !== null ? Number(payload.order_no) : 1,
      toBoolean(payload.one_time ?? payload.oneTime),
      toBoolean(payload.new_students ?? payload.newStudents),
      toBoolean(payload.old_students ?? payload.oldStudents),
      toBoolean(payload.hostel_only ?? payload.hostelOnly),
      toBoolean(payload.transport_only ?? payload.transportOnly),
      toBoolean(payload.fixed_student ?? payload.fixedStudent),
      toBoolean(payload.is_extra_fee ?? payload.isExtraFee),
      toBoolean(payload.security_deposit ?? payload.securityDeposit),
      toBoolean(payload.scholarship_applicable ?? payload.scholarshipApplicable),
      toBoolean(payload.apply_fine ?? payload.applyFine),
      toBoolean(payload.not_applicable_hostel ?? payload.notApplicableHostel),
      toBoolean(payload.not_applicable_transport ?? payload.notApplicableTransport),
      toBoolean(payload.all_months ?? payload.allMonths),
      stringifyMonths(payload.selected_months ?? payload.selectedMonths),
      toBoolean(payload.is_active ?? payload.isActive ?? true),
      payload.ledger_id  || payload.ledgerId  || null,
      payload.voucher_id || payload.voucherId || null,
      req.params.id
    ];

    await db.query(`
      UPDATE fee_items SET
        fee_head_name = ?,
        print_name = ?,
        code = ?,
        head_for = ?,
        ledger_tag = ?,
        product_tag = ?,
        apply_tax = ?,
        tax_rate = ?,
        order_no = ?,
        one_time = ?,
        new_students = ?,
        old_students = ?,
        hostel_only = ?,
        transport_only = ?,
        fixed_student = ?,
        is_extra_fee = ?,
        security_deposit = ?,
        scholarship_applicable = ?,
        apply_fine = ?,
        not_applicable_hostel = ?,
        not_applicable_transport = ?,
        all_months = ?,
        selected_months = ?,
        is_active = ?,
        ledger_id = ?,
        voucher_id = ?
      WHERE id = ?
    `, values);

    const [rows] = await db.query('SELECT * FROM fee_items WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Fee item not found' });
    }
    const item = rows[0];
    item.selected_months = parseMonths(item.selected_months);
    res.json(item);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/fee-items/:id
 * Deletes a fee item if not referenced in class or student mappings.
 */
router.delete('/:id', requireRole('admin', 'accountant', 'superadmin'), validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const [classMapped] = await db.query(
      'SELECT COUNT(*) AS count FROM class_fee_mappings WHERE fee_item_id = ?',
      [req.params.id]
    );
    const [studentMapped] = await db.query(
      'SELECT COUNT(*) AS count FROM student_fee_mappings WHERE fee_item_id = ?',
      [req.params.id]
    );
    const classCount = classMapped[0]?.count || 0;
    const studentCount = studentMapped[0]?.count || 0;

    if (classCount > 0 || studentCount > 0) {
      const parts = [];
      if (classCount > 0) parts.push(`${classCount} class fee mapping(s)`);
      if (studentCount > 0) parts.push(`${studentCount} individual student override(s)`);
      return res.status(409).json({
        success: false,
        error: `This fee item is used in ${parts.join(' and ')} and cannot be deleted. Please remove it from those mappings first, or mark it Inactive instead of deleting it.`,
        code: 'FOREIGN_KEY_CONSTRAINT'
      });
    }

    const [result] = await db.query('DELETE FROM fee_items WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Fee item not found' });
    }
    res.json({ success: true, message: 'Fee item deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;