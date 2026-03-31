/**
 * Payment DB verification helper.
 *
 * Purpose:
 * - Inspect one user's payment/account state after Stripe test actions
 * - Optionally assert expectations for plan, credits, counts, and subscription state
 * - Surface any duplicate stripe_session_id / stripe_event_id records (idempotency check)
 *
 * Usage examples:
 *   DATABASE_URL=... node scripts/payment-db-verify.js --email user@example.com
 *   DATABASE_URL=... node scripts/payment-db-verify.js --email user@example.com --expect-plan fivepack --expect-fivepack-min 1
 *   DATABASE_URL=... node scripts/payment-db-verify.js --email user@example.com --expect-plan free --expect-subscription absent
 */

let pool = null;

function getPool() {
  if (!pool) {
    // Lazy load so --help can run without requiring DATABASE_URL.
    pool = require('../modules/db').pool;
  }
  return pool;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;

    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
      continue;
    }

    args[key] = next;
    i++;
  }
  return args;
}

function usage() {
  console.log(`
[payment-db-verify] Usage

Required:
  --email <user@example.com>   or   --user-id <id>

Optional expectations:
  --expect-plan <free|fivepack|unlimited>
  --expect-subscription <present|absent|any>
  --expect-credits-min <n>
  --expect-credits-exact <n>
  --expect-fivepack-min <n>
  --expect-fivepack-exact <n>
  --expect-unlimited-min <n>
  --expect-unlimited-exact <n>
  --skip-schema-check

Examples:
  node scripts/payment-db-verify.js --email user@example.com
  node scripts/payment-db-verify.js --email user@example.com --expect-plan fivepack --expect-fivepack-min 1
  node scripts/payment-db-verify.js --email user@example.com --expect-plan free --expect-subscription absent
`);
}

