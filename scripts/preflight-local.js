/**
 * Local preflight runner.
 *
 * Boots the app with safe dummy env values, then runs:
 * - payment smoke
 * - compliance smoke
 * - admin smoke
 *
 * This is for local readiness checks before external integrations are wired.
 */

const { spawn } = require('child_process');

const CWD = process.cwd();
const DEFAULT_PORT = Number(process.env.PREFLIGHT_PORT || 3310);
const BASE_URL = `http://localhost:${DEFAULT_PORT}`;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeEnv() {
  return {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: String(DEFAULT_PORT),
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://user:pass@localhost:5432/devdb',
    COOKIE_SECRET: process.env.COOKIE_SECRET || 'local-preflight-cookie-secret',
    BASE_URL,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || 'stripe',
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || 'sk_test_preflight_dummy',
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_preflight_dummy',
    SMOKE_BASE_URL: BASE_URL,
    SMOKE_EXPECT_PROVIDER: process.env.SMOKE_EXPECT_PROVIDER || 'stripe',
  };
}

function runCommand(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: CWD,
      env,
      stdio: 'inherit',
      shell: false,
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) return resolve();
      reject(new Error(`${command} ${args.join(' ')} failed with code ${code}`));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(new URL('/health', baseUrl));
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await delay(500);
  }
  throw new Error(`Server did not become healthy within ${timeoutMs}ms`);
}

async function shutdownServer(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  const start = Date.now();
  while (child.exitCode === null && Date.now() - start < 4000) {
    await delay(100);
  }
  if (child.exitCode === null) {
    child.kill('SIGKILL');
  }
}

async function run() {
  const env = makeEnv();
  console.log(`[preflight] Using base URL: ${env.SMOKE_BASE_URL}`);

  const server = spawn(process.execPath, ['server.js'], {
    cwd: CWD,
    env,
    stdio: 'inherit',
    shell: false,
  });
  let serverExitCode = null;
  server.on('exit', (code) => {
    serverExitCode = code;
  });

  try {
    await waitForHealth(env.SMOKE_BASE_URL, 20000);
    if (serverExitCode !== null && serverExitCode !== 0) {
      throw new Error(`Server exited early with code ${serverExitCode}`);
    }
    console.log('[preflight] Server healthy, running smoke checks...');

    await runCommand(process.execPath, ['scripts/payment-smoke.js'], env);
    await runCommand(process.execPath, ['scripts/compliance-smoke.js'], env);
    await runCommand(process.execPath, ['scripts/admin-smoke.js'], env);

    console.log('[preflight] All smoke checks passed.');
  } finally {
    await shutdownServer(server);
  }
}

run().catch((err) => {
  console.error('[preflight] FAILED:', err.message);
  process.exitCode = 1;
});
