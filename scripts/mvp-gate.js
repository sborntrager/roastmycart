/**
 * MVP gate runner.
 *
 * Runs launch-readiness checks in one command:
 * 1) deploy smoke bundle (payment/compliance/admin + optional auth phase)
 * 2) optional payment DB verification (user state + idempotency/schema checks)
 *
 * Usage:
 *   SMOKE_BASE_URL=https://your-domain.com npm run mvp:gate
 *
 * Optional DB verification:
 *   DATABASE_URL=... MVP_GATE_DB_EMAIL=user@example.com npm run mvp:gate
 *
 * Optional DB expectation env vars:
 *   MVP_GATE_EXPECT_PLAN=free|fivepack|unlimited
 *   MVP_GATE_EXPECT_SUBSCRIPTION=present|absent|any
 *   MVP_GATE_EXPECT_CREDITS_MIN=0
 *   MVP_GATE_EXPECT_CREDITS_EXACT=0
 *   MVP_GATE_EXPECT_FIVEPACK_MIN=0
 *   MVP_GATE_EXPECT_FIVEPACK_EXACT=0
 *   MVP_GATE_EXPECT_UNLIMITED_MIN=0
 *   MVP_GATE_EXPECT_UNLIMITED_EXACT=0
 *   MVP_GATE_SKIP_SCHEMA_CHECK=1
 */

const { spawn } = require('child_process');

const CWD = process.cwd();

function runNodeScript(scriptPath, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...(args || [])], {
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

function hasValue(v) {
  return typeof v === 'string' && v.trim() !== '';
}

function maybePushArg(args, flag, value) {
  if (hasValue(value)) {
    args.push(flag, value.trim());
  }
}

function buildDbVerifyArgs(env) {
  const args = [];

  if (hasValue(env.MVP_GATE_DB_EMAIL)) {
    args.push('--email', env.MVP_GATE_DB_EMAIL.trim());
  } else if (hasValue(env.MVP_GATE_DB_USER_ID)) {
    args.push('--user-id', env.MVP_GATE_DB_USER_ID.trim());
  } else {
    return null;
  }

  maybePushArg(args, '--expect-plan', env.MVP_GATE_EXPECT_PLAN);
  maybePushArg(args, '--expect-subscription', env.MVP_GATE_EXPECT_SUBSCRIPTION);
  maybePushArg(args, '--expect-credits-min', env.MVP_GATE_EXPECT_CREDITS_MIN);
  maybePushArg(args, '--expect-credits-exact', env.MVP_GATE_EXPECT_CREDITS_EXACT);
  maybePushArg(args, '--expect-fivepack-min', env.MVP_GATE_EXPECT_FIVEPACK_MIN);
  maybePushArg(args, '--expect-fivepack-exact', env.MVP_GATE_EXPECT_FIVEPACK_EXACT);
  maybePushArg(args, '--expect-unlimited-min', env.MVP_GATE_EXPECT_UNLIMITED_MIN);
  maybePushArg(args, '--expect-unlimited-exact', env.MVP_GATE_EXPECT_UNLIMITED_EXACT);

  if (env.MVP_GATE_SKIP_SCHEMA_CHECK === '1') {
    args.push('--skip-schema-check');
  }

  return args;
}

async function runStep(name, fn) {
  const started = Date.now();
  console.log(`\n[mvp-gate] START ${name}`);
  await fn();
  const durationMs = Date.now() - started;
  console.log(`[mvp-gate] PASS  ${name} (${durationMs}ms)`);
}

async function run() {
  const env = { ...process.env };
  const baseUrl = env.SMOKE_BASE_URL || env.BASE_URL || '';
  if (!hasValue(baseUrl)) {
    throw new Error('Missing SMOKE_BASE_URL (or BASE_URL)');
  }

  env.SMOKE_BASE_URL = baseUrl;
  console.log(`[mvp-gate] Base URL: ${baseUrl}`);

  await runStep('deploy smoke bundle', async () => {
    await runNodeScript('scripts/deploy-smoke.js', [], env);
  });

  const dbArgs = buildDbVerifyArgs(env);
  if (dbArgs) {
    await runStep('payment DB verify', async () => {
      await runNodeScript('scripts/payment-db-verify.js', dbArgs, env);
    });
  } else {
    console.log('[mvp-gate] DB verify step skipped (set MVP_GATE_DB_EMAIL or MVP_GATE_DB_USER_ID to enable)');
  }

  console.log('\n[mvp-gate] All selected MVP checks passed.');
}

run().catch((err) => {
  console.error('[mvp-gate] FAILED:', err.message);
  process.exitCode = 1;
});
