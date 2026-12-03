const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const validMonth = value => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 12;

const ensureTable = async () => db.query(`CREATE TABLE IF NOT EXISTS fee_debits (
  id INT AUTO_INCREMENT PRIMARY KEY, student_id INT NOT NULL, fee_item_id INT NOT NULL,
  academic_year VARCHAR(20) NOT NULL, billing_month TINYINT NOT NULL,
  rate DECIMAL(12,2) NOT NULL DEFAULT 0, discount_percent DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0, amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  remarks VARCHAR(500) DEFAULT NULL, created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fee_debit_period (student_id, fee_item_id, academic_year, billing_month),
  KEY idx_fee_debit_student (student_id), KEY idx_fee_debit_item (fee_item_id),
  CONSTRAINT fk_fee_debit_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_fee_debit_item FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);
ensureTable().catch(error => console.error('[fee-debit] table init error:', error.message));

const getSectionSchema = z.object({
  class_id: z.string().regex(/^\d+$/),
  section_id: z.string().optional().nullable(),
  academic_year: z.string().min(1),
  billing_month: z.string().refine(v => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 12),
  show_left: z.string().optional()
});

router.get('/section', requireRole('admin', 'coordinator', 'accountant'), validate(getSectionSchema, 'query'), async (req, res) => {
  const { class_id, section_id, academic_year, billing_month, show_left } = req.query;
  if (!class_id || !academic_year || !validMonth(billing_month)) return res.status(400).json({ error: 'class_id, academic_year, and valid billing_month are required.' });
  try {
    const status = show_left === 'true' || show_left === '1' ? "(s.status = 'left' OR s.status IS NULL)" : "(s.status != 'left' OR s.status IS NULL)";
    const params = [class_id]; let where = `WHERE s.class_id = ? AND ${status}`;
    if (section_id && section_id !== 'null' && section_id !== 'undefined') { where += ' AND s.section_id = ?'; params.push(section_id); }
    const [students] = await db.query(`SELECT s.id, s.registration_no, s.roll_no, CONCAT_WS(' ', s.first_name, s.middle_name, s.last_name) AS name FROM students s ${where}
      ORDER BY CASE WHEN s.roll_no IS NULL OR s.roll_no = '' THEN 1 ELSE 0 END, CAST(NULLIF(s.roll_no, '') AS UNSIGNED), s.id`, params);
    const [feeItems] = await db.query(`SELECT id, fee_head_name, head_for, transport_only, hostel_only, order_no FROM fee_items
      WHERE is_active = 1 ORDER BY order_no, id`);
    const ids = students.map(student => student.id); let debits = [];
    if (ids.length && feeItems.length) [debits] = await db.query(`SELECT student_id, fee_item_id, rate, discount_percent, discount_amount, amount, remarks FROM fee_debits WHERE academic_year = ? AND billing_month = ? AND student_id IN (?)`, [academic_year, billing_month, ids]);
    const values = {}; debits.forEach(debit => { values[`${debit.student_id}:${debit.fee_item_id}`] = debit; });
    res.json({ students, feeItems, debits: values });
  } catch (error) { console.error('[fee-debit] GET error:', error); res.status(500).json({ error: 'Failed to load fee debit data.' }); }
});

const postSectionSchema = z.object({
  academic_year: z.string().min(1),
  billing_month: z.string().refine(v => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 12),
  entries: z.array(z.object({
    student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    rate: z.number().optional(),
    discount_percent: z.number().optional(),
    discount_amount: z.number().optional(),
    remarks: z.string().optional().nullable()
  }))
});

router.post('/section', requireRole('admin', 'coordinator', 'accountant'), validate(postSectionSchema, 'body'), async (req, res) => {
  const { academic_year, billing_month, entries } = req.body;
  if (!academic_year || !validMonth(billing_month) || !Array.isArray(entries)) return res.status(400).json({ error: 'academic_year, valid billing_month, and entries[] are required.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    for (const entry of entries) {
      if (!entry.student_id || !entry.fee_item_id) continue;
      const rate = Math.max(0, Number(entry.rate) || 0);
      const discountPercent = Math.min(100, Math.max(0, Number(entry.discount_percent) || 0));
      const discountAmount = Math.min(rate, Math.max(0, Number(entry.discount_amount) || rate * discountPercent / 100));
      await connection.query(`INSERT INTO fee_debits (student_id, fee_item_id, academic_year, billing_month, rate, discount_percent, discount_amount, amount, remarks, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE rate=VALUES(rate), discount_percent=VALUES(discount_percent), discount_amount=VALUES(discount_amount), amount=VALUES(amount), remarks=VALUES(remarks), updated_at=CURRENT_TIMESTAMP`,
        [entry.student_id, entry.fee_item_id, academic_year, billing_month, rate, discountPercent, discountAmount, Math.max(0, rate - discountAmount), entry.remarks || null, req.user?.id || null]);
    }
    await connection.commit(); res.json({ message: 'Fee debit entries saved successfully.' });
  } catch (error) { await connection.rollback(); console.error('[fee-debit] POST error:', error); res.status(500).json({ error: 'Failed to save fee debit entries.' }); }
  finally { connection.release(); }
});

const postTransferSchema = z.object({
  academic_year: z.string().min(1),
  from_month: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).refine(v => v >= 1 && v <= 12),
  to_month: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).refine(v => v >= 1 && v <= 12),
  entries: z.array(z.object({
    student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  }))
});

router.post('/transfer', requireRole('admin', 'coordinator', 'accountant'), validate(postTransferSchema, 'body'), async (req, res) => {
  const { academic_year, from_month, to_month, entries } = req.body;
  if (!academic_year || !validMonth(from_month) || !validMonth(to_month) || !Array.isArray(entries)) return res.status(400).json({ error: 'academic_year, valid from/to months, and entries[] are required.' });
  if (Number(from_month) === Number(to_month)) return res.status(400).json({ error: 'The source and destination months must be different.' });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    let transferred = 0;
    for (const entry of entries) {
      if (!entry.student_id || !entry.fee_item_id) continue;
      const [sourceRows] = await connection.query(
        'SELECT 1 FROM fee_debits WHERE student_id = ? AND fee_item_id = ? AND academic_year = ? AND billing_month = ? LIMIT 1',
        [entry.student_id, entry.fee_item_id, academic_year, from_month]
      );
      await connection.query(`INSERT INTO fee_debits (student_id, fee_item_id, academic_year, billing_month, rate, discount_percent, discount_amount, amount, remarks, created_by)
      SELECT student_id, fee_item_id, academic_year, ?, rate, discount_percent, discount_amount, amount, remarks, ? FROM fee_debits WHERE student_id=? AND fee_item_id=? AND academic_year=? AND billing_month=?
      ON DUPLICATE KEY UPDATE rate=VALUES(rate), discount_percent=VALUES(discount_percent), discount_amount=VALUES(discount_amount), amount=VALUES(amount), remarks=VALUES(remarks)`, [to_month, req.user?.id || null, entry.student_id, entry.fee_item_id, academic_year, from_month]);
      if (sourceRows.length) transferred += 1;
    }
    if (!transferred) {
      await connection.rollback();
      return res.status(404).json({ error: 'No fee debit entries were found for the source month.' });
    }
    await connection.commit();
    res.json({ message: `${transferred} fee debit entr${transferred === 1 ? 'y' : 'ies'} transferred successfully.` });
  } catch (error) {
    await connection.rollback();
    console.error('[fee-debit] transfer error:', error.message);
    res.status(500).json({ error: 'Failed to transfer fee debit entries.' });
  } finally { connection.release(); }
});

module.exports = router;