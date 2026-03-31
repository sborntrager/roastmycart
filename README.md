# Roast My Cart (Public3)

Production codebase for Roast My Cart: an Express + Postgres app with account auth, usage gating, AI roast generation, memes, alternatives, and paid plans.

## Stack

- Node.js + Express
- PostgreSQL
- Stripe (checkout + webhooks)
- OpenAI (roast generation)

## Quick Start

1. Install dependencies

```bash
npm install
```

2. Configure environment variables (see table below)

3. Run migrations

```bash
npm run migrate
```

4. Start server

```bash
npm run dev
```

Server runs on `http://localhost:3000` by default.

Production boot path uses:

```bash
npm run start:prod
```

This verifies env, runs migrations, then starts the server.

Payment smoke checks (non-destructive):

```bash
SMOKE_BASE_URL=https://your-domain.com npm run smoke:payment
```

Compliance smoke checks:

```bash
SMOKE_BASE_URL=https://your-domain.com npm run smoke:compliance
```

Admin/auth surface smoke checks:

```bash
SMOKE_BASE_URL=https://your-domain.com npm run smoke:admin
```

Run all smoke suites:

```bash
SMOKE_BASE_URL=https://your-domain.com npm run smoke:all
```

One-command deploy smoke (payment baseline + compliance + admin, plus optional auth phase):

```bash
SMOKE_BASE_URL=https://your-domain.com npm run smoke:deploy
```

MVP gate (deploy smoke + optional DB verification in one run):

```bash
SMOKE_BASE_URL=https://your-domain.com npm run mvp:gate
```

MVP gate with DB verification and expectations:

```bash
SMOKE_BASE_URL=https://your-domain.com \
DATABASE_URL=postgresql://... \
MVP_GATE_DB_EMAIL=you@example.com \
MVP_GATE_EXPECT_PLAN=unlimited \
MVP_GATE_EXPECT_SUBSCRIPTION=present \
MVP_GATE_EXPECT_FIVEPACK_MIN=1 \
MVP_GATE_EXPECT_UNLIMITED_MIN=1 \
npm run mvp:gate
```

One-command local preflight (boots app with safe dummy env + runs smoke):

```bash
npm run preflight:local
```

Note: preflight intentionally sends an unsigned webhook request to confirm signature enforcement, so one webhook signature error log line is expected.

Foundation verification sweep (auto-boots a local server with safe dummy env if no `BASE_URL` is provided):

```bash
npm run verify:foundation
```

Optional authenticated checkout checks:

Option A (manual token from signed-in browser cookie):

```bash
SMOKE_BASE_URL=https://your-domain.com \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_SESSION_TOKEN=<session_token_value> \
npm run smoke:payment
```

Option B (auto auth inside smoke script via signup/signin):

```bash
SMOKE_BASE_URL=https://your-domain.com \
SMOKE_EXPECT_PROVIDER=stripe \
SMOKE_AUTO_AUTH=1 \
SMOKE_AUTH_EMAIL=smoke-test@example.com \
SMOKE_AUTH_PASSWORD='choose-a-strong-password' \
npm run smoke:payment
```

Tip: if you omit `SMOKE_AUTH_EMAIL`, the script generates a unique throwaway email and password.
If you set `SMOKE_AUTH_EMAIL`, you must also set `SMOKE_AUTH_PASSWORD`.

Payment DB verification helper (after real Stripe test-mode purchases):

```bash
DATABASE_URL=postgresql://... npm run verify:payments-db -- --email you@example.com
```

This command also verifies required payment idempotency schema protections:
- `payments_stripe_session_id_unique`
- `payments_stripe_event_id_unique`
- `users.stripe_subscription_id`
- `payments.stripe_event_id`

Example with expectations:

```bash
DATABASE_URL=postgresql://... npm run verify:payments-db -- \
  --email you@example.com \
  --expect-plan unlimited \
  --expect-subscription present \
  --expect-fivepack-min 1 \
  --expect-unlimited-min 1
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection string |
| `COOKIE_SECRET` | Yes | Cookie signing secret (required in production) |
| `BASE_URL` | Yes (prod) | Public base URL, e.g. `https://your-domain.com` |
| `STRIPE_SECRET_KEY` | Yes (Stripe) | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | Yes (Stripe) | Stripe webhook signing secret |
| `PAYMENT_PROVIDER` | No | Active provider. Default: `stripe` |
| `STRIPE_PRICE_ID_FIVEPACK` | No | Stripe Price ID for fivepack plan (if omitted, inline $1 config is used) |
| `STRIPE_PRICE_ID_UNLIMITED` | No | Stripe Price ID for unlimited plan (if omitted, inline $5/mo config is used) |
| `PORT` | No | Server port (default `3000`) |
| `OPENAI_API_KEY` | Optional | OpenAI key fallback (can also be stored in admin key manager) |
| `OPENAI_BASE_URL` | Optional | Override OpenAI base URL |
| `MEDIA_PROXY_BASE_URL` | Optional | Base URL for meme upload proxy (if used) |
| `MEDIA_PROXY_API_KEY` | Optional | Bearer token for meme upload proxy |

## Stripe Setup (Your Own Account)

1. Create a Stripe account and switch to the right mode (test/live).
2. Add `STRIPE_SECRET_KEY` and `BASE_URL` in your deployment environment.
3. Configure a webhook endpoint:
   - URL: `https://<your-domain>/api/payment/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.deleted`
   - Copy signing secret to `STRIPE_WEBHOOK_SECRET`
4. Optional but recommended: create Stripe Prices and set:
   - `STRIPE_PRICE_ID_FIVEPACK`
   - `STRIPE_PRICE_ID_UNLIMITED`

## Payment Provider Extension Path

The app now uses a provider adapter seam.

- Registry: `modules/payment/providerRegistry.js`
- Stripe adapter: `modules/payment/providers/stripeProvider.js`

To add another provider later:

1. Add a new adapter file under `modules/payment/providers/` with the same exported contract as the Stripe adapter.
2. Register it in `providerRegistry.js`.
3. Set `PAYMENT_PROVIDER` to the new provider name.

This keeps checkout and cancellation route surfaces stable while provider internals change.

## Deploy Notes

- Use `npm run start:prod` so env verification + migrations happen before boot.
- Ensure webhook endpoint is reachable publicly over HTTPS.
- Verify `/health` returns 200 in your host health checks.
- Incident recovery and key rotation checklist: [RUNBOOK_PRODUCTION.md](./RUNBOOK_PRODUCTION.md).

## Tightening Checklist

See [TIGHTENING_ROLLOUT_PLAN.md](./TIGHTENING_ROLLOUT_PLAN.md) for the full shared plan (Step 1-6) and release criteria.

External-only tasks are tracked separately in [INTEGRATION_HANDOFF.md](./INTEGRATION_HANDOFF.md).
Run-later command sheet: [RUN_LATER_STEPS.md](./RUN_LATER_STEPS.md).
