/* FX WOLVER: enhance the existing Discipline/DCP section; do not add a second tab. */
(function(){
'use strict';
const items=[
 ['Follow Your Trading Plan','A professional trader follows a written plan, not a passing emotion. Decide your entry, stop and exit before the trade.'],
 ['Wait for Your Setup','Patience is a trading edge. Do not chase price or enter just because the market is moving.'],
 ['Protect Capital First','Choose position size and stop-loss before entry. Protecting your account keeps you in the game.'],
 ['Stop After Your Daily Limit','Respect your personal daily loss limit. Step away, reset and return only when your mind is clear.'],
 ['Review, Learn and Improve','No revenge trading. Record each decision, learn from mistakes and make one small improvement every session.']
];
const key=()=> 'fxw_discipline_'+new Date().toISOString().slice(0,10);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function styles(){if(document.getElementById('fxwDisciplineStyles'))return;const s=document.createElement('style');s.id='fxwDisciplineStyles';s.textContent=`
#fxwDisciplineOverlay{position:fixed;inset:0;z-index:100000;background:rgba(2,6,23,.76);display:grid;place-items:center;padding:16px}
#fxwDisciplinePanel{width:min(640px,100%);max-height:88vh;overflow:auto;background:var(--panel,#111827);color:var(--text,#f8fafc);border:1px solid var(--line,#334155);border-radius:18px;padding:21px;box-shadow:0 24px 70px rgba(0,0,0,.42)}
#fxwDisciplinePanel h2{margin:0 0 6px;font-size:21px}
#fxwDisciplinePanel .fxw-d-sub{color:var(--muted,#94a3b8);font-size:12px;line-height:1.65;margin-bottom:13px}
#fxwDisciplinePanel .fxw-d-motto{padding:12px 14px;margin:0 0 12px;border-radius:11px;background:rgba(34,197,94,.09);border:1px solid rgba(34,197,94,.24);font-size:13px;font-weight:750;line-height:1.55}
#fxwDisciplinePanel .fxw-d-item{display:flex;gap:11px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line,#334155)}
#fxwDisciplinePanel .fxw-d-item input{width:18px;height:18px;margin-top:2px;accent-color:#22c55e;flex:0 0 auto}
#fxwDisciplinePanel .fxw-d-item strong{display:block;font-size:13px;margin-bottom:4px}
#fxwDisciplinePanel .fxw-d-item span{display:block;color:var(--muted,#94a3b8);font-size:11px;line-height:1.55}
#fxwDisciplinePanel .fxw-d-foot{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-top:14px;font-size:12px;color:var(--muted,#94a3b8)}
#fxwDisciplinePanel button{border:1px solid var(--line,#334155);border-radius:9px;background:transparent;color:inherit;padding:9px 13px;font:inherit;font-weight:750;cursor:pointer}
`;document.head.appendChild(s);}
function open(){if(document.getElementById('fxwDisciplineOverlay'))return;let state={};try{state=JSON.parse(localStorage.getItem(key())||'{}')||{};}catch(_){}const overlay=document.createElement('div');overlay.id='fxwDisciplineOverlay';overlay.innerHTML='<section id="fxwDisciplinePanel" role="dialog" aria-modal="true" aria-labelledby="fxwDTitle"><h2 id="fxwDTitle">Discipline Builds Consistency</h2><div class="fxw-d-sub">Five commitments. One disciplined process. Tick each one as you complete it today.</div><div class="fxw-d-motto">“You do not need to win every trade. You need to follow your rules, protect your capital and improve every day.”</div><div id="fxwDItems">'+items.map((it,i)=>'<label class="fxw-d-item"><input type="checkbox" data-discipline="'+i+'" '+(state[i]?'checked':'')+'><span><strong>'+esc(it[0])+'</strong>'+esc(it[1])+'</span></label>').join('')+'</div><div class="fxw-d-foot"><span id="fxwDProgress"></span><button type="button" id="fxwDClose">Close</button></div></section>';document.body.appendChild(overlay);
const checks=[...overlay.querySelectorAll('[data-discipline]')];const update=()=>{const next={};checks.forEach(c=>{if(c.checked)next[c.dataset.discipline]=true;});try{localStorage.setItem(key(),JSON.stringify(next));}catch(_){}overlay.querySelector('#fxwDProgress').textContent=checks.filter(c=>c.checked).length+' of 5 commitments completed today';};checks.forEach(c=>c.addEventListener('change',update));update();overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.id==='fxwDClose')overlay.remove();});}
function findExistingDiscipline(){return [...document.querySelectorAll('button,a,[role="tab"],[role="button"]')].find(el=>{if(el.closest('#fxwDisciplinePanel'))return false;const t=(el.innerText||el.textContent||'').trim().replace(/\\s+/g,' ');return /^(DCP|Discipline)$/i.test(t);});}
function mount(){const oldButton=document.getElementById('fxwDisciplineBtn');if(oldButton)oldButton.remove();const existing=findExistingDiscipline();if(!existing||existing.dataset.fxwDisciplineBound==='1')return;styles();existing.dataset.fxwDisciplineBound='1';existing.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();open();},true);}
function init(){mount();const mo=new MutationObserver(mount);if(document.body)mo.observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();