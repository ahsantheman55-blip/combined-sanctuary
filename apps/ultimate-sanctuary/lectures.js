/* Lecture series player for Combined Sanctuary (the Ultimate Sanctuary app).
   Reuses the Combined Sanctuary lecture JSON and the Long Passage and Fun reader logic.
   Paths are from apps/ultimate-sanctuary/. There is no separate ambient bed here: press Start
   on the sanctuary so fire, clocks and the other worlds can play under the voice. */
(function(){
'use strict';
const BASE='../../data/lectures/';
const KEY='combined.reader.v1';
const LEADS=['Did you know?',"Here's a short piece.",'A small one for you.','From the lecture.'];
const ABBR=/\b(Mr|Mrs|Ms|Dr|St|Prof|Sr|Jr|Mt|vs|etc|e\.g|i\.e|c|ca|cf|No|Vol|pp|ch|fig)\.$/i;
const FOLLOW=/^(however|but|except|yet|nevertheless|nonetheless|although|though|still|instead|otherwise|conversely|even so|on the other hand|and so|so|thus|therefore|hence|whereas)\b/i;
const $=id=>document.getElementById(id);
const defaults={ series:'maths', lecture:0, sentence:0, mode:'long', rate:1, auto:true, across:false,
  stopEnd:false, bite:12, gap:2, play:30, keep:false, shuffleAll:false, vol:1 };
function loadS(){ let o={}; try{ o=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){} const S=Object.assign({},defaults,o); if(S.vol==null) S.vol=1; return S; }
let S=loadS();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }

let index=[], cache={}, cur=null;
let playing=false, paused=false, token=0, gapTimer=null, active=false, biteNo=0, voice=null, ready=false;

function splitSentences(text){
  const held=[];
  const masked=String(text).replace(/https?:\/\/[^\s]+/gi,m=>{ held.push(m); return '\u241f'+(held.length-1)+'\u241f'; })
    .replace(/\d+\.\d+/g,m=>{ held.push(m); return '\u241f'+(held.length-1)+'\u241f'; });
  const parts=masked.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g)||[masked]; let out=[], buf='';
  parts.forEach(p=>{ buf+=p; const t=buf.trim(); if(ABBR.test(t)||/\b[A-Z]\.$/.test(t)) return; if(t) out.push(t); buf=''; });
  if(buf.trim()) out.push(buf.trim());
  const merged=[];
  out.forEach(s=>{ if(merged.length&&/^[a-z0-9,;:)]/.test(s)) merged[merged.length-1]+=' '+s; else merged.push(s); });
  return merged.map(s=>s.replace(/\u241f(\d+)\u241f/g,(_,i)=>held[Number(i)]));
}
function words(s){ return (s.match(/\S+/g)||[]).length; }
function secs(s,rate){ return words(s)/(2.6*(rate||1))+0.25; }
function cutBites(sents,target,rate){
  const bites=[]; let i=0;
  while(i<sents.length){
    let start=i, dur=secs(sents[i].t,rate); i++;
    while(i<sents.length){
      const d=secs(sents[i].t,rate), follow=FOLLOW.test(sents[i].t);
      if(follow){ dur+=d; i++; continue; }
      if(dur+d<=target||(dur<target&&Math.abs(dur+d-target)<Math.abs(dur-target)&&dur+d<=15)){ dur+=d; i++; continue; }
      break;
    }
    bites.push([start,i,dur]);
  }
  return bites;
}
window.CombinedReaderText=window.CombinedReaderText||{splitSentences,cutBites,secs,FOLLOW};

