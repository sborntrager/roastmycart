/**
 * Moderation routes.
 * Accessible to: moderator, admin, super_admin.
 * Moderators can review, flag, and remove roasts — but CANNOT access admin settings.
 *
 * GET  /mod               - moderator dashboard page
 * GET  /api/mod/roasts    - list recent roasts (with filter options)
 * POST /api/mod/roasts/:id/flag    - flag a roast for review
 * POST /api/mod/roasts/:id/remove  - remove a roast
 * POST /api/mod/roasts/:id/unflag  - clear flag
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

const MOD_ROLES = ['moderator', 'admin', 'super_admin'];

function requireMod(req, res, next) {
  if (!req.user || !MOD_ROLES.includes(req.user.role || 'user')) {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ success: false, message: 'Moderator access required' });
    }
    return res.redirect('/signin?redirect=/mod');
  }
  next();
}

// ── Page ──────────────────────────────────────────────────────────────────────
router.get('/mod', requireMod, (req, res) => {
  const isMod = req.user.role === 'moderator';
  res.send(renderModerationPage(req.user, isMod));
});

// ── API: List roasts ───────────────────────────────────────────────────────────
router.get('/api/mod/roasts', requireMod, async (req, res) => {
  try {
    const { filter, page = 1 } = req.query;
    const offset = (parseInt(page) - 1) * 50;
    let whereClause = '';
    if (filter === 'flagged') whereClause = 'WHERE rl.is_flagged = true AND rl.is_removed = false';
    else if (filter === 'removed') whereClause = 'WHERE rl.is_removed = true';
    else whereClause = 'WHERE rl.is_removed = false';

    const result = await pool.query(
      `SELECT rl.id, rl.product_url, rl.product_name, rl.roast_text, rl.voice,
              rl.is_flagged, rl.flagged_at, rl.is_removed, rl.removed_at, rl.created_at,
              u.email AS user_email
       FROM roast_logs rl
       LEFT JOIN users u ON u.id = rl.user_id
       ${whereClause}
       ORDER BY rl.created_at DESC
       LIMIT 50 OFFSET $1`,
      [offset]
    );
    res.json({ success: true, roasts: result.rows });
  } catch (err) {
    console.error('[Mod] List roasts failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load roasts: ' + err.message });
  }
});

// ── API: Flag a roast ─────────────────────────────────────────────────────────
router.post('/api/mod/roasts/:id/flag', requireMod, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await pool.query(
      'UPDATE roast_logs SET is_flagged = true, flagged_by = $1, flagged_at = NOW() WHERE id = $2',
      [req.user.id, id]
    );
    console.log(`[Mod] Roast ${id} flagged by ${req.user.email}`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── API: Remove a roast ───────────────────────────────────────────────────────
router.post('/api/mod/roasts/:id/remove', requireMod, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await pool.query(
      'UPDATE roast_logs SET is_removed = true, removed_by = $1, removed_at = NOW() WHERE id = $2',
      [req.user.id, id]
    );
    console.log(`[Mod] Roast ${id} removed by ${req.user.email}`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── API: Unflag a roast ───────────────────────────────────────────────────────
router.post('/api/mod/roasts/:id/unflag', requireMod, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await pool.query(
      'UPDATE roast_logs SET is_flagged = false, flagged_by = NULL, flagged_at = NULL WHERE id = $1',
      [id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Page renderer ─────────────────────────────────────────────────────────────
function renderModerationPage(user, isModerator) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Moderation — Roast My Cart</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; }
    .topbar { background: #1a1a1a; border-bottom: 1px solid #2a2a2a; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; }
    .topbar-title { font-size: 16px; font-weight: 600; }
    .topbar-right { display: flex; align-items: center; gap: 12px; }
    .user-info { font-size: 13px; color: #666; }
    .sign-out { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 6px 14px; font-size: 13px; cursor: pointer; }
    .sign-out:hover { border-color: #666; color: #e5e5e5; }
    .filters { background: #141414; border-bottom: 1px solid #2a2a2a; padding: 12px 28px; display: flex; gap: 8px; }
    .filter-btn { background: none; border: 1px solid #333; border-radius: 6px; color: #777; padding: 6px 14px; font-size: 13px; cursor: pointer; transition: all 0.15s; }
    .filter-btn:hover { color: #ccc; border-color: #555; }
    .filter-btn.active { color: #e5e5e5; border-color: #e5e5e5; background: #1a1a1a; }
    .main { max-width: 900px; margin: 32px auto; padding: 0 20px; }
    h2 { font-size: 18px; margin-bottom: 6px; }
    .desc { color: #888; font-size: 14px; margin-bottom: 24px; }
    .empty { color: #555; font-size: 14px; padding: 40px 0; text-align: center; }
    .roast-card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 18px; margin-bottom: 12px; }
    .roast-card.flagged { border-color: #f59e0b44; }
    .roast-card.removed { opacity: 0.5; border-style: dashed; }
    .roast-header { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 10px; }
    .roast-product { font-size: 13px; font-weight: 600; color: #ccc; flex: 1; }
    .roast-url { font-size: 11px; color: #555; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 400px; }
    .roast-meta { font-size: 11px; color: #555; white-space: nowrap; }
    .roast-text { font-size: 14px; color: #aaa; line-height: 1.6; margin-bottom: 12px; border-left: 3px solid #333; padding-left: 12px; }
    .roast-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .flag-badge { font-size: 11px; color: #f59e0b; border: 1px solid #f59e0b44; border-radius: 4px; padding: 2px 8px; }
    .removed-badge { font-size: 11px; color: #f87171; border: 1px solid #f8717144; border-radius: 4px; padding: 2px 8px; }
    .action-btn { padding: 5px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; transition: all 0.15s; border: 1px solid #333; background: none; color: #aaa; }
    .action-btn:hover { border-color: #666; color: #e5e5e5; }
    .action-btn.danger { border-color: #6b1a1a; color: #f87171; }
    .action-btn.danger:hover { background: #3f1010; }
    .action-btn.warn { border-color: #78350f; color: #f59e0b; }
    .action-btn.warn:hover { background: #451a03; }
    .result-msg { font-size: 12px; margin-left: 4px; }
    .result-msg.ok { color: #4ade80; }
    .result-msg.err { color: #f87171; }
    .loading { text-align: center; color: #555; padding: 40px 0; }
  </style>
</head>
<body>
  <div class="topbar">
    <div style="display:flex;align-items:center;gap:16px;">
      <span class="topbar-title">🛡️ Moderation</span>
      ${!isModerator ? '<a href="/admin" style="color:#888;font-size:13px;text-decoration:none;border:1px solid #333;border-radius:6px;padding:6px 14px;">← Admin Panel</a>' : ''}
    </div>
    <div class="topbar-right">
      <span class="user-info">${user.email}</span>
      <button class="sign-out" onclick="signOut()">Sign out</button>
    </div>
  </div>

  <div class="filters">
    <button class="filter-btn active" id="filter-active" onclick="setFilter('active')">Active</button>
    <button class="filter-btn" id="filter-flagged" onclick="setFilter('flagged')">⚑ Flagged</button>
    <button class="filter-btn" id="filter-removed" onclick="setFilter('removed')">Removed</button>
  </div>

  <div class="main">
    <h2>Content Review</h2>
    <p class="desc">Review and moderate generated roasts. Flagging marks for review; removing hides from all users.</p>
    <div id="roast-list"><p class="loading">Loading…</p></div>
  </div>

  <script>
    let currentFilter = 'active';

    function setFilter(f) {
      currentFilter = f;
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('filter-' + f).classList.add('active');
      loadRoasts();
    }

    async function loadRoasts() {
      const el = document.getElementById('roast-list');
      el.innerHTML = '<p class="loading">Loading…</p>';
      try {
        const r = await fetch('/api/mod/roasts?filter=' + currentFilter);
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        renderRoasts(data.roasts);
      } catch (e) {
        el.innerHTML = '<p class="empty" style="color:#f87171">Failed to load: ' + e.message + '</p>';
      }
    }

    function renderRoasts(roasts) {
      const el = document.getElementById('roast-list');
      if (!roasts.length) {
        el.innerHTML = '<p class="empty">No roasts in this view.</p>';
        return;
      }
      el.innerHTML = roasts.map(r => {
        const date = new Date(r.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const flagBadge = r.is_flagged ? '<span class="flag-badge">⚑ Flagged</span>' : '';
        const removedBadge = r.is_removed ? '<span class="removed-badge">Removed</span>' : '';
        const user = r.user_email || 'Anonymous';
        const cardClass = r.is_removed ? 'roast-card removed' : r.is_flagged ? 'roast-card flagged' : 'roast-card';
        const actions = r.is_removed ? '' : \`
          \${!r.is_flagged ? \`<button class="action-btn warn" onclick="flagRoast(\${r.id}, this)">⚑ Flag</button>\` : \`<button class="action-btn" onclick="unflagRoast(\${r.id}, this)">Clear Flag</button>\`}
          <button class="action-btn danger" onclick="removeRoast(\${r.id}, this)">Remove</button>
        \`;
        return \`<div class="roast-card \${r.is_removed ? 'removed' : r.is_flagged ? 'flagged' : ''}" id="roast-\${r.id}">
          <div class="roast-header">
            <div style="flex:1">
              <div class="roast-product">\${escHtml(r.product_name || 'Unknown Product')}</div>
              <div class="roast-url">\${escHtml(r.product_url)}</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
              <span class="roast-meta">\${date} · \${escHtml(user)}</span>
              <div style="display:flex;gap:4px;">\${flagBadge}\${removedBadge}</div>
            </div>
          </div>
          <div class="roast-text">\${escHtml(r.roast_text)}</div>
          <div class="roast-actions">
            \${actions}
            <span class="result-msg" id="msg-\${r.id}"></span>
          </div>
        </div>\`;
      }).join('');
    }

    function escHtml(str) {
      return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    async function flagRoast(id, btn) {
      await modAction('/api/mod/roasts/' + id + '/flag', id, btn, 'Flagged ✓');
    }
    async function unflagRoast(id, btn) {
      await modAction('/api/mod/roasts/' + id + '/unflag', id, btn, 'Unflagged ✓');
    }
    async function removeRoast(id, btn) {
      if (!confirm('Remove this roast? It will be hidden from all users.')) return;
      await modAction('/api/mod/roasts/' + id + '/remove', id, btn, 'Removed ✓');
    }

    async function modAction(url, id, btn, successMsg) {
      const msgEl = document.getElementById('msg-' + id);
      if (btn) btn.disabled = true;
      try {
        const r = await fetch(url, { method: 'POST' });
        const data = await r.json();
        if (data.success) {
          if (msgEl) { msgEl.className = 'result-msg ok'; msgEl.textContent = successMsg; }
          setTimeout(() => loadRoasts(), 1000);
        } else {
          if (msgEl) { msgEl.className = 'result-msg err'; msgEl.textContent = data.message || 'Failed'; }
          if (btn) btn.disabled = false;
        }
      } catch {
        if (msgEl) { msgEl.className = 'result-msg err'; msgEl.textContent = 'Network error'; }
        if (btn) btn.disabled = false;
      }
    }

    async function signOut() {
      await fetch('/api/auth/signout', { method: 'POST' }).catch(() => {});
      window.location.href = '/';
    }

    loadRoasts();
  </script>
</body>
</html>`;
}

module.exports = router;
