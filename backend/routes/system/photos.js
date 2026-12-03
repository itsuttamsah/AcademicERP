// backend/routes/photos.js
//
// Admin-only authenticated photo download.
//
// The /uploads static mount in index.js serves files with NO auth check at
// all — anyone with a direct URL can already view/save a photo. This route
// does not change that (changing it would break every <img> tag across the
// app that relies on the public path), but it gives admins a *legitimate,
// audited* download path that:
//   1. Requires a valid Bearer token (authMiddleware)
//   2. Requires role === 'admin' (checked here)
//   3. Forces a real file download via Content-Disposition: attachment
//   4. Strictly validates the requested path stays inside backend/uploads,
//      so this can't be turned into a directory-traversal read of arbitrary
//      server files.

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const authMiddleware = require('../../utils/authMiddleware');

const UPLOADS_ROOT = path.join(__dirname, '..', '..', 'uploads');

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

// GET /api/photos/download?path=/uploads/students/xyz.jpg
router.get('/download', authMiddleware, requireAdmin, (req, res) => {
  const requestedPath = req.query.path;

  if (!requestedPath || typeof requestedPath !== 'string') {
    return res.status(400).json({ error: 'Missing path query parameter.' });
  }

  // Strip a leading "/uploads" prefix if present, since photo fields in the
  // DB/API responses are stored as "/uploads/students/xyz.jpg".
  const relative = requestedPath.replace(/^\/?uploads\//, '');

  // Resolve and verify the final path is still inside UPLOADS_ROOT.
  // This blocks "../../etc/passwd" style traversal attempts.
  const resolved = path.resolve(UPLOADS_ROOT, relative);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep) && resolved !== UPLOADS_ROOT) {
    return res.status(400).json({ error: 'Invalid path.' });
  }

  // Only allow files inside the students/ or teachers/ photo folders —
  // narrows this endpoint to its intended purpose rather than acting as a
  // general-purpose file server for the whole uploads directory.
  const allowedDirs = ['students', 'teachers'];
  const topDir = relative.split('/')[0];
  if (!allowedDirs.includes(topDir)) {
    return res.status(400).json({ error: 'Invalid path.' });
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return res.status(404).json({ error: 'File not found.' });
  }

  const filename = path.basename(resolved);
  res.download(resolved, filename, (err) => {
    if (err && !res.headersSent) {
      res.status(500).json({ error: 'Failed to download file.' });
    }
  });
});

module.exports = router;