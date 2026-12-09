// Ultimate Sanctuary browser tests.  node tests/browser.test.mjs <chromium|webkit|all> [url]
import { chromium, webkit } from '/workspace/pretty-chess-app/node_modules/playwright/index.mjs';
const which=process.argv[2]||'all', URL0=process.argv[3]||'http://127.0.0.1:8977/apps/ultimate-sanctuary/';
let pass=0, fail=0; const fails=[];
function ok(c,name,extra){ if(c){ pass++; console.log('  ok  '+name); } else { fail++; fails.push(name); console.log('  FAIL '+name+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,400):'')); } }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function meter(p,ms){ return p.evaluate(async ms=>{ const u=window.__us, c=u.ctx, e=u.engine; if(!window.__an){ const sp=c.createChannelSplitter(2), a=c.createAnalyser(), b=c.createAnalyser(); a.fftSize=b.fftSize=2048; e.output.connect(sp); sp.connect(a,0); sp.connect(b,1); window.__an=[a,b]; }
  const [a,b]=window.__an, x=new Float32Array(2048), y=new Float32Array(2048); let sl=0,sr=0,sd=0,n=0,pk=0; const t0=Date.now();
  while(Date.now()-t0<ms){ a.getFloatTimeDomainData(x); b.getFloatTimeDomainData(y); for(let i=0;i<2048;i++){ sl+=x[i]*x[i]; sr+=y[i]*y[i]; sd+=(x[i]-y[i])**2; pk=Math.max(pk,Math.abs(x[i]),Math.abs(y[i])); } n+=2048; await new Promise(r=>setTimeout(r,50)); }
  const db=v=>Math.round(10*Math.log10(v/n+1e-12)*10)/10; return {l:db(sl),r:db(sr),diff:db(sd),pk:Math.round(pk*1000)/1000}; },ms); }
