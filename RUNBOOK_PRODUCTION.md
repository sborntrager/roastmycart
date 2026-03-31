# Roast My Cart Production Runbook

Last updated: March 29, 2026

This runbook covers the high-frequency incidents we expect in production and the fastest safe recovery path.

## 1) Webhook Signature Errors

### Symptom
- Logs contain:
  - `[Payment/Webhook] Signature verification failed: ...`
- Stripe dashboard shows repeated failed deliveries.

### Most likely causes
- `STRIPE_WEBHOOK_SECRET` is missing or wrong.
- Webhook endpoint in Stripe points to the wrong domain/path.
- Requests are being modified by a proxy before reaching `/api/payment/webhook`.

### Immediate checks
1. Confirm deploy env contains `STRIPE_WEBHOOK_SECRET` for the current Stripe mode (test vs live).
2. Confirm Stripe endpoint URL is exactly:
   - `https://<your-domain>/api/payment/webhook`
3. Confirm enabled events include:
   - `checkout.session.completed`
   - `customer.subscription.deleted`
4. Confirm app route is reachable:
   - `GET /health` returns `200`.

### Recovery
1. Correct the webhook secret in environment variables.
2. Restart/redeploy application.
3. In Stripe dashboard, replay failed events.
4. Verify logs show:
   - `[Payment/Webhook] Grant success ...` or duplicate skip messages.

## 2) Missing Runtime Env

### Symptom
- App fails to boot with:
  - `Runtime configuration invalid: ...`

### Required env in production
- `DATABASE_URL`
- `COOKIE_SECRET`
- `BASE_URL`
- `PAYMENT_PROVIDER=stripe`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

### Recovery
1. Add/fix missing env values in deploy platform.
2. Run local sanity check (optional):
   - `npm run verify:env`
3. Redeploy with:
   - `npm run start:prod`
4. Confirm:
   - `GET /health` is `200`
   - `GET /api/payment/provider` reports `stripe`.

## 2b) Admin Access Regressions

### Symptom
- `/admin/login` fails to render or `/admin` routing behaves unexpectedly.

### Recovery checks
1. Run:
   - `SMOKE_BASE_URL=https://<your-domain> npm run smoke:admin`
2. Confirm:
   - `/admin/login` returns `200`
   - unauth `/admin` redirects to `/signin`
   - unauth `/api/admin/keys` returns auth error (not `200`)

## 3) Key Rotation (Stripe + App Secrets)

Rotate one secret at a time and validate after each change.

### Stripe API key
1. Create new Stripe secret key in Stripe dashboard.
2. Update `STRIPE_SECRET_KEY` in deployment env.
3. Redeploy.
4. Validate checkout creation:
   - authenticated `POST /api/payment/checkout` returns `checkoutUrl`.
5. Disable old Stripe key after validation.

### Stripe webhook secret
1. In Stripe, create a new signing secret for the same webhook endpoint.
2. Update `STRIPE_WEBHOOK_SECRET` in deployment env.
3. Redeploy.
4. Replay one recent webhook event and confirm success.
5. Remove old webhook secret after validation.

### Cookie/session secret
1. Generate a new strong random `COOKIE_SECRET`.
2. Update env and redeploy.
3. Expect existing sessions to be invalidated (users will sign in again).
4. Confirm sign-in, roast, and payment flows still work.

## 4) Post-Deploy Smoke Checklist

Run after every production deploy:

1. `SMOKE_BASE_URL=https://<your-domain> npm run smoke:payment`
2. `SMOKE_BASE_URL=https://<your-domain> npm run smoke:compliance`
3. `SMOKE_BASE_URL=https://<your-domain> npm run smoke:admin`
4. Optional full run:
   - `SMOKE_BASE_URL=https://<your-domain> npm run smoke:all`

Then run one manual Stripe test checkout and verify webhook completion in logs.
