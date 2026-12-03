// backend/routes/websitemanagement/achievements.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_ACH = path.join(__dirname, '..', '..', 'uploads', 'website', 'achievements');
const UPLOAD_DIR_DOCS = path.join(__dirname, '..', '..', 'uploads', 'website', 'downloads');

[UPLOAD_DIR_ACH, UPLOAD_DIR_DOCS].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const achStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_ACH),
  filename: (req, file, cb) => cb(null, `ach-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadAch = multer({ storage: achStorage, limits: { fileSize: 10 * 1024 * 1024 } });

const docStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_DOCS),
  filename: (req, file, cb) => cb(null, `doc-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadDoc = multer({ storage: docStorage, limits: { fileSize: 25 * 1024 * 1024 } });

// ==========================================
// 1. ACHIEVEMENTS & MERIT LIST
// ==========================================
router.get('/achievements', async (req, res) => {
  try {
    const { type } = req.query;
    let sql = 'SELECT id, title AS heading, category, achievement_date, description, content, image_url, sort_order AS order_no, is_active, created_at FROM website_achievements';
    let params = [];
    
    if (type === 'general') {
      sql += ' WHERE category = ?';
      params.push('Our Achievement');
    } else if (type === 'merit') {
      sql += ' WHERE category = ?';
      params.push('Merit Achiever');
    } else if (type) {
      sql += ' WHERE category = ?';
      params.push(type);
    }
    
    sql += ' ORDER BY sort_order ASC, id DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[Achievements API] GET /achievements error:', err);
    res.status(500).json({ error: 'Failed to fetch achievements' });
  }
});

router.post('/achievements', uploadAch.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no, is_active, type } = req.body;
    const imageUrl = req.file ? `/uploads/website/achievements/${req.file.filename}` : null;
    
    // Map frontend 'type' to database 'category'
    let dbCategory = 'Our Achievement';
    if (type === 'merit') dbCategory = 'Merit Achiever';
    else if (type) dbCategory = type;

    const [result] = await db.query(
      `INSERT INTO website_achievements 
       (title, category, achievement_date, description, content, image_url, sort_order, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        heading || '',
        dbCategory,
        req.body.achievement_date || '',
        description || '',
        content || '',
        imageUrl,
        parseInt(order_no) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
      ]
    );
    res.json({ message: 'Achievement created', id: result.insertId });
  } catch (err) {
    console.error('[Achievements API] POST /achievements error:', err);
    res.status(500).json({ error: 'Failed to create achievement' });
  }
});

router.put('/achievements/:id', uploadAch.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { heading, description, content, order_no, is_active, type } = req.body;
    
    let updateFields = ['title = ?', 'description = ?', 'content = ?', 'sort_order = ?', 'is_active = ?'];
    let params = [
      heading || '',
      description || '',
      content || '',
      parseInt(order_no) || 0,
      is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
    ];

    if (type) {
      let dbCategory = 'Our Achievement';
      if (type === 'merit') dbCategory = 'Merit Achiever';
      else dbCategory = type;
      updateFields.push('category = ?');
      params.push(dbCategory);
    }

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/achievements/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_achievements SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Achievement updated successfully' });
  } catch (err) {
    console.error('[Achievements API] PUT /achievements/:id error:', err);
    res.status(500).json({ error: 'Failed to update achievement' });
  }
});

router.delete('/achievements/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_achievements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Achievement deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete achievement' });
  }
});

// ==========================================
// 2. PROUD ALUMNI
// ==========================================
router.get('/alumni', async (req, res) => {
  try {
    const { proud } = req.query;
    let sql = 'SELECT id, name, batch, passing_year, profession, achievement, is_proud, order_no, photo_url, is_active FROM website_alumni';
    let params = [];

    if (proud === 'true') {
      sql += ' WHERE is_proud = 1';
    }

    sql += ' ORDER BY order_no ASC, id DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[Achievements API] GET /alumni error:', err);
    res.status(500).json({ error: 'Failed to fetch alumni' });
  }
});

router.post('/alumni', uploadAch.single('photo'), async (req, res) => {
  try {
    const { name, batch, passing_year, profession, achievement, is_proud, order_no, is_active } = req.body;
    const photoUrl = req.file ? `/uploads/website/achievements/${req.file.filename}` : null;
    
    const [result] = await db.query(
      `INSERT INTO website_alumni 
       (name, batch, passing_year, profession, achievement, photo_url, is_proud, order_no, is_active) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name || '',
        batch || '',
        passing_year || '',
        profession || '',
        achievement || '',
        photoUrl,
        is_proud === 'true' || is_proud === true || is_proud === '1' ? 1 : 0,
        parseInt(order_no) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
      ]
    );
    res.json({ message: 'Alumni record added', id: result.insertId });
  } catch (err) {
    console.error('[Achievements API] POST /alumni error:', err);
    res.status(500).json({ error: 'Failed to add alumni' });
  }
});

