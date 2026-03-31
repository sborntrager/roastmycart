/**
 * Affiliate manager API routes. All routes require admin auth.
 * In: affiliate partner data → Out: CRUD operations on affiliate_partners table
 */
const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../adminAuth/middleware');
const {
  listPartners,
  createPartner,
  updatePartner,
  deletePartner,
  bulkDeletePartners,
  togglePartnerActive,
  bulkDeactivatePartners,
} = require('./queries');
const { invalidateCache } = require('../affiliateReader');

// All affiliate routes require admin
router.use(requireAdmin);

// GET /api/admin/affiliates — list all partners (tracking IDs masked)
router.get('/', async (req, res) => {
  try {
    const partners = await listPartners();
    res.json({ success: true, partners });
  } catch (err) {
    console.error('[AffiliateManager] List error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to load affiliate partners' });
  }
});

// POST /api/admin/affiliates — create a new partner
router.post('/', async (req, res) => {
  try {
    const { network_name, tracking_id, url_pattern, match_keywords } = req.body;
    if (!network_name || !tracking_id || !url_pattern) {
      return res.status(400).json({
        success: false,
        message: 'network_name, tracking_id, and url_pattern are required',
      });
    }
    const id = await createPartner({ network_name, tracking_id, url_pattern, match_keywords });
    invalidateCache();
    res.json({ success: true, id });
  } catch (err) {
    console.error('[AffiliateManager] Create error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to create affiliate partner' });
  }
});

// PUT /api/admin/affiliates/:id — update a partner
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { network_name, tracking_id, url_pattern, match_keywords } = req.body;
    const updated = await updatePartner(id, { network_name, tracking_id, url_pattern, match_keywords });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Affiliate partner not found' });
    }
    invalidateCache();
    res.json({ success: true });
  } catch (err) {
    console.error('[AffiliateManager] Update error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update affiliate partner' });
  }
});

// DELETE /api/admin/affiliates/:id — delete a partner
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await deletePartner(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Affiliate partner not found' });
    }
    invalidateCache();
    res.json({ success: true });
  } catch (err) {
    console.error('[AffiliateManager] Delete error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete affiliate partner' });
  }
});

// PATCH /api/admin/affiliates/:id/toggle — flip is_active
router.patch('/:id/toggle', async (req, res) => {
  try {
    const row = await togglePartnerActive(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: 'Affiliate partner not found' });
    }
    invalidateCache();
    res.json({ success: true, id: row.id, is_active: row.is_active });
  } catch (err) {
    console.error('[AffiliateManager] Toggle error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to toggle affiliate partner' });
  }
});

// POST /api/admin/affiliates/bulk — bulk delete or deactivate
router.post('/bulk', async (req, res) => {
  try {
    const { action, ids } = req.body;
    if (!action || !Array.isArray(ids) || !ids.length) {
      return res.status(400).json({ success: false, message: 'action and ids[] are required' });
    }

    let count = 0;
    if (action === 'delete') {
      count = await bulkDeletePartners(ids);
    } else if (action === 'deactivate') {
      count = await bulkDeactivatePartners(ids);
    } else {
      return res.status(400).json({ success: false, message: 'action must be "delete" or "deactivate"' });
    }

    invalidateCache();
    res.json({ success: true, affected: count });
  } catch (err) {
    console.error('[AffiliateManager] Bulk error:', err.message);
    res.status(500).json({ success: false, message: 'Bulk action failed' });
  }
});

module.exports = router;
