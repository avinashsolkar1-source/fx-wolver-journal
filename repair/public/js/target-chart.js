/* FX WOLVER Journal: profile target progress and dedicated performance charts. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>(Number(v)<0?'−':'')+'$'+Math.abs(Number(v)||0).toLocaleString('en-US',{maximumFractionDigits:2});
const defaults={title:'Trading Profit Target',amount:1000,chart_style:'line',chart_period:'all'};
let settings={...defaults};
const client=()=>typeof supabaseClient!=='undefined'?supabaseClient:(window.supabaseClient||window.sb);
async function rpc(name,args){const c=client();if(!c)throw Error('Website connection is not ready.');const r=await c.rpc(name,args||{});if(r.error)throw r.error;return r.data;}
function currentTrades(){try{return Array.isArray(trades)?trades:[];}catch(_){return[];}}
function currentProfile(){try{return profile||{};}catch(_){return{};}}
function totalPnl(rows){return rows.reduce((s,t)=>s+Number(t.pnl??t.netPnl??t.profit??0),0);}
function targetValues(){
 const p=currentProfile(),title=String(p.targetTitle||settings.title||defaults.title),amount=Number(p.targetAmount||settings.amount||defaults.amount);
 const achieved=totalPnl(currentTrades()),remaining=Math.max(0,amount-achieved),pct=amount>0?Math.max(0,Math.min(100,achieved/amount*100)):0;
 return {title,amount,achieved,remaining,pct};
}
function mountProfileFields(){
 const form=$('profForm'),goal=$('pGoal');if(!form||!goal||$('pTargetTitle'))return;
 if(!$('fxwProfileTargetStyles')){
   const style=document.createElement('style');style.id='fxwProfileTargetStyles';
   style.textContent=`
     #profDlg{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
     #profDlg .fxw-profile-target-field{display:grid;gap:7px;margin-top:12px}
     #profDlg .fxw-profile-target-field label{font-size:12px;font-weight:700;letter-spacing:.025em;color:var(--muted,var(--silver))}
     #profDlg .fxw-profile-target-field input{width:100%;min-height:44px;padding:11px 13px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--text);font:500 14px/1.4 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;box-sizing:border-box;transition:border-color .15s,box-shadow .15s}
     #profDlg .fxw-profile-target-field input:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px color-mix(in srgb,var(--blue) 16%,transparent)}
     #profDlg .dhead h3{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:750;letter-spacing:-.02em}
   `;
   document.head.appendChild(style);
 }
 const wrap=document.createElement('div');wrap.className='full fxw-profile-target-field';wrap.innerHTML='<label for="pTargetTitle">Target title / name</label><input id="pTargetTitle" maxlength="80" placeholder="e.g. Monthly Trading Target">';
 goal.parentElement.insertAdjacentElement('beforebegin',wrap);
 const amount=document.createElement('div');amount.className='full fxw-profile-target-field';amount.innerHTML='<label for="pTargetAmount">Target amount (USD)</label><input id="pTargetAmount" type="number" min="1" max="1000000000" step="any" placeholder="e.g. 5000">';
 goal.parentElement.insertAdjacentElement('beforebegin',amount);
 document.addEventListener('click',e=>{
   if(e.target.closest('#profileBtn')){
     $('pTargetTitle').value=currentProfile().targetTitle||settings.title||defaults.title;
     $('pTargetAmount').value=currentProfile().targetAmount||settings.amount||defaults.amount;
   }
 },true);
 document.addEventListener('submit',e=>{
   if(e.target&&e.target.id==='profForm'){
     const p=currentProfile(),v=Number($('pTargetAmount').value);
     p.targetTitle=$('pTargetTitle').value.trim()||settings.title||defaults.title;
     p.targetAmount=Number.isFinite(v)&&v>0?v:(Number(settings.amount)||defaults.amount);
   }
 },true);
}
function renderTarget(){
 const dash=$('v-dash');if(!dash)return;
 let card=$('fxwTargetProgress');
 if(!card){
   card=document.createElement('section');card.id='fxwTargetProgress';card.className='card';
   card.style.cssText='margin:0 0 12px;padding:16px;border:1px solid var(--line);background:linear-gradient(145deg,var(--panel),color-mix(in srgb,var(--panel) 85%,var(--blue) 15%));';
   const stats=dash.querySelector('.stats');if(stats)stats.insertAdjacentElement('afterend',card);else dash.insertBefore(card,dash.firstChild);
 }
 const v=targetValues(),message=v.remaining>0?money(v.remaining)+' more to go — keep building consistency.':'Target achieved! Great work. Set a new milestone and keep going.';
 card.innerHTML='<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><div style="font-size:10px;letter-spacing:.14em;color:var(--muted);font-weight:800">YOUR TARGET</div><h3 style="font-size:18px;margin:5px 0 0">'+esc(v.title)+'</h3></div><div style="font-size:23px;font-weight:850;color:var(--blue)">'+v.pct.toFixed(1)+'%</div></div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0"><div><div style="font-size:10px;color:var(--muted)">ACHIEVED</div><b style="font-size:16px">'+money(v.achieved)+'</b></div><div><div style="font-size:10px;color:var(--muted)">REMAINING</div><b style="font-size:16px">'+money(v.remaining)+'</b></div><div><div style="font-size:10px;color:var(--muted)">TARGET</div><b style="font-size:16px">'+money(v.amount)+'</b></div></div><div style="height:11px;border-radius:99px;background:var(--line);overflow:hidden"><div style="height:100%;width:'+v.pct+'%;border-radius:99px;background:linear-gradient(90deg,var(--blue),#22c55e);transition:width .25s"></div></div><div style="font-size:12px;color:var(--muted);margin-top:9px">'+esc(message)+'</div>';
}
function tradeSeries(){
 let rows=currentTrades().filter(t=>Number.isFinite(Number(t.pnl??t.netPnl??t.profit)));
 const period=settings.chart_period||'all';
 if(period!=='all'){const days=Number(period.replace('d',''));const cutoff=Date.now()-days*86400000;rows=rows.filter(t=>{const d=new Date(t.loggedAt||t.date||t.openedAt||t.opened_at||t.created_at||0).getTime();return d>=cutoff;});}
 rows.sort((a,b)=>new Date(a.loggedAt||a.date||a.openedAt||a.opened_at||a.created_at||0)-new Date(b.loggedAt||b.date||b.openedAt||b.opened_at||b.created_at||0));
 let sum=0;return rows.map((t,i)=>({x:i,y:(sum+=Number(t.pnl??t.netPnl??t.profit??0)),p:Number(t.pnl??t.netPnl??t.profit??0),date:t.loggedAt||t.date||t.openedAt||t.opened_at||t.created_at}));
}
function renderChart(){
 const host=$('fxwPerfChart');if(!host)return;
 const points=tradeSeries(),values=points.map(p=>p.y),min=Math.min(0,...values),max=Math.max(0,...values),range=max-min||1;
 const W=1000,H=330,L=42,R=20,T=20,B=32;
 const xy=points.map((p,i)=>({x:L+(points.length<=1?0:i/(points.length-1))*(W-L-R),y:T+(max-p.y)/range*(H-T-B)}));
 const line=xy.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
 const area=xy.length?'M '+xy[0].x+','+(H-B)+' L '+xy.map(p=>p.x+','+p.y).join(' L ')+' L '+xy[xy.length-1].x+','+(H-B)+' Z':'';
 const grid=[0,1,2,3].map(i=>{const y=T+i*(H-T-B)/3,val=max-i*range/3;return '<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" opacity=".10" stroke-dasharray="4 6"/><text x="4" y="'+(y+4)+'" fill="currentColor" opacity=".55" font-size="12">'+esc(money(val))+'</text>';}).join('');
 const fill=settings.chart_style==='area'?'<path d="'+area+'" fill="#3b82f6" opacity=".15"/>':'';
 host.innerHTML=points.length?'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Cumulative profit and loss line chart" style="width:100%;height:auto;overflow:visible">'+grid+fill+'<polyline points="'+line+'" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+(xy.length?'<circle cx="'+xy[xy.length-1].x+'" cy="'+xy[xy.length-1].y+'" r="6" fill="#3b82f6" stroke="var(--panel)" stroke-width="3"/>':'')+'</svg>':'<div style="padding:54px 15px;text-align:center;color:var(--muted)">Your closed trade results will appear here as they accumulate.</div>';
 const total=totalPnl(currentTrades()),closed=currentTrades().filter(t=>Number.isFinite(Number(t.pnl??t.netPnl??t.profit))),wins=closed.filter(t=>Number(t.pnl??t.netPnl??t.profit)>0).length;
 const put=(id,val)=>{const el=$(id);if(el)el.textContent=val;};
 put('fxwPerfNet',money(total));put('fxwPerfCount',String(closed.length));put('fxwPerfWin',closed.length?(wins/closed.length*100).toFixed(1)+'%':'—');put('fxwPerfAvg',closed.length?money(total/closed.length):'—');
}
function mountPerformance(){
 const tabs=$('mainTabs'),dash=$('v-dash');if(!tabs||!dash)return;
 if(!$('fxwPerfTab')){const tab=document.createElement('button');tab.id='fxwPerfTab';tab.type='button';tab.dataset.tab='performance';tab.textContent='📈 Performance';tabs.appendChild(tab);}
 if(!$('v-performance')){
  const view=document.createElement('section');view.id='v-performance';view.className='view';
  view.innerHTML='<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 14px"><div><div style="font-size:10px;letter-spacing:.14em;color:var(--muted);font-weight:800">PERFORMANCE ANALYTICS</div><h2 style="margin:5px 0;font-size:22px">Trading performance</h2><div style="font-size:12px;color:var(--muted)">Cumulative P&amp;L from your saved trade history</div></div><span style="font-size:11px;color:var(--muted);border:1px solid var(--line);padding:7px 10px;border-radius:99px">'+esc(settings.chart_period==='all'?'All history':settings.chart_period==='30d'?'Last 30 days':settings.chart_period==='90d'?'Last 90 days':'Last 365 days')+'</span></div><div class="stats" style="margin-bottom:12px"><div class="card"><div class="l">NET P&amp;L</div><div class="v" id="fxwPerfNet">—</div></div><div class="card"><div class="l">CLOSED TRADES</div><div class="v" id="fxwPerfCount">—</div></div><div class="card"><div class="l">WIN RATE</div><div class="v" id="fxwPerfWin">—</div></div><div class="card"><div class="l">AVG P&amp;L / TRADE</div><div class="v" id="fxwPerfAvg">—</div></div></div><div class="card" style="padding:16px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><div><div class="l">EQUITY / CUMULATIVE P&amp;L CURVE</div><div style="font-size:12px;color:var(--muted);margin-top:4px">Each point adds the next saved trade result.</div></div><span style="font-size:10px;color:var(--blue);font-weight:800">LIVE FROM JOURNAL</span></div><div id="fxwPerfChart" style="margin-top:16px"></div></div><div class="breakdown" style="margin-top:12px"><div class="card"><div class="l">HOW TO READ THIS CHART</div><p style="font-size:12px;color:var(--muted);line-height:1.6">The line tracks cumulative profit and loss across your recorded trades. New saved results update the curve automatically. This is a journal analytics view, not a forecast or guarantee of future returns.</p></div><div class="card"><div class="l">TARGET TRACKER</div><p id="fxwPerfTargetNote" style="font-size:12px;color:var(--muted);line-height:1.6"></p></div></div>';
  const adminView=$('v-admin');if(adminView)dash.parentElement.insertBefore(view,adminView);else dash.parentElement.appendChild(view);
 }
 const note=$('fxwPerfTargetNote');if(note){const v=targetValues();note.textContent=v.title+': '+money(v.achieved)+' achieved of '+money(v.amount)+' ('+v.pct.toFixed(1)+'%).';}
}
function activatePerformance(){
 document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.tab==='performance'));
 document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-performance'));
 renderChart();
}
async function loadSettings(){try{const x=await rpc('fxw_target_public_config');if(x&&typeof x==='object')settings={...defaults,...x};}catch(e){console.warn('Target settings unavailable',e);}}
function mountAdmin(){
 const tabs=$('adminTabs'),body=$('adminBody');if(!tabs||!body||$('at-target'))return;
 const tab=document.createElement('button');tab.type='button';tab.dataset.at='target';tab.textContent='Target & chart';
 const spacer=tabs.querySelector('.spacer');tabs.insertBefore(tab,spacer||null);
 const panel=document.createElement('section');panel.id='at-target';panel.className='atab';panel.hidden=true;
 panel.innerHTML='<div class="card"><div class="l">DASHBOARD TARGET DEFAULT</div><p class="muted">This is the default target for users who have not set a personal target in Profile. Personal targets remain private to each account.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px"><label>Default target title<input id="fxwDefaultTargetTitle" maxlength="80"></label><label>Default target amount (USD)<input id="fxwDefaultTargetAmount" type="number" min="1" step="any"></label><label>Chart style<select id="fxwDefaultChartStyle"><option value="line">Line</option><option value="area">Area</option></select></label><label>Chart period<select id="fxwDefaultChartPeriod"><option value="all">All history</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="365d">Last 365 days</option></select></label></div><div class="toolbar" style="margin-top:12px"><button id="fxwSaveTargetSettings" class="btn-primary" type="button">Save target & chart settings</button><span id="fxwTargetAdminStatus" class="muted" role="status"></span></div></div>';
 body.appendChild(panel);
 $('fxwDefaultTargetTitle').value=settings.title||defaults.title;$('fxwDefaultTargetAmount').value=settings.amount||defaults.amount;$('fxwDefaultChartStyle').value=settings.chart_style||'line';$('fxwDefaultChartPeriod').value=settings.chart_period||'all';
 $('fxwSaveTargetSettings').addEventListener('click',async()=>{
  const btn=$('fxwSaveTargetSettings'),status=$('fxwTargetAdminStatus'),title=$('fxwDefaultTargetTitle').value.trim(),amount=Number($('fxwDefaultTargetAmount').value),style=$('fxwDefaultChartStyle').value,period=$('fxwDefaultChartPeriod').value;
  if(!title||title.length>80||!Number.isFinite(amount)||amount<=0){status.textContent='Enter a title and a target amount greater than zero.';return;}
  btn.disabled=true;status.textContent='Saving…';
  try{settings=await rpc('fxw_admin_target_config',{p_title:title,p_amount:amount,p_chart_style:style,p_chart_period:period});status.textContent='Saved. New defaults apply to users without a personal target.';renderTarget();renderChart();}
  catch(e){status.textContent=e.message||'Could not save settings.';}
  finally{btn.disabled=false;}
 });
}
function init(){
 mountProfileFields();mountPerformance();mountAdmin();renderTarget();renderChart();
 const main=$('mainTabs');
 if(main)main.addEventListener('click',e=>{
   const button=e.target.closest('button[data-tab]');if(!button||!main.contains(button))return;
   const name=button.dataset.tab,view=$('v-'+name);if(!view)return;
   main.querySelectorAll('button[data-tab]').forEach(x=>x.classList.toggle('on',x===button));
   document.querySelectorAll('#appRoot .view').forEach(x=>x.classList.toggle('on',x===view));
   if(name==='performance')renderChart();
   if(name==='admin'&&typeof window.FXWAdminLoad==='function')window.setTimeout(()=>window.FXWAdminLoad(),0);
 });
 const adminTabs=$('adminTabs'),adminBody=$('adminBody');
 if(adminTabs)adminTabs.addEventListener('click',e=>{
   const button=e.target.closest('button[data-at]');if(!button||!adminTabs.contains(button))return;
   const panel=$('at-'+button.dataset.at);if(!panel)return;
   adminTabs.querySelectorAll('button[data-at]').forEach(x=>x.classList.toggle('on',x===button));
   adminBody.querySelectorAll('.atab').forEach(x=>{x.hidden=x!==panel;x.style.display=x===panel?'block':'none';});
 });
 if(adminBody)new MutationObserver(()=>mountAdmin()).observe(adminBody,{childList:true,subtree:true});
 if(typeof render==='function'){const original=render;render=function(){const out=original.apply(this,arguments);renderTarget();renderChart();return out;};}
 if(typeof startApp==='function'){const originalStart=startApp;startApp=async function(){const out=await originalStart.apply(this,arguments);renderTarget();renderChart();return out;};}
}
loadSettings().finally(()=>{if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();});
})();