async function run(kind){
 console.log('\n=== '+kind+' '+URL0);
 const b=await (kind==='webkit'?webkit:chromium).launch({args:kind==='chromium'?['--autoplay-policy=no-user-gesture-required']:[]});
 const cx=await b.newContext(); const p=await cx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push('pageerror '+e.message)); p.on('console',m=>{ const t=m.text(); if(m.type()==='error') errs.push('console '+t); });
 if(kind==='webkit') await p.addInitScript(()=>{ window.__noStream=true; });
 await p.goto(URL0); await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-doctors'),null,{timeout:30000});
 const st=await p.textContent('#status'); ok(/Cross-disciplinary Sanctuary version 3/.test(st),'announces Cross-disciplinary Sanctuary version 3',st);
 // structure and accessibility
 const a11y=await p.evaluate(()=>{ const ids=[...document.querySelectorAll('[id]')].map(e=>e.id); const dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
  const unl=[...document.querySelectorAll('input,select')].filter(i=>!(i.labels&&i.labels.length)&&!i.getAttribute('aria-label')).map(i=>i.id);
  const rng=[...document.querySelectorAll('input[type=range]')].filter(i=>!i.getAttribute('aria-valuetext')).map(i=>i.id);
  const h2=[...document.querySelectorAll('h2')].map(h=>h.textContent); const btn=[...document.querySelectorAll('h2>button')].filter(b=>b.hasAttribute('aria-expanded')&&b.getAttribute('aria-controls')).length;
  const h1=document.querySelectorAll('h1').length; return {dup,unl,rng,h2,btn,h1,ranges:document.querySelectorAll('input[type=range]').length}; });
 ok(a11y.dup.length===0,'no duplicate ids',a11y.dup); ok(a11y.unl.length===0,'every control has a label',a11y.unl); ok(a11y.rng.length===0,'every slider has an accessible value ('+a11y.ranges+' sliders)',a11y.rng);
 ok(a11y.h1===1,'one h1'); for(const w of ['Clock and Fire','London','Countryside','Ocean and Underwater','River and Water Cycle','Primordial','The doctors','Brainwave tones','Hypnotic modules']) ok(a11y.h2.includes(w),'heading for '+w);
 ok(a11y.btn===a11y.h2.length,'every section heading is a real button with aria-expanded and aria-controls',a11y);
 const exp0=await p.getAttribute('#btn-w-london','aria-expanded'); await p.click('#btn-w-london'); const exp1=await p.getAttribute('#btn-w-london','aria-expanded'); const vis=await p.isVisible('#inv-london_night');
 ok(exp0==='false'&&exp1==='true'&&vis,'London section opens with aria-expanded true'); await p.click('#btn-w-london'); ok(await p.getAttribute('#btn-w-london','aria-expanded')==='false'&&!(await p.isVisible('#inv-london_night')),'and closes again');
 // every world: invite every doctor, check each one loads and plays
 const worlds=await p.evaluate(()=>window.__us.MAN.worlds.map(w=>w.id));
 await p.evaluate(()=>{ const S=window.__us.S; S.doctors.cap=12; S.doctors.turns=false; S.fadeIn=0; S.nat.on=false; for(const k in S.layers) S.layers[k].on=false; S.bw.on=false; });
 await p.click('#startBtn'); await sleep(500);
 for(const w of worlds){
  const all=await p.evaluate(w=>window.__us.MAN.layers.filter(l=>l.world===w).map(l=>l.key),w);
  for(let bi=0;bi<all.length;bi+=12){ const keys=all.slice(bi,bi+12); const tag=w+(all.length>12?' (part '+(bi/12+1)+')':'');
  await p.evaluate(ks=>{ const u=window.__us; for(const k in u.S.layers) if(u.S.layers[k].on) u.invite(k,false); ks.forEach(k=>u.invite(k,true)); },keys);
  let info=null; for(let i=0;i<60;i++){ await sleep(500); info=await p.evaluate(()=>window.__us.layerInfo()); if(keys.every(k=>info[k]&&(info[k].loaded||info[k].failed))) break; }
  await p.evaluate(()=>{ for(const d of window.__us.room.present.values()) if(d.player.now) d.player.now(); });
  const playingNow=x=>x&&(('chunks' in x)?x.chunks>0:('count' in x)?(x.count>0||x.ready):('segs' in x)?x.segs>0:x.nodes>0);
  for(let i=0;i<80;i++){ await sleep(500); info=await p.evaluate(()=>{ for(const d of window.__us.room.present.values()) if(d.player.now&&!d.player.count) d.player.now(); return window.__us.layerInfo(); }); if(keys.every(k=>playingNow(info[k])||(info[k]&&info[k].failed))) break; }
  const bad=keys.filter(k=>!info[k]||info[k].failed||!info[k].loaded); ok(bad.length===0,tag+': all '+keys.length+' doctors loaded',bad);
  const silent=keys.filter(k=>{ const x=info[k]; return x&&!(('chunks' in x)?x.chunks>0:('count' in x)?(x.count>0||x.ready):('segs' in x)?x.segs>0:x.nodes>0); }); ok(silent.length===0,tag+': every doctor is playing (beds, events, clocks, synths)',{silent,info:silent.map(k=>info[k])});
  const m=await meter(p,1500); ok(m.l>-60&&m.pk<0.95,tag+': sound reaches the output and stays below the safety ceiling',m);
  ok(errs.length===0,tag+': no console errors so far',errs); }
 }
 // single-doctor levels for the synthesised and some recorded doctors
 const lv={};
 for(const k of ['clockfire.drone','primordial.ancientwind','primordial.rumble','primordial.sea','clockfire.fire','ocean.deep','primordial.volcano']){ await p.evaluate(k=>{ const u=window.__us; for(const x of invitedKeysAll()) u.invite(x,false); u.invite(k,true); function invitedKeysAll(){ return Object.keys(u.S.layers).filter(z=>u.S.layers[z].on).concat(u.S.bw.on?['brainwave']:[]); } },k); await sleep(7000); lv[k]=(await meter(p,2000)).l; }
 console.log('  levels (dBFS, single doctor at its default volume):',JSON.stringify(lv)); ok(Object.values(lv).every(v=>v>-58&&v<-8),'single-doctor levels are in a sensible range',lv);
 // doctors: cap, waiting, swap, ask to leave, turns
 await p.evaluate(()=>{ const u=window.__us; for(const k in u.S.layers) if(u.S.layers[k].on) u.invite(k,false); u.S.doctors.cap=3; u.S.doctors.full='swap'; u.S.doctors.turns=true; u.S.doctors.turnMin=15; });
 await sleep(1200);
 await p.evaluate(()=>{ const u=window.__us; ['river.stream','river.rain','river.brook','river.cave','river.wind'].forEach(k=>u.invite(k,true)); });
 let r=await p.evaluate(()=>({present:[...window.__us.room.present.keys()],waiting:window.__us.waiting()}));
 ok(r.present.length===3&&r.waiting.length===2,'cap of 3: three doctors in the room, two waiting',r);
 ok(r.present.includes('river.wind'),'with "swap", the newest doctor comes in',r);
 await p.click('#btn-doctors').catch(()=>{}); if(await p.getAttribute('#btn-doctors','aria-expanded')!=='true') await p.click('#btn-doctors');
 await p.click('#btn-w-river'); await p.click('#ask-river_wind'); await sleep(300);
 r=await p.evaluate(()=>({present:[...window.__us.room.present.keys()],waiting:window.__us.waiting(),on:window.__us.S.layers['river.wind'].on,leaving:[...window.__us.room.leaving.keys()]}));
 ok(!r.present.includes('river.wind')&&!r.on&&r.leaving.includes('river.wind'),'Ask to leave button: the doctor fades out and is no longer invited',r);
 ok(r.present.length===3&&r.waiting.length===1,'a waiting doctor takes the free place',r);
 const st2=await p.textContent('#status'); ok(/leaves the room/.test(st2),'ask to leave is announced',st2);
 await sleep(9500); const pres=await p.evaluate(()=>window.__us.room.leaving.has('river.wind')); ok(!pres,'the doctor who left is gone after the fade');
 r=await p.evaluate(()=>{ const u=window.__us; const before=[...u.room.present.keys()]; u.room.lastTurn=Date.now()-3600e3; u.turnTaking(); return {before,after:[...u.room.present.keys()],waiting:u.waiting()}; });
 ok(r.after.length===3&&r.after.join()!==r.before.join(),'taking turns: one doctor steps out and a waiting one comes in',r);
 await p.evaluate(()=>{ window.__us.S.doctors.full='wait'; window.__us.invite('river.hail',true); }); r=await p.evaluate(()=>({present:[...window.__us.room.present.keys()],waiting:window.__us.waiting()}));
 ok(!r.present.includes('river.hail')&&r.waiting.includes('river.hail'),'with "wait", a newcomer waits when the room is full',r);
 await p.fill('#cap','5').catch(()=>{}); await p.evaluate(()=>{ const i=document.getElementById('cap'); i.value='5'; i.dispatchEvent(new Event('input')); }); r=await p.evaluate(()=>({present:[...window.__us.room.present.keys()],waiting:window.__us.waiting()}));
 ok(r.present.length===5,'raising the cap with the slider lets waiting doctors in',r);
 const vt=await p.getAttribute('#cap','aria-valuetext'); ok(vt==='5 doctors','cap slider speaks "5 doctors"',vt);
 // limiter
 r=await p.evaluate(()=>{ const d=[...window.__us.room.present.values()][0]; return {lim:d.strip.lim.gain.value,byp:d.strip.byp.gain.value}; }); ok(r.lim>0&&r.byp===0,'gentle limiter is in the path by default',r);
 await p.click('#limiter'); await sleep(1500); r=await p.evaluate(()=>{ const d=[...window.__us.room.present.values()][0]; return {lim:d.strip.lim.gain.value,byp:d.strip.byp.gain.value}; }); ok(r.lim<0.05&&r.byp>0.95,'limiter switch bypasses it',r); await p.click('#limiter');
 // hypnotic modules
 await p.click('#btn-hypnotic'); let h=await p.evaluate(()=>window.__us.engine.hypState()); ok(h.gRL>0.05&&h.xA>0.05&&h.lpDepth>100&&h.lpF<8000,'crossfeed and filter drift are on by default, at low intensity',h);
 ok(h.gRL<=0.08,'crossfeed default is gentle (at most 13 percent borrowed)',h);
 await p.click('#xOn'); await sleep(2500); h=await p.evaluate(()=>window.__us.engine.hypState()); ok(h.gRL<0.005&&h.xA<0.005&&h.gLL>0.99,'crossfeed switch turns it off',h);
 await p.click('#fOn'); await sleep(2500); h=await p.evaluate(()=>window.__us.engine.hypState()); ok(h.lpF>19000&&h.lpDepth<15,'filter drift switch turns it off',h);
 await p.click('#fOn'); await p.selectOption('#fStyle','band'); await sleep(2500); h=await p.evaluate(()=>window.__us.engine.hypState()); ok(h.pkGain>1&&h.lpF>19000,'band sweep style',h);
 await p.click('#bOn'); await sleep(2500); h=await p.evaluate(()=>window.__us.engine.hypState()); ok(h.breath>0.01,'breathing switch turns it on',h);
 await p.click('#bOn'); await p.click('#xOn'); await p.selectOption('#fStyle','lowpass');
 // mono / stereo
 await p.evaluate(()=>{ const u=window.__us; u.S.doctors.full='swap'; u.S.bw.carrier=136.1; u.invite('brainwave',true); }); await sleep(7000);
 await p.click('#btn-output'); await p.selectOption('#outMode','stereo'); await sleep(1200); const ms=await meter(p,1500);
 await p.selectOption('#outMode','mono'); await sleep(1500); await p.waitForFunction(()=>window.__us.engine.hypState().stereo<0.0005,null,{timeout:15000}).catch(()=>{}); const mm=await meter(p,1500); h=await p.evaluate(()=>window.__us.engine.hypState());
 ok(h.mono>0.99&&h.stereo<0.01,'mono switch routes through the mono path',h); ok(mm.diff<mm.l-40,'mono: left and right are identical',{mono:mm,stereo:ms}); ok(ms.diff>ms.l-25,'stereo: left and right differ',ms);
 await p.selectOption('#outMode','stereo');
 // brainwave
 r=await p.evaluate(()=>window.__us.layerInfo().brainwave); ok(r&&r.beat>0&&r.carrier===136.1,'brainwave doctor is playing a binaural beat',r);
 await p.click('#btn-brainwave'); await p.click('#bwIso'); await sleep(1000); r=await p.evaluate(()=>window.__us.layerInfo().brainwave); ok(r.iso>0.005,'isochronic backing switch',r);

 // ---- version 2: the six worlds, the carrier drift tick box, and the controls ported from Sound Sanctuary ----
 const six=['clockfire','london','country','ocean','river','primordial']; ok(six.every(w=>worlds.includes(w))&&worlds.length===7&&worlds.includes('anchorage'),'v2: all six worlds are still in the manifest, plus the Anchorage (added 9 December 2026)',worlds);
 const wl=await p.evaluate(()=>window.__us.MAN.worlds.map(w=>({id:w.id,n:window.__us.MAN.layers.filter(l=>l.world===w.id).length,btn:!!document.getElementById('btn-w-'+w.id)})));
 ok(wl.every(w=>w.n>0&&w.btn),'v2: every world has doctors and its own section button',wl);
 await p.click('#btn-brainwave'); if(await p.getAttribute('#btn-brainwave','aria-expanded')!=='true') await p.click('#btn-brainwave');
 const cdl=await p.evaluate(()=>{ const i=document.getElementById('bwCarrierDrift'); return i?{type:i.type,label:(i.labels[0]||{}).textContent,checked:i.checked,on:window.__us.S.bw.carrierDrift}:null; });
 ok(cdl&&cdl.type==='checkbox'&&/Let the carrier tone drift slightly too/.test(cdl.label)&&cdl.checked&&cdl.on===true,'v2: the carrier anti-drift tick box is under Brainwave tones, labelled, and on by default',cdl);
 await p.click('#bwCarrierDrift'); ok(await p.evaluate(()=>window.__us.S.bw.carrierDrift)===false,'v2: carrier drift tick box switches off'); await p.click('#bwCarrierDrift'); ok(await p.evaluate(()=>window.__us.S.bw.carrierDrift)===true,'v2: carrier drift tick box switches back on');
 const bwi=await p.evaluate(()=>window.__us.layerInfo().brainwave); ok(bwi&&bwi.beat>0,'v2: the brainwave layer still plays with the drift tick box present',bwi);
 const newIds=['fadeIn','natOn','natAmount','warmth','guideRate','guideRatio','guideVol','guideSpeak'];
 const nc=await p.evaluate(ids=>ids.map(id=>{ const e=document.getElementById(id); return {id,ok:!!e&&!!(e.labels&&e.labels.length),vt:e&&e.type==='range'?e.getAttribute('aria-valuetext'):'n/a'}; }),newIds);
 ok(nc.every(x=>x.ok&&x.vt),'v2: the new controls exist, are labelled, and sliders carry aria-valuetext',nc);
 ok(nc.filter(x=>x.vt!=='n/a').every(x=>!/^\d+(\.\d+)?$/.test(x.vt)),'v2: new sliders speak in words, not bare numbers',nc);
 const heads=await p.evaluate(()=>['btn-feel','btn-guide'].map(i=>{ const b=document.getElementById(i); return b&&b.parentElement.tagName==='H2'&&b.hasAttribute('aria-expanded'); })); ok(heads.every(Boolean),'v2: new sections are real heading buttons');
 ok(await p.evaluate(()=>!document.querySelector('table')&&!/\u2014/.test(document.body.innerText+document.title)),'v2: no tables and no em dashes in the page');
 const stop=await p.evaluate(()=>{ const b=document.getElementById('stopBtn'); return {t:b.textContent,a:b.getAttribute('aria-label'),h:b.hidden}; }); ok(stop.t==='Stop all sound'&&stop.a==='Stop all sound'&&!stop.h,'v2: Stop all sound is on the main screen',stop);
 // bass warmth
 await p.click('#btn-feel'); if(await p.getAttribute('#btn-feel','aria-expanded')!=='true') await p.click('#btn-feel');
 await p.evaluate(()=>{ const i=document.getElementById('warmth'); i.value='6'; i.dispatchEvent(new Event('input')); }); await sleep(2000);
 r=await p.evaluate(()=>({g:window.__us.engine.warm.gain.value,vt:document.getElementById('warmth').getAttribute('aria-valuetext')})); ok(Math.abs(r.g-6)<0.3&&r.vt==='plus 6 decibels','v2: bass warmth slider sets the low shelf and speaks "plus 6 decibels"',r);
 await p.evaluate(()=>{ const i=document.getElementById('warmth'); i.value='0'; i.dispatchEvent(new Event('input')); }); await sleep(2000); ok(Math.abs(await p.evaluate(()=>window.__us.engine.warm.gain.value))<0.3,'v2: bass warmth back to off');
 // natural drift
 await p.evaluate(()=>{ const i=document.getElementById('natAmount'); i.value='100'; i.dispatchEvent(new Event('input')); }); await p.evaluate(()=>{ const c=document.getElementById('natOn'); c.checked=false; c.click(); });
 ok(await p.evaluate(()=>window.__us.S.nat.on),'v2: natural drift tick box turns it on'); await sleep(8500);
 r=await p.evaluate(()=>{ const o=[]; for(const [k,d] of window.__us.room.present) o.push({k,g:d.strip.dg.gain.value,pan:d.strip.pan?d.strip.pan.pan.value:0,mode:d.strip.drift,hist:d.strip.hist,since:d.since,now:window.__us.ctx.currentTime}); return o; });
 const moving=r.filter(x=>x.mode==='full'); ok(moving.length>0&&moving.some(x=>x.g<0.99)&&moving.some(x=>Math.abs(x.pan)>0.005),'v2: with natural drift on, doctors swell, fade and move from side to side',r);
 const bwd=r.find(x=>x.k==='brainwave'); ok(bwd&&bwd.mode==='none'&&bwd.g===1&&bwd.pan===0,'v2: natural drift leaves the binaural brainwave layer steady in both ears',bwd);
 await p.evaluate(()=>{ const c=document.getElementById('natOn'); if(c.checked) c.click(); }); await sleep(5000);
 r=await p.evaluate(()=>[...window.__us.room.present.values()].map(d=>({g:d.strip.dg.gain.value,pan:d.strip.pan?d.strip.pan.pan.value:0}))); ok(r.every(x=>Math.abs(x.g-1)<0.02&&Math.abs(x.pan)<0.02),'v2: natural drift off settles every doctor back to the middle',r);
 await p.evaluate(()=>{ const i=document.getElementById('natAmount'); i.value='40'; i.dispatchEvent(new Event('input')); window.__us.S.nat.on=false; window.__us.refreshAll(); });
 // breathing guide
 await p.click('#btn-guide'); if(await p.getAttribute('#btn-guide','aria-expanded')!=='true') await p.click('#btn-guide');
 ok(await p.evaluate(()=>window.__us.engine.bgG.gain.value)>0.05,'v2: breathing tone volume feeds the guide path');
 await p.selectOption('#guideRate','6'); await sleep(2500); r=await p.evaluate(()=>({n:window.__us.engine.nextBreath,t:window.__us.ctx.currentTime,rate:window.__us.S.guide.rate})); ok(r.rate===6&&r.n>r.t,'v2: breathing guide at 6 breaths a minute schedules its tones',r);
 await p.selectOption('#guideRate','0'); await sleep(1800); ok(await p.evaluate(()=>window.__us.engine.nextBreath)===0,'v2: breathing guide off stops scheduling');

 // ---- version 3: noise bed, singing bowl, gong bath, crystal bowl, didgeridoo, balance, calm presets ----
 await p.click('#btn-extras'); if(await p.getAttribute('#btn-extras','aria-expanded')!=='true') await p.click('#btn-extras');
 const x3=['noiseType','noiseVol','bowlPitch','bowlEvery','bowlVol','bowlNow','gongSize','gongEvery','gongVol','gongNow','crystalPitch','crystalEvery','crystalVol','crystalNow','didgPitch','didgVol'];
 const xc=await p.evaluate(ids=>ids.map(id=>{ const e=document.getElementById(id); const nm=e.tagName==='BUTTON'?e.textContent:(e.labels[0]||{}).textContent; return {id,nm:!!nm,vt:e.type==='range'?e.getAttribute('aria-valuetext'):'n/a'}; }),x3);
 ok(xc.every(x=>x.nm&&x.vt),'v3: every new extras control is labelled and each slider has aria-valuetext',xc);
 ok(xc.filter(x=>x.vt!=='n/a').every(x=>/off|percent|about every/.test(x.vt)),'v3: extras sliders speak in words (off, percent, about every)',xc);
 ok(await p.evaluate(()=>['noiseVol','bowlVol','gongVol','crystalVol','didgVol'].every(i=>+document.getElementById(i).value===0)),'v3: every extra is off by default');
 const setR=(id,v)=>p.evaluate(([id,v])=>{ const i=document.getElementById(id); i.value=String(v); i.dispatchEvent(new Event('input')); },[id,v]);
 await setR('noiseVol',40); await p.selectOption('#noiseType','pink'); await sleep(400); r=await p.evaluate(()=>({n:!!window.__us.engine.ext.noise,t:window.__us.engine.ext.noiseType})); ok(r.n&&r.t==='pink','v3: noise bed plays pink noise',r);
 await p.selectOption('#noiseType','white'); await sleep(300); ok(await p.evaluate(()=>window.__us.engine.ext.noiseType)==='white','v3: noise bed switches to white');
 await setR('noiseVol',0); await sleep(300); ok(await p.evaluate(()=>window.__us.engine.ext.noise)===null,'v3: noise bed stops when its volume is off');
 await setR('didgVol',30); await sleep(300); ok(await p.evaluate(()=>!!window.__us.engine.ext.didg),'v3: didgeridoo drone starts when raised'); await setR('didgVol',0); await sleep(300); ok(await p.evaluate(()=>window.__us.engine.ext.didg)===null,'v3: didgeridoo drone stops when off');
 await p.click('#gongNow'); ok(/Raise its volume/.test(await p.textContent('#status')),'v3: Strike a gong now explains when its volume is off');
 await setR('bowlVol',60); await setR('gongVol',60); await setR('crystalVol',60); await sleep(400);
 for(const [id,w] of [['bowlNow','bowl'],['gongNow','gong'],['crystalNow','crystal']]){ await p.click('#'+id); ok(/now\./.test(await p.textContent('#status')),'v3: '+w+' strike button works and is announced'); }
 r=await p.evaluate(()=>{ window.__us.engine.ext.schedule(window.__us.ctx.currentTime+30); const n=window.__us.engine.ext.next; return n; }); ok(r.bowl>0&&r.gong>0&&r.crys>0,'v3: bowl, gong and crystal bowl strikes are scheduled by their sliders',r);
 await setR('bowlVol',100); await setR('gongVol',100); await setR('crystalVol',100); await setR('didgVol',100); await setR('noiseVol',100); await sleep(800);
 await p.click('#gongNow'); await p.click('#bowlNow'); await p.click('#crystalNow'); const mx=await meter(p,2500); ok(mx.l>-60&&mx.pk<0.95,'v3: every extra at full volume stays below the safety ceiling',mx);
 for(const id of ['bowlVol','gongVol','crystalVol','didgVol','noiseVol']) await setR(id,0); await sleep(400);
 await p.click('#btn-output'); if(await p.getAttribute('#btn-output','aria-expanded')!=='true') await p.click('#btn-output');
 ok(await p.evaluate(()=>!!document.getElementById('balance')&&document.getElementById('balance').labels[0].textContent.includes('Balance between the two ears')),'v3: balance slider is labelled'); ok(await p.getAttribute('#balance','aria-valuetext')==='centred','v3: balance speaks "centred"');
 await setR('balance',-100); await sleep(800); r=await p.evaluate(()=>({p:window.__us.engine.balance.pan.value,vt:document.getElementById('balance').getAttribute('aria-valuetext')})); ok(r.p<-0.9&&r.vt==='left, 100 percent','v3: balance slider moves the sound left and speaks it',r);
 await setR('balance',0); await sleep(800); ok(Math.abs(await p.evaluate(()=>window.__us.engine.balance.pan.value))<0.05,'v3: balance back to centre');
 await p.click('#btn-presets'); if(await p.getAttribute('#btn-presets','aria-expanded')!=='true') await p.click('#btn-presets');
 await p.click('#preset-gongbath'); await sleep(500); r=await p.evaluate(()=>({g:window.__us.S.extras.gong.vol,c:window.__us.S.extras.crystal.vol,d:window.__us.S.extras.didg.vol,bw:window.__us.S.bw.on,ui:+document.getElementById('gongVol').value,dd:!!window.__us.engine.ext.didg})); ok(r.g===70&&r.c===35&&r.d===18&&r.bw&&r.ui===70&&r.dd,'v3: calm preset Gong bath sets the sliders and starts the drone',r);
 await p.click('#preset-bowlsrain'); await sleep(500); r=await p.evaluate(()=>({b:window.__us.S.extras.bowl.vol,g:window.__us.S.extras.gong.vol,d:window.__us.engine.ext.didg})); ok(r.b===55&&r.g===0&&r.d===null,'v3: calm preset Singing bowls and river replaces the extras',r);
 await p.click('#preset-undersea'); await sleep(300); ok(await p.evaluate(()=>window.__us.S.extras.bowl.vol===0&&window.__us.S.extras.noise.vol===0),'v3: older presets switch the extras off');
 await p.click('#btn-presets');
 // presets
 await p.click('#btn-presets'); await p.click('#preset-undersea'); await sleep(600); r=await p.evaluate(()=>({on:Object.keys(window.__us.S.layers).filter(k=>window.__us.S.layers[k].on),iv:window.__us.S.layers['ocean.dolphins'].interval}));
 ok(r.on.includes('ocean.deep')&&r.on.includes('ocean.dolphins')&&r.iv===420,'ready-made preset: eight hours under the sea, dolphins about every 7 minutes',r);
 await p.fill('#presetName','Test night'); await p.click('#presetSave'); await p.click('#preset-primordial'); await sleep(300); await p.click('text=Load Test night'); await sleep(300);
 r=await p.evaluate(()=>Object.keys(window.__us.S.layers).filter(k=>window.__us.S.layers[k].on)); ok(r.includes('ocean.deep')&&!r.includes('primordial.volcano'),'save and load your own preset',r);
 // sleep timer
 await p.evaluate(()=>{ const h=document.getElementById('timerMin').closest('section,div[id]'); const b=[...document.querySelectorAll('h2 button')].find(x=>document.getElementById(x.getAttribute('aria-controls'))&&document.getElementById(x.getAttribute('aria-controls')).contains(document.getElementById('timerMin'))); if(b&&b.getAttribute('aria-expanded')!=='true') b.click(); }); await p.selectOption('#timerMin','15'); r=await p.evaluate(()=>window.__us.timerLeft()); ok(r>890&&r<=900.5,'sleep timer set to 15 minutes',r);
 await p.evaluate(()=>window.__us.setTimer(3)); await sleep(4500); r=await p.evaluate(()=>({playing:window.__us.playing,st:document.getElementById('status').textContent})); ok(!r.playing&&/Goodnight/.test(r.st),'sleep timer fades out and stops',r);
 await p.selectOption('#timerMin','0');
 // interruption (like a phone call): suspend the audio, then resume
 await p.click('#startBtn'); await sleep(1500); await p.evaluate(()=>{ const c=window.__us.ctx; c.__r=c.resume.bind(c); c.resume=()=>Promise.resolve(); return c.suspend(); }); await sleep(5600); const rb=await p.isVisible('#resumeBtn'); ok(rb,'after an interruption, a Resume session button appears');
 await p.evaluate(()=>{ const c=window.__us.ctx; c.resume=c.__r; }); if(rb) await p.click('#resumeBtn'); await sleep(1200); r=await p.evaluate(()=>({st:window.__us.ctx.state,playing:window.__us.playing,hidden:document.getElementById('resumeBtn').hidden})); ok(r.st==='running'&&r.playing&&r.hidden,'Resume session carries on',r);
 await p.click('#stopBtn'); await sleep(500);

 // v2: session fade in
 await p.click('#btn-feel'); if(await p.getAttribute('#btn-feel','aria-expanded')!=='true') await p.click('#btn-feel');
 await p.evaluate(()=>{ const i=document.getElementById('fadeIn'); i.value='30'; i.dispatchEvent(new Event('input')); }); ok(await p.getAttribute('#fadeIn','aria-valuetext')==='30 seconds','v2: fade in slider speaks "30 seconds"',await p.getAttribute('#fadeIn','aria-valuetext'));
 await p.click('#startBtn'); await sleep(1500); r=await p.evaluate(()=>window.__us.engine.fadeG.gain.value); ok(r>=0&&r<0.15,'v2: with a 30 second fade in, the session starts near silence',r);
 await sleep(6000); r=await p.evaluate(()=>window.__us.engine.fadeG.gain.value); ok(r>0.1&&r<0.5,'v2: the fade in is rising smoothly after about 7 seconds',r);
 await p.click('#stopBtn'); await sleep(500);
 await p.evaluate(()=>{ const i=document.getElementById('fadeIn'); i.value='0'; i.dispatchEvent(new Event('input')); }); ok(/no fade/.test(await p.getAttribute('#fadeIn','aria-valuetext')),'v2: fade in of zero is described as no fade');
 await p.click('#startBtn'); await sleep(900); r=await p.evaluate(()=>window.__us.engine.fadeG.gain.value); ok(r>0.95,'v2: with no fade in, the session starts at full level',r);
 await p.click('#stopBtn'); await sleep(500);

 await p.evaluate(()=>{ window.__us.S.extras.noise.vol=40; window.__us.S.extras.didg.vol=30; });
 await p.click('#startBtn'); await sleep(900); ok(await p.evaluate(()=>!!window.__us.engine.ext.noise&&!!window.__us.engine.ext.didg),'v3: extras that are switched on play when the session starts');
 await p.click('#stopBtn'); await sleep(800); ok(await p.evaluate(()=>window.__us.engine.ext.noise===null&&window.__us.engine.ext.didg===null),'v3: Stop all sound also stops the noise bed and drone');
 await p.evaluate(()=>{ window.__us.S.extras.noise.vol=0; window.__us.S.extras.didg.vol=0; });
 // offline: save one world, go offline, reload, play it
 const sw=await p.evaluate(async()=>!!(navigator.serviceWorker&&await navigator.serviceWorker.getRegistration()));
 ok(sw||kind==='webkit','service worker registered',sw);
 await p.click('#btn-w-primordial'); await p.click('#offsave-primordial'); let saved=false; for(let i=0;i<120&&!saved;i++){ await sleep(500); saved=/Saved for offline/.test(await p.textContent('#off-primordial')); }
 ok(saved,'Save Primordial for offline completes',await p.textContent('#off-primordial'));
 await p.click('#btn-offline'); await sleep(800); const si=await p.textContent('#storageInfo'); ok(/Saved worlds use 9\.\d MB: Primordial/.test(si),'storage used is shown',si);
 await p.evaluate(()=>window.__us.saveWorld('country')); let cs=false; for(let i=0;i<120&&!cs;i++){ await sleep(500); cs=(await p.evaluate(async()=>{ const x=await window.__us.worldCached('country'); return x.files===x.total; })); } ok(cs,'Save Countryside for offline (from its own pack site) completes');
 if(sw){ await p.reload(); await p.waitForFunction(()=>window.__us&&window.__us.MAN&&navigator.serviceWorker.controller,null,{timeout:20000}).catch(()=>{});
  await cx.setOffline(true); await p.reload(); let up=false; try{ await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-doctors'),null,{timeout:20000}); up=true; }catch(e){}
  ok(up,'offline: the app opens from the phone with no internet');
  if(up){ await p.evaluate(()=>{ const u=window.__us; for(const k in u.S.layers) u.S.layers[k].on=false; u.S.bw.on=false; ['primordial.volcano','primordial.mud','primordial.eruption','primordial.ancientwind'].forEach(k=>u.S.layers[k].on=true); u.S.doctors.cap=6; });
   await p.click('#startBtn'); let info={}; for(let i=0;i<40;i++){ await sleep(500); info=await p.evaluate(()=>window.__us.layerInfo()); if(['primordial.volcano','primordial.mud','primordial.eruption'].every(k=>info[k]&&(info[k].loaded||info[k].failed))) break; }
   ok(['primordial.volcano','primordial.mud','primordial.eruption'].every(k=>info[k]&&info[k].loaded&&!info[k].failed),'offline: the saved world plays',info);
   await p.evaluate(()=>{ window.__us.invite('london.night',true); window.__us.invite('country.owls',true); }); await sleep(11000); info=await p.evaluate(()=>window.__us.layerInfo()); ok(info['country.owls']&&info['country.owls'].loaded&&!info['country.owls'].failed,'offline: the saved Countryside world plays too',info['country.owls']); ok(info['london.night']&&info['london.night'].failed,'offline: an unsaved world reports it needs the internet (no crash)',info['london.night']);
   const offErr=errs.filter(e=>!/Failed to load resource|net::ERR_INTERNET_DISCONNECTED|Load failed|could not connect|NetworkError|network connection was lost/i.test(e)); ok(offErr.length===0,'offline: no unexpected console errors',offErr);
   await p.click('#stopBtn'); }
  await cx.setOffline(false); }
 await p.evaluate(()=>window.__us.removeWorld('country')); await p.evaluate(()=>window.__us.removeWorld('primordial')); await sleep(500); ok(/Not saved/.test(await p.textContent('#off-primordial')),'remove the offline copy');

 // v2: settings saved by version 1 still load, and the new settings get their defaults
 await p.evaluate(()=>{ const s=JSON.parse(localStorage.getItem('ultimate-sanctuary-v1')); delete s.fadeIn; delete s.nat; delete s.warmth; delete s.guide; delete s.extras; delete s.balance; s.master=55; localStorage.setItem('ultimate-sanctuary-v1',JSON.stringify(s)); });
 await p.reload(); await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-doctors'),null,{timeout:30000});
 r=await p.evaluate(()=>({m:window.__us.S.master,f:window.__us.S.fadeIn,n:window.__us.S.nat,w:window.__us.S.warmth,g:window.__us.S.guide,cd:window.__us.S.bw.carrierDrift,ex:window.__us.S.extras,bal:window.__us.S.balance})); ok(r.m===55&&r.f===10&&r.n.on===true&&r.n.amount===40&&r.w===0&&r.g.rate===0&&r.cd===true&&r.ex.noise.vol===0&&r.ex.gong.size===58&&r.bal===0,'v2: version 1 saved settings load, new controls take their defaults, carrier drift stays on',r);
 ok(await p.evaluate(async()=>{ const t=await (await fetch('sw.js')).text(); return /us3-shell-v3/.test(t); }),'v2: service worker cache name bumped to us3-shell-v3');
 const finalErr=errs.filter(e=>!/Failed to load resource|net::ERR_INTERNET_DISCONNECTED|Load failed|could not connect|NetworkError|network connection was lost/i.test(e)); ok(finalErr.length===0,'no console errors in the whole run',finalErr);
 await b.close(); }
for(const k of (which==='all'?['chromium','webkit']:[which])) await run(k);
console.log('\n'+pass+' passed, '+fail+' failed'+(fail?': '+fails.join('; '):'')); process.exit(fail?1:0);
