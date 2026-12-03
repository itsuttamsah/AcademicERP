// backend/routes/shared_files.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../../mysqlClient');

// ─── Upload directory ──────────────────────────────────────────────────────────

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'shared');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ─── Multer config ─────────────────────────────────────────────────────────────

const ALLOWED_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/zip',
  'application/x-rar-compressed',
  'application/x-zip-compressed',
  'video/mp4',
  'audio/mpeg',
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = `shared-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safe);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIMES.includes(file.mimetype)) return cb(null, true);
    cb(new Error(`File type not allowed: ${file.mimetype}`));
  }
});

// ─── GET /api/shared-files ─────────────────────────────────────────────────────

router.get('/', async (req, res) => {
  try {
    const onlyMine = req.query.mine === 'true';
    const userId = req.user?.id || null;

    let sql = `
      SELECT
        sf.id,
        sf.title,
        sf.description,
        sf.category,
        sf.original_filename,
        sf.stored_filename,
        sf.file_size,
        sf.mime_type,
        sf.uploaded_by,
        sf.uploaded_at,
        u.username AS uploaded_by_username,
        u.username AS uploaded_by_name
      FROM shared_files sf
      LEFT JOIN users u ON u.id = sf.uploaded_by
    `;
    const params = [];

    if (onlyMine && userId) {
      sql += ' WHERE sf.uploaded_by = ?';
      params.push(userId);
    }

    sql += ' ORDER BY sf.uploaded_at DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('shared-files GET error:', err.message);
    res.status(500).json({ error: 'Failed to fetch files', detail: err.message });
  }
});

// ─── POST /api/shared-files/upload ────────────────────────────────────────────

router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { title, description = '', category = 'Other' } = req.body;
  if (!title || !title.trim()) {
    fs.unlink(req.file.path, () => { });
    return res.status(400).json({ error: 'Title is required' });
  }

  try {
    const userId = req.user?.id || null;
    const [result] = await db.query(
      `INSERT INTO shared_files
        (title, description, category, original_filename, stored_filename, file_size, mime_type, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description.trim(),
        category,
        req.file.originalname,
        req.file.filename,
        req.file.size,
        req.file.mimetype,
        userId
      ]
    );

    res.json({
      id: result.insertId,
      title: title.trim(),
      original_filename: req.file.originalname,
      file_size: req.file.size,
      category,
      uploaded_at: new Date()
    });
  } catch (err) {
    fs.unlink(req.file.path, () => { });
    console.error('shared-files upload error:', err.message);
    res.status(500).json({ error: 'Failed to save file record', detail: err.message });
  }
});

// ─── GET /api/shared-files/:id/download ───────────────────────────────────────

router.get('/:id/download', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shared_files WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });

    const file = rows[0];
    const filePath = path.join(UPLOAD_DIR, file.stored_filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on disk' });

    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.original_filename)}"`);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.sendFile(filePath);
  } catch (err) {
    console.error('shared-files download error:', err.message);
    res.status(500).json({ error: 'Download failed' });
  }
});

// ─── GET /api/shared-files/:id/preview ────────────────────────────────────────

router.get('/:id/preview', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shared_files WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });

    const file = rows[0];
    const filePath = path.join(UPLOAD_DIR, file.stored_filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on disk' });

    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.original_filename)}"`);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.sendFile(filePath);
  } catch (err) {
    console.error('shared-files preview error:', err.message);
    res.status(500).json({ error: 'Preview failed' });
  }
});

// ─── DELETE /api/shared-files/:id ─────────────────────────────────────────────

router.delete('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shared_files WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });

    const file = rows[0];
    const userId = req.user?.id || null;
    const role = req.user?.role || 'user';
    const isOwner = String(file.uploaded_by) === String(userId);
    const isAdmin = ['admin', 'superadmin'].includes(role);

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own files' });
    }

    const filePath = path.join(UPLOAD_DIR, file.stored_filename);
    if (fs.existsSync(filePath)) {
      fs.unlink(filePath, (err) => { if (err) console.warn('Could not delete file:', err.message); });
    }

    await db.query('DELETE FROM shared_files WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('shared-files delete error:', err.message);
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;