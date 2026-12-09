/* Imaginative Teachers for Combined Sanctuary (the main sanctuary app, apps/ultimate-sanctuary/).
   A modular library of short, self-contained spoken pieces by imagined teachers, read in the same tab as the sanctuary audio.
   - Collections: data/teachers/manifest.json lists every collection pack (built by tools/build-teachers.mjs from
     content/teachers/collection-NN folders). New collections are picked up automatically; no code change is needed.
   - Shuffle across nights: a saved bag of piece ids, no repeats until every piece has played (localStorage).
   - Linking (shared/teachers-link.js): each piece opens in the subject the last one closed in, history first, philosophy second;
     wise-things, cross-commentary and Philosophers versus Historians interludes every 4 to 6 pieces; contest pairs back to back.
   - Automatic mode by default; Tuned mode when any discipline weight or the abstract-to-empirical slider moves off neutral.
     At least 25 percent of listening time always comes from the other side of the abstract-to-empirical axis.
   - Crossfade gap slider: the sanctuary audio keeps playing underneath between pieces.
   - Voices: Daniel first (iPhone), then the best British English voice, then any English voice (Android). Separate speed and
     volume for Daniel and for the backup voice. If no voice is found, the sanctuary audio is untouched and the page says so once. */
(function(){
'use strict';
const MANIFEST='../../data/teachers/manifest.json', DATA_DIR='../../data/teachers/';
const KEY='combined.teachers.v2';
const $=id=>document.getElementById(id);
const L=()=>window.TeachersLink;
const SUBJ=['history','philosophy','law','mathematics','literature','science','engineering','economics'];
const SUBJ_LABEL={history:'History',philosophy:'Philosophy',law:'Law',mathematics:'Mathematics',literature:'English literature',science:'The sciences',engineering:'Inventions and engineering',economics:'Economic and material history'};
const defaults={ session:30, pause:4, voiceURI:'auto', balance:true, bag:[], seen:[], played:0, round:1, last:null, intro:true, link:{},
  daniel:{rate:1,vol:1}, backup:{rate:1,vol:1}, weights:{}, axis:0, only:'', cbags:{} };
function load(){ let o={}; try{ o=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){}
  const S=Object.assign({},defaults,o); S.daniel=Object.assign({rate:1,vol:1},o.daniel||{}); S.backup=Object.assign({rate:1,vol:1},o.backup||{});
  S.weights=Object.assign({},o.weights||{}); SUBJ.forEach(s=>{ if(S.weights[s]==null) S.weights[s]=50; }); return S; }
let S=load();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }

let collections=[];
let data=null, byId={}, queue=[], qi=0, playing=false, paused=false, token=0, timer=null, voice=null, voiceKind='', announcedNone=false, sentences=[], si=0, curPiece=null, lastShares=null;

/* ---------- voices ---------- */
function allVoices(){ try{ return (window.speechSynthesis&&speechSynthesis.getVoices())||[]; }catch(e){ return []; } }
function isEnglish(v){ return /^en([-_]|$)/i.test((v&&v.lang)||''); }
function isGB(v){ return /^en[-_]GB/i.test((v&&v.lang)||''); }
function isDaniel(v){ return !!v&&/daniel/i.test(v.name||''); }
function quality(v){ const s=String(v.name||'')+' '+String(v.voiceURI||''); let q=0;
  if(/enhanced|premium|natural|neural|wavenet|studio/i.test(s)) q+=4;
  if(/google/i.test(s)) q+=3;
  if(v.localService===false) q+=1;
  if(/compact|eloquence|espeak/i.test(s)) q-=3;
  return q; }
function best(list){ return list.slice().sort((a,b)=>quality(b)-quality(a))[0]||null; }
/* Voice picker order: Daniel, then the best en-GB voice, then any English voice.
   Planned, not implemented yet: Vocalizer Expressive (Nuance/Cerence voices on Android). When Ahsan moves to Android, a voice
   whose name or voiceURI matches /vocalizer/i will be recognised by name and preferred as the backup voice, ahead of other
   en-GB voices. Until then it is treated like any other voice. */
function chooseVoice(voices, wanted){
  const list=Array.prototype.slice.call(voices||[]);
  if(wanted&&wanted!=='auto'){ const w=list.filter(v=>v.voiceURI===wanted||v.name===wanted)[0]; if(w) return {voice:w,kind:isDaniel(w)?'daniel':'chosen'}; }
  const dan=window.pickDanielVoice?window.pickDanielVoice(list):list.filter(v=>isDaniel(v)&&isGB(v))[0];
  if(dan) return {voice:dan,kind:'daniel'};
  const gb=best(list.filter(isGB)); if(gb) return {voice:gb,kind:'british'};
  const en=best(list.filter(isEnglish)); if(en) return {voice:en,kind:'english'};
  return {voice:null,kind:'none'};
}
function pairName(v){ return isDaniel(v)?'daniel':'backup'; }
function pair(){ return S[pairName(voice)]; }
function waitForVoices(done){
  let finished=false; const timers=[]; const synth=window.speechSynthesis;
  const strong=c=>c.voice&&(c.kind==='daniel'||c.kind==='chosen');
  function fin(){ if(finished) return; finished=true; timers.forEach(clearTimeout); try{ synth&&synth.removeEventListener&&synth.removeEventListener('voiceschanged',check); }catch(e){} done(chooseVoice(allVoices(),S.voiceURI)); }
  function check(){ if(strong(chooseVoice(allVoices(),S.voiceURI))) fin(); }
  if(!synth){ done({voice:null,kind:'none'}); return; }
  if(strong(chooseVoice(allVoices(),S.voiceURI))){ done(chooseVoice(allVoices(),S.voiceURI)); return; }
  try{ synth.addEventListener&&synth.addEventListener('voiceschanged',check); }catch(e){}
  [400,1000,1800].forEach(ms=>timers.push(setTimeout(check,ms)));
  timers.push(setTimeout(fin,2500)); /* give Daniel 2.5 seconds before settling for a backup voice */
}
const NONE_MSG='No reading voice was found on this device, so the Imaginative Teachers cannot be read aloud. The sanctuary sound carries on. On Android, install Speech Services by Google and an English (United Kingdom) voice in Settings, then press Play session again.';
function announceNone(){ const a=$('tchAlert'); if(!announcedNone&&a){ a.textContent=NONE_MSG; announcedNone=true; } status('No reading voice found. The sanctuary sound is not affected.'); }
function voiceLabel(c){ if(!c.voice) return 'none'; return c.voice.name+(c.kind==='daniel'?' (Daniel)':c.kind==='british'?' (British English backup)':c.kind==='english'?' (English backup)':' (your choice)'); }
function showVoiceInfo(c){ const vi=$('tchVoiceInfo'); if(!vi) return; vi.textContent='Reading voice: '+voiceLabel(c)+'. '+(c.voice?(isDaniel(c.voice)?'Using the Daniel speed and volume sliders.':'Using the backup voice speed and volume sliders.'):''); }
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
function speechVol(){ const lec=window.CombinedVolume?window.CombinedVolume.get('lecture'):1; return Math.min(1, pair().vol*lec); }
function split(text){ const f=window.CombinedReaderText&&window.CombinedReaderText.splitSentences; return f?f(text):(String(text).match(/[^.!?]+[.!?]*/g)||[text]).map(s=>s.trim()).filter(Boolean); }
function mins(s){ const m=Math.round(s/60); return m<1?'under a minute':m===1?'1 minute':m+' minutes'; }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function tune(){ return {weights:S.weights,axis:S.axis}; }
function planRate(){ const c=chooseVoice(allVoices(),S.voiceURI); return S[pairName(c.voice)].rate||1; }

/* ---------- shuffle bag across nights ---------- */
function syncBag(){
  const ids=data.lectures.map(p=>p.meta.id), known=new Set(ids);
  S.bag=(S.bag||[]).filter(id=>known.has(id)); S.seen=(S.seen||[]).filter(id=>known.has(id));
  if(!S.bag.length){ S.bag=shuffle(ids.filter(id=>!S.seen.includes(id))); if(!S.bag.length){ S.seen=[]; S.bag=shuffle(ids.slice()); if(S.played) S.round=(S.round||1)+1; S.played=0; }
    if(S.last&&S.bag.length>1&&S.bag[0]===S.last) S.bag.push(S.bag.shift()); }
  const inPlay=new Set(S.bag.concat(S.seen));
  ids.forEach(id=>{ if(!inPlay.has(id)) S.bag.splice(Math.floor(Math.random()*(S.bag.length+1)),0,id); }); /* new collections join this round */
  save();
}
/* Play from one collection (opt-in, off by default): its own saved shuffle bag, a fresh random order (Math.random) each time the bag
   is refilled, no repeats until every piece in that collection has played. The all-collections shuffle above is unchanged. */
function onlyBag(){
  if(!S.only||!data) return null;
  const ids=data.lectures.filter(p=>p.meta.collection===S.only).map(p=>p.meta.id); if(!ids.length) return null;
  S.cbags=S.cbags||{}; const known=new Set(ids); let b=(S.cbags[S.only]||[]).filter(id=>known.has(id));
  if(!b.length){ b=shuffle(ids.slice()); if(S.last&&b.length>1&&b[0]===S.last) b.push(b.shift()); }
  S.cbags[S.only]=b; save(); return b;
}
function onlyName(){ const c=collections.filter(x=>x.id===S.only)[0]; return c?c.name:''; }
function take(id){ if(S.cbags&&S.only&&S.cbags[S.only]){ const k=S.cbags[S.only].indexOf(id); if(k>=0) S.cbags[S.only].splice(k,1); }
  const i=S.bag.indexOf(id); if(i>=0) S.bag.splice(i,1); S.seen.push(id); S.played=(S.played||0)+1; S.last=id; if(!S.bag.length){ S.seen=[]; syncBag(); } save(); }
function planSession(){
  syncBag();
  const res=L().plan(onlyBag()||S.bag,data.lectures,byId,S.link||{},{target:S.session*60,gap:S.pause,rate:planRate(),balance:S.balance,tune:tune(),shuffle});
  lastShares=res.shares;
  return res.pieces.map(o=>{ o.p._match=o.match; return o.p; });
}

/* ---------- playback ---------- */
function say(text,my,done){
  const u=new SpeechSynthesisUtterance(text);
  if(voice){ try{ u.voice=voice; }catch(e){} u.lang=voice.lang||'en-GB'; } else u.lang='en-GB';
  u.rate=pair().rate; u.volume=speechVol();
  let fired=false; const fin=()=>{ if(fired||my!==token) return; fired=true; clearTimeout(wd); done(); };
  u.onend=fin; u.onerror=e=>{ if(e&&(e.error==='interrupted'||e.error==='canceled')) return; fin(); };
  const wd=setTimeout(fin,(text.split(/\s+/).length/2.5/(pair().rate||1))*3000+8000);
  try{ speechSynthesis.speak(u); }catch(e){ fin(); }
}
function render(p){
  const box=$('tchText'); if(!box) return; box.textContent='';
  const h=document.createElement('h4'); h.textContent=p.title; box.appendChild(h);
  const m=document.createElement('p'); m.className='hint';
  m.textContent=p.meta.teacherName+'. About '+mins(p.meta.seconds)+'. '+p.meta.subjects.join(', then ')+'. '+(p.meta.thread!=='core'?'Thread: '+p.meta.thread+'. ':'')+(p.meta.satire?'Satire. ':'')+(p.meta.text==='quote'?'Includes a direct quotation. Source: '+p.meta.source+'.':'Original writing, '+p.meta.label+'.');
  box.appendChild(m);
  p.blocks.forEach(b=>{ const para=document.createElement('p'); para.textContent=b.t; box.appendChild(para); });
}
function startPiece(my){
  if(my!==token||!playing||paused) return;
  if(qi>=queue.length){ finish('Session finished. '+S.played+' pieces heard in this round of '+data.lectures.length+'. Next time carries on with pieces you have not heard yet.'); return; }
  curPiece=queue[qi]; render(curPiece);
  const body=[]; curPiece.blocks.forEach(b=>split(b.t).forEach(t=>body.push(t)));
  /* The bridge line comes first so it follows the previous piece's closing subject, then the teacher's intro.
     The intro is always spoken for paraphrase-only teachers, so "not his own words" is never skipped. */
  sentences=[];
  const bi=curPiece.meta.bridgeIn;
  if(bi&&body.length&&body[0]===bi) sentences.push(body.shift());
  if(S.intro||/own words/.test(curPiece.meta.intro)) sentences.push(curPiece.meta.intro+'.');
  sentences=sentences.concat(body);
  si=0; status('Piece '+(qi+1)+' of '+queue.length+': '+curPiece.title+', '+curPiece.meta.teacherName+'.');
  stepSentence(my);
}
function stepSentence(my){
  if(my!==token||!playing||paused) return;
  if(si>=sentences.length){ take(curPiece.meta.id); S.link=Object.assign({},S.link||{}); L().advance(S.link,curPiece); save(); qi++; renderProgress();
    timer=setTimeout(()=>startPiece(my),S.pause*1000); return; } /* crossfade gap: the sanctuary keeps playing */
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
    fillVoices(); voice=c.voice; voiceKind=c.kind; showVoiceInfo(c);
    if(!voice||!window.speechSynthesis){ playing=false; announceNone(); return; }
    queue=planSession(); qi=0;
    if(!queue.length){ status('No pieces fit that session length. Try a longer session.'); return; }
    playing=true; paused=false;
    const total=queue.reduce((a,p)=>a+p.meta.seconds/pair().rate,0)+S.pause*(queue.length-1);
    status('Session of '+queue.length+' pieces, about '+mins(total)+'. '+L().describe(lastShares,tune())+' Read by '+voice.name+'.');
    timer=setTimeout(()=>startPiece(my),900);
  });
}
function renderProgress(){ const e=$('tchProgress'); if(!e||!data) return; const ob=onlyBag(); if(ob){ const m=data.lectures.filter(p=>p.meta.collection===S.only).length; e.textContent='Playing only '+onlyName()+': '+(m-ob.length)+' of '+m+' pieces heard. A fresh shuffled order, with no repeats until all '+m+' have played.'; return; } const n=data.lectures.length; e.textContent='Round '+(S.round||1)+': '+(n-S.bag.length)+' of '+n+' pieces heard. No piece repeats until all '+n+' have played.'; }
let sumTimer=null;
function summarise(){ clearTimeout(sumTimer); sumTimer=setTimeout(()=>{ const e=$('tchTuneSummary'); if(!e||!data) return;
  const ob=onlyBag(); const res=L().plan(ob||(S.bag.length?S.bag:data.lectures.map(p=>p.meta.id)),data.lectures,byId,S.link||{},{target:S.session*60,gap:S.pause,rate:planRate(),balance:S.balance,tune:tune(),shuffle});
  e.textContent=L().describe(res.shares,tune()); },350); }

