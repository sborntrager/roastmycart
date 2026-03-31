/**
 * Cookie Policy page
 */
const layout = require('./layout');

const LAST_UPDATED = 'March 28, 2026';

function render(req, res) {
  const body = `
  <section class="legal-page">
    <div class="legal-container">
      <div class="legal-header">
        <span class="hero-badge">Legal</span>
        <h1>Cookie <span class="gradient-text">Policy</span></h1>
        <p class="legal-updated">Last updated: ${LAST_UPDATED}</p>
      </div>

      <div class="legal-content">
        <p>We keep cookies minimal. Here's exactly what we use and why.</p>

        <h2>What Are Cookies?</h2>
        <p>Cookies are small text files stored in your browser. They help websites remember information about your visit — like whether you're logged in.</p>

        <h2>Cookies We Use</h2>
        <table class="legal-table">
          <thead>
            <tr><th>Cookie</th><th>Type</th><th>Purpose</th><th>Duration</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>session_token</code></td>
              <td>Essential</td>
              <td>Keeps you logged in after password-based authentication</td>
              <td>30 days</td>
            </tr>
            <tr>
              <td><code>rmc_anon</code></td>
              <td>Functional</td>
              <td>Tracks anonymous free roast usage so we know when to prompt sign-up</td>
              <td>90 days</td>
            </tr>
            <tr>
              <td><code>rmc_cookie_consent_v1</code></td>
              <td>Functional</td>
              <td>Fallback cookie used only if localStorage is unavailable for consent state</td>
              <td>1 year</td>
            </tr>
          </tbody>
        </table>

        <h2>localStorage We Use</h2>
        <p>In addition to cookies, we store one item in your browser's localStorage:</p>
        <table class="legal-table">
          <thead>
            <tr><th>Key</th><th>Purpose</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>rmc_cookie_consent_v1</code></td>
              <td>Cookie consent state (stored primarily in localStorage)</td>
            </tr>
          </tbody>
        </table>

        <h2>What We Don't Use</h2>
        <p>We do <strong>not</strong> use:</p>
        <ul>
          <li>Third-party advertising cookies</li>
          <li>Tracking pixels from ad networks (Facebook Pixel, Google Ads, etc.)</li>
          <li>Cross-site tracking technologies</li>
        </ul>

        <h2>Managing Your Cookies</h2>
        <p>You can control cookies through your browser settings:</p>
        <ul>
          <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener">Chrome</a> — Settings → Privacy and security → Cookies</li>
          <li><a href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" target="_blank" rel="noopener">Firefox</a> — Settings → Privacy & Security → Cookies and Site Data</li>
          <li><a href="https://support.apple.com/guide/safari/manage-cookies-sfri11471" target="_blank" rel="noopener">Safari</a> — Preferences → Privacy → Manage Website Data</li>
        </ul>
        <p><strong>Note:</strong> Blocking essential cookies (like <code>session_token</code>) will break login functionality — you won't be able to stay signed in.</p>

        <h2>Deleting Your Data</h2>
        <p>To clear all cookies and localStorage for this site, open your browser's developer tools → Application tab → Clear site data. Or use your browser's "Clear browsing data" feature.</p>

        <h2>Contact</h2>
        <p>Cookie questions? Email <a href="mailto:privacy@roastmycart.com">privacy@roastmycart.com</a>.</p>
      </div>
    </div>
  </section>`;

  res.send(layout.render('Cookie Policy', body, req.user, 'legal'));
}

module.exports = { render };

