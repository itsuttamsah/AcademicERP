// backend/routes/websitemanagement/media.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_SLIDERS = path.join(__dirname, '..', '..', 'uploads', 'website', 'sliders');
const UPLOAD_DIR_MEDIA = path.join(__dirname, '..', '..', 'uploads', 'website', 'media');
const UPLOAD_DIR_BANNERS = path.join(__dirname, '..', '..', 'uploads', 'website', 'banners');

[UPLOAD_DIR_SLIDERS, UPLOAD_DIR_MEDIA, UPLOAD_DIR_BANNERS].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const sliderStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_SLIDERS),
  filename: (req, file, cb) => cb(null, `slider-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const imageFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype) && ALLOWED_IMAGE_EXTS.includes(ext)) {
    return cb(null, true);
  }
  return cb(new Error('Only valid images (.jpg, .jpeg, .png, .webp) are allowed'));
};

const uploadSlider = multer({ storage: sliderStorage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: imageFilter });

const mediaStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_MEDIA),
  filename: (req, file, cb) => cb(null, `media-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadMedia = multer({ storage: mediaStorage, limits: { fileSize: 15 * 1024 * 1024 }, fileFilter: imageFilter });

const bannerStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_BANNERS),
  filename: (req, file, cb) => cb(null, `banner-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadBanner = multer({
  storage: bannerStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB banner uploads
  fileFilter: imageFilter
});

const handleBannerUpload = (req, res, next) => {
  uploadBanner.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'Banner image is too large. Please upload an image under 25MB.' });
      }
      return res.status(400).json({ error: err.message || 'Invalid banner upload.' });
    }
    next();
  });
};

async function ensureWebsiteBannerSchema() {
  try {
    const [cols] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'website_banners'`
    );
    const existingCols = cols.map(c => c.COLUMN_NAME.toLowerCase());

    const columnsToAdd = [
      { name: 'description', sql: `ALTER TABLE website_banners ADD COLUMN description TEXT AFTER title` },
      { name: 'button_text', sql: `ALTER TABLE website_banners ADD COLUMN button_text VARCHAR(100) NOT NULL DEFAULT 'Learn More'` },
      { name: 'start_date', sql: `ALTER TABLE website_banners ADD COLUMN start_date DATE NULL` },
      { name: 'end_date', sql: `ALTER TABLE website_banners ADD COLUMN end_date DATE NULL` },
      { name: 'display_each_time', sql: `ALTER TABLE website_banners ADD COLUMN display_each_time TINYINT(1) NOT NULL DEFAULT 1` },
      { name: 'for_online_registration', sql: `ALTER TABLE website_banners ADD COLUMN for_online_registration TINYINT(1) NOT NULL DEFAULT 0` }
    ];

    for (const col of columnsToAdd) {
      if (!existingCols.includes(col.name.toLowerCase())) {
        try {
          await db.query(col.sql);
        } catch (colErr) {
          console.error(`[Media Routes] Failed to add column ${col.name}:`, colErr.message);
        }
      }
    }
  } catch (err) {
    console.error('[Media Routes] Banner schema ensure failed:', err.message);
  }
}

// ==========================================
// 1. SLIDERS API
// ==========================================
router.get('/sliders', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_sliders ORDER BY sort_order ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch sliders' });
  }
});

