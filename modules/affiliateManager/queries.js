/**
 * Affiliate partner database queries + AES-256-GCM encryption for tracking IDs.
 * Reuses the same ENCRYPTION_SECRET as keyManager.
 *
 * Stored format: iv(hex):authTag(hex):ciphertext(hex)
 */
const crypto = require('crypto');
const { pool } = require('../db');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  const secret = process.env.ENCRYPTION_SECRET;
  if (!secret) throw new Error('ENCRYPTION_SECRET environment variable not set');
  return crypto.createHash('sha256').update(secret).digest();
}

function encrypt(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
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

function maskTrackingId(plain) {
  if (!plain || plain.length <= 4) return '****';
  return '****' + plain.slice(-4);
}

// --- DB Queries ---

/**
 * List all affiliate partners — tracking IDs masked for display.
 */
async function listPartners() {
  const result = await pool.query(
    `SELECT id, network_name, encrypted_tracking_id, url_pattern,
            match_keywords, is_active, created_at, updated_at
     FROM affiliate_partners
     ORDER BY created_at ASC`
  );
  return result.rows.map(row => ({
    id: row.id,
    network_name: row.network_name,
    masked_tracking_id: maskTrackingId(decrypt(row.encrypted_tracking_id)),
    url_pattern: row.url_pattern,
    match_keywords: row.match_keywords || [],
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));
}

/**
 * Create a new affiliate partner. tracking_id is encrypted at rest.
 */
async function createPartner({ network_name, tracking_id, url_pattern, match_keywords }) {
  const encrypted = encrypt(tracking_id);
  const keywords = Array.isArray(match_keywords) ? match_keywords : [];
  const result = await pool.query(
    `INSERT INTO affiliate_partners
       (network_name, encrypted_tracking_id, url_pattern, match_keywords)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [network_name.trim(), encrypted, url_pattern.trim(), keywords]
  );
  return result.rows[0].id;
}

/**
 * Update an existing affiliate partner. Only updates provided fields.
 * If tracking_id is included, it gets re-encrypted.
 */
async function updatePartner(id, { network_name, tracking_id, url_pattern, match_keywords }) {
  const fields = [];
  const values = [];
  let idx = 1;

  if (network_name !== undefined) {
    fields.push(`network_name = $${idx++}`);
    values.push(network_name.trim());
  }
  if (tracking_id !== undefined) {
    fields.push(`encrypted_tracking_id = $${idx++}`);
    values.push(encrypt(tracking_id));
  }
  if (url_pattern !== undefined) {
    fields.push(`url_pattern = $${idx++}`);
    values.push(url_pattern.trim());
  }
  if (match_keywords !== undefined) {
    fields.push(`match_keywords = $${idx++}`);
    values.push(Array.isArray(match_keywords) ? match_keywords : []);
  }

  if (!fields.length) return false;

  fields.push(`updated_at = NOW()`);
  values.push(parseInt(id));

  const result = await pool.query(
    `UPDATE affiliate_partners SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id`,
    values
  );
  return result.rowCount > 0;
}

/**
 * Delete an affiliate partner by ID.
 */
async function deletePartner(id) {
  const result = await pool.query(
    'DELETE FROM affiliate_partners WHERE id = $1 RETURNING id',
    [parseInt(id)]
  );
  return result.rowCount > 0;
}

/**
 * Bulk delete affiliate partners.
 */
async function bulkDeletePartners(ids) {
  if (!ids.length) return 0;
  const result = await pool.query(
    'DELETE FROM affiliate_partners WHERE id = ANY($1::int[])',
    [ids]
  );
  return result.rowCount;
}

/**
 * Toggle is_active for a partner.
 */
async function togglePartnerActive(id) {
  const result = await pool.query(
    `UPDATE affiliate_partners
     SET is_active = NOT is_active, updated_at = NOW()
     WHERE id = $1
     RETURNING id, is_active`,
    [parseInt(id)]
  );
  if (!result.rows[0]) return null;
  return result.rows[0];
}

/**
 * Bulk deactivate affiliate partners.
 */
async function bulkDeactivatePartners(ids) {
  if (!ids.length) return 0;
  const result = await pool.query(
    `UPDATE affiliate_partners
     SET is_active = false, updated_at = NOW()
     WHERE id = ANY($1::int[])`,
    [ids]
  );
  return result.rowCount;
}

/**
 * Get all active partners with decrypted tracking IDs — used by affiliateReader.
 */
async function getActivePartners() {
  const result = await pool.query(
    `SELECT id, network_name, encrypted_tracking_id, url_pattern, match_keywords
     FROM affiliate_partners
     WHERE is_active = true
     ORDER BY created_at ASC`
  );
  return result.rows.map(row => ({
    id: row.id,
    network_name: row.network_name,
    tracking_id: decrypt(row.encrypted_tracking_id),
    url_pattern: row.url_pattern,
    match_keywords: row.match_keywords || [],
  }));
}

module.exports = {
  listPartners,
  createPartner,
  updatePartner,
  deletePartner,
  bulkDeletePartners,
  togglePartnerActive,
  bulkDeactivatePartners,
  getActivePartners,
};
