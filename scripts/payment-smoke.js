/**
 * Payment smoke checks (Step 3 baseline).
 *
 * Runs non-destructive checks against a running app:
 * 1) /health is reachable
 * 2) /api/payment/provider reports active provider
 * 3) unauth checkout is rejected (auth gate intact)
 * 4) webhook endpoint enforces signature verification
 *
 * Usage:
 *   SMOKE_BASE_URL=https://your-domain.com node scripts/payment-smoke.js
 *   # or rely on BASE_URL
 *
 * Optional authenticated flow modes:
 *   1) Manual session token:
 *      SMOKE_SESSION_TOKEN=<token> ...
 *   2) Auto auth (signup/signin to get session cookie):
 *      SMOKE_AUTO_AUTH=1 SMOKE_AUTH_EMAIL=<email> SMOKE_AUTH_PASSWORD=<password> ...
 */

const { randomBytes } = require('crypto');

const DEFAULT_BASE = process.env.SMOKE_BASE_URL || process.env.BASE_URL || 'http://localhost:3000';
const EXPECT_PROVIDER = process.env.SMOKE_EXPECT_PROVIDER || 'stripe';
const SESSION_TOKEN = process.env.SMOKE_SESSION_TOKEN || '';
const AUTO_AUTH = process.env.SMOKE_AUTO_AUTH === '1';
const AUTH_EMAIL = process.env.SMOKE_AUTH_EMAIL || '';
const AUTH_PASSWORD = process.env.SMOKE_AUTH_PASSWORD || '';

function joinUrl(base, pathname) {
  return new URL(pathname, base).toString();
}

function makeGeneratedEmail() {
  const tag = `${Date.now()}_${randomBytes(3).toString('hex')}`;
  return `smoke_${tag}@example.com`;
}

function makeGeneratedPassword() {
  return `Smoke_${randomBytes(10).toString('hex')}`;
}

function getSetCookieHeaderValue(headers) {
  if (headers && typeof headers.getSetCookie === 'function') {
    const values = headers.getSetCookie();
    if (Array.isArray(values) && values.length > 0) {
      return values.join(', ');
    }
  }
  return headers && typeof headers.get === 'function' ? (headers.get('set-cookie') || '') : '';
}

function extractSessionTokenFromSetCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const match = String(setCookieHeader).match(/session_token=([^;]+)/i);
  return match ? match[1] : '';
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { res, data };
}

