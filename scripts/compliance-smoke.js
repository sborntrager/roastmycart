/**
 * Compliance smoke checks (Step 4 baseline).
 *
 * Checks:
 * 1) Legal routes return 200 + expected markers
 * 2) Footer includes all legal links
 * 3) Cookie consent script/banner wiring exists in page layout
 * 4) Results page contains affiliate disclosure marker
 *
 * Usage:
 *   SMOKE_BASE_URL=https://your-domain.com node scripts/compliance-smoke.js
 */

const BASE = process.env.SMOKE_BASE_URL || process.env.BASE_URL || 'http://localhost:3000';

function url(pathname) {
  return new URL(pathname, BASE).toString();
}

async function fetchText(pathname) {
  const res = await fetch(url(pathname));
  const text = await res.text();
  return { res, text };
}

function mustInclude(text, needle, context) {
  if (!text.includes(needle)) {
    throw new Error(`Missing "${needle}" in ${context}`);
  }
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    return true;
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    return false;
  }
}

async function run() {
  console.log(`[compliance] Base URL: ${BASE}`);
  const results = [];

  const legalPages = [
    { path: '/privacy', marker: 'Privacy Policy' },
    { path: '/terms', marker: 'Terms of Service' },
    { path: '/cookies', marker: 'Cookie Policy' },
    { path: '/refunds', marker: 'Refund Policy' },
    { path: '/disclaimer', marker: 'Disclaimer' },
  ];

  for (const page of legalPages) {
    results.push(
      await check(`GET ${page.path}`, async () => {
        const { res, text } = await fetchText(page.path);
        if (res.status !== 200) {
          throw new Error(`Expected 200, got ${res.status}`);
        }
        mustInclude(text, page.marker, page.path);
        mustInclude(text, 'Last updated:', page.path);
      })
    );
  }

  results.push(
    await check('Footer legal links on /', async () => {
      const { res, text } = await fetchText('/');
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`);
      }
      mustInclude(text, 'href="/privacy"', '/');
      mustInclude(text, 'href="/terms"', '/');
      mustInclude(text, 'href="/cookies"', '/');
      mustInclude(text, 'href="/refunds"', '/');
      mustInclude(text, 'href="/disclaimer"', '/');
    })
  );

  results.push(
    await check('Cookie consent wiring on /', async () => {
      const { res, text } = await fetchText('/');
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`);
      }
      mustInclude(text, 'id="cookie-banner"', '/');
      mustInclude(text, '/js/cookie-consent.js', '/');
      mustInclude(text, 'cookieConsentAccept()', '/');
    })
  );

  results.push(
    await check('Affiliate disclosure marker on /results', async () => {
      const { res, text } = await fetchText('/results?url=https%3A%2F%2Fexample.com&voice=friend');
      if (res.status !== 200) {
        throw new Error(`Expected 200, got ${res.status}`);
      }
      mustInclude(text, 'Affiliate disclosure:', '/results');
    })
  );

  const passed = results.filter(Boolean).length;
  const total = results.length;
  console.log(`\n[compliance] ${passed}/${total} checks passed`);
  process.exitCode = passed === total ? 0 : 1;
}

run().catch((err) => {
  console.error('[compliance] Fatal error:', err.message);
  process.exitCode = 1;
});
