/**
 * Admin page routes.
 * In: browser request with session cookie → Out: admin HTML pages
 * Admin access requires role 'admin' or 'super_admin'.
 * NOTE: loadSession runs globally in server.js before these routes.
 */
const express = require('express');
const router = express.Router();
const { renderLogin, renderDashboard } = require('./page');

const ADMIN_ROLES = ['admin', 'super_admin'];

router.get('/login', (req, res) => {
  // If already signed in as admin, go straight to dashboard
  if (req.user && ADMIN_ROLES.includes(req.user.role)) {
    return res.redirect('/admin');
  }
  // Otherwise show the new role-based login page
  res.send(renderLogin());
});

router.get('/', (req, res) => {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role || 'user')) {
    return res.redirect('/signin?redirect=/admin');
  }
  const tab = typeof req.query.tab === 'string' ? req.query.tab.trim().toLowerCase() : null;
  res.send(renderDashboard(tab, req.user));
});

module.exports = router;