router.put('/alumni/:id', uploadAch.single('photo'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, batch, passing_year, profession, achievement, is_proud, order_no, is_active } = req.body;

    let updateFields = [];
    let params = [];

    // Support both full form updates and simple inline toggles (like toggleProud which sends json with just is_proud)
    if (name !== undefined) {
      updateFields.push('name = ?', 'batch = ?', 'passing_year = ?', 'profession = ?', 'achievement = ?', 'order_no = ?', 'is_active = ?');
      params.push(
        name || '',
        batch || '',
        passing_year || '',
        profession || '',
        achievement || '',
        parseInt(order_no) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
      );
    }

    if (is_proud !== undefined) {
      updateFields.push('is_proud = ?');
      params.push(is_proud === 'true' || is_proud === true || is_proud === '1' ? 1 : 0);
    }

    if (req.file) {
      updateFields.push('photo_url = ?');
      params.push(`/uploads/website/achievements/${req.file.filename}`);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    params.push(id);
    await db.query(`UPDATE website_alumni SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Alumni record updated successfully' });
  } catch (err) {
    console.error('[Achievements API] PUT /alumni/:id error:', err);
    res.status(500).json({ error: 'Failed to update alumni' });
  }
});

router.delete('/alumni/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_alumni WHERE id = ?', [req.params.id]);
    res.json({ message: 'Alumni deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete alumni' });
  }
});

// ==========================================
// 3. DOWNLOADS & DISCLOSURES
// ==========================================
router.get('/downloads', async (req, res) => {
  try {
    const { type } = req.query;
    let sql = 'SELECT id, title, category, file_url, file_type, sort_order AS order_no, is_active FROM website_downloads';
    let params = [];

    if (type) {
      sql += ' WHERE category = ?';
      params.push(type);
    }

    sql += ' ORDER BY sort_order ASC, id DESC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[Achievements API] GET /downloads error:', err);
    res.status(500).json({ error: 'Failed to fetch downloads' });
  }
});

router.post('/downloads', uploadDoc.single('file'), async (req, res) => {
  try {
    const { title, order_no, is_active, type } = req.body;
    if (!req.file) return res.status(400).json({ error: 'File attachment is required' });

    const fileUrl = `/uploads/website/downloads/${req.file.filename}`;
    const fileType = path.extname(req.file.originalname).replace('.', '').toUpperCase();

    const [result] = await db.query(
      'INSERT INTO website_downloads (title, category, file_url, file_type, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [
        title || '',
        type || 'Other',
        fileUrl,
        fileType,
        parseInt(order_no) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
      ]
    );
    res.json({ message: 'Download item created', id: result.insertId });
  } catch (err) {
    console.error('[Achievements API] POST /downloads error:', err);
    res.status(500).json({ error: 'Failed to add download document' });
  }
});

router.put('/downloads/:id', uploadDoc.single('file'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, order_no, is_active, type } = req.body;

    let updateFields = ['title = ?', 'sort_order = ?', 'is_active = ?'];
    let params = [
      title || '',
      parseInt(order_no) || 0,
      is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
    ];

    if (type) {
      updateFields.push('category = ?');
      params.push(type);
    }

    if (req.file) {
      const fileUrl = `/uploads/website/downloads/${req.file.filename}`;
      const fileType = path.extname(req.file.originalname).replace('.', '').toUpperCase();
      updateFields.push('file_url = ?', 'file_type = ?');
      params.push(fileUrl, fileType);
    }

    params.push(id);
    await db.query(`UPDATE website_downloads SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Download document updated successfully' });
  } catch (err) {
    console.error('[Achievements API] PUT /downloads/:id error:', err);
    res.status(500).json({ error: 'Failed to update download document' });
  }
});

router.delete('/downloads/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_downloads WHERE id = ?', [req.params.id]);
    res.json({ message: 'Download document deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete download document' });
  }
});

module.exports = router;
