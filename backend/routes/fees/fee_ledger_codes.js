const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ── Validation Schemas ────────────────────────────────────────────────────────
const createCodeSchema = z.object({
  name: z.string().min(1, 'Name is required').trim()
});

// ── Auto code generation ─────────────────────────────────────────────────────
const generateNextCode = async (name) => {
  const letter = name.trim().charAt(0).toUpperCase() || 'X';

  const [rows] = await db.query(
    'SELECT code FROM fee_ledger_codes WHERE code LIKE ?',
    [`${letter}%`]
  );

  let maxSeq = 0;
  rows.forEach((row) => {
    const numPart = parseInt(String(row.code).slice(1), 10);
    if (!isNaN(numPart) && numPart > maxSeq) maxSeq = numPart;
  });

  const nextSeq = maxSeq + 1;
  return `${letter}${String(nextSeq).padStart(5, '0')}`;
};

// GET /api/fee-ledger-codes
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM fee_ledger_codes ORDER BY code ASC');
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// POST /api/fee-ledger-codes
router.post('/', requireRole('admin', 'coordinator', 'accountant'), validate(createCodeSchema), async (req, res, next) => {
  try {
    const { name } = req.body;

    const [existing] = await db.query(
      'SELECT id FROM fee_ledger_codes WHERE LOWER(name) = LOWER(?)',
      [name]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: `"${name}" already exists in the list.` });
    }

    const code = await generateNextCode(name);

    const [result] = await db.query(
      'INSERT INTO fee_ledger_codes (name, code) VALUES (?, ?)',
      [name, code]
    );

    const [rows] = await db.query('SELECT * FROM fee_ledger_codes WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/fee-ledger-codes/:id
router.delete('/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM fee_ledger_codes WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found.' });
    }
    const entry = rows[0];

    const [usage] = await db.query(
      'SELECT COUNT(*) AS count FROM fee_items WHERE ledger_tag = ? OR product_tag = ?',
      [entry.name, entry.name]
    );
    if ((usage[0]?.count || 0) > 0) {
      return res.status(409).json({
        error: `"${entry.name}" is used as a Ledger Tag or Product Tag on ${usage[0].count} fee item(s) and cannot be deleted.`
      });
    }

    await db.query('DELETE FROM fee_ledger_codes WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Entry deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
