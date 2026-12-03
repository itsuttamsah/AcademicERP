const path = require('path');

// Safe file extensions for communication attachments (documents, images, audio/video, archives).
// Deliberately excludes active/executable/scriptable formats (.html, .svg, .js, .php, .exe, .sh, etc.).
const ALLOWED_ATTACHMENT_EXTS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.ppt', '.pptx', '.txt', '.rtf', '.odt', '.ods',
  '.jpg', '.jpeg', '.png', '.gif', '.webp',
  '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm',
  '.zip',
]);

/**
 * Multer fileFilter rejecting unsafe/scriptable file types.
 * @param {import('express').Request} req
 * @param {Express.Multer.File} file
 * @param {import('multer').FileFilterCallback} cb
 */
function safeAttachmentFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ext || !ALLOWED_ATTACHMENT_EXTS.has(ext)) {
    const err = new Error(`Unsupported or unsafe file type: ${ext || 'unknown'}`);
    err.status = 400;
    return cb(err, false);
  }
  cb(null, true);
}

module.exports = {
  ALLOWED_ATTACHMENT_EXTS,
  safeAttachmentFilter,
};
