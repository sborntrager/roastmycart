# Integration Handoff (Owner Tasks)

Last updated: March 29, 2026

This file lists only steps that require external access (Stripe account, deployment dashboard, DNS/domain, etc.) and therefore cannot be fully completed from local code edits alone.

## Stripe Account Tasks (You)

- [ ] Create Stripe account and choose test/live mode.
- [ ] Create/verify products and prices:
  - [ ] `fivepack` ($1 one-time)
  - [ ] `unlimited` ($5/month)
- [ ] Set webhook endpoint in Stripe:
  - [ ] `https://<your-domain>/api/payment/webhook`
  - [ ] Events enabled:
    - [ ] `checkout.session.completed`
    - [ ] `customer.subscription.deleted`
- [ ] Copy Stripe keys/secrets for deployment:
  - [ ] `STRIPE_SECRET_KEY`
  - [ ] `STRIPE_WEBHOOK_SECRET`
  - [ ] Optional: `STRIPE_PRICE_ID_FIVEPACK`, `STRIPE_PRICE_ID_UNLIMITED`

## Deployment Env Tasks (You/Engineer)

- [ ] Add env vars in host platform:
  - [ ] `DATABASE_URL`
  - [ ] `COOKIE_SECRET`
  - [ ] `BASE_URL`
  - [ ] `PAYMENT_PROVIDER=stripe`
  - [ ] `STRIPE_SECRET_KEY`
  - [ ] `STRIPE_WEBHOOK_SECRET`
  - [ ] Optional (needed for meme image upload): `MEDIA_PROXY_BASE_URL`, `MEDIA_PROXY_API_KEY`
- [ ] Deploy/restart app using production start path (`npm run start:prod` in render config).

## Post-Deploy Verification (You/Engineer)

- [ ] Run payment smoke baseline:
  - [ ] `SMOKE_BASE_URL=https://<your-domain> npm run smoke:payment`
- [ ] Optional single-command baseline smoke bundle:
  - [ ] `SMOKE_BASE_URL=https://<your-domain> npm run smoke:deploy`
- [ ] Optional single-command MVP gate (smoke bundle + optional DB verify):
  - [ ] `SMOKE_BASE_URL=https://<your-domain> npm run mvp:gate`
- [ ] Run admin/auth smoke baseline:
  - [ ] `SMOKE_BASE_URL=https://<your-domain> npm run smoke:admin`
- [ ] Run authenticated checkout smoke:
  - [ ] Option A: obtain a valid `session_token` from signed-in browser
  - [ ] `SMOKE_BASE_URL=https://<your-domain> SMOKE_SESSION_TOKEN=<token> npm run smoke:payment`
  - [ ] Option B: auto auth in script
  - [ ] `SMOKE_BASE_URL=https://<your-domain> SMOKE_AUTO_AUTH=1 SMOKE_AUTH_EMAIL=<email> SMOKE_AUTH_PASSWORD=<password> npm run smoke:payment`
- [ ] Complete two real test-mode purchases and confirm DB updates:
  - [ ] fivepack grant
  - [ ] unlimited upgrade
- [ ] Cancel subscription and verify downgrade.
- [ ] Recommended helper for DB verification:
  - [ ] `DATABASE_URL=postgresql://... npm run verify:payments-db -- --email <test-user-email>`
  - [ ] includes schema/idempotency guard checks (Stripe event/session uniqueness + required columns)

## Where This Is Wired In Code

- Provider registry: `modules/payment/providerRegistry.js`
- Stripe adapter: `modules/payment/providers/stripeProvider.js`
- Checkout + webhook routes: `modules/payment/routes.js`
- Subscription cancel flow: `modules/auth/routes.js`
- Runtime env validation: `modules/config/runtimeConfig.js`
