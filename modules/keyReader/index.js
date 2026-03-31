/**
 * Key reader — decrypts and caches API keys from Postgres.
 * In: key name → Out: decrypted key value
 *
 * Usage:
 *   const keyReader = require('./modules/keyReader');
 *   const apiKey = await keyReader.get('OPENAI_API_KEY');
 *
 * Cache is invalidated per-key when admin updates a value.
 */
const { getEncryptedKey, decrypt } = require('../keyManager/queries');

// In-memory cache: keyName → { value, cachedAt }
const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function get(keyName) {
  const name = keyName.toUpperCase();

  // Return cached value if fresh
  const cached = cache.get(name);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.value;
  }

  // Fetch from DB and decrypt
  const encrypted = await getEncryptedKey(name);
  if (!encrypted) return null;

  const value = decrypt(encrypted);
  cache.set(name, { value, cachedAt: Date.now() });
  return value;
}

function invalidateCache(keyName) {
  if (keyName) {
    cache.delete(keyName.toUpperCase());
  } else {
    cache.clear();
  }
}

module.exports = { get, invalidateCache };
