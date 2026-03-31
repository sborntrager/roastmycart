/**
 * Verify runtime environment configuration.
 * Usage: node scripts/verify-env.js
 */

const { validateRuntimeConfig } = require('../modules/config/runtimeConfig');

try {
  const config = validateRuntimeConfig();
  console.log(`[env] OK (node_env=${config.nodeEnv}, payment_provider=${config.paymentProvider})`);
  process.exit(0);
} catch (err) {
  console.error('[env] INVALID');
  console.error(err.message);
  process.exit(1);
}

