/**
 * Results page — shows roast output for a given product URL.
 * In: ?url=...&voice=... query params → Out: rendered results page
 *
 * Client-side JS (roast.js) calls POST /api/roast and injects results.
 */
const layout = require('./layout');
const paywall = require('../paywall');

function render(req, res) {
  const url = req.query.url || '';
  const voice = req.query.voice || 'friend';

  const body = url
    ? `
    <section class="results-page" data-url="${escapeAttr(url)}" data-voice="${escapeAttr(voice)}">
      <div class="results-header">
        <span class="hero-badge">Roast Results</span>
        <h1>Roasting <span class="gradient-text">${escapeHtml(truncateUrl(url))}</span></h1>
        <p class="results-url" style="display:none">${escapeHtml(url)}</p>
      </div>

      <div class="results-card">
        <div class="results-loading" id="roast-loading">
          <div class="flame-spinner">&#x1F525;</div>
          <p>Analyzing this product...</p>
          <p class="results-subtext">Scraping data and generating your roast</p>
        </div>

        <div class="results-error" id="roast-error" style="display:none;">
          <div class="error-icon">&#x1F61E;</div>
          <p class="error-message" id="error-message">Something went wrong.</p>
          <a href="/" class="roast-btn roast-btn-secondary">Try a Different URL</a>
        </div>

        <div class="results-content" id="roast-content" style="display:none;">
          <div class="product-card" id="product-card" style="display:none;">
            <img class="product-image" id="product-image" src="" alt="" onerror="this.style.display='none'">
            <div class="product-info">
              <div class="product-name" id="product-name"></div>
              <div class="product-meta">
                <span class="product-price" id="product-price"></span>
                <span class="product-store" id="product-store"></span>
              </div>
            </div>
          </div>

          <div class="voice-indicator" id="voice-indicator">
            <span class="voice-indicator-emoji"></span>
            <span class="voice-indicator-name"></span>
          </div>

          <div class="roast-output" id="roast-output"></div>

          <!-- Meme section -->
          <div class="meme-section" id="meme-section" style="display:none;">
            <div class="meme-header">
              <span class="section-chip">&#x1F525; Meme</span>
              <span class="meme-spinner" id="meme-spinner" style="display:none;" aria-label="Loading"></span>
              <span class="meme-loading-text" id="meme-loading-text" style="display:none;">Generating your meme&hellip;</span>
            </div>
            <div class="meme-container" id="meme-container" style="display:none;">
              <img class="meme-image" id="meme-image" src="" alt="Roast meme" />
              <a class="meme-download-btn" id="meme-download" href="#" download="roast-meme.webp">&#x2B07;&#xFE0F; Save Meme</a>
            </div>
          </div>

          <!-- Share section -->
          <div class="share-section" id="share-section" style="display:none;">
            <span class="section-chip">&#x1F4E4; Share the Roast</span>
            <div class="share-buttons">
              <a class="share-btn share-btn-twitter" id="share-twitter" href="#" target="_blank" rel="noopener">&#x1D54F; Twitter</a>
              <a class="share-btn share-btn-facebook" id="share-facebook" href="#" target="_blank" rel="noopener">&#x1F1EB; Facebook</a>
              <button class="share-btn share-btn-instagram" id="share-instagram" title="Copy meme for Instagram">&#x1F4F7; Instagram</button>
              <button class="share-btn share-btn-copy" id="share-copy" title="Copy link">&#x1F517; Copy Link</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Alternatives section -->
      <div class="alternatives-section" id="alternatives-section" style="display:none;">
        <div class="alternatives-header">
          <h2 class="alternatives-title">Alternatives</h2>
        </div>
        <p class="affiliate-disclosure">
          <strong>Affiliate disclosure:</strong> Some links below are affiliate links. We may earn a commission at no extra cost to you.
        </p>
        <div class="alternatives-grid" id="alternatives-grid"></div>
      </div>

      <div class="results-actions">
        <a href="/" class="roast-btn">&#x1F525; Roast Another</a>
      </div>
    </section>

    ${paywall.render()}

    <!-- Signup gate overlay: shown when anon user hits their 1 free roast limit -->
    <div id="signup-gate-overlay" class="paywall-overlay" style="display:none" aria-modal="true" role="dialog">
      <div class="paywall-card">
        <div class="paywall-flame">🔥</div>
        <h2 class="paywall-title">You're on a roll</h2>
        <p class="paywall-subtitle">Free account gets you 2 roasts a week. Sign up — it's free.</p>
        <div style="display:flex;gap:0.75rem;flex-direction:column;margin-top:1rem;">
          <a href="/signup" class="paywall-btn paywall-btn--primary" style="display:block;text-decoration:none;padding:0.875rem">
            Create Free Account
          </a>
          <a href="/signin" class="paywall-btn paywall-btn--secondary" style="display:block;text-decoration:none;padding:0.875rem">
            Sign In
          </a>
        </div>
        <button class="paywall-dismiss" onclick="signupGateDismiss()" aria-label="Close">✕</button>
      </div>
    </div>

    <style>${paywall.styles()}</style>
    <script>
      ${paywall.clientScript()}
      function signupGateShow() {
        var el = document.getElementById('signup-gate-overlay');
        if (el) { el.style.display = 'flex'; document.body.style.overflow = 'hidden'; }
      }
      function signupGateDismiss() {
        var el = document.getElementById('signup-gate-overlay');
        if (el) { el.style.display = 'none'; document.body.style.overflow = ''; }
      }
    </script>
    <script src="/js/roast.js"></script>`
    : `
    <section class="results-page">
      <div class="results-header">
        <h1>No URL provided</h1>
        <p>Go back and paste a product URL to get roasted.</p>
      </div>
      <div class="results-actions">
        <a href="/" class="roast-btn">Go Home</a>
      </div>
    </section>`;

  res.send(layout.render('Roast Results', body, req.user, 'results'));
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncateUrl(url) {
  try {
    const u = new URL(url);
    const display = u.hostname + u.pathname;
    return display.length > 40 ? display.slice(0, 40) + '...' : display;
  } catch {
    return url.length > 40 ? url.slice(0, 40) + '...' : url;
  }
}

module.exports = { render };
