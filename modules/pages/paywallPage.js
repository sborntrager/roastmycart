/**
 * Paywall upgrade page.
 * Renders when users hit /paywall — shows upgrade options with inline checkout.
 */
const layout = require('./layout');
const paywall = require('../paywall');

function render(req, res) {
  const body = `
  <section class="auth-page">
    <div class="auth-card" style="max-width:540px;text-align:center;">
      <div style="font-size:2.5rem;margin-bottom:0.5rem;">🔥</div>
      <h1>Upgrade Your Roast Game</h1>
      <p class="auth-subtitle">Free tier is 2 roasts/week. Ready for more?</p>

      <div style="display:flex;gap:1rem;flex-wrap:wrap;justify-content:center;margin-top:1.5rem;">
        <div style="flex:1;min-width:180px;background:rgba(255,69,0,0.08);border:1px solid #ff4500;border-radius:1rem;padding:1.5rem 1.25rem;position:relative;">
          <div style="position:absolute;top:-0.6rem;left:50%;transform:translateX(-50%);background:#ff4500;color:#fff;font-size:0.65rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;padding:0.2rem 0.6rem;border-radius:99px;white-space:nowrap;">Best Value</div>
          <div style="font-size:2rem;font-weight:800;color:#fff;line-height:1;">$5<span style="font-size:1rem;font-weight:400;color:rgba(255,255,255,0.5);">/month</span></div>
          <div style="font-weight:600;color:#fff;margin:0.5rem 0 0.25rem;">Unlimited Roasts</div>
          <div style="font-size:0.8rem;color:rgba(255,255,255,0.5);margin-bottom:1.25rem;line-height:1.4;">Never see this wall again. Roast freely.</div>
          <button onclick="paywallCheckout('unlimited')" style="width:100%;padding:0.75rem 1rem;border:none;border-radius:0.625rem;font-size:0.875rem;font-weight:700;cursor:pointer;background:#ff4500;color:#fff;" data-plan="unlimited">
            Subscribe $5/mo
          </button>
        </div>
        <div style="flex:1;min-width:180px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:1rem;padding:1.5rem 1.25rem;">
          <div style="font-size:2rem;font-weight:800;color:#fff;line-height:1;">$1</div>
          <div style="font-weight:600;color:#fff;margin:0.5rem 0 0.25rem;">5-Roast Pack</div>
          <div style="font-size:0.8rem;color:rgba(255,255,255,0.5);margin-bottom:1.25rem;line-height:1.4;">20¢ a roast. Pay once, use anytime.</div>
          <button onclick="paywallCheckout('fivepack')" style="width:100%;padding:0.75rem 1rem;border:none;border-radius:0.625rem;font-size:0.875rem;font-weight:700;cursor:pointer;background:rgba(255,255,255,0.1);color:#fff;" data-plan="fivepack">
            Buy 5 Roasts — $1
          </button>
        </div>
      </div>

      <a href="/" style="display:inline-block;margin-top:1.5rem;color:rgba(255,255,255,0.4);font-size:0.875rem;text-decoration:none;">← Back to roasting</a>
    </div>
  </section>

  <script>
  ${paywall.clientScript()}
  </script>`;

  res.send(layout.render('Upgrade — Roast My Cart', body, req.user, 'paywall'));
}

module.exports = { render };
