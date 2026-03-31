/**
 * Alternative finder — 4 context-aware modes:
 *   Mode 1 (overpriced)     → 3 cheaper/better alternatives from DIFFERENT brands
 *   Mode 2 (fairly_priced)  → 3 complementary products that enhance the purchase
 *   Mode 3 (nsfw)           → 3 hilariously wholesome alternatives (Bible, puzzle, etc.)
 *   Mode 4 (absurd)         → 3 snarky, unexpected, wildly creative alternatives
 *
 * In: product data → Out: array of { name, price, wittyLine, affiliateLink }
 *
 * Affiliate links: applied AFTER honest product selection via affiliateReader.
 * Product choice is NEVER influenced by affiliate availability.
 */
const { getClient } = require('../openaiClient');
const affiliateReader = require('../affiliateReader');

/**
 * Find alternatives for a product.
 * @param {{name:string, price:string, description:string, sourceStore:string}} product
 * @returns {Promise<Array<{name:string, price:string, wittyLine:string, affiliateLink:string|null}>>}
 */
async function findAlternatives(product) {
  const client = await getClient();

  // Step 1: classify the product into a mode
  const mode = await classifyProduct(client, product);
  console.log('[Alternatives] Classified mode:', mode);

  // Step 2: generate alternatives appropriate to the mode
  // NSFW/absurd modes get higher temperature for more creative/varied alternatives
  const temperature = (mode === 'nsfw' || mode === 'absurd') ? 1.1 : 0.8;

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: getSystemPrompt(mode) },
      { role: 'user', content: buildPrompt(product, mode) }
    ],
    max_tokens: 600,
    temperature,
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0].message.content;
  const parsed = JSON.parse(content);
  const alts = parsed.alternatives || parsed.results || [];

  // Step 1: Build honest alternatives from AI response (no affiliate consideration here)
  const honestAlts = alts.slice(0, 3).map(alt => ({
    name: alt.name || 'Unknown',
    price: alt.price || alt.estimated_price || 'Check price',
    wittyLine: alt.witty_line || alt.description || alt.tagline || 'A smarter choice.',
  }));

  // Step 2: Tag links AFTER selection — affiliate availability never changed which products appear
  const category = product.category || product.sourceStore || '';
  const tagged = await Promise.all(honestAlts.map(async alt => {
    const affiliateUrl = await affiliateReader.getLink(alt.name, category);
    const affiliateLink = affiliateUrl ||
      `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(alt.name)}`;
    return { ...alt, affiliateLink };
  }));

  return tagged;
}

// Keywords that reliably identify NSFW products — used as fallback if OpenAI classification fails
const NSFW_KEYWORDS = [
  'crotchless', 'lingerie', 'sex toy', 'dildo', 'vibrator', 'butt plug', 'fetish',
  'erotic', 'adult toy', 'bdsm', 'bondage', 'g-string', 'thong', 'nipple',
  'sexy', 'seductive', 'intimate apparel', 'bodystocking', 'stockings',
  'garter', 'corset', 'bustier', 'teddies', 'babydoll', 'naughty',
  'pleasure', 'adult novelty', 'lube', 'lubricant', 'condom', 'adult',
];

const NSFW_STORES = ['adoreme', 'adore me', 'yandy', 'peachesandscreams', 'lovehoney', 'adameve', 'spencers'];

// Keywords that suggest an absurd/gag/novelty product
const ABSURD_KEYWORDS = [
  'gag gift', 'novelty', 'funny', 'prank', 'joke gift', 'weird', 'bizarre', 'ridiculous',
  'inflatable', 'giant', 'mini', 'tiny', 'fake', 'useless', 'unnecessary', 'as seen on tv',
  'unicorn', 'bacon', 'avocado', 'emotional support', 'pickle', 'butt', 'poop', 'fart',
  'glitter bomb', 'pet rock', 'fidget', 'slap bracelet', 'snuggie',
];

/**
 * Keyword-based NSFW check — runs before and as fallback to OpenAI classification.
 * @returns {boolean}
 */
function isNsfwByKeywords(product) {
  const text = [
    product.name || '',
    product.description || '',
    product.sourceStore || '',
    product.category || '',
  ].join(' ').toLowerCase();

  if (NSFW_KEYWORDS.some(kw => text.includes(kw))) return true;
  if (NSFW_STORES.some(s => text.includes(s))) return true;
  return false;
}

/**
 * Keyword-based absurd check — catches obvious gag/novelty items
 * @returns {boolean}
 */
function isAbsurdByKeywords(product) {
  const text = [
    product.name || '',
    product.description || '',
    product.category || '',
  ].join(' ').toLowerCase();

  return ABSURD_KEYWORDS.some(kw => text.includes(kw));
}

