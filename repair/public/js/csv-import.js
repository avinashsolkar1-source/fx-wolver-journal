/* FX WOLVER Journal: broker-agnostic CSV trade importer. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aliases={
 date:['date','time','datetime','open time','close time','timestamp','created at','execution time','deal time','trade time','open date','close date','trade date','deal date','transaction time','order time'],
 brokerId:['ticket','deal id','deal ticket','order id','order ticket','position id','trade id','transaction id','execution id','external id'],
 symbol:['symbol','instrument','market','pair','ticker','asset','contract','product','trading symbol'],
 side:['side','type','direction','action','trade type','buy/sell','order type','deal type','transaction type','cmd','command','position type'],
 entry:['entry','entry price','open price','price open','average entry price','avg entry price','open','price in','buy price','entry rate','open rate','average price','avg price'],
 exit:['exit','exit price','close price','price close','average exit price','avg exit price','close','price out','sell price','exit rate','close rate'],
 quantity:['quantity','qty','volume','lots','lot size','size','amount','filled','filled amount','executed volume','units','contracts','contract size'],
 pnl:['pnl','p&l','p/l','profit','net profit','realized pnl','realized p&l','closed pnl','profit/loss','net pnl','result','gross profit','realized profit','closed profit'],
 commission:['commission','fee','fees','trading fee','commission fee'],
 swap:['swap','funding','funding fee','rollover'],
 stopLoss:['s/l','sl','stop loss','stoploss','stop price','stop level','stoploss price'],
 takeProfit:['t/p','tp','take profit','takeprofit','target price','target level','takeprofit price'],
 notes:['comment','notes','memo','description','strategy','remarks']
};
function norm(s){return String(s||'').replace(/^\uFEFF/,'').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/[()[\]]/g,' ').replace(/\s+/g,' ');}
function detectMapping(sourceHeaders){
 const out={},normalized=sourceHeaders.map(norm);
 for(const key of Object.keys(aliases)){let ix=normalized.findIndex(h=>aliases[key].some(alias=>norm(alias)===h));
  if(ix<0){const tests={date:/^(open|close|trade|deal|execution|transaction|order) (date|time|datetime)$/,symbol:/^(symbol|instrument|market|pair|ticker|asset|contract|product)( name)?$/,side:/^(side|direction|action|trade type|order type|deal type|transaction type|cmd|command|type)$/,entry:/^(entry|open|average|avg) (price|rate)$/,exit:/^(exit|close) (price|rate)$/,quantity:/^(quantity|qty|volume|lots?|lot size|size|amount|units|contracts?)$/,pnl:/^(pnl|profit|net profit|realized profit|closed profit|result|profit loss)$/,stopLoss:/^(stop loss|stop price|stop level)$/,takeProfit:/^(take profit|target price|target level)$/};if(tests[key])ix=normalized.findIndex(h=>tests[key].test(h));}
  if(ix>=0)out[key]=String(ix);
 }
 const priceCols=normalized.map((h,i)=>h==='price'?i:-1).filter(i=>i>=0);if(priceCols.length>=2){if(out.entry==null)out.entry=String(priceCols[0]);if(out.exit==null)out.exit=String(priceCols[1]);}
 const timeCols=normalized.map((h,i)=>h==='time'?i:-1).filter(i=>i>=0);if(timeCols.length>=2&&out.date==null)out.date=String(timeCols[0]);return out;
}
function normalizeFieldName(s){return String(s||'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').toLowerCase().replace(/[_-]+/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
async function parseCSV(text,delimiter){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}
  else if(ch==='"')quoted=true;
  else if(ch===delimiter){row.push(cell);cell='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(v=>String(v).trim()))rows.push(row);row=[];}
  else cell+=ch;
  if(i>0&&i%100000===0)await new Promise(resolve=>setTimeout(resolve,0));
 }
 row.push(cell);if(row.some(v=>String(v).trim()))rows.push(row);
 return rows;
}
function num(v){if(v==null)return null;let s=String(v).trim().replace(/[,$€£₹\s]/g,'');if(!s||s==='-'||s==='—')return null;const par=/^\(.*\)$/.test(s);s=s.replace(/[()]/g,'');const n=Number(s);return Number.isFinite(n)?(par?-n:n):null;}
function dateValue(v){if(v==null||String(v).trim()==='')return '';const s=String(v).trim();const valid=(y,m,d)=>{const x=new Date(Date.UTC(y,m-1,d));return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d?x.toISOString().slice(0,10):'';};let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);if(m)return valid(+m[1],+m[2],+m[3]);m=s.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})/);if(m){const a=+m[1],b=+m[2],y=+m[3];return a>12?valid(y,b,a):b>12?valid(y,a,b):valid(y,b,a);}if(/^\d+(\.\d+)?$/.test(s)){const n=Number(s);if(n>20000&&n<100000){const d=new Date(Date.UTC(1899,11,30)+n*86400000);return d.toISOString().slice(0,10);}if(n>=1e9){const d=new Date(n>1e12?n:n*1000);if(!Number.isNaN(d.getTime()))return d.toISOString().slice(0,10);}}const d=new Date(s);return Number.isNaN(d.getTime())?'':d.toISOString().slice(0,10);}
function isProfileContext(el){
 for(let node=el,depth=0;node&&depth<12;node=node.parentElement,depth++){
  const identity=[node.id,typeof node.className==='string'?node.className:'',node.getAttribute?.('aria-label')||'',node.getAttribute?.('data-panel')||''].join(' ').toLowerCase();
  if(/profile/.test(identity))return true;
  const heads=[...node.querySelectorAll?.('h1,h2,h3,[role="heading"],.modal-title,.dialog-title')||[]].map(x=>(x.textContent||'').trim());
  if(heads.some(x=>/^(my\\s+)?profile(?:\\s+settings)?$|^account\\s+profile$/i.test(x)))return true;
  if(node.matches?.('dialog,[role="dialog"],.modal,.modal-content,.dialog')){
   const title=node.getAttribute('aria-label')||node.getAttribute('data-title')||'';
   if(/^(my\\s+)?profile(?:\\s+settings)?$|^account\\s+profile$/i.test(title))return true;
  }
 }
 return false;
}
function findNewTradeForm(){
 // The app's #dlg is the dedicated New Trade dialog; never mount into any other form.
 const dialog=document.querySelector('#dlg');
 if(!dialog||!dialog.isConnected||!dialog.getBoundingClientRect().width||!dialog.getBoundingClientRect().height)return null;
 if(dialog.hidden||dialog.getAttribute('aria-hidden')==='true'||isProfileContext(dialog))return null;
 const form=dialog.querySelector('form');
 if(!form||!form.getBoundingClientRect().width||!form.getBoundingClientRect().height)return null;
 if(form.closest('#fxwStudioOverlay')||isProfileContext(form))return null;
 return form;
}
function styles(){if($('fxwCsvStyles'))return;const s=document.createElement('style');s.id='fxwCsvStyles';s.textContent=`
#fxwCsvImport{margin:14px 0;padding:20px;border:1px solid var(--line,#273449);border-radius:18px;background:linear-gradient(145deg,var(--panel,#111827),var(--bg,#0b1220));box-shadow:0 12px 32px rgba(0,0,0,.16);font:inherit;position:relative;overflow:hidden}
#fxwCsvImport:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:linear-gradient(180deg,#38bdf8,#6366f1)}
#fxwCsvImport .fxw-ci-head{display:flex;align-items:center;gap:12px;margin-bottom:8px}
#fxwCsvImport .fxw-ci-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:rgba(56,189,248,.12);color:#38bdf8;font-size:21px;font-weight:800}
#fxwCsvImport .fxw-ci-title{font-size:16px;letter-spacing:-.3px;font-weight:800;margin:0;color:var(--text,inherit)}
#fxwCsvImport .fxw-ci-kicker{font-size:10px;text-transform:uppercase;letter-spacing:1.1px;color:#38bdf8;font-weight:800;margin-bottom:3px}
#fxwCsvImport .fxw-ci-sub{font-size:12px;color:var(--muted,#94a3b8);line-height:1.65;margin:10px 0 16px;max-width:720px}
#fxwCsvImport .fxw-ci-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-height:112px;margin:12px 0;padding:18px;border:1.5px dashed var(--line,#64748b);border-radius:14px;background:rgba(56,189,248,.035);text-align:center;color:var(--muted,#94a3b8);transition:border-color .16s,background .16s,transform .16s;cursor:pointer}
#fxwCsvImport .fxw-ci-drop strong{font-size:13px;color:var(--text,inherit)}
#fxwCsvImport .fxw-ci-drop small{font-size:11px;line-height:1.5}
#fxwCsvImport.fxw-ci-drag .fxw-ci-drop{border-color:#38bdf8;background:rgba(56,189,248,.12);transform:translateY(-1px)}
#dlg.fxw-image-drag-active #fImgPreview{outline:2px dashed #38bdf8;outline-offset:5px;border-radius:12px}
#dlg.fxw-image-drag-active #fImgPreview:after{content:'Drop screenshot to attach to this trade';display:block;font-size:11px;color:#38bdf8;font-weight:700;text-align:center;margin-top:7px}
#fxwCsvImport .fxw-ci-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
#fxwCsvImport input[type=file]{flex:1 1 220px;min-width:0;max-width:100%;font:500 12px inherit;color:var(--text,inherit);padding:10px;border:1px dashed var(--line,#475569);border-radius:11px;background:rgba(148,163,184,.05)}
#fxwCsvImport button{border:1px solid var(--line,#475569);border-radius:11px;padding:10px 15px;font:700 12px inherit;cursor:pointer;transition:transform .16s,filter .16s}
#fxwCsvImport button:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.08)}
#fxwCsvImport button:disabled{opacity:.45;cursor:not-allowed}
#fxwCsvImport button.primary{background:linear-gradient(135deg,#0284c7,#4f46e5);color:white;border-color:transparent;box-shadow:0 5px 15px rgba(2,132,199,.22)}
#fxwCsvImport .fxw-ci-status{font-size:12px;color:var(--muted,#94a3b8);margin-top:12px;line-height:1.5}#fxwCsvProgress{width:100%;height:7px;margin-top:10px;border:0;border-radius:9px;overflow:hidden;background:rgba(148,163,184,.16)}#fxwCsvProgress::-webkit-progress-bar{background:rgba(148,163,184,.16)}#fxwCsvProgress::-webkit-progress-value{background:linear-gradient(90deg,#0ea5e9,#6366f1)}
#fxwCsvImport table{width:100%;border-collapse:collapse;font-size:11px;margin-top:10px}
#fxwCsvImport th{color:var(--muted,#94a3b8);font-weight:800;text-transform:uppercase;letter-spacing:.5px;font-size:10px}
#fxwCsvImport th,#fxwCsvImport td{padding:9px 10px;border-bottom:1px solid var(--line,#273449);text-align:left;white-space:nowrap}
#fxwCsvImport .fxw-ci-map{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
#fxwCsvImport .fxw-ci-map label{font-size:11px;color:var(--muted,#94a3b8);font-weight:700;display:grid;gap:6px}
#fxwCsvImport .fxw-ci-map select{width:100%;min-width:0;padding:9px;border:1px solid var(--line,#475569);border-radius:9px;background:var(--bg,#0b1220);color:var(--text,inherit);font:500 12px inherit}
.fxw-trade-action-footer{width:100%;box-sizing:border-box;display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap;margin:18px auto 4px;padding:16px 14px 4px;border-top:1px solid var(--line,#273449);text-align:center}
.fxw-trade-action-footer>button,.fxw-trade-action-footer>input[type=submit]{float:none!important;position:static!important;inset:auto!important;transform:none!important;display:inline-flex!important;justify-content:center;align-items:center;gap:8px;min-width:132px;max-width:100%;min-height:44px;padding:11px 22px!important;border-radius:12px!important;font:700 13px/1.2 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;letter-spacing:.1px;white-space:nowrap;box-sizing:border-box}
.fxw-trade-action-footer button:focus-visible{outline:3px solid rgba(56,189,248,.35);outline-offset:2px}
@media(max-width:520px){#fxwCsvImport{padding:15px}.fxw-trade-action-footer{gap:9px;padding:14px 4px 4px}.fxw-trade-action-footer>button,.fxw-trade-action-footer>input[type=submit]{flex:1 1 100%;width:100%;min-width:0}}
`;document.head.appendChild(s);}
function polishTradeActions(form){
 if(!form)return;
 let footer=form.querySelector('.fxw-trade-action-footer');
 if(!footer){footer=document.createElement('div');footer.className='fxw-trade-action-footer';footer.setAttribute('aria-label','Trade form actions');}
 const buttons=[...form.querySelectorAll('button,input[type="submit"],input[type="button"]')].filter(el=>!el.closest('#fxwCsvImport'));
 const find=(re)=>buttons.find(el=>re.test(String(el.innerText||el.value||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')));
 const summary=find(/^copy\s+summary$/i);
 const cancel=find(/^cancel$/i);
 const save=find(/^save(?:\s+trade)?$/i);
 const ordered=[summary,cancel,save].filter(Boolean);
 if(!ordered.length)return;
 ordered.forEach(el=>{if(el.parentElement!==footer)footer.appendChild(el);});
 const importer=$('fxwCsvImport');
 if(importer&&importer.parentElement===form&&importer.nextElementSibling!==footer)importer.insertAdjacentElement('afterend',footer);
 else if(!footer.isConnected)form.appendChild(footer);
}
function mount(){
 const form=findNewTradeForm();if(!form)return;
 polishTradeActions(form);
 if($('fxwCsvImport'))return;
 styles();
 const card=document.createElement('section');card.id='fxwCsvImport';
 card.innerHTML='<div class="fxw-ci-head"><div class="fxw-ci-icon">⇧</div><div><div class="fxw-ci-kicker">Trade data import</div><div class="fxw-ci-title">Import trades from CSV</div></div></div><p class="fxw-ci-sub">Upload a broker CSV up to <strong>25 MB</strong>. Columns are detected automatically. After scanning, review the preview and click <strong>Save CSV to Trade History</strong> to import. Nothing is saved automatically. If Symbol is not detected, choose its column once.</p><div class="fxw-ci-drop" id="fxwCsvDrop" role="button" tabindex="0" aria-label="Drop a broker CSV file here"><strong>⇩ Drop your broker CSV here</strong><small>Drag a .csv file from your PC, or choose a file below.<br>We will preview it automatically.</small></div><div class="fxw-ci-actions"><input id="fxwCsvFile" type="file" accept=".csv,text/csv,.txt,text/plain"><button id="fxwCsvPreview" type="button">Preview CSV</button><button id="fxwCsvSave" class="primary" type="button" disabled>Save CSV to Trade History</button><button id="fxwCsvCancel" type="button" hidden>Stop safely</button></div><div id="fxwCsvMap" class="fxw-ci-map" hidden></div><progress id="fxwCsvProgress" max="100" value="0" hidden></progress><div id="fxwCsvStatus" class="fxw-ci-status" role="status" aria-live="polite">CSV import is available inside New Trade.</div><div id="fxwCsvTable"></div>';
 const footer=form.querySelector('.fxw-trade-action-footer');
 if(footer)footer.insertAdjacentElement('beforebegin',card);
 else{const submit=form.querySelector('button[type="submit"],input[type="submit"]');if(submit)submit.insertAdjacentElement('beforebegin',card);else form.insertBefore(card,form.firstChild);}
 $('fxwCsvPreview').addEventListener('click',preview);
 $('fxwCsvFile').addEventListener('change',()=>{if($('fxwCsvFile').files[0])preview();});
 const drop=$('fxwCsvDrop');
 const acceptCsv=file=>{if(!file)return;if(!/\.(csv|txt)$/i.test(file.name)&&file.type!=='text/csv'&&file.type!=='text/plain'){setStatus('Please drop a CSV or TXT export file.',true);return;}if(file.size>25*1024*1024){setStatus('CSV is '+(file.size/1048576).toFixed(2)+' MB. Maximum supported size is 25 MB.',true);return;}const dt=new DataTransfer();dt.items.add(file);$('fxwCsvFile').files=dt.files;preview();};
 drop.addEventListener('click',()=> $('fxwCsvFile').click());
 drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('fxwCsvFile').click();}});
 ['dragenter','dragover'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();e.stopPropagation();card.classList.add('fxw-ci-drag');}));
 ['dragleave','dragend'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();if(!drop.contains(e.relatedTarget))card.classList.remove('fxw-ci-drag');}));
 drop.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();card.classList.remove('fxw-ci-drag');acceptCsv([...(e.dataTransfer?.files||[])].find(file=>/\.(csv|txt)$/i.test(file.name)||file.type==='text/csv'||file.type==='text/plain'));});
 $('fxwCsvSave').addEventListener('click',save);$('fxwCsvCancel').addEventListener('click',()=>{cancelImport=true;$('fxwCsvCancel').disabled=true;setStatus('Stopping safely after the current trade is saved…');});
 const dlg=$('dlg');
 if(dlg&&!dlg.dataset.fxwImageDropUi){dlg.dataset.fxwImageDropUi='1';const hasImage=e=>[...(e.dataTransfer?.items||[])].some(x=>x.kind==='file'&&x.type?.startsWith('image/'))||[...(e.dataTransfer?.files||[])].some(x=>x.type?.startsWith('image/'));['dragenter','dragover'].forEach(type=>dlg.addEventListener(type,e=>{if(!hasImage(e))return;e.preventDefault();dlg.classList.add('fxw-image-drag-active');},true));dlg.addEventListener('dragleave',e=>{if(!dlg.contains(e.relatedTarget))dlg.classList.remove('fxw-image-drag-active');},true);dlg.addEventListener('drop',e=>{if(hasImage(e)){e.preventDefault();dlg.classList.remove('fxw-image-drag-active');}},true);}
 const copyBtn=[...form.querySelectorAll('button')].find(el=>/^copy\s+summary$/i.test(String(el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')));
 if(copyBtn&&!copyBtn.dataset.fxwCopySummary){copyBtn.dataset.fxwCopySummary='1';copyBtn.addEventListener('click',async e=>{e.preventDefault();e.stopImmediatePropagation();const rows=[...form.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')].filter(el=>el.value?.trim()).map(el=>{const label=el.id?form.querySelector('label[for="'+CSS.escape(el.id)+'"]'):el.closest('label');const name=(label?.textContent||el.getAttribute('aria-label')||el.name||el.id||'Trade detail').trim().replace(/\s+/g,' ');return name+': '+el.value.trim();});const summary=['FX WOLVER — TRADE SUMMARY',...rows].join('\n');try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(summary);else{const area=document.createElement('textarea');area.value=summary;area.style.position='fixed';area.style.opacity='0';document.body.appendChild(area);area.select();const ok=document.execCommand('copy');area.remove();if(!ok)throw Error('Clipboard unavailable');}setStatus('Trade summary copied to clipboard.');}catch(err){setStatus('Could not copy summary. Please allow clipboard access and try again.',true);}},true);}
}
let parsed=null,headers=[],mapped={},previewRows=[],csvEncoding='utf-8';
function setStatus(s,bad){const el=$('fxwCsvStatus');if(el){el.textContent=s;el.style.color=bad?'#ef4444':'var(--muted)';}}
let previewToken=0,activeFile=null,previewSample=[],cancelImport=false;
function detectDelimiter(text){const counts={',':0,';':0,'\t':0};let quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){i++;continue;}quoted=!quoted;continue;}if(!quoted&&(ch==='\r'||ch==='\n'))break;if(!quoted&&Object.prototype.hasOwnProperty.call(counts,ch))counts[ch]++;}return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];}
function detectCSVEncoding(bytes){
 if(bytes.length>=2&&bytes[0]===0xFF&&bytes[1]===0xFE)return 'utf-16le';
 if(bytes.length>=2&&bytes[0]===0xFE&&bytes[1]===0xFF)return 'utf-16be';
 if(bytes.length>=4&&bytes[0]===0x3C&&bytes[1]===0x00&&bytes[2]===0x3F&&bytes[3]===0x00)return 'utf-16le';
 if(bytes.length>=4&&bytes[0]===0x00&&bytes[1]===0x3C&&bytes[2]===0x00&&bytes[3]===0x3F)return 'utf-16be';
 return 'utf-8';
}
async function scanCSVMainThread(file,delimiter,onRow,onProgress,encoding='utf-8'){
 const decoder=new TextDecoder(encoding);let row=[],cell='',quoted=false,skipLF=false,buffer='',offset=0;
 const emit=()=>{let pending;if(row.some(v=>String(v).trim()))pending=onRow(row);row=[];return pending;};
 const consume=async(final=false)=>{
  let i=0,started=performance.now();
  while(i<buffer.length){
   const ch=buffer[i],next=buffer[i+1];
   if(skipLF){skipLF=false;if(ch==='\n'){i++;continue;}}
   if(quoted){if(ch==='"'){if(i+1>=buffer.length&&!final)break;if(next==='"'){cell+='"';i+=2;continue;}quoted=false;}else cell+=ch;}
   else if(ch==='"')quoted=true;
   else if(ch===delimiter){row.push(cell);cell='';}
   else if(ch==='\r'||ch==='\n'){row.push(cell);cell='';const pending=emit();if(pending&&typeof pending.then==='function')await pending;if(ch==='\r')skipLF=true;}
   else cell+=ch;
   i++;
   if(i%4096===0&&performance.now()-started>8){buffer=buffer.slice(i);await new Promise(resolve=>setTimeout(resolve,0));i=0;started=performance.now();}
  }
  buffer=buffer.slice(i);
 };
 while(offset<file.size){
  const chunk=await file.slice(offset,Math.min(offset+16*1024,file.size)).arrayBuffer();offset+=chunk.byteLength;
  buffer+=decoder.decode(chunk,{stream:offset<file.size});
  if(onProgress)onProgress(offset,file.size);
  await consume(false);
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 buffer+=decoder.decode();await consume(true);row.push(cell);const pending=emit();if(pending&&typeof pending.then==='function')await pending;
}
async function scanCSV(file,delimiter,onRow,onProgress,encoding='utf-8'){
 if(typeof Worker==='undefined')return scanCSVMainThread(file,delimiter,onRow,onProgress,encoding);
 const worker=new Worker('/js/csv-worker.js?v=csv-worker-20261216');
 let finished=false,chain=Promise.resolve(),rejectWorker;
 const completion=new Promise((resolve,reject)=>{
  rejectWorker=reject;
  worker.onmessage=event=>{
   const msg=event.data||{};
   if(msg.type==='progress'){if(onProgress)onProgress(msg.bytes,file.size);return;}
   if(msg.type==='batch'){
    chain=chain.then(async()=>{for(const row of msg.rows){const result=onRow(row);if(result&&typeof result.then==='function')await result;}worker.postMessage({type:'ack',id:msg.id});}).catch(error=>{worker.postMessage({type:'cancel'});reject(error);});
    return;
   }
   if(msg.type==='done'){chain.then(()=>{finished=true;resolve();}).catch(reject);}
   if(msg.type==='error')reject(new Error(msg.message||'CSV worker failed.'));
  };
  worker.onerror=event=>reject(new Error(event.message||'CSV worker crashed.'));
 });
 worker.postMessage({type:'start',file,delimiter,encoding});
 try{await completion;}finally{worker.terminate();}
}
async function preview(){
 const token=++previewToken,file=$('fxwCsvFile').files[0];if(!file){setStatus('Please choose a CSV file first.',true);return;}
 if(!/\.(csv|txt)$/i.test(file.name)&&file.type!=='text/csv'&&file.type!=='text/plain'){setStatus('Please choose a CSV or TXT file.',true);return;}
 const MAX_CSV_BYTES=25*1024*1024;
 const MAX_CSV_ROWS=10000;
 if(file.size>MAX_CSV_BYTES){setStatus('CSV is '+(file.size/1048576).toFixed(2)+' MB. Maximum supported size is 25 MB. Please split the export into smaller files.',true);$('fxwCsvFile').value='';return;}
 activeFile=file;parsed=[];previewRows=[];previewSample=[];$('fxwCsvSave').disabled=true;$('fxwCsvPreview').disabled=true;
 setStatus('Reading CSV… 0 KB / '+formatBytes(file.size)+' (0%)');
 try{
  const firstBytes=new Uint8Array(await file.slice(0,65536).arrayBuffer());if(token!==previewToken)return;
  const encoding=detectCSVEncoding(firstBytes);csvEncoding=encoding;const head=new TextDecoder(encoding).decode(firstBytes);
  const delimiter=detectDelimiter(head);let count=0,headerSeen=false,lastProgress=0;
  await scanCSV(file,delimiter,row=>{
   if(token!==previewToken)return;
   if(!headerSeen){headers=row.map((h,i)=>String(h||('Column '+(i+1))).trim());headerSeen=true;mapped=detectMapping(headers);return;}
   count++;if(count>MAX_CSV_ROWS)throw Error('This file contains more than 10,000 trades. To keep the journal responsive, split it into files of up to 10,000 trades each and upload them one by one.');if(previewSample.length<15)previewSample.push(row);
   if(count%5000===0)setStatus('Scanning CSV… '+count.toLocaleString()+' rows checked.');
  },(bytes,total)=>{if(bytes-lastProgress>=128*1024||bytes===total){lastProgress=bytes;const pct=Math.round(bytes/Math.max(1,total)*100);setStatus('Reading CSV… '+formatBytes(bytes)+' / '+formatBytes(total)+' ('+pct+'%) · '+count.toLocaleString()+' rows found');}},encoding);

  if(!headerSeen||!count)throw Error('CSV must contain a header row and at least one trade row.');
  parsed={file,delimiter,rowCount:count};renderMapping();renderPreview();
  setStatus(count.toLocaleString()+' trade rows detected in '+esc(file.name)+' ('+formatBytes(file.size)+'). Showing 15 rows in the preview. All valid CSV rows will be imported automatically; safe per-file limit: 10,000 trades / 25 MB.');
  if(mapped.symbol!=null)setStatus('CSV preview ready: '+count.toLocaleString()+' trade rows detected. Nothing has been saved yet. Click “Save CSV to Trade History” when you are ready.');else setStatus('CSV read, but Symbol / Instrument column was not detected. Choose it in the mapping above to continue.',true);
 }catch(e){parsed=null;activeFile=null;$('fxwCsvSave').disabled=true;setStatus(e.message||'Could not read this CSV.',true);}
 finally{if(token===previewToken)$('fxwCsvPreview').disabled=false;}
}
function renderMapping(){
 const box=$('fxwCsvMap');box.hidden=false;
 const fields=[['date','Date / time'],['brokerId','Broker ticket / ID'],['symbol','Symbol'],['side','Buy / sell'],['entry','Entry price'],['exit','Exit price'],['quantity','Volume / quantity'],['stopLoss','Stop Loss'],['takeProfit','Take Profit'],['pnl','Profit / loss'],['commission','Commission / fee'],['swap','Swap / funding'],['notes','Comment']];
 box.innerHTML=fields.map(([k,label])=>'<label>'+label+'<select data-fxw-map="'+k+'"><option value="">Not mapped</option>'+headers.map((h,i)=>'<option value="'+i+'" '+(mapped[k]===String(i)?'selected':'')+'>'+esc(h)+'</option>').join('')+'</select></label>').join('');
 box.querySelectorAll('select').forEach(el=>el.addEventListener('change',()=>{mapped[el.dataset.fxwMap]=el.value;renderPreview();}));
}
function mappedRow(row){
 const get=k=>mapped[k]==null||mapped[k]===''?'':String(row[Number(mapped[k])]??'').trim();
 const sideRaw=get('side').toLowerCase();
 const side=/sell|short/.test(sideRaw)?'sell':/buy|long/.test(sideRaw)?'buy':sideRaw;
 const quantity=num(get('quantity')),entry=num(get('entry')),exit=num(get('exit')),pnl=num(get('pnl')),stopLoss=num(get('stopLoss')),takeProfit=num(get('takeProfit'));
 const validRR=entry!==null&&stopLoss!==null&&takeProfit!==null&&entry>0&&(side==='sell'?(stopLoss>entry&&takeProfit<entry):(stopLoss<entry&&takeProfit>entry));
 const rr=validRR?'1:'+(Math.abs(takeProfit-entry)/Math.abs(entry-stopLoss)).toFixed(2):'';
 return {date:dateValue(get('date')),symbol:get('symbol'),side,type:side,direction:side==='sell'?'Sell':'Buy',entry,entryPrice:entry,exit,exitPrice:exit,quantity,lotSize:quantity,lots:quantity,volume:quantity,size:quantity,pnl,profit:pnl,netPnl:pnl,stopLoss,takeProfit,sl:stopLoss,tp:takeProfit,rr,emotion:'Disciplined',rating:3,session:'',favorite:false,loggedAt:Date.now(),commission:num(get('commission')),swap:num(get('swap')),notes:get('notes'),brokerId:get('brokerId')};
}
function setFormField(field,value){
 if(value==null||value==='')return false;
 const form=findNewTradeForm();if(!form)return false;
 const candidates={symbol:['symbol','instrument','market','pair','ticker','asset','contract'],side:['side','direction','buy sell','trade type','type'],entry:['entry','entry price','open price','price open'],exit:['exit','exit price','close price','price close'],quantity:['lot size','lots','lot','volume','quantity','qty','size'],stopLoss:['stop loss','stoploss','s l','sl','stop price'],takeProfit:['take profit','takeprofit','t p','tp','target price'],pnl:['profit','profit loss','pnl','p l','net profit','result'],date:['date','time','datetime','open time','trade date','entry date'],notes:['notes','comment','memo','description','strategy'],commission:['commission','fee','fees'],swap:['swap','funding','rollover']}[field]||[];
 const normField=normalizeFieldName;
 const nodes=[...form.querySelectorAll('input:not([type=file]):not([type=hidden]),select,textarea')];
 const target=nodes.find(el=>{
  const id=normField(el.id),name=normField(el.name),ph=normField(el.placeholder),aria=normField(el.getAttribute('aria-label'));
  const label=el.id?form.querySelector('label[for="'+CSS.escape(el.id)+'"]'):el.closest('label');
  const txt=normField(label?.textContent);
  return candidates.some(k=>{const key=normField(k);return [id,name,ph,aria,txt].some(v=>v===key||v.includes(key));});
 });
 if(!target)return false;
 if(String(target.value||'').trim()&&!target.dataset.fxwCsvAutofilled)return false;
 let next=String(value);
 if(field==='side'){const s=next.toLowerCase();next=/sell|short/.test(s)?'Sell':/buy|long/.test(s)?'Buy':next;}
 if(target.tagName==='SELECT'){const option=[...target.options].find(o=>String(o.value).toLowerCase()===next.toLowerCase()||String(o.textContent).trim().toLowerCase()===next.toLowerCase());if(option)next=option.value;else if(field==='symbol'||field==='side')target.add(new Option(next,next));}
 if(target.type==='date'&&field==='date')next=next.slice(0,10);
 if(target.type==='datetime-local'&&field==='date')next=next.slice(0,10)+'T00:00';
 target.value=next;target.dataset.fxwCsvAutofilled='1';
 target.dispatchEvent(new Event('input',{bubbles:true}));
 target.dispatchEvent(new Event('change',{bubbles:true}));
 return true;
}
function fillNewTradeForm(trade){
 const values={date:trade.date,symbol:trade.symbol,side:trade.side,entry:trade.entry,exit:trade.exit,quantity:trade.quantity,stopLoss:trade.stopLoss,takeProfit:trade.takeProfit,pnl:trade.pnl,commission:trade.commission,swap:trade.swap,notes:trade.notes};
 let count=0;for(const [key,value] of Object.entries(values))if(setFormField(key,value))count++;
 return count;
}
function renderPreview(){
 previewRows=previewSample.map(mappedRow).filter(x=>x.symbol);
 $('fxwCsvSave').disabled=!parsed||!parsed.rowCount||!mapped.symbol;
 if(!previewRows.length)setStatus('Please map the Symbol / Instrument field above to continue.');
 const show=previewRows;
 $('fxwCsvTable').innerHTML='<div class="fxw-ci-status"><strong>'+ (parsed?.rowCount||0).toLocaleString()+' trade rows found</strong> · Previewing '+show.length+' rows · All rows will be imported (not just the preview).</div><div style="overflow:auto"><table><thead><tr><th>Row</th><th>Date</th><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Exit</th><th>P&amp;L</th></tr></thead><tbody>'+show.map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(x.date||'—')+'</td><td>'+esc(x.symbol)+'</td><td>'+esc(x.side||'—')+'</td><td>'+esc(x.quantity??'—')+'</td><td>'+esc(x.entry??'—')+'</td><td>'+esc(x.exit??'—')+'</td><td>'+esc(x.pnl??'—')+'</td></tr>').join('')+'</tbody></table></div>';
 if(previewRows.length){const filled=fillNewTradeForm(previewRows[0]);const note=$('fxwCsvStatus');if(note)note.textContent='Previewing '+previewRows.length+' of '+(parsed?.rowCount||0).toLocaleString()+' CSV trade rows. '+(filled?'Only the first trade is copied into the New Trade form as a quick glance. ':'')+'Nothing is saved yet. Click “Save CSV to Trade History” to import all valid rows into your cloud journal; this preview does not limit the import.';}
}
function signature(t){
 const value=t||{},clean=v=>{if(v==null)return '';const s=String(v).trim().toLowerCase();if(!s)return '';const n=Number(s);return Number.isFinite(n)&&/^[-+]?\d+(\.\d+)?$/.test(s)?String(n):s;};
 const side=value.side||value.direction||value.type||'';
 const fields=[value.brokerId||value.ticket||value.dealId||value.orderId||'',value.date||'',value.symbol||'',side,value.entry??value.entryPrice,value.exit??value.exitPrice,value.quantity??value.size??value.lotSize,value.stopLoss??value.sl,value.takeProfit??value.tp,value.pnl??value.profit??value.netPnl,value.commission,value.swap,value.notes];
 return JSON.stringify(fields.map(clean));
}
function stableImportId(t){const value=signature(t);let h1=2166136261,h2=0x9e3779b9;for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);h1=Math.imul(h1^c,16777619);h2=Math.imul(h2^c,2246822519);}return 'csv_'+(h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0');}
function formatBytes(bytes){return Math.round(bytes/1024).toLocaleString()+' KB';}
async function save(){
 const button=$('fxwCsvSave');if(!parsed||!activeFile||!parsed.rowCount)return;
 if(activeFile.size>25*1024*1024){setStatus('This CSV exceeds the 25 MB limit. Please choose a smaller file.',true);return;}
 if(typeof DB==='undefined'||typeof DB.putMany!=='function'){setStatus('Batch journal storage is not ready. Please reload and try again.',true);return;}
 const uid=typeof activeUid==='function'?activeUid():(localStorage.getItem('fxw_active_uid')||'guest');
 button.disabled=true;$('fxwCsvPreview').disabled=true;$('fxwCsvCancel').hidden=false;$('fxwCsvCancel').disabled=false;cancelImport=false;const progress=$('fxwCsvProgress');progress.hidden=false;progress.value=0;setStatus('Preparing secure batch import…');
 let saved=0,duplicates=0,failed=0,scanned=0,batch=[];
 const seenSignatures=new Set();
 const BATCH_SIZE=200;
 const writeWithRetry=async(items)=>{let lastError;for(let attempt=0;attempt<3;attempt++){try{await DB.putMany('journal_trades',uid,items);return;}catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)));}}throw lastError;};
 const flush=async()=>{if(!batch.length)return;const current=batch;batch=[];await writeWithRetry(current);saved+=current.length;};
 try{
  // Build a durable deduplication index from prior CSV imports before accepting new rows.
  // This also catches duplicates left by older row-number-based import IDs.
  const existingTrades=await DB.list('journal_trades',uid);
  for(const existing of existingTrades){if(existing?.source==='csv_import')seenSignatures.add(signature(existing));}
  let header=true,lastProgress=0;
  await scanCSV(activeFile,parsed.delimiter,row=>{
   if(cancelImport)return;
   if(header){header=false;return;}
   const t=mappedRow(row);scanned++;if(!t.symbol){failed++;return;}
   const tradeSignature=signature(t);if(seenSignatures.has(tradeSignature)){duplicates++;return;}seenSignatures.add(tradeSignature);
   const id=stableImportId(t);
   const record={...t,id,source:'csv_import',importedAt:new Date().toISOString(),status:'closed'};
   batch.push({id,data:record});
   if(batch.length>=BATCH_SIZE)return flush();
   if(scanned%2000===0)setStatus((cancelImport?'Stopping… ':'Importing… ')+formatBytes(activeFile.size)+' · '+scanned.toLocaleString()+'/'+parsed.rowCount.toLocaleString()+' rows scanned; '+saved.toLocaleString()+' safely saved.');
  },(bytes,total)=>{if(bytes-lastProgress>=128*1024||bytes===total){lastProgress=bytes;const pct=Math.round(bytes/Math.max(1,total)*100);progress.value=pct;setStatus('Importing… '+formatBytes(bytes)+' / '+formatBytes(total)+' ('+pct+'%) · '+scanned.toLocaleString()+' rows scanned · '+saved.toLocaleString()+' saved');}},csvEncoding);

  await flush();
  // Avoid the full app render here; it reloads the entire journal and may freeze after bulk import.
  if(cancelImport)setStatus('Import paused safely: '+saved.toLocaleString()+' trades saved, '+duplicates.toLocaleString()+' duplicates skipped. Select the same CSV again to resume; saved trades will be skipped.');
  else{const summary='Import complete: '+saved.toLocaleString()+' trades saved to your journal. '+duplicates.toLocaleString()+' duplicates skipped.'+(failed?' '+failed.toLocaleString()+' rows skipped (missing symbol).':'');try{const sessionCheck=await supabaseClient.auth.getUser();if(sessionCheck.error)throw sessionCheck.error;if(!sessionCheck.data?.user)throw new Error('Your sign-in session is no longer active. The imported trades are saved; sign in again to view them.');localStorage.setItem('fxw_active_uid',sessionCheck.data.user.id);if(typeof startApp==='function'){const refreshed=await startApp({user:sessionCheck.data.user});if(refreshed!=='ok')throw new Error('The journal did not finish refreshing. Your imported trades are saved; refresh the page while signed in.');setStatus(summary+' Journal refreshed without signing you out.');}else setStatus(summary+' Your sign-in is kept. Refresh the page to view the imported trades.');}catch(refreshError){console.error('CSV import completed; journal refresh needs attention:',refreshError);setStatus(summary+' Your trades are saved. The session was not signed out; refresh the page to reload the journal.',true);}$('fxwCsvFile').value='';$('fxwCsvTable').innerHTML='';$('fxwCsvMap').hidden=true;parsed=null;activeFile=null;previewRows=[];previewSample=[];}
 }catch(e){console.error(e);setStatus('Import stopped after '+saved.toLocaleString()+' trades safely saved: '+(e.message||'Could not save remaining rows.')+'. Your original CSV is still available; retrying will skip already-saved duplicates.',true);}
 finally{button.disabled=!parsed;$('fxwCsvPreview').disabled=false;$('fxwCsvCancel').hidden=true;$('fxwCsvCancel').disabled=false;if(!cancelImport&&parsed)$('fxwCsvProgress').hidden=true;}
}
function boot(){mount();const tabs=$('mainTabs');if(tabs)tabs.addEventListener('click',()=>setTimeout(()=>{if(!$('fxwCsvImport'))mount();},0));document.addEventListener('click',()=>setTimeout(()=>{if(!$('fxwCsvImport'))mount();},0),true);new MutationObserver(()=>{if($('fxwCsvImport'))return;mount();}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();