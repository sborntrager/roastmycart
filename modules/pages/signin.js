/**
 * Sign-in page.
 * In: request → Out: rendered sign-in form
 */
const layout = require('./layout');

function render(req, res) {
  // Safe redirect: only allow same-origin paths
  const redirect = req.query.redirect || '';
  const safeRedirect = redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '';

  if (req.user) {
    return res.redirect(safeRedirect || '/');
  }

  const redirectInput = safeRedirect
    ? `<input type="hidden" id="redirect-url" value="${safeRedirect.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`
    : '<input type="hidden" id="redirect-url" value="">';

  const body = `
  <section class="auth-page">
    <div class="auth-card">
      <h1>Welcome back</h1>
      <p class="auth-subtitle">Sign in to keep roasting checkouts</p>

      <div class="auth-error" id="auth-error" style="display:none;"></div>

      <form id="signin-form" class="auth-form">
        ${redirectInput}
        <div class="form-group">
          <label for="email">Email</label>
          <input type="email" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" name="password" placeholder="Your password" required autocomplete="current-password" minlength="6">
        </div>
        <button type="submit" class="roast-btn auth-submit" id="submit-btn">Sign In</button>
      </form>

      <p class="auth-switch">Don't have an account? <a href="/signup">Sign up</a></p>
    </div>
  </section>`;

  res.send(layout.render('Sign In', body, req.user, 'signin'));
}

module.exports = { render };
