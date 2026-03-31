/**
 * Product scraper — extracts product data from any URL.
 * In: product URL → Out: { name, price, imageUrl, description, sourceStore }
 *
 * Strategy:
 * 1. Fetch page HTML (with SSRF protection: DNS pre-resolution + redirect checks)
 * 2. Parse Open Graph meta tags + JSON-LD structured data
 * 3. Fallback: extract page text and use OpenAI to identify the product
 */
const dns = require('dns').promises;
const net = require('net');
const { getClient } = require('../openaiClient');

const STORE_NAMES = {
  'amazon.com': 'Amazon', 'amazon.co.uk': 'Amazon UK', 'amazon.ca': 'Amazon CA',
  'target.com': 'Target', 'walmart.com': 'Walmart', 'etsy.com': 'Etsy',
  'ebay.com': 'eBay', 'bestbuy.com': 'Best Buy', 'costco.com': 'Costco',
  'homedepot.com': 'Home Depot', 'lowes.com': "Lowe's", 'macys.com': "Macy's",
  'nordstrom.com': 'Nordstrom', 'zappos.com': 'Zappos', 'nike.com': 'Nike',
  'adidas.com': 'Adidas', 'apple.com': 'Apple', 'newegg.com': 'Newegg',
  'wayfair.com': 'Wayfair', 'ikea.com': 'IKEA', 'aliexpress.com': 'AliExpress',
  'shein.com': 'SHEIN', 'temu.com': 'Temu', 'shopify.com': 'Shopify Store',
};

const USER_AGENT = 'Mozilla/5.0 (compatible; RoastMyCart/1.0; +https://roastmycart.com)';
const FETCH_TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;

/**
 * Returns true if the given IP address is in a private, loopback, or
 * link-local range that should never be reachable from the internet.
 */
function isPrivateIp(ip) {
  // IPv6 loopback/link-local
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    // ::1 (loopback), fc00::/7 (unique local), fe80::/10 (link-local)
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    // IPv4-mapped IPv6: ::ffff:a.b.c.d
    const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mapped) return isPrivateIp(mapped[1]);
    return false;
  }
  if (!net.isIPv4(ip)) return true; // reject unknown formats
  const parts = ip.split('.').map(Number);
  const [a, b] = parts;
  // Loopback: 127.0.0.0/8
  if (a === 127) return true;
  // Link-local: 169.254.0.0/16
  if (a === 169 && b === 254) return true;
  // Private Class A: 10.0.0.0/8
  if (a === 10) return true;
  // Private Class B: 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // Private Class C: 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // Unspecified/broadcast
  if (a === 0 || ip === '255.255.255.255') return true;
  return false;
}

/**
 * Resolve a hostname and throw if it resolves to a private/internal IP.
 */
async function assertPublicHost(hostname) {
  // Block bare internal hostnames
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal') || lower.endsWith('.lan')) {
    throw new Error('That URL points to an internal address. Only public product pages are supported.');
  }
  let address;
  try {
    const result = await dns.lookup(hostname, { family: 4 });
    address = result.address;
  } catch {
    try {
      const result = await dns.lookup(hostname, { family: 6 });
      address = result.address;
    } catch {
      throw new Error('Could not resolve that URL. Check the link and try again.');
    }
  }
  if (isPrivateIp(address)) {
    throw new Error('That URL points to an internal address. Only public product pages are supported.');
  }
}

/**
 * Detect if a URL is a shopping cart, checkout, or wishlist page.
 * @param {string} url
 * @returns {boolean}
 */
function isCartUrl(url) {
  const lower = url.toLowerCase();
  const cartPatterns = [
    '/cart', '/gp/cart', '/checkout', '/order', '/wishlist',
    '/registry', '/basket', '/shopping_cart', '/bag',
    '?action=addtocart',
  ];
  for (const p of cartPatterns) {
    if (lower.includes(p)) return true;
  }
  // Amazon-specific: /gp/ paths that include cart
  if (lower.includes('amazon') && lower.includes('cart')) return true;
  return false;
}