function status(msg){ const e=$('lecStatus'); if(e) e.textContent=msg; }
function speechVol(){ const local=S.vol==null?1:S.vol; return Math.min(1, window.CombinedVolume?local*window.CombinedVolume.get('lecture'):local); }
function loadSeries(id){ if(cache[id]) return Promise.resolve(cache[id]); return fetch(BASE+id+'.json').then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(d=>{ cache[id]=d; return d; }); }
function prepare(){
  return loadSeries(S.series).then(d=>{
    if(S.lecture>=d.lectures.length) S.lecture=0;
    const L=d.lectures[S.lecture], sents=[];
    L.blocks.forEach((b,bi)=>splitSentences(b.t).forEach(t=>sents.push({t,b:bi})));
    cur={series:S.series,name:d.name,lecture:S.lecture,title:L.title,L,sentences:sents,bites:cutBites(sents,S.bite,S.rate)};
    if(S.sentence>sents.length) S.sentence=sents.length;
    renderText(); return cur;
  }).catch(e=>{ status('Sorry, that lecture could not be loaded. Check the connection and try again.'); throw e; });
}
function renderText(){
  const box=$('lecText'); if(!box||!cur) return; box.textContent='';
  const h=document.createElement('h4'); h.textContent=cur.name+': '+cur.title; box.appendChild(h);
  let lastH=null;
  cur.L.blocks.forEach(b=>{
    if(b.h&&b.h!==lastH){ const hh=document.createElement('h5'); hh.textContent=b.h; box.appendChild(hh); lastH=b.h; }
    const p=document.createElement('p'); p.textContent=b.t; box.appendChild(p);
  });
}
function fillSeries(){
  const sel=$('lecSeries'); if(!sel) return; sel.textContent='';
  index.forEach(s=>sel.appendChild(new Option(s.name+', '+s.count+' lectures',s.id)));
  if(index.some(x=>x.id===S.series)) sel.value=S.series;
}
function fillLectures(){
  const s=index.filter(x=>x.id===S.series)[0], sel=$('lecLecture'); if(!sel) return; sel.textContent='';
  if(!s) return;
  s.titles.forEach((t,i)=>sel.appendChild(new Option((i+1)+'. '+t,String(i))));
  sel.value=String(S.lecture);
}

const MISSING=window.DANIEL_MISSING||'Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it.';
function voicesNow(){ try{ return (window.speechSynthesis&&speechSynthesis.getVoices())||[]; }catch(e){ return []; } }
function pickVoice(){ const pick=window.pickDanielVoice; voice=pick?pick(voicesNow()):voicesNow().filter(v=>/daniel/i.test(v.name||'')&&/^en[-_]GB/i.test(v.lang||''))[0]||null; return voice; }
function showMissing(){ const el=$('lecVoiceAlert'); if(window.setDanielAlert) window.setDanielAlert(el,true); else if(el) el.textContent=MISSING; status(MISSING); }
function hideMissing(){ const el=$('lecVoiceAlert'); if(window.setDanielAlert) window.setDanielAlert(el,false); else if(el) el.textContent=''; }
function waitForDaniel(done){ const w=window.whenDanielReady; if(w){ w(window.speechSynthesis,function(v){ voice=v||null; if(v) hideMissing(); else showMissing(); done(!!v); }); return; } pickVoice(); if(voice){ hideMissing(); done(true); } else { showMissing(); done(false); } }
if(window.speechSynthesis){ pickVoice(); speechSynthesis.onvoiceschanged=pickVoice; }
function say(text,my,done){
  if(!window.speechSynthesis){ status('This browser has no speech.'); return; }
  const v=pickVoice();
  if(!v){ showMissing(); return; }
  hideMissing();
  const u=new SpeechSynthesisUtterance(text);
  u.lang=v.lang||'en-GB';
  try{ u.voice=v; }catch(e){}
  u.rate=S.rate; u.volume=speechVol();
  let fired=false; const fin=()=>{ if(fired||my!==token) return; fired=true; clearTimeout(wd); done(); };
  u.onend=fin; u.onerror=e=>{ if(e&&(e.error==='interrupted'||e.error==='canceled')) return; fin(); };
  const wd=setTimeout(fin,secs(text,S.rate)*3000+8000);
  speechSynthesis.speak(u);
}
function stepLong(my){
  if(my!==token||!playing||paused) return;
  if(S.sentence>=cur.sentences.length){ endOfLecture(my); return; }
  say(cur.sentences[S.sentence].t,my,()=>{ S.sentence++; save(); stepLong(my); });
}
function endOfLecture(my){
  if(S.stopEnd){ S.stopEnd=false; const c=$('lecStopEnd'); if(c) c.checked=false; S.sentence=0; advanceIndex(1,S.across); save(); finish('End of the lecture. Stopped as asked.'); return; }
  if(!S.auto){ S.sentence=0; advanceIndex(1,S.across); save(); finish('End of the lecture.'); return; }
  if(!advanceIndex(1,S.across)){ finish('End of the series.'); return; }
  S.sentence=0; save();
  prepare().then(()=>{ fillLectures(); setTimeout(()=>stepLong(my),1200); });
}
function advanceIndex(dir,allowAcross){
  const si=index.findIndex(x=>x.id===S.series), s=index[si], n=S.lecture+dir;
  if(!s) return false;
  if(n>=0&&n<s.count){ S.lecture=n; return true; }
  if(dir>0&&allowAcross&&si+1<index.length){ S.series=index[si+1].id; S.lecture=0; fillSeries(); return true; }
  return false;
}
function biteAt(sentence){ for(let i=0;i<cur.bites.length;i++) if(sentence<cur.bites[i][1]) return i; return cur.bites.length-1; }
function playBite(my){
  if(my!==token||!playing||paused) return;
  clearTimeout(gapTimer);
  const b=cur.bites[biteNo]; if(!b){ finish('End of the lecture in Fun mode. Choose Next bite, Shuffle bites or Full passage.'); return; }
  S.sentence=b[0]; save();
  let k=b[0];
  const lead=Math.random()*100<S.play?LEADS[Math.floor(Math.random()*LEADS.length)]:null;
  const next=()=>{
    if(my!==token||!playing||paused) return;
    if(k>=b[1]){ afterBite(my); return; }
    say(cur.sentences[k].t,my,()=>{ k++; next(); });
  };
  if(lead) say(lead,my,next); else next();
}
function afterBite(my){
  status('Bite '+(biteNo+1)+' of '+cur.bites.length+' done.'+(S.keep?'':' Next bite, Repeat bite or Full passage.'));
  gapTimer=setTimeout(()=>{ if(my!==token) return; if(S.keep){ biteNo++; playBite(my); } else { playing=false; } }, S.gap*1000);
}
function finish(msg){ token++; playing=false; paused=false; active=false; clearTimeout(gapTimer); if(window.speechSynthesis) speechSynthesis.cancel(); save(); status(msg); }
function start(fromBite){
  token++; const my=token; clearTimeout(gapTimer);
  if(window.speechSynthesis) speechSynthesis.cancel();
  return new Promise(function(res){
    waitForDaniel(function(ok){
      if(my!==token){ res(); return; }
      if(!ok){ playing=false; paused=false; active=false; res(); return; }
      playing=true; paused=false; active=true;
      prepare().then(()=>{
        if(my!==token) return;
        if(S.mode==='long'){ status('Long Passage: '+cur.title+'.'); stepLong(my); }
        else { if(!fromBite) biteNo=biteAt(S.sentence); status('Fun mode: '+cur.title+', bite '+(biteNo+1)+' of '+cur.bites.length+'.'); playBite(my); }
      }).catch(()=>{ playing=false; active=false; }).then(res);
    });
  });
}
function where(){
  const go=()=>{
    const b=cur.sentences[S.sentence]?cur.sentences[S.sentence].b+1:1;
    status(cur.name+'. Lecture '+(S.lecture+1)+', '+cur.title+'. Paragraph '+b+' of '+cur.L.blocks.length+'. '+(S.mode==='long'?'Long Passage.':'Fun mode, bite '+(biteAt(S.sentence)+1)+' of '+cur.bites.length+'.'));
  };
  if(cur&&cur.series===S.series&&cur.lecture===S.lecture) go(); else prepare().then(go);
}

