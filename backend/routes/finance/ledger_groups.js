const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// List all ledger groups
router.get('/', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM ledger_groups ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching ledger groups:', err);
    res.status(500).json({ error: 'Failed to fetch ledger groups' });
  }
});

// Create a new ledger group
router.post('/', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { name, code, type, status } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO ledger_groups (name, code, type, status) VALUES (?, ?, ?, ?)',
      [name, code, type, status || 'Active']
    );
    const [newRow] = await db.query('SELECT * FROM ledger_groups WHERE id = ?', [result.insertId]);
    res.status(201).json(newRow[0]);
  } catch (err) {
    console.error('Error creating ledger group:', err);
    res.status(500).json({ error: 'Failed to create ledger group' });
  }
});

// Get a specific ledger group
router.get('/:id', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM ledger_groups WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Ledger group not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('Error fetching ledger group:', err);
    res.status(500).json({ error: 'Failed to fetch ledger group' });
  }
});

// Update a ledger group
router.put('/:id', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { id } = req.params;
  const { name, code, type, status } = req.body;
  try {
    await db.query(
      'UPDATE ledger_groups SET name = ?, code = ?, type = ?, status = ? WHERE id = ?',
      [name, code, type, status, id]
    );
    const [rows] = await db.query('SELECT * FROM ledger_groups WHERE id = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    console.error('Error updating ledger group:', err);
    res.status(500).json({ error: 'Failed to update ledger group' });
  }
});

// Delete a ledger group (only if no ledgers reference it)
router.delete('/:id', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { id } = req.params;
  try {
    const [usage] = await db.query('SELECT COUNT(*) AS cnt FROM ledgers WHERE group_id = ?', [id]);
    if (usage[0].cnt > 0) {
      return res.status(400).json({ error: 'Cannot delete ledger group with associated ledgers' });
    }
    await db.query('DELETE FROM ledger_groups WHERE id = ?', [id]);
    res.json({ message: 'Ledger group deleted' });
  } catch (err) {
    console.error('Error deleting ledger group:', err);
    res.status(500).json({ error: 'Failed to delete ledger group' });
  }
});

module.exports = router;
