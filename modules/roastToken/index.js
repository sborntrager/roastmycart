/**
 * roastToken — short-lived HMAC tokens issued after a successful roast.
 * Required by /api/meme and /api/alternatives to prove the caller
 * actually completed a roast (not just an authenticated user cold-calling
 * expensive AI endpoints).
 *
 * Token format: "userId:timestamp.signature" (24-char HMAC-SHA256 prefix)
 * TTL: 30 minutes
 */
const crypto = require('crypto');

const TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getSecret() {
  const secret = process.env.COOKIE_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: COOKIE_SECRET (or JWT_SECRET) environment variable is required. Set it before starting the server.');
  }
  return secret;
}

function sign(payload) {
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex').slice(0, 24);
  return `${payload}.${sig}`;
}

/**
 * Issue a roast-completed token for the given user.
 * @param {number|string} userId
 * @returns {string} signed token
 */
function issueRoastToken(userId) {
  const payload = `${userId}:${Date.now()}`;
  return sign(payload);
}

/**
 * Verify a roast-completed token. Returns userId if valid, null otherwise.
 * @param {string} token
 * @param {number|string} [expectedUserId] - optional: enforce it matches the session user
 * @returns {number|null}
 */
function verifyRoastToken(token, expectedUserId) {
  if (!token || typeof token !== 'string') return null;
  const lastDot = token.lastIndexOf('.');
  if (lastDot === -1) return null;
  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex').slice(0, 24);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;

  const parts = payload.split(':');
  if (parts.length !== 2) return null;
  const userId = parseInt(parts[0], 10);
  const ts = parseInt(parts[1], 10);
  if (isNaN(userId) || isNaN(ts)) return null;
  if (Date.now() - ts > TOKEN_TTL_MS) return null;
  if (expectedUserId !== undefined && userId !== Number(expectedUserId)) return null;
  return userId;
}

module.exports = { issueRoastToken, verifyRoastToken };
