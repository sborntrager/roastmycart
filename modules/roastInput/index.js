/**
 * Roast input — renders the product URL form with voice picker.
 * In: nothing → Out: HTML string for the form
 *
 * Used by the landing page. Keeps form logic in one place.
 */

const VOICES = [
  { value: 'friend', emoji: '&#x1F60F;', label: 'Snarky Friend', desc: 'Brutally honest bestie' },
  { value: 'parent', emoji: '&#x1F624;', label: 'Judgmental Parent', desc: 'Disappointed but loving' },
];

/**
 * Render the roast input form.
 * @returns {string} HTML string
 */
function renderForm() {
  const voiceOptions = VOICES.map((v, i) => `
    <label class="voice-option">
      <input type="radio" name="voice" value="${v.value}" ${i === 0 ? 'checked' : ''}>
      <div class="voice-card">
        <span class="voice-emoji">${v.emoji}</span>
        <span class="voice-label">${v.label}</span>
        <span class="voice-desc">${v.desc}</span>
      </div>
    </label>`).join('\n');

  return `
    <div class="voice-picker">
      ${voiceOptions}
    </div>
    <form class="roast-input" action="/results" method="GET" id="roast-form">
      <input type="hidden" name="voice" id="voice-hidden" value="friend">
      <input type="url" name="url" class="url-field" placeholder="Paste any product URL..." required autocomplete="url">
      <button type="submit" class="roast-btn">&#x1F525; Roast It</button>
    </form>`;
}

/**
 * Check if URL is a shopping cart/checkout/wishlist/non-product page
 * @param {string} url
 * @returns {boolean}
 */
function isCartOrCheckoutUrl(url) {
  const lowerUrl = url.toLowerCase();

  // Common cart/checkout path patterns
  const cartPatterns = [
    '/cart', '/gp/cart',           // Cart pages
    '/checkout', '/order',          // Checkout/order pages
    '/wishlist', '/registry',       // Wishlist/registry
    '/buy',                         // Buy pages
    '?action=addtocart',            // Query param patterns
  ];

  // Check if URL matches any cart patterns
  for (const pattern of cartPatterns) {
    if (lowerUrl.includes(pattern)) {
      return true;
    }
  }

  // Check for cart variations on Amazon, Walmart, etc
  if (lowerUrl.includes('amazon')) {
    if (lowerUrl.includes('cart') || lowerUrl.includes('/gp/') && lowerUrl.includes('cart')) {
      return true;
    }
  }

  // Generic check: if URL has no specific product identifier and looks like a domain root
  try {
    const urlObj = new URL(url);
    const path = urlObj.pathname.toLowerCase();

    // Root domain with no specific product path
    if (path === '/' || path === '') {
      return true;
    }
  } catch (e) {
    // Invalid URL, let scraper handle it
  }

  return false;
}

/**
 * Validate roast input from query params.
 * @param {string} url
 * @param {string} voice
 * @returns {{url:string, voice:string}}
 */
function validate(url, voice) {
  if (!url || typeof url !== 'string' || url.trim().length === 0) {
    throw new Error('Please provide a product URL.');
  }

  const cleanUrl = url.trim();

  // Cart URLs are now handled by productScraper — it extracts the priciest item automatically.
  // We no longer block cart URLs here.

  const validVoices = VOICES.map(v => v.value);
  const cleanVoice = validVoices.includes(voice) ? voice : 'friend';

  return { url: cleanUrl, voice: cleanVoice };
}

module.exports = { renderForm, validate };
