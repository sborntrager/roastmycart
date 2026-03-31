/**
 * Privacy Policy page
 */
const layout = require('./layout');

const LAST_UPDATED = 'March 28, 2026';

function render(req, res) {
  const body = `
  <section class="legal-page">
    <div class="legal-container">
      <div class="legal-header">
        <span class="hero-badge">Legal</span>
        <h1>Privacy <span class="gradient-text">Policy</span></h1>
        <p class="legal-updated">Last updated: ${LAST_UPDATED}</p>
      </div>

      <div class="legal-content">
        <p>We built Roast My Cart to be straightforward. Here's exactly what we collect, why, and what you can do about it.</p>

        <h2>What We Collect</h2>

        <h3>Account Information</h3>
        <p>When you sign up, we collect your <strong>email address</strong> and password. Passwords are stored only as salted, one-way cryptographic hashes (never plain text).</p>

        <h3>Usage Data</h3>
        <p>We track how you use the app: which pages you visit, roasts you run, and features you interact with. This helps us improve the product.</p>

        <h3>Cookies</h3>
        <p>We use cookies for:</p>
        <ul>
          <li><strong>Session cookies</strong> — keeps you logged in after you authenticate</li>
          <li><strong>Free roast tracking</strong> — remembers how many free roasts you've used so we don't ask you to sign up prematurely</li>
        </ul>
        <p>See our <a href="/cookies">Cookie Policy</a> for full details.</p>

        <h3>Payment Information</h3>
        <p>Payments are processed by <strong>Stripe</strong>. We never see or store your credit card number. Stripe provides us with basic transaction records (amount, date, status) for billing purposes. See <a href="https://stripe.com/privacy" target="_blank" rel="noopener">Stripe's Privacy Policy</a>.</p>

        <h3>Product URLs You Submit</h3>
        <p>When you paste a product URL to roast, we process that URL through our pipeline and may cache results temporarily to improve performance. We don't associate your URL submissions with your account for advertising purposes.</p>

        <h2>How We Use Your Data</h2>
        <ul>
          <li>To provide the roasting service</li>
          <li>To authenticate you and maintain your account sessions</li>
          <li>To process payments and manage your subscription</li>
          <li>To improve the product based on usage patterns</li>
          <li>To detect and prevent abuse</li>
        </ul>
        <p>We do <strong>not</strong> sell your data. We do not use your data for ad targeting.</p>

        <h2>Third Parties We Work With</h2>
        <table class="legal-table">
          <thead>
            <tr><th>Service</th><th>Purpose</th><th>Data Shared</th></tr>
          </thead>
          <tbody>
            <tr><td>OpenAI</td><td>Roast generation (AI)</td><td>Product data from submitted URLs</td></tr>
            <tr><td>Kie.ai</td><td>Meme image generation</td><td>Roast text for image creation</td></tr>
            <tr><td>Stripe</td><td>Payment processing</td><td>Email, payment amount</td></tr>
            <tr><td>Cloudflare R2</td><td>Media storage (meme images)</td><td>Generated meme files</td></tr>
            <tr><td>Render</td><td>Hosting infrastructure</td><td>Server logs, request data</td></tr>
          </tbody>
        </table>

        <h2>Your Rights</h2>
        <ul>
          <li><strong>Access</strong> — Request a copy of data we hold about you</li>
          <li><strong>Delete</strong> — Request deletion of your account and associated data</li>
          <li><strong>Opt-out</strong> — Stop using the service at any time; your data will age out</li>
          <li><strong>Correct</strong> — Update your email address via your account settings</li>
        </ul>
        <p>To exercise any of these rights, email us at <a href="mailto:privacy@roastmycart.com">privacy@roastmycart.com</a>.</p>

        <h2>Data Retention</h2>
        <p>We keep account data as long as your account is active. If you delete your account, we remove your personal data within 30 days. Anonymized usage data may be retained longer for analytics.</p>

        <h2>Children's Privacy</h2>
        <p>Roast My Cart is not intended for users under 13. We do not knowingly collect data from children. If you believe we have collected data from a child, contact us immediately at <a href="mailto:privacy@roastmycart.com">privacy@roastmycart.com</a>.</p>

        <h2>Changes to This Policy</h2>
        <p>We'll update the "Last updated" date at the top when we make changes. Significant changes will be communicated via email to registered users.</p>

        <h2>Contact</h2>
        <p>Privacy questions? Email <a href="mailto:privacy@roastmycart.com">privacy@roastmycart.com</a>.</p>
      </div>
    </div>
  </section>`;

  res.send(layout.render('Privacy Policy', body, req.user, 'legal'));
}

module.exports = { render };


