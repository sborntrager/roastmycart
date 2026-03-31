/**
 * Admin affiliate management page renderer.
 * In: authenticated admin request → Out: full HTML affiliate management UI
 */

function renderAffiliatePage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin — Affiliate Partners</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; }

    /* Top bar */
    .topbar { background: #1a1a1a; border-bottom: 1px solid #2a2a2a; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .topbar-left { display: flex; align-items: center; gap: 20px; }
    .topbar-title { font-size: 16px; font-weight: 600; }
    .nav-link { color: #888; font-size: 13px; text-decoration: none; border: 1px solid #333; border-radius: 6px; padding: 6px 14px; transition: all 0.15s; }
    .nav-link:hover { border-color: #666; color: #e5e5e5; }
    .logout-btn { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 6px 14px; font-size: 13px; cursor: pointer; transition: all 0.15s; }
    .logout-btn:hover { border-color: #666; color: #e5e5e5; }

    /* Layout */
    .main { max-width: 900px; margin: 40px auto; padding: 0 20px; }
    h2 { font-size: 18px; margin-bottom: 6px; }
    .desc { color: #888; font-size: 14px; margin-bottom: 28px; line-height: 1.5; }

    /* Add form */
    .add-form { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 12px; padding: 24px; margin-bottom: 32px; }
    .add-form h3 { font-size: 15px; margin-bottom: 18px; color: #ccc; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
    .form-grid.full { grid-template-columns: 1fr; }
    label { display: block; font-size: 12px; color: #888; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.05em; }
    input[type="text"], input[type="password"], textarea {
      width: 100%; padding: 9px 12px; background: #111; border: 1px solid #333;
      border-radius: 7px; color: #e5e5e5; font-size: 14px; outline: none;
      transition: border 0.15s; font-family: inherit;
    }
    input[type="text"]:focus, input[type="password"]:focus, textarea:focus { border-color: #666; }
    textarea { resize: vertical; min-height: 60px; }
    .hint { font-size: 11px; color: #555; margin-top: 4px; }
    .form-actions { display: flex; gap: 10px; margin-top: 4px; }
    .save-btn { padding: 9px 22px; background: #e5e5e5; color: #000; border: none; border-radius: 7px; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.15s; }
    .save-btn:hover { background: #ccc; }
    .cancel-btn { padding: 9px 18px; background: none; border: 1px solid #333; border-radius: 7px; color: #888; font-size: 14px; cursor: pointer; transition: all 0.15s; display: none; }
    .cancel-btn:hover { border-color: #666; color: #e5e5e5; }
    .msg { margin-top: 10px; font-size: 13px; }
    .msg.ok { color: #4ade80; }
    .msg.err { color: #f87171; }

    /* Partners table */
    .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
    .section-header h3 { font-size: 15px; color: #ccc; }
    .bulk-bar { display: none; gap: 10px; align-items: center; }
    .bulk-bar.visible { display: flex; }
    .bulk-count { font-size: 13px; color: #888; }
    .bulk-btn { padding: 6px 14px; border-radius: 6px; font-size: 13px; cursor: pointer; transition: all 0.15s; border: 1px solid; }
    .bulk-btn.danger { border-color: #3f1010; color: #f87171; background: none; }
    .bulk-btn.danger:hover { background: #3f1010; }
    .bulk-btn.muted { border-color: #333; color: #888; background: none; }
    .bulk-btn.muted:hover { border-color: #666; color: #e5e5e5; }
    .empty { color: #666; font-size: 14px; padding: 20px 0; }

    /* Partner card */
    .partner-row {
      background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px;
      padding: 16px 18px; margin-bottom: 8px;
      transition: border-color 0.15s;
    }
    .partner-row.selected { border-color: #444; }
    .partner-row.inactive { opacity: 0.5; }
    .partner-top { display: flex; align-items: flex-start; gap: 12px; }
    .partner-checkbox { margin-top: 2px; cursor: pointer; accent-color: #e5e5e5; flex-shrink: 0; }
    .partner-info { flex: 1; min-width: 0; }
    .partner-name { font-size: 15px; font-weight: 600; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; }
    .badge { font-size: 11px; padding: 2px 8px; border-radius: 10px; font-weight: 500; }
    .badge.active { background: #14532d; color: #4ade80; }
    .badge.inactive { background: #1c1c1c; color: #666; }
    .partner-meta { font-size: 12px; color: #666; font-family: 'SFMono-Regular', Consolas, monospace; word-break: break-all; }
    .partner-meta span { color: #888; }
    .partner-keywords { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 4px; }
    .kw-tag { font-size: 11px; background: #1e293b; color: #7dd3fc; padding: 2px 8px; border-radius: 4px; }
    .partner-actions { display: flex; gap: 8px; flex-shrink: 0; }
    .edit-btn { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 4px 12px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
    .edit-btn:hover { border-color: #666; color: #e5e5e5; }
    .toggle-btn { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 4px 12px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
    .toggle-btn:hover { border-color: #666; color: #e5e5e5; }
    .del-btn { background: none; border: 1px solid #3f1010; color: #f87171; border-radius: 6px; padding: 4px 12px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
    .del-btn:hover { background: #3f1010; }
    .ts { font-size: 11px; color: #444; margin-top: 6px; }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="topbar-left">
      <span class="topbar-title">🔗 Admin — Affiliate Partners</span>
      <a href="/admin" class="nav-link">← API Keys</a>
    </div>
    <button class="logout-btn" onclick="logout()">Sign out</button>
  </div>

  <div class="main">
    <h2>Affiliate Partner Management</h2>
    <p class="desc">
      Tracking IDs are encrypted at rest (AES-256-GCM) and displayed masked.<br>
      <strong>Important:</strong> Partners only affect link tagging — product recommendations are never biased by affiliate availability.
    </p>

    <!-- Add / Edit Form -->
    <div class="add-form" id="add-form">
      <h3 id="form-title">Add Affiliate Partner</h3>
      <input type="hidden" id="edit-id" value="">
      <div class="form-grid">
        <div>
          <label>Network Name</label>
          <input type="text" id="f-network-name" placeholder="e.g. Amazon Associates" />
        </div>
        <div>
          <label>Tracking ID / Tag</label>
          <input type="password" id="f-tracking-id" placeholder="e.g. yoursite-20" autocomplete="off" />
          <div class="hint" id="tracking-hint">Leave blank to keep existing ID when editing</div>
        </div>
      </div>
      <div class="form-grid full">
        <div>
          <label>URL Pattern</label>
          <input type="text" id="f-url-pattern" placeholder="https://www.amazon.com/s?k={product_query}&tag={tracking_id}" />
          <div class="hint">Use <code>{tracking_id}</code> and <code>{product_query}</code> as placeholders</div>
        </div>
      </div>
      <div class="form-grid full">
        <div>
          <label>Match Keywords (optional)</label>
          <textarea id="f-keywords" placeholder="electronics, gadgets, laptop, headphones (comma-separated)"></textarea>
          <div class="hint">Products matching these keywords will use this partner's link. Leave empty to match all products (catch-all).</div>
        </div>
      </div>
      <div class="form-actions">
        <button class="save-btn" onclick="savePartner()">Save Partner</button>
        <button class="cancel-btn" id="cancel-btn" onclick="cancelEdit()">Cancel</button>
      </div>
      <div class="msg" id="form-msg"></div>
    </div>

    <!-- Partners List -->
    <div>
      <div class="section-header">
        <h3>Affiliate Partners</h3>
        <div class="bulk-bar" id="bulk-bar">
          <span class="bulk-count" id="bulk-count">0 selected</span>
          <button class="bulk-btn muted" onclick="bulkDeactivate()">Deactivate</button>
          <button class="bulk-btn danger" onclick="bulkDelete()">Delete</button>
        </div>
      </div>
      <div id="partners-list"><p class="empty">Loading…</p></div>
    </div>
  </div>

  <script>
    let partners = [];
    let selectedIds = new Set();

    async function loadPartners() {
      try {
        const r = await fetch('/api/admin/affiliates');
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        partners = data.partners;
        renderPartners(partners);
      } catch (e) {
        document.getElementById('partners-list').innerHTML =
          '<p class="empty" style="color:#f87171">Failed to load: ' + e.message + '</p>';
      }
    }

    function renderPartners(list) {
      const el = document.getElementById('partners-list');
      selectedIds.clear();
      updateBulkBar();

      if (!list.length) {
        el.innerHTML = '<p class="empty">No affiliate partners yet. Add one above.</p>';
        return;
      }

      el.innerHTML = list.map(p => {
        const kwHtml = (p.match_keywords || []).length
          ? p.match_keywords.map(k => '<span class="kw-tag">' + escHtml(k) + '</span>').join('')
          : '<span class="kw-tag" style="background:#1a1a1a;color:#555">catch-all</span>';

        return \`
          <div class="partner-row\${p.is_active ? '' : ' inactive'}" id="row-\${p.id}">
            <div class="partner-top">
              <input type="checkbox" class="partner-checkbox" data-id="\${p.id}" onchange="onCheckChange(this)">
              <div class="partner-info">
                <div class="partner-name">
                  \${escHtml(p.network_name)}
                  <span class="badge \${p.is_active ? 'active' : 'inactive'}">\${p.is_active ? 'active' : 'inactive'}</span>
                </div>
                <div class="partner-meta">
                  ID: <span>\${escHtml(p.masked_tracking_id)}</span>
                  &nbsp;·&nbsp;
                  Pattern: <span>\${escHtml(p.url_pattern)}</span>
                </div>
                <div class="partner-keywords">\${kwHtml}</div>
                <div class="ts">Added \${new Date(p.created_at).toLocaleDateString()}</div>
              </div>
              <div class="partner-actions">
                <button class="edit-btn" onclick="startEdit(\${p.id})">Edit</button>
                <button class="toggle-btn" onclick="toggleActive(\${p.id})">\${p.is_active ? 'Deactivate' : 'Activate'}</button>
                <button class="del-btn" onclick="deletePartner(\${p.id})">Delete</button>
              </div>
            </div>
          </div>
        \`;
      }).join('');
    }

    function escHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function onCheckChange(checkbox) {
      const id = parseInt(checkbox.dataset.id);
      const row = document.getElementById('row-' + id);
      if (checkbox.checked) {
        selectedIds.add(id);
        row.classList.add('selected');
      } else {
        selectedIds.delete(id);
        row.classList.remove('selected');
      }
      updateBulkBar();
    }

    function updateBulkBar() {
      const bar = document.getElementById('bulk-bar');
      const count = document.getElementById('bulk-count');
      if (selectedIds.size > 0) {
        bar.classList.add('visible');
        count.textContent = selectedIds.size + ' selected';
      } else {
        bar.classList.remove('visible');
      }
    }

    async function savePartner() {
      const editId = document.getElementById('edit-id').value;
      const network_name = document.getElementById('f-network-name').value.trim();
      const tracking_id = document.getElementById('f-tracking-id').value.trim();
      const url_pattern = document.getElementById('f-url-pattern').value.trim();
      const keywordsRaw = document.getElementById('f-keywords').value.trim();
      const match_keywords = keywordsRaw
        ? keywordsRaw.split(',').map(k => k.trim()).filter(Boolean)
        : [];

      const msg = document.getElementById('form-msg');
      msg.className = 'msg'; msg.textContent = '';

      if (!network_name) { msg.className = 'msg err'; msg.textContent = 'Network name is required'; return; }
      if (!url_pattern) { msg.className = 'msg err'; msg.textContent = 'URL pattern is required'; return; }
      if (!editId && !tracking_id) { msg.className = 'msg err'; msg.textContent = 'Tracking ID is required'; return; }

      const body = { network_name, url_pattern, match_keywords };
      if (tracking_id) body.tracking_id = tracking_id;

      try {
        const url = editId ? '/api/admin/affiliates/' + editId : '/api/admin/affiliates';
        const method = editId ? 'PUT' : 'POST';
        const r = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await r.json();
        if (data.success) {
          msg.className = 'msg ok';
          msg.textContent = editId ? 'Partner updated ✓' : 'Partner added ✓';
          resetForm();
          await loadPartners();
        } else {
          msg.className = 'msg err';
          msg.textContent = data.message || 'Save failed';
        }
      } catch {
        msg.className = 'msg err'; msg.textContent = 'Network error — try again';
      }
    }

    function startEdit(id) {
      const p = partners.find(x => x.id === id);
      if (!p) return;
      document.getElementById('edit-id').value = p.id;
      document.getElementById('f-network-name').value = p.network_name;
      document.getElementById('f-tracking-id').value = '';
      document.getElementById('f-url-pattern').value = p.url_pattern;
      document.getElementById('f-keywords').value = (p.match_keywords || []).join(', ');
      document.getElementById('form-title').textContent = 'Edit Partner: ' + p.network_name;
      document.getElementById('cancel-btn').style.display = 'block';
      document.getElementById('tracking-hint').style.display = 'block';
      document.getElementById('form-msg').textContent = '';
      document.getElementById('add-form').scrollIntoView({ behavior: 'smooth' });
    }

    function cancelEdit() {
      resetForm();
    }

    function resetForm() {
      document.getElementById('edit-id').value = '';
      document.getElementById('f-network-name').value = '';
      document.getElementById('f-tracking-id').value = '';
      document.getElementById('f-url-pattern').value = '';
      document.getElementById('f-keywords').value = '';
      document.getElementById('form-title').textContent = 'Add Affiliate Partner';
      document.getElementById('cancel-btn').style.display = 'none';
      document.getElementById('form-msg').textContent = '';
    }

    async function toggleActive(id) {
      try {
        const r = await fetch('/api/admin/affiliates/' + id + '/toggle', { method: 'PATCH' });
        const data = await r.json();
        if (data.success) { await loadPartners(); }
        else { alert('Toggle failed: ' + (data.message || 'unknown error')); }
      } catch { alert('Network error'); }
    }

    async function deletePartner(id) {
      const p = partners.find(x => x.id === id);
      if (!confirm('Delete ' + (p ? p.network_name : 'this partner') + '? This cannot be undone.')) return;
      try {
        const r = await fetch('/api/admin/affiliates/' + id, { method: 'DELETE' });
        const data = await r.json();
        if (data.success) { await loadPartners(); }
        else { alert('Delete failed: ' + (data.message || 'unknown error')); }
      } catch { alert('Network error'); }
    }

    async function bulkDelete() {
      const ids = Array.from(selectedIds);
      if (!ids.length) return;
      if (!confirm('Delete ' + ids.length + ' partner(s)? This cannot be undone.')) return;
      try {
        const r = await fetch('/api/admin/affiliates/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', ids }),
        });
        const data = await r.json();
        if (data.success) { await loadPartners(); }
        else { alert('Bulk delete failed: ' + (data.message || 'unknown error')); }
      } catch { alert('Network error'); }
    }

    async function bulkDeactivate() {
      const ids = Array.from(selectedIds);
      if (!ids.length) return;
      try {
        const r = await fetch('/api/admin/affiliates/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'deactivate', ids }),
        });
        const data = await r.json();
        if (data.success) { await loadPartners(); }
        else { alert('Bulk deactivate failed: ' + (data.message || 'unknown error')); }
      } catch { alert('Network error'); }
    }

    async function logout() {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      window.location.href = '/admin/login';
    }

    loadPartners();
  </script>
</body>
</html>`;
}

module.exports = { renderAffiliatePage };
