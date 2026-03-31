/**
 * Share kit — generates platform-specific share links for a roast.
 * In: { memeUrl, roastText, productName, roastPageUrl } → Out: { twitter, facebook, instagram, directUrl }
 *
 * Pure function — no I/O, no side effects.
 */

const APP_URL = (process.env.BASE_URL || 'https://roastmycart.com').replace(/\/+$/, '');

/**
 * Build share links for all supported platforms.
 * @param {{memeUrl:string, roastText:string, productName:string, roastPageUrl?:string}} opts
 * @returns {{ twitter:string, facebook:string, instagram:string, directUrl:string, copyText:string }}
 */
function getShareLinks({ memeUrl, roastText, productName, roastPageUrl }) {
  const pageUrl = roastPageUrl || APP_URL;
  const product = productName || 'this product';

  // Twitter — 280 char limit; keep tweet punchy
  const tweetSnippet = roastText.slice(0, 180).trim();
  const tweet = `🔥 "${tweetSnippet}${roastText.length > 180 ? '...' : ''}"\n\nGet your cart roasted 👇`;
  const twitter = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(pageUrl)}`;

  // Facebook share dialog
  const facebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}&quote=${encodeURIComponent(`I just got my ${product} purchase roasted 🔥`)}`;

  // Instagram — no web share intent; use Web Share API / share sheet on mobile
  // On desktop, copy meme URL to clipboard for manual upload
  const instagram = memeUrl || pageUrl;

  // Direct link to the roast page
  const directUrl = pageUrl;

  // Full copy text
  const copyText = `🔥 Roast of ${product}:\n\n${roastText}\n\nGet yours roasted: ${APP_URL}`;

  return { twitter, facebook, instagram, directUrl, copyText };
}

module.exports = { getShareLinks };
