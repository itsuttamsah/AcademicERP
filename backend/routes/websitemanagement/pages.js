// backend/routes/websitemanagement/pages.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

const UPLOAD_DIR_PAGES = path.join(__dirname, '..', '..', 'uploads', 'website', 'pages');
if (!fs.existsSync(UPLOAD_DIR_PAGES)) fs.mkdirSync(UPLOAD_DIR_PAGES, { recursive: true });

const pagesStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR_PAGES),
  filename: (req, file, cb) => cb(null, `page-${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const uploadPages = multer({
  storage: pagesStorage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

const uploadPageImages = uploadPages.fields([
  { name: 'hero_image', maxCount: 1 },
  { name: 'side_image', maxCount: 1 },
  { name: 'side_image_2', maxCount: 1 },
  { name: 'image', maxCount: 1 }
]);

// ==========================================
// A. VISION ROUTE
// ==========================================
router.get('/vision', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, heading, content, order_no, image_url FROM website_visions ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch visions' });
  }
});

router.post('/vision', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_visions (heading, content, order_no, image_url) VALUES (?, ?, ?, ?)',
      [heading, content || '', parseInt(order_no) || 0, imageUrl]
    );
    res.json({ message: 'Vision created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create vision' });
  }
});

router.put('/vision/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, content, order_no } = req.body;
    let sql = 'UPDATE website_visions SET heading = ?, content = ?, order_no = ?';
    let params = [heading, content || '', parseInt(order_no) || 0];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Vision updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update vision' });
  }
});

router.delete('/vision/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_visions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Vision deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete vision' });
  }
});

// ==========================================
// B. MESSAGE ROUTE
// ==========================================
router.get('/message', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_messages ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

router.post('/message', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, name, designation, qualification, content, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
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

router.put('/message/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, name, designation, qualification, content, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    let sql = `UPDATE website_messages SET heading = ?, name = ?, designation = ?, qualification = ?, content = ?, order_no = ?,
               facebook = ?, twitter = ?, instagram = ?, linkedin = ?, youtube = ?, gmail = ?`;
    let params = [heading, name, designation || '', qualification || '', content || '', parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || ''];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Message updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update message' });
  }
});

router.delete('/message/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_messages WHERE id = ?', [req.params.id]);
    res.json({ message: 'Message deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

// ==========================================
// C. TEAM ROUTE
// ==========================================
router.get('/team', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_team_members ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

router.post('/team', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      `INSERT INTO website_team_members (name, designation, department, qualification, image_url, order_no, facebook, twitter, instagram, linkedin, youtube, gmail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, designation || '', department || '', qualification || '', imageUrl, parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || '']
    );
    res.json({ message: 'Team member added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add team member' });
  }
});

router.put('/team/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    let sql = `UPDATE website_team_members SET name = ?, designation = ?, department = ?, qualification = ?, order_no = ?,
               facebook = ?, twitter = ?, instagram = ?, linkedin = ?, youtube = ?, gmail = ?`;
    let params = [name, designation || '', department || '', qualification || '', parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || ''];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Team member updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update team member' });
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
// D. COMMITTEE MEMBERS ROUTE
// ==========================================
router.get('/committee-members', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_committee_members ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch committee members' });
  }
});

router.post('/committee-members', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      `INSERT INTO website_committee_members (name, designation, department, qualification, image_url, order_no, facebook, twitter, instagram, linkedin, youtube, gmail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, designation || '', department || '', qualification || '', imageUrl, parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || '']
    );
    res.json({ message: 'Committee member added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add committee member' });
  }
});

router.put('/committee-members/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, department, qualification, order_no, facebook, twitter, instagram, linkedin, youtube, gmail } = req.body;
    let sql = `UPDATE website_committee_members SET name = ?, designation = ?, department = ?, qualification = ?, order_no = ?,
               facebook = ?, twitter = ?, instagram = ?, linkedin = ?, youtube = ?, gmail = ?`;
    let params = [name, designation || '', department || '', qualification || '', parseInt(order_no) || 0, facebook || '', twitter || '', instagram || '', linkedin || '', youtube || '', gmail || ''];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Committee member updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update committee member' });
  }
});