/* ---------- UI ---------- */
function B(id,text,fn){ const b=document.createElement('button'); b.type='button'; b.id=id; b.textContent=text; b.addEventListener('click',fn); return b; }
function range(id,label,min,max,step,get,set,fmt,after){
  const i=document.createElement('input'); i.type='range'; i.id=id; i.min=min; i.max=max; i.step=step; i.value=get();
  const val=document.createElement('span'); val.className='val'; val.setAttribute('aria-hidden','true');
  const lab=document.createElement('label'); lab.setAttribute('for',id); lab.appendChild(document.createTextNode(label+': ')); lab.appendChild(val);
  const show=()=>{ const t=fmt(+i.value); i.setAttribute('aria-valuetext',label+', '+t); val.textContent=t; };
  show(); i.addEventListener('input',()=>{ set(+i.value); show(); save(); if(after) after(); });
  const w=document.createElement('div'); w.className='field'; w.appendChild(lab); w.appendChild(i); return w;
}
function check(id,label,key,after){ const i=document.createElement('input'); i.type='checkbox'; i.id=id; i.checked=!!S[key]; i.addEventListener('change',()=>{ S[key]=i.checked; save(); if(after) after(); });
  const l=document.createElement('label'); l.setAttribute('for',id); l.textContent=label; const w=document.createElement('div'); w.className='check'; w.appendChild(i); w.appendChild(l); return w; }
