/* Ultimate Sanctuary, version 3. Made for Ahsan Ali. Version 2 adds the Sound Sanctuary controls: session fade in, natural drift, bass warmth and the breathing guide. One page, sound packs loaded per world, offline per world.
   Every sound layer is a "doctor". The room holds a set number of doctors; extra invited doctors wait and can take turns. */
'use strict';
const VERSION=3, SKEY='ultimate-sanctuary-v1', SESS='ultimate-sanctuary-session-v1';
const $=id=>document.getElementById(id);
/* clamp(v,a,b) comes from conductor.js */
const rnd=(a,b)=>a+Math.random()*(b-a);
const pct=v=>Math.round(v)+' percent';
const g2=(v,max)=>Math.pow(Math.max(0,v)/100,2)*max;
function hold(p,t){ if(p.cancelAndHoldAtTime){ try{p.cancelAndHoldAtTime(t);return;}catch(e){} } const v=p.value; p.cancelScheduledValues(t); p.setValueAtTime(v,t); }
function setG(p,v,ctx,tc){ const t=ctx.currentTime; hold(p,t); p.setTargetAtTime(v,t,tc==null?0.15:tc); }
function rampTo(p,v,ctx,sec){ const t=ctx.currentTime; hold(p,t); p.linearRampToValueAtTime(v,t+Math.max(0.02,sec)); }
function makeIR(ctx,secs){ const sr=ctx.sampleRate,n=Math.floor(sr*secs),b=ctx.createBuffer(2,n,sr);
 for(let c=0;c<2;c++){ const d=b.getChannelData(c); let lp=0; for(let i=0;i<n;i++){ const t=i/sr; lp+=0.25*((Math.random()*2-1)-lp); d[i]=lp*Math.pow(1-i/n,2)*Math.exp(-t/1.1)*0.5; } } return b; }
let lastMsg=''; function say(m){ if(m===lastMsg) m=m+'\u00a0'; lastMsg=m; const s=$('status'); if(s) s.textContent=m; }
function minsWords(m){ m=Math.round(m); if(m<60) return m+' minute'+(m===1?'':'s'); const h=Math.floor(m/60), r=m%60; return h+' hour'+(h===1?'':'s')+(r?' '+r+' minute'+(r===1?'':'s'):''); }
function secsWords(s){ return s<90?Math.round(s)+' seconds':minsWords(s/60); }
function mb(b){ return (Math.round(b/1e5)/10)+' MB'; }
const EQUAL_IN=new Float32Array(32), EQUAL_OUT=new Float32Array(32); for(let i=0;i<32;i++){ EQUAL_IN[i]=Math.sin(Math.PI/2*i/31); EQUAL_OUT[i]=Math.cos(Math.PI/2*i/31); }

/* ---------- settings ---------- */
let MAN=null, LAY={}, WORLD={};
const SOLF=[[100,'100 hertz, low and soft'],[136.1,'136.1 hertz, the Om or Earth-year tone'],[174,'174 hertz solfeggio'],[285,'285 hertz solfeggio'],[396,'396 hertz solfeggio'],[417,'417 hertz solfeggio'],[432,'432 hertz'],[528,'528 hertz solfeggio'],[639,'639 hertz solfeggio'],[741,'741 hertz solfeggio'],[852,'852 hertz solfeggio'],[963,'963 hertz solfeggio']];
const BW_DEF={on:false,vol:25,carrier:136.1,beatStart:6,beatEnd:3,journey:40,curve:'linear',drift:true,driftHz:0.3,driftMin:8,bin:true,iso:false,isoVol:30,isoSame:true,isoCarrier:136.1,isoSoft:60,solf:0,solfVol:20};
/* Brainwave doctor slots: slot 1 keeps the key 'brainwave' and S.bw, so saved settings and presets still load; slots 2 to 8 are S.bwx. The carrier never drifts: an old saved carrierDrift value is ignored. */
const BW_N=8, BW_KEYS=['brainwave'].concat(Array.from({length:BW_N-1},(_,i)=>'brainwave'+(i+2)));
const isBw=k=>typeof k==='string'&&k.indexOf('brainwave')===0;
const bwNum=k=>k==='brainwave'?1:(+k.slice(9)||1);
function bwOf(k){ return k==='brainwave'?S.bw:(S.bwx&&S.bwx[k])||S.bw; }
const BW_CURVES=[['linear','A straight line'],['ease','Gentle at both ends, a smooth S'],['fast','Quick at first, then slowing down'],['slow','Slow at first, then quicker']];
function bwCurve(k){ return k==='ease'?(u=>u*u*(3-2*u)):k==='fast'?(u=>1-(1-u)*(1-u)):k==='slow'?(u=>u*u):(u=>u); }
const EXT_DEF={noise:{type:'brown',vol:0},bowl:{vol:0,pitch:87,every:60},gong:{vol:0,size:58,every:45},crystal:{vol:0,pitch:130.8,every:50},didg:{vol:0,pitch:73.4},tuned:{vol:0,root:'follow',scale:'penta',mix:'both',every:75,style:'city'},rec:{vol:0,every:90,mix:35}};
const HYP_DEF={xfeed:{on:true,depth:25,period:90},filt:{on:true,depth:25,period:120,style:'lowpass'},breath:{on:false,depth:15,bpm:6}};
function defaults(){ const s={v:1,master:70,out:'stereo',audioMode:'background',doctors:{cap:6,full:'swap',turns:true,turnMin:15,limiter:true,limit:60},
  layers:{},ens:normEns({}),ensPreset:'',bw:JSON.parse(JSON.stringify(BW_DEF)),bwx:Object.fromEntries(BW_KEYS.slice(1).map(k=>[k,JSON.parse(JSON.stringify(BW_DEF))])),hyp:JSON.parse(JSON.stringify(HYP_DEF)),timer:{min:0,fade:10},fadeIn:10,warmth:0,balance:0,imp:{},impOpts:{autoTrim:false,scanMin:20},extras:JSON.parse(JSON.stringify(EXT_DEF)),nat:{on:true,amount:40},guide:{rate:0,ratio:0.4,vol:30,speak:false},open:{},presets:[]};
 if(MAN) for(const l of MAN.layers) s.layers[l.key]=layerDefault(l); return s; }
/* default Clock and Fire mix matches Night Fire and the clock ensemble: fire 60, crickets 35, cicadas 25, wind 30, clocks 55 (measured here at the strip: fire about -20, clocks -25, crickets -30, wind -31, cicadas -39 decibels full scale) */
const FIRE_DEFAULT_ON=['clockfire.fire','clockfire.crickets','clockfire.cicadas','clockfire.wind','clockfire.clocks'];
function layerDefault(l){ const o={on:FIRE_DEFAULT_ON.includes(l.key),vol:l.key==='clockfire.cicadas'?25:l.vol==null?40:l.vol}; if(l.type==='event') o.interval=l.interval||600; if(l.type==='sequence') o.xfade=l.xfade||15; return o; }
function merge(base,o){ if(!o||typeof o!=='object') return base; for(const k in base){ if(!(k in o)) continue; const b=base[k], v=o[k];
  if(b&&typeof b==='object'&&!Array.isArray(b)) base[k]=merge(b,v); else if(typeof v===typeof b||b==null) base[k]=v; } return base; }
function normS(o){ const s=defaults(); merge(s,o||{}); if(o&&o.layers) for(const k in s.layers) if(o.layers[k]) merge(s.layers[k],o.layers[k]); s.ens=normEns(o&&o.ens||{}); if(o&&o.imp&&typeof o.imp==='object') s.imp=JSON.parse(JSON.stringify(o.imp)); if(o&&Array.isArray(o.presets)) s.presets=o.presets.slice(0,30); s.doctors.cap=clamp(+s.doctors.cap||6,1,24); return s; }
let S={ens:normEns({}),device:'',out:'stereo'};
function load(){ try{ return normS(JSON.parse(localStorage.getItem(SKEY))); }catch(e){ return normS(null); } }
function save(){ try{ localStorage.setItem(SKEY,JSON.stringify(S)); }catch(e){} }

/* ---------- downloads, decoding ---------- */
const RAW={}, RAWP={}, loadErrors=[];
function fileUrl(w,f){ return WORLD[w].base+f; }
async function fetchRaw(url){ if(RAW[url]) return RAW[url]; if(RAWP[url]) return RAWP[url];
 return RAWP[url]=(async()=>{ let err; for(let a=0;a<3;a++){ try{ const r=await fetch(url,{mode:'cors'}); if(!r.ok) throw new Error('HTTP '+r.status); const b=await r.arrayBuffer(); RAW[url]=b; delete RAWP[url]; return b; }catch(e){ err=e; await new Promise(r=>setTimeout(r,1200*(a+1))); } } delete RAWP[url]; loadErrors.push(url); throw err; })(); }
function decode(ctx,ab){ return new Promise(res=>{ let done=false; const fin=b=>{ if(done) return; done=true; res(b||null); };
 try{ const p=ctx.decodeAudioData(ab.slice(0),b=>fin(b),()=>fin(null)); if(p&&p.then) p.then(fin,()=>fin(null)); }catch(e){ fin(null); } }); }
function normGain(f,target){ return clamp(Math.pow(10,((target||-23)-f.lufs)/20),0.05,6); }

