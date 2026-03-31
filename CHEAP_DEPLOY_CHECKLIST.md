# Cheap Launch Checklist (Cloudflare + Railway + Neon)

Last updated: March 31, 2026

Goal: get online first with minimal cost, then swap in real API keys.

## Target Stack

- DNS/CDN: Cloudflare Free
- App hosting: Railway (trial, then Hobby)
- Database: Neon Free Postgres
- Domain registrar: Namecheap (keep domain there)

## Expected Cost

- Cloudflare DNS: $0
- Neon Postgres: $0 (free tier)
- Railway: trial first, then Hobby minimum ($5/month) if you continue
- Domain renewal: your Namecheap renewal cost

## 1) Cloudflare + Domain Setup

- [ ] Create/login to Cloudflare account.
- [ ] Add your domain to Cloudflare.
- [ ] Choose the Free plan.
- [ ] Copy the two Cloudflare nameservers shown in setup.
- [ ] In Namecheap, open Domain List -> Manage -> Nameservers.
- [ ] Set Nameservers to `CustomDNS`.
- [ ] Paste the Cloudflare nameservers and save.
- [ ] Wait for Cloudflare to detect active nameservers.

## 2) Deploy App to Railway

- [ ] Create/login to Railway account.
- [ ] Create a new project from your GitHub repo.
- [ ] Confirm service starts successfully.
- [ ] In Railway service networking, click `Generate Domain`.
- [ ] Copy the generated Railway domain (for example, `xxxxx.up.railway.app`).

## 3) Create Database on Neon

- [ ] Create/login to Neon.
- [ ] Create a new Postgres project.
- [ ] Copy Neon connection string (`postgresql://...`).

## 4) Set Railway Environment Variables

Set these first (placeholders are OK for now):

- [ ] `DATABASE_URL=postgresql://<neon-connection-string>`
- [ ] `COOKIE_SECRET=<long-random-string>`
- [ ] `BASE_URL=https://<your-domain>`
- [ ] `PAYMENT_PROVIDER=stripe`
- [ ] `STRIPE_SECRET_KEY=sk_test_placeholder`
- [ ] `STRIPE_WEBHOOK_SECRET=whsec_placeholder`

Optional now, can add later:

- [ ] `OPENAI_API_KEY=<later>`
- [ ] `STRIPE_PRICE_ID_FIVEPACK=<later>`
- [ ] `STRIPE_PRICE_ID_UNLIMITED=<later>`
- [ ] `MEDIA_PROXY_BASE_URL=<optional>`
- [ ] `MEDIA_PROXY_API_KEY=<optional>`

## 5) Connect Custom Domain to Railway

- [ ] In Railway service settings, add custom domain:
- [ ] `www.<your-domain>`
- [ ] Optional apex/root: `<your-domain>`
- [ ] Copy the CNAME target Railway gives you (often `*.up.railway.app`).

In Cloudflare DNS:

- [ ] Add `CNAME` for `www` -> `<railway-cname-target>`
- [ ] Add `CNAME` for `@` -> `<railway-cname-target>` (Cloudflare supports apex flattening)
- [ ] Start with Proxy status `DNS only` for initial troubleshooting
- [ ] After verified, you can switch to proxied if desired

## 6) First Live Checks

- [ ] Open `https://<your-domain>/health` and confirm `200` with healthy status.
- [ ] Confirm app homepage loads on your domain.
- [ ] Run deploy smoke:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run smoke:deploy
```

- [ ] Optional auth smoke:

```bash
SMOKE_BASE_URL=https://<your-domain> \
SMOKE_RUN_AUTH=1 \
SMOKE_AUTO_AUTH=1 \
npm run smoke:deploy
```

## 7) MVP Gate Command

- [ ] Run one-command gate:

```bash
SMOKE_BASE_URL=https://<your-domain> npm run mvp:gate
```

- [ ] After test purchases, include DB verification:

```bash
SMOKE_BASE_URL=https://<your-domain> \
DATABASE_URL=postgresql://... \
MVP_GATE_DB_EMAIL=<test-user-email> \
MVP_GATE_EXPECT_FIVEPACK_MIN=1 \
MVP_GATE_EXPECT_UNLIMITED_MIN=1 \
npm run mvp:gate
```

## 8) Add Real API Keys Later

- [ ] Replace Stripe placeholders with real test-mode keys.
- [ ] Configure Stripe webhook endpoint:
- [ ] `https://<your-domain>/api/payment/webhook`
- [ ] Enable events:
- [ ] `checkout.session.completed`
- [ ] `customer.subscription.deleted`
- [ ] Add real `OPENAI_API_KEY`.
- [ ] Re-run `npm run mvp:gate` and smoke checks.

## Quick Rollback Plan

- [ ] If domain routing is broken, use Railway generated domain temporarily.
- [ ] If deploy fails after env changes, restore previous env values and redeploy.
- [ ] Keep `DNS only` in Cloudflare until origin behavior is stable.
