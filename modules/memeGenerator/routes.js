/**
 * Meme generator API routes — async pattern to avoid Render's 90s HTTP timeout.
 *
 * POST /api/meme                  → starts generation async, returns { taskId }
 * GET  /api/meme/status/:taskId   → poll for { status: 'pending'|'done'|'error', memeUrl?, error? }
 *
 * Security: requires auth session + valid roast-completed token (X-Roast-Token header or body.roastToken).
 * Tasks are stored in-memory with 10-minute TTL.
 */
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { createMeme } = require('./index');
const { requireAuth } = require('../auth/middleware');
const { verifyRoastToken } = require('../roastToken');
const { createLimiter } = require('../rateLimiter');

// 10 requests per user/IP per minute — generous for real use, blocks abuse
const memeRateLimit = createLimiter(60 * 1000, 10);

// ── In-memory task store ──────────────────────────────────────────────────────
const TASK_TTL_MS = 10 * 60 * 1000; // 10 minutes

/** @type {Map<string, { status: string, createdAt: number, ownerUserId: number, memeUrl?: string, error?: string }>} */
const tasks = new Map();

// Cleanup stale tasks every minute
setInterval(() => {
  const now = Date.now();
  for (const [id, task] of tasks.entries()) {
    if (now - task.createdAt > TASK_TTL_MS) tasks.delete(id);
  }
}, 60 * 1000);

// ── POST /api/meme — start async generation ───────────────────────────────────
router.post('/meme', requireAuth, memeRateLimit, (req, res) => {
  const { roastText, product, character, roastToken } = req.body;

  // Verify the caller completed a real roast (prevents cold-calling the endpoint)
  const tokenHeader = req.headers['x-roast-token'] || roastToken;
  if (!verifyRoastToken(tokenHeader, req.user.id)) {
    return res.status(401).json({ success: false, message: 'Valid roast token required. Complete a roast first.' });
  }

  if (!roastText || typeof roastText !== 'string') {
    return res.status(400).json({ success: false, message: 'roastText is required' });
  }

  const taskId = crypto.randomBytes(12).toString('hex');
  tasks.set(taskId, { status: 'pending', createdAt: Date.now(), ownerUserId: req.user.id });

  console.log('[Meme] Starting async task', taskId, 'for:', product && product.name, '| character:', character || 'auto');

  // Fire off meme generation — do NOT await (avoids timeout)
  createMeme(roastText, product || {}, character)
    .then(memeUrl => {
      const task = tasks.get(taskId);
      if (task) {
        task.status = 'done';
        task.memeUrl = memeUrl;
      }
      console.log('[Meme] Task', taskId, 'done:', memeUrl);
    })
    .catch(err => {
      const task = tasks.get(taskId);
      if (task) {
        task.status = 'error';
        task.error = err.message;
      }
      console.error('[Meme] Task', taskId, 'failed:', err.message);
    });

  return res.json({ success: true, taskId });
});

// ── GET /api/meme/status/:taskId — poll for result ────────────────────────────
router.get('/meme/status/:taskId', requireAuth, (req, res) => {
  const { taskId } = req.params;
  const task = tasks.get(taskId);

  if (!task) {
    return res.status(404).json({ success: false, status: 'expired', message: 'Task not found or expired' });
  }

  // Enforce owner check — only the user who started the meme job can poll it
  if (task.ownerUserId !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }

  if (task.status === 'done') {
    tasks.delete(taskId); // Free memory on success
    return res.json({ success: true, status: 'done', memeUrl: task.memeUrl });
  }

  if (task.status === 'error') {
    tasks.delete(taskId); // Free memory on error
    return res.json({ success: true, status: 'error', error: task.error });
  }

  // Still pending
  return res.json({ success: true, status: 'pending' });
});

module.exports = router;
