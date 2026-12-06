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
    const ss={ _q:[], cancel(){ this._q.forEach(clearTimeout); this._q=[]; }, getVoices(){ return [{lang:'en-GB',name:'Daniel'}]; },
      speak(u){ window.__spoken.push({text:u.text,volume:u.volume,rate:u.rate}); const t=setTimeout(()=>{ u.onend&&u.onend({}); },4); this._q.push(t); },
      paused:false, pending:false, speaking:false };
    Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});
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
  ok(title==='Combined Sanctuary','page title is Combined Sanctuary',title);
  ok(h1==='Combined Sanctuary','main heading is Combined Sanctuary',h1);
  const apple=await p.evaluate(()=>document.querySelector('meta[name=apple-mobile-web-app-title]')?.content);
  ok(apple==='Combined Sanctuary','home-screen title is Combined Sanctuary',apple);
  ok(/Combined Sanctuary version 3/.test(await p.textContent('#status')),'spoken welcome uses Combined Sanctuary');
  ok(/Combined Sanctuary/.test(await p.textContent('.ver')),'welcome text uses Combined Sanctuary');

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

  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#stopBtn');
  ok(await until(()=>p.evaluate(()=>!window.USLectures.isActive()&&!window.speechSynthesis._q.length),4000),'Stop all sound stops the lecture');

  await p.check('#lecModeFun');
  await p.evaluate(()=>{ window.__spoken.length=0; });
  await p.click('#lecPlay');
  ok(await until(()=>p.evaluate(()=>window.__spoken.length>0&&/Fun mode/.test(document.getElementById('lecStatus').textContent)),8000),'Fun mode plays and is announced');
  await p.click('#lecStop');
  ok(await until(()=>p.evaluate(()=>!window.USLectures.isActive()),4000),'Stop in the Lectures section stops reading');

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
