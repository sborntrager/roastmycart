/**
 * Verification script for Task 1: Foundation
 * Tests routing, auth, menu, and page shells.
 */
const { spawn } = require('child_process');

const VERIFY_PORT = Number(process.env.VERIFY_PORT || 3320);
const EXPLICIT_BASE = process.env.VERIFY_BASE_URL || process.env.BASE_URL;
const BASE = EXPLICIT_BASE || `http://127.0.0.1:${VERIFY_PORT}`;
const SHOULD_BOOT_LOCAL_SERVER = !EXPLICIT_BASE || process.env.VERIFY_BOOT_LOCAL === '1';

const tests = [];
let passed = 0;
let failed = 0;
let serverProcess = null;

function test(name, fn) {
  tests.push({ name, fn });
}

async function get(path, opts = {}) {
  const res = await fetch(new URL(path, BASE), {
    method: 'GET',
    headers: opts.headers || {},
  });
  const body = await res.text();
  return { status: res.status, body, headers: Object.fromEntries(res.headers.entries()) };
}

async function post(path, data, opts = {}) {
  const res = await fetch(new URL(path, BASE), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    body: JSON.stringify(data),
  });
  const body = await res.text();
  return { status: res.status, body, headers: Object.fromEntries(res.headers.entries()) };
}

// ---- Tests ----

test('Health check returns healthy', async () => {
  const res = await get('/health');
  const data = JSON.parse(res.body);
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(data.status === 'healthy', 'Expected healthy status');
});

test('Landing page routes correctly', async () => {
  const res = await get('/');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('Roast My Cart'), 'Missing brand name');
  assert(res.body.includes('roast-form'), 'Missing roast form');
  assert(res.body.includes('nav'), 'Missing nav/menu');
});

test('Results page routes correctly', async () => {
  const res = await get('/results?url=https://example.com');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('example.com'), 'Missing URL in results');
  assert(res.body.includes('nav'), 'Missing nav/menu');
});

test('Sign-in page routes correctly', async () => {
  const res = await get('/signin');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('signin-form'), 'Missing sign-in form');
  assert(res.body.includes('nav'), 'Missing nav/menu');
});

test('Sign-up page routes correctly', async () => {
  const res = await get('/signup');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('signup-form'), 'Missing sign-up form');
  assert(res.body.includes('nav'), 'Missing nav/menu');
});

test('Menu shows Sign In for logged-out users', async () => {
  const res = await get('/');
  assert(res.body.includes('Sign In'), 'Missing Sign In link');
  assert(res.body.includes('Get Started'), 'Missing Get Started link');
});

test('No module logic in server.js', async () => {
  const fs = require('fs');
  const serverCode = fs.readFileSync('./server.js', 'utf8');
  assert(!serverCode.includes('Pool'), 'server.js has DB pool');
  assert(!serverCode.includes('bcrypt'), 'server.js has auth logic');
  assert(!serverCode.includes('readFileSync'), 'server.js reads files directly');
  assert(serverCode.includes('require(\'./modules/'), 'server.js delegates to modules');
});

test('CSS file is served', async () => {
  const res = await get('/css/styles.css');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('--flame'), 'Missing CSS variables');
});

test('Auth JS file is served', async () => {
  const res = await get('/js/auth.js');
  assert(res.status === 200, `Expected 200, got ${res.status}`);
  assert(res.body.includes('signOut'), 'Missing signOut function');
});

test('Signup validation works', async () => {
  const res = await post('/api/auth/signup', {});
  assert(res.status === 400, `Expected 400, got ${res.status}`);
  const data = JSON.parse(res.body);
  assert(data.success === false, 'Expected success: false');
});

test('Signup with short password fails', async () => {
  const res = await post('/api/auth/signup', { email: 'test@test.com', password: '123' });
  assert(res.status === 400, `Expected 400, got ${res.status}`);
});

test('Signin validation works', async () => {
  const res = await post('/api/auth/signin', {});
  assert(res.status === 400, `Expected 400, got ${res.status}`);
});

test('Auth /me returns 401 when not signed in', async () => {
  const res = await get('/api/auth/me');
  assert(res.status === 401, `Expected 401, got ${res.status}`);
});

// ---- Runner ----

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatError(err) {
  if (!err) return 'Unknown error';
  if (err instanceof AggregateError) {
    const messages = Array.isArray(err.errors)
      ? err.errors
        .map((inner) => (inner && inner.message ? inner.message : String(inner)))
        .filter(Boolean)
      : [];
    if (messages.length) {
      return messages.join(' | ');
    }
  }
  if (err.message) return err.message;
  return String(err);
}

function makeLocalServerEnv() {
  return {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: String(VERIFY_PORT),
    BASE_URL: BASE,
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://user:pass@localhost:5432/devdb',
    COOKIE_SECRET: process.env.COOKIE_SECRET || 'local-verify-cookie-secret',
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || 'stripe',
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || 'sk_test_verify_dummy',
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_verify_dummy',
  };
}

async function waitForHealth(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(new URL('/health', BASE));
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await delay(250);
  }
  throw new Error(`Server did not become healthy within ${timeoutMs}ms`);
}

async function startLocalServerIfNeeded() {
  if (!SHOULD_BOOT_LOCAL_SERVER) {
    return;
  }

  console.log(`[verify-foundation] Booting local server at ${BASE}`);
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: makeLocalServerEnv(),
    stdio: 'inherit',
    shell: false,
  });

  serverProcess.on('error', (err) => {
    console.error('[verify-foundation] Server process error:', formatError(err));
  });

  await waitForHealth();
}

async function stopLocalServer() {
  if (!serverProcess || serverProcess.exitCode !== null) {
    return;
  }

  serverProcess.kill('SIGTERM');
  const start = Date.now();
  while (serverProcess.exitCode === null && Date.now() - start < 4000) {
    await delay(100);
  }
  if (serverProcess.exitCode === null) {
    serverProcess.kill('SIGKILL');
  }
}

async function run() {
  await startLocalServerIfNeeded();
  console.log(`\nRunning ${tests.length} verification tests...\n`);

  try {
    for (const t of tests) {
      try {
        await t.fn();
        console.log(`  [PASS] ${t.name}`);
        passed++;
      } catch (err) {
        console.log(`  [FAIL] ${t.name}: ${formatError(err)}`);
        failed++;
      }
    }
  } finally {
    await stopLocalServer();
  }

  console.log(`\n${passed} passed, ${failed} failed out of ${tests.length}\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('[verify-foundation] Fatal:', formatError(err));
  process.exit(1);
});