/**
 * Scrape a shopping cart page and return the most expensive item.
 * Uses OpenAI to extract cart items from page text.
 * @param {string} url
 * @returns {Promise<{name:string, price:string, imageUrl:string, description:string, sourceStore:string}>}
 */
async function scrapeCart(url) {
  const html = await fetchPage(url);
  const pageText = extractVisibleText(html);
  const sourceStore = identifyStore(url);

  let client;
  try {
    client = await getClient();
  } catch (_) {
    throw new Error('Could not parse that cart page. Paste a direct link to a specific product to get roasted.');
  }

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: 'You extract products from shopping cart pages. Return ONLY valid JSON: { "items": [ { "name": "string", "price_usd": number_or_null, "price_display": "string" } ] }. Sort items by price_usd descending (highest first). If you cannot find any cart items, return { "items": [] }.'
      },
      {
        role: 'user',
        content: `Extract all cart items from this page.\nURL: ${url}\n\nPage text:\n${pageText.slice(0, 2500)}`
      }
    ],
    max_tokens: 600,
    temperature: 0.1,
    response_format: { type: 'json_object' },
  });

  let items = [];
  try {
    const parsed = JSON.parse(response.choices[0].message.content);
    items = Array.isArray(parsed.items) ? parsed.items : [];
  } catch (_) {
    throw new Error('Could not parse cart items. Try pasting a direct product URL instead.');
  }

  if (!items.length) {
    throw new Error('No products found in that cart. Paste a direct link to a specific product to get roasted.');
  }

  // Sort by price descending, pick the priciest item
  items.sort((a, b) => (b.price_usd || 0) - (a.price_usd || 0));
  const top = items[0];

  console.log('[Scraper] Cart detected — found', items.length, 'items, roasting priciest:', top.name, '|', top.price_display);

  return {
    name: top.name || 'Unknown Product',
    price: top.price_display || (top.price_usd ? `USD ${top.price_usd.toFixed(2)}` : ''),
    imageUrl: '',
    description: items.length > 1
      ? `Most expensive item in your cart (${items.length} items total).`
      : 'Item from your shopping cart.',
    sourceStore,
    isCartItem: true,
    cartItemCount: items.length,
  };
}

/**
 * Scrape product data from a URL.
 * Handles both single product pages and shopping cart URLs.
 * @param {string} url - Product page URL or cart URL
 * @returns {Promise<{name:string, price:string, imageUrl:string, description:string, sourceStore:string}>}
 */
async function scrape(url) {
  const validated = validateUrl(url);

  // Shopping cart — extract the most expensive item
  if (isCartUrl(validated)) {
    console.log('[Scraper] Cart URL detected, extracting priciest item');
    return await scrapeCart(validated);
  }

  const html = await fetchPage(validated);

  // Try structured data first
  const product = parseStructuredData(html, validated);

  if (product.name && product.name !== 'Unknown Product') {
    return product;
  }

  // Fallback: use OpenAI to identify product from page text
  const pageText = extractVisibleText(html);
  if (!pageText || pageText.length < 20) {
    throw new Error('Could not extract any content from this page. The URL may be invalid or the page may be empty.');
  }

  return await fallbackIdentify(pageText, validated);
}

/**
 * Validate and normalize a URL.
 */
function validateUrl(url) {
  if (!url || typeof url !== 'string') {
    throw new Error('Please provide a product URL.');
  }

  let cleaned = url.trim();

  // Add protocol if missing
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    cleaned = 'https://' + cleaned;
  }

  try {
    const parsed = new URL(cleaned);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('URL must use http or https.');
    }
    return parsed.href;
  } catch (e) {
    if (e.message.includes('http')) throw e;
    throw new Error('That doesn\'t look like a valid URL. Try pasting the full link from your browser.');
  }
}

