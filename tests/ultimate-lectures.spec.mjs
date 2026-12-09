// Lectures inside the main sanctuary app (apps/ultimate-sanctuary/).
// Run: serve the Combined Sanctuary folder on port 8977, then
//   node tests/ultimate-lectures.spec.mjs chromium
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, webkit } from '/workspace/pretty-chess-app/node_modules/playwright/index.mjs';
const which=process.argv[2]||'chromium', URL0=process.argv[3]||'http://127.0.0.1:8977/apps/ultimate-sanctuary/';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let pass=0, fail=0; const fails=[];
function ok(c,name,extra){ if(c){ pass++; console.log('  ok  '+name); } else { fail++; fails.push(name); console.log('  FAIL '+name+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,400):'')); } }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=8000){ const t0=Date.now(); while(Date.now()-t0<ms){ try{ if(await fn()) return true; }catch(e){} await sleep(50); } return false; }

async function run(kind){
  console.log('\n=== lectures '+kind+' '+URL0);
  const b=await (kind==='webkit'?webkit:chromium).launch({args:kind==='chromium'?['--autoplay-policy=no-user-gesture-required']:[]});
  const cx=await b.newContext();
  await cx.addInitScript(()=>{
    window.__spoken=[];
    window.__voiceList=[
      {lang:'en-GB',name:'Eddy (English (UK))',voiceURI:'com.apple.eloquence.en-GB.Eddy'},
      {lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.Daniel-compact'},
      {lang:'en-GB',name:'Daniel Enhanced',voiceURI:'com.apple.ttsbundle.siri_daniel_en-GB_premium'},
      {lang:'en-US',name:'Samantha',voiceURI:'Samantha'}
    ];
    const ss={ _q:[], cancel(){ this._q.forEach(clearTimeout); this._q=[]; }, getVoices(){ return window.__voiceList; },
      speak(u){ window.__spoken.push({text:u.text,volume:u.volume,rate:u.rate,voice:(u.voice&&u.voice.name)||null,lang:u.lang}); const t=setTimeout(()=>{ u.onend&&u.onend({}); },4); this._q.push(t); },
      paused:false, pending:false, speaking:false, addEventListener(){}, removeEventListener(){} };
    Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});
    const Prev=window.SpeechSynthesisUtterance;
    window.SpeechSynthesisUtterance=function(t){ this.text=t; this.volume=1; this.rate=1; this.pitch=1; this.voice=null; this.lang=''; };
  });
  const p=await cx.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push('pageerror '+e.message));
  p.on('console',m=>{ if(m.type()==='error') errs.push('console '+m.text()); });
  if(kind==='webkit') await p.addInitScript(()=>{ window.__noStream=true; });
  await p.goto(URL0);
  await p.waitForFunction(()=>window.__us&&window.__us.MAN&&document.getElementById('btn-lectures'),null,{timeout:30000});
  await until(()=>p.evaluate(()=>window.USLectures&&window.USLectures.ready()),15000);

  const title=await p.title();
  const h1=await p.locator('h1').innerText();
  ok(title==='Cross-disciplinary Sanctuary','page title is Cross-disciplinary Sanctuary',title);
  ok(h1==='Cross-disciplinary Sanctuary','main heading is Cross-disciplinary Sanctuary',h1);
  const apple=await p.evaluate(()=>document.querySelector('meta[name=apple-mobile-web-app-title]')?.content);
  ok(apple==='Cross-disciplinary Sanctuary','home-screen title is Cross-disciplinary Sanctuary',apple);
  ok(/Cross-disciplinary Sanctuary version 3/.test(await p.textContent('#status')),'spoken welcome uses Cross-disciplinary Sanctuary');
  ok(/Cross-disciplinary Sanctuary/.test(await p.textContent('.ver')),'welcome text uses Cross-disciplinary Sanctuary');

  const btn=p.locator('#btn-lectures');
  ok(await btn.count()===1,'Lectures section button is present');
  ok((await btn.getAttribute('aria-expanded'))==='true','Lectures section is open by default');
  ok(await p.locator('#sec-lectures').isVisible(),'Lectures section body is visible');
  ok((await btn.getAttribute('aria-controls'))==='sec-lectures','Lectures heading controls its section');

  const idx=JSON.parse(fs.readFileSync(path.join(root,'data/lectures/index.json'),'utf8'));
  const nSeries=await p.locator('#lecSeries option').count();
  ok(nSeries===idx.length,'series list has every lecture series',nSeries);
  const first=await p.locator('#lecSeries').inputValue();
  ok(!!first && idx.some(s=>s.id===first),'a series is selected',first);
  const lecCount=await p.locator('#lecLecture option').count();
  const expected=(idx.find(s=>s.id===first)||{}).count;
  ok(lecCount===expected,'lecture list matches the selected series', {lecCount,expected});

  const maths=idx.find(s=>s.id==='maths');
  await p.selectOption('#lecSeries','maths');
  await until(()=>p.evaluate(()=>document.getElementById('lecSeries').value==='maths'&&document.getElementById('lecLecture').options.length===101));
  ok((await p.locator('#lecLecture option').count())===maths.count,'Maths by Ear lists all '+maths.count+' lectures');

  const fileRes=await p.evaluate(async()=>{
    const r=await fetch('../../data/lectures/maths.json');
    const ix=await fetch('../../data/lectures/index.json');
    return {maths:r.status,index:ix.status,ok:r.ok&&ix.ok};
  });
  ok(fileRes.maths===200&&fileRes.index===200,'lecture JSON files load with HTTP 200',fileRes);

  const mathsData=JSON.parse(fs.readFileSync(path.join(root,'data/lectures/maths.json'),'utf8'));
  const firstSent=mathsData.lectures[0].blocks[0].t;
  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(()=>p.evaluate(()=>window.__spoken.length>0&&window.USLectures.isActive()),8000),'Long Passage play starts speech');
  const spoken=await p.evaluate(()=>window.__spoken.map(s=>s.text));
  ok(firstSent.startsWith(spoken[0])||spoken[0].startsWith(firstSent.slice(0,40)),'speaks the opening of the first lecture',spoken[0]);
  ok(await until(()=>p.evaluate(()=>/Long Passage/.test(document.getElementById('lecStatus').textContent))),'status announces Long Passage');
  ok(await p.evaluate(()=>window.__spoken.length>0&&window.__spoken.every(s=>s.voice==='Daniel Enhanced')),'Daniel Enhanced is chosen over compact and Eloquence');

  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#stopBtn');
  ok(await until(()=>p.evaluate(()=>!window.USLectures.isActive()&&!window.speechSynthesis._q.length),4000),'Stop all sound stops the lecture');

  await p.check('#lecModeFun');
  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(()=>p.evaluate(()=>window.__spoken.length>0&&/Fun mode/.test(document.getElementById('lecStatus').textContent)),8000),'Fun mode plays and is announced');
  await p.click('#lecStop');
  ok(await until(()=>p.evaluate(()=>!window.USLectures.isActive()),4000),'Stop in the Lectures section stops reading');

  const pick=await p.evaluate(()=>{
    const pick=window.pickDanielVoice;
    const compact={lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.Daniel-compact'};
    const enh={lang:'en-GB',name:'Daniel Enhanced',voiceURI:'com.apple.voice.enhanced.en-GB.Daniel'};
    const prem={lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.siri_daniel_en-GB_premium'};
    const elo={lang:'en-GB',name:'Reed',voiceURI:'com.apple.eloquence.en-GB.Reed'};
    const us={lang:'en-US',name:'Samantha',voiceURI:'Samantha'};
    return {
      enh: pick([elo,compact,enh])&&pick([elo,compact,enh]).name,
      prem: pick([elo,compact,prem])&&pick([elo,compact,prem]).voiceURI,
      compactOnly: pick([elo,compact])&&pick([elo,compact]).name,
      none: pick([elo,us,{lang:'en-GB',name:'Serena'}])
    };
  });
  ok(pick.enh==='Daniel Enhanced','picker: Enhanced Daniel beats compact');
  ok(/premium/i.test(pick.prem),'picker: Premium Daniel beats compact');
  ok(pick.compactOnly==='Daniel','picker: compact Daniel is used when it is the only Daniel');
  ok(pick.none===null,'picker: with no Daniel, returns null and not another English voice');

  await p.evaluate(()=>{ const S=window.__us.S; S.fadeIn=0; S.nat.on=false; S.bw.on=false; for(const k in S.layers) S.layers[k].on=false; S.layers['clockfire.fire'].on=true; S.layers['clockfire.clocks'].on=true; });
  await p.click('#startBtn');
  ok(await until(()=>p.evaluate(()=>window.__us.playing&&window.__us.ctx&&window.__us.ctx.state==='running'),8000),'sanctuary starts fire and clocks for the together check');
  const bg=()=>p.evaluate(()=>{ const u=window.__us, L=u.S.layers; return {playing:u.playing,ctx:u.ctx&&u.ctx.state,fire:!!(L['clockfire.fire']&&L['clockfire.fire'].on),clocks:!!(L['clockfire.clocks']&&L['clockfire.clocks'].on)}; });

  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(()=>p.evaluate(()=>window.__spoken.length>0&&window.__spoken[0].voice==='Daniel Enhanced'),8000),'lecture still speaks Daniel Enhanced while the sanctuary runs');
  let bgNow=await bg();
  ok(bgNow.playing&&bgNow.ctx==='running'&&bgNow.fire&&bgNow.clocks,'background fire and clocks keep running under a lecture',bgNow);
  await p.click('#lecStop');
  ok(await until(()=>p.evaluate(()=>!window.USLectures.isActive()),4000),'lecture stop leaves the sanctuary alone');
  bgNow=await bg();
  ok(bgNow.playing&&bgNow.ctx==='running'&&bgNow.fire&&bgNow.clocks,'background still running after the lecture stops',bgNow);

  await p.evaluate(()=>{ window.__voiceList=[{lang:'en-GB',name:'Eddy (English (UK))',voiceURI:'com.apple.eloquence.en-GB.Eddy'},{lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.Daniel-compact'}]; window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(()=>p.evaluate(()=>window.__spoken.length>0&&window.__spoken[0].voice==='Daniel'),8000),'compact Daniel is used when it is the only Daniel');
  bgNow=await bg();
  ok(bgNow.playing&&bgNow.ctx==='running'&&bgNow.fire&&bgNow.clocks,'background keeps running with compact Daniel',bgNow);
  await p.click('#lecStop');
  await until(()=>p.evaluate(()=>!window.USLectures.isActive()),4000);

  const missing='Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it.';
  await p.evaluate(()=>{ window.__voiceList=[{lang:'en-GB',name:'Eddy (English (UK))',voiceURI:'com.apple.eloquence.en-GB.Eddy'},{lang:'en-GB',name:'Serena',voiceURI:'Serena'},{lang:'en-US',name:'Samantha',voiceURI:'Samantha'}]; window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(async()=>{ await sleep(100); return await p.evaluate(()=>window.__spoken.length===0); },2500),'with no Daniel, speak is not called');
  await sleep(1800);
  ok(await p.evaluate(()=>window.__spoken.length===0),'with no Daniel, nothing is spoken after the retry');
  ok(await until(()=>p.evaluate(m=>document.getElementById('lecVoiceAlert')&&document.getElementById('lecVoiceAlert').textContent===m,missing),2500),'missing Daniel alert is shown near the lecture controls');
  const alertAttr=await p.evaluate(()=>{ const el=document.getElementById('lecVoiceAlert'); return {role:el.getAttribute('role'),live:el.getAttribute('aria-live')}; });
  ok(alertAttr.role==='alert'&&alertAttr.live==='assertive','missing Daniel alert is assertive for the screen reader',alertAttr);
  ok(await p.evaluate(m=>document.getElementById('lecStatus').textContent===m,missing),'missing Daniel status is also announced near the controls');
  ok(await p.evaluate(()=>!window.USLectures.isActive()),'with no Daniel, the lecture does not start');
  bgNow=await bg();
  ok(bgNow.playing&&bgNow.ctx==='running'&&bgNow.fire&&bgNow.clocks,'background keeps running when Daniel is missing',bgNow);

  // v3 controls still present
  ok(await p.locator('#startBtn').count()===1&&await p.locator('#btn-import').count()===1&&await p.locator('#btn-together').count()===1,'Start, Import sounds and the together section are still present');
  ok(!/\u2014/.test(await p.evaluate(()=>document.body.innerText+document.title)),'no em dashes on the page');

  const unl=await p.evaluate(()=>[...document.querySelectorAll('#sec-lectures input,#sec-lectures select')].filter(i=>!(i.labels&&i.labels.length)&&!i.getAttribute('aria-label')).map(i=>i.id));
  ok(unl.length===0,'every Lectures control has a label',unl);

  ok(errs.length===0,'no page errors',errs);
  await b.close();
}

const kinds=which==='all'?['chromium','webkit']:[which];
for(const k of kinds) await run(k);
console.log(`\nLectures in Combined Sanctuary: ${pass} passed, ${fail} failed`);
if(fails.length) console.log(fails.map(f=>'  - '+f).join('\n'));
process.exit(fail?1:0);
