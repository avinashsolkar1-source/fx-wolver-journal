/* FX WOLVER Risk Lab: live R:R + five practical risk tools. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const n=id=>{const v=Number($(id)?.value);return Number.isFinite(v)&&String($(id)?.value||'').trim()!==''?v:null;};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString(undefined,{maximumFractionDigits:d}):'—';
function styles(){
 if($('fxwRiskStyles'))return;
 const s=document.createElement('style');s.id='fxwRiskStyles';s.textContent=`
#fxwRiskLive{grid-column:1/-1;margin:2px 0 8px;padding:14px;border:1px solid var(--line);border-radius:13px;background:rgba(59,130,246,.055)}
#fxwRiskLive .fxw-rr-grid,#fxwRiskLab .fxw-risk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}
.fxw-risk-metric{padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.fxw-risk-metric small{display:block;color:var(--muted);font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.fxw-risk-metric b{display:block;margin-top:5px;font-size:18px;font-variant-numeric:tabular-nums}
#fxwRiskLab{margin:12px 0;padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}
#fxwRiskLab h3{margin:0 0 5px;font-size:17px}
#fxwRiskLab .fxw-risk-sub{margin:0 0 12px;color:var(--muted);font-size:12px}
#fxwRiskLab label{display:grid;gap:5px;font-size:11px;color:var(--muted);font-weight:700}
#fxwRiskLab input{width:100%;min-width:0;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:inherit;font-size:13px}
#fxwRiskLab .fxw-risk-result{margin-top:10px;padding:11px;border-radius:10px;background:rgba(16,185,129,.08);font-size:12px;line-height:1.55}
#fxwRiskLab .fxw-risk-check{display:flex;align-items:flex-start;gap:8px;padding:7px 0;font-size:12px;color:var(--text)}
#fxwRiskLab .fxw-risk-check input{width:auto;margin:2px 0 0}
#fxwRiskLab .fxw-risk-foot{font-size:10px;color:var(--muted);margin-top:9px;line-height:1.5}
@media(max-width:520px){#fxwRiskLab{padding:12px}}
`;document.head.appendChild(s);
}
function addTradeFields(){
 const form=$('form'),entry=$('fEntry'),rr=$('fRR');if(!form||!entry||!rr)return;
 if(!$('fStopLoss')){
  const wrap=document.createElement('div');wrap.innerHTML='<div><label for="fStopLoss">Stop Loss (SL)</label><input type="number" step="any" id="fStopLoss" placeholder="Planned stop price"></div><div><label for="fTakeProfit">Take Profit (TP)</label><input type="number" step="any" id="fTakeProfit" placeholder="Planned target price"></div>';
  const host=entry.closest('div');if(host&&host.parentElement){const sl=wrap.firstElementChild,tp=wrap.lastElementChild;host.insertAdjacentElement('afterend',sl);sl.insertAdjacentElement('afterend',tp);}
 }
 rr.title='Calculated automatically when Entry, Stop Loss and Take Profit are valid; otherwise you can enter a manual ratio.';
 rr.placeholder='Auto-calculated from SL and TP';
 let panel=$('fxwRiskLive');
 if(!panel){panel=document.createElement('div');panel.id='fxwRiskLive';panel.innerHTML='<div style="font-size:11px;font-weight:850;letter-spacing:.08em;margin-bottom:9px">LIVE RISK–REWARD</div><div class="fxw-rr-grid"><div class="fxw-risk-metric"><small>Risk distance</small><b id="fxwRiskDist">—</b></div><div class="fxw-risk-metric"><small>Reward distance</small><b id="fxwRewardDist">—</b></div><div class="fxw-risk-metric"><small>Risk : Reward</small><b id="fxwRRValue">Add SL & TP</b></div><div class="fxw-risk-metric"><small>Break-even win rate</small><b id="fxwBEValue">—</b></div></div><div id="fxwRiskHint" style="font-size:10px;color:var(--muted);margin-top:8px">Choose Entry, Stop Loss and Take Profit. The saved Risk : Reward field updates automatically.</div>';rr.closest('div').insertAdjacentElement('afterend',panel);}
 function calc(){
  const e=n('fEntry'),sl=n('fStopLoss'),tp=n('fTakeProfit'),dir=$('fDir')?.value||'Buy';
  const valid=e!==null&&sl!==null&&tp!==null&&e>0&&(dir==='Buy'?(sl<e&&tp>e):(sl>e&&tp<e));
  const risk=valid?Math.abs(e-sl):null,reward=valid?Math.abs(tp-e):null,ratio=valid?reward/risk:null;
  $('fxwRiskDist').textContent=fmt(risk);$('fxwRewardDist').textContent=fmt(reward);
  $('fxwRRValue').textContent=valid?'1 : '+fmt(ratio,2):'Check prices';
  $('fxwBEValue').textContent=valid?fmt(100/(1+ratio),1)+'%':'—';
  $('fxwRiskHint').textContent=valid?'Valid '+dir+' setup. R:R saved automatically as 1:'+fmt(ratio,2)+'.': 'For '+dir+', '+(dir==='Buy'?'SL must be below Entry and TP above Entry.':'SL must be above Entry and TP below Entry.');
  if(valid){rr.value='1:'+fmt(ratio,2);rr.readOnly=true;form.dataset.fxwRiskCalculated='1';form.dataset.fxwRiskRatio=rr.value;}
  else{if(form.dataset.fxwRiskCalculated==='1')rr.value='';rr.readOnly=false;delete form.dataset.fxwRiskCalculated;form.dataset.fxwRiskRatio='';}
 }
 ['fEntry','fStopLoss','fTakeProfit','fDir'].forEach(id=>$(id)?.addEventListener('input',calc));
 $('fDir')?.addEventListener('change',calc);
 $('dlg')?.addEventListener('close',()=>{form.dataset.fxwRiskRatio='';});
 $('form')?.addEventListener('reset',()=>setTimeout(calc,0));
 calc();
}
function addRiskLab(){
 const dash=$('v-dash'),stats=dash?.querySelector('.stats');if(!stats||$('fxwRiskLab'))return;
 const box=document.createElement('section');box.id='fxwRiskLab';box.innerHTML=`
 <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><div style="font-size:10px;letter-spacing:.12em;color:var(--blue);font-weight:850">FX WOLVER • RISK MANAGEMENT</div><h3>Risk Lab</h3><p class="fxw-risk-sub">Five practical tools to plan trades with discipline.</p></div><span style="font-size:10px;color:var(--muted)">Live calculations</span></div>
 <div class="fxw-risk-grid">
  <div class="fxw-risk-metric"><small>1 · Position size</small><label>Account balance<input id="fxwAccount" type="number" min="0" step="any" placeholder="e.g. 10000"></label><label style="margin-top:8px">Risk per trade (%)<input id="fxwRiskPct" type="number" min=".01" max="100" step=".1" value="1"></label><label style="margin-top:8px">Entry price<input id="fxwSizeEntry" type="number" step="any"></label><label style="margin-top:8px">Stop price<input id="fxwSizeStop" type="number" step="any"></label><div class="fxw-risk-result" id="fxwSizeOut">Enter balance, entry and stop to estimate size.</div></div>
  <div class="fxw-risk-metric"><small>2 · Break-even win rate</small><label>Average reward (R)<input id="fxwAvgReward" type="number" min=".01" step=".1" value="2"></label><div class="fxw-risk-result" id="fxwBreakEven">Required win rate: 33.3%</div></div>
  <div class="fxw-risk-metric"><small>3 · Risk amount & cap</small><label>Account balance<input id="fxwCapBalance" type="number" min="0" step="any" placeholder="e.g. 10000"></label><label style="margin-top:8px">Daily loss limit (%)<input id="fxwDailyPct" type="number" min=".1" max="100" step=".1" value="3"></label><div class="fxw-risk-result" id="fxwDailyCap">Daily loss cap will appear here.</div></div>
  <div class="fxw-risk-metric"><small>4 · Trade quality check</small><label>Planned R:R<input id="fxwQualityRR" type="number" min="0" step=".1" value="2"></label><label style="margin-top:8px">Risk per trade (%)<input id="fxwQualityRisk" type="number" min="0" step=".1" value="1"></label><div class="fxw-risk-result" id="fxwQualityOut">Good starting point: R:R 2 or higher and risk kept small.</div></div>
  <div class="fxw-risk-metric"><small>5 · Pre-trade checklist</small><div id="fxwChecklist"><label class="fxw-risk-check"><input type="checkbox"> Setup matches my strategy</label><label class="fxw-risk-check"><input type="checkbox"> Stop Loss is placed</label><label class="fxw-risk-check"><input type="checkbox"> Position size matches risk</label><label class="fxw-risk-check"><input type="checkbox"> R:R is acceptable</label><label class="fxw-risk-check"><input type="checkbox"> I am calm and focused</label></div><div class="fxw-risk-result" id="fxwCheckOut">0 of 5 checks complete.</div></div>
 </div><div class="fxw-risk-foot">Position size is shown as units (risk amount ÷ entry-to-stop distance). For forex, CFDs, futures or contracts, convert units using your broker’s contract size, pip value and account currency before placing an order. These tools are planning aids, not trade signals.</div>`;
 stats.insertAdjacentElement('afterend',box);
 const recalc=()=>{
  const bal=n('fxwAccount'),pct=n('fxwRiskPct'),entry=n('fxwSizeEntry'),stop=n('fxwSizeStop');
  const risk=bal!==null&&pct!==null?bal*pct/100:null;
  $('fxwSizeOut').textContent=risk!==null&&entry!==null&&stop!==null&&Math.abs(entry-stop)>0?'Risk budget: '+fmt(risk,2)+' • Estimated units: '+fmt(risk/Math.abs(entry-stop),4):'Enter balance, entry and stop to estimate size.';
  const r=n('fxwAvgReward');$('fxwBreakEven').textContent=r>0?'Required win rate: '+fmt(100/(1+r),1)+'%':'Enter a reward greater than zero.';
  const cb=n('fxwCapBalance'),dp=n('fxwDailyPct');$('fxwDailyCap').textContent=cb!==null&&dp!==null?'Daily loss limit: '+fmt(cb*dp/100,2):'Enter balance and daily limit.';
  const qr=n('fxwQualityRR'),qp=n('fxwQualityRisk');$('fxwQualityOut').textContent=qr!==null&&qp!==null?(qr>=2&&qp<=1?'Good risk profile. Keep the stop and size unchanged.':qr<1?'Low R:R: review the setup before entering.':qp>2?'High per-trade risk: consider reducing size.':'Review the setup and keep risk controlled.'):'Enter R:R and risk percentage.';
 };
 ['fxwAccount','fxwRiskPct','fxwSizeEntry','fxwSizeStop','fxwAvgReward','fxwCapBalance','fxwDailyPct','fxwQualityRR','fxwQualityRisk'].forEach(id=>$(id)?.addEventListener('input',recalc));
 $('fxwChecklist').addEventListener('change',()=>{const count=$('fxwChecklist').querySelectorAll('input:checked').length;$('fxwCheckOut').textContent=count+' of 5 checks complete.';});
 recalc();
}
function init(){styles();addTradeFields();addRiskLab();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
// The journal form and dashboard are static in index.html. A document-wide
// MutationObserver here re-ran DOM enhancement code for every other widget's
// insertion and could starve DOMContentLoaded on slower browsers. One init is enough.
})();