/**
 * Extract the likely brand name from a product name.
 * Returns the first meaningful word if it looks like a brand (capitalized).
 * @returns {string|null}
 */
function extractBrand(productName) {
  if (!productName) return null;
  // Common single-word brands at start of product name
  const firstWord = productName.trim().split(/\s+/)[0];
  // If it starts with uppercase or is all-caps, likely a brand
  if (firstWord && firstWord.length > 2 && /^[A-Z]/.test(firstWord)) {
    return firstWord;
  }
  return null;
}

/**
 * Classify the product into one of four modes using a fast, cheap OpenAI call.
 * Falls back to keyword detection if OpenAI call fails or returns unexpected result.
 * @returns {Promise<'overpriced'|'fairly_priced'|'nsfw'|'absurd'>}
 */
async function classifyProduct(client, product) {
  const name = product.name || 'Unknown Product';
  const price = product.price || 'unknown price';
  const desc = product.description ? `"${product.description.slice(0, 200)}"` : '';
  const store = product.sourceStore || '';

  // Fast keyword checks first — catches obvious cases without an API call
  if (isNsfwByKeywords(product)) {
    console.log('[Alternatives] NSFW detected via keywords, skipping API classification');
    return 'nsfw';
  }

  if (isAbsurdByKeywords(product)) {
    console.log('[Alternatives] Absurd/novelty detected via keywords, skipping API classification');
    return 'absurd';
  }

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `Classify a shopping product into exactly one category.
Respond ONLY with valid JSON: { "mode": "overpriced" | "fairly_priced" | "nsfw" | "absurd" }

Rules:
- "nsfw": product is adult/sexual in nature (lingerie, sex toys, adult novelties, fetish gear, anything explicitly sexual or erotic)
- "absurd": product is a gag gift, novelty item, joke gift, intentionally ridiculous, or completely absurd/pointless (e.g. pet rocks, glitter bombs, inflatable costumes, prank items, useless gadgets)
- "fairly_priced": product is reasonably priced, represents genuine quality/value, and is a legitimate useful purchase (e.g. quality gear, well-reviewed tools, solid everyday items)
- "overpriced": product appears overpriced, is a bad deal, or has much better/cheaper alternatives available from competing brands`
        },
        {
          role: 'user',
          content: `Product: ${name} | Price: ${price} | Store: ${store} | Description: ${desc}`
        }
      ],
      max_tokens: 50,
      temperature: 0.2,
      response_format: { type: 'json_object' },
    });

    const raw = response.choices[0].message.content;
    console.log('[Alternatives] Classification API response:', raw);
    const result = JSON.parse(raw);
    const mode = (result.mode || '').toLowerCase().trim();
    if (['overpriced', 'fairly_priced', 'nsfw', 'absurd'].includes(mode)) {
      return mode;
    }
    console.warn('[Alternatives] Unexpected mode value from API:', result.mode, '— running keyword fallback');
  } catch (e) {
    console.warn('[Alternatives] Classification API call failed:', e.message, '— running keyword fallback');
  }

  // Final keyword fallback
  if (isNsfwByKeywords(product)) return 'nsfw';
  if (isAbsurdByKeywords(product)) return 'absurd';
  return 'overpriced'; // safe default
}

/**
 * System prompt varies by mode to set the right tone.
 */
function getSystemPrompt(mode) {
  if (mode === 'nsfw') {
    return `You are a hilariously wholesome shopping assistant. When someone is about to buy adult/NSFW products, you suggest absurdly innocent, family-friendly alternatives instead. The comedy is entirely in the contrast.
Always respond with valid JSON only. No markdown, no explanation — just JSON.`;
  }
  if (mode === 'absurd') {
    return `You are a wildly creative, snarky shopping assistant. When someone is about to buy something completely ridiculous or absurd, you lean ALL the way in — suggesting alternatives that are equally unexpected, funny, or completely unhinged. Go full chaos. Match the absurd energy.
Always respond with valid JSON only. No markdown, no explanation — just JSON.`;
  }
  if (mode === 'fairly_priced') {
    return `You are an enthusiastic shopping assistant who suggests complementary products that pair perfectly with a good purchase — accessories, upgrades, and add-ons that complete the set. Never suggest competitor products.
Always respond with valid JSON only. No markdown, no explanation — just JSON.`;
  }
  // overpriced (default)
  return `You are a sardonic shopping assistant who finds cheaper or better alternatives to products people are about to overpay for. You ALWAYS suggest products from COMPETING BRANDS — never accessories or variants from the same brand as the original product.
Always respond with valid JSON only. No markdown, no explanation — just JSON.`;
}

/**
 * User prompt varies by mode to drive the right generation strategy.
 */
