/**
 * Key manager database queries + AES-256-GCM encryption.
 * In: key name + plain value → Out: encrypted value stored in Postgres
 *
 * ENCRYPTION_SECRET env var: any string (key is derived via SHA-256)
 * Stored format: iv(hex):authTag(hex):ciphertext(hex)
 */
const crypto = require('crypto');
const { pool } = require('../db');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  // Fallback to COOKIE_SECRET so admin key save works in environments
  // where ENCRYPTION_SECRET wasn't explicitly configured yet.
  const secret = process.env.ENCRYPTION_SECRET || process.env.COOKIE_SECRET;
  if (!secret) {
    throw new Error('ENCRYPTION_SECRET (or COOKIE_SECRET fallback) environment variable not set');
  }
  // Derive a stable 32-byte key from the secret string
  return crypto.createHash('sha256').update(secret).digest();
}

function encrypt(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12); // 96-bit IV for GCM
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(stored) {
  const key = getEncryptionKey();
  const [ivHex, authTagHex, ciphertextHex] = stored.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const ciphertext = Buffer.from(ciphertextHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

function maskValue(plain) {
  if (!plain || plain.length <= 4) return '****';
  return '****' + plain.slice(-4);
}

// --- DB Queries ---

async function listKeys() {
  const result = await pool.query(
    'SELECT id, key_name, encrypted_value, created_at, updated_at FROM api_keys ORDER BY key_name'
  );
  return result.rows.map(row => ({
    id: row.id,
    key_name: row.key_name,
    masked_value: maskValue(decrypt(row.encrypted_value)),
    created_at: row.created_at,
    updated_at: row.updated_at
  }));
}

async function upsertKey(keyName, plainValue) {
  const encrypted = encrypt(plainValue);
  await pool.query(
    `INSERT INTO api_keys (key_name, encrypted_value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key_name)
     DO UPDATE SET encrypted_value = EXCLUDED.encrypted_value, updated_at = NOW()`,
    [keyName, encrypted]
  );
}

async function deleteKey(keyName) {
  const result = await pool.query(
    'DELETE FROM api_keys WHERE key_name = $1 RETURNING id',
    [keyName]
  );
  return result.rowCount > 0;
}

async function getEncryptedKey(keyName) {
  const result = await pool.query(
    'SELECT encrypted_value FROM api_keys WHERE key_name = $1',
    [keyName]
  );
  if (!result.rows[0]) return null;
  return result.rows[0].encrypted_value;
}

module.exports = { encrypt, decrypt, listKeys, upsertKey, deleteKey, getEncryptedKey };
