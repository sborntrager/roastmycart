# Run Later Steps (Copy/Paste)

Last updated: March 29, 2026

Use this file after Stripe/account/deploy credentials are ready.

## 1) Set Required Runtime Env (Host Dashboard)

- `DATABASE_URL`
- `COOKIE_SECRET`
- `BASE_URL`
- `PAYMENT_PROVIDER=stripe`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- Optional: `STRIPE_PRICE_ID_FIVEPACK`, `STRIPE_PRICE_ID_UNLIMITED`
- Optional (for meme image upload): `MEDIA_PROXY_BASE_URL`, `MEDIA_PROXY_API_KEY`

## 2) Start in Production Mode

```bash
npm run start:prod
```

## 3) Baseline Payment Smoke

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:payment
```

## 4) Compliance Smoke

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:compliance
```

## 5) Run All Smoke Checks Together

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:all
```

## 5b) One-Command Deploy Smoke (Recommended)

Runs payment baseline + compliance + admin in one command.  
If you also set `SMOKE_RUN_AUTH=1` (or provide auth env), it appends authenticated checkout checks.

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:deploy
```

With authenticated phase enabled:

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_RUN_AUTH=1 \
SMOKE_AUTO_AUTH=1 \
SMOKE_AUTH_EMAIL=smoke-test@example.com \
SMOKE_AUTH_PASSWORD='<strong-password>' \
npm run smoke:deploy
```

## 5c) MVP Gate Command (Recommended)

Runs deploy smoke bundle and optionally runs DB verification in the same command.

Baseline:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run mvp:gate
```

With DB verification expectations:

```bash
SMOKE_BASE_URL=https://<your-domain> \
DATABASE_URL=postgresql://... \
MVP_GATE_DB_EMAIL=you@example.com \
MVP_GATE_EXPECT_PLAN=unlimited \
MVP_GATE_EXPECT_SUBSCRIPTION=present \
MVP_GATE_EXPECT_FIVEPACK_MIN=1 \
MVP_GATE_EXPECT_UNLIMITED_MIN=1 \
npm run mvp:gate
```

## 6) Admin/Auth Surface Smoke

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:admin
```

## 7) Authenticated Payment Smoke (Recommended)

Option A (manual token from signed-in browser session):

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_SESSION_TOKEN=<session_token> \
npm run smoke:payment
```

Option B (auto auth in smoke script via signup/signin):

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_AUTO_AUTH=1 \
SMOKE_AUTH_EMAIL=smoke-test@example.com \
SMOKE_AUTH_PASSWORD='<strong-password>' \
npm run smoke:payment
```

Tip: if you omit `SMOKE_AUTH_EMAIL`, the script generates a unique throwaway email and password.
If you set `SMOKE_AUTH_EMAIL`, you must also set `SMOKE_AUTH_PASSWORD`.

## 8) Manual Stripe Verification

1. Complete one test purchase for fivepack.
2. Complete one test purchase for unlimited.
3. Confirm no double-grants on webhook retries.
4. Cancel unlimited subscription and confirm downgrade.

## 9) DB State Verification Helper (Recommended)

Inspect and assert user payment/account state after each manual Stripe action:

```bash
DATABASE_URL=postgresql://... npm run verify:payments-db -- --email you@example.com
```

This also checks that critical webhook idempotency schema protections are present
(unique indexes + required Stripe columns).

Example assertions:

```bash
DATABASE_URL=postgresql://... npm run verify:payments-db -- \
  --email you@example.com \
  --expect-fivepack-min 1 \
  --expect-unlimited-min 1 \
  --expect-plan unlimited \
  --expect-subscription present
```

After cancellation:

```bash
DATABASE_URL=postgresql://... npm run verify:payments-db -- \
  --email you@example.com \
  --expect-plan free \
  --expect-subscription absent
```

## Related Docs

- Full owner checklist: `INTEGRATION_HANDOFF.md`
- Full rollout plan: `TIGHTENING_ROLLOUT_PLAN.md`
