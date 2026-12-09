// The Anchorage sound world (apps/ultimate-sanctuary, world id anchorage).
// Serve the folder first (python3 -m http.server 8977), then: node tests/anchorage.spec.mjs [chromium] [url]
// Headless Chromium plays the real files. It cannot hear them: levels and joins are measured, nothing is judged by ear.
import { chromium } from '/workspace/pretty-chess-app/node_modules/playwright/index.mjs';
const URL0=process.argv[3]||'http://127.0.0.1:8977/apps/ultimate-sanctuary/';
let pass=0, fail=0; const fails=[];
function ok(c,name,extra){ if(c){ pass++; console.log('  ok  '+name); } else { fail++; fails.push(name); console.log('  FAIL '+name+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,500):'')); } }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const p=await (await b.newContext()).newPage(); const errs=[];
p.on('pageerror',e=>errs.push('pageerror '+e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('console '+m.text()); });
await p.goto(URL0); await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-doctors'),null,{timeout:30000});
// ---- manifest and credits ----
const info=await p.evaluate(async()=>{ const M=window.__us.MAN, w=M.worlds.find(x=>x.id==='anchorage'), L=M.layers.filter(l=>l.world==='anchorage');
 const files=[...new Set(L.flatMap(l=>l.files.map(f=>f.f)))]; const miss=[], badSize=[];
 for(const f of files){ const r=await fetch('packs/anchorage/'+f); if(!r.ok){ miss.push(f); continue; } const n=(await r.arrayBuffer()).byteLength; const m=L.flatMap(l=>l.files).find(x=>x.f===f); if(n!==m.bytes) badSize.push([f,n,m.bytes]); }
 return {w,layers:L.map(l=>({key:l.key,type:l.type,n:l.files.length,vol:l.vol,credits:l.credits.length,order:l.files.map(f=>f.f)})),miss,badSize,nfiles:files.length,credits:L.flatMap(l=>l.credits),
  on:L.map(l=>window.__us.S.layers[l.key].on),btn:!!document.getElementById('btn-w-anchorage'),sl:(()=>{ const s=document.getElementById('xf-anchorage_night'); return s?{min:s.min,max:s.max,vt:s.getAttribute('aria-valuetext'),lab:(s.labels[0]||{}).textContent}:null; })()}; });
ok(info.w&&info.w.name==='The Anchorage'&&info.btn,'the Anchorage world has its own section button',info.w);
const night=info.layers.find(l=>l.key==='anchorage.night');
ok(night&&night.type==='sequence'&&night.n===11&&night.order.join()===Array.from({length:11},(_,i)=>'seq_'+String(i+1).padStart(2,'0')+'.mp3').join(),'the overnight sequence has 11 sections in order',night);
ok(['anchorage.shuffle','anchorage.ropes','anchorage.cicadas','anchorage.underway','anchorage.harbour'].every(k=>info.layers.some(l=>l.key===k)),'the shuffled version and four optional extras exist',info.layers.map(l=>l.key));
ok(info.on.every(x=>!x),'nothing in the Anchorage is invited by default',info.on);
ok(info.miss.length===0&&info.badSize.length===0,'all '+info.nfiles+' Anchorage files are served at the size in the manifest',{miss:info.miss,badSize:info.badSize});
ok(info.credits.every(c=>c.author&&c.url&&c.licence&&c.licenceUrl&&c.title),'every credit has title, author, link and licence');
const by=info.credits.filter(c=>/Attribution/.test(c.licence)); const names=new Set(by.map(c=>c.author));
ok(by.length>0&&[...names].some(a=>/Kevin Luce/.test(a)&&/www\.freesound\.org/.test(a))&&by.some(c=>c.url==='http://www.freesound.org/people/klankbeeld/'),'CC BY credits use the uploaders\' requested wording',[...names]);
ok(info.sl&&info.sl.min==='4'&&info.sl.max==='40'&&/seconds/.test(info.sl.vt||'')&&/Crossfade/.test(info.sl.lab||''),'the crossfade slider is labelled and has a spoken value',info.sl);
// ---- playback: the sequence, then its join ----
await p.evaluate(()=>{ const S=window.__us.S; S.doctors.cap=12; S.doctors.turns=false; S.fadeIn=0; S.nat.on=false; for(const k in S.layers) S.layers[k].on=false; S.bw.on=false; });
await p.click('#startBtn'); await sleep(500);
await p.evaluate(()=>window.__us.invite('anchorage.night',true));
let li=null; for(let i=0;i<60;i++){ await sleep(500); li=await p.evaluate(()=>window.__us.layerInfo()['anchorage.night']); if(li&&(li.failed||li.segs>0)) break; }
ok(li&&li.loaded&&!li.failed&&li.segs>=1,'the sequence loads and its first section is playing',li);
const meter=ms=>p.evaluate(async ms=>{ const u=window.__us, c=u.ctx, e=u.engine; if(!window.__an){ const sp=c.createChannelSplitter(2), a=c.createAnalyser(), bb=c.createAnalyser(); a.fftSize=bb.fftSize=2048; e.output.connect(sp); sp.connect(a,0); sp.connect(bb,1); window.__an=[a,bb]; }
 const [a,bb]=window.__an, x=new Float32Array(2048), y=new Float32Array(2048); let s=0,n=0,pk=0; const t0=Date.now();
 while(Date.now()-t0<ms){ a.getFloatTimeDomainData(x); bb.getFloatTimeDomainData(y); for(let i=0;i<2048;i++){ s+=x[i]*x[i]+y[i]*y[i]; pk=Math.max(pk,Math.abs(x[i]),Math.abs(y[i])); } n+=4096; await new Promise(r=>setTimeout(r,50)); }
 return {db:Math.round(10*Math.log10(s/n+1e-12)*10)/10,pk:Math.round(pk*1000)/1000,t:c.currentTime}; },ms);
