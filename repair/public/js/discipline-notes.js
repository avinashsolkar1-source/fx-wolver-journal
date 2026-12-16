/* FX WOLVER: add five motivational commitments inside the existing DCP/Discipline view. */
(function(){
'use strict';
const items=[
 ['Follow Your Trading Plan','A professional trader follows a written plan, not a passing emotion. Decide your entry, stop and exit before the trade.'],
 ['Wait for Your Setup','Patience is a trading edge. Do not chase price or enter just because the market is moving.'],
 ['Protect Capital First','Choose position size and stop-loss before entry. Protecting your account keeps you in the game.'],
 ['Respect Your Daily Limit','Respect your personal daily loss limit. Step away, reset and return only when your mind is clear.'],
 ['Review, Learn and Improve','No revenge trading. Record each decision, learn from mistakes and make one small improvement every session.']
];
const key=()=> 'fxw_discipline_'+new Date().toISOString().slice(0,10);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function styles(){if(document.getElementById('fxwDisciplineStyles'))return;const s=document.createElement('style');s.id='fxwDisciplineStyles';s.textContent=`
#fxwDisciplineBlock{margin:16px 0;padding:18px;border:1px solid var(--line,#334155);border-radius:16px;background:var(--panel,rgba(15,23,42,.35));color:var(--text,inherit)}
#fxwDisciplineBlock h3{font-size:17px;margin:0 0 5px}
#fxwDisciplineBlock .fxw-d-sub{color:var(--muted,#94a3b8);font-size:12px;line-height:1.6;margin-bottom:12px}
#fxwDisciplineBlock .fxw-d-motto{padding:12px 14px;margin:0 0 12px;border-radius:11px;background:rgba(34,197,94,.09);border:1px solid rgba(34,197,94,.24);font-size:13px;font-weight:750;line-height:1.55}
#fxwDisciplineBlock .fxw-d-item{display:flex;gap:11px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line,#334155)}
#fxwDisciplineBlock .fxw-d-item input{width:18px;height:18px;margin-top:2px;accent-color:#22c55e;flex:0 0 auto}
#fxwDisciplineBlock .fxw-d-item strong{display:block;font-size:13px;margin-bottom:4px}
#fxwDisciplineBlock .fxw-d-item span{display:block;color:var(--muted,#94a3b8);font-size:11px;line-height:1.55}
#fxwDisciplineBlock .fxw-d-foot{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-top:12px;font-size:12px;color:var(--muted,#94a3b8)}
`;document.head.appendChild(s);}
function mount(){const view=document.getElementById('v-discipline');if(!view||document.getElementById('fxwDisciplineBlock'))return;styles();let state={};try{state=JSON.parse(localStorage.getItem(key())||'{}')||{};}catch(_){}const block=document.createElement('section');block.id='fxwDisciplineBlock';block.innerHTML='<h3>Five Daily Trading Commitments</h3><div class="fxw-d-sub">Small disciplined actions create long-term consistency. Tick each commitment as you complete it today.</div><div class="fxw-d-motto">“You do not need to win every trade. Follow your rules, protect your capital and improve every day. Discipline today builds freedom tomorrow.”</div><div id="fxwDItems">'+items.map((it,i)=>'<label class="fxw-d-item"><input type="checkbox" data-discipline="'+i+'" '+(state[i]?'checked':'')+'><span><strong>'+esc(it[0])+'</strong>'+esc(it[1])+'</span></label>').join('')+'</div><div class="fxw-d-foot"><span id="fxwDProgress"></span><span>Reset automatically each day</span></div>';view.appendChild(block);const checks=[...block.querySelectorAll('[data-discipline]')];const update=()=>{const next={};checks.forEach(c=>{if(c.checked)next[c.dataset.discipline]=true;});try{localStorage.setItem(key(),JSON.stringify(next));}catch(_){}block.querySelector('#fxwDProgress').textContent=checks.filter(c=>c.checked).length+' of 5 commitments completed today';};checks.forEach(c=>c.addEventListener('change',update));update();}
function init(){mount();const mo=new MutationObserver(mount);if(document.body)mo.observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();