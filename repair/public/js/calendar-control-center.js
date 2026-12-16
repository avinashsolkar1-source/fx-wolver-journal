/* FX WOLVER Calendar: direct navigation and ten productivity tools. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
function csv(rows){return rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');}
function mount(){
 const grid=$('calGrid'),view=$('v-calendar');if(!grid||!view||$('fxwCalendarTools'))return;
 const box=document.createElement('section');box.id='fxwCalendarTools';box.className='card';box.style.cssText='margin-bottom:12px;display:grid;gap:12px';
 box.innerHTML='<div style="font-weight:850;font-size:13px">🗓️ CALENDAR CONTROL CENTER</div>'+
 '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px"><label>Jump to year<input id="fxwCalYear" type="number" min="1900" max="2200" style="width:100%;box-sizing:border-box" placeholder="Year"></label><label>Jump to month<select id="fxwCalMonth" style="width:100%">'+Array.from({length:12},(_,i)=>'<option value="'+i+'">'+new Date(2020,i,1).toLocaleString(undefined,{month:'long'})+'</option>').join('')+'</select></label><button type="button" id="fxwCalGo">Go to month</button><label>Find exact date<input id="fxwCalDate" type="date" style="width:100%;box-sizing:border-box"></label><button type="button" id="fxwCalDateGo">Open date</button></div>'+
 '<div><div class="l">1 · YEAR AT A GLANCE · 2 · QUICK MONTH JUMP</div><div id="fxwYearMonths" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px"></div></div>'+
 '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px"><div><div class="l">3 · THIS MONTH TRADES</div><b id="fxwCalTrades">—</b></div><div><div class="l">4 · MONTH NET P&L</div><b id="fxwCalPnl">—</b></div><div><div class="l">5 · NOTES COUNT</div><b id="fxwCalNotes">—</b></div><div><div class="l">6 · BEST DAY</div><b id="fxwCalBest">—</b></div></div>'+
 '<div><div class="l">7 · ACTIVITY HEATMAP · LAST 12 MONTHS</div><div id="fxwCalHeat" style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;margin-top:8px"></div></div>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label>8 · View filter <select id="fxwCalFilter"><option value="all">Trades + Notes</option><option value="trades">Trades only</option><option value="notes">Notes only</option></select></label><button type="button" id="fxwCalCompare">9 · Compare previous month</button><button type="button" id="fxwCalExport">10 · Export this month CSV</button></div><div id="fxwCalCompareOut" style="font-size:12px;color:var(--muted)"></div><div id="fxwCalStatus" style="font-size:11px;color:var(--muted)">Choose any year (1900–2200) and month for direct navigation.</div>';
 const card=grid.closest('.card');card.insertAdjacentElement('afterend',box);
 const months=()=>Array.from({length:12},(_,i)=>i);
 function current(){return new Date(calCursor.getFullYear(),calCursor.getMonth(),1);}
 function data(){const d=current(),prefix=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return {t:trades.filter(x=>String(x.date||'').startsWith(prefix)),n:notes.filter(x=>String(x.date||'').startsWith(prefix))};}
 function refresh(){
  const d=current(),y=d.getFullYear(),m=d.getMonth(),dt=data(),pnl=dt.t.reduce((s,t)=>s+(Number(t.pnl)||0),0);
  $('fxwCalYear').value=y;$('fxwCalMonth').value=m;$('fxwCalTrades').textContent=dt.t.length;$('fxwCalPnl').textContent=(pnl<0?'-':'')+'$'+fmt(Math.abs(pnl));$('fxwCalNotes').textContent=dt.n.length;
  const by={};dt.t.forEach(t=>{const k=t.date;(by[k]??=[]).push(Number(t.pnl)||0);});
  const best=Object.entries(by).sort((a,b)=>b[1].reduce((s,v)=>s+v,0)-a[1].reduce((s,v)=>s+v,0))[0];$('fxwCalBest').textContent=best?best[0]+' · $'+fmt(best[1].reduce((s,v)=>s+v,0)):'—';
  $('fxwYearMonths').innerHTML=months().map(i=>{const prefix=y+'-'+String(i+1).padStart(2,'0'),tc=trades.filter(t=>String(t.date||'').startsWith(prefix)).length,nc=notes.filter(n=>String(n.date||'').startsWith(prefix)).length;return '<button type="button" data-month="'+i+'" style="padding:8px 3px;border:1px solid var(--line);border-radius:8px;background:'+(i===m?'var(--line)':'var(--panel)')+';color:var(--text);font-size:10px">'+new Date(y,i,1).toLocaleString(undefined,{month:'short'})+'<br><b>'+tc+'T · '+nc+'N</b></button>';}).join('');
  const heat=[];for(let i=11;i>=0;i--){const d0=new Date(y,m-i,1),prefix=d0.getFullYear()+'-'+String(d0.getMonth()+1).padStart(2,'0'),count=trades.filter(t=>String(t.date||'').startsWith(prefix)).length+notes.filter(n=>String(n.date||'').startsWith(prefix)).length;heat.push('<div title="'+prefix+': '+count+' entries" style="height:30px;border-radius:5px;background:rgba(34,197,94,'+(count?Math.min(.9,.15+count*.08):.07)+');border:1px solid var(--line)"></div>');}
  $('fxwCalHeat').innerHTML=heat.join('');
 }
 $('fxwCalGo').onclick=()=>{const y=Number($('fxwCalYear').value),m=Number($('fxwCalMonth').value);if(!Number.isInteger(y)||y<1900||y>2200){$('fxwCalStatus').textContent='Enter a year between 1900 and 2200.';return;}calCursor=new Date(y,m,1);calSelectedDate=null;renderCalendar();refresh();$('calDayCard').style.display='none';};
 $('fxwYearMonths').addEventListener('click',e=>{const b=e.target.closest('[data-month]');if(!b)return;$('fxwCalMonth').value=b.dataset.month;$('fxwCalGo').click();});
 $('fxwCalDateGo').onclick=()=>{const v=$('fxwCalDate').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ $('fxwCalStatus').textContent='Choose a valid date first.';return;}calCursor=new Date(Number(v.slice(0,4)),Number(v.slice(5,7))-1,1);renderCalendar();openCalDay(v);refresh();};
 $('fxwCalFilter').onchange=()=>{const v=$('fxwCalFilter').value;grid.dataset.filter=v;grid.querySelectorAll('[data-date]').forEach(el=>{const d=el.dataset.date;const hasT=trades.some(t=>t.date===d),hasN=notes.some(n=>n.date===d);el.style.opacity=(v==='trades'?!hasT:v==='notes'?!hasN:!(hasT||hasN))?'.25':'1';});};
 $('fxwCalCompare').onclick=()=>{const d=current(),prev=new Date(d.getFullYear(),d.getMonth()-1,1),prefix=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'),sum=p=>trades.filter(t=>String(t.date||'').startsWith(p)).reduce((s,t)=>s+(Number(t.pnl)||0),0),a=sum(prefix(d)),b=sum(prefix(prev));$('fxwCalCompareOut').textContent='This month: $'+fmt(a)+' · Previous month: $'+fmt(b)+' · Change: $'+fmt(a-b);};
 $('fxwCalExport').onclick=()=>{const dt=data(),rows=[['Type','Date','Symbol / Title','Direction / Mood','P&L','Details'],...dt.t.map(t=>['Trade',t.date,t.symbol,t.direction,t.pnl,t.setup||'']),...dt.n.map(n=>['Note',n.date,n.title,n.mood,'',n.body||''])];const blob=new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='fxw-calendar-'+current().getFullYear()+'-'+String(current().getMonth()+1).padStart(2,'0')+'.csv';a.click();URL.revokeObjectURL(url);};
 const oldRender=window.renderCalendar;if(typeof oldRender==='function')window.renderCalendar=function(){oldRender();refresh();};
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,0),{once:true});else setTimeout(mount,0);
const obs=new MutationObserver(()=>{if($('calGrid')&&!$('fxwCalendarTools'))mount();});if(document.documentElement)obs.observe(document.documentElement,{childList:true,subtree:true});
})();