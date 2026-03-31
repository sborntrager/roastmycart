/**
 * Admin user management routes.
 *
 * GET    /api/admin/users             - list users (optional ?search=email)
 * DELETE /api/admin/users/:id         - delete user account
 * POST   /api/admin/users/:id/credits - grant roast credits to user
 */
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

const ADMIN_ROLES = ['admin', 'super_admin'];
const SUPER_ADMIN_ROLES = ['super_admin'];

const VALID_ROLES = ['super_admin', 'admin', 'moderator', 'affiliate_partner', 'tester', 'user'];

function requireAdmin(req, res, next) {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role || 'user')) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || !SUPER_ADMIN_ROLES.includes(req.user.role || 'user')) {
    return res.status(403).json({ success: false, message: 'Super admin access required' });
  }
  next();
}

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get('/', requireAdmin, async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    let query;
    let params = [];

    if (search) {
      query = `
        SELECT u.id, u.email, u.plan, u.roast_credits, u.week_roast_count,
               u.role, u.created_at,
               (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id) AS payment_count
        FROM users u
        WHERE LOWER(u.email) LIKE LOWER($1)
        ORDER BY u.created_at DESC
        LIMIT 100
      `;
      params = [`%${search}%`];
    } else {
      query = `
        SELECT u.id, u.email, u.plan, u.roast_credits, u.week_roast_count,
               u.role, u.created_at,
               (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id) AS payment_count
        FROM users u
        ORDER BY u.created_at DESC
        LIMIT 100
      `;
    }

    const result = await pool.query(query, params);
    res.json({ success: true, users: result.rows });
  } catch (err) {
    console.error('[Admin Users] List failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load users: ' + err.message });
  }
});

// ── DELETE /api/admin/users/:id ───────────────────────────────────────────────
router.delete('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    // Block self-delete
    if (req.user.id === userId) {
      return res.status(403).json({ success: false, message: 'Cannot delete your own account' });
    }

    const check = await pool.query('SELECT email, role FROM users WHERE id = $1', [userId]);
    if (!check.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Block deletion of super_admin accounts, with explicit last-super-admin message
    if (check.rows[0].role === 'super_admin') {
      const saCount = await pool.query(
        "SELECT COUNT(*) AS cnt FROM users WHERE role = 'super_admin'"
      );
      if (parseInt(saCount.rows[0].cnt, 10) <= 1) {
        return res.status(403).json({ success: false, message: 'Cannot delete the last super_admin account' });
      }
      return res.status(403).json({ success: false, message: 'Cannot delete a super_admin account' });
    }

    await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    console.log('[Admin Users] Deleted user', userId, check.rows[0].email);
    res.json({ success: true, message: 'User deleted' });
  } catch (err) {
    console.error('[Admin Users] Delete failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete user: ' + err.message });
  }
});

// ── POST /api/admin/users/:id/credits ─────────────────────────────────────────
router.post('/:id/credits', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const credits = parseInt(req.body.credits, 10);

    if (!userId || isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    if (!credits || isNaN(credits) || credits < 1 || credits > 1000) {
      return res.status(400).json({ success: false, message: 'Credits must be between 1 and 1000' });
    }

    // Add credits and upgrade free users to fivepack plan
    const result = await pool.query(
      `UPDATE users
       SET roast_credits = roast_credits + $1,
           plan = CASE WHEN plan = 'free' THEN 'fivepack' ELSE plan END
       WHERE id = $2
       RETURNING id, email, roast_credits, plan`,
      [credits, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const updated = result.rows[0];
    console.log('[Admin Users] Granted', credits, 'credits to', updated.email, '→ total:', updated.roast_credits);
    res.json({ success: true, user: updated });
  } catch (err) {
    console.error('[Admin Users] Grant credits failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to grant credits: ' + err.message });
  }
});

// ── POST /api/admin/users/:id/role — Super Admin only ─────────────────────────
router.post('/:id/role', requireSuperAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { role } = req.body;

    if (!userId || isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    if (!role || !VALID_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: `Invalid role. Must be one of: ${VALID_ROLES.join(', ')}` });
    }

    // Prevent demoting other super_admins (safety guard)
    const target = await pool.query('SELECT email, role FROM users WHERE id = $1', [userId]);
    if (!target.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (target.rows[0].role === 'super_admin' && req.user.id !== userId) {
      return res.status(403).json({ success: false, message: 'Cannot modify another super_admin account' });
    }

    const result = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, role',
      [role, userId]
    );

    const updated = result.rows[0];
    console.log(`[Admin Users] Role changed: ${updated.email} → ${role} (by ${req.user.email})`);
    res.json({ success: true, user: updated });
  } catch (err) {
    console.error('[Admin Users] Role change failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update role: ' + err.message });
  }
});

module.exports = router;
