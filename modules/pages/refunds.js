/**
 * Refund Policy page
 */
const layout = require('./layout');

const LAST_UPDATED = 'March 28, 2026';

function render(req, res) {
  const body = `
  <section class="legal-page">
    <div class="legal-container">
      <div class="legal-header">
        <span class="hero-badge">Legal</span>
        <h1>Refund <span class="gradient-text">Policy</span></h1>
        <p class="legal-updated">Last updated: ${LAST_UPDATED}</p>
      </div>

      <div class="legal-content">
        <p>We keep this simple and honest.</p>

        <h2>Roast Five-Packs — No Refunds</h2>
        <p>Roast five-packs ($1 for 5 roast credits) are <strong>non-refundable</strong>. These are digital goods — the moment you purchase them, the credits are available in your account and ready to use. Because the digital content is delivered immediately, we cannot issue refunds on five-pack purchases.</p>

        <h2>Subscriptions — Cancel Anytime</h2>
        <p>Monthly subscriptions ($5/month) can be <strong>cancelled at any time</strong> from your account settings.</p>
        <ul>
          <li>Cancellation stops future billing immediately</li>
          <li>Unlimited access is removed when cancellation is processed</li>
          <li>We do <strong>not</strong> prorate or refund the remaining days in your billing cycle</li>
        </ul>
        <p>Example: if you cancel mid-month, future billing stops immediately and your account returns to the free plan.</p>

        <h2>Exceptions</h2>
        <p>We'll consider refunds in exceptional circumstances:</p>
        <ul>
          <li>Duplicate charges due to a technical error on our end</li>
          <li>You were charged after a valid cancellation request</li>
          <li>The service was completely unavailable for an extended period</li>
        </ul>

        <h2>How to Request Support</h2>
        <p>If you believe you were incorrectly charged or experienced a technical issue, email us at <a href="mailto:support@roastmycart.com">support@roastmycart.com</a> with:</p>
        <ul>
          <li>Your account email address</li>
          <li>The date of the charge</li>
          <li>A brief description of the issue</li>
        </ul>
        <p>We respond within 2 business days. Stripe transaction IDs help us resolve issues faster.</p>

        <h2>Chargebacks</h2>
        <p>Filing a chargeback without contacting us first may result in account suspension. We'd rather resolve issues directly — reach out and we'll make it right.</p>
      </div>
    </div>
  </section>`;

  res.send(layout.render('Refund Policy', body, req.user, 'legal'));
}

module.exports = { render };

