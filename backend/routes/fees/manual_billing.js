/**
 * Manual Billing API Router
 * Mounted at /api/manual-billing
 */
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const { getBillConfig, formatBillNumber, getNextManualSequence } = require('../../services/billConfigService');

// ==========================================
// Zod Schemas
// ==========================================

const billNoQuerySchema = z.object({
  year: z.string().optional()
});

const listBillsQuerySchema = z.object({
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  search: z.string().optional(),
  academic_year: z.string().optional(),
  type: z.enum(['studentwise', 'classwise']).optional()
});

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid bill ID').transform(Number)
});

const createManualBillSchema = z.object({
  bill_no: z.string().optional(),
  bill_date: z.string().min(1, 'bill_date is required'),
  billing_type: z.string().min(1, 'billing_type is required'),
  for_month: z.string().optional().nullable(),
  for_class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  is_other: z.union([z.boolean(), z.number()]).transform(Boolean).optional().default(false),
  other_name: z.string().optional().nullable(),
  other_address: z.string().optional().nullable(),
  other_class_sec: z.string().optional().nullable(),
  source: z.string().optional().default('Others'),
  cash_bank_ledger: z.string().optional().nullable(),
  ref_no: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  total_amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional().default(0),
  academic_year: z.string().optional(),
  items: z.array(z.object({
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
    fee_name: z.string().optional().default(''),
    qty: z.coerce.number().optional().default(1),
    rate: z.coerce.number().optional().default(0),
    dis_percent: z.coerce.number().optional().default(0),
    dis_amt: z.coerce.number().optional().default(0),
    tax_rate: z.coerce.number().optional().default(0),
    tax_amt: z.coerce.number().optional().default(0),
    receivable: z.coerce.number().optional().default(0)
  })).min(1, 'items[] must contain at least one item')
});

// ── helpers ──────────────────────────────────────────────────────────────────
async function nextBillNo(year) {
  const config = await getBillConfig();
  if (config.numbering_method === 'Manual') {
    return '';
  }
  const nextSeq = await getNextManualSequence(year, config);
  return formatBillNumber(config, nextSeq);
}

// ── GET /api/manual-billing/bill-no  (next auto bill number) ─────────────────
router.get('/bill-no', requireRole('admin', 'coordinator', 'accountant'), validate(billNoQuerySchema, 'query'), async (req, res, next) => {
  try {
    const year = req.query.year || '2083';
    const billNo = await nextBillNo(year);
    res.json({ bill_no: billNo });
  } catch (err) {
    console.error('[manual-billing] GET /bill-no error:', err);
    next(err);
  }
});

// ── GET /api/manual-billing  (list / report) ─────────────────────────────────
// Query params: date_from, date_to, search, academic_year, type (studentwise|classwise)
router.get('/', requireRole('admin', 'coordinator', 'accountant'), validate(listBillsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { date_from, date_to, search, academic_year, type } = req.query;
    const year = academic_year || '2083';

    let where = 'WHERE mb.academic_year = ?';
    const params = [year];

    if (date_from) { where += ' AND mb.bill_date >= ?'; params.push(date_from); }
    if (date_to)   { where += ' AND mb.bill_date <= ?'; params.push(date_to); }
    if (type === 'studentwise') { where += ' AND mb.for_class_id IS NULL'; }
    if (type === 'classwise')   { where += ' AND mb.for_class_id IS NOT NULL'; }
    if (search) {
      where += ` AND (mb.bill_no LIKE ? OR mb.other_name LIKE ?
                  OR s.first_name LIKE ? OR s.last_name LIKE ?
                  OR s.registration_no LIKE ?)`;
      const q = `%${search}%`;
      params.push(q, q, q, q, q);
    }

    const [rows] = await db.query(
      `SELECT
         mb.id, mb.bill_no, mb.bill_date, mb.billing_type, mb.for_month,
         mb.for_class_id, mb.student_id, mb.is_other,
         mb.other_name, mb.other_address, mb.other_class_sec, mb.source,
         mb.cash_bank_ledger, mb.ref_no, mb.remarks, mb.total_amount,
         mb.academic_year, mb.is_cancelled, mb.created_at,
         CONCAT(COALESCE(s.first_name,''), ' ', COALESCE(s.last_name,'')) AS student_name,
         s.registration_no, s.roll_no, s.ledger_pana_no,
         c.name AS class_name, sec.name AS section_name,
         u.username AS created_by_name
       FROM manual_bills mb
       LEFT JOIN students s  ON s.id = mb.student_id
       LEFT JOIN classes  c  ON c.id = COALESCE(mb.for_class_id, s.class_id)
       LEFT JOIN sections sec ON sec.id = s.section_id
       LEFT JOIN users    u  ON u.id  = mb.created_by
       ${where}
       ORDER BY mb.created_at DESC`,
      params
    );

    // For each bill, attach its line items
    if (rows.length === 0) return res.json([]);

    const billIds = rows.map(r => r.id);
    const [items] = await db.query(
      `SELECT * FROM manual_bill_items WHERE bill_id IN (?)`,
      [billIds]
    );
    const itemMap = {};
    items.forEach(it => {
      if (!itemMap[it.bill_id]) itemMap[it.bill_id] = [];
      itemMap[it.bill_id].push(it);
    });

    const result = rows.map(r => ({
      ...r,
      name: r.is_other ? (r.other_name || '—') : (r.student_name?.trim() || '—'),
      items: itemMap[r.id] || []
    }));

    res.json(result);
  } catch (err) {
    console.error('[manual-billing] GET / error:', err);
    next(err);
  }
});

