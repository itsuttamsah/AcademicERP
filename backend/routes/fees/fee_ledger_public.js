const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');

// Public version of all-receipts (no auth middleware)
router.get('/all-receipts', async (req, res) => {
  try {
    const [credits] = await db.query(
      `SELECT c.id, c.student_id, c.entry_date AS date, c.particulars, c.amount,
              c.remarks, c.created_by, c.receipt_no, c.reference_no,
              c.cash_bank_ledger, c.tender_amount, c.return_amount, c.bill_upto,
              CONCAT(s.first_name, ' ', IFNULL(s.last_name,'')) AS student_name,
              s.registration_no, cl.name AS class_name, sec.name AS section_name
       FROM fee_ledger_credits c
       JOIN students s ON s.id = c.student_id
       LEFT JOIN classes cl ON cl.id = s.class_id
       LEFT JOIN sections sec ON sec.id = s.section_id
       WHERE c.particulars <> 'Discount'
       ORDER BY c.entry_date ASC, c.id ASC`
    );
    res.json(credits);
  } catch (err) {
    console.error('[fee-ledger] public all-receipts error:', err);
    res.status(500).json({ error: 'Failed to fetch all receipt records' });
  }
});

module.exports = router;
