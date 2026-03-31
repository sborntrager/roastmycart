/**
 * Maintenance mode — simple in-memory toggle.
 * Persists for the lifetime of the Node.js process.
 * When enabled, all non-admin routes redirect to the maintenance page.
 */

let maintenanceEnabled = false;

function isMaintenanceEnabled() {
  return maintenanceEnabled;
}

function setMaintenance(enabled) {
  maintenanceEnabled = Boolean(enabled);
  console.log('[Maintenance] Mode', maintenanceEnabled ? 'ENABLED' : 'DISABLED');
}

/**
 * Express middleware — redirects all non-admin routes to /maintenance when enabled.
 * Admin panel (/admin) remains accessible so the toggle can be turned off.
 */
function maintenanceMiddleware(req, res, next) {
  if (!maintenanceEnabled) return next();

  // Let admin routes, health check, and the maintenance page itself through
  const allowed = ['/admin', '/health', '/maintenance', '/api/admin'];
  if (allowed.some(prefix => req.path === prefix || req.path.startsWith(prefix + '/'))) {
    return next();
  }

  // Everything else → maintenance page
  res.redirect(302, '/maintenance');
}

module.exports = { isMaintenanceEnabled, setMaintenance, maintenanceMiddleware };