router.post('/sliders', uploadSlider.single('image'), async (req, res) => {
  try {
    const { title, subtitle, button_text, button_link, sort_order, is_active } = req.body;
    if (!req.file) return res.status(400).json({ error: 'Slider image is required' });

    const imageUrl = `/uploads/website/sliders/${req.file.filename}`;
    const [result] = await db.query(
      `INSERT INTO website_sliders (title, subtitle, image_url, button_text, button_link, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title || '', subtitle || '', imageUrl, button_text || '', button_link || '', parseInt(sort_order) || 0, is_active === 'false' || is_active === false ? 0 : 1]
    );
    res.json({ message: 'Slider added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create slider' });
  }
});

router.put('/sliders/:id', uploadSlider.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subtitle, button_text, button_link, sort_order, is_active } = req.body;

    let updateFields = ['title = ?', 'subtitle = ?', 'button_text = ?', 'button_link = ?', 'sort_order = ?', 'is_active = ?'];
    let params = [title || '', subtitle || '', button_text || '', button_link || '', parseInt(sort_order) || 0, is_active === 'false' || is_active === false ? 0 : 1];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/sliders/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_sliders SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Slider updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update slider' });
  }
});

router.delete('/sliders/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_sliders WHERE id = ?', [req.params.id]);
    res.json({ message: 'Slider deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete slider' });
  }
});

// ==========================================
// 2. BANNERS API
// ==========================================
router.get('/banners', async (req, res) => {
  try {
    await ensureWebsiteBannerSchema();
    const [rows] = await db.query('SELECT * FROM website_banners ORDER BY sort_order ASC, id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[Media Routes] GET /banners error:', err);
    res.status(500).json({ error: 'Failed to fetch banners' });
  }
});

router.post('/banners', handleBannerUpload, async (req, res) => {
  try {
    await ensureWebsiteBannerSchema();
    const { title, description, link_url, button_text, start_date, end_date, sort_order, is_active, display_each_time, for_online_registration } = req.body;
    if (!req.file) return res.status(400).json({ error: 'Banner image is required' });

    const imageUrl = `/uploads/website/banners/${req.file.filename}`;
    const [result] = await db.query(
      `INSERT INTO website_banners 
       (title, description, image_url, link_url, button_text, start_date, end_date, sort_order, is_active, display_each_time, for_online_registration)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title || '',
        description || '',
        imageUrl,
        link_url || '',
        button_text || 'Learn More',
        start_date || null,
        end_date || null,
        parseInt(sort_order) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1,
        display_each_time === 'false' || display_each_time === false || display_each_time === '0' ? 0 : 1,
        for_online_registration === 'true' || for_online_registration === true || for_online_registration === '1' ? 1 : 0
      ]
    );
    res.json({ message: 'Banner added successfully', id: result.insertId });
  } catch (err) {
    console.error('[Media Routes] POST /banners error:', err);
    res.status(500).json({ error: 'Failed to create banner' });
  }
});

router.put('/banners/:id', handleBannerUpload, async (req, res) => {
  try {
    await ensureWebsiteBannerSchema();
    const { id } = req.params;
    const { title, description, link_url, button_text, start_date, end_date, sort_order, is_active, display_each_time, for_online_registration } = req.body;

    let updateFields = [
      'title = ?', 'description = ?', 'link_url = ?', 'button_text = ?', 
      'start_date = ?', 'end_date = ?', 'sort_order = ?', 'is_active = ?', 
      'display_each_time = ?', 'for_online_registration = ?'
    ];
    let params = [
      title || '',
      description || '',
      link_url || '',
      button_text || 'Learn More',
      start_date || null,
      end_date || null,
      parseInt(sort_order) || 0,
      is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1,
      display_each_time === 'false' || display_each_time === false || display_each_time === '0' ? 0 : 1,
      for_online_registration === 'true' || for_online_registration === true || for_online_registration === '1' ? 1 : 0
    ];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/banners/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_banners SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Banner updated successfully' });
  } catch (err) {
    console.error('[Media Routes] PUT /banners/:id error:', err);
    res.status(500).json({ error: 'Failed to update banner' });
  }
});

router.delete('/banners/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_banners WHERE id = ?', [req.params.id]);
    res.json({ message: 'Banner deleted successfully' });
  } catch (err) {
    console.error('[Media Routes] DELETE /banners/:id error:', err);
    res.status(500).json({ error: 'Failed to delete banner' });
  }
});

// ==========================================
// 3. ALBUMS & GALLERY API
// ==========================================
router.get('/albums', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_albums ORDER BY sort_order ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch albums' });
  }
});

const handleAlbumUpload = (req, res, next) => {
  uploadMedia.fields([{ name: 'cover', maxCount: 1 }, { name: 'image', maxCount: 1 }])(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (req.files) {
      req.file = req.files.cover?.[0] || req.files.image?.[0] || null;
    }
    next();
  });
};

