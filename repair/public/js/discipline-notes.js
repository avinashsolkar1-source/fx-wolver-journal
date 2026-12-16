/* FX WOLVER: daily discipline checklist beside AI Coach. */
(function(){
'use strict';
const items=[
 ['Plan before you trade','Write your setup, entry trigger, invalidation and exit plan before opening a position.'],
 ['Wait for confirmation','Do not chase candles or enter from fear of missing out. Let your setup come to you.'],
 ['Protect your risk','Set your stop and position size before entry. Never widen risk just to avoid taking a loss.'],
 ['Respect your daily stop','When your personal daily loss limit is reached, stop trading for the day.'],
 ['No revenge trading','After a loss, pause, breathe and review. Do not try to win it back immediately.'],
 ['Journal every trade','Record the reason, execution and lesson. Review your process, not just your profit.']
];
const key=()=> 'fxw_discipline_'+new Date().toISOString().slice(0,10);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function styles(){if(document.getElementById('fxwDisciplineStyles'))return;const s=document.createElement('style');s.id='fxwDisciplineStyles';s.textContent=`
#fxwDisciplineBtn{margin-left:8px}
#fxwDisciplineOverlay{position:fixed;inset:0;z-index:100000;background:rgba(2,6,23,.72);display:grid;place-items:center;padding:16px}
#fxwDisciplinePanel{width:min(620px,100%);max-height:88vh;overflow:auto;background:var(--panel,#111827);color:var(--text,#f8fafc);border:1px solid var(--line,#334155);border-radius:18px;padding:20px;box-shadow:0 24px 70px rgba(0,0,0,.4)}
#fxwDisciplinePanel h2{margin:0 0 5px;font-size:21px}#fxwDisciplinePanel .fxw-d-sub{color:var(--muted,#94a3b8);font-size:12px;line-height:1.6;margin-bottom:14px}
#fxwDisciplinePanel .fxw-d-item{display:flex;gap:11px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line,#334155)}
#fxwDisciplinePanel .fxw-d-item input{width:18px;height:18px;margin-top:2px;accent-color:#22c55e;flex:0 0 auto}
#fxwDisciplinePanel .fxw-d-item strong{display:block;font-size:13px;margin-bottom:3px}
#fxwDisciplinePanel .fxw-d-item span{display:block;color:var(--muted,#94a3b8);font-size:11px;line-height:1.5}
#fxwDisciplinePanel .fxw-d-foot{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-top:14px;font-size:12px;color:var(--muted,#94a3b8)}
#fxwDisciplinePanel button{border:1px solid var(--line,#334155);border-radius:9px;background:transparent;color:inherit;padding:9px 13px;font:inherit;font-weight:750;cursor:pointer}
`;document.head.appendChild(s);}
function open(){let state={};try{state=JSON.parse(localStorage.getItem(key())||'{}')||{};}catch(_){}const overlay=document.createElement('div');overlay.id='fxwDisciplineOverlay';overlay.innerHTML='<section id="fxwDisciplinePanel" role="dialog" aria-modal="true" aria-labelledby="fxwDTitle"><h2 id="fxwDTitle">Daily Trading Discipline</h2><div class="fxw-d-sub">Consistency is built by following your process, especially when emotions are high. Tick each commitment as you complete it today.</div><div id="fxwDItems">'+items.map((it,i)=>'<label class="fxw-d-item"><input type="checkbox" data-discipline="'+i+'" '+(state[i]?'checked':'')+'><span><strong>'+esc(it[0])+'</strong>'+esc(it[1])+'</span></label>').join('')+'</div><div class="fxw-d-foot"><span id="fxwDProgress"></span><button type="button" id="fxwDClose">Close</button></div></section>';document.body.appendChild(overlay);
const checks=[...overlay.querySelectorAll('[data-discipline]')];const update=()=>{const next={};checks.forEach(c=>{if(c.checked)next[c.dataset.discipline]=true;});localStorage.setItem(key(),JSON.stringify(next));overlay.querySelector('#fxwDProgress').textContent=checks.filter(c=>c.checked).length+' of 6 commitments completed today';};checks.forEach(c=>c.addEventListener('change',update));update();overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.id==='fxwDClose')overlay.remove();});}
function findCoach(){return [...document.querySelectorAll('button,a,[role="tab"]')].find(el=>/ai\s*coach/i.test((el.innerText||el.textContent||'').trim())&&!el.closest('#fxwDisciplinePanel'));}
function mount(){const coach=findCoach();if(!coach||document.getElementById('fxwDisciplineBtn'))return;styles();const btn=document.createElement('button');btn.id='fxwDisciplineBtn';btn.type='button';btn.className=coach.className||'';btn.textContent='Discipline';btn.setAttribute('aria-label','Open daily trading discipline checklist');btn.addEventListener('click',open);coach.insertAdjacentElement('afterend',btn);}
function init(){mount();const mo=new MutationObserver(mount);if(document.body)mo.observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();