/* FX WOLVER Edge Desk: five lightweight trading workflow helpers. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const uid=()=>typeof activeUid==='function'?activeUid():(localStorage.getItem('fxw_active_uid')||'guest');
const key='fxw_edge_desk_v1_'+uid();
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch(_){return {}}};
const write=(patch)=>{const data={...read(),...patch};localStorage.setItem(key,JSON.stringify(data));return data;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mount(){
 const dash=$('v-dash'),stats=dash?.querySelector('.stats');if(!stats||$('fxwEdgeDesk'))return;
 const box=document.createElement('section');box.id='fxwEdgeDesk';
 box.innerHTML=`
 <div class="fxw-edge-head"><div><div class="fxw-edge-kicker">TRADER WORKFLOW • PERSONAL TOOLS</div><h3>Edge Desk</h3><p>Five simple helpers for planning, focus and review. Saves locally in this browser.</p></div><span class="fxw-edge-tag">No trade signals</span></div>
 <div class="fxw-edge-grid">
 <article class="fxw-edge-card"><h4>1 · Session Plan</h4><p>Write the bias, setup and invalidation before trading.</p><label>Market bias<input id="fxwPlanBias" placeholder="Bullish / bearish / range"></label><label>Today's setup<textarea id="fxwPlanSetup" rows="2" placeholder="What conditions must be present?"></textarea></label><label>Invalidation / no-trade rule<textarea id="fxwPlanStop" rows="2" placeholder="What would cancel the idea?"></textarea></label><small id="fxwPlanStatus">Saved locally as you type.</small></article>
 <article class="fxw-edge-card"><h4>2 · Focus Sprint</h4><p>Take a deliberate screen break or focus block.</p><div class="fxw-edge-clock" id="fxwSprintClock">25:00</div><div class="fxw-edge-actions"><button id="fxwSprintStart">Start 25 min</button><button id="fxwSprintReset" class="subtle">Reset</button></div><small>Timer runs in this open page; it is not a trading signal.</small></article>
 <article class="fxw-edge-card"><h4>3 · Weekly Process Goal</h4><p>Track process wins, not just P&amp;L.</p><label>Target this week<input id="fxwGoalTarget" type="number" min="1" max="100" value="5"></label><div class="fxw-edge-progress"><div id="fxwGoalBar"></div></div><strong id="fxwGoalCount">0 / 5 process wins</strong><div class="fxw-edge-actions"><button id="fxwGoalAdd">+ Log process win</button><button id="fxwGoalReset" class="subtle">Reset week</button></div></article>
 <article class="fxw-edge-card"><h4>4 · Emotion Check</h4><p>Pause and name your state before placing an order.</p><div class="fxw-edge-emotions"><button data-mood="Calm">Calm</button><button data-mood="Focused">Focused</button><button data-mood="Anxious">Anxious</button><button data-mood="Revenge urge">Revenge urge</button></div><div class="fxw-edge-result" id="fxwMoodResult">Choose how you feel right now.</div><small>Your choice stays in this browser. If anxious or revenge-driven, consider stepping away.</small></article>
 <article class="fxw-edge-card"><h4>5 · Trade Debrief</h4><p>Capture one lesson after the session.</p><label>What went well?<textarea id="fxwDebriefGood" rows="2" placeholder="Process, patience, execution…"></textarea></label><label>What will I improve?<textarea id="fxwDebriefImprove" rows="2" placeholder="One specific adjustment"></textarea></label><button id="fxwDebriefSave">Save debrief</button><small id="fxwDebriefStatus">Private local note; export or copy it yourself if needed.</small></article>
 </div><div class="fxw-edge-foot">Local browser storage only. These notes are not synced to Supabase and may not follow you to another device.</div>`;
 stats.insertAdjacentElement('afterend',box);
 const data=read();
 ['fxwPlanBias','fxwPlanSetup','fxwPlanStop','fxwGoalTarget','fxwDebriefGood','fxwDebriefImprove'].forEach(id=>{const field=$(id),name=id.replace('fxw','').toLowerCase();if(field&&data[name]!=null)field.value=data[name];field?.addEventListener('input',()=>{write({[name]:field.value});if(id.startsWith('fxwPlan'))$('fxwPlanStatus').textContent='Plan saved locally.';});});
 let wins=Number(data.goalwins)||0,target=Math.max(1,Number($('fxwGoalTarget').value)||5);
 const goalRender=()=>{target=Math.max(1,Number($('fxwGoalTarget').value)||5);$('fxwGoalCount').textContent=wins+' / '+target+' process wins';$('fxwGoalBar').style.width=Math.min(100,wins/target*100)+'%';};
 $('fxwGoalTarget').addEventListener('input',()=>{write({goaltarget:$('fxwGoalTarget').value});goalRender();});
 $('fxwGoalAdd').addEventListener('click',()=>{wins++;write({goalwins:wins});goalRender();});
 $('fxwGoalReset').addEventListener('click',()=>{wins=0;write({goalwins:0});goalRender();});goalRender();
 const mood=data.mood||'';if(mood)$('fxwMoodResult').textContent='Last check-in: '+mood+'.';
 box.querySelectorAll('[data-mood]').forEach(btn=>btn.addEventListener('click',()=>{write({mood:btn.dataset.mood});$('fxwMoodResult').textContent='Current state: '+btn.dataset.mood+'. '+(/anxious|revenge/i.test(btn.dataset.mood)?'Pause, breathe, and consider no-trade until steady.':'Keep following your written plan.');}));
 $('fxwDebriefSave').addEventListener('click',()=>{write({debriefgood:$('fxwDebriefGood').value,debriefimprove:$('fxwDebriefImprove').value,debriefdate:new Date().toISOString()});$('fxwDebriefStatus').textContent='Debrief saved locally at '+new Date().toLocaleTimeString()+'.';});
 let remain=1500,interval=null;const renderClock=()=>{$('fxwSprintClock').textContent=String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');};
 $('fxwSprintStart').addEventListener('click',()=>{if(interval){clearInterval(interval);interval=null;$('fxwSprintStart').textContent='Resume';return;} $('fxwSprintStart').textContent='Pause';interval=setInterval(()=>{remain=Math.max(0,remain-1);renderClock();if(!remain){clearInterval(interval);interval=null;$('fxwSprintStart').textContent='Start again';if('Notification'in window&&Notification.permission==='granted')new Notification('FX WOLVER Focus Sprint',{body:'Your 25-minute focus block is complete.'});}},1000);});
 $('fxwSprintReset').addEventListener('click',()=>{if(interval)clearInterval(interval);interval=null;remain=1500;renderClock();$('fxwSprintStart').textContent='Start 25 min';});renderClock();
}
function style(){if($('fxwEdgeStyles'))return;const s=document.createElement('style');s.id='fxwEdgeStyles';s.textContent=`
#fxwEdgeDesk{margin:14px 0;padding:18px;border:1px solid var(--line);border-radius:18px;background:var(--panel)}
#fxwEdgeDesk .fxw-edge-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px}
#fxwEdgeDesk .fxw-edge-kicker{font-size:10px;font-weight:850;letter-spacing:.12em;color:var(--blue)}
#fxwEdgeDesk h3{margin:4px 0;font-size:20px}#fxwEdgeDesk .fxw-edge-head p,#fxwEdgeDesk .fxw-edge-card p{font-size:12px;color:var(--muted);line-height:1.5;margin:4px 0 12px}
#fxwEdgeDesk .fxw-edge-tag{font-size:10px;padding:6px 9px;border:1px solid var(--line);border-radius:99px;color:var(--muted)}
#fxwEdgeDesk .fxw-edge-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}
#fxwEdgeDesk .fxw-edge-card{padding:14px;border:1px solid var(--line);border-radius:13px;background:var(--bg);min-width:0}
#fxwEdgeDesk .fxw-edge-card h4{font-size:14px;margin:0 0 5px}
#fxwEdgeDesk label{display:grid;gap:5px;margin:8px 0;font-size:11px;font-weight:700;color:var(--muted)}
#fxwEdgeDesk input,#fxwEdgeDesk textarea{width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;font-size:12px;resize:vertical}
#fxwEdgeDesk button{padding:9px 12px;border:1px solid var(--line);border-radius:9px;background:var(--blue);color:white;font:700 11px inherit;cursor:pointer}
#fxwEdgeDesk button.subtle{background:var(--panel);color:var(--text)}
#fxwEdgeDesk .fxw-edge-actions,#fxwEdgeDesk .fxw-edge-emotions{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}
#fxwEdgeDesk .fxw-edge-emotions button{background:var(--panel);color:var(--text)}
#fxwEdgeDesk .fxw-edge-clock{font-size:34px;font-weight:850;letter-spacing:.05em;font-variant-numeric:tabular-nums;margin:12px 0}
#fxwEdgeDesk .fxw-edge-progress{height:8px;background:var(--line);border-radius:99px;overflow:hidden;margin:12px 0}
#fxwEdgeDesk .fxw-edge-progress div{height:100%;width:0;background:linear-gradient(90deg,#0ea5e9,#10b981);transition:width .2s}
#fxwEdgeDesk .fxw-edge-result{padding:10px;border-radius:9px;background:rgba(59,130,246,.08);font-size:12px;line-height:1.5;margin:10px 0}
#fxwEdgeDesk small{display:block;color:var(--muted);font-size:10px;line-height:1.5;margin-top:8px}
#fxwEdgeDesk .fxw-edge-foot{font-size:10px;color:var(--muted);line-height:1.5;margin-top:12px}
`;document.head.appendChild(s);}
function init(){style();mount();const tabs=$('mainTabs');if(tabs)tabs.addEventListener('click',()=>setTimeout(mount,0));new MutationObserver(()=>{if(!$('fxwEdgeDesk'))mount();}).observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();