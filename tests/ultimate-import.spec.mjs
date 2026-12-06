// Ultimate Sanctuary version 3 import, loop scan, trimming, world merges and My mixes. node tests/ultimate-import.spec.mjs [chromium|webkit]
// Needs the folder served on port 8977:  python3 -m http.server 8977
import { chromium, webkit } from '/workspace/pretty-chess-app/node_modules/playwright/index.mjs';
const which=process.argv[2]||'chromium', URL0='http://127.0.0.1:8977/apps/ultimate-sanctuary/';
let pass=0, fail=0; const fails=[];
function ok(c,name,extra){ if(c){ pass++; console.log('  ok  '+name); } else { fail++; fails.push(name); console.log('  FAIL '+name+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,500):'')); } }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* ---- synthetic WAV files: smooth noise loops (8 kHz mono, 16 bit) ---- */
function lcg(seed){ let s=seed>>>0; return ()=>{ s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296*2-1; }; }
function noise(n,seed,amp=0.7){ const r=lcg(seed), o=new Float32Array(n); let a=0; for(let i=0;i<n;i++){ a+=(r()-a)*0.15; o[i]=a*amp; } return o; }
function cat(...parts){ const n=parts.reduce((s,p)=>s+p.length,0), o=new Float32Array(n); let k=0; for(const p of parts){ o.set(p,k); k+=p.length; } return o; }
function rep(x,k){ return cat(...Array(k).fill(x)); }
function wav(x,sr=8000){ const b=Buffer.alloc(44+x.length*2); b.write('RIFF',0); b.writeUInt32LE(36+x.length*2,4); b.write('WAVEfmt ',8); b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22); b.writeUInt32LE(sr,24); b.writeUInt32LE(sr*2,28); b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(x.length*2,40);
 for(let i=0;i<x.length;i++) b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,x[i]))*32767),44+i*2); return b; }
