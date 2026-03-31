/**
 * usageTracker — database queries.
 * In: userId → Out: usage data; also handles write-back after a roast.
 */
const { pool } = require('../db');

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Get current usage row for a user.
 * Resets weekly counters if a new week has started (lazy reset).
 */
async function getUserUsage(userId) {
  const result = await pool.query(
    'SELECT plan, roast_credits, week_roast_count, week_start FROM users WHERE id = $1',
    [userId]
  );
  if (!result.rows[0]) return null;

  const row = result.rows[0];
  const weekStart = new Date(row.week_start);
  const weekExpired = Date.now() - weekStart.getTime() > WEEK_MS;

  if (weekExpired) {
    // Lazy reset: new week started, reset counter
    await pool.query(
      'UPDATE users SET week_roast_count = 0, week_start = NOW() WHERE id = $1',
      [userId]
    );
    return { ...row, week_roast_count: 0 };
  }

  return row;
}

/**
 * Increment weekly roast count for a signed-in user.
 * For fivepack users who exceeded the weekly free limit, decrement credits instead.
 */
async function recordSignedInRoast(userId, usage) {
  const FREE_WEEKLY_LIMIT = 2;

  if (usage.plan === 'fivepack' && usage.week_roast_count >= FREE_WEEKLY_LIMIT) {
    // Spend a credit
    await pool.query(
      'UPDATE users SET roast_credits = GREATEST(0, roast_credits - 1) WHERE id = $1',
      [userId]
    );
  } else {
    // Increment weekly count
    await pool.query(
      'UPDATE users SET week_roast_count = week_roast_count + 1 WHERE id = $1',
      [userId]
    );
  }
}

/**
 * Grant 5 roast credits to a user (fivepack purchase).
 * Sets plan to 'fivepack' if they're on free.
 */
async function grantFivepack(userId) {
  await pool.query(
    `UPDATE users
     SET roast_credits = roast_credits + 5,
         plan = CASE WHEN plan = 'free' THEN 'fivepack' ELSE plan END
     WHERE id = $1`,
    [userId]
  );
}

/**
 * Set plan to 'unlimited' for a user (subscription purchase).
 */
async function grantUnlimited(userId) {
  await pool.query(
    `UPDATE users SET plan = 'unlimited' WHERE id = $1`,
    [userId]
  );
}

/**
 * Log a payment record for audit trail — idempotent via ON CONFLICT DO NOTHING.
 * Uses stripe_event_id (and stripe_session_id) as unique guards so duplicate
 * Stripe webhook deliveries never double-grant credits or plan upgrades.
 * Returns true if the row was inserted (first delivery), false if it was a duplicate.
 */
async function logPayment(userId, paymentType, stripeSessionId, stripeEventId) {
  const result = await pool.query(
    `INSERT INTO payments (user_id, payment_type, stripe_session_id, stripe_event_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING`,
    [userId, paymentType, stripeSessionId || null, stripeEventId || null]
  );
  return result.rowCount > 0; // true = first delivery; false = duplicate, skip grant
}

/**
 * Atomically process a successful Stripe checkout webhook.
 * Inserts payment log and applies grant in a single DB transaction so we never
 * end up in "logged but not granted" state on transient failures.
 *
 * Returns { applied: true } on first delivery or { applied: false } on duplicate.
 */
async function processWebhookPayment({ userId, plan, stripeSessionId, stripeEventId, stripeSubscriptionId }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertResult = await client.query(
      `INSERT INTO payments (user_id, payment_type, stripe_session_id, stripe_event_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [userId, plan, stripeSessionId || null, stripeEventId || null]
    );

    // Duplicate webhook delivery: payment already processed, skip grant.
    if (insertResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return { applied: false };
    }

    if (plan === 'fivepack') {
      await client.query(
        `UPDATE users
         SET roast_credits = roast_credits + 5,
             plan = CASE WHEN plan = 'free' THEN 'fivepack' ELSE plan END
         WHERE id = $1`,
        [userId]
      );
    } else if (plan === 'unlimited') {
      await client.query(
        `UPDATE users
         SET plan = 'unlimited',
             stripe_subscription_id = COALESCE($2, stripe_subscription_id)
         WHERE id = $1`,
        [userId, stripeSubscriptionId || null]
      );
    } else {
      throw new Error('Invalid plan for webhook processing');
    }

    await client.query('COMMIT');
    return { applied: true };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get payment history for a user (most recent first).
 */
async function getUserPayments(userId) {
  const result = await pool.query(
    `SELECT payment_type, stripe_session_id, granted_at
     FROM payments
     WHERE user_id = $1
     ORDER BY granted_at DESC
     LIMIT 50`,
    [userId]
  );
  return result.rows;
}

/**
 * Cancel unlimited subscription — revert user to free plan and clear stored Stripe sub ID.
 */
async function cancelUnlimitedSubscription(userId) {
  await pool.query(
    `UPDATE users SET plan = 'free', stripe_subscription_id = NULL WHERE id = $1 AND plan = 'unlimited'`,
    [userId]
  );
}

/**
 * Store the Stripe subscription ID on the user record.
 * Called after a successful unlimited checkout to enable future API-level cancellation.
 */
async function setUserStripeSubscription(userId, subscriptionId) {
  await pool.query(
    'UPDATE users SET stripe_subscription_id = $1 WHERE id = $2',
    [subscriptionId || null, userId]
  );
}

/**
 * Retrieve the stored Stripe subscription ID for a user.
 * Returns null if none is stored.
 */
async function getUserStripeSubscription(userId) {
  const result = await pool.query(
    'SELECT stripe_subscription_id FROM users WHERE id = $1',
    [userId]
  );
  return result.rows[0]?.stripe_subscription_id || null;
}

/**
 * Downgrade user to free plan when Stripe fires customer.subscription.deleted.
 * Looks up user by their stored stripe_subscription_id.
 */
async function downgradeFromStripe(stripeSubscriptionId) {
  await pool.query(
    `UPDATE users SET plan = 'free', stripe_subscription_id = NULL
     WHERE stripe_subscription_id = $1`,
    [stripeSubscriptionId]
  );
}

/**
 * Get aggregate revenue stats for admin.
 * Returns totals + last 20 transactions.
 */
async function getRevenueStats() {
  const statsResult = await pool.query(`
    SELECT
      COUNT(*)::int                                                           AS total_transactions,
      COALESCE(SUM(CASE WHEN payment_type = 'fivepack'   THEN 1
                        WHEN payment_type = 'unlimited'  THEN 5
                        ELSE 0 END), 0)::numeric                            AS total_revenue_usd,
      COUNT(CASE WHEN payment_type = 'fivepack'   THEN 1 END)::int          AS fivepack_count,
      COUNT(CASE WHEN payment_type = 'unlimited'  THEN 1 END)::int          AS unlimited_count
    FROM payments
  `);
  const recentResult = await pool.query(`
    SELECT p.payment_type, p.granted_at, u.email
    FROM payments p
    JOIN users u ON u.id = p.user_id
    ORDER BY p.granted_at DESC
    LIMIT 20
  `);
  return {
    stats: statsResult.rows[0],
    recent: recentResult.rows
  };
}

module.exports = {
  getUserUsage,
  recordSignedInRoast,
  grantFivepack,
  grantUnlimited,
  cancelUnlimitedSubscription,
  setUserStripeSubscription,
  getUserStripeSubscription,
  downgradeFromStripe,
  logPayment,
  processWebhookPayment,
  getUserPayments,
  getRevenueStats,
};
