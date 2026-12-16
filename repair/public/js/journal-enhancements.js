/* FX WOLVER journal quality-of-life enhancements: note types and reusable templates. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const templates={
 'Trade Review':{title:'Trade Review — ',body:'Setup and plan:\n\nWhat I executed well:\n\nWhat I could improve:\n\nWas my risk controlled?\n\nOne lesson for the next trade:'},
 'Market Analysis':{title:'Market Analysis — ',body:'Market structure / trend:\n\nImportant levels:\n\nLiquidity / key zones:\n\nPossible scenarios (not predictions):\n\nWhat would invalidate my idea?'},
 'Psychology & Mindset':{title:'Mindset Check — ',body:'How I felt before the session:\n\nEmotions during trading:\n\nDid I follow my rules?\n\nWhat triggered any impulsive decision?\n\nHow will I reset next time?'},
 'Lesson Learned':{title:'Lesson Learned — ',body:'What happened:\n\nWhat caused it:\n\nWhat did I learn?\n\nThe rule I will follow next time:'},
 'Goals & Action Plan':{title:'Trading Goal — ',body:'My specific goal:\n\nWhy it matters:\n\nSmall action I can complete today:\n\nHow I will measure progress:\n\nReview date:'},
 'Weekly Review':{title:'Weekly Review — ',body:'Best decision this week:\n\nBiggest mistake / challenge:\n\nWhat my journal data is telling me:\n\nOne habit to keep:\n\nOne adjustment for next week:'}
};
function styles(){if($('fxwNoteTypeStyles'))return;const s=document.createElement('style');s.id='fxwNoteTypeStyles';s.textContent=`
#fxwNoteTools{grid-column:1/-1;padding:12px;border:1px solid var(--line);border-radius:12px;background:rgba(59,130,246,.045);margin:4px 0}
#fxwNoteTools .fxw-note-row{display:grid;grid-template-columns:1fr auto;gap:9px;align-items:end}
#fxwNoteTools label{display:grid;gap:5px;font-size:11px;color:var(--muted);font-weight:700}
#fxwNoteTools select,#fxwNoteTools button{min-height:38px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--text);font:inherit;font-size:12px}
#fxwNoteTools button{font-weight:800;cursor:pointer}
@media(max-width:520px){#fxwNoteTools .fxw-note-row{grid-template-columns:1fr}#fxwNoteTools button{width:100%}}
`;document.head.appendChild(s);}
function mount(){
 const form=$('noteForm'),title=$('nTitle'),body=$('nBody');if(!form||!title||!body||$('fxwNoteTools'))return;
 styles();
 const box=document.createElement('div');box.id='fxwNoteTools';box.innerHTML='<div class="fxw-note-row"><label>Note type<select id="nType">'+Object.keys(templates).map(t=>'<option>'+t+'</option>').join('')+'</select></label><button type="button" id="fxwUseNoteTemplate">Use writing template</button></div><div style="font-size:10px;color:var(--muted);margin-top:7px">Choose a note type and insert a structured prompt. You can edit the text freely before saving.</div>';
 const anchor=title.closest('.full')||title.parentElement;anchor.insertAdjacentElement('beforebegin',box);
 $('fxwUseNoteTemplate').addEventListener('click',()=>{
  const type=$('nType').value,t=templates[type];if(!t)return;
  if((title.value||body.value)&&!confirm('Replace the current title and reflection with the '+type+' template?'))return;
  title.value=t.title;body.value=t.body;title.focus();
 });
}
function init(){mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
const mo=new MutationObserver(mount);if(document.documentElement)mo.observe(document.documentElement,{childList:true,subtree:true});
})();