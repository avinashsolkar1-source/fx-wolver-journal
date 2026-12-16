/* FX WOLVER Journal: editable membership feature comparison. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const client=()=>typeof supabaseClient!=='undefined'?supabaseClient:(window.supabaseClient||window.sb);
const rpc=async(name,args)=>{const c=client();if(!c)throw Error('Website connection is not ready.');const r=await c.rpc(name,args||{});if(r.error)throw r.error;return r.data;};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>String(s||'feature').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'feature';
const defaults={features:[
 {key:'manual_journal',label:'Manual journal',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'basic_statistics',label:'Basic statistics',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'monthly_trades',label:'Monthly trades',values:{free:'100',basic:'Unlimited',pro:'Unlimited',premium:'Unlimited'}},
 {key:'ai_requests',label:'AI requests / mo',values:{free:'0',basic:'20',pro:'100',premium:'300'}},
 {key:'mistake_detection',label:'Mistake detection',values:{free:'—',basic:'Basic',pro:'Advanced',premium:'Advanced'}},
 {key:'strategy_edge_analyzer',label:'Strategy edge analyzer',values:{free:'—',basic:'Basic',pro:'Advanced',premium:'Advanced'}},
 {key:'trading_heatmap',label:'Trading heatmap',values:{free:false,basic:false,pro:true,premium:true}},
 {key:'custom_risk_rules',label:'Custom risk rules',values:{free:false,basic:false,pro:false,premium:true}},
 {key:'trading_life_studio',label:'Trading & Life Journal — 8 workspaces',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'emotion_tracker',label:'Emotion Tracker & Psychology Journal',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'trading_evolution',label:'My Trading Evolution & Milestones',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'life_progress_tracker',label:'Life Progress Tracker',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'cloud_journal_sync',label:'Private cloud-synced journal records',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'saved_journal_history',label:'Saved History, Search & Record Review',values:{free:true,basic:true,pro:true,premium:true}},
 {key:'journal_markdown_export',label:'Export Journal Entries to Markdown',values:{free:true,basic:true,pro:true,premium:true}}
]};
let matrix=JSON.parse(JSON.stringify(defaults));
const plans=[['free','Free'],['basic','Premium'],['pro','Pro'],['premium','Pro Max']];
function display(v){if(v===true)return '✓';if(v===false||v==null||v==='')return '—';return String(v);}
function injectCss(){if($('fxwFeatureCss'))return;const s=document.createElement('style');s.id='fxwFeatureCss';s.textContent=`
#fxwFeaturePublic,#fxwFeatureAdmin{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:normal}
#fxwFeaturePublic{margin:16px 0;padding:clamp(14px,2.5vw,24px);border:1px solid var(--line);border-radius:18px;background:var(--panel);box-shadow:0 10px 28px rgba(0,0,0,.08)}
.fxw-feature-kicker{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:850}
.fxw-feature-title{margin:6px 0 4px;font-size:clamp(19px,3vw,25px);line-height:1.2;font-weight:850;letter-spacing:-.035em}
.fxw-feature-subtitle{font-size:13px;line-height:1.55;color:var(--muted)}
.fxw-feature-notice{margin-top:12px;padding:10px 12px;border:1px solid var(--line);border-radius:11px;background:rgba(127,127,127,.07);font-size:12px;line-height:1.55;color:var(--muted)}
.fxw-feature-scroll{width:100%;max-width:100%;overflow-x:auto;margin-top:16px;border:1px solid var(--line);border-radius:12px;scrollbar-width:thin}
.fxw-feature-table{width:100%;min-width:680px;border-collapse:separate;border-spacing:0;font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums}
.fxw-feature-table th,.fxw-feature-table td{padding:12px 11px;border-bottom:1px solid var(--line);text-align:center;vertical-align:middle}
.fxw-feature-table th:first-child{width:25%;min-width:160px;text-align:left}
.fxw-feature-table th:not(:first-child){min-width:125px}
.fxw-feature-table thead th{position:sticky;top:0;background:var(--panel);color:var(--text);font-size:12px;font-weight:850;line-height:1.3}
.fxw-feature-table tbody th{font-weight:700;color:var(--text)}
.fxw-feature-table tbody td{font-weight:750}
.fxw-feature-table tbody tr:last-child th,.fxw-feature-table tbody tr:last-child td{border-bottom:0}
.fxw-feature-table tbody tr:hover{background:rgba(127,127,127,.07)}
.fxw-feature-yes{color:#16a36a;font-size:17px}.fxw-feature-no{color:var(--muted);opacity:.65}
.fxw-feature-popular{display:inline-block;margin-top:5px;padding:3px 6px;border-radius:20px;background:rgba(59,130,246,.12);color:var(--blue);font-size:9px;font-weight:900;letter-spacing:.06em;white-space:nowrap}
.fxw-feature-editor-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
.fxw-feature-editor{min-width:850px}
#fxwFeatureAdmin{padding:clamp(12px,2vw,20px)}
#fxwFeatureAdmin input{width:100%;min-width:90px;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;font-size:12px}
#fxwFeatureAdmin .fxw-feature-editor td{padding:6px}
#fxwFeatureAdmin .fxw-feature-editor td:first-child{min-width:190px}
#fxwFeatureAdmin .fxw-feature-editor td:first-child input{min-width:180px;font-weight:650}
#fxwFeatureAdmin .fxw-feature-editor td:not(:first-child){min-width:130px}
.fxw-feature-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.fxw-feature-remove{border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--muted);padding:7px 9px;font:inherit;font-size:11px;font-weight:750;cursor:pointer}
.fxw-feature-remove:hover{border-color:#d44;color:#d44}
.fxw-feature-add{border:1px dashed var(--blue);border-radius:10px;background:transparent;color:var(--blue);padding:10px 13px;font:inherit;font-size:12px;font-weight:800;cursor:pointer}
.fxw-feature-hint{font-size:11px;line-height:1.5;color:var(--muted);margin:8px 0}
.fxw-perf-header-link{border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--text);padding:10px 12px;font:inherit;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}
.fxw-perf-header-link:hover{border-color:var(--blue);color:var(--blue)}
`;document.head.appendChild(s);}
function mergeStudioFeatures(source){const next=JSON.parse(JSON.stringify(source||defaults));if(!Array.isArray(next.features))next.features=[];const keys=new Set(next.features.map(f=>f.key));defaults.features.filter(f=>['trading_life_studio','emotion_tracker','trading_evolution','life_progress_tracker','cloud_journal_sync','saved_journal_history','journal_markdown_export'].includes(f.key)&&!keys.has(f.key)).forEach(f=>next.features.push(JSON.parse(JSON.stringify(f))));return next;}
async function loadMatrix(){try{const v=await rpc('fxw_feature_matrix_public');matrix=v&&Array.isArray(v.features)&&v.features.length?mergeStudioFeatures(v):mergeStudioFeatures(defaults);}catch(e){console.warn('Feature matrix load failed',e);matrix=mergeStudioFeatures(defaults);}return matrix;}
function tableHtml(data){return '<div class="fxw-feature-scroll"><table class="fxw-feature-table"><thead><tr><th>Feature</th>'+plans.map(p=>'<th>'+p[1]+((p[0]==='basic'||p[0]==='premium')?'<span class="fxw-feature-popular">MOST POPULAR</span>':'')+'</th>').join('')+'</tr></thead><tbody>'+data.features.map(f=>'<tr><th>'+esc(f.label)+'</th>'+plans.map(p=>{const v=f.values?.[p[0]];const yes=v===true;const no=v===false||v==null||v==='—'||v==='';return '<td class="'+(yes?'fxw-feature-yes':no?'fxw-feature-no':'')+'">'+esc(display(v))+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div>';}
function mountPublic(){const root=$('fxwPlansInline');if(!root||$('fxwFeaturePublic'))return;const section=document.createElement('section');section.id='fxwFeaturePublic';section.innerHTML='<div class="fxw-feature-kicker">Plan comparison</div><h3 class="fxw-feature-title">Compare Membership Plans & Features</h3><div class="fxw-feature-subtitle">Compare membership access to the journal workspaces, psychology tools, progress tracking and saved-record features. Prices and plan limits remain managed by your administrator.</div><div class="fxw-feature-notice"><b>All prices are in Indian Rupees (INR).</b> Plans are activated using a valid access code. Online payment is not enabled yet.</div><div id="fxwFeaturePublicTable"></div>';root.appendChild(section);loadMatrix().then(v=>{const host=$('fxwFeaturePublicTable');if(host)host.innerHTML=tableHtml(v);});}
function editorHtml(){return '<div class="fxw-feature-editor-wrap"><table class="fxw-feature-table fxw-feature-editor"><thead><tr><th>Feature name</th>'+plans.map(p=>'<th>'+p[1]+' value</th>').join('')+'<th>Manage</th></tr></thead><tbody>'+matrix.features.map((f,i)=>'<tr><td><input data-fxw-label="'+i+'" value="'+esc(f.label)+'" maxlength="60" aria-label="Feature name"></td>'+plans.map(p=>'<td><input data-fxw-value="'+i+'" data-plan="'+p[0]+'" value="'+esc(display(f.values?.[p[0]]))+'" maxlength="40" aria-label="'+esc(p[1])+' value for '+esc(f.label)+'"></td>').join('')+'<td><button type="button" class="fxw-feature-remove" data-fxw-remove="'+i+'">Remove</button></td></tr>').join('')+'</tbody></table></div><p class="fxw-feature-hint">Use ✓ for included, — for not included, Unlimited for unlimited access, or enter any custom text or limit (for example 500, Basic, Advanced). You can add or remove rows. Changes update the public comparison table.</p>';}
function mountAdmin(){const tabs=$('adminTabs'),body=$('adminBody');if(!tabs||!body||$('at-features'))return;const tab=document.createElement('button');tab.type='button';tab.dataset.at='features';tab.textContent='Plan features';const spacer=tabs.querySelector('.spacer');tabs.insertBefore(tab,spacer||null);const panel=document.createElement('section');panel.id='at-features';panel.className='atab';panel.hidden=true;panel.style.display='none';panel.innerHTML='<div class="card" id="fxwFeatureAdmin"><div class="fxw-feature-kicker">Plan feature access</div><h3 class="fxw-feature-title" style="font-size:20px">Feature comparison editor</h3><p class="fxw-feature-subtitle">Manage membership features and plan access. Trading & Life Journal tools are listed alongside existing plan benefits. Add rows, edit plan limits, or remove a feature.</p><div id="fxwFeatureEditor">Loading feature settings…</div><div class="fxw-feature-actions"><button type="button" class="btn-primary" id="fxwAddFeature">+ Add feature</button><button type="button" class="btn-primary" id="fxwSaveFeatureMatrix">Save feature matrix</button><span id="fxwFeatureStatus" class="muted" role="status" aria-live="polite"></span></div></div>';body.appendChild(panel);loadMatrix().then(renderEditor);}
function renderEditor(){const host=$('fxwFeatureEditor');if(host)host.innerHTML=editorHtml();}
function readEditor(){const root=$('fxwFeatureAdmin');const next={features:matrix.features.map((f,i)=>{const label=root.querySelector('[data-fxw-label="'+i+'"]').value.trim();const values={};plans.forEach(p=>{let v=root.querySelector('[data-fxw-value="'+i+'"][data-plan="'+p[0]+'"]').value.trim();if(v==='✓')v=true;else if(v==='—'||v==='')v=false;values[p[0]]=v;});return {key:f.key||slug(label),label:label||f.label,values};})};const keys=new Set();next.features.forEach((f,i)=>{let base=slug(f.label),key=base,n=2;while(keys.has(key))key=base+'_'+n++;f.key=key;keys.add(key);});if(!next.features.length)throw Error('Add at least one feature before saving.');if(next.features.length>40)throw Error('A maximum of 40 feature rows is supported.');return next;}
document.addEventListener('click',async e=>{
 const add=e.target.closest('#fxwAddFeature');if(add){const labels=matrix.features.map(f=>slug(f.label));let key='new_feature',n=2;while(labels.includes(key))key='new_feature_'+n++;matrix.features.push({key,label:'New feature',values:{free:'—',basic:'—',pro:'—',premium:'—'}});renderEditor();const input=$('fxwFeatureEditor')?.querySelector('[data-fxw-label="'+(matrix.features.length-1)+'"]');if(input){input.focus();input.select();}return;}
 const remove=e.target.closest('[data-fxw-remove]');if(remove){const i=Number(remove.dataset.fxwRemove);if(Number.isInteger(i)&&i>=0&&i<matrix.features.length){matrix.features.splice(i,1);renderEditor();}return;}
 if(e.target.closest('#fxwSaveFeatureMatrix')){const btn=$('fxwSaveFeatureMatrix'),status=$('fxwFeatureStatus');btn.disabled=true;status.textContent='Saving…';try{const next=readEditor();await rpc('fxw_admin_save_feature_matrix',{p_matrix:next});matrix=next;status.textContent='Saved. Public comparison updated.';const host=$('fxwFeaturePublicTable');if(host)host.innerHTML=tableHtml(matrix);renderEditor();}catch(err){status.textContent=err.message||'Could not save feature settings.';}finally{btn.disabled=false;}}
 if(e.target.closest('.fxw-perf-header-link')){const tab=$('fxwPerfTab');if(tab)tab.click();}
});
function mountPerformanceShortcut(){const dash=$('v-dash'),stats=dash?.querySelector('.stats');if(!stats)return;const tab=$('fxwPerfTab');if(!tab)return;tab.style.display='none';let link=$('fxwPerfHeaderShortcut');if(link)return;link=document.createElement('button');link.id='fxwPerfHeaderShortcut';link.type='button';link.className='fxw-perf-header-link';link.innerHTML='📈 Performance';const cards=stats.querySelectorAll('.card');let totalCard=Array.from(cards).find(c=>/total/i.test(c.textContent));if(totalCard)totalCard.insertAdjacentElement('afterend',link);else stats.insertBefore(link,stats.firstChild);}
function init(){injectCss();mountPublic();mountAdmin();mountPerformanceShortcut();const body=$('adminBody');if(body)new MutationObserver(()=>mountAdmin()).observe(body,{childList:true});const tabs=$('adminTabs');if(tabs)new MutationObserver(()=>mountAdmin()).observe(tabs,{childList:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
const mo=new MutationObserver(()=>{mountPublic();mountAdmin();mountPerformanceShortcut();});if(document.documentElement)mo.observe(document.documentElement,{childList:true,subtree:true});
window.FXWFeatureMatrix={get:()=>JSON.parse(JSON.stringify(matrix)),allows:(plan,key)=>{const f=matrix.features.find(x=>x.key===key);return !!f&&f.values?.[plan]!==false&&f.values?.[plan]!=='—'&&f.values?.[plan]!=='0';}};
})();