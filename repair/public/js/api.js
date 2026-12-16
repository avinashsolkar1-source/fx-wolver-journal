/* FX WOLVER Journal: Supabase-backed data layer. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let _toastT = null;
function toast(msg, bad) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(_toastT); _toastT = setTimeout(() => { el.className = ''; }, bad ? 5200 : 2800);
}
async function persist(fn) {
  try { await fn(); return true; }
  catch (e) { console.error(e); toast('Save failed: ' + (e?.message || e), true); return false; }
}
function unwrap(result) { if (result?.error) throw result.error; return result?.data; }

const cfg = window.FXW_CONFIG || {};
if (!window.supabase?.createClient || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
  throw new Error('Supabase setup is missing. Check /js/config.js and the Supabase library.');
}
const supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
function activeUid() { return localStorage.getItem('fxw_active_uid') || 'guest'; }
let _lastWriteClock = 0;
async function pullEntries() {
  const { data, error } = await supabaseClient.rpc('fxw_journal_pull');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}
async function pushEntries(entries) {
  const now = Date.now();
  const payload = entries.map(entry => {
    const clientId = String(entry.client_id);
    // A single monotonic clock avoids retaining one Map entry per imported trade.
    const u = Math.max(now, _lastWriteClock + 1);
    _lastWriteClock = u;
    return { client_id: clientId, data: entry.data ?? {}, deleted: entry.deleted === true, u };
  });
  const { error } = await supabaseClient.rpc('fxw_journal_push', { p_entries: payload });
  if (error) throw error;
}
async function pushEntry(clientId, data, deleted = false) {
  await pushEntries([{ client_id: clientId, data, deleted }]);
}
const DB = {
  async profile(uid) {
    const [entries, roleResult, entitlementResult] = await Promise.all([
      pullEntries(),
      supabaseClient.rpc('fxw_role'),
      supabaseClient.rpc('fxw_access_my_entitlement')
    ]);
    if (roleResult.error) throw roleResult.error;
    if (entitlementResult.error) throw entitlementResult.error;
    const entitlement = entitlementResult.data || {};
    const entitlementActive = entitlement.status === 'active' && new Date(entitlement.expires_at).getTime() > Date.now();
    const row = entries.find(x => x.client_id === 'profile:main' && !x.deleted);
    const stored = row?.data || {};
    return {
      plan:'free', name:'', email:'', goal:null, maxDailyLoss:null,
      ...stored,
      // Paid feature level comes only from the server-verified entitlement.
      plan: entitlementActive ? entitlement.plan_id : 'free',
      accessStatus: entitlement.status || 'none',
      accessExpiresAt: entitlement.expires_at || null,
      // Authorization comes only from the server-side fxw_profiles.role lookup.
      // Never trust the editable journal profile's isAdmin field.
      isAdmin: roleResult.data === 'admin',
      disabled: stored.disabled === true
    };
  },
  async saveProfile(uid, p) {
    const safe = { ...p, isAdmin:false, disabled:false };
    await pushEntry('profile:main', safe);
  },
  async list(table, uid) {
    const prefix = table + ':';
    return (await pullEntries())
      .filter(x => !x.deleted && typeof x.client_id === 'string' && x.client_id.startsWith(prefix))
      .map(x => ({ ...(x.data || {}), id: String(x.client_id.slice(prefix.length)) }));
  },
  async put(table, uid, id, data) {
    await pushEntry(table + ':' + String(id), { ...data, id: String(id) });
  },
  async putMany(table, uid, items) {
    if (!Array.isArray(items) || !items.length) return;
    // One server RPC for a small group of journal rows instead of a full journal
    // pull + network round-trip for every imported trade.
    // fxw_journal_push validates and accepts up to 200 entries per RPC call.
    for (let offset = 0; offset < items.length; offset += 200) {
      const group = items.slice(offset, offset + 200);
      await pushEntries(group.map(item => ({
        client_id: table + ':' + String(item.id),
        data: { ...(item.data || {}), id: String(item.id) },
        deleted: false
      })));
    }
  },
  async del(table, uid, id) { await pushEntry(table + ':' + String(id), {}, true); },
  async habits(uid) {
    const entries = await pullEntries();
    return entries.find(x => x.client_id === 'habits:main' && !x.deleted)?.data || {};
  },
  async putHabit(uid, day, data) {
    const h = await this.habits(uid); h[day] = data; await pushEntry('habits:main', h);
  },
  async aiGet(uid, k) {
    const entries = await pullEntries();
    return entries.find(x => x.client_id === 'ai:' + k && !x.deleted)?.data ?? null;
  },
  async aiSet(uid, k, data) { await pushEntry('ai:' + k, data); },
  async redeem(code) {
    const { data, error } = await supabaseClient.rpc('fxw_access_redeem', {
      p_code: String(code || '').trim()
    });
    if (error) throw error;
    return data?.plan_id || data?.plan;
  },
  async touch() {},
  async wipeMine(uid) {
    const entries = await pullEntries();
    const targets = entries.filter(x => !x.deleted &&
      (x.client_id.startsWith('journal_trades:') || x.client_id.startsWith('journal_notes:') ||
       x.client_id.startsWith('journal_capsules:') || x.client_id === 'habits:main' || x.client_id.startsWith('ai:')));
    for (const row of targets) await pushEntry(row.client_id, {}, true);
  }
};
const sb = { auth: {
  async updateUser({ password }) { return await supabaseClient.auth.updateUser({ password }); },
  async signOut() {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    localStorage.removeItem('fxw_active_uid');
    if (window.resetAppState) resetAppState();
    document.getElementById('appRoot').hidden = true;
    document.getElementById('authScreen').hidden = false;
    document.getElementById('setupScreen').hidden = true;
    return { error:null };
  }
}};
async function aiCall() { const e = new Error('AI service is not configured yet.'); e.code = 'not_configured'; throw e; }
