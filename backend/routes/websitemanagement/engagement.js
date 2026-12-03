// backend/routes/websitemanagement/engagement.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

// Ensure Upload Directories Exist
const UPLOAD_DIR_NOTICES = path.join(__dirname, '..', '..', 'uploads', 'website', 'notices');
const UPLOAD_DIR_NEWS = path.join(__dirname, '..', '..', 'uploads', 'website', 'news');
const UPLOAD_DIR_WISHES = path.join(__dirname, '..', '..', 'uploads', 'website', 'wishes');
const UPLOAD_DIR_TESTIMONIALS = path.join(__dirname, '..', '..', 'uploads', 'website', 'testimonials');

[UPLOAD_DIR_NOTICES, UPLOAD_DIR_NEWS, UPLOAD_DIR_WISHES, UPLOAD_DIR_TESTIMONIALS].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Configure Multer Storages
const noticeStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_NOTICES),
  filename: (req, file, cb) => cb(null, `notice-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadNotice = multer({ storage: noticeStorage, limits: { fileSize: 10 * 1024 * 1024 } });

const newsStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_NEWS),
  filename: (req, file, cb) => cb(null, `news-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadNews = multer({ storage: newsStorage, limits: { fileSize: 10 * 1024 * 1024 } });

const wishesStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_WISHES),
  filename: (req, file, cb) => cb(null, `wish-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadWishes = multer({ storage: wishesStorage, limits: { fileSize: 5 * 1024 * 1024 } });

const testimonialStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_TESTIMONIALS),
  filename: (req, file, cb) => cb(null, `testimonial-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadTestimonial = multer({ storage: testimonialStorage, limits: { fileSize: 5 * 1024 * 1024 } });

// ==========================================
// 1. NOTICES API (Multi-channel: Website, Mobile App, Popup)
// ==========================================
router.get('/notices', async (req, res) => {
  try {
    const { category, search } = req.query;
    let sql = 'SELECT * FROM website_notices';
    let where = [];
    let params = [];

    if (category && category !== 'All') {
      where.push('category = ?');
      params.push(category);
    }
    if (search) {
      where.push('(heading LIKE ? OR content LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY order_no ASC, id DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[Engagement Routes] GET /notices error:', err);
    res.status(500).json({ error: 'Failed to fetch notices' });
  }
});

router.post('/notices', uploadNotice.single('image'), async (req, res) => {
  try {
    const {
      heading, description, content, event_date, category, order_no,
      show_on_website, show_on_app, show_as_popup_banner, valid_from, valid_until, is_active
    } = req.body;

    if (!heading) return res.status(400).json({ error: 'Heading is required' });

    const imageUrl = req.file ? `/uploads/website/notices/${req.file.filename}` : null;

    const [result] = await db.query(
      `INSERT INTO website_notices 
       (heading, description, content, event_date, category, image_url, order_no, show_on_website, show_on_app, show_as_popup_banner, valid_from, valid_until, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        heading, description || '', content || '', event_date || '', category || 'General',
        imageUrl, parseInt(order_no) || 0,
        show_on_website === 'false' || show_on_website === false ? 0 : 1,
        show_on_app === 'false' || show_on_app === false ? 0 : 1,
        show_as_popup_banner === 'true' || show_as_popup_banner === true ? 1 : 0,
        valid_from || null, valid_until || null,
        is_active === 'false' || is_active === false ? 0 : 1
      ]
    );
    res.json({ message: 'Notice created successfully', id: result.insertId });
  } catch (err) {
    console.error('[Engagement Routes] POST /notices error:', err);
    res.status(500).json({ error: 'Failed to create notice' });
  }
});

router.put('/notices/:id', uploadNotice.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      heading, description, content, event_date, category, order_no,
      show_on_website, show_on_app, show_as_popup_banner, valid_from, valid_until, is_active
    } = req.body;

    let updateFields = [
      'heading = ?', 'description = ?', 'content = ?', 'event_date = ?', 'category = ?',
      'order_no = ?', 'show_on_website = ?', 'show_on_app = ?', 'show_as_popup_banner = ?',
      'valid_from = ?', 'valid_until = ?', 'is_active = ?'
    ];
    let params = [
      heading, description || '', content || '', event_date || '', category || 'General',
      parseInt(order_no) || 0,
      show_on_website === 'false' || show_on_website === false ? 0 : 1,
      show_on_app === 'false' || show_on_app === false ? 0 : 1,
      show_as_popup_banner === 'true' || show_as_popup_banner === true ? 1 : 0,
      valid_from || null, valid_until || null,
      is_active === 'false' || is_active === false ? 0 : 1
    ];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/notices/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_notices SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Notice updated successfully' });
  } catch (err) {
    console.error('[Engagement Routes] PUT /notices/:id error:', err);
    res.status(500).json({ error: 'Failed to update notice' });
  }
});

router.delete('/notices/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_notices WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notice deleted successfully' });
  } catch (err) {
    console.error('[Engagement Routes] DELETE /notices/:id error:', err);
    res.status(500).json({ error: 'Failed to delete notice' });
  }
});

// ==========================================
// 2. NEWS & POSTS API (Website + Mobile App)
// ==========================================
router.get('/news', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_news ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[Engagement Routes] GET /news error:', err);
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

router.post('/news', uploadNews.single('image'), async (req, res) => {
  try {
    const { heading, description, content, event_date, category, author_name, order_no, show_on_website, show_on_app, is_active } = req.body;
    if (!heading) return res.status(400).json({ error: 'Heading is required' });

    const imageUrl = req.file ? `/uploads/website/news/${req.file.filename}` : null;

    const [result] = await db.query(
      `INSERT INTO website_news 
       (heading, description, content, event_date, category, author_name, image_url, order_no, show_on_website, show_on_app, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        heading, description || '', content || '', event_date || '', category || 'General', author_name || 'Admin',
        imageUrl, parseInt(order_no) || 0,
        show_on_website === 'false' || show_on_website === false ? 0 : 1,
        show_on_app === 'false' || show_on_app === false ? 0 : 1,
        is_active === 'false' || is_active === false ? 0 : 1
      ]
    );
    res.json({ message: 'News post created successfully', id: result.insertId });
  } catch (err) {
    console.error('[Engagement Routes] POST /news error:', err);
    res.status(500).json({ error: 'Failed to create news post' });
  }
});

router.put('/news/:id', uploadNews.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { heading, description, content, event_date, category, author_name, order_no, show_on_website, show_on_app, is_active } = req.body;

    let updateFields = [
      'heading = ?', 'description = ?', 'content = ?', 'event_date = ?', 'category = ?',
      'author_name = ?', 'order_no = ?', 'show_on_website = ?', 'show_on_app = ?', 'is_active = ?'
    ];
    let params = [
      heading, description || '', content || '', event_date || '', category || 'General', author_name || 'Admin',
      parseInt(order_no) || 0,
      show_on_website === 'false' || show_on_website === false ? 0 : 1,
      show_on_app === 'false' || show_on_app === false ? 0 : 1,
      is_active === 'false' || is_active === false ? 0 : 1
    ];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/news/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_news SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'News post updated successfully' });
  } catch (err) {
    console.error('[Engagement Routes] PUT /news/:id error:', err);
    res.status(500).json({ error: 'Failed to update news post' });
  }
});

