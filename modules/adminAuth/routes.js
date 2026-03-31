/**
 * Admin auth API routes.
 * Password-based login is retired — admin access is now role-based.
 * Sign in via the normal OTP flow at /signin, then /admin checks your role.
 */
const express = require('express');
const router = express.Router();
const { deleteSession } = require('../auth/queries');

// POST /api/admin/auth/login — DEPRECATED (password auth retired)
router.post('/login', (req, res) => {
  res.status(410).json({
    success: false,
    message: 'Password-based admin login is retired. Sign in at /signin — admin access is granted via your account role.'
  });
});

// POST /api/admin/auth/logout — sign out (clears normal session cookie)
router.post('/logout', async (req, res) => {
  const token = req.cookies?.session_token;
  if (token) {
    try { await deleteSession(token); } catch {}
  }
  res.clearCookie('session_token', { path: '/' });
  res.json({ success: true });
});

module.exports = router;
