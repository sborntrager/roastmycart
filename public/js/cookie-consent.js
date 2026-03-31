/**
 * Cookie Consent Banner
 * Shows a non-blocking banner on first visit; dismissed via "Got it" button.
 * Persists dismissal using localStorage key rmc_cookie_consent_v1.
 */
(function () {
  var CONSENT_KEY = 'rmc_cookie_consent_v1';

  function readCookie(name) {
    var cookies = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < cookies.length; i++) {
      var entry = cookies[i].trim();
      if (entry.indexOf(name + '=') === 0) {
        return entry.slice(name.length + 1);
      }
    }
    return null;
  }

  function isConsented() {
    try {
      if (localStorage.getItem(CONSENT_KEY) === '1') {
        return true;
      }
    } catch (e) {
      // localStorage blocked (private mode / browser restriction)
    }
    // Fallback for browsers where we had to persist consent in a cookie.
    return readCookie(CONSENT_KEY) === '1';
  }

  function setConsented() {
    try {
      localStorage.setItem(CONSENT_KEY, '1');
    } catch (e) {
      // fallback: set a cookie if localStorage is unavailable
      var d = new Date();
      d.setFullYear(d.getFullYear() + 1);
      document.cookie = CONSENT_KEY + '=1; expires=' + d.toUTCString() + '; path=/; SameSite=Lax';
    }
  }

  function hideBanner() {
    var banner = document.getElementById('cookie-banner');
    if (banner) banner.style.display = 'none';
  }

  function showBannerIfNeeded() {
    if (isConsented()) return;
    var banner = document.getElementById('cookie-banner');
    if (banner) banner.style.display = 'flex';
  }

  // Expose accept handler used by the "Got it" button onclick
  window.cookieConsentAccept = function () {
    setConsented();
    hideBanner();
  };

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showBannerIfNeeded);
  } else {
    showBannerIfNeeded();
  }
})();