router.delete('/news/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_news WHERE id = ?', [req.params.id]);
    res.json({ message: 'News post deleted successfully' });
  } catch (err) {
    console.error('[Engagement Routes] DELETE /news/:id error:', err);
    res.status(500).json({ error: 'Failed to delete news post' });
  }
});

// ==========================================
// 3. WISHES & DAILY QUOTES API (Website + App Greetings)
// ==========================================
router.get('/wishes', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_quotes_wishes ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[Engagement Routes] GET /wishes error:', err);
    res.status(500).json({ error: 'Failed to fetch quotes & wishes' });
  }
});

router.post('/wishes', uploadWishes.single('image'), async (req, res) => {
  try {
    const { quote_text, author_name, author_designation, category, order_no, show_on_website, show_on_app, is_active } = req.body;
    if (!quote_text || !author_name) return res.status(400).json({ error: 'Quote text and Author name are required' });

    const imageUrl = req.file ? `/uploads/website/wishes/${req.file.filename}` : null;

    const [result] = await db.query(
      `INSERT INTO website_quotes_wishes
       (quote_text, author_name, author_designation, image_url, category, order_no, show_on_website, show_on_app, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quote_text, author_name, author_designation || '', imageUrl, category || 'Quote', parseInt(order_no) || 0,
        show_on_website === 'false' || show_on_website === false ? 0 : 1,
        show_on_app === 'false' || show_on_app === false ? 0 : 1,
        is_active === 'false' || is_active === false ? 0 : 1
      ]
    );
    res.json({ message: 'Wish/Quote created successfully', id: result.insertId });
  } catch (err) {
    console.error('[Engagement Routes] POST /wishes error:', err);
    res.status(500).json({ error: 'Failed to create wish/quote' });
  }
});

router.put('/wishes/:id', uploadWishes.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { quote_text, author_name, author_designation, category, order_no, show_on_website, show_on_app, is_active } = req.body;

    let updateFields = [
      'quote_text = ?', 'author_name = ?', 'author_designation = ?', 'category = ?',
      'order_no = ?', 'show_on_website = ?', 'show_on_app = ?', 'is_active = ?'
    ];
    let params = [
      quote_text, author_name, author_designation || '', category || 'Quote', parseInt(order_no) || 0,
      show_on_website === 'false' || show_on_website === false ? 0 : 1,
      show_on_app === 'false' || show_on_app === false ? 0 : 1,
      is_active === 'false' || is_active === false ? 0 : 1
    ];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/wishes/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_quotes_wishes SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Wish/Quote updated successfully' });
  } catch (err) {
    console.error('[Engagement Routes] PUT /wishes/:id error:', err);
    res.status(500).json({ error: 'Failed to update wish/quote' });
  }
});

router.delete('/wishes/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_quotes_wishes WHERE id = ?', [req.params.id]);
    res.json({ message: 'Wish/Quote deleted successfully' });
  } catch (err) {
    console.error('[Engagement Routes] DELETE /wishes/:id error:', err);
    res.status(500).json({ error: 'Failed to delete wish/quote' });
  }
});

// ==========================================
// 4. TESTIMONIALS API
// ==========================================
router.get('/testimonials', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_testimonials ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[Engagement Routes] GET /testimonials error:', err);
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
});

router.post('/testimonials', uploadTestimonial.single('image'), async (req, res) => {
  try {
    const { client_name, client_designation, message, rating, order_no, is_active } = req.body;
    if (!client_name || !message) return res.status(400).json({ error: 'Client name and message are required' });

    const imageUrl = req.file ? `/uploads/website/testimonials/${req.file.filename}` : null;

    const [result] = await db.query(
      `INSERT INTO website_testimonials 
       (client_name, client_designation, message, rating, image_url, order_no, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        client_name,
        client_designation || '',
        message,
        parseInt(rating) || 5,
        imageUrl,
        parseInt(order_no) || 0,
        is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
      ]
    );
    res.json({ message: 'Testimonial created successfully', id: result.insertId });
  } catch (err) {
    console.error('[Engagement Routes] POST /testimonials error:', err);
    res.status(500).json({ error: 'Failed to create testimonial' });
  }
});

