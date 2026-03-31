/**
 * Admin affiliate management page routes.
 * In: browser request with session cookie → Out: affiliate management HTML page
 * Requires admin or super_admin role.
 */
const express = require('express');
const router = express.Router();
const { renderAffiliatePage } = require('./page');

const ADMIN_ROLES = ['admin', 'super_admin'];

router.get('/affiliates', (req, res) => {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role || 'user')) {
    return res.redirect('/signin?redirect=/admin/affiliates');
  }
  res.send(renderAffiliatePage());
});

module.exports = router;