/* ---------- noise for the synthesised doctors ---------- */
const NOISE={};
function noiseBuf(ctx,kind){ if(NOISE[kind]) return NOISE[kind]; const sr=ctx.sampleRate, n=sr*12, b=ctx.createBuffer(2,n,sr);
 for(let c=0;c<2;c++){ const d=b.getChannelData(c); let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,br=0;
  for(let i=0;i<n;i++){ const w=Math.random()*2-1;
   if(kind==='brown'){ br=(br+0.02*w)/1.02; d[i]=br*3.5; }
   else if(kind==='white'){ d[i]=w*0.35; }
   else { b0=0.99886*b0+w*0.0555179; b1=0.99332*b1+w*0.0750759; b2=0.969*b2+w*0.153852; b3=0.8665*b3+w*0.3104856; b4=0.55*b4+w*0.5329522; b5=-0.7616*b5-w*0.016898; d[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11; b6=w*0.115926; } }
  const F=Math.floor(sr*0.5); for(let i=0;i<F;i++){ const a=i/F; d[n-F+i]=d[n-F+i]*Math.cos(a*Math.PI/2)+d[i]*Math.sin(a*Math.PI/2); }
 }
 return NOISE[kind]=b; }
function lfo(ctx,periodSec,amount,target){ const o=ctx.createOscillator(); o.frequency.value=1/periodSec; const g=ctx.createGain(); g.gain.value=amount; o.connect(g); if(target) g.connect(target); o.start(); return {o,g}; }

/* ---------- the engine: mix -> filter drift -> crossfeed modulation -> breathing -> sleep timer -> master -> safety -> stereo or mono ---------- */
const SAFETY=(()=>{ const n=4097,c=new Float32Array(n); for(let i=0;i<n;i++){ const x=i/(n-1)*2-1,a=Math.abs(x); const y=a<=0.75?a:0.75+0.19*Math.tanh((a-0.75)/0.19); c[i]=Math.sign(x)*Math.min(y,0.93); } return c; })();
class Engine{
 constructor(ctx){ this.ctx=ctx; const c=ctx; this.render=false;
  const st=n=>{ n.channelCount=2; n.channelCountMode='explicit'; n.channelInterpretation='speakers'; return n; };
  this.mix=st(c.createGain()); this.duck=c.createGain();
  this.lp=c.createBiquadFilter(); this.lp.type='lowpass'; this.lp.Q.value=0.5; this.lp.frequency.value=20000;
  this.pk=c.createBiquadFilter(); this.pk.type='peaking'; this.pk.Q.value=0.8; this.pk.frequency.value=900; this.pk.gain.value=0;
  this.lpA=lfo(c,120,0,this.lp.detune); this.lpB=lfo(c,120*1.618,0,this.lp.detune); this.pkA=lfo(c,97,0,this.pk.detune); this.pkB=lfo(c,97*1.618,0,this.pk.detune);
  this.mix.connect(this.lp); this.lp.connect(this.pk);
  this.split=c.createChannelSplitter(2); this.merge=c.createChannelMerger(2); const pre=st(c.createGain()); this.warm=c.createBiquadFilter(); this.warm.type='lowshelf'; this.warm.frequency.value=140; this.warm.gain.value=0; this.pk.connect(this.warm); this.warm.connect(pre); pre.connect(this.split);
  const G=()=>c.createGain(); this.gLL=G(); this.gRR=G(); this.gRL=G(); this.gLR=G();
  this.split.connect(this.gLL,0); this.gLL.connect(this.merge,0,0); this.split.connect(this.gRL,1); this.gRL.connect(this.merge,0,0);
  this.split.connect(this.gRR,1); this.gRR.connect(this.merge,0,1); this.split.connect(this.gLR,0); this.gLR.connect(this.merge,0,1);
  this.xA=lfo(c,90,0,this.gRL.gain); this.xAi=c.createGain(); this.xAi.gain.value=-1; this.xA.g.connect(this.xAi); this.xAi.connect(this.gLL.gain);
  this.xB=lfo(c,90*1.37,0,this.gLR.gain); this.xBi=c.createGain(); this.xBi.gain.value=-1; this.xB.g.connect(this.xBi); this.xBi.connect(this.gRR.gain);
  this.breath=st(c.createGain()); this.merge.connect(this.breath); this.br=lfo(c,10,0,this.breath.gain);
  this.timerG=st(c.createGain()); this.breath.connect(this.timerG);
  this.fadeG=st(c.createGain()); this.timerG.connect(this.fadeG);
  this.bgG=c.createGain(); this.bgG.gain.value=0; this.bgG.connect(this.timerG); this.nextBreath=0;
  this.masterG=st(c.createGain()); this.fadeG.connect(this.masterG);
  this.comp=c.createDynamicsCompressor(); this.comp.threshold.value=-10; this.comp.knee.value=8; this.comp.ratio.value=4; this.comp.attack.value=0.01; this.comp.release.value=0.4;
  this.safe=c.createWaveShaper(); this.safe.curve=SAFETY; this.balance=c.createStereoPanner?c.createStereoPanner():null; if(this.balance){ this.masterG.connect(this.balance); this.balance.connect(this.comp); } else this.masterG.connect(this.comp); this.comp.connect(this.safe);
  this.stG=c.createGain(); this.monoG=c.createGain(); this.safe.connect(this.stG);
  const ms=c.createChannelSplitter(2), sum=c.createGain(), mm=c.createChannelMerger(2); sum.gain.value=0.5; this.safe.connect(ms); ms.connect(sum,0); ms.connect(sum,1); sum.connect(mm,0,0); sum.connect(mm,0,1); mm.connect(this.monoG);
  this.output=st(c.createGain()); this.stG.connect(this.output); this.monoG.connect(this.output);
  this.ext=new Extras(this); this.applyAll(); }
 applyAll(){ this.applyMaster(); this.applyOut(); this.applyHyp(); this.applyWarm(); this.applyGuide(); this.applyBalance(); if(this.ext) this.ext.apply(); }
 applyBalance(){ if(this.balance) setG(this.balance.pan,clamp((+S.balance||0)/100,-1,1),this.ctx,0.2); }
 applyWarm(){ setG(this.warm.gain,clamp(+S.warmth||0,0,9),this.ctx,0.3); }
 applyGuide(){ setG(this.bgG.gain,g2(S.guide.vol,0.6),this.ctx,0.2); }
 startFade(sec){ const p=this.fadeG.gain, t=this.ctx.currentTime; hold(p,t); p.setValueAtTime(0,t); p.linearRampToValueAtTime(1,t+Math.max(0.05,sec)); this.nextBreath=0; }
 schedGuide(until){ const c=this.ctx, G=S.guide, r=+G.rate; if(!r||c.state!=='running'){ this.nextBreath=0; return; }
  if(this.nextBreath<c.currentTime+0.1) this.nextBreath=c.currentTime+0.3;
  while(this.nextBreath<until){ const t=this.nextBreath, cyc=60/r, inn=cyc*clamp(+G.ratio||0.5,0.3,0.6), out=cyc-inn;
   this.guideTone(t,inn,true); this.guideTone(t+inn,out,false);
   if(G.speak&&'speechSynthesis' in window){ const now=c.currentTime; const sp=(w,at)=>setTimeout(()=>{ try{ const pick=window.pickDanielVoice; const v=pick?pick((speechSynthesis.getVoices&&speechSynthesis.getVoices())||[]):null; if(!v) return; const u=new SpeechSynthesisUtterance(w); u.rate=0.7; u.volume=0.6; u.lang=v.lang||'en-GB'; try{ u.voice=v; }catch(e){} speechSynthesis.speak(u); }catch(e){} },Math.max(0,(at-now)*1000)); sp('in',t); sp('out',t+inn); }
   this.nextBreath=t+cyc; } }
 guideTone(t,d,up){ const c=this.ctx, f0=up?185:247, f1=up?247:165, g=c.createGain(); g.gain.setValueAtTime(0,t); const N=48, cv=new Float32Array(N); for(let i=0;i<N;i++){ const x=i/(N-1); cv[i]=Math.pow(Math.sin(Math.PI*x),1.4)*0.9; }
  g.gain.setValueCurveAtTime(cv,t+0.001,Math.max(0.2,d-0.05)); g.connect(this.bgG);
  for(const [m,a] of [[1,1],[2,0.18],[3,0.05]]){ const o=c.createOscillator(); o.frequency.setValueAtTime(f0*m,t); o.frequency.linearRampToValueAtTime(f1*m,t+d); const og=c.createGain(); og.gain.value=a*0.5; o.connect(og); og.connect(g); o.start(t); o.stop(t+d+0.1); } }
 applyMaster(){ setG(this.masterG.gain,g2(S.master,1.5),this.ctx,0.2); }
 applyOut(){ const m=S.out==='mono'; S.device=m?'phone':''; setG(this.stG.gain,m?0:1,this.ctx,0.25); setG(this.monoG.gain,m?1:0,this.ctx,0.25); }
 applyHyp(){ const c=this.ctx, H=S.hyp, T=0.6;
  const d=H.xfeed.on?clamp(H.xfeed.depth,0,100)/100*0.5:0, P=clamp(H.xfeed.period,20,600);
  setG(this.gRL.gain,d/2,c,T); setG(this.gLR.gain,d/2,c,T); setG(this.gLL.gain,1-d/2,c,T); setG(this.gRR.gain,1-d/2,c,T);
  setG(this.xA.g.gain,d/2,c,T); setG(this.xB.g.gain,d/2,c,T); this.xA.o.frequency.setValueAtTime(1/P,c.currentTime); this.xB.o.frequency.setValueAtTime(1/(P*1.37),c.currentTime);
  const F=H.filt, fd=F.on?clamp(F.depth,0,100)/100:0, FP=clamp(F.period,20,900), lpOn=F.on&&F.style==='lowpass', pkOn=F.on&&F.style==='band';
  setG(this.lp.frequency,lpOn?6500:20000,c,T); setG(this.lpA.g.gain,lpOn?fd*1200:0,c,T); setG(this.lpB.g.gain,lpOn?fd*1200:0,c,T);
  setG(this.pk.gain,pkOn?2+fd*5:0,c,T); setG(this.pkA.g.gain,pkOn?fd*1300:0,c,T); setG(this.pkB.g.gain,pkOn?fd*1300:0,c,T);
  for(const [o,k] of [[this.lpA,1],[this.lpB,1.618],[this.pkA,1],[this.pkB,1.618]]) o.o.frequency.setValueAtTime(1/(FP*k),c.currentTime);
  const B=H.breath, a=B.on?clamp(B.depth,0,100)/100*0.5:0; setG(this.breath.gain,1-a/2,c,T); setG(this.br.g.gain,a/2,c,T); this.br.o.frequency.setValueAtTime(clamp(B.bpm,2,12)/60,c.currentTime); }
 hypState(){ return {gLL:this.gLL.gain.value,gRL:this.gRL.gain.value,xA:this.xA.g.gain.value,lpF:this.lp.frequency.value,lpDepth:this.lpA.g.gain.value,pkGain:this.pk.gain.value,breath:this.br.g.gain.value,stereo:this.stG.gain.value,mono:this.monoG.gain.value}; }
 set(p,v,init){ if(init) p.setValueAtTime(v,this.ctx.currentTime); else setG(p,v,this.ctx); }
}

/* ---------- extras from Sound Sanctuary, all synthesised in the app: noise bed, singing bowl, gong bath, crystal bowl, didgeridoo drone ---------- */
class Extras{
 constructor(eng){ const c=this.c=eng.ctx; this.bus=c.createGain(); this.bus.connect(eng.mix);
  const G=()=>{ const g=c.createGain(); g.gain.value=0; g.connect(this.bus); return g; };
  this.bowlG=G(); this.gongG=G(); this.crysG=G(); this.didgG=G(); this.noiseG=G(); this.tunG=G(); this.recG=G(); this.nextS={tun:0,rec:0}; this.recBuf={}; this.next={bowl:0,gong:0,crys:0}; this.noise=null; this.noiseType=null; this.didg=null;
  const sr=c.sampleRate, n=Math.floor(sr*0.05); this.click=c.createBuffer(1,n,sr); const d=this.click.getChannelData(0); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(n/6)); }
 apply(){ if(!playing) return; const X=S.extras, c=this.c, M=IMP.mult('brainwave'); setG(this.bowlG.gain,g2(X.bowl.vol*M,1),c,0.2); setG(this.gongG.gain,g2(X.gong.vol*M,1),c,0.2); setG(this.crysG.gain,g2(X.crystal.vol*M,1),c,0.2); setG(this.didgG.gain,g2(X.didg.vol*M,0.5),c,0.3); setG(this.noiseG.gain,g2(X.noise.vol*M,0.6),c,0.3); this.setNoise(); this.setDidg(); setG(this.tunG.gain,g2(X.tuned.vol*M,1),c,0.2); setG(this.recG.gain,g2(X.rec.vol*M,1),c,0.2); }
 silence(){ const c=this.c, t=c.currentTime; for(const g of [this.bowlG,this.gongG,this.crysG,this.didgG,this.noiseG,this.tunG,this.recG]) setG(g.gain,0,c,0.4); this.next={bowl:0,gong:0,crys:0}; this.nextS={tun:0,rec:0};
  if(this.noise){ try{ this.noise.stop(t+2.5); }catch(e){} this.noise=null; this.noiseType=null; } if(this.didg){ const o=this.didg; this.didg=null; setTimeout(()=>{ [o.o,o.sub,...o.lfos].forEach(x=>{ try{x.stop();}catch(e){} }); },2500); } }
 setNoise(){ const c=this.c, X=S.extras.noise;
  if(X.vol>0&&(!this.noise||this.noiseType!==X.type)){ if(this.noise){ try{ this.noise.stop(c.currentTime+1); }catch(e){} }
   const src=c.createBufferSource(); src.buffer=noiseBuf(c,X.type); src.loop=true; src.connect(this.noiseG); src.start(); this.noise=src; this.noiseType=X.type; }
  else if(!(X.vol>0)&&this.noise){ try{ this.noise.stop(c.currentTime+1.5); }catch(e){} this.noise=null; this.noiseType=null; } }
 setDidg(){ const c=this.c, now=c.currentTime, X=S.extras.didg, f=parseFloat(X.pitch)||73.4;
  if(X.vol>0&&!this.didg){ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=f; const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=700; lp.Q.value=0.8;
   const amp=c.createGain(); amp.gain.value=0.8; o.connect(lp); lp.connect(amp); const mix=c.createGain(); amp.connect(mix); const lfos=[];
   [[380,0.07,140],[1100,0.045,350],[2200,0.11,500]].forEach(([fc,rate,dep],k)=>{ const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=fc; bp.Q.value=6; const bg=c.createGain(); bg.gain.value=k?0.9:1.4; amp.connect(bp); bp.connect(bg); bg.connect(mix);
    const l=c.createOscillator(); l.frequency.value=rate; const lg=c.createGain(); lg.gain.value=dep; l.connect(lg); lg.connect(bp.frequency); lfos.push(l); });
   const al=c.createOscillator(); al.frequency.value=0.09; const ag=c.createGain(); ag.gain.value=0.2; al.connect(ag); ag.connect(amp.gain); lfos.push(al);
   const pl=c.createOscillator(); pl.frequency.value=1.25; const pg=c.createGain(); pg.gain.value=0.06; pl.connect(pg); pg.connect(amp.gain); lfos.push(pl);
   const sub=c.createOscillator(); sub.frequency.value=f; const sg=c.createGain(); sg.gain.value=0.25; sub.connect(sg); sg.connect(mix);
   const g=c.createGain(); g.gain.setValueAtTime(0,now); g.gain.linearRampToValueAtTime(1,now+4); mix.connect(g); g.connect(this.didgG); [o,sub,...lfos].forEach(x=>x.start(now)); this.didg={o,sub,g,lfos}; }
  if(this.didg&&!(X.vol>0)){ const o=this.didg; this.didg=null; setTimeout(()=>{ [o.o,o.sub,...o.lfos].forEach(x=>{ try{x.stop();}catch(e){} }); },2500); }
  if(this.didg){ const fq=this.didg.o.frequency; if(Math.abs(fq.value-f)>0.01){ hold(fq,now); fq.linearRampToValueAtTime(f,now+1.5); hold(this.didg.sub.frequency,now); this.didg.sub.frequency.linearRampToValueAtTime(f,now+1.5); } } }
 out(bus,pw){ const c=this.c, out=c.createGain(); out.gain.value=rnd(0.7,1); if(c.createStereoPanner){ const pn=c.createStereoPanner(); pn.pan.value=rnd(-pw,pw); out.connect(pn); pn.connect(bus); } else out.connect(bus); return out; }
 strikeBowl(t){ const c=this.c; let p=parseFloat(S.extras.bowl.pitch)||87; if(Math.random()<0.25) p*=1.5; const out=this.out(this.bowlG,0.45);
  const R=[1,2.76,5.4,8.9], A=[0.55,0.3,0.12,0.05], T=[24,13,7,3.5], B=[0.7,1.3,2.1,3.1], k=p<120?1.3:1;
  for(let i=0;i<4;i++){ const f=p*R[i]; if(f>6000) continue; for(const d of [-B[i]/2,B[i]/2]){ const o=c.createOscillator(); o.frequency.value=f+d; const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(A[i]*0.5,t+0.012); g.gain.setTargetAtTime(0,t+0.012,T[i]*k*rnd(0.85,1.15)); o.connect(g); g.connect(out); o.start(t); o.stop(t+T[i]*k*6); } }
  const sc=c.createBufferSource(); sc.buffer=this.click; sc.playbackRate.value=0.6; const g=c.createGain(); g.gain.value=0.08; sc.connect(g); g.connect(out); sc.start(t); }
 strikeGong(t){ const c=this.c, base=(parseFloat(S.extras.gong.size)||58)*rnd(0.97,1.03), swell=Math.random()<0.3, out=this.out(this.gongG,0.3); let r=1;
  for(let i=0;i<26;i++){ const f=base*r; if(f>5000) break; const a=0.32/Math.pow(1+i,0.75), tau=Math.max(3,32*Math.pow(base/f,0.55))*rnd(0.8,1.2), bloom=Math.min(7,0.02+0.9*Math.log2(f/base+1)*rnd(0.5,1.2)), att=swell?rnd(5,9):bloom, pairs=i<5?[-rnd(0.2,0.9),rnd(0.2,0.9)]:[0];
   for(const d of pairs){ const o=c.createOscillator(); o.frequency.value=f+d; const g=c.createGain(), amp=a/pairs.length; g.gain.setValueAtTime(0,t);
    if(i<3&&!swell){ g.gain.linearRampToValueAtTime(amp*0.6,t+0.03); g.gain.linearRampToValueAtTime(amp,t+0.03+att); } else g.gain.linearRampToValueAtTime(amp,t+0.03+att);
    g.gain.setTargetAtTime(0,t+0.03+att,tau); o.connect(g); g.connect(out); o.start(t); o.stop(t+0.03+att+tau*4.5); }
   r*=rnd(1.10,1.32); }
  if(!swell){ const sc=c.createBufferSource(); sc.buffer=this.click; sc.playbackRate.value=0.35; const g=c.createGain(); g.gain.value=0.25; sc.connect(g); g.connect(out); sc.start(t); } }
 strikeCrystal(t){ const c=this.c; let p=parseFloat(S.extras.crystal.pitch)||130.8; if(Math.random()<0.25) p*=1.5; const out=this.out(this.crysG,0.5), att=rnd(0.4,2.5);
  for(const [m,a,tau,d] of [[1,1,rnd(35,55),rnd(0.15,0.5)],[3,0.06,15,0.8],[5.02,0.015,7,1.2]]) for(const dd of [-d/2,d/2]){ const o=c.createOscillator(); o.frequency.value=p*m+dd; const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(a*0.5,t+att); g.gain.setTargetAtTime(0,t+att,tau); o.connect(g); g.connect(out); o.start(t); o.stop(t+att+tau*5); } }
 now(kind){ const t=this.c.currentTime+0.05; if(kind==='bowl') this.strikeBowl(t); else if(kind==='gong') this.strikeGong(t); else this.strikeCrystal(t); }
 schedule(until){ const c=this.c, X=S.extras, now=c.currentTime;
  for(const [k,key,fn] of [['bowl','bowl','strikeBowl'],['gong','gong','strikeGong'],['crys','crystal','strikeCrystal']]){ const x=X[key];
   if(!(x.vol>0)){ this.next[k]=0; continue; } if(!this.next[k]||this.next[k]<now) this.next[k]=now+rnd(3,8);
   while(this.next[k]<until){ this[fn](this.next[k]); this.next[k]+=x.every*rnd(0.6,1.4); } } this.scheduleSets(until); }
}

/* ---------- bowl sets (December 2026) ----------
   Tuned synthesised set: from the City and Country Sanctuary (cityland-drift), the best-tuned synthesised bowls found. Whole-number (just intonation) ratios of one root, so the bowls blend without clashing; the root follows the first brainwave tone's carrier by whole octaves, or is fixed to A 220, C 264, D 293.3, G 196 or A 216 (the 432 tuning). Singing bowls use the inharmonic partial ratios 1, 2.76, 5.4 and 8.9 with beating pairs (the gentle wah of a real bowl); crystal bowls are almost pure tones with a soft mallet attack and a very long ring.
   Recorded set: the five real recordings from Cosmic Sanctuary version 2 (two crystal, three Tibetan), credits in packs/bowls/BOWL-CREDITS.txt and in the credits page. Pitches below were estimated by spectrum analysis. */
const BOWL_KEYS={follow:['Follow the first brainwave tone, kept in step with it',0],A:['A, 220 hertz',220],C:['C, 264 hertz, just-tuned to A 220',264],D:['D, 293.3 hertz, just-tuned to A 220',293.33],G:['G, 196 hertz',196],A432:['A, 216 hertz, the 432 tuning',216]};
const BOWL_SCALES={penta:{name:'Gentle pentatonic, just intonation (default)',sing:[[0.5,0.6],[0.75,1],[1,3],[9/8,1],[5/4,2],[3/2,3],[2,1.5]],crys:[[2,3],[5/2,1],[3,2],[4,1]]},pure:{name:'Pure: root, fifth and octaves only',sing:[[0.5,0.7],[0.75,1],[1,3],[3/2,3],[2,1.5]],crys:[[2,3],[3,2],[4,1]]}};
const REC_BOWLS=[
 {id:'crystal_a',kind:'crystal',name:'Crystal singing bowls, a set of several bowls (about G 399 hertz, with E 333, B 498 and A 444 ringing)'},
 {id:'crystal_b',kind:'crystal',name:'Quartz crystal singing bowl (A, about 441 hertz, with A 222 below)'},
 {id:'tibetan_a',kind:'tibetan',name:'Tibetan singing bowl, deep (about 159 hertz, a flat E, with a partial near 468)'},
 {id:'tibetan_b',kind:'tibetan',name:'Tibetan bowl, centre strike (about 276 hertz, C sharp, with partials near 780 and 1470)'},
 {id:'tibetan_c',kind:'tibetan',name:'Tibetan singing bowl, one strike (about 168 hertz, E, with partials near 483 and 912)'}];
const NOTE_NAMES=['C','C sharp','D','D sharp','E','F','F sharp','G','G sharp','A','A sharp','B'];
function noteName(f){ const n=69+12*Math.log2(f/440), r=Math.round(n), ct=Math.round((n-r)*100); return NOTE_NAMES[((r%12)+12)%12]+' '+(Math.floor(r/12)-1)+(Math.abs(ct)>=5?(ct>0?', '+ct+' cents sharp':', '+(-ct)+' cents flat'):''); }
function bowlRoot(c){ let r=clamp(+c||220,20,4000); while(r<130) r*=2; while(r>=260) r/=2; return r; }
function tunedRoot(){ const k=BOWL_KEYS[S.extras.tuned.root]||BOWL_KEYS.follow; return bowlRoot(k[1]||bwOf('brainwave').carrier); }
function tunedSetWords(){ const T=S.extras.tuned, root=tunedRoot(), sc=BOWL_SCALES[T.scale]||BOWL_SCALES.penta; const f=a=>a.map(([m])=>(Math.round(root*m*10)/10)+' hertz, '+noteName(root*m)).join('; ');
 return 'Root '+(Math.round(root*10)/10)+' hertz, '+noteName(root)+'. Singing bowls: '+f(sc.sing)+'. Crystal bowls: '+f(sc.crys)+'.'; }
