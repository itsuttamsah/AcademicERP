// backend/utils/commCrypto.js
//
// Encrypts/decrypts sensitive Communication-settings fields (SMTP
// password, SMS API key/secret) at rest, using AES-256-GCM.
//
// The key is derived (via SHA-256) from COMM_ENCRYPTION_KEY in .env, so
// any length passphrase works — you don't have to hand-generate a raw
// 32-byte hex key. Set a long, random COMM_ENCRYPTION_KEY in your .env;
// if it's ever missing, this falls back to a default so the app still
// boots, but that default is NOT safe for production — the console
// warning below will remind you to set a real one.
//
// Storage format: base64( iv[12] + authTag[16] + ciphertext ).
// Each encryption uses a fresh random IV, so encrypting the same value
// twice produces different ciphertext (expected, not a bug).

const crypto = require('crypto');

const ALGO = 'aes-256-gcm';
const RAW_SECRET = process.env.COMM_ENCRYPTION_KEY;

if (!RAW_SECRET) {
  console.warn(
    '⚠️  COMM_ENCRYPTION_KEY is not set in .env — falling back to an ' +
    'insecure default key. Set COMM_ENCRYPTION_KEY to a long random ' +
    'string in your .env before storing real SMTP/SMS credentials.'
  );
}

const KEY = crypto
  .createHash('sha256')
  .update(RAW_SECRET || 'insecure-default-change-me-in-env')
  .digest(); // always exactly 32 bytes, required by aes-256-gcm

function encrypt(plainText) {
  if (plainText === null || plainText === undefined || plainText === '') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

function decrypt(payload) {
  if (!payload) return '';
  try {
    const buf = Buffer.from(payload, 'base64');
    const iv = buf.subarray(0, 12);
    const authTag = buf.subarray(12, 28);
    const encrypted = buf.subarray(28);
    const decipher = crypto.createDecipheriv(ALGO, KEY, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    console.error('commCrypto decrypt error:', err.message);
    return '';
  }
}

module.exports = { encrypt, decrypt };
