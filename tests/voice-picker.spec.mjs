import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { pickDanielVoice, whenDanielReady, DANIEL_MISSING } = require(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../shared/voice-picker.js'));
let pass=0, fail=0; const fails=[];
function ok(c,name,extra){ if(c){ pass++; console.log('  ok  '+name); } else { fail++; fails.push(name); console.log('  FAIL '+name, extra===undefined?'':extra); } }

const compact={lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.Daniel-compact'};
const enh={lang:'en-GB',name:'Daniel Enhanced',voiceURI:'com.apple.voice.enhanced.en-GB.Daniel'};
const prem={lang:'en-GB',name:'Daniel',voiceURI:'com.apple.ttsbundle.siri_daniel_en-GB_premium'};
const elo={lang:'en-GB',name:'Eddy (English (UK))',voiceURI:'com.apple.eloquence.en-GB.Eddy'};
const serena={lang:'en-GB',name:'Serena',voiceURI:'Serena'};
const us={lang:'en-US',name:'Samantha',voiceURI:'Samantha'};

ok(pickDanielVoice([elo,compact,enh]).name==='Daniel Enhanced','Enhanced Daniel is chosen over compact');
ok(pickDanielVoice([elo,compact,prem]).voiceURI===prem.voiceURI,'Premium Daniel is chosen over compact');
ok(pickDanielVoice([elo,compact]).name==='Daniel','compact Daniel is used when it is the only Daniel');
ok(pickDanielVoice([elo,serena,us])===null,'with no Daniel, no other voice is chosen');
ok(pickDanielVoice([])===null,'empty list returns null');
ok(/Daniel voice not found/.test(DANIEL_MISSING)&&/Spoken Content/.test(DANIEL_MISSING),'alert wording names the iPhone download path');

await new Promise(res=>{
  whenDanielReady({ getVoices:()=>[elo,enh], addEventListener(){}, removeEventListener(){} }, v=>{
    ok(v&&v.name==='Daniel Enhanced','whenDanielReady resolves immediately when Daniel is already present');
    res();
  });
});
const t0=Date.now();
await new Promise(res=>{
  whenDanielReady({ getVoices:()=>[elo,serena], addEventListener(){}, removeEventListener(){} }, v=>{
    ok(v===null,'whenDanielReady returns null after a short retry if Daniel is missing');
    ok(Date.now()-t0>=1400,'the retry waits before giving up');
    res();
  });
});
let later=[elo];
const synth={ getVoices:()=>later, addEventListener(ev,fn){ this._fn=fn; }, removeEventListener(){} };
const p=new Promise(res=>whenDanielReady(synth,v=>res(v)));
later=[elo,compact];
synth._fn&&synth._fn();
const arrived=await p;
ok(arrived&&arrived.name==='Daniel','whenDanielReady picks Daniel after voiceschanged');

console.log(`\nVoice picker: ${pass} passed, ${fail} failed`);
if(fails.length) console.log(fails.join('\n'));
process.exit(fail?1:0);
