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
      if (typeof supabaseClient === 'undefined' || !supabaseClient) throw new Error('Supabase client did not load. Check that the Supabase setup script loaded before Admin.');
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
      if (window.FXWAdminRender) await window.FXWAdminRender(data);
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


/* FXW Admin Control Center: live data and guarded management actions. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = v => '₹' + Number(v || 0).toLocaleString('en-IN');
  const date = v => v ? new Date(v).toLocaleString() : '—';
  const rpc = async (name, args={}) => {
    const {data,error}=await supabaseClient.rpc(name,args);
    if(error) throw error;
    return data;
  };
  let snapshot = null, users = [], plans = [], accounts = [], trades = [], entitlements = [], audit = [];
  let bound = false;

  function card(label,value,sub='') {
    return '<div class="card"><div class="l">'+esc(label)+'</div><div class="v">'+esc(value ?? 0)+'</div>'+(sub?'<small class="muted">'+esc(sub)+'</small>':'')+'</div>';
  }
  function addPanel(id,title,html) {
    if($(id)) return;
    const body=$('adminBody'), panel=document.createElement('section');
    panel.id=id; panel.className='atab'; panel.hidden=true;
    panel.innerHTML=html;
    body.appendChild(panel);
    const tabs=$('adminTabs'), b=document.createElement('button');
    b.type='button'; b.dataset.at=id.replace('at-',''); b.textContent=title;
    tabs.insertBefore(b,tabs.querySelector('.spacer'));
  }
  function ensurePanels() {
    addPanel('at-accounts','Accounts', '<div class="toolbar"><input id="fxwAccSearch" placeholder="Search email, account or status"><span class="spacer"></span><button id="fxwAccRefresh" type="button">Refresh accounts</button></div><div class="tablewrap"><table style="min-width:900px"><thead><tr><th>Owner</th><th>Account</th><th>Plan</th><th>Status</th><th>Balance / Start</th><th>Phase</th><th>Admin action</th></tr></thead><tbody id="fxwAccBody"></tbody></table><div class="empty" id="fxwAccEmpty" hidden>No accounts found.</div></div>');
    addPanel('at-memberships','Memberships', '<div class="card"><div class="l">GRANT / RENEW / CHANGE ACCESS</div><div class="g" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:10px"><label>User email<input id="fxwEntEmail" type="email" placeholder="registered user email"></label><label>Plan<select id="fxwEntPlan"></select></label><label>Duration (days)<input id="fxwEntDays" type="number" min="1" max="3650" value="30"></label><label>Action<select id="fxwEntAction"><option value="grant">Grant new access</option><option value="renew">Renew / extend</option><option value="upgrade">Upgrade</option><option value="downgrade">Downgrade</option><option value="suspend">Suspend</option><option value="revoke">Revoke</option></select></label></div><div class="toolbar" style="margin-top:10px"><button id="fxwEntApply" class="btn-primary" type="button">Apply membership action</button><span id="fxwEntStatus" class="muted" role="status"></span></div></div><div class="tablewrap" style="margin-top:12px"><table style="min-width:760px"><thead><tr><th>User</th><th>Plan</th><th>Status</th><th>Starts</th><th>Expires</th></tr></thead><tbody id="fxwEntBody"></tbody></table></div>');
    addPanel('at-plans','Plans & pricing', '<div class="card"><div class="l">PUBLIC MEMBERSHIP PLANS</div><p class="muted">Changes here update the plan cards shown inside Profile. Prices are INR.</p><div id="fxwPlanRows" style="display:grid;gap:10px"></div><div class="toolbar" style="margin-top:12px"><span id="fxwPlanStatus" class="muted" role="status"></span></div></div>');
    addPanel('at-security','Security', '<div class="card"><div class="l">TRADE QUOTE VERIFICATION</div><p class="muted">Controls how incoming trade prices are checked against quote data. Enforce mode requires a server-side quote secret already configured.</p><div class="g" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px"><label>Verification mode<select id="fxwQuoteMode"><option value="off">Off</option><option value="flag">Flag suspicious prices</option><option value="enforce">Enforce verification</option></select></label><label>Price tolerance (%)<input id="fxwQuoteTolerance" type="number" min="0.01" max="5" step="0.01"></label><label>Maximum quote age (seconds)<input id="fxwQuoteAge" type="number" min="10" max="900" step="1"></label></div><div class="toolbar" style="margin-top:10px"><button id="fxwQuoteSave" type="button" class="btn-primary">Save security settings</button><span id="fxwQuoteStatus" class="muted" role="status"></span></div><p class="muted" id="fxwQuoteSecretState"></p></div><div class="card" style="margin-top:12px"><div class="l">RECENT ACTIVE SESSIONS</div><div class="tablewrap"><table style="min-width:650px"><thead><tr><th>User</th><th>Device</th><th>Started</th><th>Last seen</th></tr></thead><tbody id="fxwSessionBody"></tbody></table></div><p class="muted">Sessions are shown for security review. Session revocation is not exposed here because browser access tokens need server-side revocation handling.</p></div>');
    const ent=$('fxwEntPlan');
    if(ent) ent.innerHTML='<option value="basic">Basic</option><option value="pro">Pro</option><option value="premium">Pro Max</option>';
  }
  function renderOverview(data) {
    const m=data.metrics||{}, host=$('adminStats');
    if(host) host.innerHTML=[
      card('Total users',m.total_users),card('Admin users',m.admin_users),card('Trader users',m.trader_users),card('Partner users',m.partner_users),
      card('Active sessions',m.sessions_active),card('Total accounts',m.accounts_total),card('Active accounts',m.accounts_active),
      card('Passed / failed',String(m.accounts_passed||0)+' / '+String(m.accounts_failed||0)),card('Journal + account trades',trades.length),
      card('Open / closed trades',String(m.trades_open||0)+' / '+String(m.trades_closed||0)),card('Journal events',m.events_total),card('Profiles',m.total_profiles)
    ].join('');
    const dist=$('adminPlans');
    if(dist) {
      const counts={};
      entitlements.filter(e=>e.status==='active').forEach(e=>{const k=e.plan_name||e.plan_id||'Unknown';counts[k]=(counts[k]||0)+1;});
      const paidUsers=entitlements.filter(e=>e.status==='active').length;
      counts.Basic=Math.max(0,users.length-paidUsers);
      dist.innerHTML=plans.map(p=>'<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)"><span>'+esc(p.name)+'</span><b>'+esc(counts[p.name]||0)+' users</b><span>'+money(p.price_inr)+'</span></div>').join('')||'<span class="muted">No plans found.</span>';
    }
  }
  function renderUsers() {
    const body=$('auBody'); if(!body)return;
    const q=($('auSearch')?.value||'').trim().toLowerCase(), roleFilter=$('auStatus')?.value||'';
    const planFilter=$('auPlan')?.value||'';
    const planSelect=$('auPlan');
    if(planSelect&&!planSelect.dataset.fxwPlans){planSelect.innerHTML='<option value="">All plans</option>'+plans.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');planSelect.dataset.fxwPlans='1';}
    const statusSelect=$('auStatus');
    if(statusSelect&&!statusSelect.dataset.fxwRoles){statusSelect.innerHTML='<option value="">All roles</option><option value="admin">Admins</option><option value="partner">Partners</option><option value="trader">Traders</option>';statusSelect.dataset.fxwRoles='1';}
    const rows=users.filter(u=>{
      const ent=entitlements.find(e=>e.user_id===u.user_id&&e.status==='active');
      const plan=(ent?.plan_id||'basic').toLowerCase();
      const role=(u.role||'trader').toLowerCase();
      const match=([u.email,u.display_name,u.user_id,role].join(' ').toLowerCase().includes(q));
      const statusOk=!roleFilter||(roleFilter==='admin'?role==='admin':roleFilter==='disabled'?false:roleFilter==='active'?true:role===roleFilter);
      return match&&statusOk&&(!planFilter||plan===planFilter);
    });
    body.innerHTML=rows.map(u=>{
      const ent=entitlements.find(e=>e.user_id===u.user_id&&e.status==='active');
      const plan=ent?.plan_name||'Basic';
      const owner=(u.email||'').toLowerCase()==='avinashsolkar1@gmail.com';
      return '<tr><td><b>'+esc(u.display_name||'User')+'</b><br><small>'+esc(u.email)+'</small></td><td>'+esc(plan)+'</td><td>'+esc(date(u.created_at))+'</td><td>'+esc(date(u.last_sign_in_at))+'</td><td><span class="pill">'+esc(u.role||'trader')+'</span></td><td><select data-role-user="'+esc(u.email)+'" aria-label="Change role for '+esc(u.email)+'"><option value="trader" '+(u.role==='trader'?'selected':'')+'>Trader</option><option value="partner" '+(u.role==='partner'?'selected':'')+'>Partner</option><option value="admin" '+(u.role==='admin'?'selected':'')+'>Admin</option></select> <button type="button" data-save-role="'+esc(u.email)+'" '+(owner?'disabled title="Primary owner is protected"':'')+'>Save role</button> <button type="button" data-manage-user="'+esc(u.email)+'">Membership</button> <button type="button" data-export-user="'+esc(u.user_id)+'">Export data</button></td></tr>';
    }).join('');
    const empty=$('auEmpty');if(empty)empty.style.display=rows.length?'none':'';
    const exportBtn=$('auExport'); if(exportBtn&&!exportBtn.dataset.fxwBound){exportBtn.dataset.fxwBound='1';exportBtn.addEventListener('click',exportUsers);}
  }
  function exportUsers(){
    const cols=['email','display_name','role','created_at','last_sign_in_at','accounts_count','trades_count'];
    const cell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const csv=[cols.join(','),...users.map(u=>cols.map(k=>cell(u[k])).join(','))].join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='fx-wolver-users.csv';a.click();URL.revokeObjectURL(url);
  }
  function renderTrades(){
    const body=$('atBody');if(!body)return;
    const q=($('atSearch')?.value||'').trim().toLowerCase();
    const rows=trades.filter(t=>[t.email,t.symbol,t.side,t.status,t.mindset,t.setup].join(' ').toLowerCase().includes(q));
    body.innerHTML=rows.map(t=>'<tr><td>'+esc(t.email||t.user_id)+'</td><td>'+esc(date(t.opened_at||t.date))+'</td><td><b>'+esc(t.symbol)+'</b></td><td>'+esc(t.side)+'</td><td>'+esc(t.pnl??'—')+'</td><td>'+esc(t.mindset||t.reason||'—')+'</td><td>'+esc(t.source||'Journal')+'</td></tr>').join('');
    const count=$('atCount');if(count)count.textContent=rows.length+' shown · '+trades.length+' loaded';
    const empty=$('atEmpty');if(empty)empty.style.display=rows.length?'none':'';
  }
  function renderAccounts(){
    const body=$('fxwAccBody');if(!body)return;
    const q=($('fxwAccSearch')?.value||'').trim().toLowerCase();
    const rows=accounts.filter(a=>[a.email,a.id,a.status,a.plan_id].join(' ').toLowerCase().includes(q));
    body.innerHTML=rows.map(a=>'<tr><td>'+esc(a.email||a.user_id)+'</td><td><small>'+esc(a.id)+'</small></td><td>'+esc(a.plan_id)+'</td><td>'+esc(a.status)+'</td><td>'+esc(a.balance)+' / '+esc(a.start_balance)+'</td><td>'+esc(a.phase)+' · attempt '+esc(a.attempt)+'</td><td><select data-account-status="'+esc(a.id)+'"><option value="active" '+(a.status==='active'?'selected':'')+'>Active</option><option value="passed" '+(a.status==='passed'?'selected':'')+'>Passed</option><option value="failed" '+(a.status==='failed'?'selected':'')+'>Failed</option></select> <button type="button" data-save-account="'+esc(a.id)+'">Apply</button></td></tr>').join('');
    const empty=$('fxwAccEmpty');if(empty)empty.hidden=rows.length>0;
  }
  function renderEntitlements(){
    const body=$('fxwEntBody');if(!body)return;
    body.innerHTML=entitlements.map(e=>'<tr><td>'+esc(e.email)+'</td><td>'+esc(e.plan_name)+'</td><td>'+esc(e.status)+'</td><td>'+esc(date(e.starts_at))+'</td><td>'+esc(date(e.expires_at))+'</td></tr>').join('');
  }
  function renderPlans(){
    const host=$('fxwPlanRows');if(!host)return;
    host.innerHTML=plans.map(p=>{
      const term=p.id==='plan-five'
        ? '<label>Duration (years)<select data-plan-years="'+esc(p.id)+'">'+Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'" '+(Number(p.duration_years||5)===i+1?'selected':'')+'>'+(i+1)+' '+(i===0?'year':'years')+'</option>').join('')+'</select></label>'
        : '<label>Duration (months)<select data-plan-months="'+esc(p.id)+'">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'" '+(Number(p.duration_months||1)===i+1?'selected':'')+'>'+(i+1)+' '+(i===0?'month':'months')+'</option>').join('')+'</select></label>';
      return '<div class="card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;align-items:end"><label>Plan name<input type="text" maxlength="80" value="'+esc(p.name)+'" data-plan-name="'+esc(p.id)+'"></label><label>Price (₹)<input type="number" min="0" max="1000000" step="1" value="'+esc(p.price_inr)+'" data-plan-price="'+esc(p.id)+'"></label>'+term+'<label>Visible<select data-plan-active="'+esc(p.id)+'"><option value="true" '+(p.active?'selected':'')+'>Active</option><option value="false" '+(!p.active?'selected':'')+'>Hidden</option></select></label><button type="button" data-save-plan="'+esc(p.id)+'">Save plan</button></div>';
    }).join('');
  }
  function renderAudit(){
    const body=$('auditBody');if(!body)return;
    const rows=[...audit];
    (snapshot?.recent_logins||[]).forEach(x=>rows.push({at:x.created_at,actor:x.email||x.user_id,action:'login: '+(x.action||'auth event'),target_type:'Auth',target_id:x.provider||'—',detail:{ip:x.ip_address,user_agent:x.user_agent}}));
    (snapshot?.recent_terminal_events||[]).forEach(x=>rows.push({at:x.created_at,actor:x.user_id,action:'terminal: '+x.event,target_type:'Account',target_id:x.account_id||'—',detail:x.data||{}}));
    rows.sort((a,b)=>new Date(b.at||0)-new Date(a.at||0));
    body.innerHTML=rows.slice(0,300).map(a=>'<tr><td>'+esc(date(a.at))+'</td><td>'+esc(a.actor)+'</td><td>'+esc(a.action)+'</td><td>'+esc(a.target_type)+' · '+esc(a.target_id)+'</td><td><small>'+esc(JSON.stringify(a.detail||{}))+'</small></td></tr>').join('');
    const empty=$('auditEmpty');if(empty)empty.style.display=rows.length?'none':'';
  }
  function renderSecurity(data, quote) {
    if($('fxwQuoteMode')) $('fxwQuoteMode').value=quote?.mode||'flag';
    if($('fxwQuoteTolerance')) $('fxwQuoteTolerance').value=quote?.tolerance_pct||'0.15';
    if($('fxwQuoteAge')) $('fxwQuoteAge').value=quote?.max_age_s||120;
    if($('fxwQuoteSecretState')) $('fxwQuoteSecretState').textContent=quote?.secret_set?'Quote secret: configured (value hidden).':'Quote secret: not configured. Enforce mode cannot be enabled until configured securely.';
    const body=$('fxwSessionBody');
    if(body) body.innerHTML=(data.active_sessions||[]).map(s=>'<tr><td>'+esc(s.email||s.user_id)+'</td><td>'+esc(s.device_label||s.user_agent||'Unknown device')+'</td><td>'+esc(date(s.started_at))+'</td><td>'+esc(date(s.last_seen_at))+'</td></tr>').join('')||'<tr><td colspan="4">No active sessions.</td></tr>';
  }
  async function refreshAll(data){
    snapshot=data;users=Array.isArray(data.users)?data.users:[];
    ensurePanels();
    const results=await Promise.allSettled([
      rpc('fxw_admin_list_plans'),rpc('fxw_admin_list_entitlements'),
      rpc('fxw_admin_list_all_trades',{p_limit:500,p_offset:0}),
      rpc('fxw_admin_list_accounts',{p_limit:500,p_offset:0}),
      rpc('fxw_admin_access_audit'),
      rpc('fxw_admin_quote_config',{p_mode:null,p_tolerance_pct:null,p_max_age_s:null}),
      rpc('fxw_admin_list_users',{p_limit:500,p_offset:0})
    ]);
    const val=(i)=>results[i].status==='fulfilled'?results[i].value:[];
    plans=val(0)||[];entitlements=val(1)||[];trades=val(2)||[];accounts=val(3)||[];audit=val(4)||[];users=val(6)||users;
    const membershipPlan=$('fxwEntPlan');if(membershipPlan){const selected=membershipPlan.value;membershipPlan.innerHTML=plans.filter(p=>p.active).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+money(p.price_inr)+'</option>').join('');if(plans.some(p=>p.id===selected&&p.active))membershipPlan.value=selected;}
    renderOverview(data);renderUsers();renderTrades();renderAccounts();renderEntitlements();renderPlans();renderAudit();renderSecurity(data,val(5));
    const errors=results.map((r,i)=>r.status==='rejected'?r.reason?.message||('Load '+i+' failed'):null).filter(Boolean);
    if(errors.length) console.warn('Some Admin sections could not load:',errors);
    bindControls();
  }
  function bindControls(){
    if(bound)return;bound=true;
    document.addEventListener('input',e=>{
      if(['auSearch','auPlan','auStatus'].includes(e.target.id))renderUsers();
      if(e.target.id==='atSearch')renderTrades();
      if(e.target.id==='fxwAccSearch')renderAccounts();
    });
    document.addEventListener('click',async e=>{
      const roleBtn=e.target.closest('[data-save-role]');
      if(roleBtn){
        const email=roleBtn.dataset.saveRole,select=document.querySelector('[data-role-user="'+CSS.escape(email)+'"]');
        if(!select)return;
        if(!confirm('Change '+email+' role to '+select.value+'?'))return;
        roleBtn.disabled=true;
        try{await rpc('fxw_admin_set_role_by_email',{p_email:email,p_role:select.value});toast('Role updated.');await window.FXWAdminLoad();}
        catch(err){toast(err.message||'Role update failed.',true);roleBtn.disabled=false;}
      }
      const member=e.target.closest('[data-manage-user]');
      if(member){const email=member.dataset.manageUser;$('fxwEntEmail').value=email;document.querySelector('#adminTabs [data-at="memberships"]')?.click();}
      const exportBtn=e.target.closest('[data-export-user]');
      if(exportBtn){
        exportBtn.disabled=true;
        try{
          const payload=await rpc('fxw_admin_export',{p_user:exportBtn.dataset.exportUser});
          const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
          const a=document.createElement('a');a.href=url;a.download='fxw-user-export-'+exportBtn.dataset.exportUser+'.json';a.click();URL.revokeObjectURL(url);
          toast('User data export created and audited.');
        }catch(err){toast(err.message||'User export failed.',true);}
        finally{exportBtn.disabled=false;}
      }
      const accBtn=e.target.closest('[data-save-account]');
      if(accBtn){
        const id=accBtn.dataset.saveAccount,sel=document.querySelector('[data-account-status="'+CSS.escape(id)+'"]');
        if(!sel)return;
        const reason=prompt('Reason for this account status change:','Admin review');
        if(reason===null)return;
        accBtn.disabled=true;
        try{await rpc('fxw_admin_force_status',{p_account:id,p_status:sel.value,p_reason:reason});toast('Account status updated.');await window.FXWAdminLoad();}
        catch(err){toast(err.message||'Account update failed.',true);accBtn.disabled=false;}
      }
      const planBtn=e.target.closest('[data-save-plan]');
      if(planBtn){
        const id=planBtn.dataset.savePlan;
        const name=document.querySelector('[data-plan-name="'+CSS.escape(id)+'"]')?.value?.trim();
        const price=Number(document.querySelector('[data-plan-price="'+CSS.escape(id)+'"]')?.value);
        const active=document.querySelector('[data-plan-active="'+CSS.escape(id)+'"]')?.value==='true';
        const months=id==='plan-five'?0:Number(document.querySelector('[data-plan-months="'+CSS.escape(id)+'"]')?.value||1);
        const years=id==='plan-five'?Number(document.querySelector('[data-plan-years="'+CSS.escape(id)+'"]')?.value||5):0;
        if(!name||name.length>80){toast('Enter a plan name (1–80 characters).',true);return;}
        if(!Number.isInteger(price)||price<0||price>1000000){toast('Enter a valid plan price.',true);return;}
        if(id!=='plan-five'&&(!Number.isInteger(months)||months<1||months>12)){toast('Choose 1–12 months.',true);return;}if(id==='plan-five'&&(!Number.isInteger(years)||years<1||years>10)){toast('Choose 1–10 years for Plan Five.',true);return;}
        if(!confirm('Save '+name+', '+money(price)+', '+(years?years+' years':months+' months')+' and '+(active?'Active':'Hidden')+'?'))return;
        planBtn.disabled=true;
        try{await rpc('fxw_admin_update_access_plan',{p_plan_id:id,p_name:name,p_price_inr:price,p_active:active,p_duration_months:months,p_duration_years:years});toast('Plan updated.');await window.FXWAdminLoad();}
        catch(err){toast(err.message||'Plan update failed.',true);planBtn.disabled=false;}
      }
      if(e.target.id==='fxwAccRefresh')await window.FXWAdminLoad();
    });
    $('fxwQuoteSave')?.addEventListener('click',async()=>{
      const status=$('fxwQuoteStatus'),btn=$('fxwQuoteSave');
      const mode=$('fxwQuoteMode').value,tolerance=Number($('fxwQuoteTolerance').value),age=Number($('fxwQuoteAge').value);
      if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>5||!Number.isInteger(age)||age<10||age>900){status.textContent='Tolerance must be 0.01–5%; quote age must be 10–900 seconds.';return;}
      if(!confirm('Apply trade quote verification settings? Enforce mode may reject unverified prices.'))return;
      btn.disabled=true;status.textContent='Saving…';
      try{const result=await rpc('fxw_admin_quote_config',{p_mode:mode,p_tolerance_pct:tolerance,p_max_age_s:age});renderSecurity(snapshot,result);status.textContent='Security settings saved.';toast('Trade quote settings updated.');}
      catch(err){status.textContent=err.message||'Could not save settings.';toast(status.textContent,true);}
      finally{btn.disabled=false;}
    });
    $('fxwEntApply')?.addEventListener('click',async()=>{
      const email=$('fxwEntEmail').value.trim(),plan=$('fxwEntPlan').value,days=Number($('fxwEntDays').value),action=$('fxwEntAction').value,status=$('fxwEntStatus'),btn=$('fxwEntApply');
      if(!email){status.textContent='Enter the registered user email.';return;}
      if(!['suspend','revoke'].includes(action)&&(!Number.isInteger(days)||days<1||days>3650)){status.textContent='Duration must be 1–3650 days.';return;}
      if(!confirm(action.toUpperCase()+' membership for '+email+'?'))return;
      btn.disabled=true;status.textContent='Applying securely…';
      try{await rpc('fxw_admin_manage_access_by_email',{p_email:email,p_plan_id:plan,p_duration_days:days,p_action:action});status.textContent='Membership action completed.';toast('Membership updated.');await window.FXWAdminLoad();}
      catch(err){status.textContent=err.message||'Membership update failed.';toast(status.textContent,true);}
      finally{btn.disabled=false;}
    });
  }
  window.FXWAdminRender=refreshAll;
  document.addEventListener('click',e=>{
    const refresh=e.target.closest('#adminRefresh');
    if(refresh&&window.FXWAdminLoad) setTimeout(()=>window.FXWAdminLoad(),0);
  });
})();
