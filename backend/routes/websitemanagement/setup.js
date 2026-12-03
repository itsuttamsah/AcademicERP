// backend/routes/websitemanagement/setup.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_CONFIG = path.join(__dirname, '..', '..', 'uploads', 'website', 'config');
if (!fs.existsSync(UPLOAD_DIR_CONFIG)) fs.mkdirSync(UPLOAD_DIR_CONFIG, { recursive: true });

const configStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_CONFIG),
  filename: (req, file, cb) => cb(null, `logo-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadConfig = multer({ storage: configStorage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET all website settings key-values
router.get('/settings', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT setting_key, setting_value FROM website_settings');
    const settingsMap = {};
    rows.forEach(r => {
      settingsMap[r.setting_key] = r.setting_value;
    });
    res.json(settingsMap);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch website settings' });
  }
});

// Save or Update website settings
router.post('/settings', uploadConfig.single('logo'), async (req, res) => {
  try {
    const settings = { ...req.body };
    if (req.file) {
      settings['site_logo'] = `/uploads/website/config/${req.file.filename}`;
    }

    for (const [key, val] of Object.entries(settings)) {
      await db.query(
        `INSERT INTO website_settings (setting_key, setting_value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [key, typeof val === 'object' ? JSON.stringify(val) : String(val)]
      );
    }
    res.json({ message: 'Settings saved successfully' });
  } catch (err) {
    console.error('[Setup Routes] POST /settings error:', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

// Settings Logo / Favicon Upload
// Maps to HeaderDetailsSetup and FooterSetup settings upload calls
router.post('/settings/upload', uploadConfig.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }
    const fileUrl = `/uploads/website/config/${req.file.filename}`;
    res.json({ url: fileUrl });
  } catch (err) {
    console.error('[Setup Routes] POST /settings/upload error:', err);
    res.status(500).json({ error: 'Failed to upload settings image' });
  }
});

// ==========================================
// CATEGORIES API
// ==========================================
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_categories ORDER BY name ASC');
    res.json(rows);
  } catch (err) {
    console.error('[Setup Routes] GET /categories error:', err);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, description, is_active } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });

    const [result] = await db.query(
      'INSERT INTO website_categories (name, description, is_active) VALUES (?, ?, ?)',
      [name, description || '', is_active === false || is_active === 'false' || is_active === '0' ? 0 : 1]
    );
    res.json({ message: 'Category created successfully', id: result.insertId });
  } catch (err) {
    console.error('[Setup Routes] POST /categories error:', err);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, is_active } = req.body;

    await db.query(
      'UPDATE website_categories SET name = ?, description = ?, is_active = ? WHERE id = ?',
      [name, description || '', is_active === false || is_active === 'false' || is_active === '0' ? 0 : 1, id]
    );
    res.json({ message: 'Category updated successfully' });
  } catch (err) {
    console.error('[Setup Routes] PUT /categories/:id error:', err);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_categories WHERE id = ?', [req.params.id]);
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    console.error('[Setup Routes] DELETE /categories/:id error:', err);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;
