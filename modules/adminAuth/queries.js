/**
 * Admin auth queries.
 * In: admin password → Out: session token (stored in memory)
 *
 * ADMIN_PASSWORD_HASH: scrypt hash in format "salt:hash"
 * Generated via: node scripts/generate-admin-hash.js <password>
 */
const crypto = require('crypto');

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

// In-memory session store: token → { expiresAt }
// Single admin — no DB needed, no PII stored
const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function verifyAdminPassword(password) {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (!stored) {
    throw new Error('ADMIN_PASSWORD_HASH environment variable not set');
  }
  return new Promise((resolve, reject) => {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) {
      return reject(new Error('ADMIN_PASSWORD_HASH format invalid — expected salt:hash'));
    }
    crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
      if (err) return reject(err);
      try {
        resolve(crypto.timingSafeEqual(Buffer.from(hash, 'hex'), derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

function createAdminSession() {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function findAdminSession(token) {
  if (!token) return false;
  const session = sessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function deleteAdminSession(token) {
  sessions.delete(token);
}

module.exports = { verifyAdminPassword, createAdminSession, findAdminSession, deleteAdminSession };
