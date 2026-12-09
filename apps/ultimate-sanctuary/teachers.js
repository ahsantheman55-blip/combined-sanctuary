/* Imaginative Teachers for Combined Sanctuary (the main sanctuary app, apps/ultimate-sanctuary/).
   A library of short spoken pieces by twelve imagined teachers, played in the same tab as the sanctuary audio.
   - Shuffle across nights: a saved bag of piece ids, no repeats until every piece has played (localStorage).
   - Length-balanced sessions: session length and pause sliders; pieces are chosen to fill the session.
   - Voice: Daniel first (iPhone), then the best British English voice, then any English voice (Android).
     Waits for voiceschanged with a timeout. If no voice is found, nothing here touches the sanctuary audio;
     the page says so once in an assertive live region.
   Data: ../../data/lectures/teachers.json (the same file the Lectures section and the home reader use). */
(function(){
'use strict';
const URL_DATA='../../data/lectures/teachers.json';
const KEY='combined.teachers.v1';
const $=id=>document.getElementById(id);
const defaults={ session:30, pause:4, rate:1, voiceURI:'auto', balance:true, bag:[], played:0, round:1, last:null, intro:true };
function load(){ let o={}; try{ o=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){} return Object.assign({},defaults,o); }
let S=load();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }

let data=null, byId={}, queue=[], qi=0, playing=false, paused=false, token=0, timer=null, voice=null, voiceKind='', announcedNone=false, sentences=[], si=0, curPiece=null, sessionLeft=0;

/* ---------- voices ---------- */
function allVoices(){ try{ return (window.speechSynthesis&&speechSynthesis.getVoices())||[]; }catch(e){ return []; } }
function isEnglish(v){ return /^en([-_]|$)/i.test((v&&v.lang)||''); }
function isGB(v){ return /^en[-_]GB/i.test((v&&v.lang)||''); }
function quality(v){ const s=String(v.name||'')+' '+String(v.voiceURI||''); let q=0;
  if(/enhanced|premium|natural|neural|wavenet|studio/i.test(s)) q+=4;
  if(/google/i.test(s)) q+=3;
  if(v.localService===false) q+=1;
  if(/compact|eloquence|espeak/i.test(s)) q-=3;
  if(/male/i.test(s)&&!/female/i.test(s)) q+=1;
  return q; }
function best(list){ return list.slice().sort((a,b)=>quality(b)-quality(a))[0]||null; }
/* Daniel, then best en-GB, then any English. Returns {voice, kind}. */
function chooseVoice(voices, wanted){
  const list=Array.prototype.slice.call(voices||[]);
  if(wanted&&wanted!=='auto'){ const w=list.filter(v=>v.voiceURI===wanted||v.name===wanted)[0]; if(w) return {voice:w,kind:'chosen'}; }
  const dan=window.pickDanielVoice?window.pickDanielVoice(list):list.filter(v=>/daniel/i.test(v.name||'')&&isGB(v))[0];
  if(dan) return {voice:dan,kind:'daniel'};
  const gb=best(list.filter(isGB)); if(gb) return {voice:gb,kind:'british'};
  const en=best(list.filter(isEnglish)); if(en) return {voice:en,kind:'english'};
  return {voice:null,kind:'none'};
}
function waitForVoices(done){
  let finished=false; const timers=[];
  const synth=window.speechSynthesis;
  function fin(){ if(finished) return; finished=true; timers.forEach(clearTimeout); try{ synth&&synth.removeEventListener&&synth.removeEventListener('voiceschanged',check); }catch(e){} done(chooseVoice(allVoices(),S.voiceURI)); }
  function check(){ const c=chooseVoice(allVoices(),S.voiceURI); if(c.voice&&(c.kind==='daniel'||c.kind==='chosen')) fin(); else if(c.voice&&!timers.length) fin(); }
  if(!synth){ done({voice:null,kind:'none'}); return; }
  const first=chooseVoice(allVoices(),S.voiceURI);
  if(first.voice&&(first.kind==='daniel'||first.kind==='chosen')){ done(first); return; }
  try{ synth.addEventListener&&synth.addEventListener('voiceschanged',check); }catch(e){}
  /* Give Daniel up to 2.5 seconds to appear before settling for a fallback voice. */
  [400,1000,1800].forEach(ms=>timers.push(setTimeout(()=>{ const c=chooseVoice(allVoices(),S.voiceURI); if(c.voice&&(c.kind==='daniel'||c.kind==='chosen')) fin(); },ms)));
  timers.push(setTimeout(fin,2500));
}
const NONE_MSG='No reading voice was found on this device, so the Imaginative Teachers cannot be read aloud. The sanctuary sound carries on. On Android, install Speech Services by Google and an English (United Kingdom) voice in Settings, then press Play session again.';
function announceNone(){ const a=$('tchAlert'); if(!announcedNone&&a){ a.textContent=NONE_MSG; announcedNone=true; } status('No reading voice found. The sanctuary sound is not affected.'); }
function voiceLabel(c){ if(!c.voice) return 'none'; return c.voice.name+(c.kind==='daniel'?' (Daniel)':c.kind==='british'?' (British English fallback)':c.kind==='english'?' (English fallback)':''); }
function fillVoices(){
  const sel=$('tchVoice'); if(!sel) return;
  const keep=S.voiceURI; sel.textContent='';
  sel.appendChild(new Option('Automatic: Daniel first, then the best British English voice','auto'));
  allVoices().filter(isEnglish).sort((a,b)=>(isGB(b)-isGB(a))||String(a.name).localeCompare(String(b.name)))
    .forEach(v=>sel.appendChild(new Option(v.name+', '+v.lang,v.voiceURI||v.name)));
  sel.value=Array.prototype.some.call(sel.options,o=>o.value===keep)?keep:'auto';
}

/* ---------- helpers ---------- */
function status(m){ const e=$('tchStatus'); if(e) e.textContent=m; }
function speechVol(){ return Math.min(1, window.CombinedVolume?window.CombinedVolume.get('lecture'):1); }
function split(text){ const f=window.CombinedReaderText&&window.CombinedReaderText.splitSentences; return f?f(text):(String(text).match(/[^.!?]+[.!?]*/g)||[text]).map(s=>s.trim()).filter(Boolean); }
function mins(s){ const m=Math.round(s/60); return m<1?'under a minute':m===1?'1 minute':m+' minutes'; }
function durOf(p){ return (p.meta&&p.meta.seconds||60)/(S.rate||1); }
function lenClass(p){ const s=p.meta.seconds; return s<=90?'short':s<=210?'medium':'long'; }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

/* ---------- shuffle bag across nights ---------- */
function syncBag(){
  const ids=data.lectures.map(p=>p.meta.id);
  const known=new Set(ids);
  S.bag=(S.bag||[]).filter(id=>known.has(id));
  if(!S.bag.length){ S.bag=shuffle(ids.slice()); if(S.last&&S.bag.length>1&&S.bag[0]===S.last){ S.bag.push(S.bag.shift()); } if(S.played) S.round=(S.round||1)+1; S.played=0; }
  if(!S.seen) S.seen=[];
  /* Pieces added in a later update join the current round. */
  const inPlay=new Set(S.bag.concat(S.seen));
  ids.forEach(id=>{ if(!inPlay.has(id)) S.bag.splice(Math.floor(Math.random()*(S.bag.length+1)),0,id); });
  save();
}
function take(id){ const i=S.bag.indexOf(id); if(i>=0) S.bag.splice(i,1); S.seen=(S.seen||[]); S.seen.push(id); S.played=(S.played||0)+1; S.last=id; if(!S.bag.length){ S.seen=[]; syncBag(); } save(); }
/* Choose pieces to fill the session, in bag order, skipping ahead (up to 12) for a better fit and length variety. */
function planSession(){
  syncBag();
  const target=S.session*60, gap=S.pause; let left=target; const out=[]; let prev=null;
  const bagCopy=S.bag.slice(); let guard=0;
  const used=new Set();
  while(left>25&&guard++<400){
    if(!bagCopy.length){ const rest=shuffle(data.lectures.map(p=>p.meta.id).filter(id=>!used.has(id))); if(!rest.length) break; bagCopy.push(...rest); }
    let pick=-1;
    for(let k=0;k<Math.min(12,bagCopy.length);k++){
      const p=byId[bagCopy[k]], d=durOf(p);
      if(d>left+20) continue;
      if(S.balance&&prev&&lenClass(p)===lenClass(prev)&&k<Math.min(12,bagCopy.length)-1){ if(pick<0) pick=k; continue; }
      pick=k; break;
    }
    if(pick<0) break;
    const p=byId[bagCopy.splice(pick,1)[0]]; used.add(p.meta.id); out.push(p); left-=durOf(p)+gap; prev=p;
  }
  return out;
}

/* ---------- playback ---------- */
function say(text,my,done){
  const u=new SpeechSynthesisUtterance(text);
  if(voice){ try{ u.voice=voice; }catch(e){} u.lang=voice.lang||'en-GB'; } else u.lang='en-GB';
  u.rate=S.rate; u.volume=speechVol();
  let fired=false; const fin=()=>{ if(fired||my!==token) return; fired=true; clearTimeout(wd); done(); };
  u.onend=fin; u.onerror=e=>{ if(e&&(e.error==='interrupted'||e.error==='canceled')) return; fin(); };
  const wd=setTimeout(fin,(text.split(/\s+/).length/2.5/(S.rate||1))*3000+8000);
  try{ speechSynthesis.speak(u); }catch(e){ fin(); }
}
function introOf(p){ return p.meta.intro; }
function render(p){
  const box=$('tchText'); if(!box) return; box.textContent='';
  const h=document.createElement('h4'); h.textContent=p.title; box.appendChild(h);
  const m=document.createElement('p'); m.className='hint';
  m.textContent=p.meta.teacherName+'. About '+mins(p.meta.seconds)+'. '+p.meta.subjects.join(', then ')+'. '+(p.meta.satire?'Satire. ':'')+(p.meta.text==='quote'?'Includes a direct quotation. Source: '+p.meta.source+'.':'Original writing, '+p.meta.label+'.');
  box.appendChild(m);
  p.blocks.forEach(b=>{ const para=document.createElement('p'); para.textContent=b.t; box.appendChild(para); });
}
function startPiece(my){
  if(my!==token||!playing||paused) return;
  if(qi>=queue.length){ finish('Session finished. '+S.played+' pieces heard in this round of '+data.lectures.length+'. Tomorrow carries on with pieces you have not heard yet.'); return; }
  curPiece=queue[qi]; render(curPiece);
  sentences=[]; if(S.intro) sentences.push(introOf(curPiece)+'.');
  sentences.push(curPiece.title+'.');
  curPiece.blocks.forEach(b=>split(b.t).forEach(t=>sentences.push(t)));
  si=0; status('Piece '+(qi+1)+' of '+queue.length+': '+curPiece.title+', '+curPiece.meta.teacherName+'.');
  stepSentence(my);
}
function stepSentence(my){
  if(my!==token||!playing||paused) return;
  if(si>=sentences.length){ take(curPiece.meta.id); qi++; renderProgress(); timer=setTimeout(()=>startPiece(my),S.pause*1000); return; }
  say(sentences[si],my,()=>{ si++; stepSentence(my); });
}
function finish(m){ token++; playing=false; paused=false; clearTimeout(timer); try{ window.speechSynthesis&&speechSynthesis.cancel(); }catch(e){} save(); status(m); renderProgress(); }
function play(){
  if(!data){ status('The Imaginative Teachers are still loading.'); return; }
  if(paused&&playing){ paused=false; token++; const my=token; status('Resumed.'); stepSentence(my); return; }
  token++; const my=token; clearTimeout(timer);
  try{ window.speechSynthesis&&speechSynthesis.cancel(); }catch(e){}
  status('Finding a reading voice.');
  waitForVoices(c=>{
    if(my!==token) return;
    fillVoices();
    voice=c.voice; voiceKind=c.kind;
    const vi=$('tchVoiceInfo'); if(vi) vi.textContent='Reading voice: '+voiceLabel(c)+'.';
    if(!voice||!window.speechSynthesis){ playing=false; announceNone(); return; }
    queue=planSession(); qi=0;
    if(!queue.length){ status('No pieces fit that session length. Try a longer session.'); return; }
    playing=true; paused=false;
    const total=queue.reduce((a,p)=>a+durOf(p),0)+S.pause*(queue.length-1);
    status('Session of '+queue.length+' pieces, about '+mins(total)+'. Read by '+voice.name+'.');
    timer=setTimeout(()=>startPiece(my),900);
  });
}
function renderProgress(){ const e=$('tchProgress'); if(!e||!data) return; const n=data.lectures.length; e.textContent='Round '+(S.round||1)+': '+(n-S.bag.length)+' of '+n+' pieces heard. No piece repeats until all '+n+' have played.'; }

/* ---------- UI ---------- */
function B(id,text,fn){ const b=document.createElement('button'); b.type='button'; b.id=id; b.textContent=text; b.addEventListener('click',fn); return b; }
function range(id,label,min,max,step,key,fmt,after){
  const i=document.createElement('input'); i.type='range'; i.id=id; i.min=min; i.max=max; i.step=step; i.value=S[key];
  const val=document.createElement('span'); val.className='val'; val.setAttribute('aria-hidden','true');
  const lab=document.createElement('label'); lab.setAttribute('for',id); lab.appendChild(document.createTextNode(label+': ')); lab.appendChild(val);
  const show=()=>{ const t=fmt(+i.value); i.setAttribute('aria-valuetext',t); val.textContent=t; };
  show(); i.addEventListener('input',()=>{ S[key]=+i.value; show(); save(); if(after) after(); });
  const w=document.createElement('div'); w.className='field'; w.appendChild(lab); w.appendChild(i); return w;
}
function check(id,label,key){ const i=document.createElement('input'); i.type='checkbox'; i.id=id; i.checked=!!S[key]; i.addEventListener('change',()=>{ S[key]=i.checked; save(); });
  const l=document.createElement('label'); l.setAttribute('for',id); l.textContent=label; const w=document.createElement('div'); w.className='check'; w.appendChild(i); w.appendChild(l); return w; }
function section(h){
  const el=h.el;
  const vsel=el('select',{id:'tchVoice'}); vsel.addEventListener('change',()=>{ S.voiceURI=vsel.value; save(); const c=chooseVoice(allVoices(),S.voiceURI); voice=c.voice; const vi=$('tchVoiceInfo'); if(vi) vi.textContent='Reading voice: '+voiceLabel(c)+'.'; });
  const kids=[
    el('p',{class:'hint',text:'Twelve imagined teachers, from Gilgamesh of Uruk to Bill Gates, in short pieces of 30 seconds to 5 minutes. History leads and drifts into law, mathematics and literature. Pieces play in a shuffled order that carries on across nights, with no repeats until you have heard them all. Press Start at the top first if you want the sanctuary to play underneath.'}),
    el('p',{id:'tchStatus',class:'hint',role:'status','aria-live':'polite','aria-atomic':'true',text:'Loading the Imaginative Teachers.'}),
    el('p',{id:'tchAlert',role:'alert','aria-live':'assertive','aria-atomic':'true',class:'hint',text:''}),
    el('p',{id:'tchProgress',class:'hint'}),
    el('h3',{text:'Session'}),
    range('tchSession','Session length',10,90,5,'session',v=>v+' minutes'),
    range('tchPause','Pause between pieces',0,20,1,'pause',v=>v===0?'no pause':v===1?'1 second':v+' seconds'),
    check('tchBalance','Balance the lengths: mix short, medium and long pieces','balance'),
    check('tchIntro','Say the teacher\'s name before each piece','intro'),
    el('p',{},[B('tchPlay','Play session',play),' ',B('tchPauseBtn','Pause',()=>{ if(!playing) return; paused=true; token++; clearTimeout(timer); try{ speechSynthesis.cancel(); }catch(e){} status('Paused. Play session carries on from the same sentence.'); }),' ',
      B('tchSkip','Skip this piece',()=>{ if(!playing||!curPiece) return; token++; const my=token; try{ speechSynthesis.cancel(); }catch(e){} paused=false; take(curPiece.meta.id); qi++; renderProgress(); status('Skipped.'); startPiece(my); }),' ',
      B('tchStop','Stop',()=>finish('Stopped. The shuffle remembers what you have heard.')),' ',
      B('tchWhat','What is this piece?',()=>{ if(!curPiece){ status('Nothing is playing.'); return; } status(curPiece.title+'. '+curPiece.meta.teacherName+', '+curPiece.meta.label+'. About '+mins(curPiece.meta.seconds)+'. Piece '+(qi+1)+' of '+queue.length+' tonight.'); })]),
    el('h3',{text:'Voice'}),
    el('div',{class:'field'},[el('label',{for:'tchVoice',text:'Reading voice'}),vsel]),
    el('p',{id:'tchVoiceInfo',class:'hint',text:'Reading voice: chosen when you press Play session.'}),
    range('tchRate','Reading speed',0.6,1.6,0.05,'rate',v=>(+v.toFixed(2))+' times'),
    el('h3',{text:'Shuffle'}),
    el('p',{},[B('tchReset','Start a fresh shuffle',()=>{ S.bag=[]; S.seen=[]; S.played=0; S.round=1; syncBag(); renderProgress(); status('Fresh shuffle ready. Every piece is new again.'); })]),
    el('h3',{text:'Text on screen'}),
    el('div',{id:'tchText'})
  ];
  const sec=h.section('teachers','Imaginative Teachers',kids,false);
  queueMicrotask(()=>{ fillVoices(); loadData(); });
  if(window.speechSynthesis){ try{ speechSynthesis.addEventListener('voiceschanged',fillVoices); }catch(e){} }
  return sec;
}
function loadData(){
  return fetch(URL_DATA).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(d=>{
    data=d; byId={}; d.lectures.forEach(p=>{ byId[p.meta.id]=p; });
    syncBag(); renderProgress();
    const hrs=d.lectures.reduce((a,p)=>a+p.meta.seconds,0)/3600;
    status('Imaginative Teachers ready: '+d.lectures.length+' pieces, about '+(Math.round(hrs*10)/10)+' hours. Choose a session length and press Play session.');
    return d;
  }).catch(()=>status('Sorry, the Imaginative Teachers could not be loaded. Check the connection and try again.'));
}
window.USTeachers={ section, isActive(){ return playing; }, stopAll(){ if(playing) finish('Stopped. The shuffle remembers what you have heard.'); },
  chooseVoice, planSession:()=>planSession(), state(){ return JSON.parse(JSON.stringify(S)); }, data(){ return data; }, play, loadData,
  get voice(){ return voice; }, get voiceKind(){ return voiceKind; }, queue(){ return queue.map(p=>p.meta.id); } };
})();