function buildPrompt(product, mode) {
  const name = (product.name && product.name !== 'Unknown Product') ? product.name : 'this product';
  const price = product.price ? ` priced at ${product.price}` : '';
  const store = (product.sourceStore && product.sourceStore !== 'Unknown Store')
    ? ` from ${product.sourceStore}`
    : '';
  const desc = product.description ? ` Description: "${product.description.slice(0, 200)}"` : '';

  if (mode === 'nsfw') {
    // Random seed steers OpenAI away from predictable defaults and ensures variety across calls
    const seeds = [
      'camping gear', 'gardening tools', 'cooking classes', 'board games', 'pet supplies',
      'fitness equipment', 'art supplies', 'astronomy kits', 'baking sets', 'woodworking tools',
      'musical instruments', 'language learning', 'science experiment kits', 'hiking gear', 'journaling sets',
      'sourdough starter kits', 'bonsai tree sets', 'indoor herb garden kits', 'origami sets', 'telescope kits',
    ];
    const seed = seeds[Math.floor(Math.random() * seeds.length)];

    return `The user is about to buy: ${name}${price}${store}.${desc}

Suggest 3 hilariously wholesome, family-friendly alternatives. Each must come from a COMPLETELY DIFFERENT product category. Be creative and wildly unexpected — the funnier and more surprising the contrast, the better.

FORBIDDEN (these are overused clichés — do NOT suggest any of these):
- Jigsaw puzzles, coloring books, knitting kits, sudoku books, crossword puzzles, Bible, bird feeders

Think in unexpected directions. Inspiration category for this response: ${seed} — but all 3 must be from DIFFERENT categories.

For each item, write a single witty one-liner playing up how beautifully innocent this alternative is.

Respond with this exact JSON structure:
{
  "alternatives": [
    {
      "name": "Specific product name",
      "price": "Estimated price (e.g. ~$12.99)",
      "witty_line": "A single funny sentence playing up the wholesome contrast"
    }
  ]
}`;
  }

  if (mode === 'absurd') {
    return `The user is about to buy: ${name}${price}${store}.${desc}

This product is objectively ridiculous. Lean into it. Suggest 3 alternatives that are equally chaotic, unexpected, or unhinged — but each from a COMPLETELY different vibe. Be creative. Be snarky. Be a little unhinged. The funnier and more surprising, the better.

Mix it up: maybe one is a completely random hobby starter, one is something totally opposite in energy, one is something that makes no logical sense but feels right.

For each, write a devastatingly witty one-liner that makes the original purchase look even more absurd by comparison.

Respond with this exact JSON structure:
{
  "alternatives": [
    {
      "name": "Specific product name",
      "price": "Estimated price (e.g. ~$19.99)",
      "witty_line": "A single savage/funny sentence"
    }
  ]
}`;
  }

  if (mode === 'fairly_priced') {
    return `The user just found a solid deal on: ${name}${price}${store}.${desc}

Great pick! Now suggest 3 complementary products that pair perfectly with this purchase — accessories, matching items, or upgrades that complete the set. Do NOT suggest competitor products. Suggest things that enhance or complete the original purchase.

For each item, write a witty one-liner that makes them feel like a savvy shopper who thinks ahead.

Respond with this exact JSON structure:
{
  "alternatives": [
    {
      "name": "Product name",
      "price": "Estimated price (e.g. ~$24.99)",
      "witty_line": "A single enthusiastic sentence making the case for completing the set"
    }
  ]
}`;
  }

  // Mode 1: overpriced (default) — ALWAYS different brands
  const brand = extractBrand(name);
  const brandWarning = brand
    ? `\n\nCRITICAL: The brand is "${brand}". Do NOT suggest any products made by ${brand} — not accessories, not bundles, not variants. Suggest 3 COMPETING products from completely different brands (e.g., if roasting a ${brand} tumbler, suggest Stanley, Hydro Flask, or similar — never suggest ${brand} accessories).`
    : '\n\nCRITICAL: Do NOT suggest accessories or variants from the same brand. Always suggest competing brands.';

  return `The user is about to buy: ${name}${price}${store}.${desc}${brandWarning}

Suggest 3 cheaper or genuinely better alternatives from DIFFERENT brands. Each alternative must be a direct competitor that serves the same purpose — not an accessory or add-on to the original product. For each one, write a witty one-liner that makes the user feel smart for considering the switch.

Respond with this exact JSON structure:
{
  "alternatives": [
    {
      "name": "Competing product name (different brand)",
      "price": "Estimated price (e.g. ~$19.99)",
      "witty_line": "A single sentence that's funny and makes the case for this alternative"
    }
  ]
}`;
}

module.exports = { findAlternatives };