router.put('/testimonials/:id', uploadTestimonial.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { client_name, client_designation, message, rating, order_no, is_active } = req.body;

    let updateFields = [
      'client_name = ?', 'client_designation = ?', 'message = ?', 'rating = ?', 'order_no = ?', 'is_active = ?'
    ];
    let params = [
      client_name,
      client_designation || '',
      message,
      parseInt(rating) || 5,
      parseInt(order_no) || 0,
      is_active === 'false' || is_active === false || is_active === '0' ? 0 : 1
    ];

    if (req.file) {
      updateFields.push('image_url = ?');
      params.push(`/uploads/website/testimonials/${req.file.filename}`);
    }

    params.push(id);
    await db.query(`UPDATE website_testimonials SET ${updateFields.join(', ')} WHERE id = ?`, params);
    res.json({ message: 'Testimonial updated successfully' });
  } catch (err) {
    console.error('[Engagement Routes] PUT /testimonials/:id error:', err);
    res.status(500).json({ error: 'Failed to update testimonial' });
  }
});

router.delete('/testimonials/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_testimonials WHERE id = ?', [req.params.id]);
    res.json({ message: 'Testimonial deleted successfully' });
  } catch (err) {
    console.error('[Engagement Routes] DELETE /testimonials/:id error:', err);
    res.status(500).json({ error: 'Failed to delete testimonial' });
  }
});

// ==========================================
// 5. FEEDBACK & INBOX MESSAGES
// ==========================================
router.get('/feedback', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_feedback ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    console.error('[Engagement Routes] GET /feedback error:', err);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

router.put('/feedback/:id/read', async (req, res) => {
  try {
    await db.query('UPDATE website_feedback SET is_read = 1 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Feedback marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update feedback status' });
  }
});

router.delete('/feedback/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_feedback WHERE id = ?', [req.params.id]);
    res.json({ message: 'Feedback deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete feedback' });
  }
});

module.exports = router;
