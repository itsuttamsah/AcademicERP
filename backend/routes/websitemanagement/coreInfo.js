// backend/routes/websitemanagement/coreInfo.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_STAFF = path.join(__dirname, '..', '..', 'uploads', 'website', 'staff');
if (!fs.existsSync(UPLOAD_DIR_STAFF)) fs.mkdirSync(UPLOAD_DIR_STAFF, { recursive: true });

const staffStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_STAFF),
  filename: (req, file, cb) => cb(null, `staff-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadStaff = multer({ storage: staffStorage, limits: { fileSize: 5 * 1024 * 1024 } });

// ==========================================
// 1. VISIONS & MISSION
// ==========================================
router.get('/visions', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_visions ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch visions' });
  }
});

router.post('/visions', uploadStaff.single('image'), async (req, res) => {
  try {
    const { heading, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/staff/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_visions (heading, content, order_no, image_url) VALUES (?, ?, ?, ?)',
      [heading, content || '', parseInt(order_no) || 0, imageUrl]
    );
    res.json({ message: 'Vision created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create vision' });
  }
});

router.delete('/visions/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_visions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Vision deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete vision' });
  }
});

// ==========================================
// 2. PRINCIPAL / CHAIRMAN MESSAGES
// ==========================================
router.get('/messages', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_messages ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

router.post('/messages', uploadStaff.single('image'), async (req, res) => {
  try {
    const { heading, name, designation, qualification, content, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    const imageUrl = req.file ? `/uploads/website/staff/${req.file.filename}` : null;
    const [result] = await db.query(
      `INSERT INTO website_messages (heading, name, designation, qualification, content, image_url, order_no, facebook, twitter, instagram, linkedin, youtube, gmail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [heading, name, designation || '', qualification || '', content || '', imageUrl, parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || '']
    );
    res.json({ message: 'Message created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create message' });
  }
});

router.delete('/messages/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_messages WHERE id = ?', [req.params.id]);
    res.json({ message: 'Message deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

// ==========================================
// 3. TEAM MEMBERS (FACULTY)
// ==========================================
router.get('/team', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_team_members ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

router.post('/team', uploadStaff.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/staff/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_team_members (name, designation, department, qualification, image_url, order_no) VALUES (?, ?, ?, ?, ?, ?)',
      [name, designation || '', department || '', qualification || '', imageUrl, parseInt(order_no) || 0]
    );
    res.json({ message: 'Team member added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add team member' });
  }
});

router.delete('/team/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_team_members WHERE id = ?', [req.params.id]);
    res.json({ message: 'Team member deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete team member' });
  }
});

// ==========================================
// 4. COMMITTEE & GRIEVANCE MEMBERS
// ==========================================
router.get('/committee', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_committee_members ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch committee members' });
  }
});

router.post('/committee', uploadStaff.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/staff/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_committee_members (name, designation, department, qualification, image_url, order_no) VALUES (?, ?, ?, ?, ?, ?)',
      [name, designation || '', department || '', qualification || '', imageUrl, parseInt(order_no) || 0]
    );
    res.json({ message: 'Committee member added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add committee member' });
  }
});

router.delete('/committee/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_committee_members WHERE id = ?', [req.params.id]);
    res.json({ message: 'Committee member deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete committee member' });
  }
});

module.exports = router;
