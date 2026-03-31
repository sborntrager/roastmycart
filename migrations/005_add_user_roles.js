/**
 * Migration: Add role column to users table + roast_logs for moderation.
 * Roles: super_admin, admin, moderator, affiliate_partner, tester, user
 */
module.exports = {
  name: 'add_user_roles',
  up: async (client) => {
    // Add role column with 'user' as default
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) NOT NULL DEFAULT 'user'`);

    // Add index for fast role lookups
    await client.query(`CREATE INDEX IF NOT EXISTS users_role_idx ON users (role)`);

    // Link affiliate_partner users to their affiliate_partner record
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS affiliate_partner_id INTEGER REFERENCES affiliate_partners(id) ON DELETE SET NULL`);

    // Roast logs table — stores roast content for moderator review
    await client.query(`
      CREATE TABLE IF NOT EXISTS roast_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        product_url TEXT NOT NULL,
        product_name TEXT,
        roast_text TEXT NOT NULL,
        voice VARCHAR(50),
        is_flagged BOOLEAN NOT NULL DEFAULT false,
        flagged_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        flagged_at TIMESTAMPTZ,
        is_removed BOOLEAN NOT NULL DEFAULT false,
        removed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        removed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query(`CREATE INDEX IF NOT EXISTS roast_logs_user_id_idx ON roast_logs (user_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS roast_logs_created_at_idx ON roast_logs (created_at DESC)`);
    await client.query(`CREATE INDEX IF NOT EXISTS roast_logs_is_flagged_idx ON roast_logs (is_flagged) WHERE is_flagged = true`);
  }
};
