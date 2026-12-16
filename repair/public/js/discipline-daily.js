/* Daily Discipline dashboard: five connected features inside the existing Discipline section. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const dayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const dayNum=()=>Math.floor(Date.UTC(...dayKey().split('-').map((v,i)=>i===1?Number(v)-1:Number(v)))/86400000);
const storage={read(k,f){try{return JSON.parse(localStorage.getItem('fxw-discipline-'+k))??f;}catch(_){return f;}},write(k,v){try{localStorage.setItem('fxw-discipline-'+k,JSON.stringify(v));}catch(_){}}};
const a=['Today, choose patience','A disciplined trader knows','Before every entry, remember','When the market gets loud','Consistency begins when','Your edge grows when','Strong traders make progress by','Protect your future self:','Let your rules lead','Every session is a chance to'];
const b=['wait for your setup','respect your risk limit','accept that no trade is also a decision','follow the plan, not the emotion','review the process, not just the result','walk away after your rules say stop','keep position size under control','record the truth in your journal','avoid revenge and impulsive entries','focus on one quality decision at a time'];
const c=['that is how confidence is earned.','because capital protection comes first.','and let patience do its work.','small correct actions compound over time.','your next good decision matters most.','long-term consistency beats one big win.','discipline is your real trading advantage.','you are building skill, not chasing luck.','the process is more important than one outcome.','make today a step toward lasting consistency.'];
const prompts=['Which rule will I protect most carefully today?','What would make today a disciplined session?','What market condition will make me stay out?','How will I respond after a losing trade?','What is one decision I can improve today?','When will I stop trading for the day?','What did patience help me avoid today?'];
function quote(){const n=((dayNum()%1000)+1000)%1000;return a[Math.floor(n/100)]+', '+b[Math.floor(n/10)%10]+', '+c[n%10];}
function readDays(){return storage.read('completed-days',[]);}
function stats(){
 const days=new Set(readDays()),today=dayNum();let streak=0;
 for(let n=today;n>=today-365&&days.has(n);n--)streak++;
 let week=0;for(let n=today-6;n<=today;n++)if(days.has(n))week++;
 return {streak,week};
}
function paint(){
 const host=$('fxwDisciplineDaily');if(!host)return;
 const s=stats(),today=dayKey(),saved=storage.read('reflection-'+today,'');
 host.querySelector('[data-quote]').textContent=quote();
 host.querySelector('[data-streak]').textContent=s.streak+' day'+(s.streak===1?'':'s');
 host.querySelector('[data-week]').textContent=s.week+'/7 days';
 const field=host.querySelector('textarea');if(document.activeElement!==field)field.value=saved;
}
function mount(){
 const list=$('habitList');if(!list||$('fxwDisciplineDaily'))return;
 const box=document.createElement('section');box.id='fxwDisciplineDaily';box.style.cssText='margin-top:14px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--panel);display:grid;gap:12px';
 box.innerHTML='<div style="font-weight:800;font-size:13px">DISCIPLINE TOOLKIT</div>'+
 '<div style="padding:12px;border:1px solid var(--line);border-radius:10px;background:rgba(34,197,94,.07)"><div class="l">DAILY MOTIVATION · CHANGES EVERY DAY</div><div data-quote style="font-size:13px;line-height:1.65;margin-top:6px"></div><div style="font-size:10px;color:var(--muted);margin-top:5px">A fresh line each day · 1,000 unique combinations before the cycle repeats.</div></div>'+
 '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px"><div style="padding:11px;border:1px solid var(--line);border-radius:10px"><div class="l">DISCIPLINE STREAK</div><div data-streak style="font-size:19px;font-weight:800;margin-top:5px">0 days</div></div><div style="padding:11px;border:1px solid var(--line);border-radius:10px"><div class="l">LAST 7 DAYS</div><div data-week style="font-size:19px;font-weight:800;margin-top:5px">0/7 days</div></div></div>'+
 '<div style="font-size:12px;color:var(--muted)">Complete all five habits above to record a disciplined day and build your streak.</div>'+
 '<div><div class="l">DAILY REFLECTION</div><div id="fxwDisciplinePrompt" style="font-size:12px;margin:6px 0 8px"></div><textarea rows="3" placeholder="Write one honest sentence about your discipline today..." style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:inherit;font-size:12px"></textarea><div style="font-size:10px;color:var(--muted);margin-top:5px">Saved on this device for today.</div></div>';
 list.insertAdjacentElement('afterend',box);
 const promptIndex=((dayNum()%prompts.length)+prompts.length)%prompts.length;
 $('fxwDisciplinePrompt').textContent=prompts[promptIndex];
 const field=box.querySelector('textarea');field.addEventListener('input',()=>storage.write('reflection-'+dayKey(),field.value));
 const update=()=>{
  const checks=[...list.querySelectorAll('input[type="checkbox"]')];
  if(checks.length>=5&&checks.slice(0,5).every(x=>x.checked)){
   const days=readDays(),n=dayNum();if(!days.includes(n)){days.push(n);storage.write('completed-days',days.slice(-400));}
  }
  paint();
 };
 list.addEventListener('change',update);
 const observer=new MutationObserver(()=>{if(!$('fxwDisciplineDaily'))mount();});observer.observe(list,{childList:true,subtree:true});
 update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
const mo=new MutationObserver(mount);if(document.documentElement)mo.observe(document.documentElement,{childList:true,subtree:true});
})();
