/**
 * usageTracker — In: userId (or null for anon) + request cookies
 *               Out: { canRoast, requiresSignup, requiresPaywall, plan, remaining }
 *
 * Rules:
 *   Anonymous:          1 free roast. 2nd attempt → requiresSignup
 *   Signed-in free:     2 roasts/week. 3rd → requiresPaywall
 *   Signed-in fivepack: 2/week free + roast_credits. Credits exhausted → requiresPaywall
 *   Signed-in unlimited: unlimited roasts, always canRoast
 */
const crypto = require('crypto');
const { getUserUsage, recordSignedInRoast } = require('./queries');

const FREE_WEEKLY_LIMIT = 2;
const ANON_LIMIT = 1;
const ANON_COOKIE = 'rmc_anon';

// Fail startup in production if COOKIE_SECRET is not set
if (process.env.NODE_ENV === 'production' && !process.env.COOKIE_SECRET) {
  throw new Error('FATAL: COOKIE_SECRET environment variable is required in production. Set it before starting the server.');
}

function getCookieSecret() {
  const secret = process.env.COOKIE_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('COOKIE_SECRET (or JWT_SECRET) environment variable is not set');
  }
  return secret;
}

/**
 * Sign a value using HMAC-SHA256 (first 16 hex chars for brevity).
 * Format: "value.signature"
 */
function signCookieValue(value) {
  const secret = getCookieSecret();
  const sig = crypto.createHmac('sha256', secret).update(String(value)).digest('hex').slice(0, 16);
  return `${value}.${sig}`;
}

/**
 * Verify a signed cookie and return the original value, or null if tampered.
 */
function verifyCookieValue(signed) {
  if (!signed || typeof signed !== 'string') return null;
  const lastDot = signed.lastIndexOf('.');
  if (lastDot === -1) return null;
  const value = signed.slice(0, lastDot);
  const sig = signed.slice(lastDot + 1);
  const expected = crypto.createHmac('sha256', getCookieSecret()).update(String(value)).digest('hex').slice(0, 16);
  // Constant-time comparison
  if (sig.length !== expected.length) return null;
  const match = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  return match ? value : null;
}

/**
 * Check whether the current request can perform a roast.
 * @param {object} req - Express request (must have req.user + req.cookies)
 * @returns {{ canRoast, requiresSignup, requiresPaywall, plan, remaining, weeklyUsed }}
 */
async function checkUsage(req) {
  const user = req.user;

  // --- Anonymous path ---
  if (!user) {
    const raw = req.cookies?.[ANON_COOKIE];
    const val = verifyCookieValue(raw);
    const used = parseInt(val, 10) || 0;

    if (used < ANON_LIMIT) {
      return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan: 'anon', remaining: ANON_LIMIT - used };
    }
    // Used their 1 free roast — gate behind signup
    return { canRoast: false, requiresSignup: true, requiresPaywall: false, plan: 'anon', remaining: 0 };
  }

  // --- Tester bypass: unlimited roasts, no paywall ---
  if (user.role === 'tester') {
    return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan: 'tester', remaining: null, weeklyUsed: 0 };
  }

  // --- Signed-in path ---
  const usage = await getUserUsage(user.id);
  if (!usage) {
    // Fallback: allow roast (shouldn't happen with valid session)
    return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan: 'free', remaining: null };
  }

  const { plan, roast_credits, week_roast_count } = usage;

  if (plan === 'unlimited') {
    return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan: 'unlimited', remaining: null, weeklyUsed: week_roast_count };
  }

  if (week_roast_count < FREE_WEEKLY_LIMIT) {
    const remaining = FREE_WEEKLY_LIMIT - week_roast_count;
    return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan, remaining, weeklyUsed: week_roast_count };
  }

  // Over weekly limit — check fivepack credits
  if (plan === 'fivepack' && roast_credits > 0) {
    return { canRoast: true, requiresSignup: false, requiresPaywall: false, plan: 'fivepack', remaining: roast_credits, weeklyUsed: week_roast_count };
  }

  // Hit the wall
  return { canRoast: false, requiresSignup: false, requiresPaywall: true, plan, remaining: 0, weeklyUsed: week_roast_count };
}

/**
 * Record that a roast was consumed.
 * Call AFTER the roast succeeds.
 * @param {object} req  - Express request
 * @param {object} res  - Express response (used to set anon cookie)
 */
async function recordRoast(req, res) {
  const user = req.user;

  if (!user) {
    // Increment anon cookie
    const raw = req.cookies?.[ANON_COOKIE];
    const val = verifyCookieValue(raw);
    const used = (parseInt(val, 10) || 0) + 1;
    const signed = signCookieValue(String(used));
    res.cookie(ANON_COOKIE, signed, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 90 * 24 * 60 * 60 * 1000 // 90 days
    });
    return;
  }

  // Testers: don't track usage
  if (user.role === 'tester') return;

  // Signed-in: update DB counters
  const usage = await getUserUsage(user.id);
  if (usage) {
    await recordSignedInRoast(user.id, usage);
  }
}

module.exports = { checkUsage, recordRoast, signCookieValue, verifyCookieValue };