function pickW(list,u){ const tot=list.reduce((a,x)=>a+x[1],0); let acc=0; for(const x of list){ acc+=x[1]/tot; if(u<acc) return x[0]; } return list[list.length-1][0]; }
Object.assign(Extras.prototype,{
 scheduleSets(until){ const c=this.c, X=S.extras, now=c.currentTime;
  const T=X.tuned; if(T.vol>0){ if(!this.nextS.tun||this.nextS.tun<now) this.nextS.tun=now+rnd(3,8); const ev=T.every*(T.style==='country'?1.7:1); while(this.nextS.tun<until){ this.tunedStrike(this.nextS.tun); this.nextS.tun+=ev*rnd(0.6,1.4); } } else this.nextS.tun=0;
  const R=X.rec; if(R.vol>0){ if(!this.nextS.rec||this.nextS.rec<now) this.nextS.rec=now+rnd(4,10); while(this.nextS.rec<until){ this.recStrike(this.nextS.rec); this.nextS.rec+=R.every*rnd(0.6,1.4); } } else this.nextS.rec=0; },
 tunedStrike(t,force){ const T=S.extras.tuned, sc=BOWL_SCALES[T.scale]||BOWL_SCALES.penta, share=T.mix==='singing'?0:T.mix==='crystal'?1:0.3, crystal=force?force==='crystal':Math.random()<share;
  const m=pickW(crystal?sc.crys:sc.sing,Math.random()), f=tunedRoot()*m, country=T.style==='country', dk=country?1.5:1, pw=country?1:0.7;
  if(crystal) this.tunedCrystal(t,f,dk,pw); else this.tunedSing(t,f,dk,pw); },
 tunedSing(t,freq,dk,pw){ const c=this.c, out=this.out(this.tunG,pw), R=[1,2.76,5.4,8.9], A=[0.6,0.16,0.05,0.015], T=[22,12,6.5,3.2], B=[0.6,1.2,2,3], k=(freq<150?1.25:1)*dk;
  for(let i=0;i<4;i++){ const f=freq*R[i]; if(f>7000) continue; for(const d of [-B[i]/2,B[i]/2]){ const o=c.createOscillator(); o.frequency.value=f+d; const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(A[i]*0.5,t+0.015); g.gain.setTargetAtTime(0,t+0.015,T[i]*k*rnd(0.85,1.15)); o.connect(g); g.connect(out); o.start(t); o.stop(t+T[i]*k*6); } }
  const s=c.createBufferSource(); s.buffer=this.click; s.playbackRate.value=0.6; const bf=c.createBiquadFilter(); bf.type='bandpass'; bf.frequency.value=Math.min(4000,freq*4); bf.Q.value=2; const g=c.createGain(); g.gain.value=0.2; s.connect(bf); bf.connect(g); g.connect(out); s.start(t); },
 tunedCrystal(t,freq,dk,pw){ const c=this.c, out=this.out(this.tunG,pw), att=rnd(0.3,1.6);
  for(const [m,a,tau,d] of [[1,1,rnd(28,42)*dk,rnd(0.15,0.45)],[3,0.05,12*dk,0.8],[5.02,0.012,6*dk,1.2]]){ if(freq*m>9000) continue; for(const dd of [-d/2,d/2]){ const o=c.createOscillator(); o.frequency.value=freq*m+dd; const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(a*0.5,t+att); g.gain.setTargetAtTime(0,t+att,tau); o.connect(g); g.connect(out); o.start(t); o.stop(t+att+tau*5); } } },
 recLoad(id){ if(!this.recBuf[id]){ const c=this.c; this.recBuf[id]=fetch(new URL('packs/bowls/'+id+'.mp3',document.baseURI)).then(r=>{ if(!r.ok) throw new Error('bowl'); return r.arrayBuffer(); }).then(ab=>new Promise((res,rej)=>c.decodeAudioData(ab,res,rej))).then(buf=>{ const d=buf.getChannelData(0); let ss=0,n=0; for(let i=0;i<d.length;i+=7){ ss+=d[i]*d[i]; n++; } const rms=Math.sqrt(ss/Math.max(1,n))||0.05; return {buf,scale:clamp(0.06/rms,0.2,6)}; }).catch(()=>null); } return this.recBuf[id]; },
 recStrike(t,id){ const R=S.extras.rec; if(!id){ const crystal=Math.random()*100<R.mix, list=REC_BOWLS.filter(b=>(b.kind==='crystal')===crystal); id=list[(Math.random()*list.length)|0].id; }
  this.recLoad(id).then(b=>{ if(!b||!playing) return; const c=this.c, s=c.createBufferSource(); s.buffer=b.buf; const g=c.createGain(); g.gain.value=b.scale*rnd(0.8,1); let dst=this.recG; if(c.createStereoPanner){ const pn=c.createStereoPanner(); pn.pan.value=rnd(-0.6,0.6); g.connect(pn); pn.connect(dst); } else g.connect(dst); s.connect(g); s.start(Math.max(c.currentTime+0.02,t)); }); }
});

/* ---------- a doctor's channel strip: input -> gentle limiter (or bypass) -> volume -> presence -> mix ---------- */
class Strip{
 constructor(eng){ const c=eng.ctx; this.c=c; this.in=c.createGain(); this.comp=c.createDynamicsCompressor(); this.byp=c.createGain(); this.lim=c.createGain();
  this.vol=c.createGain(); this.pres=c.createGain(); this.pres.gain.value=0; this.dg=c.createGain(); this.pan=c.createStereoPanner?c.createStereoPanner():null; this.nextDrift=0; this.drift='full';
  this.in.connect(this.comp); this.comp.connect(this.lim); this.in.connect(this.byp); this.lim.connect(this.vol); this.byp.connect(this.vol); this.vol.connect(this.pres); this.pres.connect(this.dg); if(this.pan){ this.dg.connect(this.pan); this.pan.connect(eng.mix); } else this.dg.connect(eng.mix);
  this.comp.knee.value=10; this.comp.ratio.value=6; this.comp.attack.value=0.02; this.comp.release.value=0.9; this.applyLimiter(true); }
 applyLimiter(init){ const on=S.doctors.limiter, th=-30+clamp(S.doctors.limit,0,100)*0.24;
  this.comp.threshold.value=th; const mk=on?Math.pow(10,(-th*0.25)/20):1;
  if(init){ this.lim.gain.value=on?mk:0; this.byp.gain.value=on?0:1; } else { setG(this.lim.gain,on?mk:0,this.c,0.3); setG(this.byp.gain,on?0:1,this.c,0.3); } }
 setVol(v,init){ const g=g2(v,2); if(init) this.vol.gain.value=g; else setG(this.vol.gain,g,this.c,0.2); }
 fadeIn(sec){ rampTo(this.pres.gain,1,this.c,sec); }
 fadeOut(sec){ rampTo(this.pres.gain,0,this.c,sec); }
 disconnect(){ try{ this.pres.disconnect(); }catch(e){} try{ this.dg.disconnect(); }catch(e){} try{ if(this.pan) this.pan.disconnect(); }catch(e){} }
 /* natural drift: the doctor slowly swells, fades and moves from side to side, on the audio clock. settle=true glides back to the middle. */
 driftStep(settle){ if(this.drift==='none') return; const c=this.c, t=c.currentTime, N=S.nat, amt=(N.on&&!settle)?clamp(N.amount,0,100)/100:0, seg=settle?3:rnd(12,35);
  hold(this.dg.gain,t); const gt=this.drift==='none'?1:1-amt*rnd(0.1,0.6); this.dg.gain.linearRampToValueAtTime(gt,t+seg);
  if(this.pan&&this.drift==='full'){ hold(this.pan.pan,t); this.pan.pan.linearRampToValueAtTime(amt?rnd(-1,1)*0.7*amt:0,t+seg); }
  this.nextDrift=t+seg; (this.hist=this.hist||[]).push([+t.toFixed(1),this.drift,+gt.toFixed(2),settle?1:0]); if(this.hist.length>6) this.hist.shift(); }
}

