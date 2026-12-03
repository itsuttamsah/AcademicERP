// backend/routes/websitemanagement/academic.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_ACAD = path.join(__dirname, '..', '..', 'uploads', 'website', 'academic');
if (!fs.existsSync(UPLOAD_DIR_ACAD)) fs.mkdirSync(UPLOAD_DIR_ACAD, { recursive: true });

const acadStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_ACAD),
  filename: (req, file, cb) => cb(null, `acad-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadAcad = multer({ storage: acadStorage, limits: { fileSize: 10 * 1024 * 1024 } });

// ==========================================
// 1. ACADEMIC PROGRAMS
// ==========================================
router.get('/programs', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_academic_programs ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch academic programs' });
  }
});

router.post('/programs', uploadAcad.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/academic/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_academic_programs (heading, description, content, image_url, order_no) VALUES (?, ?, ?, ?, ?)',
      [heading, description || '', content || '', imageUrl, parseInt(order_no) || 0]
    );
    res.json({ message: 'Academic program created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create program' });
  }
});

router.delete('/programs/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_academic_programs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Program deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete program' });
  }
});

// ==========================================
// 2. FACILITIES & INFRASTRUCTURE
// ==========================================
router.get('/facilities', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_facilities ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch facilities' });
  }
});

router.post('/facilities', uploadAcad.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/academic/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_facilities (heading, description, content, image_url, order_no) VALUES (?, ?, ?, ?, ?)',
      [heading, description || '', content || '', imageUrl, parseInt(order_no) || 0]
    );
    res.json({ message: 'Facility created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create facility' });
  }
});

router.delete('/facilities/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_facilities WHERE id = ?', [req.params.id]);
    res.json({ message: 'Facility deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete facility' });
  }
});

// ==========================================
// 3. RULES & REGULATIONS
// ==========================================
router.get('/rules', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_rules ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch rules' });
  }
});

router.post('/rules', async (req, res) => {
  try {
    const { category, rule_title, rule_description, order_no } = req.body;
    const [result] = await db.query(
      'INSERT INTO website_rules (category, rule_title, rule_description, order_no) VALUES (?, ?, ?, ?)',
      [category || 'General', rule_title, rule_description || '', parseInt(order_no) || 0]
    );
    res.json({ message: 'Rule created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create rule' });
  }
});

router.delete('/rules/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_rules WHERE id = ?', [req.params.id]);
    res.json({ message: 'Rule deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

module.exports = router;
