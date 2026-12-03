const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// List all ledgers with live computed balances
router.get('/', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT l.*, lg.name AS group_name, lg.code AS group_code, lg.type AS group_type,
             COALESCE(SUM(CASE WHEN jel.dr_cr = 'Dr' THEN jel.amount ELSE 0 END), 0) AS total_debit,
             COALESCE(SUM(CASE WHEN jel.dr_cr = 'Cr' THEN jel.amount ELSE 0 END), 0) AS total_credit
      FROM ledgers l
      LEFT JOIN ledger_groups lg ON lg.id = l.group_id
      LEFT JOIN journal_entry_lines jel ON jel.ledger_id = l.id
      GROUP BY l.id, lg.id
      ORDER BY l.id ASC
    `);

    // Calculate current live balance
    const enriched = rows.map(r => {
      const ob = Number(r.opening_balance || 0);
      const isDrNormal = r.dr_cr === 'Dr';
      const dr = Number(r.total_debit || 0);
      const cr = Number(r.total_credit || 0);
      const net = isDrNormal ? (ob + dr - cr) : (ob + cr - dr);
      return {
        ...r,
        total_debit: dr,
        total_credit: cr,
        current_balance: Math.abs(net),
        current_balance_type: net >= 0 ? r.dr_cr : (r.dr_cr === 'Dr' ? 'Cr' : 'Dr')
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error('Error fetching ledgers:', err);
    res.status(500).json({ error: 'Failed to fetch ledgers' });
  }
});

// Get detailed transaction ledger report for a specific ledger
router.get('/:id/transactions', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  const { id } = req.params;
  const { from_date, to_date, academic_year } = req.query;

  try {
    const [ledgers] = await db.query(`
      SELECT l.*, lg.name AS group_name, lg.code AS group_code
      FROM ledgers l
      LEFT JOIN ledger_groups lg ON lg.id = l.group_id
      WHERE l.id = ?
    `, [id]);

    if (ledgers.length === 0) return res.status(404).json({ error: 'Ledger not found' });
    const ledger = ledgers[0];

    let query = `
      SELECT jel.id, jel.dr_cr, jel.amount, jel.narration AS line_narration,
             je.id AS journal_entry_id, je.voucher_no, je.ref_type, je.ref_id,
             je.ref_student_id, je.academic_year, je.entry_date, je.narration AS entry_narration,
             s.first_name, s.last_name, s.registration_no, s.roll_no,
             c.name AS class_name, sec.name AS section_name
      FROM journal_entry_lines jel
      JOIN journal_entries je ON je.id = jel.journal_entry_id
      LEFT JOIN students s ON s.id = je.ref_student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE jel.ledger_id = ? AND je.is_reversed = 0
    `;
    const params = [id];

    if (academic_year) {
      query += ' AND je.academic_year = ?';
      params.push(academic_year);
    }
    if (from_date) {
      query += ' AND je.entry_date >= ?';
      params.push(from_date);
    }
    if (to_date) {
      query += ' AND je.entry_date <= ?';
      params.push(to_date);
    }

    query += ' ORDER BY je.entry_date ASC, jel.id ASC';

    const [lines] = await db.query(query, params);

    // Calculate chronological running balance
    let running = Number(ledger.opening_balance || 0);
    const isDrNormal = ledger.dr_cr === 'Dr';

    const transactions = lines.map(line => {
      const amt = Number(line.amount || 0);
      const isDebit = line.dr_cr === 'Dr';

      if (isDrNormal) {
        running += (isDebit ? amt : -amt);
      } else {
        running += (isDebit ? -amt : amt);
      }

      const studentName = line.first_name ? `${line.first_name} ${line.last_name || ''}`.trim() : null;

      return {
        id: line.id,
        journal_entry_id: line.journal_entry_id,
        date: line.entry_date,
        voucher_no: line.voucher_no,
        ref_type: line.ref_type,
        ref_id: line.ref_id,
        student_name: studentName,
        registration_no: line.registration_no,
        class_name: line.class_name,
        section_name: line.section_name,
        narration: line.line_narration || line.entry_narration,
        debit: isDebit ? amt : 0,
        credit: !isDebit ? amt : 0,
        running_balance: Math.abs(running),
        balance_type: running >= 0 ? ledger.dr_cr : (ledger.dr_cr === 'Dr' ? 'Cr' : 'Dr')
      };
    });

    const totalDr = transactions.reduce((sum, t) => sum + t.debit, 0);
    const totalCr = transactions.reduce((sum, t) => sum + t.credit, 0);

    res.json({
      ledger,
      opening_balance: Number(ledger.opening_balance || 0),
      opening_dr_cr: ledger.dr_cr,
      total_debit: totalDr,
      total_credit: totalCr,
      closing_balance: Math.abs(running),
      closing_dr_cr: running >= 0 ? ledger.dr_cr : (ledger.dr_cr === 'Dr' ? 'Cr' : 'Dr'),
      transactions
    });
  } catch (err) {
    console.error('Error fetching ledger transactions:', err);
    res.status(500).json({ error: 'Failed to fetch ledger transactions' });
  }
});

// Create a new ledger
router.post('/', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { name, alias, code, group_id, opening_balance, dr_cr, status } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO ledgers (name, alias, code, group_id, opening_balance, dr_cr, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, alias, code, group_id, opening_balance || 0, dr_cr, status || 'Active']
    );
    const [newRow] = await db.query('SELECT * FROM ledgers WHERE id = ?', [result.insertId]);
    res.status(201).json(newRow[0]);
  } catch (err) {
    console.error('Error creating ledger:', err);
    res.status(500).json({ error: 'Failed to create ledger' });
  }
});

// Get a specific ledger
router.get('/:id', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM ledgers WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Ledger not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('Error fetching ledger:', err);
    res.status(500).json({ error: 'Failed to fetch ledger' });
  }
});

// Update a ledger
router.put('/:id', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { id } = req.params;
  const { name, alias, code, group_id, opening_balance, dr_cr, status } = req.body;
  try {
    await db.query(
      'UPDATE ledgers SET name = ?, alias = ?, code = ?, group_id = ?, opening_balance = ?, dr_cr = ?, status = ? WHERE id = ?',
      [name, alias, code, group_id, opening_balance, dr_cr, status, id]
    );
    const [rows] = await db.query('SELECT * FROM ledgers WHERE id = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    console.error('Error updating ledger:', err);
    res.status(500).json({ error: 'Failed to update ledger' });
  }
});

// Delete a ledger
router.delete('/:id', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM ledgers WHERE id = ?', [id]);
    res.json({ message: 'Ledger deleted' });
  } catch (err) {
    console.error('Error deleting ledger:', err);
    res.status(500).json({ error: 'Failed to delete ledger' });
  }
});

module.exports = router;