/* ---------- players ---------- */
const LOOKAHEAD=30;
class BedPlayer{ // random sections of the layer's files, joined with long equal-power crossfades, so nothing repeats exactly
 constructor(eng,L,strip){ this.c=eng.ctx; this.L=L; this.bufs=new Map(); this.decoding=new Set(); this.nextT=0; this.last=-1; this.lastOff=-1; this.srcs=[]; this.alive=true; this.chunks=0;
  this.maxDec=Math.min(3,L.files.length); this.out=this.c.createGain(); this.out.connect(strip.in); }
 url(i){ return fileUrl(this.L.world,this.L.files[i].f); }
 async load(){ const r=await Promise.all(this.L.files.map((f,i)=>fetchRaw(this.url(i)).catch(()=>null))); if(!r.some(x=>x)) throw new Error('no audio'); this.fill(); }
 fill(){ if(!this.alive) return; const idx=this.L.files.map((_,i)=>i).filter(i=>!this.bufs.has(i)&&!this.decoding.has(i)&&RAW[this.url(i)]);
  while(this.bufs.size+this.decoding.size<this.maxDec&&idx.length){ const i=idx.splice(Math.floor(Math.random()*idx.length),1)[0]; this.decoding.add(i);
   decode(this.c,RAW[this.url(i)]).then(b=>{ this.decoding.delete(i); if(b&&this.alive) this.bufs.set(i,b); }); } }
 rotate(){ // at most three sections decoded at once, for the iPhone's memory; swap one now and then
  if(this.L.files.length<=this.maxDec||this.bufs.size<this.maxDec) return; const inUse=new Set(this.srcs.map(s=>s._i)); const cand=[...this.bufs.keys()].filter(i=>!inUse.has(i)&&i!==this.last);
  if(cand.length){ this.bufs.delete(cand[Math.floor(Math.random()*cand.length)]); this.fill(); } }
 schedule(until){ if(!this.alive||!this.bufs.size) return; const now=this.c.currentTime; if(this.nextT<now+0.05) this.nextT=now+0.1;
  let guard=0; const L=this.L;
  while(this.nextT<until&&guard++<8){ const keys=[...this.bufs.keys()]; let i=keys[Math.floor(Math.random()*keys.length)]; if(keys.length>1&&i===this.last) i=keys[(keys.indexOf(i)+1)%keys.length];
   const b=this.bufs.get(i), f=L.files[i], xf=Math.min(L.xfade||4,b.duration/6); let len=rnd(L.minLen||15,L.maxLen||40); len=Math.min(len,b.duration-2*xf-0.2); if(len<xf+0.2) len=Math.max(xf+0.2,b.duration-2*xf-0.1);
   const span=Math.max(0.1,b.duration-len-xf-0.1); let off=rnd(0,span); if(this.bufs.size===1&&this.lastOff>=0&&Math.abs(off-this.lastOff)<len*0.5) off=(off+span*0.5)%span;
   const t=this.nextT, s=this.c.createBufferSource(); s.buffer=b; s.playbackRate.value=1+rnd(-0.003,0.003); s._i=i;
   const g=this.c.createGain(), ng=normGain(f); g.gain.value=0; s.connect(g); g.connect(this.out);
   try{ g.gain.setValueCurveAtTime(EQUAL_IN.map(x=>x*ng),t,xf); g.gain.setValueAtTime(ng,t+len); g.gain.setValueCurveAtTime(EQUAL_OUT.map(x=>x*ng),t+len+0.001,xf); }catch(e){ g.gain.setValueAtTime(ng,t); }
   s.start(t,off); s.stop(t+len+xf+0.05); this.srcs.push(s); s.onended=()=>{ const q=this.srcs.indexOf(s); if(q>=0) this.srcs.splice(q,1); try{ g.disconnect(); }catch(e){} };
   this.nextT=t+len; this.last=i; this.lastOff=off; this.chunks++; if(this.chunks%3===0) this.rotate(); } }
 stop(at){ this.alive=false; this.srcs.forEach(s=>{ try{ s.stop(at); }catch(e){} }); setTimeout(()=>{ try{ this.out.disconnect(); }catch(e){} this.bufs.clear(); },Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {decoded:this.bufs.size,chunks:this.chunks,sources:this.srcs.length}; }
}
class SequencePlayer{ // The Anchorage: the files play in their fixed order, each joined to the next by a long equal-power crossfade, round and round
 constructor(eng,L,strip){ this.c=eng.ctx; this.L=L; this.bufs=new Map(); this.decoding=new Set(); this.bad=new Set(); this.idx=0; this.nextT=0; this.prevXf=0; this.srcs=[]; this.alive=true; this.segs=0; this.out=this.c.createGain(); this.out.connect(strip.in); }
 url(i){ return fileUrl(this.L.world,this.L.files[i].f); }
 xf(){ const s=S.layers[this.L.key]; return clamp((s&&s.xfade)||this.L.xfade||15,3,40); }
 async load(){ const n=this.L.files.length; const r=await Promise.all([0,1%n].map(i=>fetchRaw(this.url(i)).catch(()=>null))); if(!r.some(x=>x)) throw new Error('no audio'); this.prep(); }
 prep(){ if(!this.alive) return; const n=this.L.files.length, i=this.idx;
  if(!this.bad.has(i)&&!this.bufs.has(i)&&!this.decoding.has(i)){ const u=this.url(i);
   if(RAW[u]){ this.decoding.add(i); decode(this.c,RAW[u]).then(b=>{ this.decoding.delete(i); if(b&&this.alive) this.bufs.set(i,b); else this.bad.add(i); }); }
   else if(!RAWP[u]) fetchRaw(u).then(()=>this.prep(),()=>{ this.bad.add(i); }); }
  const j=(i+1)%n; if(!RAW[this.url(j)]&&!RAWP[this.url(j)]) fetchRaw(this.url(j)).catch(()=>{}); }
 schedule(until){ if(!this.alive) return; const now=this.c.currentTime, n=this.L.files.length; if(this.nextT<now+0.05) this.nextT=now+0.1;
  let guard=0; while(guard++<4){ if(this.nextT-now>90) return; if(this.bad.has(this.idx)){ if(this.bad.size>=n) return; this.idx=(this.idx+1)%n; continue; } this.prep();
   if(this.nextT-now>60) return; const i=this.idx, b=this.bufs.get(i); if(!b) return;
   const f=this.L.files[i], xo=Math.min(this.xf(),b.duration/3), xi=Math.min(this.segs?this.prevXf:xo,b.duration/3), t=this.nextT, s=this.c.createBufferSource(); s.buffer=b; s._i=i;
   const g=this.c.createGain(), ng=normGain(f)*Math.pow(10,(f.lvl||0)/20); g.gain.value=0; s.connect(g); g.connect(this.out);
   try{ g.gain.setValueCurveAtTime(EQUAL_IN.map(x=>x*ng),t,xi); g.gain.setValueAtTime(ng,t+b.duration-xo); g.gain.setValueCurveAtTime(EQUAL_OUT.map(x=>x*ng),t+b.duration-xo+0.001,xo); }catch(e){ g.gain.setValueAtTime(ng,t); }
   s.start(t); s.stop(t+b.duration+0.05); this.srcs.push(s); s.onended=()=>{ const q=this.srcs.indexOf(s); if(q>=0) this.srcs.splice(q,1); try{ g.disconnect(); }catch(e){} };
   this.bufs.delete(i); this.nextT=t+b.duration-xo; this.prevXf=xo; this.idx=(i+1)%n; this.segs++; this.prep(); } }
 stop(at){ this.alive=false; this.srcs.forEach(s=>{ try{ s.stop(at); }catch(e){} }); setTimeout(()=>{ try{ this.out.disconnect(); }catch(e){} this.bufs.clear(); },Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {segs:this.segs,next:this.idx,decoded:this.bufs.size,sources:this.srcs.length}; }
}
class EventPlayer{ // one recording now and then, somewhere in the stereo field; the next is decoded just before it is needed
 constructor(eng,L,strip){ this.c=eng.ctx; this.L=L; this.alive=true; this.count=0; this.srcs=[]; this.buf=null; this.bi=-1; this.last=-1; this.decoding=false; this.out=this.c.createGain(); this.out.connect(strip.in);
  this.due=this.c.currentTime+Math.min(this.interval()*rnd(0.08,0.4),240); }
 interval(){ return Math.max(20,(S.layers[this.L.key]&&S.layers[this.L.key].interval)||this.L.interval||600); }
 reschedule(){ this.due=Math.min(this.due,this.c.currentTime+this.interval()*rnd(0.3,1)); }
 url(i){ return fileUrl(this.L.world,this.L.files[i].f); }
 async load(){ const r=await Promise.all(this.L.files.map((f,i)=>fetchRaw(this.url(i)).catch(()=>null))); if(!r.some(x=>x)) throw new Error('no audio'); this.prep(); }
 prep(){ if(this.buf||this.decoding||!this.alive) return; const n=this.L.files.length; let i=Math.floor(Math.random()*n); if(n>1&&i===this.last) i=(i+1)%n;
  const raw=RAW[this.url(i)]; if(!raw) return; this.decoding=true; decode(this.c,raw).then(b=>{ this.decoding=false; if(this.alive&&b){ this.buf=b; this.bi=i; } }); }
 now(){ this.due=this.c.currentTime+0.2; }
 schedule(until){ if(!this.alive) return; if(!this.buf){ this.prep(); return; } if(this.due>until) return; const t=Math.max(this.due,this.c.currentTime+0.1), b=this.buf, f=this.L.files[this.bi];
  const s=this.c.createBufferSource(); s.buffer=b; const g=this.c.createGain(), ng=normGain(f)*Math.pow(10,rnd(-2,1.5)/20); const pn=this.c.createStereoPanner?this.c.createStereoPanner():null;
  s.connect(g); if(pn){ pn.pan.value=rnd(-0.6,0.6); g.connect(pn); pn.connect(this.out); } else g.connect(this.out);
  const fd=Math.min(1.5,b.duration/5); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(ng,t+fd); g.gain.setValueAtTime(ng,t+b.duration-fd); g.gain.linearRampToValueAtTime(0,t+b.duration);
  s.start(t); this.srcs.push(s); s.onended=()=>{ const q=this.srcs.indexOf(s); if(q>=0) this.srcs.splice(q,1); try{ g.disconnect(); if(pn) pn.disconnect(); }catch(e){} };
  this.count++; this.lastAt=t; this.last=this.bi; this.buf=null; this.due=t+b.duration+this.interval()*rnd(0.6,1.4)-b.duration; this.prep(); }
 stop(at){ this.alive=false; this.srcs.forEach(s=>{ try{ s.stop(at); }catch(e){} }); setTimeout(()=>{ try{ this.out.disconnect(); }catch(e){} },Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {count:this.count,due:Math.round(this.due-this.c.currentTime),ready:!!this.buf}; }
}
class SynthPlayer{ // synthesised doctors: all movement runs on the audio clock, so nothing depends on timers
 constructor(eng,L,strip){ const c=this.c=eng.ctx; this.L=L; this.nodes=[]; this.out=c.createGain(); this.out.connect(strip.in); const t=c.currentTime+0.05; const N=n=>{ this.nodes.push(n); return n; };
  const src=kind=>{ const s=N(c.createBufferSource()); s.buffer=noiseBuf(c,kind); s.loop=true; s.loopStart=0.5; s.loopEnd=s.buffer.duration; s.start(t,rnd(0.5,11)); return s; };
  const L2=(p,a,target)=>{ const x=lfo(c,p,a,target); N(x.o); return x; };
  const filt=(type,f,q)=>{ const b=N(c.createBiquadFilter()); b.type=type; b.frequency.value=f; b.Q.value=q==null?0.7:q; return b; };
  const gain=v=>{ const g=N(c.createGain()); g.gain.value=v; return g; };
  const pan=(node,v,move)=>{ const pn=c.createStereoPanner?N(c.createStereoPanner()):null; if(pn){ pn.pan.value=v; node.connect(pn); pn.connect(this.out); if(move) L2(move,0.5,pn.pan); } else node.connect(this.out); };
  if(L.synth==='drone'){ // pure fifths on A, gently breathing, with a slowly beating pair
   [[55,0.30,-0.3],[55.35,0.18,0.3],[82.5,0.16,-0.15],[110,0.12,0.15],[165,0.05,0]].forEach(([f,a,p],i)=>{ const o=N(c.createOscillator()); o.type=i===2?'triangle':'sine'; o.frequency.value=f; const g=gain(a*0.6); L2(17+i*7.3,a*0.35,g.gain); o.connect(g); pan(g,p); o.start(t); });
   this.level=0.9; }
  else if(L.synth==='ancientwind'){ // bare rock and no life: hiss, low gusts, and a thin whistle over stone
   const n=src('pink'); const lowb=filt('bandpass',320,0.8), mid=filt('bandpass',1100,1.4), whis=filt('bandpass',1900,14);
   const gl=gain(0.9), gm=gain(0.45), gw=gain(0.10), gust=gain(0.55); n.connect(lowb); n.connect(mid); n.connect(whis); lowb.connect(gl); mid.connect(gm); whis.connect(gw);
   L2(41,900,lowb.detune); L2(29,700,mid.detune); L2(67,1100,mid.detune); L2(23,1500,whis.detune); L2(53,0.07,gw.gain);
   [gl,gm,gw].forEach(g=>g.connect(gust)); L2(19,0.22,gust.gain); L2(47,0.18,gust.gain); L2(113,0.1,gust.gain); pan(gust,0,71); this.level=1.6; }
  else if(L.synth==='rumble'){ const n=src('brown'); const lp=filt('lowpass',80,0.9), mid=filt('lowpass',190,0.6), a=gain(1.1), b=gain(0.35), sw=gain(0.7);
   n.connect(lp); lp.connect(a); n.connect(mid); mid.connect(b); a.connect(sw); b.connect(sw); L2(31,0.25,sw.gain); L2(83,0.2,sw.gain); L2(57,500,lp.detune); sw.connect(this.out); this.level=2.2; }
  else if(L.synth==='sea'){ [[9.1,-0.55],[12.7,0.55],[16.3,0]].forEach(([p,pv])=>{ const n=src('pink'); const lp=filt('lowpass',650,0.5), g=gain(0.35); L2(p,1700,lp.detune); L2(p,0.3,g.gain); n.connect(lp); lp.connect(g); pan(g,pv); }); this.level=1.5; }
  this.out.gain.value=this.level||1; }
 load(){ return Promise.resolve(); }
 schedule(){}
 stop(at){ this.nodes.forEach(n=>{ try{ if(n.stop) n.stop(at); }catch(e){} }); setTimeout(()=>{ this.nodes.forEach(n=>{ try{ n.disconnect(); }catch(e){} }); try{ this.out.disconnect(); }catch(e){} },Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {nodes:this.nodes.length}; }
}
class EnsemblePlayer{ // the Night Fire Clock Ensemble's own conductor and clock voices
 constructor(eng,L,strip){ this.c=eng.ctx; this.L=L; ENS_FILES=L.ens; const host={ctx:this.c,render:false,clockIn:strip.in,duck:eng.duck,set:(p,v,i)=>eng.set(p,v,i)};
  this.ens=new ClockEnsemble(host); this.started=false; }
 async load(){ const L=this.L, W=L.world; const jobs=Object.keys(L.ens.clocks).map(k=>['clock_'+k,L.ens.clocks[k].file]).concat(Object.keys(L.ens.chimes).map(k=>['chime_'+k,L.ens.chimes[k].file]));
  const r=await Promise.all(jobs.map(([n,f])=>fetchRaw(fileUrl(W,f)).then(b=>{ if(!ENS_BUF[n]) ENS_RAW[n]=b; return 1; }).catch(()=>0))); if(!r.some(x=>x)) throw new Error('no audio'); await ensDecode(this.c); }
 schedule(until){ if(!this.started){ this.ens.start(this.c.currentTime); this.started=true; } this.ens.schedule(Math.min(until,this.c.currentTime+20)); }
 stop(at){ try{ this.ens.stopAll(Math.max(0,at-this.c.currentTime)); }catch(e){} }
 info(){ let segs=0; for(const k in this.ens.voices) segs+=this.ens.voices[k].segCount; return {segs,decoded:Object.keys(ENS_BUF).length,describe:this.ens.describe()}; }
}
/* isochronic pulse softness, from Sound Sanctuary Night Fire: 0 is hard and nearly square, 100 is very soft and sine-like */
function pulseCurve(soft){ const sf=clamp(soft==null?60:soft,0,100)/100, k=0.05+14*Math.pow(1-sf,2.2), th=Math.tanh(k), cv=new Float32Array(1025); for(let i=0;i<1025;i++){ const x=i/512-1; cv[i]=0.5*(1+Math.tanh(k*x)/th); } return cv; }
class BrainwavePlayer{ // binaural tones, an optional isochronic pulse and solfeggio tone; the beat glides along a chosen curve and drifts on the audio clock; the carrier is steady
 constructor(eng,L,strip){ const c=this.c=eng.ctx; this.L=L; this.key=L.key; this.nodes=[]; const N=n=>{ this.nodes.push(n); return n; }; const B=this.B, t=c.currentTime+0.05;
  this.out=N(c.createGain()); this.out.connect(strip.in);
  this.beat=N(c.createConstantSource()); this.beat.offset.value=B.beatStart; this.beat.start(t);
  this.dscale=1+0.13*(bwNum(this.key)-1); // each slot wanders at its own pace, so layered tones drift independently
  this.drift=lfo(c,Math.max(60,B.driftMin*60)*this.dscale,B.drift?B.driftHz:0,this.beat.offset); N(this.drift.o);
  const half=N(c.createGain()); half.gain.value=0.5; const nhalf=N(c.createGain()); nhalf.gain.value=-0.5; this.beat.connect(half); this.beat.connect(nhalf);
  this.oL=N(c.createOscillator()); this.oR=N(c.createOscillator()); this.oL.frequency.value=B.carrier; this.oR.frequency.value=B.carrier; nhalf.connect(this.oL.frequency); half.connect(this.oR.frequency);
  const m=N(c.createChannelMerger(2)); this.binG=N(c.createGain()); this.binG.gain.value=B.bin?0.22:0; this.oL.connect(m,0,0); this.oR.connect(m,0,1); m.connect(this.binG); this.binG.connect(this.out);
  this.iso=N(c.createOscillator()); this.iso.frequency.value=B.isoSame?B.carrier:B.isoCarrier; this.am=N(c.createGain()); this.am.gain.value=0; this.pulse=N(c.createOscillator()); this.pulse.frequency.value=0; this.beat.connect(this.pulse.frequency);
  this.sh=N(c.createWaveShaper()); this.soft=B.isoSoft; this.sh.curve=pulseCurve(B.isoSoft); this.pulse.connect(this.sh); this.sh.connect(this.am.gain); this.iso.connect(this.am); this.isoG=N(c.createGain()); this.isoG.gain.value=B.iso?g2(B.isoVol,0.35):0; this.am.connect(this.isoG); this.isoG.connect(this.out);
  this.solf=N(c.createOscillator()); this.solf.frequency.value=B.solf||432; this.solfG=N(c.createGain()); this.solfG.gain.value=B.solf?g2(B.solfVol,0.12):0; const sw=lfo(c,23,0.3,null); N(sw.o); const swG=N(c.createGain()); swG.gain.value=0.7; sw.g.connect(swG.gain); this.solf.connect(swG); swG.connect(this.solfG); this.solfG.connect(this.out);
  [this.oL,this.oR,this.iso,this.pulse,this.solf].forEach(o=>o.start(t)); this.t0=t; this.journey(0); }
 get B(){ return bwOf(this.key); }
 setSoft(v){ if(v===this.soft) return; this.soft=v; this.sh.curve=pulseCurve(v); }
 /* the beat path: piecewise linear ramps along the chosen curve, scheduled ahead on the audio clock, so the beat changes continuously with no steps, clicks or zipper noise */
 journey(elapsed){ const c=this.c, B=this.B, now=c.currentTime, J=Math.max(1,B.journey)*60, e=clamp(elapsed||0,0,J); this.t0=now-(elapsed||0); const p=this.beat.offset; hold(p,now);
  const f=bwCurve(B.curve), u0=e/J, val=u=>B.beatStart+(B.beatEnd-B.beatStart)*f(u); p.setValueAtTime(val(u0),now);
  if(e<J){ const K=clamp(Math.ceil((J-e)/20),2,400); for(let i=1;i<=K;i++){ const u=u0+(1-u0)*i/K; p.linearRampToValueAtTime(val(u),now+(u-u0)*J); } } }
 elapsed(){ return this.c.currentTime-this.t0; }
 apply(){ const c=this.c, B=this.B; setG(this.oL.frequency,B.carrier,c,0.5); setG(this.oR.frequency,B.carrier,c,0.5); setG(this.iso.frequency,B.isoSame?B.carrier:B.isoCarrier,c,0.5);
  setG(this.drift.g.gain,B.drift?B.driftHz:0,c,0.5); this.drift.o.frequency.setValueAtTime(1/(Math.max(60,B.driftMin*60)*this.dscale),c.currentTime); setG(this.binG.gain,B.bin?0.22:0,c,0.3); this.setSoft(B.isoSoft);
  setG(this.isoG.gain,B.iso?g2(B.isoVol,0.35):0,c,0.3); if(B.solf) setG(this.solf.frequency,B.solf,c,0.3); setG(this.solfG.gain,B.solf?g2(B.solfVol,0.12):0,c,0.5); }
 beatNow(){ const B=this.B, J=Math.max(1,B.journey)*60, e=clamp(this.elapsed(),0,J); return B.beatStart+(B.beatEnd-B.beatStart)*bwCurve(B.curve)(e/J); }
 load(){ return Promise.resolve(); } schedule(){}
 stop(at){ this.nodes.forEach(n=>{ try{ if(n.stop) n.stop(at); }catch(e){} }); setTimeout(()=>this.nodes.forEach(n=>{ try{ n.disconnect(); }catch(e){} }),Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {beat:+this.beatNow().toFixed(2),carrier:this.B.carrier,iso:this.isoG.gain.value}; }
}
const BW_LAYERS={}; BW_KEYS.forEach((k,i)=>{ BW_LAYERS[k]={key:k,world:'',name:i?'Brainwave doctor '+(i+1):'The brainwave doctor',type:'brainwave',files:[]}; });

/* ---------- the room: who is invited, who is in, who waits ---------- */
const room={present:new Map(),leaving:new Map(),waitSince:new Map(),lastTurn:0,turnJit:1,log:[]};
function lay(key){ return isBw(key)?BW_LAYERS[key]:LAY[key]; }
function invitedKeys(){ const k=MAN.layers.filter(l=>S.layers[l.key].on).map(l=>l.key); BW_KEYS.forEach(b=>{ if(bwOf(b).on) k.push(b); }); return k; }
function layerVol(key){ const v=isBw(key)?bwOf(key).vol:S.layers[key].vol; return v*(window.IMP?IMP.mult(isBw(key)?'brainwave':key):1); }
function admit(key,fade){ if(room.present.has(key)) return; const L=lay(key); const strip=new Strip(engine); strip.setVol(layerVol(key),true);
 const P=L.type==='import'?ImportPlayer:L.type==='bed'?BedPlayer:L.type==='sequence'?SequencePlayer:L.type==='event'?EventPlayer:L.type==='synth'?SynthPlayer:L.type==='ensemble'?EnsemblePlayer:BrainwavePlayer;
 strip.drift=isBw(key)?'none':L.type==='ensemble'?'gain':'full'; const pl=new P(engine,L,strip); const d={key,strip,player:pl,since:ctx.currentTime,loaded:false,failed:false}; room.present.set(key,d); room.waitSince.delete(key);
 pl.load().then(()=>{ d.loaded=true; renderRoomSoon(); }).catch(()=>{ d.failed=true; renderRoomSoon(); if(room.present.get(key)===d) say(L.name+' could not be downloaded. If you are offline, save '+(WORLD[L.world]?WORLD[L.world].name:'this world')+' for offline the next time you have internet.'); });
 strip.fadeIn(fade==null?6:fade); room.log.push(['in',key,Math.round(ctx.currentTime)]); if(room.log.length>60) room.log.shift(); }
function dismiss(key,fade,stayInvited){ const d=room.present.get(key); if(!d) return; room.present.delete(key); const f=fade==null?8:fade; d.strip.fadeOut(f); d.player.stop(ctx.currentTime+f+0.2);
 room.leaving.set(key,d); setTimeout(()=>{ d.strip.disconnect(); if(room.leaving.get(key)===d) room.leaving.delete(key); },(f+0.6)*1000); if(stayInvited) room.waitSince.set(key,Date.now()); room.log.push(['out',key,Math.round(ctx.currentTime)]); }
function longestPresent(except){ let best=null; for(const [k,d] of room.present){ if(isBw(k)||k===except) continue; if(!best||d.since<best.since) best=d; } return best; }
const pc=()=>{ let n=0; for(const k of room.present.keys()) if(!isBw(k)) n++; return n; };
function reconcile(newcomer){ if(!playing||!engine) return ''; const inv=new Set(invitedKeys()), cap=S.doctors.cap; const msgs=[];
 for(const k of [...room.present.keys()]) if(!inv.has(k)) dismiss(k,8);
 for(const k of [...room.waitSince.keys()]) if(!inv.has(k)) room.waitSince.delete(k);
 for(const k of inv) if(!room.present.has(k)&&!room.waitSince.has(k)) room.waitSince.set(k,Date.now());
 if(newcomer&&inv.has(newcomer)&&!room.present.has(newcomer)&&!isBw(newcomer)&&pc()>=cap&&S.doctors.full==='swap'){ const o=longestPresent(newcomer); if(o){ dismiss(o.key,10,true); msgs.push(lay(o.key).name+' steps out to wait for a turn.'); } }
 while(pc()>cap){ const o=longestPresent(); if(!o) break; dismiss(o.key,10,true); }
 const order=[...room.waitSince.entries()].sort((a,b)=>(a[0]===newcomer?-1:b[0]===newcomer?1:a[1]-b[1]));
 for(const [k] of order){ if(!isBw(k)&&pc()>=cap) continue; admit(k); if(k===newcomer) msgs.unshift(lay(k).name+' joins the room.'); }
 if(newcomer&&!isBw(newcomer)&&room.waitSince.has(newcomer)) msgs.push('The room is full with '+cap+' doctors, so '+lay(newcomer).name+' waits outside for a turn.');
 renderRoomSoon(); return msgs.join(' '); }
function turnTaking(){ if(!S.doctors.turns||!room.waitSince.size) return; const now=Date.now(); if(!room.lastTurn) room.lastTurn=now; const want=S.doctors.turnMin*60e3*room.turnJit;
 if(now-room.lastTurn<want) return; room.lastTurn=now; room.turnJit=rnd(0.75,1.25); const o=longestPresent(); const w=[...room.waitSince.entries()].sort((a,b)=>a[1]-b[1])[0]; if(!o||!w) return;
 dismiss(o.key,30,true); admit(w[0],30); renderRoomSoon(); }
function askToLeave(key){ const was=room.present.has(key); if(isBw(key)) bwOf(key).on=false; else S.layers[key].on=false; save(); if(playing) reconcile(); refreshLayer(key); renderRoomSoon();
 say(lay(key).name+(was?' thanks you and leaves the room, fading out gently.':' is no longer invited.')); }
function everyoneLeave(){ invitedKeys().forEach(k=>{ if(isBw(k)) bwOf(k).on=false; else S.layers[k].on=false; }); save(); if(playing) reconcile(); refreshAllLayers(); renderRoomSoon(); say('Every doctor has been asked to leave. The room fades to silence.'); }
function invite(key,on){ if(isBw(key)) bwOf(key).on=on; else S.layers[key].on=on; save(); let m=''; if(playing) m=reconcile(on?key:null)||''; refreshLayer(key); renderRoomSoon();
 if(!on) say(lay(key).name+(playing?' leaves the room, fading out gently.':' is no longer invited.')); else say(playing?(m||lay(key).name+' joins the room.'):lay(key).name+' is invited. Press Start to begin.'); }
function roomWords(){ const inr=[...room.present.keys()].map(k=>lay(k).name), wt=[...room.waitSince.keys()].map(k=>lay(k).name);
 if(!playing){ const inv=invitedKeys().map(k=>lay(k).name); return inv.length?'Nothing is playing. Invited: '+inv.join(', ')+'.':'Nothing is playing and no doctors are invited yet.'; }
 return (inr.length?inr.length+' doctor'+(inr.length===1?' is':'s are')+' in the room: '+inr.join(', ')+'.':'The room is empty.')+(wt.length?' Waiting for a turn: '+wt.join(', ')+'.':''); }

/* ---------- audio context, iOS unlock and output routing (the Cityland Drift approach) ---------- */
let ctx=null, engine=null, unlockEl=null, msd=null, playing=false, loopT=null, timerEnd=0, sessionStart=0;
function silentWav(){ const sr=8000,n=sr,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'})); }
function setAudioSession(){ try{ if(navigator.audioSession) navigator.audioSession.type=S.audioMode==='mix'?'ambient':'playback'; }catch(e){} }
function ensureCtx(){ setAudioSession();
 if(!ctx){ const AC=window.AudioContext||window.webkitAudioContext; ctx=new AC({latencyHint:'playback'}); }
 if(S.audioMode!=='mix'){ if(!unlockEl){ unlockEl=new Audio(silentWav()); unlockEl.loop=true; unlockEl.setAttribute('playsinline',''); } unlockEl.play().catch(()=>{}); } else if(unlockEl) unlockEl.pause();
 if(ctx.state!=='running') ctx.resume().catch(()=>{});
 if(!engine){ engine=new Engine(ctx); routeOutput(); try{ ctx.addEventListener('statechange',onCtxState); }catch(e){} }
 return ctx; }
async function routeOutput(){ const out=$('liveOut'); try{ engine.output.disconnect(); }catch(e){}
 if(S.audioMode==='background'&&ctx.createMediaStreamDestination&&!window.__noStream){ try{ if(!msd) msd=ctx.createMediaStreamDestination(); engine.output.connect(msd); if(out.srcObject!==msd.stream) out.srcObject=msd.stream; await out.play(); if(unlockEl) unlockEl.pause(); return; }catch(e){ console.warn('stream route failed, using the normal output',e&&e.message); try{ engine.output.disconnect(); }catch(_){} } }
 try{ out.pause(); }catch(e){} engine.output.connect(ctx.destination); }

/* ---------- start, stop, the one-second loop ---------- */
async function start(R){ ensureCtx(); if(playing) return; playing=true; sessionStart=ctx.currentTime-(R&&R.session||0); room.present.clear(); room.waitSince.clear(); room.lastTurn=Date.now();
 engine.applyAll(); engine.startFade(R?3:S.fadeIn); reconcile(); if(R&&R.bwAll){ for(const k in R.bwAll){ const d=room.present.get(k); if(d&&d.player.journey) d.player.journey(R.bwAll[k]); } } else if(R&&R.bw!=null){ const d=room.present.get('brainwave'); if(d) d.player.journey(R.bw); }
 setTimer(R&&R.timerLeft); clearInterval(loopT); loopT=setInterval(loop,1000); loop(); mediaSession(true); renderPlay(); hideResume();
 say(room.present.size?'Started. '+roomWords():'Started, but no doctors are invited yet. Open a world below and invite some, and they will come straight in.'); }
function stop(msg){ if(!playing) return; playing=false; if(window.USLectures) window.USLectures.stopAll(); if(window.USTeachers) window.USTeachers.stopAll(); IMP.stopPreview(); if(engine&&engine.ext) engine.ext.silence(); clearSession(); clearInterval(loopT); loopT=null; for(const k of [...room.present.keys()]) dismiss(k,2); room.waitSince.clear(); timerEnd=0; mediaSession(false); renderPlay(); renderRoomSoon(); renderTimerLeft(); say(msg||'Stopped. The doctors fade out.'); }
let lastSaveAt=0, interrupted=false, notRunningSince=0, lastTimerRender=0;
function loop(){ if(!playing) return;
 if(ctx.state!=='running'){ if(ctx.state!=='closed') ctx.resume().catch(()=>{}); if(!interrupted){ interrupted=true; notRunningSince=Date.now(); saveSession(); } if(!document.hidden&&Date.now()-notRunningSince>4000) showResume(); return; }
 if(interrupted) onCtxState();
 const until=ctx.currentTime+LOOKAHEAD; for(const d of room.present.values()){ try{ d.player.schedule(until); }catch(e){ console.error('schedule',d.key,e); } }
 for(const d of room.present.values()) if(d.strip.drift!=='none'&&ctx.currentTime>=d.strip.nextDrift) d.strip.driftStep(); try{ engine.schedGuide(until); engine.ext.schedule(until); }catch(e){ console.error('guide',e); }
 turnTaking(); if(Date.now()-lastSaveAt>5000) saveSession();
 if(timerEnd&&ctx.currentTime>=timerEnd){ stop('The sleep timer has finished. Goodnight.'); return; }
 if(Date.now()-lastTimerRender>15000){ lastTimerRender=Date.now(); renderTimerLeft(); } }
function setTimer(leftSec){ if(!engine) return; const c=ctx, p=engine.timerG.gain; hold(p,c.currentTime); p.setTargetAtTime(1,c.currentTime,0.3);
 const m=+S.timer.min; if(!m||!playing){ timerEnd=0; renderTimerLeft(); return; } const len=leftSec!=null?leftSec:m*60, fade=Math.min(len,S.timer.fade*60);
 timerEnd=c.currentTime+len; const fa=Math.max(c.currentTime+1.5,timerEnd-fade); p.setValueAtTime(1,fa); p.linearRampToValueAtTime(0.0001,Math.max(fa+0.1,timerEnd)); renderTimerLeft(); }
function timerLeft(){ return timerEnd&&ctx?Math.max(0,timerEnd-ctx.currentTime):0; }
function mediaSession(on){ if(!('mediaSession' in navigator)) return; try{ navigator.mediaSession.metadata=new MediaMetadata({title:'Cross-disciplinary Sanctuary',artist:[...room.present.keys()].slice(0,3).map(k=>lay(k).name).join(', ')||'Meditation'});
 navigator.mediaSession.playbackState=on?'playing':'paused'; navigator.mediaSession.setActionHandler('pause',()=>stop()); navigator.mediaSession.setActionHandler('play',()=>{ if(!playing) start(); }); }catch(e){} }

/* ---------- phone calls and other interruptions: pause, then carry on where it was ---------- */
function sessionSnap(){ if(!playing||!ctx) return null; const b=room.present.get('brainwave'); return {v:1,savedAt:Date.now(),session:ctx.currentTime-sessionStart,timerLeft:timerEnd?timerLeft():null,bw:b?b.player.elapsed():null,bwAll:Object.fromEntries(BW_KEYS.filter(k=>room.present.has(k)).map(k=>[k,room.present.get(k).player.elapsed()])),settings:JSON.parse(JSON.stringify(S))}; }
function saveSession(){ const s=sessionSnap(); if(!s) return; lastSaveAt=Date.now(); try{ localStorage.setItem(SESS,JSON.stringify(s)); }catch(e){} }
function readSession(){ try{ const s=JSON.parse(localStorage.getItem(SESS)); if(s&&s.v===1&&Date.now()-s.savedAt<48*3600e3) return s; }catch(e){} return null; }
function clearSession(){ try{ localStorage.removeItem(SESS); }catch(e){} }
function onCtxState(){ if(!playing) return; if(ctx.state!=='running'){ if(!interrupted){ interrupted=true; notRunningSince=Date.now(); saveSession(); } }
 else if(interrupted){ interrupted=false; const was=!$('resumeBtn').hidden; hideResume(); if(was) say('Resumed where you left off. '+roomWords()); } }
function nudgeAudio(){ if(!ctx) return; if(S.audioMode==='playback'&&unlockEl) unlockEl.play().catch(()=>{}); if(S.audioMode==='background') $('liveOut').play().catch(()=>{}); if(ctx.state!=='running'&&ctx.state!=='closed') ctx.resume().catch(()=>{}); }
function tryAutoResume(){ if(!playing||!ctx) return; if(ctx.state==='closed'){ showResume(); return; } nudgeAudio(); setTimeout(()=>{ if(playing&&ctx&&ctx.state!=='running'&&!document.hidden) showResume(); },1800); }
function showResume(){ const b=$('resumeBtn'); if(!b.hidden) return; b.hidden=false; try{ b.focus(); }catch(e){} say('The sound was interrupted and is paused. Tap Resume session to carry on from where you left off.'); }
function hideResume(){ $('resumeBtn').hidden=true; }
function resumeNow(){ if(!playing){ hideResume(); const R=readSession(); if(R) resumeFrom(R); return; }
 if(ctx&&ctx.state!=='closed'){ setAudioSession(); nudgeAudio(); const p=ctx.resume(); const check=()=>{ if(ctx.state==='running'){ interrupted=false; hideResume(); say('Resumed where you left off. '+roomWords()); } else rebuild(); };
  if(p&&p.then) p.then(()=>setTimeout(check,250),()=>rebuild()); else setTimeout(check,400); return; } rebuild(); }
function rebuild(){ const R=sessionSnap()||readSession(); playing=false; clearInterval(loopT); try{ ctx.close(); }catch(e){} ctx=null; engine=null; msd=null; room.present.clear(); room.waitSince.clear(); for(const k in ENS_BUF) delete ENS_BUF[k];
 hideResume(); if(R) resumeFrom(R); else say('Sorry, the session could not be resumed. Tap Start.'); }
function resumeFrom(R){ S=normS(R.settings); save(); refreshAll(); $('resumeLast').hidden=true; return start(R); }
function offerResumeLast(){ const R=readSession(); if(!R) return; $('resumeLastInfo').textContent='Your last session was interrupted '+agoWords(R.savedAt)+', '+minsWords(Math.max(1,R.session/60))+' after you pressed Start. You can carry on with the same doctors and settings.'; $('resumeLast').hidden=false; }
function agoWords(ms){ const m=Math.round((Date.now()-ms)/60000); return m<1?'just now':m<90?minsWords(m)+' ago':'about '+Math.round(m/60)+' hours ago'; }
window.addEventListener('pagehide',()=>saveSession());
document.addEventListener('visibilitychange',()=>{ if(document.hidden) saveSession(); else tryAutoResume(); });
window.addEventListener('pageshow',()=>tryAutoResume());

/* ---------- offline: a cache per world, filled on request; the service worker answers from it ---------- */
const CACHE_PREFIX='us1-pack-';
function worldUrls(w){ const out=[]; for(const l of MAN.layers) if(l.world===w) for(const f of l.files) out.push([new URL(fileUrl(w,f.f),location.href).href,f.bytes]); return out; }
async function worldCached(w){ const all=worldUrls(w); if(!('caches' in window)) return {files:0,bytes:0,total:all.length}; try{ const c=await caches.open(CACHE_PREFIX+w); const keys=new Set((await c.keys()).map(r=>r.url)); let n=0,b=0;
 for(const [u,sz] of all) if(keys.has(u)){ n++; b+=sz; } return {files:n,bytes:b,total:all.length}; }catch(e){ return {files:0,bytes:0,total:all.length}; } }
const saving={};
async function saveWorld(w){ if(saving[w]) return; if(!('caches' in window)){ say('Sorry, this browser cannot save sounds for offline use.'); return; }
 saving[w]=true; const W=WORLD[w], files=worldUrls(w).map(x=>x[0]);
 try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{}); }catch(e){}
 say('Saving '+W.name+' for offline, '+mb(W.bytes)+'. You can keep using the app while it saves.'); const c=await caches.open(CACHE_PREFIX+w); let done=0, fail=0; const have=new Set((await c.keys()).map(r=>r.url));
 const q=files.slice(); const el=$('off-'+w); const work=async()=>{ while(q.length){ const u=q.shift(); if(have.has(u)){ done++; continue; } let ok=false;
   for(let a=0;a<3&&!ok;a++){ try{ const r=await fetch(u,{mode:'cors',cache:'no-cache'}); if(!r.ok) throw new Error(r.status); await c.put(u,r); ok=true; }catch(e){ await new Promise(r=>setTimeout(r,1000*(a+1))); } }
   if(ok) done++; else fail++; if(el) el.textContent='Saving: '+done+' of '+files.length+' files.'; } };
 await Promise.all([work(),work(),work()]); saving[w]=false; await renderOffline(w); renderStorage();
 say(fail?W.name+': '+fail+' files could not be saved. Check the internet connection and press Save again; it carries on where it stopped.':W.name+' is saved for offline. It will play in Airplane Mode.'); }
async function removeWorld(w){ if('caches' in window) await caches.delete(CACHE_PREFIX+w); await renderOffline(w); renderStorage(); say(WORLD[w].name+': the offline copy is removed. It still plays when you are online.'); }
async function renderOffline(w){ const st=await worldCached(w), el=$('off-'+w), W=WORLD[w]; if(!el) return st;
 el.textContent=st.files>=st.total?'Saved for offline ('+mb(W.bytes)+'). Plays in Airplane Mode.':st.files?'Partly saved: '+st.files+' of '+st.total+' files ('+mb(st.bytes)+' of '+mb(W.bytes)+'). Press Save to finish.':'Not saved for offline yet, so it needs the internet. Saving takes '+mb(W.bytes)+'.';
 const rb=$('offrm-'+w); if(rb) rb.hidden=!st.files; return st; }
async function renderStorage(){ const el=$('storageInfo'); if(!el) return; let tot=0; const parts=[]; for(const w of MAN.worlds){ const st=await worldCached(w.id); tot+=st.bytes; if(st.files) parts.push(w.name+' '+mb(st.bytes)); }
 let est=''; try{ if(navigator.storage&&navigator.storage.estimate){ const e=await navigator.storage.estimate(); est=' The browser reports '+mb(e.usage||0)+' stored by this app in all.'; } }catch(e){}
 el.textContent=(tot?'Saved worlds use '+mb(tot)+': '+parts.join(', ')+'.':'No worlds are saved for offline yet.')+est; }

/* ---------- user interface ---------- */
function el(tag,attrs,kids){ const e=document.createElement(tag); for(const k in (attrs||{})){ const v=attrs[k]; if(v==null) continue; if(k==='text') e.textContent=v; else if(k.startsWith('on')) e.addEventListener(k.slice(2),v); else e.setAttribute(k,v); } (kids||[]).forEach(c=>c&&e.appendChild(typeof c==='string'?document.createTextNode(c):c)); return e; }
const CTL={};
function slider(id,label,min,max,step,get,setv,fmt){ const i=el('input',{type:'range',id,min,max,step}); const txt=el('span',{class:'val','aria-hidden':'true'}); const out=()=>{ i.setAttribute('aria-valuetext',fmt(+i.value)); txt.textContent=fmt(+i.value); };
 i.value=get(); out(); i.addEventListener('input',()=>{ setv(+i.value); out(); }); i.addEventListener('change',()=>save());
 CTL[id]={refresh:()=>{ i.value=get(); out(); }}; return el('div',{class:'field'},[el('label',{for:id},[label+': ',txt]),i]); }
function checkbox(id,label,get,setv){ const i=el('input',{type:'checkbox',id}); i.checked=!!get(); i.addEventListener('change',()=>{ setv(i.checked); save(); }); CTL[id]={refresh:()=>{ i.checked=!!get(); }}; return el('div',{class:'check'},[i,el('label',{for:id,text:label})]); }
function select(id,label,opts,get,setv){ const s=el('select',{id},opts.map(([v,t])=>el('option',{value:String(v),text:t}))); s.value=String(get()); s.addEventListener('change',()=>{ setv(s.value); save(); }); CTL[id]={refresh:()=>{ s.value=String(get()); }}; return el('div',{class:'field'},[el('label',{for:id,text:label}),s]); }
function section(id,title,kids,openDefault){ const open=S.open[id]!=null?S.open[id]:!!openDefault; const body=el('div',{id:'sec-'+id,class:'secbody'},kids); body.hidden=!open;
 const b=el('button',{type:'button',class:'sechead','aria-expanded':String(open),'aria-controls':'sec-'+id,id:'btn-'+id,text:title});
 b.addEventListener('click',()=>{ const o=b.getAttribute('aria-expanded')!=='true'; b.setAttribute('aria-expanded',String(o)); body.hidden=!o; S.open[id]=o; save(); if(o&&id.startsWith('w-')) renderOffline(id.slice(2)); });
 return el('section',{class:'sec'},[el('h2',{},[b]),body]); }
const volTxt=v=>v==0?'silent':pct(v);
const ivTxt=v=>'about every '+secsWords(v);
function hzTxt(v){ const b=v<4?'delta':v<8?'theta':v<13?'alpha':v<30?'beta':'gamma'; return (Math.round(v*100)/100)+' hertz, '+b; }
const sid=k=>k.replace(/\W/g,'_');
function layerUI(L){ const k=L.key, id=sid(k); const st=el('p',{class:'lstate',id:'st-'+id});
 const ask=el('button',{type:'button',class:'ask',id:'ask-'+id,text:'Ask '+L.name+' to leave'}); ask.addEventListener('click',()=>askToLeave(k));
 const kids=[el('h3',{text:L.name}),el('p',{class:'about',text:L.about}),
  checkbox('inv-'+id,'Invite '+L.name,()=>S.layers[k].on,v=>invite(k,v)),
  slider('vol-'+id,L.name+' volume',0,100,1,()=>S.layers[k].vol,v=>{ S.layers[k].vol=v; const d=room.present.get(k); if(d) d.strip.setVol(layerVol(k)); },volTxt)];
 if(L.type==='event') kids.push(slider('iv-'+id,'How often '+L.name+' comes',30,3600,30,()=>S.layers[k].interval,v=>{ S.layers[k].interval=v; const d=room.present.get(k); if(d) d.player.reschedule(); },ivTxt));
 if(L.type==='sequence') kids.push(slider('xf-'+id,'Crossfade between sections of '+L.name,4,40,1,()=>S.layers[k].xfade,v=>{ S.layers[k].xfade=v; },v=>secsWords(v)));
 if(L.type==='ensemble'){ const ensUp=(re)=>{ const d=room.present.get(k); if(d){ d.player.ens.update(); if(re) d.player.ens.replanSoon(); } };
  kids.push(select('ensPreset','Clock conversation style',[['','Natural, as the clocks like it']].concat(ENS_PRESETS.map(p=>[p.id,p.name])),()=>S.ensPreset,v=>{ S.ensPreset=v; const p=ENS_PRESETS.find(x=>x.id===v); const keep={chimes:S.ens.chimes,chimeVol:S.ens.chimeVol};
    S.ens=normEns(p?Object.assign(JSON.parse(JSON.stringify(p.ens)),keep):keep); ensUp(true); if(p) say(p.name+'. '+p.desc); }),
   select('ensChimes','Clock chimes',[['off','No chimes'],['hours','On the hour'],['halves','Hours and half hours'],['quarters','Every quarter hour']],()=>S.ens.chimes,v=>{ S.ens.chimes=v; }),
   slider('ensChimeVol','Chime volume',0,100,1,()=>S.ens.chimeVol,v=>{ S.ens.chimeVol=v; ensUp(); },volTxt),
   slider('ensRoom','Room echo around the clocks',0,100,5,()=>S.ens.room,v=>{ S.ens.room=v; ensUp(); },v=>v==0?'dry':pct(v))); }
 kids.push(st,ask); return el('div',{class:'layer',id:'layer-'+id},kids); }
function refreshLayer(k){ const id=sid(k); ['inv-','vol-','iv-','xf-'].forEach(p=>CTL[p+id]&&CTL[p+id].refresh()); if(isBw(k)){ const sf=bwNum(k)===1?'':String(bwNum(k)); BW_IDS.forEach(i=>CTL[i+sf]&&CTL[i+sf].refresh()); const bb=$('btn-'+k); if(bb) bb.textContent=bwTitle(k); } stateText(k); }
function refreshAllLayers(){ MAN.layers.forEach(l=>refreshLayer(l.key)); BW_KEYS.forEach(refreshLayer); }
function stateText(k){ const id=sid(k), st=$('st-'+id), ask=$('ask-'+id); if(!st) return; const on=isBw(k)?bwOf(k).on:S.layers[k].on, d=room.present.get(k);
 st.textContent=!on?'Not invited.':!playing?'Invited. Comes in when you press Start.':d?(d.failed?'In the room, but its sound could not be downloaded.':d.loaded?'In the room.':'Coming in, downloading.'):'Invited, waiting outside for a turn.'; if(ask) ask.hidden=!on; }
let rrT=null; function renderRoomSoon(){ clearTimeout(rrT); rrT=setTimeout(renderRoom,120); }
function renderRoom(){ const ul=$('roomList'); if(!ul) return; ul.innerHTML=''; const keys=playing?[...room.present.keys(),...room.waitSince.keys()]:invitedKeys();
 if(!keys.length) ul.appendChild(el('li',{text:playing?'The room is empty.':'No doctors are invited yet.'}));
 keys.forEach(k=>{ const L=lay(k), inr=room.present.has(k); const b=el('button',{type:'button',text:'Ask '+L.name+' to leave'}); b.addEventListener('click',()=>askToLeave(k));
  ul.appendChild(el('li',{},[el('span',{text:L.name+(WORLD[L.world]?', '+WORLD[L.world].name:'')+(playing?(inr?', in the room. ':', waiting for a turn. '):', invited. ')}),b])); });
 $('roomSummary').textContent=roomWords(); MAN.layers.forEach(l=>stateText(l.key)); BW_KEYS.forEach(stateText); }
function renderPlay(){ $('playState').textContent=playing?'Playing.':'Stopped.'; }
function renderTimerLeft(){ const e=$('timerLeft'); if(!e) return; e.textContent=!+S.timer.min?'The sleep timer is off.':!playing||!timerEnd?'The sleep timer starts when you press Start.':'About '+minsWords(Math.max(1,timerLeft()/60))+' left, fading out over the last '+minsWords(S.timer.fade)+'.'; }
function refreshAll(){ for(const k in CTL) CTL[k].refresh(); if(engine) engine.applyAll(); for(const d of room.present.values()){ d.strip.setVol(layerVol(d.key)); d.strip.applyLimiter(); if(d.player.apply) d.player.apply(); } renderRoomSoon(); renderTimerLeft(); }

/* ---------- presets ---------- */
const BUILTIN=[
 {id:'waterjourney8',name:'The Water Journey, eight hours, continuous',desc:'Opens the Water Cycle Sanctuary with eight-hour continuous play switched on: mountain stream, brook, river, waterfall, cave, lagoon, ocean and rain, then back to the mountain stream, with the same balanced water sounds, looping for eight hours and fading out over the last five minutes. Tap Start there. It replaces this page while it plays, so close it when you want to come back here.',go:'water-cycle-sanctuary/journey8'},
 {id:'nightfire',name:'Night Fire Clock Ensemble',desc:'The crackling fire, crickets, cicadas and night wind with the ten clocks in conversation, and a theta binaural beat gliding from 6 to 3 hertz.',
  on:{'clockfire.fire':60,'clockfire.crickets':35,'clockfire.cicadas':25,'clockfire.wind':30,'clockfire.clocks':55},bw:{on:true,carrier:136.1,beatStart:6,beatEnd:3,journey:40}},
 {id:'undersea',name:'Eight hours under the sea',desc:'Deep underwater all night, dolphins visiting about every seven minutes, faint surf above, and a slow delta beat on a low carrier. Set the sleep timer to eight hours if you like.',
  on:{'ocean.deep':60,'ocean.dolphins':35,'ocean.surf':15},bw:{on:true,carrier:100,beatStart:4,beatEnd:2,journey:60},iv:{'ocean.dolphins':420}},
 {id:'londonrain',name:'London rain at night',desc:'A London rooftop at night with rain, the Thames, trains far off, Big Ben now and then, and the warm hearth drone.',
  on:{'london.night':50,'london.rain':45,'london.thames':25,'london.nighttrain':20,'london.bigben':25,'clockfire.drone':15},bw:{on:false}},
 {id:'country',name:'Countryside night',desc:'Owls, ancient woodland and soft country rain, with a farm dog far off now and then, and a theta beat.',
  on:{'country.owls':35,'country.woodland':35,'country.crain':40,'country.farmdog':20},bw:{on:true,carrier:174,beatStart:6,beatEnd:4,journey:30}},
 {id:'river',name:'River and rain',desc:'A mountain stream and a Scottish brook, rain, and wind in the leaves, with alpha drifting down to theta.',
  on:{'river.stream':40,'river.brook':30,'river.rain':40,'river.leaves':25},bw:{on:true,carrier:136.1,beatStart:9,beatEnd:6,journey:30}},
 {id:'primordial',name:'Primordial Earth',desc:'The volcano at night, ancient winds over bare rock, the deep earth rumble, bubbling mud and the shallow sea, with a distant eruption now and then.',
  on:{'primordial.volcano':35,'primordial.ancientwind':40,'primordial.rumble':30,'primordial.mud':25,'primordial.sea':25,'primordial.eruption':20},bw:{on:true,carrier:100,beatStart:5,beatEnd:2.5,journey:45}},
 {id:'everything',name:'The whole sanctuary, taking turns',desc:'Doctors from every world invited at once. Six are in the room at a time and they take turns about every 15 minutes, so the night travels between fire, sea, rivers, London, the countryside and the young Earth.',
  on:{'clockfire.fire':55,'clockfire.clocks':50,'clockfire.crickets':30,'ocean.deep':50,'ocean.dolphins':30,'river.stream':35,'river.rain':40,'london.night':45,'country.owls':30,'country.woodland':35,'primordial.ancientwind':30,'primordial.volcano':25},bw:{on:true,carrier:136.1,beatStart:6,beatEnd:3,journey:60},doctors:{cap:6,turns:true,turnMin:15}},
 ,{id:'gongbath',name:'Gong bath',desc:'Deep tam-tam strikes swelling and fading, a crystal bowl on low C and a soft didgeridoo drone, over a theta beat. Every level is still a slider.',
  on:{},bw:{on:true,carrier:60,beatStart:4.5,beatEnd:3,journey:40},extras:{gong:{vol:70,size:58,every:35},crystal:{vol:35,pitch:130.8,every:55},didg:{vol:18,pitch:65.4},noise:{type:'brown',vol:6}}}
 ,{id:'bowlsrain',name:'Singing bowls and river',desc:'A deep singing bowl now and then over a mountain stream and rain, with a very gentle brown noise bed and a slow beat.',
  on:{'river.stream':35,'river.rain':35},bw:{on:true,carrier:87,beatStart:6,beatEnd:4,journey:40},extras:{bowl:{vol:55,pitch:87,every:75},noise:{type:'brown',vol:8}}}
];
function openWaterJourney(){ try{ (window.top||window).location.hash='#app/water-cycle-sanctuary/journey8'; if(window.top===window) location.href='../water-cycle-sanctuary/index.html#journey8'; }catch(e){ location.href='../water-cycle-sanctuary/index.html#journey8'; } }
function applyPreset(p,user){ if(p.go){ say('Opening the Water Journey. Tap Start there to begin the eight-hour continuous journey.'); openWaterJourney(); return; } if(user){ const keep={presets:S.presets,open:S.open}; S=normS(Object.assign(JSON.parse(JSON.stringify(p.s)),keep)); IMP.applyWorlds(); }
 else { for(const k in S.layers) S.layers[k].on=false; for(const k in p.on){ if(S.layers[k]){ S.layers[k].on=true; S.layers[k].vol=p.on[k]; } } for(const k in (p.iv||{})) if(S.layers[k]) S.layers[k].interval=p.iv[k];
  S.bw=Object.assign(JSON.parse(JSON.stringify(BW_DEF)),p.bw||{}); for(const bk of BW_KEYS.slice(1)) S.bwx[bk]=Object.assign(JSON.parse(JSON.stringify(BW_DEF)),(p.bwx&&p.bwx[bk])||{}); S.extras=merge(JSON.parse(JSON.stringify(EXT_DEF)),p.extras||{}); if(p.doctors) Object.assign(S.doctors,p.doctors); }
 save(); if(user) build(); refreshAll(); refreshAllLayers(); if(playing){ engine.ext.apply(); reconcile(); for(const bk of BW_KEYS){ const d=room.present.get(bk); if(d){ d.player.apply(); d.player.journey(0); } } }
 say((p.name||'Preset')+' loaded. '+(p.desc||'')+(playing?'':' Press Start to hear it.')); }
function renderPresets(){ const ul=$('userPresets'); ul.innerHTML=''; if(!S.presets.length) ul.appendChild(el('li',{text:'No saved presets yet.'}));
 S.presets.forEach((p,i)=>{ const lb=el('button',{type:'button',text:'Load '+p.name}); lb.addEventListener('click',()=>applyPreset(p,true)); const db=el('button',{type:'button',text:'Delete '+p.name}); db.addEventListener('click',()=>{ S.presets.splice(i,1); save(); renderPresets(); say(p.name+' deleted.'); }); ul.appendChild(el('li',{},[lb,' ',db])); }); }
function savePreset(){ const nm=($('presetName').value||'').trim()||('My sanctuary '+(S.presets.length+1)); if(S.presets.length>=30){ say('You have 30 saved presets, the most allowed. Delete one first.'); return; }
 const s=JSON.parse(JSON.stringify(S)); delete s.presets; delete s.open; const ex=S.presets.findIndex(p=>p.name===nm); if(ex>=0) S.presets[ex].s=s; else S.presets.push({name:nm,s}); save(); renderPresets(); $('presetName').value=''; say('Saved as '+nm+'.'); }


/* ---------- brainwave doctor slots (8): each is the same set of controls, with its own beat path, drift and steady carrier ---------- */
const BW_IDS=['bwOn','bwVol','bwCarrier','bwCarrierHz','bwStart','bwEnd','bwJourney','bwCurve','bwDrift','bwDriftHz','bwDriftMin','bwBin','bwIso','bwIsoVol','bwIsoSame','bwIsoCar','bwIsoSoft','bwSolf','bwSolfVol'];
function bwTitle(k){ const n=bwNum(k); if(n===1) return 'Brainwave tones'; return 'Brainwave doctor slot '+n+(bwOf(k).on?', filled':', empty. Open it to fill this slot'); }
function bwSection(key,hint){ const n=bwNum(key), sf=n===1?'':String(n), id=sf, B=()=>bwOf(key);
 const A=()=>{ const d=room.present.get(key); if(d) d.player.apply(); }, J=()=>{ const d=room.present.get(key); if(d) d.player.journey(d.player.elapsed()); };
 const who=n===1?'the brainwave doctor':'brainwave doctor '+n, tag=n===1?'':', brainwave doctor '+n;
 const kids=[];
 kids.push(el('p',{class:'hint',text:(n===1?hint+' There are '+BW_N+' brainwave doctor slots in all. This is slot 1. Slots 2 to '+BW_N+' follow in their own sections below, empty until you invite a doctor into them, and each has the same controls.':'This slot is '+(B().on?'filled':'empty')+'. Tick the box below to invite a brainwave doctor into it. It has the same controls as the first slot, so you can layer two to '+BW_N+' tones, each with its own beat path, drift and carrier pitch.')}));
 kids.push(checkbox('bwOn'+sf,'Invite '+who,()=>B().on,v=>invite(key,v)));
 kids.push(slider('bwVol'+sf,'Brainwave volume'+tag,0,100,1,()=>B().vol,v=>{ B().vol=v; const d=room.present.get(key); if(d) d.strip.setVol(layerVol(key)); },volTxt));
 kids.push(select('bwCarrier'+sf,'Carrier tone, quick choice'+tag,SOLF.concat([['custom','Custom: set with the carrier pitch slider below']]),()=>SOLF.some(x=>x[0]===B().carrier)?B().carrier:'custom',v=>{ if(v==='custom') return; B().carrier=+v; A(); CTL['bwCarrierHz'+sf]&&CTL['bwCarrierHz'+sf].refresh(); }));
 kids.push(slider('bwCarrierHz'+sf,'Carrier pitch, held steady, in hertz'+tag,40,1000,0.5,()=>B().carrier,v=>{ B().carrier=v; A(); CTL['bwCarrier'+sf]&&CTL['bwCarrier'+sf].refresh(); },v=>(Math.round(v*10)/10)+' hertz, steady'+(v>500?', high for a binaural beat':'')));
 kids.push(slider('bwStart'+sf,'Beat at the start'+tag,0.5,40,0.1,()=>B().beatStart,v=>{ B().beatStart=v; J(); },hzTxt));
 kids.push(slider('bwEnd'+sf,'Beat at the end of the glide'+tag,0.5,40,0.1,()=>B().beatEnd,v=>{ B().beatEnd=v; J(); },hzTxt));
 kids.push(slider('bwJourney'+sf,'Length of the glide'+tag,5,480,5,()=>B().journey,v=>{ B().journey=v; J(); },v=>minsWords(v)));
 kids.push(select('bwCurve'+sf,'Shape of the glide'+tag,BW_CURVES,()=>B().curve,v=>{ B().curve=v; J(); }));
 kids.push(checkbox('bwDrift'+sf,'Beat drift, a slow wandering around the glide'+tag,()=>B().drift,v=>{ B().drift=v; A(); }));
 kids.push(slider('bwDriftHz'+sf,'How far the beat drifts'+tag,0.05,1.5,0.05,()=>B().driftHz,v=>{ B().driftHz=v; A(); },v=>'up and down by '+(Math.round(v*100)/100)+' hertz'));
 kids.push(slider('bwDriftMin'+sf,'How slowly it drifts'+tag,2,30,1,()=>B().driftMin,v=>{ B().driftMin=v; A(); },v=>'one wander every '+minsWords(v)));
 kids.push(checkbox('bwBin'+sf,'Binaural tone, one pitch in each ear'+tag,()=>B().bin,v=>{ B().bin=v; A(); }));
 kids.push(checkbox('bwIso'+sf,'Isochronic pulse'+(n===1?' underneath':tag),()=>B().iso,v=>{ B().iso=v; A(); }));
 kids.push(slider('bwIsoVol'+sf,'Isochronic pulse volume'+tag,0,100,1,()=>B().isoVol,v=>{ B().isoVol=v; A(); },volTxt));
 kids.push(checkbox('bwIsoSame'+sf,'Isochronic pulse uses the same carrier pitch'+tag,()=>B().isoSame,v=>{ B().isoSame=v; A(); }));
 kids.push(slider('bwIsoCar'+sf,'Isochronic carrier pitch, held steady, in hertz'+tag+' (used when the box above is unticked)',40,1000,0.5,()=>B().isoCarrier,v=>{ B().isoCarrier=v; A(); },v=>(Math.round(v*10)/10)+' hertz, steady'));
 kids.push(slider('bwIsoSoft'+sf,'Isochronic pulse softness'+tag,0,100,1,()=>B().isoSoft,v=>{ B().isoSoft=v; A(); },v=>pct(v)+(v<30?', hard and clear, nearly square':v<70?', balanced':', very soft, sine-like')));
 kids.push(select('bwSolf'+sf,'Extra solfeggio tone, softly swelling'+tag,[[0,'None']].concat(SOLF.filter(x=>x[0]>=174)),()=>B().solf,v=>{ B().solf=+v; A(); }));
 kids.push(slider('bwSolfVol'+sf,'Solfeggio tone volume'+tag,0,100,1,()=>B().solfVol,v=>{ B().solfVol=v; A(); },volTxt));
 kids.push(el('p',{id:'st-'+sid(key),class:'lstate'}), el('button',{type:'button',id:'ask-'+sid(key),class:'ask',text:'Ask '+who+' to leave',onclick:()=>askToLeave(key)}));
 const sec=section(key,bwTitle(key),kids,false); return sec; }


/* ---------- beat journey presets: a beat path and a ready-made carrier for each tone; every slider stays adjustable afterwards ---------- */
const BEAT_PRESETS=[
 {id:'wind-down',name:'Wind down to deep sleep, one hour',desc:'Beta eases through alpha and theta into delta over 60 minutes on a warm 136.1 hertz carrier, with a soft isochronic pulse at 100 hertz following the same path. Start at 14 hertz, finish at 2.',
  slots:[{carrier:136.1,beatStart:14,beatEnd:2,journey:60,curve:'ease',vol:26},{carrier:100,beatStart:14,beatEnd:2,journey:60,curve:'ease',bin:false,iso:true,isoVol:22,isoSame:true,vol:20}]},
 {id:'allnight',name:'Alpha to delta, all night, eight hours',desc:'A very slow glide from 10 hertz down to 1.5 over eight hours on a low 110 hertz carrier, quick at first and then settling. Pair it with the sleep timer at eight hours.',
  slots:[{carrier:110,beatStart:10,beatEnd:1.5,journey:480,curve:'fast',vol:22}]},
 {id:'beta-calm',name:'Beta to alpha, calm down in half an hour',desc:'From a busy 18 hertz beta down to a relaxed 10 hertz alpha over 30 minutes on a clear 200 hertz carrier.',
  slots:[{carrier:200,beatStart:18,beatEnd:10,journey:30,curve:'linear',vol:25}]},
 {id:'theta-med',name:'Theta meditation, slow descent',desc:'Alpha at 9 hertz settles into theta at 5 over 45 minutes on 174 hertz, with a second, deeper layer at 100 hertz gliding from 6 to 4.',
  slots:[{carrier:174,beatStart:9,beatEnd:5,journey:45,curve:'ease',vol:24},{carrier:100,beatStart:6,beatEnd:4,journey:45,curve:'slow',vol:18}]},
 {id:'deep-delta',name:'Deep delta, long and steady',desc:'A near-steady 2.5 hertz drifting to 1.5 over 90 minutes on a low 100 hertz carrier, for the deepest rest.',
  slots:[{carrier:100,beatStart:2.5,beatEnd:1.5,journey:90,curve:'linear',vol:24}]},
 {id:'four-layers',name:'Four layers, layered descent',desc:'Four tones, each with its own path and carrier, all settling over 90 minutes: binaural 12 to 3 on 136.1, binaural 9 to 2 on 174 (slow at first), an isochronic pulse 7 to 1.5 on 220 (quick at first), and a deep binaural 4 to 1 on 100.',
  slots:[{carrier:136.1,beatStart:12,beatEnd:3,journey:90,curve:'ease',vol:18},{carrier:174,beatStart:9,beatEnd:2,journey:90,curve:'slow',vol:14},{carrier:220,beatStart:7,beatEnd:1.5,journey:90,curve:'fast',bin:false,iso:true,isoVol:20,isoSame:true,vol:14},{carrier:100,beatStart:4,beatEnd:1,journey:90,curve:'linear',vol:14}]},
 {id:'morning',name:'Gentle morning lift, delta to beta in twenty minutes',desc:'From 2 hertz up to 16 over 20 minutes on a brighter 220 hertz carrier, rising slowly at first, to wake without a jolt.',
  slots:[{carrier:220,beatStart:2,beatEnd:16,journey:20,curve:'slow',vol:22}]},
 {id:'focus',name:'Focus, alpha to low beta, forty minutes',desc:'10 hertz rising to 15 over 40 minutes on 200 hertz, with an isochronic pulse on 400 hertz at the same beat for a speaker.',
  slots:[{carrier:200,beatStart:10,beatEnd:15,journey:40,curve:'ease',vol:22},{carrier:400,beatStart:10,beatEnd:15,journey:40,curve:'ease',bin:false,iso:true,isoVol:20,isoSame:true,vol:18}]}
];
function applyBeatPreset(p){ BW_KEYS.forEach((k,i)=>{ const o=Object.assign(JSON.parse(JSON.stringify(BW_DEF)),p.slots[i]||{}); o.on=!!p.slots[i]; if(!o.on) o.vol=BW_DEF.vol; if(k==='brainwave') S.bw=o; else S.bwx[k]=o; });
 save(); refreshAll(); refreshAllLayers(); if(playing){ reconcile(); for(const bk of BW_KEYS){ const d=room.present.get(bk); if(d){ d.player.apply(); d.player.journey(0); } } }
 say(p.name+' loaded into '+p.slots.length+' brainwave slot'+(p.slots.length===1?'':'s')+'. '+(playing?'The beat path starts again from the beginning.':'Press Start to hear it.')+' Every slider is still yours to change.'); }

/* ---------- build the page ---------- */
function build(){ const host=$('app'); host.innerHTML='';
 host.appendChild(section('doctors','The doctors',[
  el('p',{class:'hint',text:'Every sound you invite is a friendly doctor. Choose how many may be in the room at once. Extra invited doctors wait outside and, if you like, take turns, so the night keeps changing. Any doctor can be asked to leave, and it fades out gently.'}),
  el('p',{id:'roomSummary'}), el('ul',{id:'roomList',class:'room'}),
  slider('cap','How many doctors in the room at once',1,12,1,()=>S.doctors.cap,v=>{ S.doctors.cap=v; if(playing) reconcile(); },v=>v+' doctor'+(v==1?'':'s')),
  select('full','When the room is full and you invite another',[['swap','The newcomer comes in, and the doctor who has been in longest waits outside'],['wait','The newcomer waits outside for a turn']],()=>S.doctors.full,v=>{ S.doctors.full=v; }),
  checkbox('turns','Waiting doctors take turns',()=>S.doctors.turns,v=>{ S.doctors.turns=v; room.lastTurn=Date.now(); }),
  slider('turnMin','How long each turn lasts',5,60,5,()=>S.doctors.turnMin,v=>{ S.doctors.turnMin=v; },v=>'about '+v+' minutes'),
  checkbox('limiter','Gentle limiter, so no doctor gets louder than you set',()=>S.doctors.limiter,v=>{ S.doctors.limiter=v; for(const d of room.present.values()) d.strip.applyLimiter(); say(v?'Gentle limiter on.':'Gentle limiter off.'); }),
  slider('limit','How lightly the limiter holds back loud moments',0,100,5,()=>S.doctors.limit,v=>{ S.doctors.limit=v; for(const d of room.present.values()) d.strip.applyLimiter(); },v=>v<30?pct(v)+', firm':v<70?pct(v)+', gentle':pct(v)+', very light'),
  el('button',{type:'button',id:'allLeave',text:'Ask every doctor to leave',onclick:()=>everyoneLeave()}) ],true));
 host.appendChild(section('waterjourney','The Water Journey, eight hours',[el('p',{class:'hint',text:'The full water journey as one continuous eight-hour piece: mountain stream, brook, river, waterfall, cave, lagoon, ocean and rain, then back to the mountain stream, with the same balanced water sounds as the Water Cycle Sanctuary. It opens in that app with eight-hour continuous play already switched on; tap Start there. It takes the place of this page while it plays.'}),el('button',{type:'button',id:'openWaterJourney',text:'Open the eight-hour Water Journey',onclick:()=>{ say('Opening the Water Journey. Tap Start there to begin.'); openWaterJourney(); }})],false));
 for(const W of MAN.worlds){ const ls=MAN.layers.filter(l=>l.world===W.id);
  const sv=el('button',{type:'button',id:'offsave-'+W.id,text:'Save '+W.name+' for offline'}); sv.addEventListener('click',()=>saveWorld(W.id));
  const rm=el('button',{type:'button',id:'offrm-'+W.id,text:'Remove the offline copy of '+W.name}); rm.hidden=true; rm.addEventListener('click',()=>removeWorld(W.id));
  host.appendChild(section('w-'+W.id,W.name,[el('p',{class:'hint',text:W.about+' '+ls.length+' doctors. Download size about '+mb(W.bytes)+'.'}),el('div',{class:'offline'},[el('p',{id:'off-'+W.id,text:'Checking the offline copy.'}),sv,' ',rm])].concat(ls.map(layerUI)),false)); }

 const BW_HINT='Binaural beats: a slightly different tone in each ear, so wear stereo headphones and keep the output on Stereo. The beat glides from a start rate to an end rate, along the curve you choose, and can drift a little around it. The carrier pitch is held steady and never drifts. An isochronic pulse can be added underneath or used on its own; it also works on a speaker. Brainwave doctors are tone layers: they never take turns and do not use up the room places.';
 BW_KEYS.forEach(key=>host.appendChild(bwSection(key,BW_HINT)));
 const bpl=el('ul',{class:'presets'}); BEAT_PRESETS.forEach(p=>{ const b=el('button',{type:'button',id:'beatpreset-'+p.id,text:p.name}); b.addEventListener('click',()=>applyBeatPreset(p)); bpl.appendChild(el('li',{},[b,el('p',{class:'hint',text:p.desc})])); });
 host.appendChild(section('beatpresets','Beat journey presets',[el('p',{class:'hint',text:'Ready-made beat paths with a good carrier for each tone. Loading one fills the brainwave doctor slots and leaves your sounds as they are. Then change anything: every beat, carrier, length, curve and drift is still a slider.'}),bpl],false));
 const H=()=>{ if(engine) engine.applyHyp(); };
 host.appendChild(section('hypnotic','Hypnotic modules',[
  el('p',{class:'hint',text:'Slow, low-intensity movements across the whole mix, each with its own switch. They start gentle. No voices, no guidance and nothing hidden.'}),
  el('h3',{text:'Crossfeed modulation'}),
  checkbox('xOn','Crossfeed modulation: left and right slowly borrow from each other',()=>S.hyp.xfeed.on,v=>{ S.hyp.xfeed.on=v; H(); say(v?'Crossfeed modulation on.':'Crossfeed modulation off.'); }),
  slider('xDepth','Crossfeed depth',0,100,5,()=>S.hyp.xfeed.depth,v=>{ S.hyp.xfeed.depth=v; H(); },v=>pct(v)+(v<=30?', subtle':v<=65?', noticeable':', strong')),
  slider('xPeriod','Crossfeed cycle',20,600,10,()=>S.hyp.xfeed.period,v=>{ S.hyp.xfeed.period=v; H(); },v=>'about '+secsWords(v)),
  el('h3',{text:'Filter drift'}),
  checkbox('fOn','Filter drift: the sound slowly darkens and brightens',()=>S.hyp.filt.on,v=>{ S.hyp.filt.on=v; H(); say(v?'Filter drift on.':'Filter drift off.'); }),
  select('fStyle','Filter drift style',[['lowpass','Darker and lighter, a gentle lowpass'],['band','A soft moving glow, a gentle band sweep']],()=>S.hyp.filt.style,v=>{ S.hyp.filt.style=v; H(); }),
  slider('fDepth','Filter drift depth',0,100,5,()=>S.hyp.filt.depth,v=>{ S.hyp.filt.depth=v; H(); },v=>pct(v)+(v<=30?', subtle':v<=65?', noticeable':', strong')),
  slider('fPeriod','Filter drift cycle',20,900,10,()=>S.hyp.filt.period,v=>{ S.hyp.filt.period=v; H(); },v=>'about '+secsWords(v)),
  el('h3',{text:'Breathing'}),
  checkbox('bOn','Breathing: the whole mix swells and settles like slow breaths',()=>S.hyp.breath.on,v=>{ S.hyp.breath.on=v; H(); say(v?'Breathing on.':'Breathing off.'); }),
  slider('bDepth','Breathing depth',0,100,5,()=>S.hyp.breath.depth,v=>{ S.hyp.breath.depth=v; H(); },v=>pct(v)+(v<=30?', subtle':', noticeable')),
  slider('bBpm','Breaths per minute',2,12,1,()=>S.hyp.breath.bpm,v=>{ S.hyp.breath.bpm=v; H(); },v=>v+' breaths a minute')],false));
 const natGo=()=>{ for(const d of room.present.values()){ d.strip.nextDrift=0; if(!S.nat.on) d.strip.driftStep(true); } };
 const breathPace=[0,4,5,5.5,6,7,8,10].map(v=>[v,v?(v===5.5?'5 and a half':v)+' breaths a minute'+(v===4?' (very slow)':v===6?', a well-known calming pace':''):'Off']);
 host.appendChild(section('feel','Fade in, natural drift and bass warmth',[
  el('p',{class:'hint',text:'Controls from Sound Sanctuary, now here. All of them are sliders and tick boxes that you can change while it plays.'}),
  slider('fadeIn','Fade in at the start',0,180,5,()=>S.fadeIn,v=>{ S.fadeIn=v; },v=>v==0?'no fade, starts at once':secsWords(v)),
  checkbox('natOn','Natural drift: sounds swell, fade and move from side to side, like the soundtrack of a nature film',()=>S.nat.on,v=>{ S.nat.on=v; natGo(); say(v?'Natural drift on.':'Natural drift off. The sounds settle back to the middle.'); }),
  slider('natAmount','Drift amount',0,100,5,()=>S.nat.amount,v=>{ S.nat.amount=v; natGo(); },v=>v==0?'none':pct(v)+(v<=30?', subtle':v<=60?', gentle':', wide')),
  slider('warmth','Bass warmth',0,9,1,()=>S.warmth,v=>{ S.warmth=v; if(engine) engine.applyWarm(); },v=>v==0?'off':'plus '+v+' decibels'),
  el('p',{class:'hint',text:'Bass warmth adds a gentle boost to the low end, for good speakers. The binaural tones, brainwave layer and clocks keep their own steady positions. Natural drift never moves the binaural beat from side to side.'})],false));
 host.appendChild(section('guide','Breathing guide',[
  el('p',{class:'hint',text:'A soft tone rises while you breathe in and falls while you breathe out. This is separate from the Breathing option in Hypnotic modules, which makes the whole mix swell and settle.'}),
  select('guideRate','Breathing pace',breathPace,()=>S.guide.rate,v=>{ S.guide.rate=+v; if(engine) engine.nextBreath=0; say(+v?'Breathing guide: '+v+' breaths a minute.':'Breathing guide off.'); }),
  select('guideRatio','Breathing pattern',[[0.5,'Equal in and out'],[0.4,'Longer out-breath, more calming'],[0.33,'Out-breath twice as long']],()=>S.guide.ratio,v=>{ S.guide.ratio=+v; if(engine) engine.nextBreath=0; }),
  slider('guideVol','Breathing tone volume',0,100,5,()=>S.guide.vol,v=>{ S.guide.vol=v; if(engine) engine.applyGuide(); },v=>v==0?'silent':pct(v)),
  checkbox('guideSpeak','Also say in and out with a voice',()=>S.guide.speak,v=>{ S.guide.speak=v; })],false));
 const ex=(key,field,v)=>{ S.extras[key][field]=v; if(engine&&engine.ext) engine.ext.apply(); };
 const everyTxt=v=>'about every '+secsWords(v), vTxt=v=>v==0?'off':pct(v);
 const strikeBtn=(id,label,kind,vol)=>el('button',{type:'button',id,text:label,onclick:()=>{ if(!playing){ say('Press Start first.'); return; } if(!(S.extras[vol].vol>0)){ say('Raise its volume above off first.'); return; } engine.ext.now(kind); say(label+'.'); }});
 host.appendChild(section('extras','Noise, singing bowl, gong bath, crystal bowl and didgeridoo',[
  el('p',{class:'hint',text:'More from Sound Sanctuary, all made inside the app so they need no download. Each is off until you raise its volume, and each volume is a slider.'}),
  el('h3',{text:'Noise bed'}),
  select('noiseType','Noise colour',[['brown','Brown noise: deep, like a distant waterfall'],['pink','Pink noise: softer, like steady rain'],['white','White noise: bright hiss']],()=>S.extras.noise.type,v=>ex('noise','type',v)),
  slider('noiseVol','Noise volume',0,100,1,()=>S.extras.noise.vol,v=>ex('noise','vol',v),vTxt),
  el('h3',{text:'Singing bowl'}),
  select('bowlPitch','Bowl pitch',[[55,'Very deep, 55 hertz'],[65,'Deep, 65 hertz'],[87,'Deep, 87 hertz, an octave below 174'],[110,'Low, 110 hertz'],[136.1,'Om tone, 136.1 hertz'],[142.5,'142.5 hertz, an octave below 285'],[174,'174 hertz'],[285,'285 hertz'],[528,'528 hertz']],()=>S.extras.bowl.pitch,v=>ex('bowl','pitch',+v)),
  slider('bowlEvery','Bowl rings about every',15,240,5,()=>S.extras.bowl.every,v=>ex('bowl','every',v),everyTxt),
  slider('bowlVol','Singing bowl volume',0,100,1,()=>S.extras.bowl.vol,v=>ex('bowl','vol',v),vTxt),
  strikeBtn('bowlNow','Strike a bowl now','bowl','bowl'),
  el('h3',{text:'Gong bath'}),
  select('gongSize','Gong type',[[45,'Huge planet gong, very deep'],[58,'Large tam-tam, deep'],[75,'Medium tam-tam'],[100,'Smaller gong, brighter']],()=>S.extras.gong.size,v=>ex('gong','size',+v)),
  slider('gongEvery','Gong strikes about every',15,240,5,()=>S.extras.gong.every,v=>ex('gong','every',v),everyTxt),
  slider('gongVol','Gong volume',0,100,1,()=>S.extras.gong.vol,v=>ex('gong','vol',v),vTxt),
  strikeBtn('gongNow','Strike a gong now','gong','gong'),
  el('h3',{text:'Crystal bowl'}),
  select('crystalPitch','Crystal bowl note',[[65.4,'C, very low, 65 hertz'],[87.3,'F, low, 87 hertz'],[110,'A, low, 110 hertz'],[130.8,'C, 131 hertz'],[174,'174 hertz'],[261.6,'Middle C, 262 hertz'],[285,'285 hertz'],[528,'528 hertz']],()=>S.extras.crystal.pitch,v=>ex('crystal','pitch',+v)),
  slider('crystalEvery','Crystal bowl rings about every',15,240,5,()=>S.extras.crystal.every,v=>ex('crystal','every',v),everyTxt),
  slider('crystalVol','Crystal bowl volume',0,100,1,()=>S.extras.crystal.vol,v=>ex('crystal','vol',v),vTxt),
  strikeBtn('crystalNow','Ring the crystal bowl now','crystal','crystal'),
  el('h3',{text:'Didgeridoo drone'}),
  select('didgPitch','Drone pitch',[[55,'A, very deep, 55 hertz'],[65.4,'C, deep, 65 hertz'],[73.4,'D, classic didgeridoo, 73 hertz'],[87.3,'F, 87 hertz']],()=>S.extras.didg.pitch,v=>ex('didg','pitch',+v)),
  slider('didgVol','Didgeridoo drone volume',0,100,1,()=>S.extras.didg.vol,v=>ex('didg','vol',v),vTxt)],false));

 const tnt=()=>{ const e=$('tunedNotes'); if(e) e.textContent=tunedSetWords(); };
 host.appendChild(section('bowlsets','Singing and crystal bowl sets, tuned',[
  el('p',{class:'hint',text:'Two large sets. The tuned set is synthesised in the app: seven singing bowls and four crystal bowls, all in whole-number tuning from one root, so they never clash with each other or with the brainwave carrier. The recorded set is five real recordings: three Tibetan bowls and two crystal bowls. Each volume starts off. Every level is a slider.'}),
  el('h3',{text:'Tuned set, synthesised'}),
  select('tunedRoot','Root note of the set',Object.keys(BOWL_KEYS).map(k=>[k,BOWL_KEYS[k][0]]),()=>S.extras.tuned.root,v=>{ ex('tuned','root',v); tnt(); }),
  select('tunedScale','Scale',Object.keys(BOWL_SCALES).map(k=>[k,BOWL_SCALES[k].name]),()=>S.extras.tuned.scale,v=>{ ex('tuned','scale',v); tnt(); }),
  select('tunedMix','Which bowls ring',[['both','Both singing and crystal bowls, mostly singing'],['singing','Singing bowls only'],['crystal','Crystal bowls only']],()=>S.extras.tuned.mix,v=>ex('tuned','mix',v)),
  select('tunedStyle','Room',[['city','City: rings for the usual time'],['country','Country: rings on longer, wider apart, less often']],()=>S.extras.tuned.style,v=>ex('tuned','style',v)),
  slider('tunedEvery','A bowl rings about every',15,300,5,()=>S.extras.tuned.every,v=>ex('tuned','every',v),everyTxt),
  slider('tunedVol','Tuned bowls volume',0,100,1,()=>S.extras.tuned.vol,v=>ex('tuned','vol',v),vTxt),
  el('button',{type:'button',id:'tunedSing',text:'Strike a tuned singing bowl now',onclick:()=>{ if(!playing){ say('Press Start first.'); return; } if(!(S.extras.tuned.vol>0)){ say('Raise the tuned bowls volume above off first.'); return; } engine.ext.tunedStrike(ctx.currentTime+0.05,'singing'); }}),
  el('button',{type:'button',id:'tunedCrys',text:'Strike a tuned crystal bowl now',onclick:()=>{ if(!playing){ say('Press Start first.'); return; } if(!(S.extras.tuned.vol>0)){ say('Raise the tuned bowls volume above off first.'); return; } engine.ext.tunedStrike(ctx.currentTime+0.05,'crystal'); }}),
  el('button',{type:'button',id:'tunedSay',text:'Say the notes of this set',onclick:()=>{ tnt(); say(tunedSetWords()); }}),
  el('p',{id:'tunedNotes',class:'hint',text:tunedSetWords()}),
  el('h3',{text:'Recorded set, five real bowls'}),
  slider('recVol','Recorded bowls volume',0,100,1,()=>S.extras.rec.vol,v=>ex('rec','vol',v),vTxt),
  slider('recEvery','A recorded bowl rings about every',20,600,10,()=>S.extras.rec.every,v=>ex('rec','every',v),everyTxt),
  slider('recMix','How many are crystal bowls rather than Tibetan',0,100,5,()=>S.extras.rec.mix,v=>ex('rec','mix',v),v=>pct(v)+' crystal, '+pct(100-v)+' Tibetan')
 ].concat(REC_BOWLS.map(b=>el('button',{type:'button',id:'rec-'+b.id,text:'Ring now: '+b.name,onclick:()=>{ if(!playing){ say('Press Start first.'); return; } if(!(S.extras.rec.vol>0)){ say('Raise the recorded bowls volume above off first.'); return; } engine.ext.recStrike(ctx.currentTime+0.05,b.id); say('Ringing: '+b.name+'. Pitches are estimated.'); }}))).concat([
  el('p',{class:'hint',text:'Pitches of the recordings were estimated by spectrum analysis and are approximate. Credits and licences are on the credits page and in packs/bowls/BOWL-CREDITS.txt.'})]),false));
 host.appendChild(section('output','Sound output and sleep timer',[
  select('outMode','Output',[['stereo','Stereo, for the living room or headphones'],['mono','Mono, for one bedroom speaker']],()=>S.out,v=>{ S.out=v; if(engine) engine.applyOut(); say(v==='mono'?'Mono, bedroom. Both sides are blended into one. Binaural beats need stereo, so add the isochronic pulse if you want the beat.':'Stereo, living room or headphones.'); }),
  slider('master','Master volume',0,100,1,()=>S.master,v=>{ S.master=v; if(engine) engine.applyMaster(); },volTxt),
  slider('balance','Balance between the two ears',-100,100,5,()=>S.balance,v=>{ S.balance=v; if(engine) engine.applyBalance(); },v=>v==0?'centred':(v<0?'left, ':'right, ')+Math.abs(v)+' percent'),
  select('audioMode','When the phone is locked',[['background','Keep playing when the screen locks (recommended)'],['playback','Standard playback'],['mix','Mix with other apps, quieter']],()=>S.audioMode,v=>{ S.audioMode=v; if(ctx){ setAudioSession(); routeOutput(); } }),
  select('timerMin','Sleep timer',[[0,'Off, play until I stop it']].concat([15,30,45,60,90,120,180,240,300,360,420,480,600].map(m=>[m,minsWords(m)])),()=>S.timer.min,v=>{ S.timer.min=+v; setTimer(); say(+v?'Sleep timer: '+minsWords(+v)+(playing?', starting now.':', starting when you press Start.'):'Sleep timer off.'); }),
  select('timerFade','Fade out over the last',[1,5,10,15,20,30].map(m=>[m,minsWords(m)]),()=>S.timer.fade,v=>{ S.timer.fade=+v; setTimer(timerEnd?timerLeft():null); }),
  el('p',{id:'timerLeft'})],false));
 const pl=el('ul',{class:'presets'}); BUILTIN.forEach(p=>{ const b=el('button',{type:'button',id:'preset-'+p.id,text:p.name}); b.addEventListener('click',()=>applyPreset(p)); pl.appendChild(el('li',{},[b,el('p',{class:'hint',text:p.desc})])); });
 host.appendChild(section('presets','Presets',[el('h3',{text:'Ready-made'}),pl,el('h3',{text:'Your presets'}),el('div',{class:'field'},[el('label',{for:'presetName',text:'Name for a new preset'}),el('input',{type:'text',id:'presetName',autocomplete:'off'})]),
  el('button',{type:'button',id:'presetSave',text:'Save everything as a preset',onclick:savePreset}),el('ul',{id:'userPresets'})],false));
 host.appendChild(section('offline','Offline and storage',[el('p',{class:'hint',text:'Each world can be saved on the phone so it plays in Airplane Mode. Save the worlds you love; you do not need all of them. The app itself is saved the first time it opens.'}),el('p',{id:'storageInfo'}),
  el('button',{type:'button',id:'saveAll',text:'Save every world for offline, about '+mb(MAN.worlds.reduce((a,w)=>a+w.bytes,0)),onclick:async()=>{ for(const w of MAN.worlds) await saveWorld(w.id); }})],false));
 host.appendChild(section('credits','Credits and licences',[el('p',{},['Every recording is Creative Commons: CC0 (public domain) or CC BY (attribution). The same list is on the ',el('a',{href:'credits.html',text:'credits page'}),'.'])].concat(creditsList()),false));
 IMP.sections().reverse().forEach(sec=>host.insertBefore(sec,host.children[1]||null));
 if(window.USLectures) host.insertBefore(window.USLectures.section({section,el,slider,checkbox,select}), host.children[1]||null);
 if(window.USTeachers) host.insertBefore(window.USTeachers.section({section,el,slider,checkbox,select}), host.children[2]||null);
 renderRoom(); renderPresets(); renderTimerLeft(); refreshAllLayers(); MAN.worlds.forEach(w=>renderOffline(w.id)); renderStorage(); IMP.afterBuild(); }
function creditsList(){ const out=[]; for(const W of MAN.worlds){ const ul=el('ul',{}); MAN.layers.filter(l=>l.world===W.id).forEach(l=>{ if(l.imported){ ul.appendChild(el('li',{text:l.name+': imported by you.'})); return; } if(!l.credits.length){ ul.appendChild(el('li',{text:l.name+': synthesised in the app, no recording.'})); return; }
  l.credits.forEach(c=>ul.appendChild(el('li',{},[l.name+': ',el('a',{href:c.url,text:'\u201c'+c.title+'\u201d by '+c.author}),', ',el('a',{href:c.licenceUrl,text:c.licence}),'.']))); }); out.push(el('h3',{text:W.name}),ul); } return out; }

/* ---------- boot ---------- */
async function boot(){ say('Cross-disciplinary Sanctuary version 3. Loading.');
 try{ const r=await fetch('manifest.json'); MAN=await r.json(); }catch(e){ say('Sorry, the list of sounds could not be loaded. Check the internet connection and reload.'); return; }
 const bases=window.US_BASES||{}; MAN.worlds.forEach(w=>{ w.base=bases[w.id]||('packs/'+w.id+'/'); WORLD[w.id]=w; }); MAN.layers.forEach(l=>LAY[l.key]=l);
 IMP.hooks.rebuild=()=>build(); IMP.hooks.refreshAll=()=>refreshAll(); await IMP.init();
 S=load(); IMP.applyWorlds(); build(); offerResumeLast();
 $('startBtn').addEventListener('click',()=>{ if(!playing) start(); else say('Already playing. '+roomWords()); });
 $('stopBtn').addEventListener('click',()=>{ const lec=window.USLectures&&window.USLectures.isActive(), tch=window.USTeachers&&window.USTeachers.isActive(); if(playing) stop(); else if(lec||tch){ if(lec) window.USLectures.stopAll(); if(tch) window.USTeachers.stopAll(); say(lec?'Stopped the lecture.':'Stopped the Imaginative Teachers.'); } else say('Nothing is playing.'); });
 $('resumeBtn').addEventListener('click',resumeNow); $('resumeLastBtn').addEventListener('click',()=>{ const R=readSession(); if(R) resumeFrom(R); else { $('resumeLast').hidden=true; say('Nothing to resume.'); } });
 $('describeBtn').addEventListener('click',()=>say(roomWords()+(timerEnd?' '+$('timerLeft').textContent:'')));
 if('serviceWorker' in navigator&&location.protocol!=='file:'){ try{ await navigator.serviceWorker.register('sw.js'); }catch(e){ console.warn('service worker not registered',e&&e.message); } }
 const n=invitedKeys().length; say('Cross-disciplinary Sanctuary version 3. '+(n?n+' doctor'+(n===1?' is':'s are')+' invited. Press Start.':'Choose a preset, or open a world and invite some doctors, then press Start.')); }
window.__us={get S(){return S;},get MAN(){return MAN;},room,get engine(){return engine;},get ctx(){return ctx;},get playing(){return playing;},start,stop,invite,askToLeave,reconcile,applyPreset,BUILTIN,saveWorld,removeWorld,worldCached,loadErrors,RAW,ENS_BUF,
 layerInfo:()=>{ const o={}; for(const [k,d] of room.present) o[k]=Object.assign({loaded:d.loaded,failed:d.failed,pres:+d.strip.pres.gain.value.toFixed(3)},d.player.info()); return o; },waiting:()=>[...room.waitSince.keys()],timerLeft,setTimer,save,refreshAll,turnTaking};
document.addEventListener('DOMContentLoaded',boot);
