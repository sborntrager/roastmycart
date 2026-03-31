/**
 * Admin dashboard page renderer.
 * In: request (authenticated admin) -> Out: HTML key management UI
 */

/** HTML-escape a string for safe injection into HTML attributes or innerHTML. */
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function renderLogin() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin - Roast My Cart</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 12px; padding: 40px; width: 100%; max-width: 400px; text-align: center; }
    h1 { font-size: 20px; font-weight: 600; margin-bottom: 8px; }
    .sub { color: #888; font-size: 14px; margin-bottom: 28px; line-height: 1.6; }
    .btn { display: inline-block; margin-top: 8px; padding: 12px 32px; background: #e5e5e5; color: #000; border: none; border-radius: 8px; font-size: 15px; font-weight: 600; cursor: pointer; text-decoration: none; transition: background 0.15s; }
    .btn:hover { background: #ccc; }
    .note { margin-top: 20px; font-size: 12px; color: #555; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Admin Access</h1>
    <p class="sub">Sign in with your admin account to access the dashboard.<br>Admin access is granted via your account role.</p>
    <a class="btn" href="/signin?redirect=/admin">Sign in with Email</a>
    <p class="note">Only accounts with <strong>Admin</strong> or <strong>Super Admin</strong> role can access this panel.</p>
  </div>
</body>
</html>`;
}

function renderDashboard(initialTab, user) {
  const startTab = initialTab || 'keys';
  const validTabs = new Set(['keys', 'revenue', 'users', 'maintenance']);
  const activeTab = validTabs.has(startTab) ? startTab : 'keys';
  const SUGGESTED_KEYS = ['OPENAI_API_KEY', 'KIE_API_KEY'];
  const isSuperAdmin = user && user.role === 'super_admin';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin - Roast My Cart</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f0f0f; color: #e5e5e5; min-height: 100vh; }
    .topbar { background: #1a1a1a; border-bottom: 1px solid #2a2a2a; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; }
    .topbar-title { font-size: 16px; font-weight: 600; }
    .logout-btn { background: none; border: 1px solid #333; border-radius: 6px; color: #aaa; padding: 6px 14px; font-size: 13px; cursor: pointer; transition: all 0.15s; }
    .logout-btn:hover { border-color: #666; color: #e5e5e5; }
    .tabs { background: #141414; border-bottom: 1px solid #2a2a2a; padding: 0 28px; display: flex; gap: 4px; }
    .tab-btn { background: none; border: none; border-bottom: 2px solid transparent; color: #777; padding: 12px 16px; font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.15s; margin-bottom: -1px; }
    .tab-btn:hover { color: #ccc; }
    .tab-btn.active { color: #e5e5e5; border-bottom-color: #e5e5e5; }
    .tab-content { display: none; }
    .tab-content.active { display: block; }
    .main { max-width: 700px; margin: 40px auto; padding: 0 20px; }
    h2 { font-size: 18px; margin-bottom: 6px; }
    .desc { color: #888; font-size: 14px; margin-bottom: 28px; }
    /* Add/update form */
    .add-form { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 12px; padding: 24px; margin-bottom: 32px; }
    .add-form h3 { font-size: 15px; margin-bottom: 18px; color: #ccc; }
    .field-row { display: flex; gap: 10px; margin-bottom: 12px; }
    .field-row.stacked { flex-direction: column; }
    select, input[type="text"], input[type="password"] { flex: 1; padding: 9px 12px; background: #111; border: 1px solid #333; border-radius: 7px; color: #e5e5e5; font-size: 14px; outline: none; transition: border 0.15s; }
    select:focus, input[type="text"]:focus, input[type="password"]:focus { border-color: #666; }
    .save-btn { padding: 9px 22px; background: #e5e5e5; color: #000; border: none; border-radius: 7px; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.15s; white-space: nowrap; }
    .save-btn:hover { background: #ccc; }
    .custom-name { display: none; }
    /* Keys table */
    .keys-section h3 { font-size: 15px; color: #ccc; margin-bottom: 14px; }
    .empty { color: #666; font-size: 14px; padding: 20px 0; }
    .key-row { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px; padding: 14px 18px; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .key-name { font-family: 'SFMono-Regular', Consolas, monospace; font-size: 13px; color: #a5f3fc; flex: 1; }
    .key-value { font-family: 'SFMono-Regular', Consolas, monospace; font-size: 13px; color: #888; }
    .key-actions { display: flex; gap: 8px; }
    .del-btn { background: none; border: 1px solid #3f1010; color: #f87171; border-radius: 6px; padding: 4px 12px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
    .del-btn:hover { background: #3f1010; }
    .msg { margin-top: 10px; font-size: 13px; }
    .msg.ok { color: #4ade80; }
    .msg.err { color: #f87171; }
    .ts { font-size: 11px; color: #555; }
    /* Revenue styles */
    .revenue-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 28px; }
    .stat-card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 10px; padding: 20px; }
    .stat-label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px; }
    .stat-value { font-size: 28px; font-weight: 700; color: #e5e5e5; }
    .stat-value.green { color: #4ade80; }
    .recent-section h3 { font-size: 15px; color: #ccc; margin-bottom: 14px; }
    .txn-row { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px; padding: 12px 18px; margin-bottom: 8px; display: flex; align-items: center; gap: 12px; }
    .txn-icon { font-size: 18px; flex-shrink: 0; }
    .txn-details { flex: 1; }
    .txn-email { font-size: 13px; color: #ccc; }
    .txn-date { font-size: 11px; color: #555; margin-top: 2px; }
    .txn-amount { font-size: 14px; font-weight: 600; color: #4ade80; flex-shrink: 0; }
    /* Users styles */
    .search-row { display: flex; gap: 10px; margin-bottom: 20px; }
    .search-row input[type="text"] { flex: 1; }
    .search-btn { padding: 9px 18px; background: #333; color: #e5e5e5; border: 1px solid #444; border-radius: 7px; font-size: 14px; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
    .search-btn:hover { background: #444; }
    .user-row { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 8px; padding: 14px 18px; margin-bottom: 8px; }
    .user-main { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .user-email { font-size: 13px; color: #ccc; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .user-badge { font-size: 11px; padding: 2px 8px; border-radius: 4px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; flex-shrink: 0; }
    .badge-free { background: #1f1f1f; color: #666; border: 1px solid #333; }
    .badge-fivepack { background: #1c2a1c; color: #4ade80; border: 1px solid #2a4a2a; }
    .badge-unlimited { background: #1c1c2a; color: #818cf8; border: 1px solid #2a2a4a; }
    .user-meta { font-size: 11px; color: #555; white-space: nowrap; }
    .user-actions { display: flex; align-items: center; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #222; flex-wrap: wrap; }
    .credits-input { width: 70px; padding: 5px 8px; background: #111; border: 1px solid #333; border-radius: 6px; color: #e5e5e5; font-size: 13px; outline: none; }
    .grant-btn { padding: 5px 12px; background: #1c2a1c; color: #4ade80; border: 1px solid #2a4a2a; border-radius: 6px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
    .grant-btn:hover { background: #2a4a2a; }
    .user-credits { font-size: 12px; color: #888; }
    .action-msg { font-size: 12px; margin-left: 4px; }
    .action-msg.ok { color: #4ade80; }
    .action-msg.err { color: #f87171; }
    .users-count { font-size: 12px; color: #666; margin-bottom: 14px; }
  </style>
</head>
<body>
  <div class="topbar">
    <div style="display:flex;align-items:center;gap:20px;">
      <span class="topbar-title">Admin</span>
      <a href="/admin/affiliates" style="color:#888;font-size:13px;text-decoration:none;border:1px solid #333;border-radius:6px;padding:6px 14px;transition:all 0.15s;" onmouseover="this.style.borderColor='#666';this.style.color='#e5e5e5'" onmouseout="this.style.borderColor='#333';this.style.color='#888'">Affiliates</a>
      ${isSuperAdmin ? `<a href="/admin/backup" style="color:#888;font-size:13px;text-decoration:none;border:1px solid #333;border-radius:6px;padding:6px 14px;transition:all 0.15s;" onmouseover="this.style.borderColor='#666';this.style.color='#e5e5e5'" onmouseout="this.style.borderColor='#333';this.style.color='#888'">Download Backup</a>` : ''}
    </div>
    <button class="logout-btn" onclick="logout()">Sign out</button>
  </div>

  <div class="tabs">
    <button class="tab-btn ${activeTab === 'keys' ? 'active' : ''}" id="tab-keys-btn" onclick="switchTab('keys')">API Keys</button>
    <button class="tab-btn ${activeTab === 'revenue' ? 'active' : ''}" id="tab-revenue-btn" onclick="switchTab('revenue')">Revenue</button>
    <button class="tab-btn ${activeTab === 'users' ? 'active' : ''}" id="tab-users-btn" onclick="switchTab('users')">Users</button>
    <button class="tab-btn ${activeTab === 'maintenance' ? 'active' : ''}" id="tab-maintenance-btn" onclick="switchTab('maintenance')">Maintenance</button>
  </div>

  <!-- API Keys Tab -->
  <div class="tab-content ${activeTab === 'keys' ? 'active' : ''}" id="tab-keys">
    <div class="main">
      <h2>API Key Management</h2>
      <p class="desc">Keys are encrypted at rest (AES-256-GCM). Values display masked - last 4 characters only.</p>

      <div class="add-form">
        <h3>Add or Update Key</h3>
        <div class="field-row">
          <select id="key-select" onchange="onSelectChange()">
            <option value="">-- Select key name --</option>
            ${SUGGESTED_KEYS.map(k => `<option value="${k}">${k}</option>`).join('\n            ')}
            <option value="__custom__">Custom key name...</option>
          </select>
        </div>
        <div class="field-row custom-name" id="custom-name-row">
          <input type="text" id="custom-key-name" placeholder="KEY_NAME (e.g. STRIPE_SECRET)" />
        </div>
        <div class="field-row">
          <input type="password" id="key-value" placeholder="Paste key value here" autocomplete="off" />
          <button class="save-btn" onclick="saveKey()">Save</button>
        </div>
        <div class="msg" id="form-msg"></div>
      </div>

      <div class="keys-section">
        <h3>Stored Keys</h3>
        <div id="keys-list"><p class="empty">Loading...</p></div>
      </div>
    </div>
  </div>

  <!-- Revenue Tab -->
  <div class="tab-content ${activeTab === 'revenue' ? 'active' : ''}" id="tab-revenue">
    <div class="main">
      <h2>Revenue</h2>
      <p class="desc">Payment records from completed Stripe purchases. Fivepack = $1, Unlimited = $5/mo.</p>

      <div class="revenue-stats" id="revenue-stats">
        <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value green" id="stat-revenue">--</div></div>
        <div class="stat-card"><div class="stat-label">Transactions</div><div class="stat-value" id="stat-txns">--</div></div>
        <div class="stat-card"><div class="stat-label">5-Packs Sold</div><div class="stat-value" id="stat-fivepacks">--</div></div>
        <div class="stat-card"><div class="stat-label">Subscriptions</div><div class="stat-value" id="stat-unlimited">--</div></div>
      </div>

      <div class="recent-section">
        <h3>Recent Transactions</h3>
        <div id="revenue-list"><p class="empty">Loading...</p></div>
      </div>

      <div style="margin-top:20px;">
                <p style="font-size:12px;color:#555;line-height:1.6;">
          <strong style="color:#888">Revenue Investigation Note:</strong>
          Revenue is recorded from verified provider webhook events on <code style="color:#a5f3fc">/api/payment/webhook</code>.
          If this table is empty but Stripe shows charges, verify webhook delivery status, enabled events
          (<code style="color:#a5f3fc">checkout.session.completed</code>, <code style="color:#a5f3fc">customer.subscription.deleted</code>),
          and that <code style="color:#a5f3fc">STRIPE_WEBHOOK_SECRET</code> matches your endpoint signing secret.
        </p>
      </div>
    </div>
  </div>

  <!-- Users Tab -->
  <div class="tab-content ${activeTab === 'users' ? 'active' : ''}" id="tab-users">
    <div class="main">
      <h2>Users</h2>
      <p class="desc">All signed-up user accounts. Grant credits or delete accounts.</p>

      <div class="search-row">
        <input type="text" id="user-search" placeholder="Search by email..." onkeydown="if(event.key==='Enter')loadUsers()">
        <button class="search-btn" onclick="loadUsers()">Search</button>
        <button class="search-btn" onclick="document.getElementById('user-search').value='';loadUsers()">Clear</button>
      </div>

      <div id="users-count" class="users-count"></div>
      <div id="users-list"><p class="empty">Click Search or switch to this tab to load users.</p></div>
    </div>
  </div>

  <!-- Maintenance Tab -->
  <div class="tab-content ${activeTab === 'maintenance' ? 'active' : ''}" id="tab-maintenance">
    <div class="main">
      <h2>Maintenance Mode</h2>
      <p class="desc">When enabled, all visitors see a "we'll be back by 5am" page. Admin panel remains accessible. Toggle resets on server restart.</p>

      <div class="add-form" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;">
        <div>
          <div style="font-size:15px;font-weight:600;color:#e5e5e5;margin-bottom:6px;">Site Status</div>
          <div id="maint-status-text" style="font-size:13px;color:#888;">Loading...</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <span id="maint-label" style="font-size:13px;color:#888;">--</span>
          <button id="maint-toggle-btn" onclick="toggleMaintenance()" style="padding:10px 24px;border:none;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;transition:all 0.2s;">--</button>
        </div>
      </div>

      <div id="maint-msg" class="msg" style="margin-top:0;"></div>

      <div style="margin-top:24px;background:#1a1a1a;border:1px solid #2a2a2a;border-radius:8px;padding:18px;">
        <div style="font-size:13px;font-weight:600;color:#ccc;margin-bottom:10px;">What happens when ON:</div>
        <ul style="font-size:13px;color:#777;line-height:2;padding-left:18px;">
          <li>All visitors -> redirected to maintenance page</li>
          <li>Maintenance page shows: "Tuning Things Up - back by 5am"</li>
          <li>Admin panel (/admin) stays accessible</li>
          <li>API calls to /api/admin/* still work</li>
          <li>State resets on server restart (toggle off before redeploying)</li>
        </ul>
      </div>
    </div>
  </div>

  <script>
    /** HTML-escape user-controlled strings before injecting into innerHTML. */
    function escapeHtml(str) {
      if (str == null) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
    }

    function switchTab(tab) {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      document.getElementById('tab-' + tab + '-btn').classList.add('active');
      document.getElementById('tab-' + tab).classList.add('active');
      if (tab === 'keys') loadKeys();
      if (tab === 'revenue') loadRevenue();
      if (tab === 'users') loadUsers();
      if (tab === 'maintenance') loadMaintenanceStatus();
    }

    function onSelectChange() {
      const val = document.getElementById('key-select').value;
      const customRow = document.getElementById('custom-name-row');
      customRow.style.display = val === '__custom__' ? 'flex' : 'none';
    }

    async function loadKeys() {
      try {
        const r = await fetch('/api/admin/keys');
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        renderKeys(data.keys);
      } catch (e) {
        document.getElementById('keys-list').innerHTML = '<p class="empty" style="color:#f87171">Failed to load keys: ' + e.message + '</p>';
      }
    }

    function renderKeys(keys) {
      const el = document.getElementById('keys-list');
      if (!keys.length) {
        el.innerHTML = '<p class="empty">No keys stored yet.</p>';
        return;
      }
      el.innerHTML = keys.map(k => \`
        <div class="key-row">
          <span class="key-name">\${escapeHtml(k.key_name)}</span>
          <span class="key-value">\${escapeHtml(k.masked_value)}</span>
          <span class="ts">Updated \${new Date(k.updated_at).toLocaleDateString()}</span>
          <div class="key-actions">
            <button class="del-btn" onclick="deleteKey('\${escapeHtml(k.key_name)}')">Delete</button>
          </div>
        </div>
      \`).join('');
    }

    async function saveKey() {
      const selectVal = document.getElementById('key-select').value;
      const keyName = selectVal === '__custom__'
        ? document.getElementById('custom-key-name').value.trim()
        : selectVal;
      const value = document.getElementById('key-value').value.trim();
      const msg = document.getElementById('form-msg');
      msg.className = 'msg';
      msg.textContent = '';

      if (!keyName) { msg.className = 'msg err'; msg.textContent = 'Select or enter a key name'; return; }
      if (!value) { msg.className = 'msg err'; msg.textContent = 'Enter the key value'; return; }

      try {
        const r = await fetch('/api/admin/keys', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key_name: keyName, value })
        });
        const data = await r.json();
        if (data.success) {
          msg.className = 'msg ok';
          msg.textContent = data.key_name + ' saved';
          document.getElementById('key-value').value = '';
          document.getElementById('key-select').value = '';
          document.getElementById('custom-name-row').style.display = 'none';
          await loadKeys();
        } else {
          msg.className = 'msg err';
          msg.textContent = data.message || 'Save failed';
        }
      } catch {
        msg.className = 'msg err';
        msg.textContent = 'Network error - try again';
      }
    }

    async function deleteKey(keyName) {
      if (!confirm('Delete ' + keyName + '? This cannot be undone.')) return;
      try {
        const r = await fetch('/api/admin/keys/' + encodeURIComponent(keyName), { method: 'DELETE' });
        const data = await r.json();
        if (data.success) {
          await loadKeys();
        } else {
          alert('Delete failed: ' + (data.message || 'unknown error'));
        }
      } catch {
        alert('Network error');
      }
    }

    async function loadRevenue() {
      try {
        const r = await fetch('/api/admin/keys/revenue');
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        const s = data.stats;
        document.getElementById('stat-revenue').textContent = '$' + parseFloat(s.total_revenue_usd || 0).toFixed(2);
        document.getElementById('stat-txns').textContent = s.total_transactions || 0;
        document.getElementById('stat-fivepacks').textContent = s.fivepack_count || 0;
        document.getElementById('stat-unlimited').textContent = s.unlimited_count || 0;
        renderTransactions(data.recent || []);
      } catch (e) {
        document.getElementById('revenue-list').innerHTML = '<p class="empty" style="color:#f87171">Failed to load revenue: ' + e.message + '</p>';
      }
    }

    function renderTransactions(txns) {
      const el = document.getElementById('revenue-list');
      if (!txns.length) {
        el.innerHTML = '<p class="empty">No transactions recorded yet. Check that the Stripe success URL is configured correctly.</p>';
        return;
      }
      el.innerHTML = txns.map(t => {
        const label = t.payment_type === 'fivepack' ? '5-Roast Pack' : 'Unlimited Plan';
        const amount = t.payment_type === 'fivepack' ? '$1.00' : '$5.00/mo';
        const icon = t.payment_type === 'fivepack' ? 'PACK' : 'SUB';
        const date = new Date(t.granted_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        return \`<div class="txn-row">
          <span class="txn-icon">\${icon}</span>
          <div class="txn-details">
            <div class="txn-email">\${escapeHtml(t.email)} - \${label}</div>
            <div class="txn-date">\${date}</div>
          </div>
          <span class="txn-amount">\${amount}</span>
        </div>\`;
      }).join('');
    }

    // Users

    async function loadUsers() {
      const search = document.getElementById('user-search').value.trim();
      const countEl = document.getElementById('users-count');
      const listEl = document.getElementById('users-list');
      listEl.innerHTML = '<p class="empty">Loading...</p>';
      countEl.textContent = '';

      try {
        const url = '/api/admin/users' + (search ? '?search=' + encodeURIComponent(search) : '');
        const r = await fetch(url);
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        countEl.textContent = data.users.length + ' user' + (data.users.length !== 1 ? 's' : '') + (search ? ' matching "' + search + '"' : '') + (data.users.length === 100 ? ' (max 100 shown)' : '');
        renderUsers(data.users);
      } catch (e) {
        listEl.innerHTML = '<p class="empty" style="color:#f87171">Failed to load users: ' + e.message + '</p>';
      }
    }

    const ROLE_LABELS = { super_admin: 'Super Admin', admin: 'Admin', moderator: 'Moderator', affiliate_partner: 'Affiliate', tester: 'Tester', user: 'User' };
    const ROLE_COLORS = { super_admin: '#f59e0b', admin: '#818cf8', moderator: '#34d399', affiliate_partner: '#38bdf8', tester: '#fb923c', user: '#555' };
    const IS_SUPER_ADMIN = ${isSuperAdmin ? 'true' : 'false'};

    function renderUsers(users) {
      const el = document.getElementById('users-list');
      if (!users.length) {
        el.innerHTML = '<p class="empty">No users found.</p>';
        return;
      }
      el.innerHTML = users.map(u => {
        const planBadge = u.plan === 'unlimited'
          ? '<span class="user-badge badge-unlimited">Unlimited</span>'
          : u.plan === 'fivepack'
            ? \`<span class="user-badge badge-fivepack">5-Pack (\${u.roast_credits} left)</span>\`
            : '<span class="user-badge badge-free">Free</span>';
        const role = u.role || 'user';
        const roleColor = ROLE_COLORS[role] || '#555';
        const roleLabel = ROLE_LABELS[role] || role;
        const roleBadge = \`<span style="font-size:11px;padding:2px 8px;border-radius:4px;font-weight:600;color:\${roleColor};border:1px solid \${roleColor}33;background:\${roleColor}11;">\${roleLabel}</span>\`;
        const date = new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const payments = u.payment_count > 0 ? \` - \${u.payment_count} payment\${u.payment_count !== '1' ? 's' : ''}\` : '';
        const safeEmail = escapeHtml(u.email);

        const roleSelector = IS_SUPER_ADMIN ? \`
          <select id="role-sel-\${u.id}" style="padding:4px 8px;background:#111;border:1px solid #333;border-radius:6px;color:#e5e5e5;font-size:12px;outline:none;">
            <option value="user"\${role==='user'?' selected':''}>User</option>
            <option value="tester"\${role==='tester'?' selected':''}>Tester</option>
            <option value="affiliate_partner"\${role==='affiliate_partner'?' selected':''}>Affiliate Partner</option>
            <option value="moderator"\${role==='moderator'?' selected':''}>Moderator</option>
            <option value="admin"\${role==='admin'?' selected':''}>Admin</option>
            <option value="super_admin"\${role==='super_admin'?' selected':''}>Super Admin</option>
          </select>
          <button class="grant-btn" onclick="changeRole(\${u.id})" style="background:#1c1c2a;color:#818cf8;border-color:#2a2a4a;">Set Role</button>
        \` : '';

        return \`<div class="user-row" id="user-\${u.id}">
          <div class="user-main">
            <span class="user-email" title="\${escapeHtml(u.email)}">\${escapeHtml(u.email)}</span>
            \${planBadge}
            \${roleBadge}
            <span class="user-meta">Joined \${date} \${payments}</span>
          </div>
          <div class="user-actions">
            <span class="user-credits">Credits: \${u.roast_credits} - Used this week: \${u.week_roast_count}</span>
            <input type="number" class="credits-input" id="credits-\${u.id}" placeholder="# credits" min="1" max="1000">
            <button class="grant-btn" onclick="grantCredits(\${u.id})">+ Grant Credits</button>
            \${roleSelector}
            <span class="action-msg" id="msg-\${u.id}"></span>
            <button class="del-btn" onclick="deleteUser(\${u.id}, '\${safeEmail}')">Delete</button>
          </div>
        </div>\`;
      }).join('');
    }

    async function changeRole(userId) {
      const sel = document.getElementById('role-sel-' + userId);
      const msgEl = document.getElementById('msg-' + userId);
      const newRole = sel ? sel.value : null;
      if (!newRole) return;
      if (msgEl) { msgEl.className = 'action-msg'; msgEl.textContent = 'Saving...'; }
      try {
        const r = await fetch('/api/admin/users/' + userId + '/role', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: newRole })
        });
        const data = await r.json();
        if (data.success) {
          if (msgEl) { msgEl.className = 'action-msg ok'; msgEl.textContent = 'Role updated'; }
          setTimeout(() => loadUsers(), 1500);
        } else {
          if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = data.message || 'Failed'; }
        }
      } catch {
        if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = 'Network error'; }
      }
    }

    async function deleteUser(userId, email) {
      if (!confirm('Delete account for ' + email + '?\\n\\nThis permanently removes all their data.')) return;
      const msgEl = document.getElementById('msg-' + userId);
      try {
        const r = await fetch('/api/admin/users/' + userId, { method: 'DELETE' });
        const data = await r.json();
        if (data.success) {
          const row = document.getElementById('user-' + userId);
          if (row) row.remove();
          const countEl = document.getElementById('users-count');
          if (countEl) {
            const cur = parseInt(countEl.textContent) || 0;
            countEl.textContent = countEl.textContent.replace(/^\\d+/, Math.max(0, cur - 1));
          }
        } else {
          if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = data.message || 'Delete failed'; }
        }
      } catch {
        if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = 'Network error'; }
      }
    }

    async function grantCredits(userId) {
      const input = document.getElementById('credits-' + userId);
      const msgEl = document.getElementById('msg-' + userId);
      const credits = parseInt(input.value);
      if (!credits || credits < 1) {
        if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = 'Enter a valid number'; }
        return;
      }
      if (msgEl) { msgEl.className = 'action-msg'; msgEl.textContent = 'Saving...'; }
      try {
        const r = await fetch('/api/admin/users/' + userId + '/credits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credits })
        });
        const data = await r.json();
        if (data.success) {
          if (msgEl) { msgEl.className = 'action-msg ok'; msgEl.textContent = credits + ' credits granted'; }
          input.value = '';
          setTimeout(() => loadUsers(), 1500);
        } else {
          if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = data.message || 'Failed'; }
        }
      } catch {
        if (msgEl) { msgEl.className = 'action-msg err'; msgEl.textContent = 'Network error'; }
      }
    }

    async function logout() {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      window.location.href = '/admin/login';
    }

    // Maintenance mode

    async function loadMaintenanceStatus() {
      try {
        const r = await fetch('/api/admin/maintenance');
        const data = await r.json();
        if (!data.success) throw new Error(data.message);
        renderMaintenanceStatus(data.enabled);
      } catch (e) {
        document.getElementById('maint-status-text').textContent = 'Failed to load: ' + e.message;
      }
    }

    function renderMaintenanceStatus(enabled) {
      const statusText = document.getElementById('maint-status-text');
      const label = document.getElementById('maint-label');
      const btn = document.getElementById('maint-toggle-btn');

      if (enabled) {
        statusText.innerHTML = '<strong style="color:#f87171">MAINTENANCE ON</strong> - visitors see the downtime page';
        label.textContent = 'Turn OFF';
        label.style.color = '#4ade80';
        btn.textContent = 'Disable Maintenance';
        btn.style.background = '#1c2a1c';
        btn.style.color = '#4ade80';
        btn.style.border = '1px solid #2a4a2a';
      } else {
        statusText.innerHTML = '<strong style="color:#4ade80">SITE LIVE</strong> - everything is running normally';
        label.textContent = 'Turn ON';
        label.style.color = '#f87171';
        btn.textContent = 'Enable Maintenance';
        btn.style.background = '#3f1010';
        btn.style.color = '#f87171';
        btn.style.border = '1px solid #6b1a1a';
      }
    }

    async function toggleMaintenance() {
      const msgEl = document.getElementById('maint-msg');
      msgEl.className = 'msg';
      msgEl.textContent = '';

      // Check current state to know what to toggle to
      let currentEnabled = false;
      try {
        const check = await fetch('/api/admin/maintenance');
        const checkData = await check.json();
        currentEnabled = checkData.enabled;
      } catch {
        msgEl.className = 'msg err';
        msgEl.textContent = 'Could not read current state - try again';
        return;
      }

      const newEnabled = !currentEnabled;
      const action = newEnabled ? 'enable' : 'disable';
      if (!confirm(\`Are you sure you want to \${action} maintenance mode?\${newEnabled ? '\\n\\nThis will redirect ALL visitors to the maintenance page.' : ''}\`)) return;

      try {
        const r = await fetch('/api/admin/maintenance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: newEnabled })
        });
        const data = await r.json();
        if (data.success) {
          renderMaintenanceStatus(data.enabled);
          msgEl.className = 'msg ok';
          msgEl.textContent = data.enabled ? 'Maintenance mode enabled.' : 'Site is live again.';
          setTimeout(() => { msgEl.textContent = ''; }, 4000);
        } else {
          msgEl.className = 'msg err';
          msgEl.textContent = data.message || 'Failed to toggle';
        }
      } catch {
        msgEl.className = 'msg err';
        msgEl.textContent = 'Network error - try again';
      }
    }

    switchTab('${activeTab}');
  </script>
</body>
</html>`;
}

module.exports = { renderLogin, renderDashboard };


