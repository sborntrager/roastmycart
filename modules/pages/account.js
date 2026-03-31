/**
 * Account page — shows plan, credits, usage, upgrade options,
 * purchase history, and profile management.
 * Requires the user to be signed in.
 * In: req.user → Out: rendered account page
 */
const layout = require('./layout');
const { getUserUsage, getUserPayments } = require('../usageTracker/queries');

const HERO_BG = 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/c33d59ca-6c1a-4008-8ecc-14b8595ec082.png';
const LOGO    = 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/69f26a59-9b14-41f3-b25c-74fc5ec647b7.png';

async function render(req, res) {
  const user = req.user;
  if (!user) return res.redirect('/signin');

  const [usage, payments] = await Promise.all([
    getUserUsage(user.id).catch(() => null),
    getUserPayments(user.id).catch(() => [])
  ]);

  const plan = usage ? usage.plan : 'free';
  const credits = usage ? (usage.roast_credits || 0) : 0;
  const weeklyUsed = usage ? (usage.week_roast_count || 0) : 0;
  const FREE_WEEKLY_LIMIT = 2;
  const weeklyRemaining = Math.max(0, FREE_WEEKLY_LIMIT - weeklyUsed);

  const planLabel = plan === 'unlimited' ? 'Unlimited' : plan === 'fivepack' ? '5-Pack' : 'Free';
  const planColor = plan === 'unlimited' ? '#2ED573' : plan === 'fivepack' ? '#F7931E' : '#A0A0B0';

  // Build purchase history HTML
  const purchaseHistoryHtml = payments.length === 0
    ? `<p class="account-card-note" style="text-align:center;padding:1rem 0">No purchases yet.</p>`
    : payments.map(p => {
        const date = new Date(p.granted_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        const label = p.payment_type === 'fivepack' ? '5-Roast Pack' : 'Unlimited Plan';
        const amount = p.payment_type === 'fivepack' ? '$1.00' : '$5.00/mo';
        const icon = p.payment_type === 'fivepack' ? '🛒' : '♾️';
        return `<div class="purchase-row">
          <span class="purchase-icon">${icon}</span>
          <div class="purchase-details">
            <span class="purchase-label">${label}</span>
            <span class="purchase-date">${date}</span>
          </div>
          <span class="purchase-amount">${amount}</span>
        </div>`;
      }).join('');

  const isSuperAdmin = user.role === 'super_admin';

  const body = `
  <section class="account-page">
    <div class="account-header">
      <img class="account-logo" src="${LOGO}" alt="Roast My Cart">
      <span class="hero-badge">My Account</span>
      <div class="account-nav-links">
        <a href="/account" class="account-nav-btn account-nav-btn--active">User Dashboard</a>
        ${isSuperAdmin ? `<a href="/admin" class="account-nav-btn">Admin Panel</a>` : ''}
      </div>
    </div>

    <div class="account-grid">
      <!-- Plan card -->
      <div class="account-card account-card--plan">
        <div class="account-card-label">Current Plan</div>
        <div class="account-plan-badge" style="background:${planColor}20;border-color:${planColor}55;color:${planColor}">
          ${planLabel}
        </div>
        ${plan === 'unlimited'
          ? `<p class="account-card-note">Unlimited roasts. You're set for life.</p>`
          : `<p class="account-card-note">2 free roasts/week${plan === 'fivepack' ? ' + credit packs' : ''}.</p>`
        }
      </div>

      <!-- Weekly usage card -->
      <div class="account-card">
        <div class="account-card-label">Free Roasts This Week</div>
        <div class="account-stat">
          <span class="account-stat-value">${weeklyRemaining}</span>
          <span class="account-stat-of"> / ${FREE_WEEKLY_LIMIT} remaining</span>
        </div>
        <div class="account-progress-bar">
          <div class="account-progress-fill" style="width:${Math.round((weeklyUsed / FREE_WEEKLY_LIMIT) * 100)}%;background:${weeklyRemaining === 0 ? '#FF4757' : 'var(--flame)'}"></div>
        </div>
        <p class="account-card-note">${weeklyRemaining === 0 ? 'Used up — credits or upgrade keep you going.' : `${weeklyUsed} used this week.`}</p>
      </div>

      ${plan !== 'unlimited' ? `
      <!-- Credits card -->
      <div class="account-card">
        <div class="account-card-label">Bonus Credits</div>
        <div class="account-stat">
          <span class="account-stat-value">${credits}</span>
          <span class="account-stat-of"> roasts left</span>
        </div>
        <p class="account-card-note">Credits are used after your weekly free limit is hit.</p>
      </div>` : ''}
    </div>

    <!-- Profile Management -->
    <div class="account-section">
      <h2 class="account-section-title">Profile</h2>
      <div class="account-card">
        <div id="profile-view">
          <div class="profile-row">
            <div>
              <div class="account-card-label">Email</div>
              <div class="profile-email" id="profile-email-display">${escapeHtml(user.email)}</div>
            </div>
            <button class="account-btn account-btn--ghost" onclick="showProfileEdit()">Edit</button>
          </div>
        </div>
        <div id="profile-edit" style="display:none">
          <div class="account-card-label">Update Email</div>
          <div class="profile-edit-row">
            <input type="email" id="profile-email-input" class="profile-input" placeholder="new@email.com" value="${escapeHtml(user.email)}" />
            <div class="profile-edit-btns">
              <button class="account-btn account-btn--primary" onclick="saveProfile()">Save</button>
              <button class="account-btn account-btn--ghost" onclick="cancelProfileEdit()">Cancel</button>
            </div>
          </div>
          <div id="profile-msg" class="profile-msg" style="display:none"></div>
        </div>
      </div>
    </div>

    ${plan !== 'unlimited' ? `
    <!-- Upgrade section -->
    <div class="account-upgrade">
      <h2>Get More Roasts</h2>
      <p class="account-upgrade-sub">Never stop roasting your bad decisions.</p>

      <div class="account-plans">
        <div class="account-plan account-plan--featured">
          <div class="account-plan-badge-top">Best Value</div>
          <div class="account-plan-price">$5<span class="account-plan-period">/month</span></div>
          <div class="account-plan-name">Unlimited Roasts</div>
          <div class="account-plan-desc">Never see a limit again. Roast freely, roast often.</div>
          <button class="account-btn account-btn--primary" onclick="accountCheckout('unlimited')">Subscribe $5/mo</button>
        </div>

        <div class="account-plan">
          <div class="account-plan-price">$1</div>
          <div class="account-plan-name">5-Roast Pack</div>
          <div class="account-plan-desc">20¢ a roast. Pay once, use when you need it.</div>
          <button class="account-btn account-btn--secondary" onclick="accountCheckout('fivepack')">Buy 5 Roasts — $1</button>
        </div>
      </div>
    </div>` : `
    <div class="account-upgrade">
      <div class="account-unlimited-msg">
        <span style="font-size:2rem">🚀</span>
        <h2>You're Unlimited</h2>
        <p>Roast anything. No limits. No walls. You're good.</p>
        <div style="display:flex;gap:0.75rem;margin-top:1rem;flex-wrap:wrap">
          <a href="/" class="account-btn account-btn--primary" style="display:inline-block;text-decoration:none">🔥 Roast Something</a>
          <button class="account-btn account-btn--ghost" onclick="cancelSubscription(event)" style="cursor:pointer">Cancel Subscription</button>
        </div>
      </div>
    </div>`}

    <!-- Purchase History -->
    <div class="account-section">
      <h2 class="account-section-title">Purchase History</h2>
      <div class="account-card">
        <div class="purchase-list">
          ${purchaseHistoryHtml}
        </div>
      </div>
    </div>

    <div class="account-actions">
      <a href="/" class="roast-btn">🔥 Go Roast Something</a>
    </div>
  </section>

  <style>
  /* Hide nav logo on account page — logo shown inline instead */
  body.page-account nav .logo { display: none !important; }

  /* Faded hero background */
  body.page-account::before {
    content: '';
    position: fixed;
    inset: 0;
    background-image: url('${HERO_BG}');
    background-size: cover;
    background-position: center top;
    opacity: 0.12;
    z-index: -1;
    pointer-events: none;
  }

  .account-page {
    max-width: 760px;
    margin: 0 auto;
    padding: 2rem 1.5rem 5rem;
  }
  .account-logo {
    display: block;
    width: 180px;
    max-width: 60%;
    margin: 0 auto 1.5rem;
  }
  .account-header {
    text-align: center;
    margin-bottom: 2.5rem;
  }
  .account-nav-links {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    margin-top: 1.25rem;
  }
  .account-nav-btn {
    display: inline-block;
    padding: 0.65rem 2rem;
    border-radius: 99px;
    border: 1px solid rgba(255,255,255,0.2);
    color: rgba(255,255,255,0.75);
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
    transition: border-color 0.15s, color 0.15s, background 0.15s;
    min-width: 200px;
    text-align: center;
  }
  .account-nav-btn:hover {
    border-color: var(--flame);
    color: white;
  }
  .account-nav-btn--active {
    border-color: var(--flame);
    color: var(--flame);
    background: rgba(255,107,53,0.08);
  }
  .account-section {
    margin-bottom: 2.5rem;
  }
  .account-section-title {
    font-size: 1.25rem;
    font-weight: 700;
    margin-bottom: 1rem;
    color: var(--white);
  }
  .account-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1.25rem;
    margin-bottom: 2.5rem;
  }
  .account-card {
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.09);
    border-radius: 1rem;
    padding: 1.5rem;
  }
  .account-card--plan {
    border-color: rgba(255,107,53,0.3);
    background: rgba(255,107,53,0.05);
  }
  .account-card-label {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--gray);
    margin-bottom: 0.75rem;
  }
  .account-plan-badge {
    display: inline-block;
    padding: 0.3rem 0.9rem;
    border-radius: 99px;
    border: 1px solid;
    font-weight: 700;
    font-size: 1rem;
    margin-bottom: 0.75rem;
  }
  .account-stat {
    display: flex;
    align-items: baseline;
    gap: 0.3rem;
    margin-bottom: 0.75rem;
  }
  .account-stat-value {
    font-size: 2.5rem;
    font-weight: 800;
    color: var(--white);
    line-height: 1;
  }
  .account-stat-of {
    font-size: 0.9rem;
    color: var(--gray);
  }
  .account-progress-bar {
    height: 6px;
    background: rgba(255,255,255,0.1);
    border-radius: 99px;
    overflow: hidden;
    margin-bottom: 0.6rem;
  }
  .account-progress-fill {
    height: 100%;
    border-radius: 99px;
    transition: width 0.3s;
  }
  .account-card-note {
    font-size: 0.82rem;
    color: var(--gray);
    line-height: 1.4;
  }
  /* Profile */
  .profile-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .profile-email {
    font-size: 1rem;
    color: var(--white);
    font-weight: 500;
  }
  .profile-edit-row {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .profile-input {
    flex: 1;
    min-width: 200px;
    padding: 0.6rem 0.9rem;
    background: rgba(255,255,255,0.07);
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 0.5rem;
    color: white;
    font-size: 0.95rem;
    outline: none;
    transition: border-color 0.15s;
  }
  .profile-input:focus { border-color: var(--flame); }
  .profile-edit-btns {
    display: flex;
    gap: 0.5rem;
  }
  .profile-msg {
    margin-top: 0.75rem;
    font-size: 0.85rem;
    border-radius: 0.4rem;
    padding: 0.5rem 0.75rem;
  }
  .profile-msg.ok { background: rgba(46,213,115,0.12); color: #2ED573; }
  .profile-msg.err { background: rgba(255,71,87,0.12); color: #FF4757; }
  /* Purchase history */
  .purchase-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .purchase-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.75rem 0;
    border-bottom: 1px solid rgba(255,255,255,0.06);
  }
  .purchase-row:last-child { border-bottom: none; }
  .purchase-icon {
    font-size: 1.25rem;
    flex-shrink: 0;
  }
  .purchase-details {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }
  .purchase-label {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--white);
  }
  .purchase-date {
    font-size: 0.8rem;
    color: var(--gray);
  }
  .purchase-amount {
    font-size: 0.95rem;
    font-weight: 700;
    color: #2ED573;
    flex-shrink: 0;
  }
  /* Upgrade */
  .account-upgrade {
    text-align: center;
    margin-bottom: 2.5rem;
  }
  .account-upgrade h2 {
    font-size: 1.75rem;
    margin-bottom: 0.5rem;
  }
  .account-upgrade-sub {
    color: var(--gray);
    margin-bottom: 2rem;
  }
  .account-plans {
    display: flex;
    gap: 1.25rem;
    flex-wrap: wrap;
    justify-content: center;
    max-width: 560px;
    margin: 0 auto;
  }
  .account-plan {
    flex: 1;
    min-width: 200px;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 1rem;
    padding: 1.75rem 1.5rem;
    position: relative;
    text-align: center;
  }
  .account-plan--featured {
    border-color: var(--flame);
    background: rgba(255,107,53,0.07);
  }
  .account-plan-badge-top {
    position: absolute;
    top: -0.6rem;
    left: 50%;
    transform: translateX(-50%);
    background: var(--flame);
    color: white;
    font-size: 0.65rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 0.2rem 0.7rem;
    border-radius: 99px;
    white-space: nowrap;
  }
  .account-plan-price {
    font-size: 2.5rem;
    font-weight: 800;
    color: white;
    line-height: 1;
    margin-bottom: 0.25rem;
  }
  .account-plan-period {
    font-size: 1rem;
    font-weight: 400;
    color: rgba(255,255,255,0.5);
  }
  .account-plan-name {
    font-weight: 700;
    color: white;
    margin: 0.5rem 0 0.3rem;
  }
  .account-plan-desc {
    font-size: 0.82rem;
    color: rgba(255,255,255,0.5);
    line-height: 1.4;
    margin-bottom: 1.25rem;
  }
  .account-btn {
    padding: 0.65rem 1.1rem;
    border: none;
    border-radius: 0.625rem;
    font-size: 0.9rem;
    font-weight: 700;
    cursor: pointer;
    transition: opacity 0.15s;
    white-space: nowrap;
  }
  .account-btn:hover { opacity: 0.85; }
  .account-btn--primary { background: var(--flame); color: white; }
  .account-btn--secondary { background: rgba(255,255,255,0.1); color: white; }
  .account-btn--ghost { background: transparent; color: var(--gray); border: 1px solid rgba(255,255,255,0.15); }
  .account-btn--ghost:hover { color: white; border-color: rgba(255,255,255,0.3); opacity: 1; }
  /* plan-button full-width */
  .account-plan .account-btn { width: 100%; }
  .account-unlimited-msg {
    background: rgba(46,213,115,0.07);
    border: 1px solid rgba(46,213,115,0.25);
    border-radius: 1rem;
    padding: 2.5rem 2rem;
    max-width: 400px;
    margin: 0 auto;
  }
  .account-unlimited-msg h2 { color: #2ED573; margin: 0.5rem 0; }
  .account-unlimited-msg p { color: rgba(255,255,255,0.6); }
  .account-actions {
    text-align: center;
  }
  @media (max-width: 600px) {
    .account-grid { grid-template-columns: 1fr; }
    .account-plans { flex-direction: column; }
    .profile-edit-row { flex-direction: column; align-items: stretch; }
    .profile-edit-btns { justify-content: flex-end; }
  }
  </style>

  <script>
  function accountCheckout(plan) {
    var btn = document.querySelector('.account-btn[onclick*="' + plan + '"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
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

  function showProfileEdit() {
    document.getElementById('profile-view').style.display = 'none';
    document.getElementById('profile-edit').style.display = 'block';
    document.getElementById('profile-email-input').focus();
  }

  function cancelProfileEdit() {
    document.getElementById('profile-edit').style.display = 'none';
    document.getElementById('profile-view').style.display = 'block';
    document.getElementById('profile-msg').style.display = 'none';
  }

  function saveProfile() {
    var email = document.getElementById('profile-email-input').value.trim();
    var msg = document.getElementById('profile-msg');
    msg.className = 'profile-msg';
    msg.style.display = 'none';

    if (!email) {
      msg.className = 'profile-msg err';
      msg.textContent = 'Email cannot be empty.';
      msg.style.display = 'block';
      return;
    }

    fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email })
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.success) {
        document.getElementById('profile-email-display').textContent = data.email;
        msg.className = 'profile-msg ok';
        msg.textContent = 'Email updated!';
        msg.style.display = 'block';
        setTimeout(function() { cancelProfileEdit(); }, 1500);
      } else {
        msg.className = 'profile-msg err';
        msg.textContent = data.message || 'Update failed.';
        msg.style.display = 'block';
      }
    })
    .catch(function() {
      msg.className = 'profile-msg err';
      msg.textContent = 'Network error. Try again.';
      msg.style.display = 'block';
    });
  }

  function cancelSubscription(evt) {
    const btn = evt.currentTarget;
    if (!confirm('Are you sure? You\'ll lose unlimited roasts and revert to 2 free roasts/week.')) {
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Cancelling…';

    fetch('/api/auth/cancel-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.success) {
        alert('✅ Subscription cancelled. You\'re back on the free plan.');
        window.location.reload();
      } else {
        alert(data.message || 'Something went wrong. Try again.');
        btn.disabled = false;
        btn.textContent = 'Cancel Subscription';
      }
    })
    .catch(function() {
      alert('Network error. Try again.');
      btn.disabled = false;
      btn.textContent = 'Cancel Subscription';
    });
  }
  </script>`;

  res.send(layout.render('My Account', body, user, 'account'));
}

function escapeHtml(str) {
  return (str || '').toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { render };
