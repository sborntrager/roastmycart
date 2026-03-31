/**
 * Admin surface smoke checks.
 *
 * Checks:
 * 1) /admin/login is reachable and contains expected markers
 * 2) /admin redirects unauth users to /signin
 * 3) /admin?tab=users redirects unauth users to /signin with redirect target
 * 4) /api/admin/keys is auth-gated
 *
 * Usage:
 *   SMOKE_BASE_URL=https://your-domain.com node scripts/admin-smoke.js
 */

const BASE = process.env.SMOKE_BASE_URL || process.env.BASE_URL || 'http://localhost:3000';

function url(pathname) {
  return new URL(pathname, BASE).toString();
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    return true;
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    return false;
  }
}

function ensureStatus(res, allowed, context) {
  if (!allowed.includes(res.status)) {
    throw new Error(`${context}: expected status ${allowed.join('/')} got ${res.status}`);
  }
}

function ensureRedirectToSignin(location, context) {
  if (!location) {
    throw new Error(`${context}: missing Location header`);
  }
  if (!location.startsWith('/signin')) {
    throw new Error(`${context}: expected redirect to /signin, got ${location}`);
  }
}

async function run() {
  console.log(`[admin-smoke] Base URL: ${BASE}`);
  const results = [];

  results.push(
    await check('GET /admin/login', async () => {
      const res = await fetch(url('/admin/login'));
      const text = await res.text();
      ensureStatus(res, [200], '/admin/login');
      if (!text.includes('Admin Access')) {
        throw new Error('Missing "Admin Access" marker');
      }
      if (!text.includes('/signin?redirect=/admin')) {
        throw new Error('Missing signin redirect link');
      }
    })
  );

  results.push(
    await check('GET /admin redirects unauth', async () => {
      const res = await fetch(url('/admin'), { redirect: 'manual' });
      ensureStatus(res, [301, 302, 303, 307, 308], '/admin');
      ensureRedirectToSignin(res.headers.get('location'), '/admin');
    })
  );

  results.push(
    await check('GET /admin?tab=users redirects unauth', async () => {
      const res = await fetch(url('/admin?tab=users'), { redirect: 'manual' });
      ensureStatus(res, [301, 302, 303, 307, 308], '/admin?tab=users');
      const location = res.headers.get('location');
      ensureRedirectToSignin(location, '/admin?tab=users');
      if (!location.includes('redirect=')) {
        throw new Error('Expected redirect query parameter to be preserved');
      }
    })
  );

  results.push(
    await check('GET /api/admin/keys is gated', async () => {
      const res = await fetch(url('/api/admin/keys'));
      ensureStatus(res, [401, 403], '/api/admin/keys');
      const body = await res.json().catch(() => ({}));
      if (body.success !== false) {
        throw new Error('Expected success=false for unauth API access');
      }
    })
  );

  const passed = results.filter(Boolean).length;
  const total = results.length;
  console.log(`\n[admin-smoke] ${passed}/${total} checks passed`);
  process.exitCode = passed === total ? 0 : 1;
}

run().catch((err) => {
  console.error('[admin-smoke] Fatal error:', err.message);
  process.exitCode = 1;
});
