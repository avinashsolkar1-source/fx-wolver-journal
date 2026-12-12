/* FX WOLVER Journal: server-verified admin dashboard. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const fmtDate = value => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  };
  let controlCenter = null;
  let loading = false;

  function showGate(title, message, retry = false) {
    const gate = $('adminGate');
    const body = $('adminBody');
    if (gate) { gate.hidden = false; gate.style.display = ''; }
    if (body) { body.hidden = true; body.style.display = 'none'; }
    if ($('agTitle')) $('agTitle').textContent = title;
    if ($('agText')) $('agText').textContent = message;
    if ($('agForm')) $('agForm').hidden = true;
    let retryButton = $('fxwAdminRetry');
    if (retry && gate) {
      if (!retryButton) {
        retryButton = document.createElement('button');
        retryButton.type = 'button';
        retryButton.id = 'fxwAdminRetry';
        retryButton.className = 'btn-primary';
        retryButton.textContent = 'Retry Admin Verification';
        retryButton.style.marginTop = '12px';
        gate.appendChild(retryButton);
        retryButton.addEventListener('click', () => loadAdmin());
      }
      retryButton.hidden = false;
    } else if (retryButton) retryButton.hidden = true;
  }

  function metricCard(label, value) {
    return '<div class="card"><div class="l">' + esc(label) +
      '</div><div class="v">' + esc(value ?? 0) + '</div></div>';
  }

  function renderUsers(users) {
    const search = ($('fxwAdminSearch')?.value || '').trim().toLowerCase();
    const filtered = (Array.isArray(users) ? users : []).filter(user => {
      const haystack = [user.email, user.display_name, user.role, user.user_id]
        .join(' ').toLowerCase();
      return haystack.includes(search);
    });
    const body = $('fxwAdminUsersBody');
    if (!body) return;
    body.innerHTML = filtered.map(user => {
      const status = user.last_sign_in_at ? 'Signed in' : 'Not signed in yet';
      return '<tr>' +
        '<td><b>' + esc(user.display_name || '—') + '</b><br><small>' + esc(user.email || '') + '</small></td>' +
        '<td>' + esc(user.role || 'trader') + '</td>' +
        '<td>' + esc(fmtDate(user.created_at)) + '</td>' +
        '<td>' + esc(fmtDate(user.last_sign_in_at)) + '</td>' +
        '<td>' + esc(status) + '</td>' +
        '<td>' + esc(user.accounts_count ?? 0) + '</td>' +
        '<td>' + esc(user.trades_count ?? 0) + '</td>' +
        '</tr>';
    }).join('');
    const empty = $('fxwAdminUsersEmpty');
    if (empty) {
      empty.hidden = filtered.length !== 0;
      empty.textContent = search ? 'No users match this search.' : 'No users found.';
    }
  }

  function renderAudit(data) {
    const users = Array.isArray(data.users) ? data.users : [];
    const emailById = new Map(users.map(user => [user.user_id, user.email || user.user_id]));
    const rows = [];
    (Array.isArray(data.recent_logins) ? data.recent_logins : []).forEach(item => {
      rows.push({
        date: item.created_at,
        who: item.email || item.user_id || '—',
        action: item.action || 'Authentication event',
        target: item.provider || 'Auth',
        detail: item.ip_address || item.user_agent || ''
      });
    });
    (Array.isArray(data.recent_terminal_events) ? data.recent_terminal_events : []).forEach(item => {
      rows.push({
        date: item.created_at,
        who: emailById.get(item.user_id) || item.user_id || '—',
        action: item.event || 'Terminal event',
        target: item.account_id || '—',
        detail: item.data ? JSON.stringify(item.data) : ''
      });
    });
    rows.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    const body = $('fxwAdminAuditBody');
    if (!body) return;
    body.innerHTML = rows.slice(0, 150).map(item =>
      '<tr><td>' + esc(fmtDate(item.date)) + '</td><td>' + esc(item.who) +
      '</td><td>' + esc(item.action) + '</td><td>' + esc(item.target) +
      '</td><td><small>' + esc(item.detail) + '</small></td></tr>'
    ).join('');
    const empty = $('fxwAdminAuditEmpty');
    if (empty) empty.hidden = rows.length !== 0;
  }

  function renderDashboard(data) {
    const m = data.metrics || {};
    const body = $('adminBody');
    if (!body) return;
    body.innerHTML = `
      <div class="subtabs" style="margin-bottom:14px">
        <button type="button" class="on" data-fxw-admin-tab="overview">Overview</button>
        <button type="button" data-fxw-admin-tab="users">Users</button>
        <button type="button" data-fxw-admin-tab="audit">Login &amp; audit activity</button>
        <button type="button" data-fxw-admin-tab="trades">Trades &amp; accounts</button>
        <button type="button" data-fxw-admin-tab="grant">Grant access</button>
        <span class="spacer"></span>
        <button type="button" data-fxw-admin-refresh>Refresh</button>
      </div>

      <section data-fxw-admin-pane="overview">
        <div class="stats">
          ${metricCard('Total users', m.total_users)}
          ${metricCard('Admin users', m.admin_users)}
          ${metricCard('Trader users', m.trader_users)}
          ${metricCard('Partner users', m.partner_users)}
          ${metricCard('Active sessions', m.sessions_active)}
          ${metricCard('Total profiles', m.total_profiles)}
        </div>
        <div class="card" style="margin-top:12px">
          <div class="l">ACCOUNT &amp; TRADE SUMMARY</div>
          <div class="stats" style="margin-top:10px">
            ${metricCard('Total accounts', m.accounts_total)}
            ${metricCard('Active accounts', m.accounts_active)}
            ${metricCard('Passed accounts', m.accounts_passed)}
            ${metricCard('Failed accounts', m.accounts_failed)}
            ${metricCard('Total trades', m.trades_total)}
            ${metricCard('Open / closed trades', (m.trades_open ?? 0) + ' / ' + (m.trades_closed ?? 0))}
          </div>
        </div>
        <p class="muted" style="margin-top:10px">Last updated: ${esc(fmtDate(data.generated_at))}. Admin permissions are checked by Supabase on every admin request.</p>
      </section>

      <section data-fxw-admin-pane="users" hidden>
        <div class="toolbar" style="margin-bottom:10px">
          <input id="fxwAdminSearch" type="search" placeholder="Search name, email or role">
          <button type="button" data-fxw-export-users>Export users CSV</button>
        </div>
        <div class="tablewrap">
          <table style="min-width:850px">
            <thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Last sign-in</th><th>Status</th><th>Accounts</th><th>Trades</th></tr></thead>
            <tbody id="fxwAdminUsersBody"></tbody>
          </table>
          <div class="empty" id="fxwAdminUsersEmpty" hidden></div>
        </div>
        <p class="muted">This is a read-only account list. Role or account changes must go through separately protected admin actions.</p>
      </section>

      <section data-fxw-admin-pane="audit" hidden>
        <div class="tablewrap">
          <table style="min-width:800px">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
            <tbody id="fxwAdminAuditBody"></tbody>
          </table>
          <div class="empty" id="fxwAdminAuditEmpty" hidden>No recent activity was returned.</div>
        </div>
      </section>

      <section data-fxw-admin-pane="trades" hidden>
        <div class="stats">
          ${metricCard('Total accounts', m.accounts_total)}
          ${metricCard('Active accounts', m.accounts_active)}
          ${metricCard('Total trades', m.trades_total)}
          ${metricCard('Open trades', m.trades_open)}
          ${metricCard('Closed trades', m.trades_closed)}
          ${metricCard('Total events', m.events_total)}
        </div>
        <p class="muted" style="margin-top:10px">This dashboard currently receives aggregate trade/account metrics. A detailed all-trades list is not exposed by the current admin control-center RPC.</p>
      </section>

      <section data-fxw-admin-pane="grant" hidden>
        <div class="card">
          <div class="l">GRANT WEBSITE ACCESS</div>
          <h3 style="margin:8px 0">Give a role to an existing account</h3>
          <p class="muted">The person must first create an account on FX WOLVER Journal and verify their email. Then enter the same email address here.</p>
          <form id="fxwGrantAccessForm" style="display:grid;gap:10px;max-width:520px">
            <div>
              <label for="fxwGrantEmail">User email</label>
              <input id="fxwGrantEmail" type="email" autocomplete="email" required placeholder="user@example.com">
            </div>
            <div>
              <label for="fxwGrantRole">Access role</label>
              <select id="fxwGrantRole">
                <option value="trader" selected>Trader — regular journal account</option>
                <option value="partner">Partner — partner dashboard access</option>
                <option value="admin">Admin — full administration access</option>
              </select>
            </div>
            <button type="submit" class="btn-primary" id="fxwGrantSubmit">Grant access</button>
            <p class="muted" id="fxwGrantStatus" role="status" aria-live="polite" style="margin:0"></p>
          </form>
        </div>
        <div class="card" style="margin-top:12px">
          <div class="l">ROLE DETAILS</div>
          <p class="muted"><b>Trader:</b> normal user access to their own journal.</p>
          <p class="muted"><b>Partner:</b> partner role; Supabase automatically creates a partner code when one is not already set.</p>
          <p class="muted"><b>Admin:</b> full admin access to user and account administration. Only grant this to a person you trust.</p>
        </div>
        <div class="card" style="margin-top:12px">
          <div class="l">IMPORTANT</div>
          <p class="muted">This control changes the role of an existing registered account. It does not create a login/password for someone and does not generate paid-plan or redemption codes.</p>
        </div>
      </section>
    `;
    renderUsers(data.users);
    renderAudit(data);
    setAdminPane('overview');
  }

  function setAdminPane(name) {
    document.querySelectorAll('[data-fxw-admin-pane]').forEach(pane => {
      pane.hidden = pane.dataset.fxwAdminPane !== name;
    });
    document.querySelectorAll('[data-fxw-admin-tab]').forEach(button => {
      button.classList.toggle('on', button.dataset.fxwAdminTab === name);
    });
  }

  function exportUsers() {
    const users = Array.isArray(controlCenter?.users) ? controlCenter.users : [];
    const cols = ['email', 'display_name', 'role', 'created_at', 'last_sign_in_at', 'accounts_count', 'trades_count'];
    const csvCell = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [cols.join(','), ...users.map(user => cols.map(col => csvCell(user[col])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fxwolver-users.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function loadAdmin() {
    if (loading) return;
    loading = true;
    try {
      showGate('Verifying admin access…', 'Checking your signed-in session and Admin permission with Supabase.');
      if (!window.supabaseClient) throw new Error('Supabase client did not load. Refresh the page and try again.');
      const sessionResult = await supabaseClient.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      if (!sessionResult.data?.session?.user) throw new Error('Your session has expired. Sign out, sign in again, then open Admin.');
      let timer;
      const rpcResult = await Promise.race([
        supabaseClient.rpc('fxw_admin_control_center'),
        new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error('Admin verification timed out after 20 seconds. Check your connection and retry.')), 20000); })
      ]).finally(() => window.clearTimeout(timer));
      const { data, error } = rpcResult;
      if (error) throw error;
      if (!data || typeof data !== 'object' || !data.metrics) throw new Error('Supabase returned an unexpected Admin response. Please retry.');
      controlCenter = data;
      const gate = $('adminGate');
      const body = $('adminBody');
      if (!body) throw new Error('Admin page container was not found. The page assets may be out of sync; refresh the website.');
      if (gate) { gate.hidden = true; gate.style.display = 'none'; }
      body.hidden = false;
      body.style.display = '';
      const retryButton = $('fxwAdminRetry');
      if (retryButton) retryButton.hidden = true;
    } catch (error) {
      console.error('FXW admin dashboard:', error);
      const raw = error?.message || 'Supabase rejected the admin request.';
      const message = /42501|admin access required|permission denied/i.test(raw)
        ? 'Supabase is not recognizing this signed-in session as Admin. Sign out, sign back in with the owner account, then retry. Your Admin role is still assigned in the database.'
        : raw;
      showGate('Admin dashboard could not be opened', message, true);
    } finally {
      loading = false;
    }
  }

  // Load admin data when the user opens the Admin tab. This direct click
  // handler is deliberately independent of the app startup hook below.
  document.addEventListener('click', event => {
    if (event.target.closest('#adminTab, [data-tab="admin"]')) {
      window.setTimeout(() => {
        if (!controlCenter) loadAdmin();
      }, 0);
    }
  }, true);

  document.addEventListener('click', event => {
    const tab = event.target.closest('[data-fxw-admin-tab]');
    if (tab) setAdminPane(tab.dataset.fxwAdminTab);
    if (event.target.closest('[data-fxw-admin-refresh]')) loadAdmin();
    if (event.target.closest('[data-fxw-export-users]')) exportUsers();
  });
  document.addEventListener('submit', async event => {
    const form = event.target.closest('#fxwGrantAccessForm');
    if (!form) return;
    event.preventDefault();

    const email = ($('fxwGrantEmail')?.value || '').trim().toLowerCase();
    const role = $('fxwGrantRole')?.value || 'trader';
    const status = $('fxwGrantStatus');
    const button = $('fxwGrantSubmit');

    if (!email) {
      if (status) status.textContent = 'Please enter the user email address.';
      return;
    }
    if (!['trader', 'partner', 'admin'].includes(role)) {
      if (status) status.textContent = 'Invalid access role selected.';
      return;
    }
    if (role === 'admin' && !window.confirm('You are granting FULL ADMIN access to ' + email + '. They will be able to administer users and accounts. Continue?')) {
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = 'Applying access…';
    }
    if (status) status.textContent = 'Checking the account and updating its role securely…';

    try {
      const { error } = await supabaseClient.rpc('fxw_admin_set_role_by_email', {
        p_email: email,
        p_role: role
      });
      if (error) throw error;

      await loadAdmin();
      setAdminPane('grant');
      const refreshedStatus = $('fxwGrantStatus');
      if (refreshedStatus) {
        refreshedStatus.textContent = 'Success: ' + email + ' now has the ' + role.toUpperCase() + ' role.';
      }
      if ($('fxwGrantEmail')) $('fxwGrantEmail').value = '';
    } catch (error) {
      console.error('FXW grant access:', error);
      const message = error?.message || 'Could not update this account.';
      if (status) {
        status.textContent = /FXW_NOT_FOUND|no user with that email/i.test(message)
          ? 'No account was found with this email. Ask the person to sign up and verify their email first, then try again.'
          : /FXW_FORBIDDEN|admin access required|42501/i.test(message)
            ? 'Supabase rejected this action. Sign out and sign back in with the owner Admin account.'
            : message;
      }
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Grant access';
      }
    }
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'fxwAdminSearch') renderUsers(controlCenter?.users || []);
  });

  const refresh = $('adminRefresh');
  if (refresh) refresh.addEventListener('click', loadAdmin);
  const legacyUsers = $('qaUsers');
  if (legacyUsers) legacyUsers.addEventListener('click', () => setAdminPane('users'));
  const legacyExport = $('qaExport');
  if (legacyExport) legacyExport.addEventListener('click', exportUsers);

  window.FXWAdminLoad = loadAdmin;

  const originalStartApp = window.startApp;
  if (typeof originalStartApp === 'function') {
    window.startApp = async function () {
      const result = await originalStartApp.apply(this, arguments);
      if (result === 'ok' && $('adminTab') && !$('adminTab').hidden) {
        await loadAdmin();
      }
      return result;
    };
  }
})();

// Admin visibility hotfix marker