/**
 * Fetch page HTML with SSRF protection (DNS pre-check + safe redirect chain)
 * and timeout handling.
 */
async function fetchPage(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    // Follow redirects manually so we can validate each hop
    let currentUrl = url;
    let hops = 0;
    let res;

    while (hops < MAX_REDIRECTS) {
      const parsed = new URL(currentUrl);
      // Block private/internal hosts before each fetch (covers redirect chains)
      await assertPublicHost(parsed.hostname);

      res = await fetch(currentUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        redirect: 'manual', // handle redirects ourselves
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) break; // no location header, treat as final response
        // Resolve relative redirects
        currentUrl = new URL(location, currentUrl).href;
        hops++;
        continue;
      }

      break; // non-redirect response
    }

    if (!res.ok) {
      throw new Error(`Page returned ${res.status}. Make sure the URL points to a real product page.`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      throw new Error('That URL doesn\'t point to a web page. Try a product page URL instead.');
    }

    return await res.text();
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new Error('The page took too long to load. Try again or use a different URL.');
    }
    if (e.message.includes('Page returned') || e.message.includes('doesn\'t point') || e.message.includes('internal address')) throw e;
    throw new Error('Could not reach that URL. Check the link and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Parse OG meta tags and JSON-LD structured data from HTML.
 */
function parseStructuredData(html, url) {
  const og = parseOGTags(html);
  const jsonLd = parseJsonLd(html);
  const sourceStore = identifyStore(url);

  // Merge data: JSON-LD takes priority, OG fills gaps
  const name = jsonLd.name || og['og:title'] || og['twitter:title'] || parseTitle(html) || 'Unknown Product';
  const description = jsonLd.description || og['og:description'] || og['twitter:description'] || '';
  const imageUrl = jsonLd.image || og['og:image'] || og['twitter:image'] || '';
  const price = jsonLd.price || og['product:price:amount'] || og['og:price:amount'] || '';
  const currency = jsonLd.currency || og['product:price:currency'] || og['og:price:currency'] || 'USD';

  return {
    name: decodeEntities(name),
    price: price ? `${currency} ${price}` : '',
    imageUrl,
    description: decodeEntities(description).slice(0, 500),
    sourceStore,
  };
}

/**
 * Parse Open Graph and product meta tags.
 */
function parseOGTags(html) {
  const tags = {};
  // Match both property= and name= attributes, handle single and double quotes
  const regex = /<meta\s+(?:[^>]*?\s)?(?:property|name)\s*=\s*["'](og:[^"']+|twitter:[^"']+|product:[^"']+)["']\s+(?:[^>]*?\s)?content\s*=\s*["']([^"']*)["'][^>]*>/gi;
  // Also match content-first ordering
  const regex2 = /<meta\s+(?:[^>]*?\s)?content\s*=\s*["']([^"']*)["']\s+(?:[^>]*?\s)?(?:property|name)\s*=\s*["'](og:[^"']+|twitter:[^"']+|product:[^"']+)["'][^>]*>/gi;

  let match;
  while ((match = regex.exec(html)) !== null) {
    tags[match[1].toLowerCase()] = match[2];
  }
  while ((match = regex2.exec(html)) !== null) {
    tags[match[2].toLowerCase()] = match[1];
  }

  return tags;
}

/**
 * Parse JSON-LD structured data blocks.
 */
function parseJsonLd(html) {
  const result = { name: '', description: '', image: '', price: '', currency: '' };
  const regex = /<script\s+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1].trim());
      const product = findProductInJsonLd(data);
      if (product) {
        result.name = product.name || result.name;
        result.description = product.description || result.description;
        result.image = extractImage(product.image) || result.image;

        const offer = extractOffer(product);
        if (offer) {
          result.price = offer.price || result.price;
          result.currency = offer.priceCurrency || result.currency;
        }

        // If we found a named product, stop looking
        if (result.name) break;
      }
    } catch {
      // Invalid JSON-LD, skip
    }
  }

  return result;
}

