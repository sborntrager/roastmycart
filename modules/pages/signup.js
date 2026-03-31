/**
 * Sign-up page.
 * In: request → Out: rendered sign-up form
 */
const layout = require('./layout');

function render(req, res) {
  if (req.user) return res.redirect('/');

  const body = `
  <section class="auth-page">
    <div class="auth-card">
      <h1>Create your account</h1>
      <p class="auth-subtitle">Start roasting checkouts and converting more customers</p>

      <div class="auth-error" id="auth-error" style="display:none;"></div>

      <form id="signup-form" class="auth-form">
        <div class="form-group">
          <label for="email">Email</label>
          <input type="email" id="email" name="email" placeholder="you@example.com" required autocomplete="email">
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" name="password" placeholder="At least 6 characters" required autocomplete="new-password" minlength="6">
        </div>
        <button type="submit" class="roast-btn auth-submit" id="submit-btn">Create Account</button>
      </form>

      <p class="auth-switch">Already have an account? <a href="/signin">Sign in</a></p>
    </div>
  </section>`;

  res.send(layout.render('Sign Up', body, req.user, 'signup'));
}

module.exports = { render };
