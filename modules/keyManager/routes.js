/**
 * Key manager API routes. All routes require admin auth.
 * In: key name + value → Out: encrypted key saved to DB
 */
const express = require('express');
const router = express.Router();
const { requireAdmin, requireSuperAdmin } = require('../adminAuth/middleware');
const { listKeys, upsertKey, deleteKey } = require('./queries');
const { invalidateCache } = require('../keyReader');
const { getRevenueStats } = require('../usageTracker/queries');

// All key routes require admin
router.use(requireAdmin);

router.get('/', async (req, res) => {
  try {
    const keys = await listKeys();
    res.json({ success: true, keys });
  } catch (err) {
    console.error('List keys error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load keys' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { key_name, value } = req.body;
    if (!key_name || !value) {
      return res.status(400).json({ success: false, message: 'key_name and value are required' });
    }
    const cleanName = key_name.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'Invalid key name' });
    }
    await upsertKey(cleanName, value.trim());
    invalidateCache(cleanName);
    res.json({ success: true, key_name: cleanName });
  } catch (err) {
    console.error('Upsert key error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'Failed to save key' });
  }
});

// Delete requires Super Admin — regular Admin cannot delete API keys
router.delete('/:keyName', requireSuperAdmin, async (req, res) => {
  try {
    const keyName = req.params.keyName.toUpperCase();
    const deleted = await deleteKey(keyName);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Key not found' });
    }
    invalidateCache(keyName);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete key error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete key' });
  }
});

// ─── GET /revenue ─────────────────────────────────────────────────────────────
// Revenue stats for admin dashboard. Mounted at /api/admin/keys/revenue.
router.get('/revenue', async (req, res) => {
  try {
    const data = await getRevenueStats();
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('Revenue stats error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load revenue data' });
  }
});

module.exports = router;
