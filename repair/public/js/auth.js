/* FX WOLVER Journal: Supabase Auth with one-time migration from old local browser data. */
(function () {
  const $ = id => document.getElementById(id);
  const screens = ['setupScreen','authScreen','blockedScreen','appRoot'];
  const oldUid = localStorage.getItem('fxw_active_uid');
  if (oldUid && oldUid.startsWith('local_') && !localStorage.getItem('fxw_legacy_uid')) {
    localStorage.setItem('fxw_legacy_uid', oldUid);
  }
  function show(which) {
    screens.forEach(id => { const el=$(id); if(el) el.hidden=(id!==which); });
    if(window.FXIntro){ FXIntro.bg(which!=='appRoot'); FXIntro.hideSplash(); }
  }
  function panel(name) {
    document.querySelectorAll('#authScreen [data-panel]').forEach(f=>f.hidden=f.dataset.panel!==name);
    document.querySelectorAll('#authTabs button').forEach(b=>b.classList.toggle('on',b.dataset.ap===name));
    $('authTabs').hidden=(name==='forgot'||name==='reset');
    const m=$('authMsg'); if(m){m.hidden=true;m.textContent='';}
  }
  document.querySelectorAll('#authTabs button').forEach(b=>b.onclick=()=>panel(b.dataset.ap));
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>panel(b.dataset.go));
  document.querySelectorAll('.pwtoggle').forEach(b=>b.onclick=()=>{const i=$(b.dataset.pw);i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'Show':'Hide';});
  function msg(t,kind='err') { const e=$('authMsg'); if(e){e.hidden=!t;e.textContent=t||'';e.className='authmsg '+kind;} }
  function errorText(e) { return e?.message || 'Something went wrong. Please try again.'; }
  async function migrateLegacy(uid) {
    const legacy = localStorage.getItem('fxw_legacy_uid');
    if (!legacy || legacy === uid || localStorage.getItem('fxw_migrated_'+uid)) return;
    const read = key => { try { return JSON.parse(localStorage.getItem(key)||'null'); } catch { return null; } };
    for (const table of ['journal_trades','journal_notes','journal_capsules']) {
      const rows = read('fxw_'+legacy+'_'+table);
      if (Array.isArray(rows)) for (const row of rows) if (row && row.id != null) await DB.put(table,uid,row.id,row);
    }
    const habits = read('fxw_'+legacy+'_habits');
    if (habits && typeof habits === 'object') await DB.putHabit(uid,'__legacy_import__',habits);
    const profile = read('fxw_'+legacy+'_profile');
    if (profile) await DB.saveProfile(uid,profile);
    const prefix = 'fxw_'+legacy+'_ai_';
    for (let i=0;i<localStorage.length;i++) {
      const key=localStorage.key(i);
      if(key && key.startsWith(prefix)) await DB.aiSet(uid,key.slice(prefix.length),read(key));
    }
    localStorage.setItem('fxw_migrated_'+uid,'1');
  }
  async function enter(user) {
    localStorage.setItem('fxw_active_uid',user.id);
    try {
      await migrateLegacy(user.id);
      show('appRoot');
      const result = await startApp({user});
      if(result!=='ok'){show('authScreen');msg('Could not open your cloud journal. Please sign in again.');}
    } catch(e) {
      console.error(e); show('authScreen'); msg('Could not load cloud journal: '+errorText(e));
    }
  }
  $('loginForm').addEventListener('submit',async e=>{
    e.preventDefault(); const email=$('lEmail').value.trim().toLowerCase(), password=$('lPass').value;
    msg('Signing in…','info');
    let result = await supabaseClient.auth.signInWithPassword({email,password});
    if(result.error) {
      // If this email/password belonged to the old local-only account, create its cloud account now.
      try {
        const legacyUsers=JSON.parse(localStorage.getItem('fxw_local_users')||'{}');
        const legacy=Object.values(legacyUsers).find(x=>x.email===email && x.password===password);
        if(legacy) result=await supabaseClient.auth.signUp({email,password,options:{data:{full_name:legacy.name||''}}});
      } catch(_) {}
    }
    if(result.error){msg(errorText(result.error));return;}
    if(result.data.session && result.data.user) { msg(''); await enter(result.data.user); }
    else msg('Account created. Check your email to confirm, then log in.','info');
  });
  $('signupForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const name=$('sName').value.trim(), email=$('sEmail').value.trim().toLowerCase(), p1=$('sPass').value, p2=$('sPass2').value;
    if(p1.length<8){msg('Password must be at least 8 characters.');return;}
    if(p1!==p2){msg("The two passwords don't match.");return;}
    msg('Creating secure cloud account…','info');
    const {data,error}=await supabaseClient.auth.signUp({email,password:p1,options:{data:{full_name:name}}});
    if(error){msg(errorText(error));return;}
    if(data.session && data.user){msg('');await enter(data.user);}
    else msg('Account created. Check your email to confirm, then log in.','info');
  });
  $('forgotForm')?.addEventListener('submit',async e=>{
    e.preventDefault(); const email=$('fEmail')?.value?.trim().toLowerCase();
    if(!email){msg('Enter your email address.');return;}
    const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});
    msg(error?errorText(error):'Password reset link sent. Check your email.','info');
  });
  $('resetForm')?.addEventListener('submit',async e=>{
    e.preventDefault(); const password=$('rPass')?.value||'';
    if(password.length<8){msg('Password must be at least 8 characters.');return;}
    const {error}=await supabaseClient.auth.updateUser({password});
    msg(error?errorText(error):'Password updated. You can log in now.','info');
  });
  $('sPass')?.addEventListener('input',()=>{
    const p=$('sPass').value; let n=(p.length>=8)+(p.length>=12)+(/[A-Z]/.test(p)&&/[a-z]/.test(p))+(/\d/.test(p))+(/[^A-Za-z0-9]/.test(p));
    n=Math.min(n,4); $('sMeter').style.width=(n*25)+'%'; $('sHint').textContent=p?['Too weak','Weak','Okay','Good','Strong'][n]:'';
  });
  if($('resendBtn')) $('resendBtn').hidden=true;
  supabaseClient.auth.getSession().then(({data,error})=>{
    if(error){console.error(error);show('authScreen');return;}
    if(data.session?.user) enter(data.session.user); else show('authScreen');
  }).catch(e=>{console.error(e);show('authScreen');msg('Could not connect to Supabase: '+errorText(e));});
  supabaseClient.auth.onAuthStateChange((event,session)=>{
    if(event==='PASSWORD_RECOVERY'){show('authScreen');panel('reset');}
  });
})();
