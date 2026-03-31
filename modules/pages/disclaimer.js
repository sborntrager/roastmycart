/**
 * Disclaimer page
 */
const layout = require('./layout');

const LAST_UPDATED = 'March 28, 2026';

function render(req, res) {
  const body = `
  <section class="legal-page">
    <div class="legal-container">
      <div class="legal-header">
        <span class="hero-badge">Legal</span>
        <h1><span class="gradient-text">Disclaimer</span></h1>
        <p class="legal-updated">Last updated: ${LAST_UPDATED}</p>
      </div>

      <div class="legal-content">
        <h2>Entertainment Purposes Only</h2>
        <p>Roast My Cart generates <strong>humorous, satirical commentary</strong> on products. The roasts are produced by AI and are meant to be funny — not accurate, fair, or authoritative. Don't make purchasing decisions based on a roast. Don't take it personally if your cart gets torched.</p>

        <h2>Alternative Product Suggestions Are Not Expert Advice</h2>
        <p>The alternative products suggested after a roast are <strong>AI-generated suggestions</strong>, not curated recommendations from shopping experts, product reviewers, or industry professionals. They reflect patterns in training data and general search results, not independent testing or evaluation.</p>
        <ul>
          <li>Prices shown may not be current — they're estimates and can change</li>
          <li>Product availability varies by region and retailer</li>
          <li>We do not verify product quality, safety, or legitimacy</li>
          <li>Always read reviews and do your own research before buying anything</li>
        </ul>

        <h2>Affiliate Links</h2>
        <p>Some product links on Roast My Cart may be affiliate links. We may earn a small commission if you make a purchase through these links, at no additional cost to you. This helps keep the service free and funded. See our disclosure directly on the results page.</p>

        <h2>No Warranty</h2>
        <p>Roast My Cart is provided "as is" without any warranties, express or implied. We don't guarantee that:</p>
        <ul>
          <li>The service will be available at all times</li>
          <li>Roast results will be accurate, complete, or appropriate</li>
          <li>Product data scraped from third-party sites will be current</li>
          <li>AI-generated content will be free from errors or bias</li>
        </ul>

        <h2>Third-Party Product Quality</h2>
        <p>We are not responsible for the quality, safety, legality, or availability of any third-party products mentioned on this platform — whether in roasts or as suggested alternatives. Any purchasing decision you make is entirely your own.</p>

        <h2>AI Limitations</h2>
        <p>AI systems can produce inaccurate, offensive, or nonsensical output. If you encounter content that seems seriously wrong or harmful, please report it to <a href="mailto:support@roastmycart.com">support@roastmycart.com</a> — we take content quality seriously even if the vibe is supposed to be chaotic.</p>
      </div>
    </div>
  </section>`;

  res.send(layout.render('Disclaimer', body, req.user, 'legal'));
}

module.exports = { render };
