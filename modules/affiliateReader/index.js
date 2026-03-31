/**
 * Affiliate reader — decrypts and caches active affiliate partners.
 * In: productName + category → Out: affiliate-tagged URL (or null)
 *
 * This module is the ONLY way other modules access affiliate data.
 * Product selection NEVER changes based on affiliate availability —
 * this runs AFTER honest product selection and only tags the link.
 *
 * Cache TTL: 5 minutes (same as keyReader)
 */
const { getActivePartners } = require('../affiliateManager/queries');

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let cache = null;
let cachedAt = 0;

/**
 * Load active partners from DB (or cache).
 * @returns {Promise<Array>}
 */
async function loadPartners() {
  const now = Date.now();
  if (cache && now - cachedAt < CACHE_TTL_MS) {
    return cache;
  }
  cache = await getActivePartners();
  cachedAt = now;
  return cache;
}

/**
 * Invalidate the in-memory cache (called when admin updates partners).
 */
function invalidateCache() {
  cache = null;
  cachedAt = 0;
}

/**
 * Find the best affiliate-tagged URL for a product.
 * Matches by scanning partner match_keywords against productName + category.
 * If no match found, returns null (caller falls back to Google Shopping).
 *
 * CRITICAL: This runs AFTER product selection. It does NOT influence which
 * products get recommended — only whether the link gets an affiliate tag.
 *
 * @param {string} productName — the selected product's name
 * @param {string} [category]  — optional product category for keyword matching
 * @returns {Promise<string|null>} affiliate-tagged URL, or null if no match
 */
async function getLink(productName, category = '') {
  try {
    const partners = await loadPartners();
    if (!partners.length) return null;

    const searchText = `${productName} ${category}`.toLowerCase();

    // Find first active partner whose keywords match the product
    for (const partner of partners) {
      const keywords = partner.match_keywords || [];

      // If no keywords defined, match everything (catch-all partner)
      const isMatch = !keywords.length || keywords.some(kw =>
        searchText.includes(kw.toLowerCase())
      );

      if (isMatch) {
        // Generate the affiliate-tagged URL
        const url = buildAffiliateUrl(partner, productName);
        console.log(`[AffiliateReader] Matched "${productName}" → ${partner.network_name}`);
        return url;
      }
    }

    console.log(`[AffiliateReader] No match for "${productName}" — falling back to Google Shopping`);
    return null;
  } catch (err) {
    console.error('[AffiliateReader] getLink error:', err.message);
    return null;
  }
}

/**
 * Build the affiliate-tagged URL using the partner's url_pattern.
 * Substitutes {tracking_id} and {product_query} placeholders.
 *
 * @param {object} partner — { url_pattern, tracking_id }
 * @param {string} productName
 * @returns {string}
 */
function buildAffiliateUrl(partner, productName) {
  const encoded = encodeURIComponent(productName);
  return partner.url_pattern
    .replace(/\{tracking_id\}/g, partner.tracking_id)
    .replace(/\{product_query\}/g, encoded)
    .replace(/\{product_id\}/g, encoded); // common alias
}

module.exports = { getLink, invalidateCache };