router.post('/albums', handleAlbumUpload, async (req, res) => {
  try {
    const { title, description, sort_order, is_active } = req.body;
    const coverImage = req.file ? `/uploads/website/media/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_albums (title, description, cover_image, sort_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [title, description || '', coverImage, parseInt(sort_order) || 0, is_active === 'false' || is_active === false ? 0 : 1]
    );
    res.json({ message: 'Album created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create album' });
  }
});

router.put('/albums/:id', handleAlbumUpload, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, sort_order, is_active } = req.body;
    let updateFields = ['title = ?', 'description = ?', 'sort_order = ?', 'is_active = ?'];
    let params = [title, description || '', parseInt(sort_order) || 0, is_active === 'false' || is_active === false ? 0 : 1];
    if (req.file) {
      updateFields.push('cover_image = ?');
      params.push(`/uploads/website/media/${req.file.filename}`);
    }
    params.push(id);
    await db.query(`UPDATE website_albums SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Album updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update album' });
  }
});

router.delete('/albums/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_gallery WHERE album_id = ?', [req.params.id]);
    await db.query('DELETE FROM website_albums WHERE id = ?', [req.params.id]);
    res.json({ message: 'Album deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete album' });
  }
});

router.get('/gallery/:albumId', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_gallery WHERE album_id = ? ORDER BY sort_order ASC, id DESC', [req.params.albumId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch gallery photos' });
  }
});

// Single photo upload (used by AlbumSetup frontend)
router.post('/gallery', uploadMedia.single('image'), async (req, res) => {
  try {
    const { album_id, title, sort_order, is_active } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No photo uploaded' });
    const imgUrl = `/uploads/website/media/${req.file.filename}`;
    await db.query(
      'INSERT INTO website_gallery (album_id, title, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [album_id, title || '', imgUrl, parseInt(sort_order) || 0, is_active === 'false' || is_active === false ? 0 : 1]
    );
    res.json({ message: 'Photo added to album' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload photo' });
  }
});

// Bulk photo upload via URL param
router.post('/gallery/:albumId', uploadMedia.array('photos', 10), async (req, res) => {
  try {
    const { albumId } = req.params;
    if (!req.files || !req.files.length) return res.status(400).json({ error: 'No photos uploaded' });
    for (let file of req.files) {
      const imgUrl = `/uploads/website/media/${file.filename}`;
      await db.query('INSERT INTO website_gallery (album_id, title, image_url) VALUES (?, ?, ?)', [albumId, file.originalname, imgUrl]);
    }
    res.json({ message: 'Photos added to album' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload gallery photos' });
  }
});

// Delete photo by id (both /gallery/:id and /gallery/photo/:id for compatibility)
const handlePhotoDelete = async (req, res) => {
  try {
    await db.query('DELETE FROM website_gallery WHERE id = ?', [req.params.id]);
    res.json({ message: 'Photo deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete photo' });
  }
};
router.delete('/gallery/:id', handlePhotoDelete);
router.delete('/gallery/photo/:id', handlePhotoDelete);

// ==========================================
// 4. VIDEO GALLERY API
// ==========================================
router.get('/videos', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_videos ORDER BY sort_order ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch videos' });
  }
});

router.post('/videos', async (req, res) => {
  try {
    const { title, video_url, thumbnail_url, sort_order, is_active } = req.body;
    const [result] = await db.query(
      'INSERT INTO website_videos (title, video_url, thumbnail_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [title, video_url, thumbnail_url || '', parseInt(sort_order) || 0, is_active ? 1 : 0]
    );
    res.json({ message: 'Video added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save video' });
  }
});

router.put('/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, video_url, thumbnail_url, sort_order, is_active } = req.body;
    await db.query(
      'UPDATE website_videos SET title = ?, video_url = ?, thumbnail_url = ?, sort_order = ?, is_active = ? WHERE id = ?',
      [title, video_url, thumbnail_url || '', parseInt(sort_order) || 0, is_active ? 1 : 0, id]
    );
    res.json({ message: 'Video updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update video' });
  }
});

router.delete('/videos/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_videos WHERE id = ?', [req.params.id]);
    res.json({ message: 'Video deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete video' });
  }
});

module.exports = router;
