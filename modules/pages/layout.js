/**
 * Page layout — wraps content with head, menu, and footer.
 * In: title, body HTML, user, currentPage → Out: full HTML document
 */
const menu = require('../menu');

function render(title, bodyHtml, user, currentPage) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} - Roast My Cart</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body class="page-${currentPage || 'default'}">
  <div class="glow-orb top-right"></div>
  <div class="glow-orb bottom-left"></div>

  ${menu.render(user, currentPage)}

  <main>
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <span class="footer-logo">🔥 Roast My Cart</span>
        <span class="footer-copy">&copy; 2026 Roast My Cart. All rights reserved.</span>
      </div>
      <nav class="footer-links" aria-label="Legal">
        <a href="/privacy">Privacy Policy</a>
        <a href="/terms">Terms of Service</a>
        <a href="/cookies">Cookie Policy</a>
        <a href="/refunds">Refund Policy</a>
        <a href="/disclaimer">Disclaimer</a>
      </nav>
    </div>
  </footer>

  <!-- Cookie consent banner -->
  <div id="cookie-banner" class="cookie-banner" style="display:none;" role="region" aria-label="Cookie notice">
    <div class="cookie-banner-inner">
      <p class="cookie-banner-text">
        We use cookies to keep you logged in and track free roast usage.
        <a href="/cookies">Learn more</a>.
      </p>
      <button class="cookie-banner-btn" onclick="cookieConsentAccept()" type="button">Got it</button>
    </div>
  </div>

  <script src="/js/auth.js"></script>
  <script src="/js/cookie-consent.js"></script>
</body>
</html>`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { render };