function toInt(value, name) {
  const n = Number.parseInt(String(value), 10);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid integer for --${name}: ${value}`);
  }
  return n;
}

function printHeader(title) {
  console.log(`\n=== ${title} ===`);
}

async function getSchemaHealth() {
  const activePool = getPool();
  const result = await activePool.query(
    `
      SELECT
        EXISTS (
          SELECT 1
          FROM pg_indexes
          WHERE schemaname = 'public'
            AND indexname = 'payments_stripe_session_id_unique'
        ) AS has_session_unique_index,
        EXISTS (
          SELECT 1
          FROM pg_indexes
          WHERE schemaname = 'public'
            AND indexname = 'payments_stripe_event_id_unique'
        ) AS has_event_unique_index,
        EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'users'
            AND column_name = 'stripe_subscription_id'
        ) AS has_user_subscription_column,
        EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'payments'
            AND column_name = 'stripe_event_id'
        ) AS has_payment_event_column
    `
  );
  return result.rows[0];
}

async function getUser(args) {
  const activePool = getPool();

  if (args.email) {
    const result = await activePool.query(
      `SELECT id, email, plan, roast_credits, week_roast_count, stripe_subscription_id
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [String(args.email)]
    );
    return result.rows[0] || null;
  }

  if (args['user-id']) {
    const userId = toInt(args['user-id'], 'user-id');
    const result = await activePool.query(
      `SELECT id, email, plan, roast_credits, week_roast_count, stripe_subscription_id
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId]
    );
    return result.rows[0] || null;
  }

  return null;
}

async function getPaymentStats(userId) {
  const activePool = getPool();

  const statsResult = await activePool.query(
    `SELECT
      COUNT(*)::int AS total_count,
      COUNT(*) FILTER (WHERE payment_type = 'fivepack')::int AS fivepack_count,
      COUNT(*) FILTER (WHERE payment_type = 'unlimited')::int AS unlimited_count
     FROM payments
     WHERE user_id = $1`,
    [userId]
  );

  const recentResult = await activePool.query(
    `SELECT payment_type, stripe_session_id, stripe_event_id, granted_at
     FROM payments
     WHERE user_id = $1
     ORDER BY granted_at DESC
     LIMIT 10`,
    [userId]
  );

  const dupSessionResult = await activePool.query(
    `SELECT stripe_session_id, COUNT(*)::int AS count
     FROM payments
     WHERE user_id = $1
       AND stripe_session_id IS NOT NULL
     GROUP BY stripe_session_id
     HAVING COUNT(*) > 1`,
    [userId]
  );

  const dupEventResult = await activePool.query(
    `SELECT stripe_event_id, COUNT(*)::int AS count
     FROM payments
     WHERE user_id = $1
       AND stripe_event_id IS NOT NULL
     GROUP BY stripe_event_id
     HAVING COUNT(*) > 1`,
    [userId]
  );

  return {
    stats: statsResult.rows[0],
    recent: recentResult.rows,
    duplicateSessions: dupSessionResult.rows,
    duplicateEvents: dupEventResult.rows,
  };
}

function runExpectations(args, user, paymentData, schemaHealth) {
  const errors = [];
  const stats = paymentData.stats;
  const skipSchemaCheck = Boolean(args['skip-schema-check']);

  if (args['expect-plan']) {
    const expectedPlan = String(args['expect-plan']).trim().toLowerCase();
    if (user.plan !== expectedPlan) {
      errors.push(`Expected plan "${expectedPlan}" but got "${user.plan}"`);
    }
  }

  if (args['expect-subscription']) {
    const expected = String(args['expect-subscription']).trim().toLowerCase();
    const hasSubscription = Boolean(user.stripe_subscription_id);

    if (!['present', 'absent', 'any'].includes(expected)) {
      errors.push(`Invalid --expect-subscription value "${args['expect-subscription']}" (use present|absent|any)`);
    } else if (expected === 'present' && !hasSubscription) {
      errors.push('Expected stripe_subscription_id to be present but it is empty');
    } else if (expected === 'absent' && hasSubscription) {
      errors.push(`Expected stripe_subscription_id to be absent but got "${user.stripe_subscription_id}"`);
    }
  }

  if (args['expect-credits-min'] !== undefined) {
    const expected = toInt(args['expect-credits-min'], 'expect-credits-min');
    if (user.roast_credits < expected) {
      errors.push(`Expected roast_credits >= ${expected}, got ${user.roast_credits}`);
    }
  }

  if (args['expect-credits-exact'] !== undefined) {
    const expected = toInt(args['expect-credits-exact'], 'expect-credits-exact');
    if (user.roast_credits !== expected) {
      errors.push(`Expected roast_credits exactly ${expected}, got ${user.roast_credits}`);
    }
  }

  if (args['expect-fivepack-min'] !== undefined) {
    const expected = toInt(args['expect-fivepack-min'], 'expect-fivepack-min');
    if (stats.fivepack_count < expected) {
      errors.push(`Expected fivepack_count >= ${expected}, got ${stats.fivepack_count}`);
    }
  }

  if (args['expect-fivepack-exact'] !== undefined) {
    const expected = toInt(args['expect-fivepack-exact'], 'expect-fivepack-exact');
    if (stats.fivepack_count !== expected) {
      errors.push(`Expected fivepack_count exactly ${expected}, got ${stats.fivepack_count}`);
    }
  }

  if (args['expect-unlimited-min'] !== undefined) {
    const expected = toInt(args['expect-unlimited-min'], 'expect-unlimited-min');
    if (stats.unlimited_count < expected) {
      errors.push(`Expected unlimited_count >= ${expected}, got ${stats.unlimited_count}`);
    }
  }

  if (args['expect-unlimited-exact'] !== undefined) {
    const expected = toInt(args['expect-unlimited-exact'], 'expect-unlimited-exact');
    if (stats.unlimited_count !== expected) {
      errors.push(`Expected unlimited_count exactly ${expected}, got ${stats.unlimited_count}`);
    }
  }

  if (paymentData.duplicateSessions.length > 0) {
    errors.push('Detected duplicate stripe_session_id rows in payments for this user');
  }

  if (paymentData.duplicateEvents.length > 0) {
    errors.push('Detected duplicate stripe_event_id rows in payments for this user');
  }

  if (!skipSchemaCheck) {
    if (!schemaHealth.has_session_unique_index) {
      errors.push('Missing required index: payments_stripe_session_id_unique');
    }
    if (!schemaHealth.has_event_unique_index) {
      errors.push('Missing required index: payments_stripe_event_id_unique');
    }
    if (!schemaHealth.has_user_subscription_column) {
      errors.push('Missing required column: users.stripe_subscription_id');
    }
    if (!schemaHealth.has_payment_event_column) {
      errors.push('Missing required column: payments.stripe_event_id');
    }
  }

  return errors;
}

function printSummary(user, paymentData, schemaHealth) {
  const stats = paymentData.stats;

  printHeader('User');
  console.log(`id: ${user.id}`);
  console.log(`email: ${user.email}`);
  console.log(`plan: ${user.plan}`);
  console.log(`roast_credits: ${user.roast_credits}`);
  console.log(`week_roast_count: ${user.week_roast_count}`);
  console.log(`stripe_subscription_id: ${user.stripe_subscription_id || '(none)'}`);

  printHeader('Payments');
  console.log(`total_count: ${stats.total_count}`);
  console.log(`fivepack_count: ${stats.fivepack_count}`);
  console.log(`unlimited_count: ${stats.unlimited_count}`);

  printHeader('Recent Payments (max 10)');
  if (paymentData.recent.length === 0) {
    console.log('(none)');
  } else {
    for (const row of paymentData.recent) {
      console.log(
        `${row.granted_at.toISOString()} | type=${row.payment_type} | session=${row.stripe_session_id || '-'} | event=${row.stripe_event_id || '-'}`
      );
    }
  }

  printHeader('Idempotency Duplicates');
  if (paymentData.duplicateSessions.length === 0 && paymentData.duplicateEvents.length === 0) {
    console.log('No duplicate stripe_session_id or stripe_event_id records found for this user.');
    return;
  }

  if (paymentData.duplicateSessions.length > 0) {
    console.log('Duplicate stripe_session_id rows:');
    for (const row of paymentData.duplicateSessions) {
      console.log(`  ${row.stripe_session_id} -> count=${row.count}`);
    }
  }

  if (paymentData.duplicateEvents.length > 0) {
    console.log('Duplicate stripe_event_id rows:');
    for (const row of paymentData.duplicateEvents) {
      console.log(`  ${row.stripe_event_id} -> count=${row.count}`);
    }
  }

  printHeader('Schema Health');
  console.log(`payments_stripe_session_id_unique: ${schemaHealth.has_session_unique_index ? 'present' : 'missing'}`);
  console.log(`payments_stripe_event_id_unique: ${schemaHealth.has_event_unique_index ? 'present' : 'missing'}`);
  console.log(`users.stripe_subscription_id: ${schemaHealth.has_user_subscription_column ? 'present' : 'missing'}`);
  console.log(`payments.stripe_event_id: ${schemaHealth.has_payment_event_column ? 'present' : 'missing'}`);
}

async function run() {
  const args = parseArgs(process.argv);

  if (args.help || args.h) {
    usage();
    process.exit(0);
  }

  if (!args.email && !args['user-id']) {
    usage();
    throw new Error('You must provide either --email or --user-id');
  }

  const user = await getUser(args);
  if (!user) {
    throw new Error('No matching user found');
  }

  const paymentData = await getPaymentStats(user.id);
  const schemaHealth = await getSchemaHealth();
  printSummary(user, paymentData, schemaHealth);

  const errors = runExpectations(args, user, paymentData, schemaHealth);
  if (errors.length > 0) {
    printHeader('Expectation Failures');
    for (const err of errors) {
      console.error(`- ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  if (
    args['expect-plan'] !== undefined ||
    args['expect-subscription'] !== undefined ||
    args['expect-credits-min'] !== undefined ||
    args['expect-credits-exact'] !== undefined ||
    args['expect-fivepack-min'] !== undefined ||
    args['expect-fivepack-exact'] !== undefined ||
    args['expect-unlimited-min'] !== undefined ||
    args['expect-unlimited-exact'] !== undefined
  ) {
    printHeader('Expectations');
    console.log('All expectations passed.');
  }
}

run()
  .catch((err) => {
    console.error(`[payment-db-verify] FAILED: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (pool) {
      await pool.end();
    }
  });
