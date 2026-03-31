# Roast My Cart Tightening Plan (Public3)

Last updated: March 29, 2026

## Goal

Lock down production reliability and payment correctness on `Public3`, with Stripe first and a clean path for additional payment providers later.

## Step 1 - Stripe Foundation (Owner: You)

1. Create Stripe account (start in test mode).
2. Create products/prices for:
   - `fivepack` ($1 one-time)
   - `unlimited` ($5/month)
3. Configure webhook endpoint:
   - `https://<your-domain>/api/payment/webhook`
4. Enable events:
   - `checkout.session.completed`
   - `customer.subscription.deleted`
5. Share/enter the generated keys in deployment env:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`

## Step 2 - Env + Infra Lock (Owner: Engineering)

1. Set required runtime env:
   - `DATABASE_URL`
   - `COOKIE_SECRET`
   - `BASE_URL`
   - `PAYMENT_PROVIDER=stripe`
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
2. Optional (recommended):
   - `STRIPE_PRICE_ID_FIVEPACK`
   - `STRIPE_PRICE_ID_UNLIMITED`
3. Run migrations:
   - `npm run migrate`
4. Restart app.
5. Confirm `/health` is green.

## Step 3 - Payment E2E Verification (Owner: Engineering + QA)

Run baseline smoke first:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:payment
```

Or run bundled baseline smoke in one command:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:deploy
```

Or run full MVP gate (smoke bundle + optional DB verify):

```bash
SMOKE_BASE_URL=https://<your-domain> npm run mvp:gate
```

Optional authenticated smoke (recommended):

Option A (manual session cookie token):

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_SESSION_TOKEN=<session_token> \
npm run smoke:payment
```

Option B (auto auth via signup/signin in smoke script):

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_AUTO_AUTH=1 \
SMOKE_AUTH_EMAIL=smoke-test@example.com \
SMOKE_AUTH_PASSWORD='<strong-password>' \
npm run smoke:payment
```

1. Confirm provider endpoint:
   - `GET /api/payment/provider` returns `stripe`.
2. Test checkout for both plans:
   - fivepack purchase grants credits once.
   - unlimited purchase upgrades plan once.
3. Confirm webhook idempotency:
   - repeated event delivery does not double-grant.
4. Cancel unlimited subscription:
   - provider-side cancel succeeds.
   - local plan downgrades to free.

## Step 4 - Compliance + UX Regression (Owner: QA)

1. Legal routes render and are linked in footer:
   - `/privacy`
   - `/terms`
   - `/cookies`
   - `/refunds`
   - `/disclaimer`
2. Cookie consent banner behavior:
   - appears first visit.
   - dismiss persists.
3. Results page disclosure:
   - FTC affiliate disclosure visible before scroll.

Baseline automation:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:compliance
```

Admin/auth gate automation:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:admin
```

## Step 5 - Launch Guardrails (Owner: Engineering)

1. Add runbook entries for:
   - webhook signature errors
   - missing env recovery
   - key rotation
2. Use `RUNBOOK_PRODUCTION.md` as the baseline operational runbook.
3. Keep deploy smoke checklist:
   - health endpoint
   - checkout create
   - webhook delivery
   - account plan state

## Step 6 - Future Provider Expansion (Owner: Engineering)

1. Add new adapter under `modules/payment/providers/`.
2. Register provider in `modules/payment/providerRegistry.js`.
3. Set `PAYMENT_PROVIDER=<new-provider>`.
4. Re-run Step 3 E2E suite with that provider.

## Exit Criteria

1. No credit-grant path exists outside verified webhooks.
2. Stripe webhook delivery produces correct, idempotent grants.
3. Legal/compliance pages and disclosures are live and correct.
4. Runtime fails fast on missing critical env instead of failing mid-request.
