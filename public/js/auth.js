/**
 * Client-side auth interactions.
 * Handles sign-up, sign-in, and sign-out form submissions.
 */
(function () {
  'use strict';

  // Sign-up form
  var signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', function (e) {
      e.preventDefault();
      submitAuth('/api/auth/signup', signupForm);
    });
  }

  // Sign-in form
  var signinForm = document.getElementById('signin-form');
  if (signinForm) {
    signinForm.addEventListener('submit', function (e) {
      e.preventDefault();
      submitAuth('/api/auth/signin', signinForm);
    });
  }

  function submitAuth(url, form) {
    var btn = form.querySelector('#submit-btn');
    var errorEl = document.getElementById('auth-error');
    var originalText = btn.textContent;

    btn.disabled = true;
    btn.textContent = 'Loading...';
    if (errorEl) errorEl.style.display = 'none';

    var email = form.querySelector('#email').value.trim();
    var password = form.querySelector('#password').value;

    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    })
      .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
      .then(function (result) {
        if (result.ok && result.data.success) {
          // Check for redirect URL (e.g., admin panel redirect after role-based login)
          var redirectInput = form.querySelector('#redirect-url');
          var redirectUrl = redirectInput ? redirectInput.value : '';
          window.location.href = (redirectUrl && redirectUrl.startsWith('/')) ? redirectUrl : '/';
        } else {
          showError(errorEl, result.data.message || 'Something went wrong');
          btn.disabled = false;
          btn.textContent = originalText;
        }
      })
      .catch(function () {
        showError(errorEl, 'Network error. Please try again.');
        btn.disabled = false;
        btn.textContent = originalText;
      });
  }

  function showError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.style.display = 'block';
  }
})();

// Global sign-out function (called by menu)
function signOut() {
  fetch('/api/auth/signout', { method: 'POST' })
    .then(function () { window.location.href = '/'; })
    .catch(function () { window.location.href = '/'; });
}
