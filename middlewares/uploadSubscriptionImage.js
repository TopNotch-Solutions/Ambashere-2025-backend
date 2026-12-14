const multer = require('multer');
const path = require('path');
const fs = require('fs');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/avif',
  'image/svg+xml',
  'image/heic',
  'image/heif',
  'image/tiff',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.bmp',
  '.avif',
  '.svg',
  '.heic',
  '.heif',
  '.tif',
  '.tiff',
  '.ico',
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const uploadDir = path.join('public', 'subscriptions');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${file.fieldname}_${Date.now()}${ext}`);
  },
});

function isAllowedAttachment(file) {
  const mime = String(file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeAllowed =
    ALLOWED_MIME_TYPES.has(mime) || mime.startsWith('image/');
  const extAllowed = ALLOWED_EXTENSIONS.has(ext);
  return mimeAllowed || extAllowed;
}

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (isAllowedAttachment(file)) {
      return cb(null, true);
    }
    const error = new Error(
      'Only image files and PDFs are allowed as attachments.'
    );
    error.code = 'INVALID_FILE_TYPE';
    return cb(error);
  },
});

module.exports = {
  uploadSingle: upload.single('subscription-image'),
  isAllowedAttachment,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
};
