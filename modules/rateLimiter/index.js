/**
 * Rate limiter — enforces roast quotas.
 *
 * Tiers:
 *   Anonymous  → 1 free roast (cookie-tracked: anon_roast_used=1)
 *   Free user  → 2 roasts per rolling 7 days (DB-tracked)
 *   Paid user  → unlimited
 *
 * In: req (with req.user from session middleware)
 * Out: { allowed, reason, tier, remaining } or throws nothing — callers act on result
 */
const { pool } = require('../db');

const ANON_COOKIE = 'anon_roast_used';
const FREE_WEEKLY_LIMIT = 2;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Check if this request is allowed to roast.
 * Returns { allowed: bool, tier, remaining, reason }
 */
async function check(req) {
  // ── Authenticated user ─────────────────────────────────────────────────────
  if (req.user) {
    // Fetch user row to check paid status
    const userRow = await pool.query(
      'SELECT is_paid FROM users WHERE id = $1',
      [req.user.id]
    );
    const isPaid = userRow.rows[0]?.is_paid === true;

    if (isPaid) {
      return { allowed: true, tier: 'paid', remaining: Infinity };
    }

    // Count roasts in last 7 days
    const since = new Date(Date.now() - WEEK_MS).toISOString();
    const countRow = await pool.query(
      'SELECT COUNT(*) AS cnt FROM roast_counts WHERE user_id = $1 AND created_at > $2',
      [req.user.id, since]
    );
    const used = parseInt(countRow.rows[0]?.cnt || '0', 10);
    const remaining = Math.max(0, FREE_WEEKLY_LIMIT - used);

    if (remaining > 0) {
      return { allowed: true, tier: 'free', remaining };
    }

    return {
      allowed: false,
      tier: 'free',
      remaining: 0,
      reason: 'weekly_limit',
      message: "You've used your 2 free roasts this week. Upgrade for unlimited roasts.",
    };
  }

  // ── Anonymous ──────────────────────────────────────────────────────────────
  const used = req.cookies && req.cookies[ANON_COOKIE] === '1';
  if (!used) {
    return { allowed: true, tier: 'anon', remaining: 1 };
  }

  return {
    allowed: false,
    tier: 'anon',
    remaining: 0,
    reason: 'anon_limit',
    message: "You've used your free roast. Sign up for 2 free roasts per week.",
  };
}

/**
 * Record a roast (call after successful roast generation).
 * For authenticated users: insert into roast_counts.
 * For anonymous: set cookie.
 */
async function record(req, res) {
  if (req.user) {
    try {
      await pool.query(
        'INSERT INTO roast_counts (user_id) VALUES ($1)',
        [req.user.id]
      );
    } catch (err) {
      console.error('[RateLimiter] Failed to record roast count:', err.message);
    }
  } else {
    // 7-day cookie
    res.cookie(ANON_COOKIE, '1', {
      maxAge: WEEK_MS,
      httpOnly: true,
      sameSite: 'lax',
    });
  }
}

/**
 * createLimiter(windowMs, maxRequests) → Express middleware
 * Sliding-window in-memory rate limiter for expensive AI endpoints.
 * Keys by user ID (authenticated) or IP (anonymous).
 */
function createLimiter(windowMs, maxRequests) {
  /** @type {Map<string, number[]>} */
  const hits = new Map();

  // Prune stale entries periodically to avoid unbounded memory growth
  setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, times] of hits.entries()) {
      const fresh = times.filter(t => t > cutoff);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, windowMs).unref();

  return function rateLimitMiddleware(req, res, next) {
    const key = req.user ? `user:${req.user.id}` : `ip:${req.ip || 'unknown'}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const times = (hits.get(key) || []).filter(t => t > cutoff);
    if (times.length >= maxRequests) {
      const retryAfter = Math.ceil((times[0] + windowMs - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        success: false,
        message: `Too many requests — try again in ${retryAfter}s.`
      });
    }
    times.push(now);
    hits.set(key, times);
    next();
  };
}

module.exports = { check, record, createLimiter };
