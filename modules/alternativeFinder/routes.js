/**
 * Alternative finder API route.
 * In: POST /api/alternatives { product, roastToken } → Out: { success, alternatives }
 *
 * Security: requires auth session + valid roast-completed token.
 */
const express = require('express');
const router = express.Router();
const { findAlternatives } = require('./index');
const { requireAuth } = require('../auth/middleware');
const { verifyRoastToken } = require('../roastToken');
const { createLimiter } = require('../rateLimiter');

// 10 requests per user/IP per minute
const altRateLimit = createLimiter(60 * 1000, 10);

router.post('/alternatives', requireAuth, altRateLimit, async (req, res) => {
  const { product, roastToken } = req.body;

  // Verify the caller completed a real roast
  const tokenHeader = req.headers['x-roast-token'] || roastToken;
  if (!verifyRoastToken(tokenHeader, req.user.id)) {
    return res.status(401).json({ success: false, message: 'Valid roast token required. Complete a roast first.' });
  }

  if (!product || typeof product !== 'object') {
    return res.status(400).json({ success: false, message: 'product object is required' });
  }

  try {
    console.log('[Alternatives] Finding alternatives for:', product.name);
    const alternatives = await findAlternatives(product);
    console.log('[Alternatives] Found', alternatives.length, 'alternatives');
    return res.json({ success: true, alternatives });
  } catch (err) {
    console.error('[Alternatives] Failed:', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