await sleep(9000); const m0=await meter(1500); ok(m0.db>-60&&m0.pk<0.95,'sound reaches the output below the safety ceiling',m0);
// the join to section two is due about 115 seconds after the start; sample the level every second across it
const levels=[]; let end=false; for(let i=0;i<150&&!end;i++){ const m=await meter(900); levels.push([Math.round(m.t),m.db]); if(m.t>140) end=true; await sleep(100); }
li=await p.evaluate(()=>window.__us.layerInfo()['anchorage.night']);
ok(li.segs>=2,'the second section was scheduled before the first ended',li);
const lv=levels.filter(x=>x[0]>=22); const dbs=lv.map(x=>x[1]); console.log('  levels by second:',lv.map(x=>x[0]+':'+x[1]).join(' ')); const steps=dbs.slice(1).map((v,i)=>Math.abs(v-dbs[i]));
ok(Math.min(...dbs)>-60,'no silent gap while the first join passes',lv);
ok(Math.max(...steps)<6,'no sudden jump in level across the first join (largest step '+Math.max(...steps).toFixed(1)+' dB)',lv);
// crossfade slider changes the stored setting
await p.evaluate(()=>{ const s=document.getElementById('xf-anchorage_night'); s.value='10'; s.dispatchEvent(new Event('input')); });
ok(await p.evaluate(()=>window.__us.S.layers['anchorage.night'].xfade)===10,'moving the crossfade slider changes the setting');
// ---- the shuffled version and the four extras load and play ----
await p.evaluate(()=>{ const u=window.__us; u.invite('anchorage.night',false); ['anchorage.shuffle','anchorage.ropes','anchorage.cicadas','anchorage.underway','anchorage.harbour'].forEach(k=>u.invite(k,true)); });
let all=null; const ks=['anchorage.shuffle','anchorage.ropes','anchorage.cicadas','anchorage.underway','anchorage.harbour'];
for(let i=0;i<80;i++){ await sleep(500); all=await p.evaluate(()=>{ for(const d of window.__us.room.present.values()) if(d.player.now&&!d.player.count) d.player.now(); return window.__us.layerInfo(); }); if(ks.every(k=>all[k]&&(all[k].failed||(all[k].chunks>0)))) break; }
ok(ks.every(k=>all[k]&&all[k].loaded&&!all[k].failed&&all[k].chunks>0),'the shuffled version and the extras all load and play',ks.map(k=>all[k]));
const m2=await meter(2000); ok(m2.db>-60&&m2.pk<0.95,'all five together stay below the safety ceiling',m2);
ok(errs.length===0,'no console errors',errs);
await b.close(); console.log('\n'+pass+' passed, '+fail+' failed'+(fail?': '+fails.join('; '):'')); process.exit(fail?1:0);