// ==========================================
// E. GRIEVANCE MEMBERS ROUTE
// ==========================================
router.get('/grievance-members', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_grievance_members ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch grievance members' });
  }
});

router.post('/grievance-members', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, qualification, contact, email, department, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      `INSERT INTO website_grievance_members (name, designation, qualification, contact, email, department, image_url, order_no)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, designation || '', qualification || '', contact || '', email || '', department || '', imageUrl, parseInt(order_no) || 0]
    );
    res.json({ message: 'Grievance member added', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add grievance member' });
  }
});

router.put('/grievance-members/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { name, designation, qualification, contact, email, department, order_no } = req.body;
    let sql = 'UPDATE website_grievance_members SET name = ?, designation = ?, qualification = ?, contact = ?, email = ?, department = ?, order_no = ?';
    let params = [name, designation || '', qualification || '', contact || '', email || '', department || '', parseInt(order_no) || 0];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Grievance member updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update grievance member' });
  }
});

router.delete('/grievance-members/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_grievance_members WHERE id = ?', [req.params.id]);
    res.json({ message: 'Grievance member deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete grievance member' });
  }
});

router.delete('/committee-members/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_committee_members WHERE id = ?', [req.params.id]);
    res.json({ message: 'Committee member deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete committee member' });
  }
});

// ==========================================
// F. ENGAGEMENT (NOTICES & NEWS)
// ==========================================
router.get('/engagement/notice', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT id, heading, description, content, event_date, category, image_url, order_no, 
             show_on_website, show_on_app, show_as_popup_banner AS show_as_banner, valid_from, valid_until, is_active 
      FROM website_notices ORDER BY order_no ASC, id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notices' });
  }
});

router.get('/engagement/news', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_news ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

router.post('/engagement', uploadPages.single('image'), async (req, res) => {
  try {
    const { type, heading, description, content, event_date, order_no, is_active, show_as_banner, valid_from, valid_until } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    
    if (type === 'notice') {
      const [result] = await db.query(
        `INSERT INTO website_notices (heading, description, content, event_date, order_no, is_active, show_as_popup_banner, valid_from, valid_until, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [heading, description || '', content || '', event_date || '', parseInt(order_no) || 0, is_active === 'false' || is_active === false ? 0 : 1, show_as_banner === 'true' || show_as_banner === true ? 1 : 0, valid_from || null, valid_until || null, imageUrl]
      );
      res.json({ message: 'Notice created successfully', id: result.insertId });
    } else {
      const [result] = await db.query(
        `INSERT INTO website_news (heading, description, content, event_date, order_no, is_active, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [heading, description || '', content || '', event_date || '', parseInt(order_no) || 0, is_active === 'false' || is_active === false ? 0 : 1, imageUrl]
      );
      res.json({ message: 'News created successfully', id: result.insertId });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to create engagement item' });
  }
});

router.put('/engagement/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { type, heading, description, content, event_date, order_no, is_active, show_as_banner, valid_from, valid_until } = req.body;
    
    if (type === 'notice') {
      let sql = 'UPDATE website_notices SET heading = ?, description = ?, content = ?, event_date = ?, order_no = ?, is_active = ?, show_as_popup_banner = ?, valid_from = ?, valid_until = ?';
      let params = [heading, description || '', content || '', event_date || '', parseInt(order_no) || 0, is_active === 'false' || is_active === false ? 0 : 1, show_as_banner === 'true' || show_as_banner === true ? 1 : 0, valid_from || null, valid_until || null];
      if (req.file) {
        sql += ', image_url = ?';
        params.push(`/uploads/website/pages/${req.file.filename}`);
      }
      sql += ' WHERE id = ?';
      params.push(req.params.id);
      await db.query(sql, params);
      res.json({ message: 'Notice updated' });
    } else {
      let sql = 'UPDATE website_news SET heading = ?, description = ?, content = ?, event_date = ?, order_no = ?, is_active = ?';
      let params = [heading, description || '', content || '', event_date || '', parseInt(order_no) || 0, is_active === 'false' || is_active === false ? 0 : 1];
      if (req.file) {
        sql += ', image_url = ?';
        params.push(`/uploads/website/pages/${req.file.filename}`);
      }
      sql += ' WHERE id = ?';
      params.push(req.params.id);
      await db.query(sql, params);
      res.json({ message: 'News updated' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to update engagement item' });
  }
});

router.delete('/engagement/:id', async (req, res) => {
  try {
    const type = req.query.type;
    if (type === 'notice') {
      await db.query('DELETE FROM website_notices WHERE id = ?', [req.params.id]);
    } else if (type === 'news') {
      await db.query('DELETE FROM website_news WHERE id = ?', [req.params.id]);
    } else {
      // Fallback
      await db.query('DELETE FROM website_notices WHERE id = ?', [req.params.id]);
      await db.query('DELETE FROM website_news WHERE id = ?', [req.params.id]);
    }
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete engagement item' });
  }
});

// ==========================================
// G. ACADEMIC SYLLABUS ROUTE
// ==========================================
router.get('/syllabus-list', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_syllabus ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch syllabus list' });
  }
});

router.post('/syllabus-list', async (req, res) => {
  try {
    const { class_name, subject_code, subject_name, book_name, publisher, order_no } = req.body;
    const [result] = await db.query(
      'INSERT INTO website_syllabus (class_name, subject_code, subject_name, book_name, publisher, order_no) VALUES (?, ?, ?, ?, ?, ?)',
      [class_name, subject_code || '', subject_name || '', book_name, publisher || '', parseInt(order_no) || 0]
    );
    res.json({ message: 'Syllabus item created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create syllabus item' });
  }
});

router.put('/syllabus-list/:id', async (req, res) => {
  try {
    const { class_name, subject_code, subject_name, book_name, publisher, order_no } = req.body;
    await db.query(
      'UPDATE website_syllabus SET class_name = ?, subject_code = ?, subject_name = ?, book_name = ?, publisher = ?, order_no = ? WHERE id = ?',
      [class_name, subject_code || '', subject_name || '', book_name, publisher || '', parseInt(order_no) || 0, req.params.id]
    );
    res.json({ message: 'Syllabus item updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update syllabus item' });
  }
});

router.delete('/syllabus-list/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_syllabus WHERE id = ?', [req.params.id]);
    res.json({ message: 'Syllabus item deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete syllabus item' });
  }
});

// ==========================================
// H. ACADEMIC RULES ROUTE
// ==========================================
router.get('/rules-list', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_rules ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch rules list' });
  }
});

router.post('/rules-list', async (req, res) => {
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

router.put('/rules-list/:id', async (req, res) => {
  try {
    const { category, rule_title, rule_description, order_no } = req.body;
    await db.query(
      'UPDATE website_rules SET category = ?, rule_title = ?, rule_description = ?, order_no = ? WHERE id = ?',
      [category || 'General', rule_title, rule_description || '', parseInt(order_no) || 0, req.params.id]
    );
    res.json({ message: 'Rule updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update rule' });
  }
});

router.delete('/rules-list/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_rules WHERE id = ?', [req.params.id]);
    res.json({ message: 'Rule deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

// ==========================================
// I. ACADEMIC FACILITIES ROUTE
// ==========================================
router.get('/facilities-list', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_facilities ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch facilities list' });
  }
});

router.post('/facilities-list', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_facilities (heading, description, content, order_no, image_url) VALUES (?, ?, ?, ?, ?)',
      [heading, description || '', content || '', parseInt(order_no) || 0, imageUrl]
    );
    res.json({ message: 'Facility created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create facility' });
  }
});

router.put('/facilities-list/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    let sql = 'UPDATE website_facilities SET heading = ?, description = ?, content = ?, order_no = ?';
    let params = [heading, description || '', content || '', parseInt(order_no) || 0];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Facility updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update facility' });
  }
});

router.delete('/facilities-list/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_facilities WHERE id = ?', [req.params.id]);
    res.json({ message: 'Facility deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete facility' });
  }
});

// ==========================================
// J. ACADEMIC PROGRAMS ROUTE
// ==========================================
router.get('/academic-programs', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_academic_programs ORDER BY order_no ASC, id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch programs list' });
  }
});

router.post('/academic-programs', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    const imageUrl = req.file ? `/uploads/website/pages/${req.file.filename}` : null;
    const [result] = await db.query(
      'INSERT INTO website_academic_programs (heading, description, content, order_no, image_url) VALUES (?, ?, ?, ?, ?)',
      [heading, description || '', content || '', parseInt(order_no) || 0, imageUrl]
    );
    res.json({ message: 'Program created', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create program' });
  }
});

router.put('/academic-programs/:id', uploadPages.single('image'), async (req, res) => {
  try {
    const { heading, description, content, order_no } = req.body;
    let sql = 'UPDATE website_academic_programs SET heading = ?, description = ?, content = ?, order_no = ?';
    let params = [heading, description || '', content || '', parseInt(order_no) || 0];
    if (req.file) {
      sql += ', image_url = ?';
      params.push(`/uploads/website/pages/${req.file.filename}`);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    await db.query(sql, params);
    res.json({ message: 'Program updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update program' });
  }
});

router.delete('/academic-programs/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM website_academic_programs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Program deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete program' });
  }
});

// ==========================================
// K. GENERIC PAGES CONFIG (Banner / Content for slugs)
// ==========================================
router.get('/:slug', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM website_pages WHERE slug = ?', [req.params.slug]);
    if (rows.length > 0) {
      res.json(rows[0]);
    } else {
      res.json({ title: '', hero_image: '', content_heading: '', content: '' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch page configuration' });
  }
});

router.put('/:slug', uploadPageImages, async (req, res) => {
  try {
    const { slug } = req.params;
    const body = { ...req.body };

    // Parse uploaded files into their fields
    if (req.files) {
      if (req.files.hero_image) body.hero_image = `/uploads/website/pages/${req.files.hero_image[0].filename}`;
      if (req.files.side_image) body.side_image = `/uploads/website/pages/${req.files.side_image[0].filename}`;
      if (req.files.side_image_2) body.side_image_2 = `/uploads/website/pages/${req.files.side_image_2[0].filename}`;
      if (req.files.image) body.image_url = `/uploads/website/pages/${req.files.image[0].filename}`;
    }

    // Whitelist columns against actual website_pages schema to prevent SQL injection
    const [dbCols] = await db.query('SHOW COLUMNS FROM website_pages');
    const blockedCols = new Set(['id', 'slug', 'created_at', 'updated_at']);
    const validCols = new Set(dbCols.map(c => c.Field).filter(f => !blockedCols.has(f)));
    const safeEntries = Object.entries(body).filter(([key]) => validCols.has(key));

    // Check if page config exists
    const [existing] = await db.query('SELECT id FROM website_pages WHERE slug = ?', [slug]);

    if (existing.length > 0) {
      const sets = [];
      const params = [];
      for (const [key, val] of safeEntries) {
        sets.push(`\`${key}\` = ?`);
        params.push(val);
      }
      if (sets.length > 0) {
        params.push(slug);
        await db.query(`UPDATE website_pages SET ${sets.join(', ')} WHERE slug = ?`, params);
      }
    } else {
      const columns = ['`slug`'];
      const placeholders = ['?'];
      const params = [slug];
      for (const [key, val] of safeEntries) {
        columns.push(`\`${key}\``);
        placeholders.push('?');
        params.push(val);
      }
      await db.query(`INSERT INTO website_pages (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`, params);
    }

    res.json({ message: 'Page configuration updated successfully' });
  } catch (err) {
    console.error('[Pages Route] PUT error:', err);
    res.status(500).json({ error: 'Failed to save page configuration' });
  }
});

module.exports = router;
