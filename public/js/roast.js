/**
 * Roast client — fetches roast, meme, and alternatives then renders results.
 * Loaded only on the results page.
 */
(function () {
  var page = document.querySelector('.results-page');
  if (!page) return;

  var url = page.dataset.url;
  var voice = page.dataset.voice || 'friend';
  if (!url) return;

  var loadingEl = document.getElementById('roast-loading');
  var errorEl = document.getElementById('roast-error');
  var contentEl = document.getElementById('roast-content');
  var errorMsg = document.getElementById('error-message');

  // Clear previous results state when page loads with new URL
  errorEl.style.display = 'none';
  contentEl.style.display = 'none';
  document.getElementById('product-card').style.display = 'none';
  document.getElementById('meme-section').style.display = 'none';
  document.getElementById('alternatives-section').style.display = 'none';
  document.getElementById('roast-output').innerHTML = '';
  document.getElementById('product-image').src = '';
  loadingEl.style.display = 'block';

  // ─── Rotating loading messages ─────────────────────────────────────────────
  var LOADING_MSGS = [
    'Consulting your mother\u2026',
    'Judging your life choices\u2026',
    'Finding receipts\u2026',
    'Calculating your regrets\u2026',
    'Summoning financial advisor\u2026',
    'Auditing your bank account\u2026',
    'Checking if therapy is cheaper\u2026',
    'Roasting on high heat\u2026',
    'Preparing the intervention\u2026',
    'Asking why. Just\u2026 why\u2026',
    'Running damage assessment\u2026',
    'Filing the emotional invoice\u2026',
  ];
  var loadingSubEl = loadingEl ? loadingEl.querySelector('.results-subtext') : null;
  var loadingMsgInterval = null;
  var loadingMsgIdx = 0;
  if (loadingSubEl) {
    loadingMsgInterval = setInterval(function () {
      loadingMsgIdx = (loadingMsgIdx + 1) % LOADING_MSGS.length;
      loadingSubEl.textContent = LOADING_MSGS[loadingMsgIdx];
    }, 1800);
  }

  fetchRoast(url, voice);

  function fetchRoast(productUrl, voiceChoice) {
    fetch('/api/roast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: productUrl, voice: voiceChoice }),
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.success) {
          // Usage gate responses — show appropriate overlay
          if (data.reason === 'signup_required') {
            if (loadingEl) loadingEl.style.display = 'none';
            if (typeof signupGateShow === 'function') signupGateShow();
            return;
          }
          if (data.reason === 'paywall') {
            if (loadingEl) loadingEl.style.display = 'none';
            if (typeof paywallShow === 'function') paywallShow();
            return;
          }
          showError(data.message || 'Something went wrong. Try a different URL.');
          return;
        }
        showRoast(data);
        // Non-blocking: kick off meme + alternatives in parallel
        fetchMeme(data.roast, data.product, data.character, data.roastToken);
        fetchAlternatives(data.product, data.roastToken);
        // Post-roast gates
        if (data.showSignupGate) {
          setTimeout(function () { showModal('signup'); }, 2000);
        } else if (data.showPaywall) {
          setTimeout(function () { showModal('paywall'); }, 2000);
        }
      })
      .catch(function () {
        showError('Network error. Check your connection and try again.');
      });
  }

  // ─── Modal ─────────────────────────────────────────────────────────────────

  function showModal(type) {
    var existing = document.getElementById('roast-modal');
    if (existing) existing.remove();

    // For paywall: reuse the inline overlay already on the page
    if (type === 'paywall') {
      if (typeof paywallShow === 'function') { paywallShow(); }
      return;
    }

    var content = '';
    if (type === 'signup') {
      content = [
        '<div class="modal-icon">\uD83D\uDD25</div>',
        '<h2 class="modal-title">That\u2019s your free roast!</h2>',
        '<p class="modal-body">Sign up for free \u2014 get <strong>2 roasts per week</strong> on the house.</p>',
        '<a href="/signup" class="modal-cta">Create Free Account</a>',
        '<a href="/signin" class="modal-secondary">Already have one? Sign in</a>',
        '<button class="modal-close" onclick="document.getElementById(\'roast-modal\').remove()">\u00D7 Dismiss</button>',
      ].join('');
    }

    var modal = document.createElement('div');
    modal.id = 'roast-modal';
    modal.className = 'roast-modal';
    modal.innerHTML = '<div class="modal-backdrop" onclick="document.getElementById(\'roast-modal\').remove()"></div><div class="modal-box">' + content + '</div>';
    document.body.appendChild(modal);
  }

  function stopLoadingMessages() {
    if (loadingMsgInterval) { clearInterval(loadingMsgInterval); loadingMsgInterval = null; }
  }

  function showError(message) {
    stopLoadingMessages();
    loadingEl.style.display = 'none';
    errorMsg.textContent = message;
    errorEl.style.display = 'block';
  }

  function showRoast(data) {
    stopLoadingMessages();
    loadingEl.style.display = 'none';

    // Product card
    if (data.product && data.product.name && data.product.name !== 'Unknown Product') {
      var card = document.getElementById('product-card');
      var img = document.getElementById('product-image');
      var name = document.getElementById('product-name');
      var price = document.getElementById('product-price');
      var store = document.getElementById('product-store');

      name.textContent = data.product.name;

      if (data.product.imageUrl) {
        // Force HTTPS to prevent mixed content warnings
        img.src = data.product.imageUrl.replace(/^http:\/\//i, 'https://');
        img.alt = data.product.name;
        img.style.display = 'block';
      }

      if (data.product.price) {
        price.textContent = data.product.price;
        price.style.display = 'inline';
      }

      if (data.product.sourceStore) {
        store.textContent = data.product.sourceStore;
        store.style.display = 'inline';
      }

      card.style.display = 'flex';
    }

    // Voice indicator
    var voiceIndicator = document.getElementById('voice-indicator');
    var emojiEl = voiceIndicator.querySelector('.voice-indicator-emoji');
    var nameEl = voiceIndicator.querySelector('.voice-indicator-name');

    if (data.voiceName) {
      var isParent = data.voiceName.toLowerCase().includes('parent');
      emojiEl.textContent = isParent ? '\uD83D\uDE24' : '\uD83D\uDE0F';
      nameEl.textContent = data.voiceName + ' says:';
    }

    // Roast text
    var roastEl = document.getElementById('roast-output');
    var paragraphs = data.roast.split('\n\n').filter(function (p) { return p.trim(); });
    roastEl.innerHTML = paragraphs.map(function (p) {
      return '<p>' + escapeHtml(p.trim()) + '</p>';
    }).join('');

    contentEl.style.display = 'block';

    // Show meme section in loading state
    var memeSection = document.getElementById('meme-section');
    if (memeSection) memeSection.style.display = 'block';
  }

  // ─── Meme (async polling) ──────────────────────────────────────────────────

  var memePollingTimer = null;
  var memePollAttempts = 0;
  var MEME_POLL_MAX = 45; // 45 × 3s = 135s max

  function fetchMeme(roastText, product, character, roastToken) {
    // Show meme section with spinner immediately
    var memeSection = document.getElementById('meme-section');
    if (memeSection) memeSection.style.display = 'block';
    setMemeLoadingState(true);

    if (!roastToken) {
      // User is not signed in — skip meme generation (requires auth)
      hideMemeSection();
      return;
    }

    fetch('/api/meme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roastText: roastText, product: product, character: character, roastToken: roastToken }),
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data.success || !data.taskId) {
          hideMemeSection();
          setupShare(null, roastText, product);
          return;
        }
        pollMemeStatus(data.taskId, roastText, product);
      })
      .catch(function () {
        hideMemeSection();
        setupShare(null, null, null);
      });
  }

  function pollMemeStatus(taskId, roastText, product) {
    memePollAttempts = 0;
    clearInterval(memePollingTimer);

    memePollingTimer = setInterval(function () {
      memePollAttempts++;

      if (memePollAttempts > MEME_POLL_MAX) {
        clearInterval(memePollingTimer);
        showMemeError('Meme timed out \u2014 the AI got distracted. Try refreshing.');
        setupShare(null, roastText, product);
        return;
      }

      fetch('/api/meme/status/' + encodeURIComponent(taskId))
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (!data.success) {
            clearInterval(memePollingTimer);
            showMemeError('Meme generation failed. The roast still stands.');
            setupShare(null, roastText, product);
            return;
          }
          if (data.status === 'done' && data.memeUrl) {
            clearInterval(memePollingTimer);
            showMeme(data.memeUrl, roastText, product);
          } else if (data.status === 'error') {
            clearInterval(memePollingTimer);
            showMemeError('Couldn\u2019t generate the meme this time. The roast still burns.');
            setupShare(null, roastText, product);
          }
          // status === 'pending' → keep polling
        })
        .catch(function () {
          // Network blip — keep polling, don't give up yet
        });
    }, 3000);
  }

  function setMemeLoadingState(isLoading) {
    var spinner = document.getElementById('meme-spinner');
    var loadingText = document.getElementById('meme-loading-text');
    if (spinner) spinner.style.display = isLoading ? 'inline-block' : 'none';
    if (loadingText) {
      loadingText.style.display = isLoading ? 'inline' : 'none';
      if (isLoading) loadingText.textContent = 'Generating your meme\u2026';
    }
  }

  function showMemeError(msg) {
    setMemeLoadingState(false);
    var loadingText = document.getElementById('meme-loading-text');
    if (loadingText) {
      loadingText.style.display = 'inline';
      loadingText.textContent = msg;
    }
  }

  function showMeme(memeUrl, roastText, product) {
    setMemeLoadingState(false);
    var memeContainer = document.getElementById('meme-container');
    var memeImage = document.getElementById('meme-image');
    var memeDownload = document.getElementById('meme-download');

    memeImage.src = memeUrl;
    memeImage.onload = function () {
      if (memeContainer) memeContainer.style.display = 'block';
      if (memeDownload) memeDownload.href = memeUrl;
      setupShare(memeUrl, roastText, product);
    };
    memeImage.onerror = function () {
      showMemeError('Meme image failed to load. The roast still stands.');
      setupShare(null, roastText, product);
    };
  }

  function hideMemeSection() {
    clearInterval(memePollingTimer);
    var memeSection = document.getElementById('meme-section');
    if (memeSection) memeSection.style.display = 'none';
  }

  // ─── Share ─────────────────────────────────────────────────────────────────

  function setupShare(memeUrl, roastText, product) {
    var shareSection = document.getElementById('share-section');
    if (!shareSection) return;

    var productName = (product && product.name) || 'this product';
    var pageUrl = window.location.href;

    // Twitter
    var tweetSnippet = (roastText || '').slice(0, 180);
    var tweet = '\uD83D\uDD25 "' + tweetSnippet + ((roastText || '').length > 180 ? '...' : '') + '"\n\nGet your cart roasted \uD83D\uDC47';
    var twitterBtn = document.getElementById('share-twitter');
    if (twitterBtn) {
      twitterBtn.href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(tweet) + '&url=' + encodeURIComponent(pageUrl);
    }

    // Facebook
    var facebookBtn = document.getElementById('share-facebook');
    if (facebookBtn) {
      facebookBtn.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pageUrl);
    }

    // Instagram — Web Share API on mobile, clipboard fallback on desktop
    var instagramBtn = document.getElementById('share-instagram');
    if (instagramBtn) {
      instagramBtn.addEventListener('click', function () {
        var target = memeUrl || pageUrl;
        if (navigator.share) {
          navigator.share({
            title: 'Roast My Cart \uD83D\uDD25',
            text: '\uD83D\uDD25 I got my ' + productName + ' purchase roasted!',
            url: target,
          }).catch(function () {});
        } else {
          copyText(target);
          instagramBtn.textContent = '\u2705 Copied for Instagram!';
          setTimeout(function () { instagramBtn.innerHTML = '&#x1F4F7; Instagram'; }, 2500);
        }
      });
    }

    // Copy link
    var copyBtn = document.getElementById('share-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyText(pageUrl);
        copyBtn.textContent = '\u2705 Copied!';
        setTimeout(function () { copyBtn.innerHTML = '&#x1F517; Copy Link'; }, 2000);
      });
    }

    shareSection.style.display = 'block';
  }

  function copyText(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(function () {});
    } else {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  // ─── Alternatives ──────────────────────────────────────────────────────────

  function fetchAlternatives(product, roastToken) {
    if (!product || !roastToken) return; // requires auth + roast token

    fetch('/api/alternatives', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: product, roastToken: roastToken }),
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data.success && data.alternatives && data.alternatives.length > 0) {
          showAlternatives(data.alternatives);
        }
      })
      .catch(function () {});
  }

  function showAlternatives(alternatives) {
    var section = document.getElementById('alternatives-section');
    var grid = document.getElementById('alternatives-grid');
    if (!section || !grid) return;

    grid.innerHTML = alternatives.map(function (alt) {
      var linkHtml = alt.affiliateLink
        ? '<div class="alt-card-footer"><a class="alt-buy-btn" href="' + escapeHtml(alt.affiliateLink) + '" target="_blank" rel="noopener sponsored">Shop Now</a></div>'
        : '';
      return [
        '<div class="alt-card">',
        '  <div class="alt-card-body">',
        '    <div class="alt-name">' + escapeHtml(alt.name) + '</div>',
        '    <div class="alt-price">' + escapeHtml(alt.price) + '</div>',
        '    <div class="alt-witty">' + escapeHtml(alt.wittyLine) + '</div>',
        '  </div>',
        linkHtml,
        '</div>',
      ].join('');
    }).join('');

    section.style.display = 'block';
  }

  // ─── Utils ─────────────────────────────────────────────────────────────────

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
})();
