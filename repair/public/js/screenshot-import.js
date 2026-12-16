/* FX WOLVER Journal: screenshot OCR trade capture. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let screenshot=null,ocrText='';
function findView(){
 const tabs=$('mainTabs');if(tabs){const b=[...tabs.querySelectorAll('button[data-tab]')].find(x=>/trade|journal/i.test((x.dataset.tab||'')+' '+x.textContent));if(b){const v=$('v-'+b.dataset.tab);if(v)return v;}}
 return $('v-trades')||$('v-journal')||$('v-trade');
}
function mount(){
 const view=findView();if(!view||$('fxwScreenshotImport'))return;
 const card=document.createElement('section');card.id='fxwScreenshotImport';
 card.style.cssText='margin:0 0 14px;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--panel)';
 card.innerHTML='<div style="font-weight:800;font-size:15px;margin-bottom:5px">Add trade from screenshot</div><p style="font-size:12px;color:var(--muted);line-height:1.5;margin:0 0 12px">Upload a broker/chart screenshot. OCR will read visible trade details; check and correct the fields before saving. Keep the screenshot attached to your journal entry.</p><div style="display:flex;gap:9px;flex-wrap:wrap;align-items:center"><input id="fxwShotFile" type="file" accept="image/*"><button id="fxwShotRead" type="button">Read screenshot</button></div><div id="fxwShotStatus" role="status" style="font-size:12px;color:var(--muted);margin:10px 0"></div><div id="fxwShotFields" hidden><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:9px"><label style="font-size:11px">Symbol<input id="fxwShotSymbol" placeholder="EURUSD" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label><label style="font-size:11px">Buy / Sell<select id="fxwShotSide" style="display:block;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"><option value="">Unknown</option><option value="buy">Buy</option><option value="sell">Sell</option></select></label><label style="font-size:11px">Entry price<input id="fxwShotEntry" type="number" step="any" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label><label style="font-size:11px">Exit price<input id="fxwShotExit" type="number" step="any" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label><label style="font-size:11px">Lot / Quantity<input id="fxwShotQty" type="number" step="any" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label><label style="font-size:11px">Profit / Loss<input id="fxwShotPnl" type="number" step="any" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label><label style="font-size:11px;grid-column:1/-1">Your notes<input id="fxwShotNotes" placeholder="Add your trade notes…" style="display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></label></div><details style="margin-top:10px"><summary style="font-size:11px;cursor:pointer;color:var(--muted)">OCR text (for checking)</summary><textarea id="fxwShotOcr" rows="5" style="width:100%;box-sizing:border-box;margin-top:7px;padding:9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)"></textarea></details><div style="display:flex;gap:9px;align-items:center;margin-top:12px"><button id="fxwShotSave" type="button" style="padding:10px 14px;border-radius:9px;background:var(--blue);color:white;border:0;font-weight:700">Save trade + screenshot</button></div></div>';
 const anchor=view.querySelector('form,.toolbar,.stats,h1,h2,h3')||view.firstElementChild;if(anchor)anchor.insertAdjacentElement('beforebegin',card);else view.prepend(card);
 $('fxwShotRead').addEventListener('click',readScreenshot);
 $('fxwShotSave').addEventListener('click',saveScreenshot);
}
function status(s,bad){const el=$('fxwShotStatus');if(el){el.textContent=s;el.style.color=bad?'#ef4444':'var(--muted)';}}
function loadOcr(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR library could not start.'));
  script.onerror=()=>reject(Error('Could not load OCR. Check your internet connection and retry.'));
  document.head.appendChild(script);
 });
}
function compressImage(file){
 return new Promise((resolve,reject)=>{
  const img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{try{const scale=Math.min(1,1400/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',.68);URL.revokeObjectURL(url);resolve(data);}catch(e){URL.revokeObjectURL(url);reject(e);}};
  img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Image could not be opened.'));};img.src=url;
 });
}
function findValue(text,labels){
 const re=new RegExp('(?:'+labels+')[^\\d-]{0,24}(-?\\d[\\d,.]*\\d|-?\\d)','i'),m=text.match(re);if(!m)return '';
 const n=Number(m[1].replace(/,/g,''));return Number.isFinite(n)?String(n):'';
}
function infer(text){
 const upper=text.toUpperCase(),symbol=(upper.match(/\\b(?:[A-Z]{6}|XAUUSD|XAGUSD|BTCUSD|ETHUSD|US30|NAS100|SPX500|GER40|UK100|JP225)\\b/)||[])[0]||'';
 const side=/\\bBUY\\b/i.test(text)?'buy':/\\bSELL\\b/i.test(text)?'sell':'';
 const date=(text.match(/\\b20\\d{2}[-/.]\\d{1,2}[-/.]\\d{1,2}\\b/)||[])[0]||'';
 return {symbol,side,date,entry:findValue(text,'entry(?: price)?|open price'),exit:findValue(text,'exit(?: price)?|close price'),quantity:findValue(text,'volume|lots?|quantity|qty|size'),pnl:findValue(text,'net profit|profit|p\\s*&\\s*l|pnl|result')};
}
async function readScreenshot(){
 const file=$('fxwShotFile').files[0];if(!file){status('Choose a screenshot first.',true);return;}
 if(!file.type.startsWith('image/')){status('Please choose an image file.',true);return;}
 $('fxwShotRead').disabled=true;status('Preparing image and reading visible text…');
 try{
  screenshot=await compressImage(file);const T=await loadOcr();const result=await T.recognize(file,'eng');ocrText=String(result.data.text||'').trim();
  const v=infer(ocrText);$('fxwShotSymbol').value=v.symbol;$('fxwShotSide').value=v.side;$('fxwShotEntry').value=v.entry;$('fxwShotExit').value=v.exit;$('fxwShotQty').value=v.quantity;$('fxwShotPnl').value=v.pnl;$('fxwShotOcr').value=ocrText;
  $('fxwShotFields').hidden=false;
  status('Screenshot read. Please verify the detected values—chart screenshots may not show every trade field.');
 }catch(e){status(e.message||'Could not read screenshot.',true);}
 finally{$('fxwShotRead').disabled=false;}
}
async function saveScreenshot(){
 const symbol=$('fxwShotSymbol').value.trim(),file=$('fxwShotFile').files[0];if(!symbol){status('Please enter or correct the Symbol before saving.',true);return;}
 if(!screenshot||!file){status('Please read a screenshot first.',true);return;}
 if(typeof DB==='undefined'||typeof DB.put!=='function'){status('Journal storage is not ready. Reload and try again.',true);return;}
 const button=$('fxwShotSave');button.disabled=true;status('Saving trade and screenshot…');
 try{
  const uid=typeof activeUid==='function'?activeUid():(localStorage.getItem('fxw_active_uid')||'guest');
  const id='shot_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
  const val=id=>{const x=$(id).value.trim();return x===''?null:Number(x);};
  const record={id,date:new Date().toISOString(),symbol,side:$('fxwShotSide').value,entry:val('fxwShotEntry'),exit:val('fxwShotExit'),quantity:val('fxwShotQty'),pnl:val('fxwShotPnl'),notes:$('fxwShotNotes').value.trim(),source:'screenshot_ocr',screenshotDataUrl:screenshot,ocrText:$('fxwShotOcr').value,importedAt:new Date().toISOString()};
  await DB.put('journal_trades',uid,id,record);
  try{if(typeof trades!=='undefined'&&Array.isArray(trades))trades.push(record);}catch(_){}
  if(typeof render==='function')render();
  status('Saved to Journal with screenshot attached. You can add or edit notes anytime.');
  $('fxwShotFile').value='';$('fxwShotFields').hidden=true;screenshot=null;ocrText='';
 }catch(e){console.error(e);status('Save failed: '+(e.message||'Could not save this trade.'),true);}
 finally{button.disabled=false;}
}
function boot(){mount();const tabs=$('mainTabs');if(tabs)tabs.addEventListener('click',()=>setTimeout(mount,0));new MutationObserver(()=>{if(!$('fxwScreenshotImport'))mount();}).observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();