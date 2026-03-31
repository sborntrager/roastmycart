/**
 * paywall — In: usage status → Out: paywall HTML overlay markup.
 * Renders a clean wall when user hits their roast limit.
 * No guilt. Just options.
 */

/**
 * Returns the HTML for the paywall modal overlay.
 * Injected into page HTML; hidden by default, shown via JS when needed.
 */
function render() {
  return `
<div id="paywall-overlay" class="paywall-overlay" style="display:none" aria-modal="true" role="dialog" aria-labelledby="paywall-title">
  <div class="paywall-card">
    <div class="paywall-flame">🔥</div>
    <h2 id="paywall-title" class="paywall-title">You've hit your limit</h2>
    <p class="paywall-subtitle">Free tier is 2 roasts a week. Keep going?</p>

    <div class="paywall-options">
      <div class="paywall-option paywall-option--featured">
        <div class="paywall-option-badge">Best Value</div>
        <div class="paywall-option-price">$5<span class="paywall-option-period">/month</span></div>
        <div class="paywall-option-name">Unlimited Roasts</div>
        <div class="paywall-option-desc">Never see this wall again. Roast freely.</div>
        <button class="paywall-btn paywall-btn--primary" data-plan="unlimited" onclick="paywallCheckout('unlimited')">
          Subscribe $5/mo
        </button>
      </div>

      <div class="paywall-option">
        <div class="paywall-option-price">$1</div>
        <div class="paywall-option-name">5-Roast Pack</div>
        <div class="paywall-option-desc">20¢ a roast. Pay once, use anytime.</div>
        <button class="paywall-btn paywall-btn--secondary" data-plan="fivepack" onclick="paywallCheckout('fivepack')">
          Buy 5 Roasts — $1
        </button>
      </div>
    </div>

    <button class="paywall-dismiss" onclick="paywallDismiss()" aria-label="Close">✕</button>
  </div>
</div>`;
}

/**
 * Returns the paywall CSS to inject into a page <style> block.
 */
function styles() {
  return `
.paywall-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.75);
  backdrop-filter: blur(4px);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.paywall-card {
  background: #111;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 1.25rem;
  padding: 2.5rem 2rem 2rem;
  max-width: 480px;
  width: 100%;
  position: relative;
  text-align: center;
}
.paywall-flame { font-size: 2.5rem; margin-bottom: 0.5rem; }
.paywall-title { font-size: 1.5rem; font-weight: 700; color: #fff; margin: 0 0 0.5rem; }
.paywall-subtitle { color: rgba(255,255,255,0.6); font-size: 0.95rem; margin: 0 0 2rem; }
.paywall-options { display: flex; gap: 1rem; flex-wrap: wrap; justify-content: center; }
.paywall-option {
  flex: 1;
  min-width: 180px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 1rem;
  padding: 1.5rem 1.25rem;
  position: relative;
}
.paywall-option--featured {
  border-color: #ff4500;
  background: rgba(255,69,0,0.08);
}
.paywall-option-badge {
  position: absolute;
  top: -0.6rem;
  left: 50%;
  transform: translateX(-50%);
  background: #ff4500;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.2rem 0.6rem;
  border-radius: 99px;
  white-space: nowrap;
}
.paywall-option-price {
  font-size: 2rem;
  font-weight: 800;
  color: #fff;
  line-height: 1;
  margin-bottom: 0.25rem;
}
.paywall-option-period { font-size: 1rem; font-weight: 400; color: rgba(255,255,255,0.5); }
.paywall-option-name { font-weight: 600; color: #fff; margin: 0.5rem 0 0.25rem; }
.paywall-option-desc { font-size: 0.8rem; color: rgba(255,255,255,0.5); margin-bottom: 1.25rem; line-height: 1.4; }
.paywall-btn {
  width: 100%;
  padding: 0.75rem 1rem;
  border: none;
  border-radius: 0.625rem;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.15s;
}
.paywall-btn:hover { opacity: 0.85; }
.paywall-btn--primary { background: #ff4500; color: #fff; }
.paywall-btn--secondary { background: rgba(255,255,255,0.1); color: #fff; }
.paywall-dismiss {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  font-size: 1.1rem;
  cursor: pointer;
  line-height: 1;
  padding: 0.25rem;
}
.paywall-dismiss:hover { color: rgba(255,255,255,0.8); }
`;
}

/**
 * Returns the inline JS to handle paywall interactions.
 * Injected into pages that need the paywall.
 */
function clientScript() {
  return `
function paywallShow() {
  var overlay = document.getElementById('paywall-overlay');
  if (overlay) {
    overlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
}
function paywallDismiss() {
  var overlay = document.getElementById('paywall-overlay');
  if (overlay) {
    overlay.style.display = 'none';
    document.body.style.overflow = '';
  }
}
function paywallCheckout(plan) {
  var btn = document.querySelector('.paywall-btn[data-plan="' + plan + '"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Loading…';
  }
  fetch('/api/payment/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: plan })
  })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.success && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        alert(data.message || 'Something went wrong. Try again.');
        if (btn) { btn.disabled = false; btn.textContent = plan === 'unlimited' ? 'Subscribe $5/mo' : 'Buy 5 Roasts — $1'; }
      }
    })
    .catch(function() {
      alert('Network error. Try again.');
      if (btn) { btn.disabled = false; btn.textContent = plan === 'unlimited' ? 'Subscribe $5/mo' : 'Buy 5 Roasts — $1'; }
    });
}
`;
}

module.exports = { render, styles, clientScript };
