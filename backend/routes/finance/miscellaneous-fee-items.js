const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

// GET /api/miscellaneous-fee-items?academic_year_id=1
router.get('/', requireRole('admin', 'superadmin', 'accountant', 'coordinator'), async (req, res) => {
  const { academic_year_id } = req.query;
  if (!academic_year_id) {
    return res.status(400).json({ error: 'academic_year_id is required' });
  }
  try {
    const [rows] = await db.query(
      'SELECT fee_item_id, notes FROM miscellaneous_fee_items WHERE academic_year_id = ?',
      [academic_year_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('[miscellaneous-fee-items] GET error:', err);
    res.status(500).json({ error: 'Failed to fetch miscellaneous fee items' });
  }
});

// POST /api/miscellaneous-fee-items
// Body: { academic_year_id, mappings: [{ fee_item_id, notes }] }
router.post('/', requireRole('admin', 'superadmin', 'accountant'), async (req, res) => {
  const { academic_year_id, mappings } = req.body;
  if (!academic_year_id || !Array.isArray(mappings)) {
    return res.status(400).json({ error: 'invalid payload' });
  }
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM miscellaneous_fee_items WHERE academic_year_id = ?', [academic_year_id]);
    if (mappings.length) {
      const insertVals = mappings.map(m => [academic_year_id, m.fee_item_id, m.notes || null]);
      await conn.query(
        'INSERT INTO miscellaneous_fee_items (academic_year_id, fee_item_id, notes) VALUES ?',
        [insertVals]
      );
    }
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error('[miscellaneous-fee-items] POST error:', err);
    res.status(500).json({ error: 'Failed to save miscellaneous fee items' });
  } finally {
    conn.release();
  }
});

module.exports = router;
