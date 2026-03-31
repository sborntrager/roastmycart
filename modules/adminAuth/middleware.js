/**
 * Admin auth middleware (role-based).
 * Replaces the old password-based admin_session cookie check.
 * Admin access now requires user to be signed in with role 'admin' or 'super_admin'.
 *
 * NOTE: loadSession must run before these middlewares (registered in server.js).
 */

const ADMIN_ROLES = ['admin', 'super_admin'];
const SUPER_ADMIN_ROLES = ['super_admin'];

/**
 * requireAdmin — allows admin + super_admin.
 * Redirects page requests to /signin, returns 401 JSON for API requests.
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Admin authentication required' });
    }
    return res.redirect('/signin?redirect=' + encodeURIComponent(req.originalUrl));
  }

  const role = req.user.role || 'user';
  if (!ADMIN_ROLES.includes(role)) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    return res.redirect('/signin?redirect=' + encodeURIComponent(req.originalUrl));
  }

  next();
}

/**
 * requireSuperAdmin — allows only super_admin.
 */
function requireSuperAdmin(req, res, next) {
  if (!req.user) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    return res.redirect('/signin?redirect=' + encodeURIComponent(req.originalUrl));
  }

  const role = req.user.role || 'user';
  if (!SUPER_ADMIN_ROLES.includes(role)) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'Super admin access required' });
    }
    return res.status(403).send('Access denied');
  }

  next();
}

module.exports = { requireAdmin, requireSuperAdmin };