/**
 * Find a Product object within JSON-LD data (handles @graph, arrays, nested).
 */
function findProductInJsonLd(data) {
  if (!data) return null;

  // Direct Product type
  if (data['@type'] === 'Product' || (Array.isArray(data['@type']) && data['@type'].includes('Product'))) {
    return data;
  }

  // @graph array
  if (data['@graph'] && Array.isArray(data['@graph'])) {
    for (const item of data['@graph']) {
      const found = findProductInJsonLd(item);
      if (found) return found;
    }
  }

  // Array of items
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findProductInJsonLd(item);
      if (found) return found;
    }
  }

  // mainEntity
  if (data.mainEntity) {
    return findProductInJsonLd(data.mainEntity);
  }

  return null;
}

/**
 * Extract image URL from JSON-LD image field.
 */
function extractImage(image) {
  if (!image) return '';
  if (typeof image === 'string') return image;
  if (Array.isArray(image)) return image[0]?.url || image[0] || '';
  if (image.url) return image.url;
  return '';
}

/**
 * Extract offer/price from JSON-LD product.
 */
function extractOffer(product) {
  const offers = product.offers;
  if (!offers) return null;

  if (offers.price) return offers;
  if (offers.lowPrice) return { price: offers.lowPrice, priceCurrency: offers.priceCurrency };
  if (Array.isArray(offers)) return offers[0] || null;
  if (offers['@type'] === 'AggregateOffer') {
    return { price: offers.lowPrice || offers.highPrice, priceCurrency: offers.priceCurrency };
  }
  return null;
}

/**
 * Extract <title> from HTML.
 */
function parseTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? match[1].trim() : '';
}

/**
 * Identify store name from URL hostname.
 */
function identifyStore(url) {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, '');
    // Check exact match first, then suffix match
    if (STORE_NAMES[hostname]) return STORE_NAMES[hostname];
    for (const [domain, name] of Object.entries(STORE_NAMES)) {
      if (hostname.endsWith('.' + domain) || hostname === domain) return name;
    }
    // Clean up the hostname as store name
    return hostname.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  } catch {
    return 'Unknown Store';
  }
}

/**
 * Extract visible text from HTML (strip tags, scripts, styles).
 */
function extractVisibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3000);
}

/**
 * Decode common HTML entities.
 */
function decodeEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

/**
 * Fallback: use OpenAI to identify a product from raw page text.
 */
async function fallbackIdentify(pageText, url) {
  let client;
  try {
    client = await getClient();
  } catch (_) {
    // Return what we can without OpenAI
    const title = pageText.slice(0, 100).split(/[|\-\u2013\u2014]/)[0].trim();
    return {
      name: title || 'Unknown Product',
      price: '',
      imageUrl: '',
      description: pageText.slice(0, 200),
      sourceStore: identifyStore(url),
    };
  }

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: 'You extract product information from web page text. Return ONLY valid JSON with these fields: name (string), price (string like "USD 29.99" or empty), description (string, 1-2 sentences), category (string). Be concise.'
      },
      {
        role: 'user',
        content: `Extract the product info from this page text. URL: ${url}\n\nPage text:\n${pageText.slice(0, 2000)}`
      }
    ],
    max_tokens: 200,
    temperature: 0.1,
    response_format: { type: 'json_object' },
  });

  try {
    const parsed = JSON.parse(response.choices[0].message.content);
    return {
      name: parsed.name || 'Unknown Product',
      price: parsed.price || '',
      imageUrl: '',
      description: parsed.description || '',
      sourceStore: identifyStore(url),
    };
  } catch {
    return {
      name: 'Unknown Product',
      price: '',
      imageUrl: '',
      description: pageText.slice(0, 200),
      sourceStore: identifyStore(url),
    };
  }
}

module.exports = { scrape };