// ── POST /api/manual-billing  (create new bill) ───────────────────────────────
router.post('/', requireRole('admin', 'coordinator', 'accountant'), validate(createManualBillSchema, 'body'), async (req, res, next) => {
  const {
    bill_no,
    bill_date, billing_type, for_month, for_class_id, student_id,
    is_other, other_name, other_address, other_class_sec, source,
    cash_bank_ledger, ref_no, remarks, total_amount, academic_year, items
  } = req.body;

  const year = academic_year || '2083';
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const config = await getBillConfig();
    let finalBillNo = bill_no;
    if (config.numbering_method === 'Manual') {
      if (!finalBillNo || !finalBillNo.trim()) {
        return res.status(400).json({ error: 'Bill number is required for manual numbering method' });
      }
    } else {
      const nextSeq = await getNextManualSequence(year, config);
      finalBillNo = formatBillNumber(config, nextSeq);
    }

    const created_by = req.user?.id || null;

    const [result] = await conn.query(
      `INSERT INTO manual_bills
         (bill_no, bill_date, billing_type, for_month, for_class_id, student_id,
          is_other, other_name, other_address, other_class_sec, source,
          cash_bank_ledger, ref_no, remarks, total_amount, academic_year, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        finalBillNo, bill_date, billing_type,
        for_month || null, for_class_id || null, student_id || null,
        is_other ? 1 : 0, other_name || null, other_address || null,
        other_class_sec || null, source || 'Others',
        cash_bank_ledger || null, ref_no || null, remarks || null,
        Number(total_amount) || 0, year, created_by
      ]
    );
    const bill_id = result.insertId;

    for (const it of items) {
      await conn.query(
        `INSERT INTO manual_bill_items
           (bill_id, fee_item_id, fee_name, qty, rate, dis_percent, dis_amt, tax_rate, tax_amt, receivable)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bill_id,
          it.fee_item_id || null,
          it.fee_name || '',
          Number(it.qty) || 1,
          Number(it.rate) || 0,
          Number(it.dis_percent) || 0,
          Number(it.dis_amt) || 0,
          Number(it.tax_rate) || 0,
          Number(it.tax_amt) || 0,
          Number(it.receivable) || 0
        ]
      );
    }

    await conn.commit();
    res.status(201).json({ id: bill_id, bill_no: finalBillNo, message: 'Manual bill created successfully' });
  } catch (err) {
    await conn.rollback();
    console.error('[manual-billing] POST / error:', err);
    next(err);
  } finally {
    conn.release();
  }
});

// ── DELETE /api/manual-billing/:id  (soft cancel) ────────────────────────────
router.delete('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    await db.query(`UPDATE manual_bills SET is_cancelled = 1 WHERE id = ?`, [req.params.id]);
    res.json({ message: 'Bill cancelled successfully' });
  } catch (err) {
    console.error('[manual-billing] DELETE error:', err);
    next(err);
  }
});

module.exports = router;
