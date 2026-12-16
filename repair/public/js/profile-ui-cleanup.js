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
 // Remove the complete uploader panel whenever it belongs to Profile, including a shared #dlg wrapper.
 document.querySelectorAll('#fxwCsvImport,section,article,.card,.panel,.form-group,.form-row').forEach(panel=>{
  if(panel.closest('#fxwStudioOverlay'))return;
  if(panel.closest('#dlg')&&!isProfileContext(panel))return;
  const text=(panel.innerText||panel.textContent||'').replace(/\s+/g,' ').trim();
  const isUploader=/Trade data import/i.test(text)&&/Import trades from CSV/i.test(text)&&/Drop your broker CSV here/i.test(text);
  if(isProfileContext(panel)&&(panel.matches('#fxwCsvImport')||isUploader))panel.remove();
 });
 document.querySelectorAll('input[type="file"]').forEach(input=>{
  if(!isProfileContext(input))return;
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