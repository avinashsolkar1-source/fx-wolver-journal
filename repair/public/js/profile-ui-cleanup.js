/* Remove the complete CSV trade-import panel from Profile only; preserve New Trade import and photo uploads. */
(function(){
'use strict';
const profileHeading=/^(my\s+)?profile(?:\s+settings)?$|^account\s+profile$/i;
function isProfileContext(node){
 for(let current=node,depth=0;current&&depth<12;current=current.parentElement,depth++){
  const identity=[current.id,typeof current.className==='string'?current.className:'',current.getAttribute?.('aria-label')||'',current.getAttribute?.('data-panel')||''].join(' ').toLowerCase();
  if(/profile/.test(identity))return true;
  const headings=[...current.querySelectorAll?.('h1,h2,h3,[role="heading"],.modal-title,.dialog-title')||[]].map(x=>(x.textContent||'').trim()).filter(Boolean);
  if(headings.some(x=>profileHeading.test(x)))return true;
  const dialog=current.matches?.('dialog,[role="dialog"],.modal,.modal-content,.dialog')?current:null;
  if(dialog){
   const title=dialog.getAttribute('aria-label')||dialog.getAttribute('data-title')||'';
   if(profileHeading.test(title))return true;
  }
 }
 return false;
}
function cleanProfileCsvUploads(){
 // The only permitted importer location is the dedicated New Trade dialog.
 document.querySelectorAll('#fxwCsvImport').forEach(panel=>{if(!panel.closest('#dlg'))panel.remove();});
 // Remove legacy/static uploader cards wherever they were rendered outside New Trade.
 document.querySelectorAll('section,article,.card,.panel,.form-group,.form-row').forEach(panel=>{
  if(panel.closest('#dlg')||panel.closest('#fxwStudioOverlay'))return;
  const text=(panel.innerText||panel.textContent||'').replace(/\s+/g,' ').trim();
  if(/Trade data import/i.test(text)&&/Import trades from CSV/i.test(text)&&/Drop your broker CSV here/i.test(text))panel.remove();
 });
 // Broker CSV pickers are removed by their accept type even if their wrapper is unusual.
 document.querySelectorAll('input[accept*=".csv"],input[accept*="text/csv"]').forEach(input=>{
  if(input.id==='fxwCsvFile'&&input.closest('#dlg'))return;
  const wrapper=input.closest('.full,.form-group,.form-row,.field,label');
  if(wrapper&&wrapper.parentElement)wrapper.remove();
  input.remove();
 });
 document.querySelectorAll('input[type="file"]').forEach(input=>{
  // Preserve only the dedicated New Trade CSV picker and image uploads.
  if(input.id==='fxwCsvFile'&&input.closest('#dlg'))return;
  const meta=[input.id,input.name,input.accept,input.getAttribute('data-import'),input.getAttribute('aria-label'),input.title].join(' ').toLowerCase();
  const nearby=(input.parentElement?.textContent||'')+' '+(input.closest('label')?.textContent||'');
  if(!/csv|spreadsheet|trade history|broker|import trades/.test(meta+' '+nearby))return;
  const wrapper=input.closest('.full,.form-group,.form-row,.field,label')||input;
  if(wrapper!==input&&wrapper.parentElement)wrapper.remove();input.remove();
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',cleanProfileCsvUploads,{once:true});else cleanProfileCsvUploads();
if(document.documentElement)new MutationObserver(cleanProfileCsvUploads).observe(document.documentElement,{childList:true,subtree:true});
window.FXWProfileCsvCleanup={run:cleanProfileCsvUploads,isProfileContext};
})();