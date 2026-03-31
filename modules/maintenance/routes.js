/**
 * Maintenance mode API + page routes.
 * GET  /api/admin/maintenance        → { success: true, enabled: boolean }
 * POST /api/admin/maintenance        → { success: true, enabled: boolean }  body: { enabled: boolean }
 * GET  /maintenance                  → maintenance HTML page
 */
const express = require('express');
const router = express.Router();
const { isMaintenanceEnabled, setMaintenance } = require('./index');

// ── Admin auth guard (role-based) ─────────────────────────────────────────
const ADMIN_ROLES = ['admin', 'super_admin'];
function requireAdmin(req, res, next) {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role || 'user')) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  next();
}

// GET /api/admin/maintenance — check current status
router.get('/api/admin/maintenance', requireAdmin, (req, res) => {
  res.json({ success: true, enabled: isMaintenanceEnabled() });
});

// POST /api/admin/maintenance — toggle maintenance mode
router.post('/api/admin/maintenance', requireAdmin, (req, res) => {
  const { enabled } = req.body;
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ success: false, message: '"enabled" must be a boolean' });
  }
  setMaintenance(enabled);
  res.json({ success: true, enabled: isMaintenanceEnabled() });
});

// GET /maintenance — maintenance page (accessible even when maintenance is on)
router.get('/maintenance', (req, res) => {
  res.send(renderMaintenancePage());
});

function renderMaintenancePage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Back Soon — Roast My Cart</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0a0a0a;
      color: #e5e5e5;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2rem;
    }
    .card {
      max-width: 480px;
      width: 100%;
    }
    .flame {
      font-size: 4rem;
      line-height: 1;
      margin-bottom: 1.5rem;
      animation: flicker 2s ease-in-out infinite alternate;
    }
    @keyframes flicker {
      0%   { filter: drop-shadow(0 0 8px rgba(255, 107, 53, 0.8)); }
      100% { filter: drop-shadow(0 0 24px rgba(255, 215, 0, 0.9)); }
    }
    h1 {
      font-size: 2rem;
      font-weight: 700;
      margin-bottom: 0.75rem;
      background: linear-gradient(135deg, #FF6B35, #FFD700);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    p {
      font-size: 1.1rem;
      color: #aaa;
      line-height: 1.6;
      margin-bottom: 0.5rem;
    }
    .eta {
      font-size: 0.9rem;
      color: #666;
      margin-top: 1.5rem;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="flame">🔥</div>
    <h1>Tuning Things Up</h1>
    <p>We're doing some quick upgrades under the hood.</p>
    <p>Everything will be back by <strong>5am</strong>.</p>
    <p class="eta">Check back shortly — roasts incoming.</p>
  </div>
</body>
</html>`;
}

module.exports = router;
