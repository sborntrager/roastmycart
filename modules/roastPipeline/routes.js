/**
 * Roast pipeline API — orchestrates scraping + roasting.
 * In: POST /api/roast { url, voice } → Out: { product, roast, voiceName }
 *
 * Usage gate:
 *   Anonymous:     1 free roast (cookie-tracked). 2nd → requiresSignup.
 *   Signed-in free: 2/week. Over limit → requiresPaywall.
 *   Fivepack:      2/week free + credits.
 *   Unlimited:     no limit.
 */
const express = require('express');
const router = express.Router();
const { scrape } = require('../productScraper');
const { generateRoast } = require('../roastEngine');
const { validate } = require('../roastInput');
const { loadSession } = require('../auth/middleware');
const { checkUsage, recordRoast } = require('../usageTracker');
const { issueRoastToken } = require('../roastToken');
const { pool } = require('../db');

// Smoke test — confirms route is mounted
router.get('/roast/health', (req, res) => {
  res.json({ status: 'ok', endpoint: 'POST /api/roast' });
});

router.post('/roast', loadSession, async (req, res) => {
  const startTime = Date.now();
  console.log('[Roast] Incoming request:', { url: req.body.url, voice: req.body.voice, user: req.user?.id });

  // ── Usage gate ──────────────────────────────────────────────────────────────
  let usageInfo = { canRoast: true, plan: 'unknown', remaining: null };
  try {
    usageInfo = await checkUsage(req);
    if (!usageInfo.canRoast) {
      if (usageInfo.requiresSignup) {
        return res.status(402).json({
          success: false,
          reason: 'signup_required',
          message: 'Sign up for free to keep roasting.',
        });
      }
      if (usageInfo.requiresPaywall) {
        return res.status(402).json({
          success: false,
          reason: 'paywall',
          message: 'You\'ve used your 2 free roasts this week.',
        });
      }
    }
  } catch (usageErr) {
    // Non-fatal: if usage check fails, let the roast through (don't block on infra errors)
    console.error('[Roast] Usage check error (allowing through):', usageErr.message);
  }

  try {
    const { url, voice } = validate(req.body.url, req.body.voice);

    // Step 1: Scrape product data
    let product;
    try {
      console.log('[Roast] Scraping:', url);
      product = await scrape(url);
      console.log('[Roast] Scraped:', product.name, '|', product.price, '|', product.sourceStore);
    } catch (scrapeErr) {
      console.error('[Roast] Scrape failed:', scrapeErr.message);
      const msg = scrapeErr.message || '';
      let friendlyMsg = 'Could not load that product page.';
      if (msg.includes('timeout') || msg.includes('ETIMEDOUT')) {
        friendlyMsg = 'That page took too long to load. Try a different product URL.';
      } else if (msg.includes('404') || msg.includes('not found')) {
        friendlyMsg = 'Page not found. Double-check the URL and try again.';
      } else if (msg.includes('private') || msg.includes('login') || msg.includes('auth')) {
        friendlyMsg = 'That page requires login. Try a public product listing instead.';
      } else if (msg.includes('No product') || msg.includes('no product')) {
        friendlyMsg = "We couldn\u2019t find a product on that page. Try linking directly to a product (not a category or cart).";
      }
      return res.status(400).json({
        success: false,
        message: friendlyMsg,
        stage: 'scrape',
      });
    }

    // Step 2: Generate roast
    let result;
    try {
      console.log('[Roast] Generating roast with voice:', voice);
      result = await generateRoast(product, voice);
      console.log('[Roast] Roast generated:', result.roast.length, 'chars in', Date.now() - startTime, 'ms');
    } catch (roastErr) {
      console.error('[Roast] Engine failed:', roastErr.message);
      return res.status(500).json({
        success: false,
        message: 'Roast engine hit a snag. Wait a sec and try again.',
        stage: 'roast',
      });
    }

    // Record usage AFTER successful roast
    try {
      await recordRoast(req, res);
    } catch (trackErr) {
      console.error('[Roast] Usage tracking failed (non-fatal):', trackErr.message);
    }

    // Log roast for moderation (non-fatal)
    try {
      await pool.query(
        `INSERT INTO roast_logs (user_id, product_url, product_name, roast_text, voice) VALUES ($1, $2, $3, $4, $5)`,
        [req.user?.id || null, url, product.name || null, result.roast, voice || null]
      );
    } catch (logErr) {
      // Non-fatal: don't block roast delivery if logging fails
      console.error('[Roast] Log failed (non-fatal):', logErr.message);
    }

    // Compute remaining AFTER this roast and whether to show upgrade gates
    const remainingAfter = usageInfo.remaining != null ? Math.max(0, usageInfo.remaining - 1) : null;
    const showSignupGate = usageInfo.plan === 'anon' && remainingAfter === 0;
    const showPaywall = (usageInfo.plan === 'free' || usageInfo.plan === 'fivepack') && remainingAfter === 0;

    // Issue a short-lived token so the client can call /api/meme and /api/alternatives
    const roastToken = req.user ? issueRoastToken(req.user.id) : null;

    return res.json({
      success: true,
      product,
      roast: result.roast,
      voiceName: result.voiceName,
      character: result.character,
      plan: usageInfo.plan,
      remaining: remainingAfter,
      showSignupGate,
      showPaywall,
      roastToken,
    });

  } catch (err) {
    console.error('[Roast] Validation error:', err.message);
    return res.status(400).json({
      success: false,
      message: err.message || 'Invalid input.',
      stage: 'validation',
    });
  }
});

module.exports = router;
