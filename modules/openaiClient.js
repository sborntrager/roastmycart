/**
 * openaiClient — shared factory for OpenAI client.
 *
 * Priority:
 *   1. Admin-configured key from DB (real sk-* key → direct openai.com endpoint)
 *   2. Env var fallback (OPENAI_API_KEY + OPENAI_BASE_URL)
 *
 * The DB key allows operators to swap keys without redeploying.
 */
const keyReader = require('./keyReader');

/**
 * Returns a configured OpenAI client instance.
 * @returns {Promise<import('openai').OpenAI>}
 * @throws if no API key is available
 */
async function getClient() {
  const OpenAI = require('openai');

  // Try admin-configured key from DB first
  const dbKey = await keyReader.get('OPENAI_API_KEY');
  if (dbKey) {
    return new OpenAI({ apiKey: dbKey, baseURL: 'https://api.openai.com/v1' });
  }

  // Fall back to environment variables
  const envKey = process.env.OPENAI_API_KEY;
  if (!envKey) {
    throw new Error('OpenAI API key not configured. Add OPENAI_API_KEY in the admin panel or environment.');
  }

  const baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  return new OpenAI({ apiKey: envKey, baseURL });
}

module.exports = { getClient };
