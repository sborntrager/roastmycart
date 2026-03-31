/**
 * Migration: add affiliate_partners table.
 * Stores affiliate network configurations with encrypted tracking IDs.
 */
module.exports = {
  name: 'add_affiliate_partners',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS affiliate_partners (
        id            SERIAL PRIMARY KEY,
        network_name  VARCHAR(255) NOT NULL,
        encrypted_tracking_id TEXT NOT NULL,
        url_pattern   TEXT NOT NULL,
        match_keywords TEXT[] DEFAULT '{}',
        is_active     BOOLEAN NOT NULL DEFAULT true,
        created_at    TIMESTAMPTZ DEFAULT NOW(),
        updated_at    TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  },
  down: async (client) => {
    await client.query('DROP TABLE IF EXISTS affiliate_partners');
  },
};
