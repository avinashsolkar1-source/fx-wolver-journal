/* FX WOLVER Journal: Supabase Auth with one-time migration from old local browser data. */
/* Startup rescue lives in the HTML head and does not depend on this auth bundle. */
(function () {
  const $ = id => document.getElementById(id);
  const screens = ['setupScreen','authScreen','blockedScreen','appRoot'];
  const oldUid = localStorage.getItem('fxw_active_uid');
  if (oldUid && oldUid.startsWith('local_') && !localStorage.getItem('fxw_legacy_uid')) localStorage.setItem('fxw_legacy_uid', oldUid);
  function show(which) {
    screens.forEach(id => { const el=$(id); if(el) el.hidden=(id!==which); });
    // Intro artwork is decorative only. A canvas/GPU failure must never abort
    // auth setup or leave the sign-in screen behind the security splash.
    if(window.FXIntro){
      try { FXIntro.bg(which!=='appRoot'); }
      catch(error){ console.warn('[FXWOLVER] Intro background unavailable:',error); }
      try {
        const hiding = FXIntro.hideSplash();
        if(hiding && typeof hiding.catch==='function') hiding.catch(error=>console.warn('[FXWOLVER] Splash animation could not finish:',error));
      } catch(error){ console.warn('[FXWOLVER] Splash animation unavailable:',error); }
    }
  }
  // Reveal the sign-in screen immediately; cloud session restoration must never gate the first paint.
  show('authScreen');
  function panel(name) {
    document.querySelectorAll('#authScreen [data-panel]').forEach(f=>f.hidden=f.dataset.panel!==name);
    document.querySelectorAll('#authTabs button').forEach(b=>b.classList.toggle('on',b.dataset.ap===name));
    if($('authTabs')) $('authTabs').hidden=(name==='forgot'||name==='reset');
    const m=$('authMsg'); if(m){m.hidden=true;m.textContent='';}
  }
  document.querySelectorAll('#authTabs button').forEach(b=>b.onclick=()=>panel(b.dataset.ap));
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>panel(b.dataset.go));
  document.querySelectorAll('.pwtoggle').forEach(b=>b.onclick=()=>{const i=$(b.dataset.pw);i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'Show':'Hide';});
  function msg(t,kind='err') { const e=$('authMsg'); if(e){e.hidden=!t;e.textContent=t||'';e.className='authmsg '+kind;} }
  function errorText(e) { return e?.message || 'Something went wrong. Please try again.'; }
  async function migrateLegacy(uid) {
    const legacy=localStorage.getItem('fxw_legacy_uid');
    if(!legacy||legacy===uid||localStorage.getItem('fxw_migrated_'+uid)) return;
    const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
    // Batch the one-time local-to-cloud migration. Sending one RPC per row
    // kept the security splash spinning for large legacy journals.
    for(const table of ['journal_trades','journal_notes','journal_capsules']){
      const rows=read('fxw_'+legacy+'_'+table);
      if(Array.isArray(rows)){
        const valid=rows.filter(row=>row&&row.id!=null);
        if(valid.length) await DB.putMany(table,uid,valid);
      }
    }
    const habits=read('fxw_'+legacy+'_habits');
    if(habits&&typeof habits==='object'&&!Array.isArray(habits)) await pushEntry('habits:main',habits);
    const profile=read('fxw_'+legacy+'_profile');
    if(profile&&typeof profile==='object') await DB.saveProfile(uid,profile);
    const prefix='fxw_'+legacy+'_ai_';
    const aiItems=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith(prefix)) aiItems.push({id:key.slice(prefix.length),data:read(key)});
    }
    if(aiItems.length) await DB.putMany('ai',uid,aiItems);
    localStorage.setItem('fxw_migrated_'+uid,'1');
  }
  let appStarting = false;
  function showStartupError(user,error) {
    show('appRoot');
    let panel=$('fxwStartupError');
    if(!panel){
      panel=document.createElement('section');panel.id='fxwStartupError';
      panel.style.cssText='position:relative;z-index:50;margin:18px auto;padding:18px;max-width:680px;border:1px solid #d97706;border-radius:14px;background:#1f2937;color:#fff;font:14px/1.55 system-ui,sans-serif';
      const heading=document.createElement('strong');heading.textContent='Cloud journal is taking longer to load';
      const detail=document.createElement('p');detail.id='fxwStartupErrorText';detail.style.cssText='margin:8px 0 14px;color:#e5e7eb';
      const retry=document.createElement('button');retry.type='button';retry.textContent='Retry loading journal';retry.style.cssText='padding:10px 16px;border:0;border-radius:9px;background:#0284c7;color:white;font-weight:700;cursor:pointer';
      retry.addEventListener('click',()=>enter(user,true));
      panel.append(heading,detail,retry);$('appRoot')?.prepend(panel);
    }
    const detail=$('fxwStartupErrorText');if(detail)detail.textContent='Your sign-in session is being kept. '+errorText(error)+' You do not need to sign in again.';
  }
  async function enter(user,retry=false) {
    if(appStarting)return;
    appStarting=true;
    localStorage.setItem('fxw_active_uid',user.id);
    // Show the signed-in shell immediately; migration runs after startup.
    show('appRoot');
    try {
      const startup = Promise.resolve().then(()=>startApp({user}));
      const result = await Promise.race([
        startup,
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Cloud journal connection timed out. Check your connection and retry.')),15000))
      ]);
      if(result!=='ok')throw new Error('The cloud journal did not finish initializing.');
      $('fxwStartupError')?.remove();
      if(!retry) migrateLegacy(user.id).catch(e=>{
        console.error('Legacy journal migration failed:',e);
        toast('Some older local records could not sync yet. Your sign-in is active; retry cloud sync later.',true);
      });
    } catch(e) {
      console.error(e);
      showStartupError(user,e);
    } finally { appStarting=false; }
  }
  function prepareAuthForm(id) {
    const form = $(id);
    if (!form) { console.error('[FXWOLVER] Missing auth form:', id); return null; }
    // Do not let browser-native validation silently swallow the submit event.
    // We display all validation and service errors inside the page instead.
    form.noValidate = true;
    form.querySelectorAll('button').forEach(button => {
      if (!button.classList.contains('pwtoggle') && !button.hasAttribute('data-go')) {
        button.type = 'submit';
      }
    });
    return form;
  }
  const loginForm = prepareAuthForm('loginForm');
  if (loginForm) loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    const button = e.submitter || loginForm.querySelector('button[type="submit"]');
    const originalLabel = button?.textContent;
    if (button) { button.disabled = true; button.textContent = 'Signing in…'; }
    try {
      const email = $('lEmail')?.value?.trim().toLowerCase() || '';
      const password = $('lPass')?.value || '';
      if (!email || !password) { msg('Enter your email and password.'); return; }
      msg('Signing in…','info');
      let result = await supabaseClient.auth.signInWithPassword({email,password});
      if (result.error) {
        try {
          const users = JSON.parse(localStorage.getItem('fxw_local_users') || '{}');
          const old = Object.values(users).find(x => x.email === email && x.password === password);
          if (old) result = await supabaseClient.auth.signUp({email,password,options:{data:{full_name:old.name||''}}});
        } catch (_) {}
      }
      if (result.error) { msg(errorText(result.error)); return; }
      if (result.data?.session && result.data?.user) { msg(''); await enter(result.data.user); }
      else msg('Account found, but email confirmation is required. Check your inbox, then sign in again.','info');
    } catch (error) {
      console.error('[FXWOLVER] Sign-in failed:', error);
      msg('Sign-in could not complete: ' + errorText(error));
    } finally {
      if (button) { button.disabled = false; button.textContent = originalLabel || 'Sign In'; }
    }
  });

  const signupForm = prepareAuthForm('signupForm');
  if (signupForm) signupForm.addEventListener('submit', async e => {
    e.preventDefault();
    const button = e.submitter || signupForm.querySelector('button[type="submit"]');
    const originalLabel = button?.textContent;
    if (button) { button.disabled = true; button.textContent = 'Creating account…'; }
    try {
      const name = $('sName')?.value?.trim() || '';
      const email = $('sEmail')?.value?.trim().toLowerCase() || '';
      const p1 = $('sPass')?.value || '';
      const p2 = $('sPass2')?.value || '';
      if (!name || !email || !p1 || !p2) { msg('Fill in all the sign-up fields.'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg('Enter a valid email address.'); return; }
      if (p1.length < 8) { msg('Password must be at least 8 characters.'); return; }
      if (p1 !== p2) { msg("The two passwords don't match."); return; }
      msg('Creating secure cloud account…','info');
      const {data,error} = await supabaseClient.auth.signUp({email,password:p1,options:{data:{full_name:name}}});
      if (error) { msg(errorText(error)); return; }
      if (data?.session && data?.user) { msg(''); await enter(data.user); }
      else if (data?.user) msg('Account created. Check your email to confirm, then log in.','info');
      else msg('The sign-up service returned no account. Please try again. Contact support if this repeats.');
    } catch (error) {
      console.error('[FXWOLVER] Sign-up failed:', error);
      msg('Sign-up could not complete: ' + errorText(error));
    } finally {
      if (button) { button.disabled = false; button.textContent = originalLabel || 'Create Account'; }
    }
  });

  $('forgotForm')?.addEventListener('submit',async e=>{
    e.preventDefault(); const email=$('forgotForm')?.querySelector('input[type="email"]')?.value?.trim().toLowerCase();
    if(!email){msg('Enter your email address.');return;}
    const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});
    msg(error?errorText(error):'Password reset link sent. Check your email.','info');
  });
  $('resetForm')?.addEventListener('submit',async e=>{
    e.preventDefault(); const password=$('rPass')?.value||'';
    if(password.length<8){msg('Password must be at least 8 characters.');return;}
    const {error}=await supabaseClient.auth.updateUser({password});
    msg(error?errorText(error):'Password updated.','info');
  });
  $('sPass')?.addEventListener('input',()=>{
    const p=$('sPass').value;let n=(p.length>=8)+(p.length>=12)+(/[A-Z]/.test(p)&&/[a-z]/.test(p))+(/\d/.test(p))+(/[^A-Za-z0-9]/.test(p));
    n=Math.min(n,4);$('sMeter').style.width=(n*25)+'%';$('sHint').textContent=p?['Too weak','Weak','Okay','Good','Strong'][n]:'';
  });
  if($('resendBtn')) $('resendBtn').hidden=true;
  // Never leave the intro/security splash spinning forever if session
  // restoration is stalled by a network request or browser auth lock.
  Promise.race([
    supabaseClient.auth.getSession(),
    new Promise((_,reject)=>setTimeout(()=>reject(new Error('Secure connection timed out. Please sign in again.')),10000))
  ]).then(({data,error})=>{
    if(error){console.error(error);show('authScreen');msg('Could not restore your session: '+errorText(error));return;}
    if(data.session?.user) enter(data.session.user);else show('authScreen');
  }).catch(e=>{
    console.error(e);
    show('authScreen');
    msg(errorText(e)+' You can sign in again; your cloud data is not deleted.');
  });
  supabaseClient.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){show('authScreen');panel('reset');}});
})();
