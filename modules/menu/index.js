/**
 * Menu module — self-contained nav renderer.
 * In: user session state + current page → Out: nav HTML string
 *
 * Adapts for:
 *   - Logged-in: shows user email + sign out
 *   - Logged-out: shows sign in button
 *   - Highlights current page in nav
 */

function render(user, currentPage) {
  const isActive = (page) => currentPage === page ? 'nav-link active' : 'nav-link';

  const rightSide = user
    ? `<div class="nav-user">
         <a href="/account" class="nav-btn nav-btn-ghost">Account</a>
         <button class="nav-btn nav-btn-ghost" onclick="signOut()">Sign Out</button>
       </div>`
    : `<div class="nav-actions">
         <a href="/signin" class="${isActive('signin')} nav-btn nav-btn-ghost">Sign In</a>
         <a href="/signup" class="${isActive('signup')} nav-btn nav-btn-primary">Get Started</a>
       </div>`;

  return `<nav>
    <a href="/" class="logo">
      <div class="logo-icon">&#x1F525;</div>
      Roast My Cart
    </a>
    ${rightSide}
  </nav>`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { render };