function bindControls(){
  const series=$('lecSeries'), lecture=$('lecLecture');
  if(!series||series.dataset.bound) return;
  series.dataset.bound='1';
  series.addEventListener('change',()=>{ S.series=series.value; S.lecture=0; S.sentence=0; save(); fillLectures(); prepare().then(()=>status(cur.name+'. Lecture 1, '+cur.title+'.')); });
  lecture.addEventListener('change',()=>{ S.lecture=+lecture.value; S.sentence=0; save(); if(playing) start(); else prepare().then(()=>status('Lecture '+(S.lecture+1)+': '+cur.title+'.')); });
  document.querySelectorAll('input[name=lec-mode]').forEach(r=>{
    r.checked=r.value===S.mode;
    r.addEventListener('change',()=>{ if(!r.checked) return; S.mode=r.value; save(); if(playing) start(); });
  });
  $('lecPlay').addEventListener('click',()=>{
    if(paused&&playing){ paused=false; status('Resumed.'); token++; const my=token; if(S.mode==='long') stepLong(my); else playBite(my); return; }
    start();
  });
  $('lecPause').addEventListener('click',()=>{ if(!playing) return; paused=true; token++; clearTimeout(gapTimer); if(window.speechSynthesis) speechSynthesis.cancel(); save(); status(S.mode==='long'?'Paused. Play carries on from the same sentence.':'Paused. Play starts this bite again.'); });
  $('lecStop').addEventListener('click',()=>finish('Stopped. Your place is saved.'));
  $('lecWhere').addEventListener('click',where);
  $('lecNext').addEventListener('click',()=>{ if(advanceIndex(1,true)){ S.sentence=0; save(); fillLectures(); if(playing) start(); else prepare().then(()=>status('Lecture '+(S.lecture+1)+': '+cur.title+'.')); } });
  $('lecPrev').addEventListener('click',()=>{ if(S.lecture>0){ S.lecture--; S.sentence=0; save(); fillLectures(); if(playing) start(); else prepare().then(()=>status('Lecture '+(S.lecture+1)+': '+cur.title+'.')); } });
  $('lecNextBite').addEventListener('click',()=>{ S.mode='fun'; setModeUI(); const go=()=>{ biteNo=Math.min(cur.bites.length-1,biteAt(S.sentence)+(playing||S.sentence>0?1:0)); S.sentence=cur.bites[biteNo][0]; start(true); }; cur?go():prepare().then(go); });
  $('lecRepeat').addEventListener('click',()=>{ S.mode='fun'; setModeUI(); const go=()=>{ biteNo=biteAt(S.sentence); S.sentence=cur.bites[biteNo][0]; start(true); }; cur?go():prepare().then(go); });
  $('lecFull').addEventListener('click',()=>{ const go=()=>{ const b=cur.bites[biteAt(S.sentence)]; S.sentence=b?b[0]:0; S.mode='long'; setModeUI(); start(); }; cur?go():prepare().then(go); });
  $('lecShuffle').addEventListener('click',()=>{
    const pool=S.shuffleAll?index:index.filter(x=>x.id===S.series);
    const s=pool[Math.floor(Math.random()*pool.length)];
    S.series=s.id; S.lecture=Math.floor(Math.random()*s.count); S.sentence=0; S.mode='fun'; setModeUI(); fillSeries(); fillLectures();
    prepare().then(()=>{ biteNo=Math.floor(Math.random()*cur.bites.length); S.sentence=cur.bites[biteNo][0]; start(true); });
  });
  $('lecAuto').checked=!!S.auto; $('lecAuto').addEventListener('change',()=>{ S.auto=$('lecAuto').checked; save(); });
  $('lecAcross').checked=!!S.across; $('lecAcross').addEventListener('change',()=>{ S.across=$('lecAcross').checked; save(); });
  $('lecStopEnd').checked=!!S.stopEnd; $('lecStopEnd').addEventListener('change',()=>{ S.stopEnd=$('lecStopEnd').checked; save(); });
  $('lecKeep').checked=!!S.keep; $('lecKeep').addEventListener('change',()=>{ S.keep=$('lecKeep').checked; save(); });
  $('lecShuffleAll').checked=!!S.shuffleAll; $('lecShuffleAll').addEventListener('change',()=>{ S.shuffleAll=$('lecShuffleAll').checked; save(); });
  bindRange('lecBite','bite',v=>v+' seconds',()=>{ if(cur) cur.bites=cutBites(cur.sentences,S.bite,S.rate); });
  bindRange('lecGap','gap',v=>v+' seconds');
  bindRange('lecPlayAmt','play',v=>v+' percent');
  bindRange('lecRate','rate',v=>(+v.toFixed(2))+' times',()=>{ if(cur) cur.bites=cutBites(cur.sentences,S.bite,S.rate); });
  bindRange('lecVol','vol',v=>Math.round(v*100)+' percent',null,true);
}
function setModeUI(){ document.querySelectorAll('input[name=lec-mode]').forEach(r=>{ r.checked=r.value===S.mode; }); save(); }
function bindRange(id,key,fmt,after,isVol){
  const i=$(id); if(!i) return;
  const show=()=>{ const t=fmt(isVol?+i.value/100:+i.value); i.setAttribute('aria-valuetext',t); const v=i.parentElement.querySelector('.val'); if(v) v.textContent=t; };
  i.value=isVol?Math.round(S[key]*100):S[key]; show();
  i.addEventListener('input',()=>{ S[key]=isVol?+i.value/100:+i.value; show(); save(); if(after) after(); });
}
function rangeField(id,label,min,max,step){
  const i=document.createElement('input'); i.type='range'; i.id=id; i.min=min; i.max=max; i.step=step;
  const txt=document.createElement('span'); txt.className='val'; txt.setAttribute('aria-hidden','true');
  const lab=document.createElement('label'); lab.setAttribute('for',id); lab.appendChild(document.createTextNode(label+': ')); lab.appendChild(txt);
  const wrap=document.createElement('div'); wrap.className='field'; wrap.appendChild(lab); wrap.appendChild(i); return wrap;
}
function checkField(id,label){
  const i=document.createElement('input'); i.type='checkbox'; i.id=id;
  const lab=document.createElement('label'); lab.setAttribute('for',id); lab.textContent=label;
  const wrap=document.createElement('div'); wrap.className='check'; wrap.appendChild(i); wrap.appendChild(lab); return wrap;
}
function B(id,text){ const b=document.createElement('button'); b.type='button'; b.id=id; b.textContent=text; return b; }

