/**
 * Landing page — new fire-market hero design with image-based voice selectors.
 * Assets hosted on R2. Adapted from mockup design.
 */
const layout = require('./layout');

// Asset URLs (all on R2)
const ASSETS = {
  heroBg:         'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/c33d59ca-6c1a-4008-8ecc-14b8595ec082.png',
  logo:           'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/69f26a59-9b14-41f3-b25c-74fc5ec647b7.png',
  badge:          'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/c73132c0-2519-419a-87db-c9e5d44c0bfc.png',
  snarkyDefault:  'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/cb7e9b9a-9e63-435c-a2d1-8d3c59b55ceb.png',
  snarkySelected: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/363ea4ec-a5ff-4cb8-9f93-e39c2b4fd4f8.png',
  parentDefault:  'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/c7d641d1-d6bc-44cf-a641-5f02f11fce30.png',
  parentSelected: 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/4ab5edce-16d2-476c-a542-cb0ced4fbfaa.png',
  roastBtn:       'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/021700be-7e14-4630-b4bd-66cc4c26a963.png',
  character:      'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_50028/images/8980335e-f643-417c-bbcb-61c48dd7e7fa.png',
};

const SAMPLE_URL = '/results?url=https%3A%2F%2Fwww.amazon.com%2Fdp%2FB0931PVNPL&voice=friend';

function render(req, res) {
  const user = req.user;

  const body = `
  <!-- Ember animation layer -->
  <div class="ember-layer" aria-hidden="true"></div>

  <div class="site-shell">
    <!-- New header / nav for landing page -->
    <header class="site-header landing-header">
      <nav class="site-nav" aria-label="Primary">
        ${user
          ? `<a href="/account">Account</a>
             <button class="site-nav-btn" onclick="signOut()">Sign Out</button>`
          : `<a href="/signin">Sign In</a>
             <a class="cta-link" href="/signup">Join Free</a>`
        }
      </nav>
    </header>

    <div class="home-stage">
      <section class="home-composition">
        <img class="scene-bg" src="${ASSETS.heroBg}" alt="" aria-hidden="true">

        <div class="home-copy">
          <img class="hero-logo" src="${ASSETS.logo}" alt="Roast My Cart">
          <img class="headline-image" src="${ASSETS.badge}" alt="About to buy that? Get roasted first!">
          <p class="hero-lead">
            Paste any product URL and pick your roaster. We'll roast your purchase before your wallet gets hurt.
          </p>

          <div class="roaster-buttons" role="group" aria-label="Pick your roaster">
            <img id="snarky-card" class="roaster-image-button" src="${ASSETS.snarkySelected}" alt="Snarky Friend roaster" onclick="selectVoice('friend')">
            <img id="parent-card" class="roaster-image-button" src="${ASSETS.parentDefault}" alt="Judgmental Parent roaster" onclick="selectVoice('parent')">
          </div>

          <form class="url-form landing-roast-form" action="/results" method="GET" id="roast-form">
            <input type="hidden" name="voice" id="voice-hidden" value="friend">
            <label class="sr-only" for="product-url">Product URL</label>
            <input id="product-url" name="url" type="url" placeholder="Paste your product URL..." required autocomplete="url">
            <button class="roast-button" type="submit">
              <img src="${ASSETS.roastBtn}" alt="Roast me">
            </button>
          </form>
        </div>

        <img class="character friend" src="${ASSETS.character}" alt="Snarky friend character">
      </section>

      <section class="stat-ribbon" aria-label="Stats">
        <article>
          <p class="stat-number">$18K</p>
          <p class="stat-copy">Average impulse spending</p>
        </article>
        <article>
          <p class="stat-number">82%</p>
          <p class="stat-copy">Regret after dumb buys</p>
        </article>
        <article>
          <p class="stat-number">5s</p>
          <p class="stat-copy">To get your roast back</p>
        </article>
      </section>
    </div>
  </div>

  <!-- Payment toast — shown after returning from Stripe -->
  <div id="payment-toast" style="display:none;position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);background:#111;border:1px solid rgba(255,255,255,0.15);color:#fff;padding:1rem 1.5rem;border-radius:0.75rem;font-weight:600;z-index:9999;text-align:center;min-width:220px;max-width:360px;box-shadow:0 8px 32px rgba(0,0,0,0.5)"></div>

  <script>
  // Image-swap voice selector — no CSS state, no glow, no delegation
  // Selected state is baked into the image itself (gold checkmark visible)
  var SNARKY_DEFAULT  = '${ASSETS.snarkyDefault}';
  var SNARKY_SELECTED = '${ASSETS.snarkySelected}';
  var PARENT_DEFAULT  = '${ASSETS.parentDefault}';
  var PARENT_SELECTED = '${ASSETS.parentSelected}';

  function selectVoice(voice) {
    var snarkyImg = document.getElementById('snarky-card');
    var parentImg = document.getElementById('parent-card');
    if (voice === 'friend') {
      snarkyImg.src = SNARKY_SELECTED;
      parentImg.src = PARENT_DEFAULT;
    } else {
      snarkyImg.src = SNARKY_DEFAULT;
      parentImg.src = PARENT_SELECTED;
    }
    var h = document.getElementById('voice-hidden');
    if (h) h.value = voice;
  }

  (function() {
    // Payment toast
    var params = new URLSearchParams(window.location.search);
    var payment = params.get('payment');
    var plan = params.get('plan');
    if (payment) {
      var toast = document.getElementById('payment-toast');
      if (toast) {
        var msgs = {
          'success:fivepack':   '🔥 5 roasts unlocked! Go get \u2019em.',
          'success:unlimited':  '🚀 Unlimited roasts activated. Never see that wall again.',
          'error':              '⚠️ Payment issue \u2014 contact support if credits weren\u2019t added.',
          'invalid':            '⚠️ Payment session expired. Try again.'
        };
        var key = payment + (plan ? ':' + plan : '');
        toast.textContent = msgs[key] || msgs[payment] || '✅ Payment processed.';
        toast.style.display = 'block';
        setTimeout(function() { toast.style.display = 'none'; }, 6000);
        var url = new URL(window.location.href);
        url.searchParams.delete('payment');
        url.searchParams.delete('plan');
        window.history.replaceState({}, '', url.toString());
      }
    }
  })();
  </script>`;

  res.send(layout.render('AI Product Roasts — Roast My Cart', body, req.user, 'landing'));
}

module.exports = { render };
