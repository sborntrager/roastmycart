/**
 * payment routes.
 *
 * POST /api/payment/checkout -> creates a checkout session via active provider
 * POST /api/payment/webhook  -> verifies webhook signature, grants credits
 * GET  /payment/success      -> UI-only success redirect
 *
 * Security model:
 * - All credit granting happens only in verified webhook handlers.
 * - /payment/success never grants credits.
 * - User and plan attribution are carried in provider metadata and verified in webhook processing.
 */
const express = require('express');
const router = express.Router();
const { isEmail } = require('validator');
const { loadSession, requireAuth } = require('../auth/middleware');
const { processWebhookPayment, getUserPayments, downgradeFromStripe } = require('../usageTracker/queries');
const { updateUserEmail } = require('../auth/queries');
const { getPaymentProvider, getActivePaymentProviderName } = require('./providerRegistry');

const VALID_PLANS = new Set(['fivepack', 'unlimited']);

function getProviderSafely() {
  return getPaymentProvider();
}

function getCheckoutBaseUrl(req) {
  const configured = (process.env.BASE_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  const forwardedProto = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const protocol = forwardedProto || req.protocol || 'http';
  const host = req.get('host');
  if (!host) {
    throw new Error('Could not determine checkout base URL. Set BASE_URL in environment.');
  }
  return `${protocol}://${host}`;
}

router.get('/api/payment/provider', (req, res) => {
  try {
    const provider = getProviderSafely();
    return res.json({
      success: true,
      provider: provider.name,
      supportsSubscriptions: !!provider.supportsSubscriptions,
      plans: Array.from(VALID_PLANS),
    });
  } catch (err) {
    return res.status(503).json({
      success: false,
      message: err.message,
      provider: getActivePaymentProviderName(),
    });
  }
});

router.post('/api/payment/checkout', loadSession, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Sign in to purchase' });
  }

  const plan = String((req.body && req.body.plan) || '');
  if (!VALID_PLANS.has(plan)) {
    return res.status(400).json({ success: false, message: 'Invalid plan' });
  }

  let provider;
  try {
    provider = getProviderSafely();
  } catch (err) {
    console.error('[Payment] Provider misconfigured:', err.message);
    return res.status(503).json({ success: false, message: 'Payment service unavailable. Please try again later.' });
  }

  try {
    const baseUrl = getCheckoutBaseUrl(req);
    const session = await provider.createCheckoutSession({
      plan,
      userId: req.user.id,
      userEmail: req.user.email,
      baseUrl,
    });

    console.log(
      '[Payment] Created checkout session',
      session.sessionId || 'unknown',
      '| provider:',
      provider.name,
      '| userId:',
      req.user.id,
      '| plan:',
      plan
    );

    return res.json({ success: true, checkoutUrl: session.checkoutUrl });
  } catch (err) {
    console.error('[Payment] Checkout session creation failed:', err.message);
    return res.status(500).json({ success: false, message: 'Could not start checkout. Please try again.' });
  }
});

// Provider webhook endpoint.
// Mounted in server.js before express.json() using express.raw({ type: 'application/json' }).
async function handleWebhook(req, res) {
  let provider;
  try {
    provider = getProviderSafely();
  } catch (err) {
    console.error('[Payment/Webhook] Provider misconfigured:', err.message);
    return res.status(503).json({ error: 'Payment provider not configured' });
  }

  let event;
  try {
    event = provider.constructWebhookEvent({
      rawBody: req.body,
      headers: req.headers,
      signature: req.headers['stripe-signature'],
    });
  } catch (err) {
    console.error('[Payment/Webhook] Signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook signature error: ${err.message}` });
  }

  const eventType = provider.getWebhookEventType(event);
  console.log('[Payment/Webhook] Event received:', event.type || eventType, '| id:', event.id, '| provider:', provider.name);

  if (eventType === 'checkout.completed') {
    let data;
    try {
      data = provider.getCheckoutCompletedData(event);
    } catch (err) {
      console.error('[Payment/Webhook] Invalid checkout metadata:', err.message);
      return res.status(400).json({ error: 'Invalid metadata' });
    }

    try {
      const result = await processWebhookPayment({
        userId: data.userId,
        plan: data.plan,
        stripeSessionId: data.sessionId || null,
        stripeEventId: data.eventId || null,
        stripeSubscriptionId: data.subscriptionId || null,
      });
      if (!result.applied) {
        console.log('[Payment/Webhook] Duplicate event skipped:', data.eventId || data.sessionId);
        return res.json({ received: true });
      }
      console.log(
        '[Payment/Webhook] Grant success | userId:',
        data.userId,
        '| plan:',
        data.plan,
        '| session:',
        data.sessionId || 'n/a'
      );
    } catch (err) {
      console.error('[Payment/Webhook] Grant failed:', err.message);
      return res.status(500).json({ error: 'Grant failed - will retry' });
    }
  }

  if (eventType === 'subscription.deleted') {
    try {
      const data = provider.getSubscriptionDeletedData(event);
      await downgradeFromStripe(data.subscriptionId);
      console.log('[Payment/Webhook] Subscription deleted - downgraded user for sub:', data.subscriptionId);
    } catch (err) {
      console.error('[Payment/Webhook] Downgrade on subscription.deleted failed:', err.message);
      return res.status(500).json({ error: 'Downgrade failed - will retry' });
    }
  }

  return res.json({ received: true });
}

router.webhookHandler = handleWebhook;

router.get('/payment/success', loadSession, (req, res) => {
  const sessionId = req.query.session_id;
  console.log('[Payment] /payment/success page hit | sessionId:', sessionId || 'none', '| user:', (req.user && req.user.id) || 'none');
  return res.redirect('/?payment=success');
});

router.get('/api/account/purchases', loadSession, requireAuth, async (req, res) => {
  try {
    const payments = await getUserPayments(req.user.id);
    return res.json({ success: true, payments });
  } catch (err) {
    console.error('[Account] Purchases fetch failed:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load purchases' });
  }
});

router.put('/api/account/profile', loadSession, requireAuth, async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }
  const trimmed = email.trim().toLowerCase();
  if (!isEmail(trimmed)) {
    return res.status(400).json({ success: false, message: 'Invalid email format' });
  }
  try {
    const updated = await updateUserEmail(req.user.id, trimmed);
    if (!updated) {
      return res.status(500).json({ success: false, message: 'Update failed' });
    }
    return res.json({ success: true, email: updated.email });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'That email is already in use' });
    }
    console.error('[Account] Profile update failed:', err.message);
    return res.status(500).json({ success: false, message: 'Update failed' });
  }
});

module.exports = router;
