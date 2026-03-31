/**
 * Deploy smoke runner.
 *
 * Runs the core production checks in one command:
 * 1) payment baseline (unauth gating + webhook signature enforcement)
 * 2) compliance routes
 * 3) admin/auth gating
 * 4) optional authenticated payment checkout checks
 *
 * Usage:
 *   SMOKE_BASE_URL=https://your-domain.com npm run smoke:deploy
 *
 * Optional authenticated phase:
 *   - Set SMOKE_RUN_AUTH=1 to force auth checks
 *   - or provide SMOKE_SESSION_TOKEN
 *   - or set SMOKE_AUTO_AUTH=1 (and optionally SMOKE_AUTH_EMAIL / SMOKE_AUTH_PASSWORD)
 */

const { spawn } = require('child_process');

const CWD = process.cwd();
const BASE_URL = process.env.SMOKE_BASE_URL || process.env.BASE_URL || '';

function runNodeScript(scriptPath, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd: CWD,
      env,
      stdio: 'inherit',
      shell: false,
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) return resolve();
      reject(new Error(`${scriptPath} failed with code ${code}`));
    });
  });
}

function shouldRunAuthChecks(env) {
  if (env.SMOKE_RUN_AUTH === '1') return true;
  if (env.SMOKE_AUTO_AUTH === '1') return true;
  if (env.SMOKE_SESSION_TOKEN) return true;
  if (env.SMOKE_AUTH_EMAIL) return true;
  return false;
}

function makeBaselinePaymentEnv(baseEnv) {
  return {
    ...baseEnv,
    SMOKE_SESSION_TOKEN: '',
    SMOKE_AUTO_AUTH: '',
    SMOKE_AUTH_EMAIL: '',
    SMOKE_AUTH_PASSWORD: '',
  };
}

function makeAuthPaymentEnv(baseEnv) {
  const env = { ...baseEnv };

  // If auth checks are requested but no mode is provided, default to auto-auth.
  if (!env.SMOKE_SESSION_TOKEN && env.SMOKE_AUTO_AUTH !== '1') {
    env.SMOKE_AUTO_AUTH = '1';
  }

  return env;
}

async function runStep(name, scriptPath, env) {
  const started = Date.now();
  console.log(`\n[deploy-smoke] START ${name}`);
  await runNodeScript(scriptPath, env);
  const ms = Date.now() - started;
  console.log(`[deploy-smoke] PASS  ${name} (${ms}ms)`);
}

async function run() {
  if (!BASE_URL) {
    throw new Error('Missing SMOKE_BASE_URL (or BASE_URL)');
  }

  const baseEnv = {
    ...process.env,
    SMOKE_BASE_URL: BASE_URL,
  };
  const runAuth = shouldRunAuthChecks(baseEnv);

  console.log(`[deploy-smoke] Base URL: ${BASE_URL}`);
  console.log(`[deploy-smoke] Authenticated phase: ${runAuth ? 'enabled' : 'skipped'}`);

  const steps = [
    {
      name: 'payment baseline',
      script: 'scripts/payment-smoke.js',
      env: makeBaselinePaymentEnv(baseEnv),
    },
    {
      name: 'compliance baseline',
      script: 'scripts/compliance-smoke.js',
      env: baseEnv,
    },
    {
      name: 'admin/auth baseline',
      script: 'scripts/admin-smoke.js',
      env: baseEnv,
    },
  ];

  if (runAuth) {
    steps.push({
      name: 'payment authenticated',
      script: 'scripts/payment-smoke.js',
      env: makeAuthPaymentEnv(baseEnv),
    });
  }

  for (const step of steps) {
    await runStep(step.name, step.script, step.env);
  }

  console.log('\n[deploy-smoke] All selected checks passed.');
}

run().catch((err) => {
  console.error('[deploy-smoke] FAILED:', err.message);
  process.exitCode = 1;
});