function fetchIndex(){
  if(ready&&index.length){ fillSeries(); fillLectures(); prepare(); return Promise.resolve(index); }
  return fetch(BASE+'index.json').then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(ix=>{
    index=ix;
    if(!index.some(x=>x.id===S.series)) S.series=index[0].id;
    fillSeries(); fillLectures();
    return prepare().then(()=>{ ready=true; if($('lecStatus')&&$('lecStatus').textContent==='Loading the lecture list.') status('Lectures ready. Choose a series and press Play.'); return index; });
  }).catch(()=>{ status('Sorry, the lecture list could not be loaded.'); });
}

function section(helpers){
  const el=helpers.el, section=helpers.section;
  const mode=el('fieldset',{},[
    el('legend',{text:'Listening mode'}),
    el('div',{class:'check'},[el('input',{type:'radio',id:'lecModeLong',name:'lec-mode',value:'long'}),el('label',{for:'lecModeLong',text:'Long Passage, reads the whole lecture'})]),
    el('div',{class:'check'},[el('input',{type:'radio',id:'lecModeFun',name:'lec-mode',value:'fun'}),el('label',{for:'lecModeFun',text:'Fun mode, short bites of about 10 to 15 seconds'})])
  ]);
  const kids=[
    el('p',{class:'hint',text:'Every lecture series from Cross-disciplinary Sanctuary, read aloud in this app with your phone\'s voice. Press Start at the top if you want the sanctuary (fire, clocks and the other worlds) to play underneath. Spoken with a British English voice when one is installed. Your place is saved.'}),
    el('p',{id:'lecStatus',class:'hint',role:'status','aria-live':'polite','aria-atomic':'true',text:'Loading the lecture list.'}),
    el('div',{class:'field'},[el('label',{for:'lecSeries',text:'Series'}),el('select',{id:'lecSeries'})]),
    el('div',{class:'field'},[el('label',{for:'lecLecture',text:'Lecture'}),el('select',{id:'lecLecture'})]),
    mode,
    el('h3',{text:'Play'}),
    el('p',{},[B('lecPlay','Play'),' ',B('lecPause','Pause'),' ',B('lecStop','Stop'),' ',B('lecWhere','Where was I')]),
    el('p',{id:'lecVoiceAlert',role:'alert','aria-live':'assertive','aria-atomic':'true',class:'hint',text:''}),
    el('p',{},[B('lecPrev','Previous lecture'),' ',B('lecNext','Next lecture')]),
    checkField('lecAuto','Auto-advance to the next lecture'),
    checkField('lecAcross','Continue across series'),
    checkField('lecStopEnd','Stop at the end of this lecture'),
    el('h3',{text:'Fun mode'}),
    el('p',{},[B('lecNextBite','Next bite'),' ',B('lecRepeat','Repeat bite'),' ',B('lecFull','Full passage from here'),' ',B('lecShuffle','Shuffle bites')]),
    checkField('lecKeep','Keep going: next bite plays after the gap'),
    checkField('lecShuffleAll','Shuffle across all series'),
    rangeField('lecBite','Bite length',10,15,1),
    rangeField('lecGap','Gap between bites',0.5,8,0.5),
    rangeField('lecPlayAmt','Playfulness',0,100,5),
    el('h3',{text:'Voice'}),
    rangeField('lecRate','Reading speed',0.6,1.6,0.05),
    rangeField('lecVol','Lecture voice volume',0,100,5),
    el('h3',{id:'lecTextH',text:'Text on screen'}),
    el('div',{id:'lecText'})
  ];
  const sec=section('lectures','Lectures',kids,true);
  // Bind after the section is in the tree; the caller inserts then we bind on the next tick if needed.
  queueMicrotask(()=>{ bindControls(); fetchIndex(); });
  return sec;
}

window.USLectures={
  section,
  isActive(){ return active; },
  stopAll(){ if(active||playing) finish('Stopped. Your place is saved.'); else if(window.speechSynthesis) speechSynthesis.cancel(); },
  state(){ return JSON.parse(JSON.stringify(S)); },
  index(){ return index; },
  current(){ return cur; },
  bites(){ return cur?cur.bites.map(b=>cur.sentences.slice(b[0],b[1]).map(s=>s.t).join(' ')): []; },
  ready(){ return ready; },
  start, prepare, pickVoice, get voice(){ return voice; }
};
})();
