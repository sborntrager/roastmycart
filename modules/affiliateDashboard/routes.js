/**
 * Affiliate Partner Dashboard.
 * Accessible ONLY to users with role 'affiliate_partner'.
 * Shows ONLY their own affiliate performance — no other data.
 *
 * GET  /affiliate-dashboard  - affiliate dashboard page
 * GET  /api/affiliate/me     - their affiliate partner data + stats
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

function requireAffiliate(req, res, next) {
  if (!req.user) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Sign in required' });
    }
    return res.redirect('/signin?redirect=/affiliate-dashboard');
  }
  // admin/super_admin can also view it (for testing/debugging)
  const allowed = ['affiliate_partner', 'admin', 'super_admin'];
  if (!allowed.includes(req.user.role || 'user')) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'Affiliate access only' });
    }
    return res.redirect('/');
  }
  next();
}

// ── Page ──────────────────────────────────────────────────────────────────────
router.get('/affiliate-dashboard', requireAffiliate, (req, res) => {
  res.send(renderAffiliatePage(req.user));
});

// ── API: Get affiliate stats ───────────────────────────────────────────────────
router.get('/api/affiliate/me', requireAffiliate, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user's affiliate_partner_id
    const userResult = await pool.query(
      'SELECT affiliate_partner_id FROM users WHERE id = $1',
      [userId]
    );
    const affiliatePartnerId = userResult.rows[0]?.affiliate_partner_id;

    if (!affiliatePartnerId) {
      return res.json({
        success: true,
        partner: null,
        message: 'No affiliate partner linked to your account. Contact an admin to set this up.'
      });
    }

    // Get partner info
    const partnerResult = await pool.query(
      `SELECT id, network_name, url_pattern, is_active, created_at
       FROM affiliate_partners WHERE id = $1`,
      [affiliatePartnerId]
    );
    const partner = partnerResult.rows[0];
    if (!partner) {
      return res.json({ success: true, partner: null, message: 'Affiliate partner record not found.' });
    }

    // Roast volume stats (how many roasts have been generated — approximation of reach)
    const statsResult = await pool.query(
      `SELECT
         COUNT(*) AS total_roasts,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') AS roasts_last_7d,
         COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS roasts_last_30d
       FROM roast_logs
       WHERE is_removed = false`
    );
    const stats = statsResult.rows[0];

    res.json({
      success: true,
      partner: {
        id: partner.id,
        network_name: partner.network_name,
        url_pattern: partner.url_pattern,
        is_active: partner.is_active,
        member_since: partner.created_at,
      },
      stats: {
        // Platform-wide roast volume (affiliate links appear in all roast results)
        platform_roasts_total: parseInt(stats.total_roasts),
        platform_roasts_7d: parseInt(stats.roasts_last_7d),
        platform_roasts_30d: parseInt(stats.roasts_last_30d),
      },
      note: 'Click-level tracking requires a tracking pixel or redirect integration with your affiliate network.'
    });
  } catch (err) {
    console.error('[AffiliateDashboard] Stats error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load stats: ' + err.message });
  }
});

// ── Page renderer ─────────────────────────────────────────────────────────────
function renderAffiliatePage(user) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Affiliate Dashboard — Roast My Cart</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; }
    .topbar { background: #1a1a1a; border-bottom: 1px solid #2a2a2a; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; }
    .topbar-title { font-size: 16px; font-weight: 600; }
    .topbar-right { display: flex; align-items: center; gap: 12px; }
    .user-info { font-size: 13px; color: #666; }
    .sign-out { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 6px 14px; font-size: 13px; cursor: pointer; }
    .sign-out:hover { border-color: #666; color: #e5e5e5; }
    .main { max-width: 700px; margin: 40px auto; padding: 0 20px; }
    h2 { font-size: 22px; margin-bottom: 6px; }
    .desc { color: #888; font-size: 14px; margin-bottom: 32px; }
    .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px; }
    .stat-card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 20px; }
    .stat-label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px; }
    .stat-value { font-size: 28px; font-weight: 700; color: #38bdf8; }
    .partner-card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 24px; margin-bottom: 20px; }
    .partner-card h3 { font-size: 15px; color: #ccc; margin-bottom: 16px; }
    .field-row { display: flex; gap: 12px; margin-bottom: 12px; align-items: center; }
    .field-label { font-size: 12px; color: #666; width: 100px; flex-shrink: 0; }
    .field-value { font-size: 13px; color: #aaa; font-family: monospace; overflow: hidden; text-overflow: ellipsis; }
    .status-badge { font-size: 11px; padding: 2px 8px; border-radius: 4px; }
    .status-active { background: #1c2a1c; color: #4ade80; border: 1px solid #2a4a2a; }
    .status-inactive { background: #1f1f1f; color: #666; border: 1px solid #333; }
    .note-box { background: #141414; border: 1px solid #2a2a2a; border-radius: 8px; padding: 16px; margin-top: 20px; }
    .note-box p { font-size: 13px; color: #666; line-height: 1.6; }
    .no-partner { text-align: center; padding: 60px 20px; }
    .no-partner h3 { font-size: 18px; color: #888; margin-bottom: 12px; }
    .no-partner p { font-size: 14px; color: #555; line-height: 1.6; }
    .empty { color: #555; font-size: 14px; }
  </style>
</head>
<body>
  <div class="topbar">
    <span class="topbar-title">🔗 Affiliate Dashboard</span>
    <div class="topbar-right">
      <span class="user-info">${user.email}</span>
      <button class="sign-out" onclick="signOut()">Sign out</button>
    </div>
  </div>

  <div class="main">
    <h2>Your Affiliate Performance</h2>
    <p class="desc">Your affiliate link reach on Roast My Cart. Links appear in the "Alternatives" section of every roast result when matching products are detected.</p>

    <div id="dashboard-content"><p class="empty">Loading…</p></div>
  </div>

  <script>
    async function loadDashboard() {
      const el = document.getElementById('dashboard-content');
      try {
        const r = await fetch('/api/affiliate/me');
        const data = await r.json();
        if (!data.success) throw new Error(data.message);

        if (!data.partner) {
          el.innerHTML = \`<div class="no-partner">
            <h3>No Affiliate Partner Linked</h3>
            <p>\${escHtml(data.message || 'Contact an admin to link your affiliate partner account.')}</p>
          </div>\`;
          return;
        }

        const p = data.partner;
        const s = data.stats;
        const status = p.is_active
          ? '<span class="status-badge status-active">Active</span>'
          : '<span class="status-badge status-inactive">Inactive</span>';
        const since = new Date(p.member_since).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

        el.innerHTML = \`
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-label">Platform Roasts (30d)</div>
              <div class="stat-value">\${s.platform_roasts_30d.toLocaleString()}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Platform Roasts (7d)</div>
              <div class="stat-value">\${s.platform_roasts_7d.toLocaleString()}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">All Time Roasts</div>
              <div class="stat-value">\${s.platform_roasts_total.toLocaleString()}</div>
            </div>
          </div>

          <div class="partner-card">
            <h3>Your Partner Profile</h3>
            <div class="field-row">
              <span class="field-label">Network</span>
              <span class="field-value">\${escHtml(p.network_name)}</span>
            </div>
            <div class="field-row">
              <span class="field-label">URL Pattern</span>
              <span class="field-value">\${escHtml(p.url_pattern)}</span>
            </div>
            <div class="field-row">
              <span class="field-label">Status</span>
              \${status}
            </div>
            <div class="field-row">
              <span class="field-label">Member Since</span>
              <span class="field-value">\${since}</span>
            </div>
          </div>

          <div class="note-box">
            <p>📊 <strong style="color:#888;">Click Tracking:</strong> Platform roast counts show your potential reach (every roast generates an alternatives section where your links appear). For click-level analytics (impressions, CTR, conversions), integrate a tracking pixel or redirect via your affiliate network's dashboard.</p>
            \${data.note ? '<p style="margin-top:10px;">' + escHtml(data.note) + '</p>' : ''}
          </div>
        \`;
      } catch (e) {
        el.innerHTML = '<p style="color:#f87171;font-size:14px;">Failed to load dashboard: ' + e.message + '</p>';
      }
    }

    function escHtml(str) {
      return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    async function signOut() {
      await fetch('/api/auth/signout', { method: 'POST' }).catch(() => {});
      window.location.href = '/';
    }

    loadDashboard();
  </script>
</body>
</html>`;
}

module.exports = router;
