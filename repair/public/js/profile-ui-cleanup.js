/* Remove CSV trade-file upload controls from Profile only; preserve the dedicated journal importer. */
(function(){
'use strict';
function cleanProfileCsvUploads(){
 document.querySelectorAll('input[type="file"]').forEach(input=>{
  const meta=[input.id,input.name,input.accept,input.getAttribute('data-import'),input.getAttribute('aria-label'),input.title].join(' ').toLowerCase();
  let scope=null,node=input;
  for(let depth=0;node&&depth<10;depth++,node=node.parentElement){
   const identity=[node.id,typeof node.className==='string'?node.className:'',node.getAttribute('aria-label')||''].join(' ').toLowerCase();
   const heading=Array.from(node.querySelectorAll(':scope > h1,:scope > h2,:scope > h3,:scope > header')).map(x=>x.textContent||'').join(' ').trim();
   if(/profile/.test(identity)||/^(profile|my profile|account profile)$/i.test(heading)){scope=node;break;}
  }
  if(!scope)return;
  const nearby=(input.parentElement?.textContent||'')+' '+(input.closest('label')?.textContent||'');
  if(!/csv|spreadsheet|trade history|broker|import trades/i.test(meta+' '+nearby))return;
  const wrapper=input.closest('.full,.form-group,.form-row,.field,label')||input;
  if(wrapper!==scope&&scope.contains(wrapper))wrapper.remove();else input.remove();
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',cleanProfileCsvUploads,{once:true});else cleanProfileCsvUploads();
if(document.documentElement)new MutationObserver(cleanProfileCsvUploads).observe(document.documentElement,{childList:true,subtree:true});
window.FXWProfileCsvCleanup={run:cleanProfileCsvUploads};
})();