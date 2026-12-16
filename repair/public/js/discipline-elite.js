/* FX WOLVER: ten additional, independent Discipline missions. Local-only; does not alter journal records. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const key='fxw-discipline-elite-v1';
const dateKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};\nconst weekKey=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch(_){return {}}};
const write=v=>{try{localStorage.setItem(key,JSON.stringify(v))}catch(_){}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mount(){
 const host=$('fxwDisciplineDaily');if(!host||$('fxwDisciplineElite'))return;
 const root=document.createElement('section');root.id='fxwDisciplineElite';root.style.cssText='display:grid;gap:12px;margin-top:12px';
 root.innerHTML='<div style="font-weight:850;font-size:13px;letter-spacing:.04em">⚔️ DISCIPLINE ARENA · ADVANCED MISSIONS</div>'+
 '<div class="card"><div class="l">1 · PRE-TRADE MIND CHECK</div><div style="display:grid;gap:8px;margin-top:8px"><label>Mindset <select id="fxwMind" style="width:100%"><option>Calm</option><option>Neutral</option><option>Stressed</option><option>Angry</option><option>FOMO / rushed</option></select></label><label><input type="checkbox" id="fxwPlanClear"> My setup and invalidation are clear</label><label><input type="checkbox" id="fxwRiskSet"> Risk and stop-loss are set</label><label><input type="checkbox" id="fxwStopRule"> Daily stop rule is decided</label><div id="fxwReadiness" style="font-weight:800">Readiness: 0/4</div></div></div>'+
 '<div class="card"><div class="l">2 · RULE-BREAK TRACKER</div><p style="font-size:12px;color:var(--muted)">Log a slip honestly. This is feedback, not a punishment.</p><div id="fxwBreakButtons" style="display:flex;gap:7px;flex-wrap:wrap">'+['FOMO entry','Moved stop','Oversized risk','Revenge trade'].map(x=>'<button type="button" data-break="'+x+'">'+x+'</button>').join(' ')+'</div><div id="fxwBreakCount" style="margin-top:8px;font-weight:750"></div></div>'+
 '<div class="card"><div class="l">3 · NO-TRADE VICTORY</div><p style="font-size:12px;color:var(--muted)">Reward patience when no valid setup appears.</p><button type="button" id="fxwNoTrade">🏆 Record a disciplined no-trade day</button><div id="fxwNoTradeStatus" style="font-size:12px;margin-top:7px"></div></div>'+
 '<div class="card"><div class="l">4 · RISK PLEDGE</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><label>Max risk / trade (%)<input id="fxwRiskCap" type="number" min="0.01" max="10" step="0.01" placeholder="e.g. 1" style="width:100%"></label><label>Max trades / day<input id="fxwTradeCap" type="number" min="1" max="100" step="1" placeholder="e.g. 3" style="width:100%"></label></div><button type="button" id="fxwSavePledge" style="margin-top:8px">Save today’s pledge</button><div id="fxwPledgeStatus" style="font-size:12px;margin-top:6px"></div></div>'+
 '<div class="card"><div class="l">5 · POST-LOSS RESET GATE</div><p style="font-size:12px;color:var(--muted)">After a loss, pause before the next decision.</p><button type="button" id="fxwLossReset">I took a loss — start my reset check</button><div id="fxwLossStatus" style="font-size:12px;margin-top:7px"></div></div>'+
 '<div class="card"><div class="l">6 · SESSION PLAN</div><textarea id="fxwSessionPlan" rows="2" placeholder="Today I will trade only..." style="width:100%;box-sizing:border-box;margin-top:8px"></textarea><button type="button" id="fxwSaveSession" style="margin-top:7px">Save session plan</button></div>'+
 '<div class="card"><div class="l">7 · WEEKLY BOSS CHALLENGE</div><div id="fxwChallenge" style="font-size:13px;margin:8px 0"></div><button type="button" id="fxwChallengeDone">Mark today's challenge complete</button><div id="fxwChallengeStatus" style="font-size:12px;margin-top:7px"></div></div>'+
 '<div class="card"><div class="l">8 · BADGE COLLECTION</div><div id="fxwBadges" style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px"></div></div>'+
 '<div class="card"><div class="l">9 · PERSONAL RECORDS</div><div id="fxwRecords" style="font-size:13px;margin-top:8px"></div></div>'+
 '<div class="card"><div class="l">10 · POST-SESSION DEBRIEF</div><textarea id="fxwDebrief" rows="3" placeholder="One disciplined decision, one mistake, one lesson..." style="width:100%;box-sizing:border-box;margin-top:8px"></textarea><button type="button" id="fxwSaveDebrief" style="margin-top:7px">Save today's debrief</button><div id="fxwSavedMsg" style="font-size:11px;color:var(--muted);margin-top:5px">Saved on this device only.</div></div>';
 host.appendChild(root);
 const today=dateKey(),state=read(),day=state[today]||{};
 const set=(id,v)=>{const el=$(id);if(el)el.value=v??'';};
 set('fxwMind',day.mind||'Calm');['fxwPlanClear','fxwRiskSet','fxwStopRule'].forEach((id,i)=>$(id).checked=!!(day.checks||[])[i]);
 set('fxwRiskCap',day.riskCap);set('fxwTradeCap',day.tradeCap);set('fxwSessionPlan',day.plan);set('fxwDebrief',day.debrief);
 const saveDay=patch=>{const s=read();s[today]={...(s[today]||{}),...patch};write(s);};
 const updateReady=()=>{const checks=[$('fxwPlanClear').checked,$('fxwRiskSet').checked,$('fxwStopRule').checked];saveDay({mind:$('fxwMind').value,checks});$('fxwReadiness').textContent='Readiness: '+checks.filter(Boolean).length+'/3 · '+$('fxwMind').value;};
 ['fxwMind','fxwPlanClear','fxwRiskSet','fxwStopRule'].forEach(id=>$(id).addEventListener('change',updateReady));updateReady();
 const breaks=day.breaks||[];$('fxwBreakCount').textContent='Today: '+breaks.length+' logged';
 $('fxwBreakButtons').addEventListener('click',e=>{const b=e.target.closest('[data-break]');if(!b)return;breaks.push({type:b.dataset.break,at:new Date().toISOString()});saveDay({breaks});$('fxwBreakCount').textContent='Today: '+breaks.length+' logged · latest: '+b.dataset.break;});
 $('fxwNoTrade').onclick=()=>{saveDay({noTrade:true});$('fxwNoTradeStatus').textContent='🏆 Patience recorded for '+today+'.';};
 if(day.noTrade)$('fxwNoTradeStatus').textContent='🏆 No-trade discipline recorded today.';
 $('fxwSavePledge').onclick=()=>{saveDay({riskCap:$('fxwRiskCap').value,tradeCap:$('fxwTradeCap').value});$('fxwPledgeStatus').textContent='Pledge saved for today.';};
 $('fxwLossReset').onclick=()=>{$('fxwLossStatus').textContent='Pause. Step away, take 10 slow breaths, review your rules, and only return if your setup is still valid.';saveDay({lossResetAt:new Date().toISOString()});};
 $('fxwSaveSession').onclick=()=>saveDay({plan:$('fxwSessionPlan').value});
 const challenge='For 5 sessions this week, wait for your exact setup and record why you entered or stayed out.';
 $('fxwChallenge').textContent=challenge;
 $('fxwChallengeDone').onclick=()=>{const s=read(),wk=weekKey();s['challenge-'+wk]=Array.from(new Set([...(s['challenge-'+wk]||[]),today]));write(s);$('fxwChallengeStatus').textContent=(s['challenge-'+wk].length)+'/5 sessions completed';};
 const week=state['challenge-'+weekKey()]||[];$('fxwChallengeStatus').textContent=week.length+'/5 sessions completed';
 const days=Object.keys(state).filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)&&state[k]?.noTrade).length;
 const streak=Number(document.querySelector('#fxwDisciplineDaily [data-streak]')?.textContent.match(/\d+/)?.[0]||0);
 const badges=[['First step',streak>=1],['7-day warrior',streak>=7],['30-day machine',streak>=30],['Patient trader',days>=3],['Risk guardian',Object.values(state).filter(x=>x?.riskCap).length>=7]];
 $('fxwBadges').innerHTML=badges.map(([name,on])=>'<span style="padding:7px 9px;border:1px solid var(--line);border-radius:20px;font-size:11px;opacity:'+(on?'1':'.4')+'">'+(on?'🏅 ':'🔒 ')+name+'</span>').join('');
 $('fxwRecords').textContent='Current streak: '+streak+' days · No-trade wins recorded: '+days+' · Rule slips logged: '+Object.values(state).reduce((n,x)=>n+(x?.breaks?.length||0),0);
 $('fxwSaveDebrief').onclick=()=>{saveDay({debrief:$('fxwDebrief').value});$('fxwSavedMsg').textContent='Debrief saved for today.';};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,0),{once:true});else setTimeout(mount,0);
const obs=new MutationObserver(()=>{if($('fxwDisciplineDaily')&&!$('fxwDisciplineElite'))mount();});if(document.documentElement)obs.observe(document.documentElement,{childList:true,subtree:true});
})();