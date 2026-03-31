/**
 * Generate ADMIN_PASSWORD_HASH for the admin panel.
 *
 * Usage:
 *   node scripts/generate-admin-hash.js <your-password>
 *
 * Output: set ADMIN_PASSWORD_HASH=<hash> in your Render environment variables.
 *
 * The hash format is: salt:derivedKey (both hex-encoded)
 * Uses Node.js crypto.scrypt — no external dependencies required.
 */
const crypto = require('crypto');

const password = process.argv[2];

if (!password) {
  console.error('Usage: node scripts/generate-admin-hash.js <your-password>');
  process.exit(1);
}

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
crypto.scrypt(password, salt, KEY_LENGTH, (err, derivedKey) => {
  if (err) {
    console.error('Error generating hash:', err.message);
    process.exit(1);
  }
  const hash = `${salt}:${derivedKey.toString('hex')}`;
  console.log('\nSet this as your ADMIN_PASSWORD_HASH environment variable:\n');
  console.log(hash);
  console.log('\nAlso generate ENCRYPTION_SECRET (run this and use the output):\n');
  console.log(crypto.randomBytes(32).toString('hex'));
  console.log('');
});