async function getAuthenticatedSessionToken() {
  if (SESSION_TOKEN) {
    return { token: SESSION_TOKEN, mode: 'provided' };
  }

  if (!AUTO_AUTH && !AUTH_EMAIL) {
    return { token: '', mode: 'none' };
  }

  if (AUTH_EMAIL && !AUTH_PASSWORD) {
    throw new Error(
      'SMOKE_AUTH_PASSWORD is required when SMOKE_AUTH_EMAIL is provided (or omit SMOKE_AUTH_EMAIL to auto-generate both)'
    );
  }

  const email = AUTH_EMAIL || makeGeneratedEmail();
  const password = AUTH_PASSWORD || makeGeneratedPassword();
  const signupUrl = joinUrl(DEFAULT_BASE, '/api/auth/signup');
  const signinUrl = joinUrl(DEFAULT_BASE, '/api/auth/signin');

  const signup = await postJson(signupUrl, { email, password });
  let token = extractSessionTokenFromSetCookie(getSetCookieHeaderValue(signup.res.headers));

  if (signup.res.status === 200 && token) {
    return { token, mode: 'auto-signup', email };
  }

  const alreadyExists = signup.res.status === 409;
  if (!alreadyExists) {
    const detail = signup.data && signup.data.message ? `: ${signup.data.message}` : '';
    throw new Error(`Auto-auth signup failed (${signup.res.status})${detail}`);
  }

  const signin = await postJson(signinUrl, { email, password });
  token = extractSessionTokenFromSetCookie(getSetCookieHeaderValue(signin.res.headers));

  if (signin.res.status !== 200 || !token) {
    const detail = signin.data && signin.data.message ? `: ${signin.data.message}` : '';
    throw new Error(`Auto-auth signin failed (${signin.res.status})${detail}`);
  }

  return { token, mode: 'auto-signin', email };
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

async function getJson(url, init) {
  const res = await fetch(url, init);
  let body;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { res, body };
}

async function run() {
  console.log(`[smoke] Base URL: ${DEFAULT_BASE}`);
  console.log(`[smoke] Expect provider: ${EXPECT_PROVIDER}`);
  const authSession = await getAuthenticatedSessionToken();
  const sessionToken = authSession.token;

  if (sessionToken) {
    console.log('[smoke] Authenticated checkout checks: enabled');
    if (authSession.mode === 'provided') {
      console.log('[smoke] Auth mode: provided session token');
    } else {
      console.log(`[smoke] Auth mode: ${authSession.mode} (${authSession.email})`);
    }
  } else {
    console.log('[smoke] Authenticated checkout checks: skipped (set SMOKE_SESSION_TOKEN or SMOKE_AUTO_AUTH=1)');
  }

  const results = [];

  results.push(
    await check('GET /health', async () => {
      const { res, body } = await getJson(joinUrl(DEFAULT_BASE, '/health'));
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`);
      }
      if (!body || body.status !== 'healthy') {
        throw new Error('Unexpected health response body');
      }
    })
  );

  results.push(
    await check('GET /api/payment/provider', async () => {
      const { res, body } = await getJson(joinUrl(DEFAULT_BASE, '/api/payment/provider'));
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`);
      }
      if (!body || body.success !== true) {
        throw new Error('Expected success=true');
      }
      if (!body.provider) {
        throw new Error('Missing provider in response');
      }
      if (body.provider !== EXPECT_PROVIDER) {
        throw new Error(`Expected provider "${EXPECT_PROVIDER}", got "${body.provider}"`);
      }
    })
  );

  results.push(
    await check('POST /api/payment/checkout unauth is gated', async () => {
      const { res, body } = await getJson(joinUrl(DEFAULT_BASE, '/api/payment/checkout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'fivepack' }),
      });
      if (res.status !== 401) {
        throw new Error(`Expected 401, got ${res.status}`);
      }
      if (!body || body.success !== false) {
        throw new Error('Expected success=false');
      }
    })
  );

  results.push(
    await check('POST /api/payment/webhook requires signature', async () => {
      const { res } = await getJson(joinUrl(DEFAULT_BASE, '/api/payment/webhook'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'evt_fake', type: 'checkout.session.completed' }),
      });
      // Accept either 400 (signature rejected) or 503 (provider not configured).
      if (![400, 503].includes(res.status)) {
        throw new Error(`Expected 400/503, got ${res.status}`);
      }
    })
  );

  if (sessionToken) {
    const cookieHeader = `session_token=${sessionToken}`;

    results.push(
      await check('POST /api/payment/checkout fivepack (auth)', async () => {
        const { res, body } = await getJson(joinUrl(DEFAULT_BASE, '/api/payment/checkout'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieHeader,
          },
          body: JSON.stringify({ plan: 'fivepack' }),
        });
        if (res.status !== 200) {
          throw new Error(`Expected 200, got ${res.status}`);
        }
        if (!body || body.success !== true || !body.checkoutUrl) {
          throw new Error('Missing checkoutUrl');
        }
      })
    );

    results.push(
      await check('POST /api/payment/checkout unlimited (auth)', async () => {
        const { res, body } = await getJson(joinUrl(DEFAULT_BASE, '/api/payment/checkout'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieHeader,
          },
          body: JSON.stringify({ plan: 'unlimited' }),
        });
        if (res.status !== 200) {
          throw new Error(`Expected 200, got ${res.status}`);
        }
        if (!body || body.success !== true || !body.checkoutUrl) {
          throw new Error('Missing checkoutUrl');
        }
      })
    );
  }

  const passed = results.filter(Boolean).length;
  const total = results.length;
  console.log(`\n[smoke] ${passed}/${total} checks passed`);
  process.exitCode = passed === total ? 0 : 1;
}

run().catch((err) => {
  console.error('[smoke] Fatal error:', err.message);
  process.exitCode = 1;
});
