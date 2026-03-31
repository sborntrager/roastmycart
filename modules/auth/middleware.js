/**
 * Auth middleware.
 * In: request with session cookie → Out: req.user populated (or null)
 */
const { findSession } = require('./queries');

async function loadSession(req, res, next) {
  const token = req.cookies?.session_token;
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const session = await findSession(token);
    req.user = session ? { id: session.user_id, email: session.email, role: session.role || 'user', plan: session.plan || 'free' } : null;
  } catch {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    // Use originalUrl (preserves full path even inside sub-routers) to decide JSON vs redirect
    if ((req.originalUrl || req.path).startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Sign in required' });
    }
    return res.redirect('/signin');
  }
  next();
}

/**
 * requireRole(roles) — gate a route behind one or more roles.
 * @param {string|string[]} roles - required role(s). Super admin always passes.
 */
function requireRole(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  // super_admin has god mode — always included
  if (!allowed.includes('super_admin')) allowed.push('super_admin');

  return function (req, res, next) {
    const routeKey = req.originalUrl || req.path || '';
    const isApi = routeKey.startsWith('/api/');

    if (!req.user) {
      if (isApi) {
        return res.status(401).json({ success: false, message: 'Sign in required' });
      }
      return res.redirect('/signin?redirect=' + encodeURIComponent(req.originalUrl));
    }

    const userRole = req.user.role || 'user';
    if (!allowed.includes(userRole)) {
      if (isApi) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      return res.status(403).send('Access denied');
    }

    next();
  };
}

module.exports = { loadSession, requireAuth, requireRole };