const times=v=>(+v.toFixed(2))+' times', pct=v=>Math.round(v*100)+' percent';
const wtxt=v=>v===50?'50, neutral':v>50?v+', more':v===0?'0, none':v+', less';
const axtxt=v=>v===0?'neutral':v>0?v+' towards abstract':(-v)+' towards empirical';
function modeText(){ const t=$('tchMode'); if(t) t.textContent=L().neutral(tune())?'Mode: Automatic. Every discipline is shuffled.':'Mode: Tuned. Your weights shape each session, with at least 25 percent from the other side of the abstract-to-empirical axis.'; }
function onTune(){ modeText(); summarise(); }
function voicePair(key,name){ return [
  range(key==='daniel'?'tchDanRate':'tchBakRate',name+' reading speed',0.6,1.6,0.05,()=>S[key].rate,v=>{ S[key].rate=v; },times,summarise),
  range(key==='daniel'?'tchDanVol':'tchBakVol',name+' volume',0,100,5,()=>Math.round(S[key].vol*100),v=>{ S[key].vol=v/100; },v=>v+' percent') ]; }
function section(h){
  const el=h.el;
  const vsel=el('select',{id:'tchVoice'}); vsel.addEventListener('change',()=>{ S.voiceURI=vsel.value; save(); const c=chooseVoice(allVoices(),S.voiceURI); voice=c.voice; voiceKind=c.kind; showVoiceInfo(c); });
  const onlySel=el('select',{id:'tchOnly'}); onlySel.appendChild(new Option('All collections, the usual shuffle',''));
  onlySel.addEventListener('change',()=>{ S.only=onlySel.value; save(); renderProgress(); summarise(); status(S.only?'Playing only '+onlyName()+'. Press Play session.':'Playing from all collections. Press Play session.'); });
  const tuneKids=SUBJ.map(s=>range('tchW-'+s,SUBJ_LABEL[s]+' weight',0,100,5,()=>S.weights[s],v=>{ S.weights[s]=v; },wtxt,onTune));
  const kids=[
    el('p',{class:'hint',text:'Imagined teachers from Gilgamesh of Uruk to Bill Gates, in short self-contained pieces of 30 seconds to 5 minutes. History leads and drifts into philosophy, law, mathematics, literature and the sciences. Press Play session: the order is shuffled and carries on across nights, with no repeats until you have heard everything. Press Start at the top first if you want the sanctuary to play underneath.'}),
    el('p',{id:'tchStatus',class:'hint',role:'status','aria-live':'polite','aria-atomic':'true',text:'Loading the Imaginative Teachers.'}),
    el('p',{id:'tchAlert',role:'alert','aria-live':'assertive','aria-atomic':'true',class:'hint',text:''}),
    el('p',{id:'tchProgress',class:'hint'}),
    el('p',{},[B('tchPlay','Play session',play),' ',B('tchPauseBtn','Pause',()=>{ if(!playing) return; paused=true; token++; clearTimeout(timer); try{ speechSynthesis.cancel(); }catch(e){} status('Paused. Play session carries on from the same sentence.'); }),' ',
      B('tchSkip','Skip this piece',()=>{ if(!playing||!curPiece) return; token++; const my=token; try{ speechSynthesis.cancel(); }catch(e){} paused=false; take(curPiece.meta.id); qi++; renderProgress(); status('Skipped.'); startPiece(my); }),' ',
      B('tchStop','Stop',()=>finish('Stopped. The shuffle remembers what you have heard.')),' ',
      B('tchWhat','What is this piece?',()=>{ if(!curPiece){ status('Nothing is playing.'); return; } status(curPiece.title+'. '+curPiece.meta.teacherName+', '+curPiece.meta.label+'. About '+mins(curPiece.meta.seconds)+'. Piece '+(qi+1)+' of '+queue.length+' tonight.'); })]),
    el('h3',{text:'Session'}),
    range('tchSession','Session length',10,90,5,()=>S.session,v=>{ S.session=v; },v=>v+' minutes',summarise),
    range('tchPause','Crossfade gap between pieces, the sanctuary keeps playing',0,20,1,()=>S.pause,v=>{ S.pause=v; },v=>v===0?'no gap':v===1?'1 second':v+' seconds'),
    check('tchBalance','Balance the lengths: mix short, medium and long pieces','balance'),
    check('tchIntro','Say the teacher\'s name before each piece','intro'),
    el('p',{class:'hint',text:'Each piece opens in the subject the last one closed in, so the subjects drift without a jolt. An interlude, a wise thing, a cross-commentary or a Philosophers versus Historians round, comes every 4 to 6 pieces.'}),
    el('h3',{text:'Tuning, optional'}),
    el('p',{id:'tchMode',class:'hint'}),
    el('p',{class:'hint',text:'Leave every slider at its middle for Automatic mode. Move any of them to tune the sessions towards the disciplines you want, like extra modules at a university. At least 25 percent of every session still comes from the other side of the abstract-to-empirical axis.'}),
    range('tchAxis','Abstract to empirical',-100,100,10,()=>S.axis,v=>{ S.axis=v; },axtxt,onTune)
  ].concat(tuneKids,[
    el('p',{id:'tchTuneSummary',class:'hint',role:'status','aria-live':'polite','aria-atomic':'true'}),
    el('p',{},[B('tchAuto','Back to automatic',()=>{ SUBJ.forEach(s=>{ S.weights[s]=50; const i=$('tchW-'+s); if(i){ i.value=50; i.dispatchEvent(new Event('input')); } }); S.axis=0; const a=$('tchAxis'); if(a){ a.value=0; a.dispatchEvent(new Event('input')); } save(); onTune(); status('Back to automatic mode.'); })]),
    el('h3',{text:'Voice'}),
    el('div',{class:'field'},[el('label',{for:'tchVoice',text:'Reading voice'}),vsel]),
    el('p',{id:'tchVoiceInfo',class:'hint',role:'status','aria-live':'polite',text:'Reading voice: chosen when you press Play session.'}),
    el('h4',{text:'Daniel'})
  ],voicePair('daniel','Daniel'),[el('h4',{text:'Backup voice, used when the voice is not Daniel'})],voicePair('backup','Backup voice'),[
    el('h3',{text:'Shuffle'}),
    el('p',{},[B('tchReset','Start a fresh shuffle',()=>{ S.bag=[]; S.seen=[]; S.played=0; S.round=1; S.link={}; S.cbags={}; syncBag(); renderProgress(); status('Fresh shuffle ready. Every piece is new again.'); })]),
    el('div',{class:'field'},[el('label',{for:'tchOnly',text:'Play from'}),onlySel]),
    el('p',{class:'hint',text:'Choose one collection to hear only its pieces, in a fresh shuffled order that carries on across nights with no repeats until all of them have played. All collections is the usual shuffle.'}),
    el('h3',{text:'Collections'}),
    el('ul',{id:'tchCollections'}),
    el('h3',{text:'Text on screen'}),
    el('div',{id:'tchText'})
  ]);
  const sec=h.section('teachers','Imaginative Teachers',kids,false);
  queueMicrotask(()=>{ fillVoices(); modeText(); const c=chooseVoice(allVoices(),S.voiceURI); if(c.voice) showVoiceInfo(c); loadData(); });
  if(window.speechSynthesis){ try{ speechSynthesis.addEventListener('voiceschanged',fillVoices); }catch(e){} }
  return sec;
}
function loadData(){
  const j=u=>fetch(u).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); });
  return j(MANIFEST).then(m=>Promise.all(m.collections.map(c=>j(DATA_DIR+c.file).then(d=>({c,d}))))).then(list=>{
    const lectures=[]; const ul=$('tchCollections'); if(ul) ul.textContent='';
    collections=list.map(({c})=>({id:c.id,name:c.name,pieces:c.pieces}));
    const os=$('tchOnly'); if(os){ while(os.options.length>1) os.remove(1); collections.forEach(c=>os.appendChild(new Option(c.name+', '+c.pieces+' pieces',c.id))); if(S.only&&!collections.some(c=>c.id===S.only)) S.only=''; os.value=S.only||''; }
    list.forEach(({c,d})=>{ lectures.push(...d.lectures); if(ul){ const li=document.createElement('li'); li.textContent=c.name+': '+c.pieces+' pieces, about '+mins(c.minutes*60)+'.'; ul.appendChild(li); } });
    data={lectures}; byId={}; lectures.forEach(p=>{ byId[p.meta.id]=p; });
    syncBag(); renderProgress(); summarise();
    const hrs=lectures.reduce((a,p)=>a+p.meta.seconds,0)/3600;
    status('Imaginative Teachers ready: '+lectures.length+' pieces in '+list.length+(list.length===1?' collection':' collections')+', about '+(Math.round(hrs*10)/10)+' hours. Press Play session.');
    return data;
  }).catch(()=>status('Sorry, the Imaginative Teachers could not be loaded. Check the connection and try again.'));
}
window.USTeachers={ section, isActive(){ return playing; }, stopAll(){ if(playing) finish('Stopped. The shuffle remembers what you have heard.'); },
  chooseVoice, planSession:()=>planSession(), state(){ return JSON.parse(JSON.stringify(S)); }, data(){ return data; }, play, loadData,
  get voice(){ return voice; }, get voiceKind(){ return voiceKind; }, activePair(){ return pairName(voice); }, speechVol, rate(){ return pair().rate; },
  queue(){ return queue.map(p=>p.meta.id); }, only(){ return S.only; }, plan(){ return queue.map(p=>({id:p.meta.id,opens:p.meta.opens,closes:p.meta.closes,thread:p.meta.thread,match:p._match})); }, shares(){ return lastShares; } };
})();
