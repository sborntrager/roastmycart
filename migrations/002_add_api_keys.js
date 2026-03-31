/**
 * Migration: Create api_keys table for encrypted key storage.
 */
module.exports = {
  name: 'add_api_keys',
  up: async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS api_keys (
        id SERIAL PRIMARY KEY,
        key_name VARCHAR(255) NOT NULL UNIQUE,
        encrypted_value TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await client.query('CREATE INDEX IF NOT EXISTS api_keys_name_idx ON api_keys (key_name)');
  }
};