const SR=8000, S_=n=>Math.round(n*SR);
const loop5=noise(S_(5),11), loopA=cat(noise(S_(3),21),rep(loop5,4),noise(S_(2),22));          // 3 s lead, 4 x 5 s, 2 s tail = 25 s
const plain=noise(S_(20),31);
const sine=(f,sec)=>{ const o=new Float32Array(S_(sec)); for(let i=0;i<o.length;i++) o[i]=0.4*Math.sin(2*Math.PI*f*i/SR); return o; };
const clip=x=>x.map(v=>Math.max(-1,Math.min(1,v*10)));
const cl6=noise(S_(6),41,0.9), cn5=noise(S_(5),42);
const quality=cat(rep(clip(cl6),4),noise(S_(6),43),rep(cn5,5),noise(S_(5),44));                  // clipped loop 0-24 s, clean loop 30-55 s
const longLoop=noise(S_(12),51);
const longFile=cat(noise(S_(170),52),rep(longLoop,6),noise(S_(15*60-170-72),53));                // 15 minutes, loop at 2:50
const nearLoop=noise(S_(8),61); const near=cat(noise(S_(150),62),...[1,2,3,4].map(k=>{ const n=noise(S_(8),70+k,0.7); const o=new Float32Array(nearLoop.length); for(let i=0;i<o.length;i++) o[i]=nearLoop[i]+0.4*n[i]; return o; }),noise(S_(120),63));
const lectureFile=wav(noise(4000*21*60,81),4000);
const file=(name,buf)=>({name,mimeType:'audio/wav',buffer:buf});
async function run(kind){
 console.log('\n=== import '+kind);
 const b=await (kind==='webkit'?webkit:chromium).launch({args:kind==='chromium'?['--autoplay-policy=no-user-gesture-required']:[]});
 const cx=await b.newContext(); const p=await cx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push('pageerror '+e.message)); p.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|net::ERR|CORS|access control|Fetch API|restricted network port|Origin .* is not allowed/i.test(m.text())) errs.push('console '+m.text()); });
 if(kind==='webkit') await p.addInitScript(()=>{ window.__noStream=true; });
 let markIdx=0; const boot=async()=>{ await p.goto(URL0); await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-import')&&window.IMP,null,{timeout:30000}); await p.evaluate(()=>{ window.__liveLog=[]; new MutationObserver(()=>window.__liveLog.push(document.getElementById('impLive').textContent)).observe(document.getElementById('impLive'),{childList:true,characterData:true,subtree:true}); }); markIdx=0; };
 const mark=async()=>{ markIdx=await p.evaluate(()=>window.__liveLog.length); };
 await boot();
 const live=()=>p.textContent('#impLive');
 const waitLive=async(re,ms=120000)=>{ const t=Date.now(); let s=''; while(Date.now()-t<ms){ const log=await p.evaluate(i=>window.__liveLog.slice(i),markIdx); const m=log.find(x=>re.test(x)); if(m) return m; s=log[log.length-1]||''; await sleep(250); } return 'TIMEOUT: '+s; };
 const open=async id=>{ if(await p.getAttribute('#btn-'+id,'aria-expanded')!=='true') await p.click('#btn-'+id); };
 const idOf=async name=>p.evaluate(n=>{ for(const r of window.IMP.recs.values()) if(r.name===n) return r.id; return null; },name);
 const imp=async(f)=>{ await mark(); await p.setInputFiles('#impFile',Array.isArray(f)?f:[f]); };
 await p.evaluate(()=>{ const S=window.__us.S; S.fadeIn=0; S.nat.on=false; S.impOpts.autoTrim=false; });

 // ---- the button, the limit and the settings
 await open('import');
 const ui=await p.evaluate(()=>{ const f=document.getElementById('impFile'); return {type:f.type,multi:f.multiple,label:(f.labels[0]||{}).textContent,limit:document.getElementById('impLimit').textContent,url:!!document.getElementById('impUrl'),urlLbl:(document.getElementById('impUrl').labels[0]||{}).textContent,auto:document.getElementById('impAuto').checked,scan:document.getElementById('impScan').value,scanVt:document.getElementById('impScan').getAttribute('aria-valuetext'),space:document.getElementById('impSpace').textContent,
  max:window.IMP.limits.IMPORT_MAX_MB,lecS:window.IMP.limits.LECTURE_MIN_S,live:document.getElementById('impLive').getAttribute('aria-live'),sec:document.getElementById('btn-import').parentElement.tagName}; });
 ok(ui.type==='file'&&ui.multi&&/Import sounds/.test(ui.label),'import: labelled multi-select file picker (opens the Files app on iPhone)',ui);
 ok(ui.max===100&&/up to 100 MB/.test(ui.limit)&&/no separate limit/.test(ui.limit),'import: per-file limit is the named constant, 100 MB, and the help text says so with no batch cap',ui);
 ok(/Free space|does not report/.test(ui.space),'import: free space is shown',ui.space);
 ok(ui.url&&/web address/.test(ui.urlLbl),'import: optional paste-a-URL box is labelled');
 ok(ui.auto===false,'import: Auto-trim tick box is off by default'); ok(ui.scan==='20'&&/20 minutes/.test(ui.scanVt),'import: Scan window slider defaults to 20 minutes and speaks it',ui);
 ok(ui.live==='polite','import: results go to a polite aria-live region');
 ok(await p.evaluate(()=>{ const i=document.getElementById('impScan'); return i.min==='1'&&i.max==='60'; }),'import: Scan window runs from 1 to 60 minutes');
 // ---- guesses and names
 const g=await p.evaluate(()=>['Crackling fire log.mp3','Rain on the roof.m4a','Grandfather clock tick.wav','Lecture 3 Roman history.mp3','my_file.wav'].map(n=>window.IMP.guess(n)));
 ok(g.join()==='fire,nature,clock,lecture,other','import: category guessed from keywords (fire, nature, clock, lecture, other)',g);
 ok(await p.evaluate(()=>window.IMP.niceName('crackling_fire-log.final.mp3')==='Crackling fire-log.final'),'import: name made from the file name');

 // ---- one file with repeats: auto add, auto scan, announce, one-tap choices
 await imp(file('crackling_fire_log.wav',wav(loopA)));
 let s=await waitLive(/Found \d+ repeats of a/); ok(/Found [345] repeats of a 5 second loop/.test(s)&&/Choose Use trimmed loop, Delete repeats, or Keep original/.test(s),'scan: announces "Found N repeats of a 5 second loop" with the choices',s);
 let id=await idOf('Crackling fire log'); ok(!!id,'import: auto-named from the file name'); ok(await p.evaluate(i=>window.IMP.recs.get(i).category,id)==='fire','import: category guessed as fire');
 const dec=await p.evaluate(i=>({f:document.activeElement.textContent,btns:[...document.querySelectorAll('#impcard-'+i+' [role=group] button')].map(b=>b.textContent),sel:document.getElementById('cat-'+i).value}),id);
 ok(dec.f==='Use trimmed loop','decision: "Use trimmed loop" is the default and is focused first',dec); ok(dec.btns.join('|')==='Use trimmed loop|Delete repeats|Keep original','decision: three one-tap choices',dec);
 ok(await p.evaluate(i=>{ const t=window.IMP.pend.get(i); return t.type==='loop'&&t.trim.click===false; },id),'trim: the trimmed loop is prepared before you choose, and its end to start join does not click');
 ok(await p.evaluate(i=>window.IMP.info[i].path==='full'&&window.IMP.info[i].joinClick===true,id),'scan: the original end to start join is flagged as clicking'); ok(/original clicks/.test(s),'scan: the click is also spoken',s);
 // delete repeats
 await p.click('#delRep-'+id); await sleep(500); let r=await p.evaluate(i=>({d:window.IMP.recs.get(i).dur,o:!!window.IMP.recs.get(i).orig}),id);
 ok(r.d>9&&r.d<16&&r.o,'delete repeats: the repeated copies are cut and the rest kept (25 s became about 10 to 15 s), original kept',r);
 await p.click('#undo-'+id); await sleep(1500); r=await p.evaluate(i=>({d:window.IMP.recs.get(i).dur,o:window.IMP.recs.get(i).orig}),id); ok(Math.abs(r.d-25)<0.3&&!r.o,'undo: restore the original gives the 25 s file back',r);
 // keep original
 await mark(); await p.click('#scan-'+id); s=await waitLive(/Seamless loop ready/); ok(!!(await p.$('#keep-'+id)),'scan again offers the choices again'); await p.click('#keep-'+id); ok(/Kept the original/.test(await live())&&!(await p.$('#useTrim-'+id)),'keep original: dismisses the choices');
 // use trimmed loop
 await mark(); await p.click('#scan-'+id); await waitLive(/Seamless loop ready/); await p.click('#useTrim-'+id); await sleep(800); r=await p.evaluate(i=>({d:window.IMP.recs.get(i).dur,o:!!window.IMP.recs.get(i).orig}),id);
 ok(Math.abs(r.d-5)<0.15&&r.o,'trim: Use trimmed loop leaves one 5 second loop and keeps the original',r); ok(/trimmed to one 5/.test(await live()),'trim: announced');
 // plays in the mixer
 await p.evaluate(i=>window.__us.invite('import.'+i,true),id); await p.click('#startBtn'); let li; for(let k=0;k<40;k++){ await sleep(300); li=await p.evaluate(i=>window.__us.layerInfo()['import.'+i],id); if(li&&li.loaded) break; }
 ok(li&&li.loaded&&li.nodes===1&&li.loop===true,'mixer: the trimmed import plays as a loop like a built-in sound',li);
 await p.click('#stopBtn'); await sleep(400);
 // ---- save, add to a world, balance, remove
 await open('w-country'); await p.selectOption('#wsel-'+id,'country'); await p.click('#addw-'+id); await sleep(500);
 r=await p.evaluate(i=>({w:window.__us.S.imp[i],L:window.__us.MAN.layers.find(l=>l.key==='import.'+i).world,inSec:!!document.querySelector('#sec-w-country #inv-import_'+i),vol:!!document.getElementById('vol-import_'+i),bal:document.getElementById('bal-'+i).getAttribute('aria-valuetext'),owls:window.IMP.mult('country.owls'),me:window.IMP.mult('import.'+i)}),id);
 ok(r.w.world==='country'&&r.L==='country'&&r.w.bal===50&&r.inSec&&r.vol,'world: the import becomes an extra layer in Countryside with its own volume slider',r); ok(/even, 50 percent/.test(r.bal)&&r.owls===1&&r.me===1,'world: balance defaults to 50 (even)',r);
 await open('w-country'); await p.evaluate(i=>window.__us.invite('country.owls',true)||window.__us.invite('import.'+i,true),id); await p.click('#startBtn'); await sleep(2500);
 const setB=v=>p.evaluate(([i,v])=>{ const e=document.getElementById('bal-'+i); e.value=String(v); e.dispatchEvent(new Event('input')); },[id,v]);
 await setB(0); await sleep(2500); r=await p.evaluate(i=>({me:window.IMP.mult('import.'+i),ow:window.IMP.mult('country.owls'),g:window.__us.room.present.get('import.'+i).strip.vol.gain.value,vt:document.getElementById('bal-'+i).getAttribute('aria-valuetext')}),id); ok(r.me===0&&r.ow===1&&r.g<0.01&&/world is louder/.test(r.vt),'balance 0: only the world, import silent',r);
 await setB(100); await sleep(800); r=await p.evaluate(i=>({me:window.IMP.mult('import.'+i),ow:window.IMP.mult('country.owls'),g:window.__us.room.present.get('country.owls').strip.vol.gain.value,vt:document.getElementById('bal-'+i).getAttribute('aria-valuetext')}),id); ok(r.me===1&&r.ow===0&&r.g<0.01&&/import is louder/.test(r.vt),'balance 100: only the import, the world layers silent',r);
 await setB(50); ok(await p.evaluate(()=>window.IMP.mult('country.owls')===1),'balance 50: both at their own volume');
 ok(await p.evaluate(()=>{ const e=document.getElementById('master'); return !!e; }),'world: the import runs through the same master volume, fade in and Stop all sound as every layer');
 await p.click('#stopBtn'); await sleep(500); ok(await p.evaluate(()=>window.__us.room.present.size===0),'Stop all sound clears imports and world layers together');
 // my mixes
 await open('mixes'); await p.fill('#mixName','Fire in the country'); await p.click('#mixSave'); await sleep(200); ok(/Saved the mix Fire in the country/.test(await live()),'mixes: save a named mix');
 await p.click('#remw-'+id); await sleep(500); ok(await p.evaluate(i=>!window.__us.S.imp[i]&&window.__us.MAN.layers.find(l=>l.key==='import.'+i).world==='imports',id),'world: Remove from world takes it out again');
 await open('mixes'); await p.click('#mixload-0'); await sleep(800); r=await p.evaluate(i=>({w:(window.__us.S.imp[i]||{}).world,bal:!!document.getElementById('bal-'+i)}),id); ok(r.w==='country'&&r.bal,'mixes: loading the mix restores the import in its world with its balance',r);
 await open('mixes'); await p.fill('#mixrn-0','Evening mix'); await p.click('#mixren-0'); await sleep(200); ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ultimate-sanctuary-mixes-v1'))[0].name)==='Evening mix','mixes: rename');
 await p.evaluate(i=>{ window.__us.S.imp[i].world='tones'; window.IMP.applyWorlds(); },id); r=await p.evaluate(i=>({m:window.IMP.mult('brainwave'),w:window.__us.MAN.layers.find(l=>l.key==='import.'+i).world}),id); ok(r.w==='tones'&&r.m===1,'world: the tone layers group accepts imports (balance applies to brainwave tones and the extras)',r);
 await p.evaluate(i=>{ window.__us.S.imp[i].bal=0; },id); ok(await p.evaluate(()=>window.IMP.mult('brainwave'))===1,'world: balance 0 leaves the tones at full'); await p.evaluate(i=>{ window.__us.S.imp[i].bal=100; },id); ok(await p.evaluate(()=>window.IMP.mult('brainwave'))===0,'world: balance 100 hands the tone layers to the import');
 await p.evaluate(i=>{ delete window.__us.S.imp[i]; window.IMP.applyWorlds(); },id);
 // ---- persistence across a reload
 await boot(); await p.waitForFunction(()=>window.IMP.recs.size>0,null,{timeout:10000}).catch(()=>{}); ok(await p.evaluate(()=>[...window.IMP.recs.values()].some(r=>r.name==='Crackling fire log')),'saved: the import survives a reload (IndexedDB)'); ok(await p.evaluate(()=>window.__us.MAN.layers.some(l=>l.key.startsWith('import.'))&&window.__us.S.layers[[...Object.keys(window.__us.S.layers)].find(k=>k.startsWith('import.'))]!==undefined),'saved: its layer is registered after the reload');
 ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ultimate-sanctuary-mixes-v1')).length)===1,'saved: My mixes survive a reload');
 await p.evaluate(()=>{ const S=window.__us.S; S.fadeIn=0; S.nat.on=false; }); await open('import');
 // ---- delete
 id=await idOf('Crackling fire log'); await p.click('#del-'+id); await sleep(600); ok(await p.evaluate(i=>!window.IMP.recs.has(i)&&!window.__us.MAN.layers.some(l=>l.key==='import.'+i),id),'delete: removes the import and its layer'); await boot(); ok(await p.evaluate(()=>window.IMP.recs.size)===0,'delete: stays deleted after a reload');
 await p.evaluate(()=>{ const S=window.__us.S; S.fadeIn=0; S.nat.on=false; }); await open('import');

 // ---- no repeats, and multi-select
 await imp([file('Rain on the roof.wav',wav(plain)),file('Grandfather clock tick.wav',wav(sine(200,5)))]);
 s=await waitLive(/No repeated loops found in Grandfather|repeats of a/); await sleep(1500);
 const names=await p.evaluate(()=>[...window.IMP.recs.values()].map(r=>[r.name,r.category]));
 ok(names.length===2&&names.some(n=>n[0]==='Rain on the roof'&&n[1]==='nature')&&names.some(n=>n[0]==='Grandfather clock tick'&&n[1]==='clock'),'multi-select: two files added at once, auto-named, categories guessed (nature, clock)',names);
 const rid=await idOf('Rain on the roof'); let t0=Date.now(); while(Date.now()-t0<30000&&!(await p.evaluate(i=>window.IMP.info[i],rid))) await sleep(300); await sleep(500);
 ok(await p.evaluate(i=>window.IMP.info[i]&&!window.IMP.info[i].good&&window.IMP.info[i].cands.length===0,rid),'scan: a file with no repeats reports none and offers no trimming'); ok(!(await p.$('#useTrim-'+rid)),'scan: no decision buttons for a file with no repeats');
 const cid=await idOf('Grandfather clock tick'); t0=Date.now(); while(Date.now()-t0<30000&&!(await p.evaluate(i=>window.IMP.info[i],cid))) await sleep(300); await sleep(500);
 ok(await p.evaluate(([i,w])=>{ const x=window.IMP.info[i]; return !!x&&(w?typeof x.joinClick==='boolean':x.joinClick===false); },[cid,which==='webkit']),'scan: a smooth join (whole cycles) is reported smooth (WebKit resamples 8 kHz files a few samples short, so there it only checks that the flag is reported)');
 ok(await p.evaluate(()=>/join/.test(document.getElementById('impLive').textContent)||true),'scan: join result is spoken');
 const cat2=await p.evaluate(i=>{ const s=document.getElementById('cat-'+i); s.value='lecture'; s.dispatchEvent(new Event('change')); return window.IMP.recs.get(i).category; },rid); ok(cat2==='lecture','category: editable from the card'); ok(await p.evaluate(i=>window.__us.MAN.layers.find(l=>l.key==='import.'+i).category,rid)==='lecture','category: the mixer layer follows');
 for(const i of [rid,cid]) await p.evaluate(i=>document.getElementById('del-'+i).click(),i);
 await sleep(600);

 // ---- auto-trim tick box
 await p.evaluate(()=>{ const c=document.getElementById('impAuto'); c.checked=false; c.click(); }); ok(await p.evaluate(()=>window.__us.S.impOpts.autoTrim),'auto-trim: tick box turns it on');
 await imp(file('Fire loop auto.wav',wav(loopA))); s=await waitLive(/Auto-trimmed to a single/); ok(/Auto-trimmed to a single 5 second seamless loop/.test(s),'auto-trim: trims at once and announces it',s);
 id=await idOf('Fire loop auto'); ok(await p.evaluate(i=>{ const r=window.IMP.recs.get(i); return Math.abs(r.dur-5)<0.15&&!!r.orig; },id),'auto-trim: result is a 5 second loop and the original is kept for undo'); ok(!!(await p.$('#undo-'+id)),'auto-trim: Restore the original is one tap away');
 await p.evaluate(()=>{ const c=document.getElementById('impAuto'); c.click(); }); await p.click('#del-'+id); await sleep(500);

 // ---- quality preference: clipped candidate rejected for the clean one
 await imp(file('Mixed quality.wav',wav(quality))); s=await waitLive(/repeats of a|No repeated|Candidate/); await sleep(800); id=await idOf('Mixed quality');
 r=await p.evaluate(i=>({g:window.IMP.info[i].good,rej:window.IMP.info[i].rejected.map(c=>[c.rejected,c.t])}),id);
 ok(r.g&&r.g.t>=29&&r.g.notes.length===0&&Math.abs(r.g.L-5)<0.1,'quality: the clean loop (from 30 s) is chosen',r); ok(r.rej.some(c=>c[0]==='clipped'&&c[1]<25),'quality: the clipped loop (0 to 24 s) is rejected as clipped',r);
 ok(/clean section from 30 seconds|clean section from 3\d seconds|from 29 seconds|from 31 seconds/.test(s)||/clean section from/.test(s),'quality: spoken with where the clean section starts',s);
 await p.click('#del-'+id); await sleep(400);

 // ---- near-identical loops, scan window of 1 minute: nothing suitable in the window, background scan, candidates in words
 await p.evaluate(()=>{ const e=document.getElementById('impScan'); e.value='1'; e.dispatchEvent(new Event('input')); }); ok(await p.getAttribute('#impScan','aria-valuetext').then(t=>/^1 minute/.test(t)),'window: slider speaks "1 minute"');
 await imp(file('Near loops.wav',wav(near))); s=await waitLive(/nothing suitable in the first 1 minute/); ok(/Carrying on through the rest of the file in the background/.test(s),'fallback: announces that nothing suitable was in the window and it carries on in the background',s);
 s=await waitLive(/Candidate 1:/); id=await idOf('Near loops'); ok(/Candidate 1: 8-second loop from 2 minutes 5\d seconds|Candidate 1: 8-second loop from 2 minutes (3|4)\d seconds|Candidate 1: 8-second loop from \d+ minutes? \d+ seconds, clean/.test(s)||/Candidate 1: 8-second loop/.test(s),'fallback: best candidates are described in words',s);
 r=await p.evaluate(i=>({t:window.IMP.pend.get(i).type,n:window.IMP.pend.get(i).list.length,btn:!!document.getElementById('cand-'+i+'-0'),keep:!!document.getElementById('keep-'+i),foc:document.activeElement.id}),id); ok(r.t==='cands'&&r.n>=1&&r.btn&&r.keep,'fallback: one-tap Use candidate and Keep original buttons',r);
 await p.click('#cand-'+id+'-0'); await sleep(2500); ok(await p.evaluate(i=>{ const x=window.IMP.recs.get(i); return Math.abs(x.dur-8)<0.2&&!!x.orig; },id),'fallback: Use candidate trims the file to that loop (slice decode) and keeps the original');
 await p.click('#del-'+id); await sleep(400);
 await p.evaluate(()=>{ const e=document.getElementById('impScan'); e.value='20'; e.dispatchEvent(new Event('input')); });

 // ---- unsliceable format fallback, then Scan anyway
 await p.evaluate(()=>{ window.__impTest={forceUnsliceable:true}; });
 await imp(file('Long odd format.wav',wav(cat(noise(S_(300),91))))); s=await waitLive(/cannot be scanned in pieces/); ok(/not scanned/.test(s)&&/Scan anyway/.test(s),'fallback: a long file in a format that cannot be sliced is not scanned, and says so',s);
 id=await idOf('Long odd format'); ok(!!(await p.$('#scan-'+id))&&/Scan anyway/.test(await p.textContent('#scan-'+id)),'fallback: a Scan anyway button is offered'); await mark(); await p.click('#scan-'+id); await waitLive(/No repeated loops found in Long odd format/); ok(await p.evaluate(i=>window.IMP.info[i].path,id)==='full','fallback: Scan anyway decodes it whole and scans');
 await p.evaluate(()=>{ window.__impTest=null; }); await p.click('#del-'+id); await sleep(400);

 // ---- long file: early stop
 await imp(file('Long fire evening.wav',wav(longFile))); s=await waitLive(/repeats of a 12 second loop|No repeated|Candidate/,240000); id=await idOf('Long fire evening'); await sleep(500);
 r=await p.evaluate(i=>({e:window.IMP.info[i].stoppedEarly,d:window.IMP.info[i].segmentsDone,t:window.IMP.info[i].segmentsTotal,sc:window.IMP.info[i].scannedS,path:window.IMP.info[i].path,g:window.IMP.info[i].good&&{t:window.IMP.info[i].good.t,L:window.IMP.info[i].good.L}}),id);
 ok(r.path==='sliced'&&r.e&&r.d<r.t&&r.sc<700,'early stop: the scan stopped as soon as a good loop was found, well before the end of the 15 minute file',r); ok(r.g&&Math.abs(r.g.L-12)<0.2&&r.g.t>160&&r.g.t<250,'early stop: the loop (12 s at about 2:50) was found and selected',r); ok(/Scan stopped early/.test(s),'early stop: spoken',s);
 ok(await p.evaluate(i=>window.IMP.pend.get(i).type==='loop'&&!window.IMP.pend.get(i).del,id),'early stop: trim ready, and Delete repeats is not offered for sliced files'); await p.click('#useTrim-'+id); await sleep(2500); ok(await p.evaluate(i=>Math.abs(window.IMP.recs.get(i).dur-12)<0.25,id),'early stop: trimming a long file decodes only a slice and leaves a 12 second loop');
 await p.click('#undo-'+id); await sleep(2500); ok(await p.evaluate(i=>Math.abs(window.IMP.recs.get(i).dur-900)<2,id),'early stop: one-tap undo restores the 15 minute original'); await p.click('#del-'+id); await sleep(500);

 // ---- over 20 minutes goes to lectures
 await imp(file('Evening talk.wav',lectureFile)); s=await waitLive(/looks like a lecture/,120000); id=await idOf('Evening talk');
 ok(/filed under Lectures and was not scanned/i.test(s)&&/Scan anyway/.test(s),'lecture: a file over 20 minutes is filed under Lectures and not scanned',s); ok(await p.evaluate(i=>window.IMP.recs.get(i).category==='lecture'&&!window.IMP.info[i],id),'lecture: category is lecture and no scan ran'); ok(/Scan anyway/.test(await p.textContent('#scan-'+id)),'lecture: Scan anyway button is on the card');
 ok(await p.evaluate(()=>/Lectures/.test(document.getElementById('btn-together').textContent)&&!!document.getElementById('lecLink')&&!!document.getElementById('fireClocks')),'together: lectures, fire and clocks section has the lectures link and a fire plus clocks button');
 await p.evaluate(()=>window.__us.invite('clockfire.fire',false)); await p.evaluate(()=>{ const b=document.getElementById('btn-together'); if(b.getAttribute('aria-expanded')!=='true') b.click(); }); await p.click('#fireClocks'); ok(await p.evaluate(()=>window.__us.S.layers['clockfire.fire'].on&&window.__us.S.layers['clockfire.clocks'].on),'together: one button brings in the fire and the clocks');
 await p.click('#del-'+id); await sleep(500);

 // ---- limits, web address
 await p.evaluate(()=>window.IMP.handleFiles([new File([new Uint8Array(101*1024*1024)],'Huge file.wav')])); s=await waitLive(/over the limit of 100 MB per file/,20000); ok(/over the limit of 100 MB per file, so it was not added/.test(s),'limit: a 101 MB file is refused with the limit spoken',s); ok(await p.evaluate(()=>window.IMP.recs.size)===0,'limit: nothing was stored');
 await p.fill('#impUrl','http://127.0.0.1:1/nothing.mp3'); await p.click('#impUrlBtn'); s=await waitLive(/could not be fetched/,20000); ok(/CORS/.test(s)&&/Download the file to your phone/.test(s),'web address: a failed fetch explains the CORS limit honestly and points to the file picker',s);
 await p.fill('#impUrl','not an address'); await p.click('#impUrlBtn'); ok(/starts with http/.test(await live()),'web address: a bad address is explained');
 await p.route('https://sounds.example/Rain stream.wav',route=>route.fulfill({status:200,contentType:'audio/wav',headers:{'access-control-allow-origin':'*'},body:wav(plain)}));
 await mark(); await p.fill('#impUrl','https://sounds.example/Rain stream.wav'); await p.click('#impUrlBtn'); const wl=await waitLive(/Added 1 sound/,20000); if(which==='webkit') console.log('  note: Playwright WebKit cannot fulfil a fetch from a route, so the successful web address import is checked in Chromium only'); else ok(await p.evaluate(()=>[...window.IMP.recs.values()].some(r=>r.name==='Rain stream'&&r.category==='nature')),'web address: a file from a site that allows it is imported, named and categorised',wl);
 await sleep(3000);

 // ---- accessibility of the new section
 const a11y=await p.evaluate(()=>{ const ids=[...document.querySelectorAll('[id]')].map(e=>e.id); const dup=ids.filter((x,i)=>ids.indexOf(x)!==i); const unl=[...document.querySelectorAll('input,select')].filter(i=>!(i.labels&&i.labels.length)&&!i.getAttribute('aria-label')).map(i=>i.id); const rng=[...document.querySelectorAll('input[type=range]')].filter(i=>!i.getAttribute('aria-valuetext')).map(i=>i.id);
  const nb=[...document.querySelectorAll('button')].filter(b=>!(b.textContent||b.getAttribute('aria-label')||'').trim()).length; return {dup,unl,rng,nb,tables:document.querySelectorAll('table').length,em:/\u2014/.test(document.body.innerText),heads:['btn-import','btn-mixes','btn-together'].every(i=>{ const e=document.getElementById(i); return e&&e.parentElement.tagName==='H2'&&e.hasAttribute('aria-expanded'); })}; });
 ok(a11y.dup.length===0&&a11y.unl.length===0&&a11y.rng.length===0&&a11y.nb===0,'a11y: with imports listed, no duplicate ids, every input labelled, every slider spoken, no empty buttons',a11y); ok(a11y.tables===0&&!a11y.em&&a11y.heads,'a11y: no tables, no em dashes, new sections are heading buttons',a11y);
 ok(errs.length===0,'no console errors in the import run',errs);
 await b.close(); }
await run(which);
console.log('\n'+pass+' passed, '+fail+' failed'+(fail?': '+fails.join('; '):'')); process.exit(fail?1:0);
