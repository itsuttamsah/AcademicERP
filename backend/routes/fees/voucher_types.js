// backend/routes/fees/voucher_types.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const TABLE = 'voucher_types';

// Standard accounting voucher types — name + short code
const SEED_TYPES = [
  { name: 'Receipt Voucher',     code: 'RV',  description: 'Used when fees are collected from students' },
  { name: 'Payment Voucher',     code: 'PV',  description: 'Used when payments are made to parties' },
  { name: 'Journal Voucher',     code: 'JV',  description: 'Used for internal accounting adjustments' },
  { name: 'Debit Note Voucher',  code: 'DNV', description: 'Used to record debit adjustments (e.g. extra charges)' },
  { name: 'Credit Note Voucher', code: 'CNV', description: 'Used to record credit adjustments (e.g. refunds, concessions)' },
  { name: 'Bill Voucher',        code: 'BV',  description: 'Used when a fee bill is generated for a student' },
];

// ── Auto-create table + seed standard types on startup ────────────────────────
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS \`${TABLE}\` (
      \`id\`          INT(11)      NOT NULL AUTO_INCREMENT,
      \`name\`        VARCHAR(100) NOT NULL,
      \`code\`        VARCHAR(10)  NULL,
      \`description\` TEXT         DEFAULT NULL,
      \`is_active\`   TINYINT(1)   NOT NULL DEFAULT 1,
      \`created_at\`  DATETIME     DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uq_voucher_type_name\` (\`name\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);

  const [cols] = await db.query(`SHOW COLUMNS FROM \`${TABLE}\` LIKE 'code'`);
  if (cols.length === 0) {
    await db.query(`ALTER TABLE \`${TABLE}\` ADD COLUMN \`code\` VARCHAR(10) NULL AFTER \`name\``);
  }

  for (const vt of SEED_TYPES) {
    await db.query(
      `INSERT IGNORE INTO \`${TABLE}\` (\`name\`, \`code\`, \`description\`) VALUES (?, ?, ?)`,
      [vt.name, vt.code, vt.description]
    );
    await db.query(
      `UPDATE \`${TABLE}\` SET \`code\` = ? WHERE \`name\` = ? AND (\`code\` IS NULL OR \`code\` = '')`,
      [vt.code, vt.name]
    );
  }
};

ensureTable().catch(err =>
  console.error('voucher_types table init error:', err.message)
);

// ── Validation Schemas ────────────────────────────────────────────────────────
const voucherTypeSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  code: z.string().min(1, 'Code is required').trim().toUpperCase(),
  description: z.string().optional().nullable()
});

// ── GET /api/voucher-types ────────────────────────────────────────────────────
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, code, description FROM \`${TABLE}\` WHERE is_active = 1 ORDER BY id ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/voucher-types/all ────────────────────────────────────────────────
router.get('/all', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, code, description, is_active FROM \`${TABLE}\` ORDER BY id ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// ── POST /api/voucher-types ───────────────────────────────────────────────────
router.post('/', requireRole('admin', 'coordinator', 'accountant'), validate(voucherTypeSchema), async (req, res, next) => {
  const { name, code, description } = req.body;
  try {
    const [result] = await db.query(
      `INSERT INTO \`${TABLE}\` (\`name\`, \`code\`, \`description\`) VALUES (?, ?, ?)`,
      [name, code, description || null]
    );
    const [rows] = await db.query(
      `SELECT id, name, code, description, is_active FROM \`${TABLE}\` WHERE id = ?`,
      [result.insertId]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: `"${name}" already exists.` });
    }
    next(err);
  }
});

// ── PATCH /api/voucher-types/:id/toggle ──────────────────────────────────────
router.patch('/:id/toggle', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    await db.query(
      `UPDATE \`${TABLE}\` SET is_active = NOT is_active WHERE id = ?`,
      [req.params.id]
    );
    const [rows] = await db.query(
      `SELECT id, name, code, description, is_active FROM \`${TABLE}\` WHERE id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
