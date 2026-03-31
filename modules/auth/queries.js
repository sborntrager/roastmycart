/**
 * Auth database queries.
 * In: user credentials → Out: user records, sessions
 */
const crypto = require('crypto');
const { pool } = require('../db');

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
    crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    const [salt, hash] = stored.split(':');
    crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(crypto.timingSafeEqual(Buffer.from(hash, 'hex'), derivedKey));
    });
  });
}

async function createUser(email, password) {
  const hash = await hashPassword(password);
  const result = await pool.query(
    'INSERT INTO users (email, password_hash) VALUES (LOWER($1), $2) RETURNING id, email',
    [email, hash]
  );
  return result.rows[0];
}

async function findUserByEmail(email) {
  const result = await pool.query(
    'SELECT id, email, password_hash FROM users WHERE LOWER(email) = LOWER($1)',
    [email]
  );
  return result.rows[0] || null;
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  await pool.query(
    'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [userId, token, expiresAt]
  );
  return { token, expiresAt };
}

async function findSession(token) {
  const result = await pool.query(
    `SELECT s.user_id, s.expires_at, u.email, u.role, u.plan
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > NOW()`,
    [token]
  );
  return result.rows[0] || null;
}

async function deleteSession(token) {
  await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
}

async function updateUserEmail(userId, newEmail) {
  const result = await pool.query(
    'UPDATE users SET email = LOWER($1) WHERE id = $2 RETURNING id, email',
    [newEmail, userId]
  );
  return result.rows[0] || null;
}

module.exports = { createUser, findUserByEmail, verifyPassword, createSession, findSession, deleteSession, updateUserEmail };
