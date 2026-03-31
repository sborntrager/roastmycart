/**
 * Terms of Service page
 */
const layout = require('./layout');

const LAST_UPDATED = 'March 28, 2026';

function render(req, res) {
  const body = `
  <section class="legal-page">
    <div class="legal-container">
      <div class="legal-header">
        <span class="hero-badge">Legal</span>
        <h1>Terms of <span class="gradient-text">Service</span></h1>
        <p class="legal-updated">Last updated: ${LAST_UPDATED}</p>
      </div>

      <div class="legal-content">
        <p>By using Roast My Cart ("the Service"), you agree to these terms. If you don't agree, don't use the Service.</p>

        <h2>Eligibility</h2>
        <p>You must be at least <strong>13 years old</strong> to use Roast My Cart. By creating an account, you confirm you meet this requirement. Users under 18 should have parental consent.</p>

        <h2>What Roast My Cart Does</h2>
        <p>Roast My Cart is an AI-powered humor tool that generates comedic commentary ("roasts") on products from shopping URLs you submit. It also suggests alternative products and generates meme images. It's entertainment — not shopping advice.</p>

        <h2>Your Account</h2>
        <p>You're responsible for maintaining the security of your account. Don't share your password with others. Notify us immediately at <a href="mailto:support@roastmycart.com">support@roastmycart.com</a> if you suspect unauthorized access.</p>

        <h2>Content Ownership and License</h2>

        <h3>Content You Generate</h3>
        <p>You own the roasts and memes generated using your account. However, by using the Service, you grant Roast My Cart a <strong>non-exclusive, royalty-free license</strong> to display, reproduce, and share that content for marketing, product improvement, and platform demonstrations (e.g., featured roasts, social media examples).</p>

        <h3>Our Content</h3>
        <p>The Roast My Cart platform, design, code, and branding are owned by us. Don't copy, resell, or redistribute them without permission.</p>

        <h2>Acceptable Use</h2>
        <p>You may <strong>not</strong> use Roast My Cart to:</p>
        <ul>
          <li>Harass, bully, or target specific individuals with generated content</li>
          <li>Generate content for illegal purposes</li>
          <li>Scrape, reverse-engineer, or abuse our API</li>
          <li>Circumvent rate limits or access controls</li>
          <li>Submit URLs of products you don't have the right to analyze</li>
          <li>Use generated content in a defamatory or deceptive manner</li>
        </ul>
        <p>Violations may result in immediate account termination without refund.</p>

        <h2>Payments</h2>
        <p>We offer:</p>
        <ul>
          <li><strong>Roast Five-Packs</strong> — $1 for 5 roast credits, one-time purchase</li>
          <li><strong>Monthly Subscription</strong> — $5/month for unlimited roasts</li>
        </ul>
        <p>Payments are processed securely by Stripe. By purchasing, you authorize the charge to your payment method.</p>

        <h2>Refunds</h2>
        <p>We do not offer refunds on roast five-packs — these are digital goods consumed immediately upon use. Subscriptions can be cancelled at any time; cancellation stops future billing but we do not prorate or refund the current billing cycle. See our <a href="/refunds">Refund Policy</a> for full details.</p>

        <h2>Account Termination</h2>
        <p>We reserve the right to suspend or terminate accounts that violate these Terms, with or without notice. You may also delete your account at any time from your account settings. Termination does not entitle you to a refund.</p>

        <h2>Limitation of Liability</h2>
        <p>Roast My Cart is provided "as is." We make no warranties about uptime, accuracy of AI output, or fitness for any particular purpose.</p>
        <p>To the maximum extent permitted by law, our liability for any claim arising from your use of the Service is limited to the amount you paid us in the 30 days prior to the claim. We are not liable for indirect, incidental, consequential, or punitive damages.</p>

        <h2>Indemnification</h2>
        <p>You agree to indemnify and hold us harmless from any claims, damages, or expenses (including legal fees) arising from your use of the Service or violation of these Terms.</p>

        <h2>Dispute Resolution</h2>
        <p>These Terms are governed by the laws of the State of Delaware, USA. Any disputes shall be resolved through binding arbitration under JAMS rules, except you may bring claims in small claims court if eligible. By using the Service, you waive the right to participate in class action lawsuits.</p>

        <h2>Changes to These Terms</h2>
        <p>We may update these Terms. We'll notify registered users of material changes via email. Continued use after changes constitutes acceptance.</p>

        <h2>Contact</h2>
        <p>Questions about these Terms? Email <a href="mailto:support@roastmycart.com">support@roastmycart.com</a>.</p>
      </div>
    </div>
  </section>`;

  res.send(layout.render('Terms of Service', body, req.user, 'legal'));
}

module.exports = { render };

