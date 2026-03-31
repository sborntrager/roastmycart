/**
 * Migration: Add usage tracking + payments to support monetization.
 * - plan: free | fivepack | unlimited
 * - roast_credits: count for fivepack users
 * - week_roast_count / week_start: weekly free-tier tracking
 * - payments table: audit log of granted purchases
 */
module.exports = {
  name: 'add_usage_and_payments',
  up: async (client) => {
    // Add plan + usage columns to users
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS plan VARCHAR(50) NOT NULL DEFAULT 'free'`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS roast_credits INTEGER NOT NULL DEFAULT 0`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS week_roast_count INTEGER NOT NULL DEFAULT 0`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS week_start TIMESTAMPTZ NOT NULL DEFAULT NOW()`);

    // Payments audit log
    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        payment_type VARCHAR(50) NOT NULL,
        stripe_session_id VARCHAR(255),
        granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS payments_user_id_idx ON payments (user_id)');
  }
};
