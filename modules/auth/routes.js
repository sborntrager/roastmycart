/**
 * Auth API routes.
 * In: email + password -> Out: session cookie + user data
 *
 * Hook points for future auth providers:
 *   POST /api/auth/google   - Google OAuth
 *   POST /api/auth/facebook - Facebook OAuth
 *   POST /api/auth/phone    - Twilio phone verification
 */
const express = require('express');
const router = express.Router();
const { createUser, findUserByEmail, verifyPassword, createSession, deleteSession } = require('./queries');
const { loadSession } = require('./middleware');
const { cancelUnlimitedSubscription, getUserStripeSubscription } = require('../usageTracker/queries');
const { getPaymentProvider } = require('../payment/providerRegistry');
const { isEmail } = require('validator');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 30 * 24 * 60 * 60 * 1000,
  path: '/',
};

router.post('/signup', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }
    if (typeof email !== 'string' || !isEmail(email.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid email format' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ success: false, message: 'Account already exists. Sign in instead.' });
    }

    const user = await createUser(email, password);
    const session = await createSession(user.id);

    res.cookie('session_token', session.token, COOKIE_OPTIONS);
    res.json({ success: true, user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('Signup error:', err.message);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
});

router.post('/signin', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const user = await findUserByEmail(email);
    if (!user || !user.password_hash) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const session = await createSession(user.id);

    res.cookie('session_token', session.token, COOKIE_OPTIONS);
    res.json({ success: true, user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('Signin error:', err.message);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
});

router.post('/signout', async (req, res) => {
  const token = req.cookies && req.cookies.session_token;
  if (token) await deleteSession(token).catch(() => {});
  res.clearCookie('session_token', { path: '/' });
  res.json({ success: true });
});

router.get('/me', loadSession, (req, res) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not signed in' });
  }
  res.json({ success: true, user: req.user });
});

router.post('/cancel-subscription', loadSession, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not signed in' });
    }

    if (req.user.plan !== 'unlimited') {
      return res.status(400).json({ success: false, message: 'No active subscription to cancel' });
    }

    const subscriptionId = await getUserStripeSubscription(req.user.id);
    if (!subscriptionId) {
      return res.status(409).json({
        success: false,
        message: 'No billing subscription found on your account. Contact support to cancel manually.',
      });
    }

    let paymentProvider;
    try {
      paymentProvider = getPaymentProvider();
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: 'Billing system unavailable. Try again shortly.',
      });
    }

    if (!paymentProvider.supportsSubscriptions || typeof paymentProvider.cancelSubscription !== 'function') {
      return res.status(409).json({
        success: false,
        message: 'Active payment provider does not support subscription cancellation yet.',
      });
    }

    try {
      await paymentProvider.cancelSubscription(subscriptionId);
      console.log('[Auth] Cancelled provider subscription:', subscriptionId, '- userId:', req.user.id);
    } catch (providerErr) {
      const isMissing =
        typeof paymentProvider.isMissingSubscriptionError === 'function' &&
        paymentProvider.isMissingSubscriptionError(providerErr);

      if (!isMissing) {
        console.error('[Auth] Provider cancel failed (aborting local downgrade):', providerErr.message);
        return res.status(502).json({
          success: false,
          message: 'Could not cancel billing with provider. No changes were made. Please try again or contact support.',
        });
      }

      console.warn('[Auth] Provider subscription already missing; continuing local downgrade:', subscriptionId);
    }

    await cancelUnlimitedSubscription(req.user.id);

    res.json({ success: true, message: 'Subscription cancelled. You are back on the free plan.' });
  } catch (err) {
    console.error('Cancel subscription error:', err.message);
    res.status(500).json({ success: false, message: 'Something went wrong' });
  }
});

module.exports = router;
