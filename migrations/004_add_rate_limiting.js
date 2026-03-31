/**
 * Migration 004 — Rate limiting.
 * Adds is_paid flag to users + roast_counts tracking table.
 */
module.exports = {
  name: 'add_rate_limiting',
  up: async (client) => {
    // Paid flag on users
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false`);
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ`);

    // Roast count tracking (one row per roast, per user)
    await client.query(`
      CREATE TABLE IF NOT EXISTS roast_counts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(`CREATE INDEX IF NOT EXISTS roast_counts_user_created_idx ON roast_counts (user_id, created_at)`);
  },
  down: async (client) => {
    await client.query(`DROP TABLE IF EXISTS roast_counts`);
    await client.query(`ALTER TABLE users DROP COLUMN IF EXISTS paid_at`);
    await client.query(`ALTER TABLE users DROP COLUMN IF EXISTS is_paid`);
  }
};
