/* Ultimate Sanctuary: import your own sounds. Files are kept in IndexedDB on this device, scanned for repeated loops,
   trimmed to a seamless loop if you wish, and played in the mixer like the built-in sounds. Made for Ahsan Ali. */
(function(){ 'use strict';
const IMPORT_MAX_MB=100, IMPORT_MAX_BYTES=IMPORT_MAX_MB*1024*1024;   // per-file limit; there is no separate batch limit
const LECTURE_MIN_S=1200;      // longer than 20 minutes: filed under lectures and not scanned unless you press Scan anyway
const FULL_DECODE_MAX_S=240;   // up to 4 minutes is decoded in one go; longer MP3 and WAV files are decoded in 120 second slices
const CHUNK_S=120, FRAME_S=0.5, FACT=22, DEC_SR=44100, FS=DEC_SR/FACT, FR_N=Math.round(FRAME_S*DEC_SR);
const BLOCKS=[{log:16,minL:1,maxL:10},{log:18,minL:5,maxL:45}];
const CATS=[['fire','Fire'],['clock','Clock'],['lecture','Lecture'],['nature','Nature'],['other','Other']];
const KEYS={fire:/fire|crackl|hearth|flame|campfire|bonfire|embers|log\b/i,clock:/clock|tick|tock|chime|pendulum|grandfather|cuckoo|metronome/i,
 lecture:/lectur|chapter|audiobook|podcast|talk\b|episode|speech|essay|lesson|seminar|sermon|interview|\bpart\s*\d|history of/i,
 nature:/rain|river|stream|ocean|sea\b|wave|wind|forest|wood|bird|thunder|storm|nature|water|brook|creek|jungle|cricket|frog|owl|waterfall|beach/i};
const $$=id=>document.getElementById(id);
let db=null; const recs=new Map(), pend=new Map(), info={}, cancel=new Set(); let preview=null, previewId=null; const hooks={};
function guess(name){ for(const c of ['lecture','fire','clock','nature']) if(KEYS[c].test(name)) return c; return 'other'; }
function niceName(f){ let n=String(f||'sound').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_+]+/g,' ').replace(/\s+/g,' ').trim(); try{ n=decodeURIComponent(n); }catch(e){} return (n||'Imported sound').replace(/^./,c=>c.toUpperCase()).slice(0,60); }
function live(m){ const e=$$('impLive'); if(!e) return; if(e.textContent===m) m=m+'\u00a0'; e.textContent=m; }
const num=v=>Math.round(v*10)/10;
function dur(s){ s=Math.round(s); if(s<90) return s+' seconds'; const m=Math.floor(s/60), r=s%60; return m+' minute'+(m===1?'':'s')+(r?' '+r+' seconds':''); }
function at(s){ s=Math.round(s); const m=Math.floor(s/60); return m?m+' minute'+(m===1?'':'s')+' '+(s%60)+' seconds':s+' seconds'; }
const MBs=b=>(Math.round(b/1e5)/10)+' MB';

/* ---------- storage ---------- */
function dbOpen(){ return new Promise((res,rej)=>{ if(!window.indexedDB) return rej(new Error('no indexedDB')); const r=indexedDB.open('ultimate-sanctuary-imports',1); r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'}); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
function tx(mode,fn){ return new Promise((res,rej)=>{ const t=db.transaction('files',mode), st=t.objectStore('files'); const rq=fn(st); t.oncomplete=()=>res(rq&&rq.result); t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); }); }
/* sound data is stored as an ArrayBuffer, not a Blob: Safari has had bugs storing Blobs in IndexedDB */
const dbAll=async()=>(await tx('readonly',s=>s.getAll())||[]).map(o=>{ if(o.buf){ o.blob=new Blob([o.buf],{type:o.btype||''}); delete o.buf; } return o; });
const dbPut=async r=>{ const o=Object.assign({},r); delete o.url; o.buf=await r.blob.arrayBuffer(); o.btype=r.blob.type; delete o.blob; return tx('readwrite',s=>s.put(o)); };
const dbDel=id=>tx('readwrite',s=>s.delete(id));
async function space(){ try{ if(navigator.storage&&navigator.storage.estimate){ const e=await navigator.storage.estimate(); return {free:(e.quota||0)-(e.usage||0),quota:e.quota||0,usage:e.usage||0}; } }catch(e){} return null; }

/* ---------- layers in the mixer ---------- */
function layerFor(rec){ if(rec.url) { try{ URL.revokeObjectURL(rec.url); }catch(e){} delete RAW[rec.url]; } rec.url=URL.createObjectURL(rec.blob);
 const f={f:rec.url,dur:rec.dur||0,bytes:rec.blob.size,lufs:rec.lufs==null?-23:rec.lufs,ch:rec.ch||2}; const key='import.'+rec.id; let L=LAY[key];
 const about='Imported by you ('+(CATS.find(c=>c[0]===rec.category)||CATS[4])[1].toLowerCase()+'). '+(rec.category==='lecture'?'Plays once through, like a lecture.':'Plays as a seamless loop.');
 if(!L){ L={world:'imports',key,name:rec.name,type:'import',files:[f],about,credits:[],vol:60,imported:true,impId:rec.id,category:rec.category}; MAN.layers.push(L); LAY[key]=L; }
 else Object.assign(L,{name:rec.name,about,category:rec.category,files:[f]});
 if(S&&S.layers&&!S.layers[key]) S.layers[key]=layerDefault(L); return L; }
function applyWorlds(){ for(const rec of recs.values()){ const L=LAY['import.'+rec.id]; if(!L) continue; const a=S.imp&&S.imp[rec.id]; if(a&&a.world&&WORLD[a.world]) L.world=a.world; else { L.world='imports'; if(S.imp) delete S.imp[rec.id]; } }
 for(const id in (S.imp||{})) if(!recs.has(id)) delete S.imp[id]; }
const worldIsSection=w=>MAN.worlds.some(x=>x.id===w);
const bal2=b=>{ b=clamp(+b,0,100); return {imp:Math.min(1,2*b/100),world:Math.min(1,2*(100-b)/100)}; };
function worldMult(w){ let m=1; for(const id in (S.imp||{})){ const a=S.imp[id]; if(a.world===w&&recs.has(id)) m=Math.min(m,bal2(a.bal).world); } return m; }
function mult(key){ if(!S.imp) return 1; if(key==='brainwave') return worldMult('tones'); const L=LAY[key]; if(!L) return 1; if(L.imported){ const a=S.imp[L.impId]; return a&&a.world?bal2(a.bal).imp:1; } return worldMult(L.world); }
function refreshMix(){ if(typeof engine!=='undefined'&&engine){ for(const d of room.present.values()) d.strip.setVol(layerVol(d.key)); if(engine.ext) engine.ext.apply(); } }

window.ImportPlayer=class ImportPlayer{ constructor(eng,L,strip){ this.c=eng.ctx; this.L=L; this.alive=true; this.src=null; this.out=this.c.createGain(); this.out.connect(strip.in); }
 async load(){ const f=this.L.files[0], c=this.c, lec=this.L.category==='lecture'||f.dur>300; const g=c.createGain(); g.gain.value=lec?1:normGain(f); g.connect(this.out); this.g=g;
  if(lec){ const a=new Audio(f.f); a.loop=false; a.setAttribute('playsinline',''); this.el=a; const s=c.createMediaElementSource(a); s.connect(g); this.src=s; await a.play().catch(()=>{}); return; }
  const ab=await fetchRaw(f.f); const b=await decode(c,ab); if(!b) throw new Error('decode failed'); if(!this.alive) return; const s=c.createBufferSource(); s.buffer=b; s.loop=true; s.connect(g); s.start(); this.src=s; this.buf=b; }
 schedule(){} stop(at){ this.alive=false; try{ if(this.el) this.el.pause(); if(this.src&&this.src.stop) this.src.stop(at); }catch(e){} setTimeout(()=>{ try{ this.out.disconnect(); }catch(e){} },Math.max(0,(at-this.c.currentTime)*1000)+300); }
 info(){ return {nodes:this.src?1:0,loop:!!(this.src&&this.src.loop)}; } };

/* ---------- decoding in slices, features, quality ---------- */
const offCtx=()=>{ const C=window.OfflineAudioContext||window.webkitOfflineAudioContext; return new C(2,1,DEC_SR); };
const decodeBuf=ab=>decode(offCtx(),ab);
async function sniff(blob){ const h=new Uint8Array(await blob.slice(0,65536).arrayBuffer()); const tag=(o,s)=>String.fromCharCode(...h.slice(o,o+s));
 if(tag(0,4)==='RIFF'&&tag(8,4)==='WAVE'){ const v=new DataView(h.buffer); let o=12, fmt=null, data=null; while(o+8<=h.length){ const id=tag(o,4), sz=v.getUint32(o+4,true); if(id==='fmt ') fmt={af:v.getUint16(o+8,true),ch:v.getUint16(o+10,true),sr:v.getUint32(o+12,true),ba:v.getUint16(o+20,true),bits:v.getUint16(o+22,true)};
   if(id==='data'){ data={off:o+8,size:(sz===0||sz===0xFFFFFFFF||o+8+sz>blob.size)?blob.size-(o+8):sz}; break; } o+=8+sz+(sz&1); }
  if(fmt&&data&&(fmt.af===1||fmt.af===0xFFFE)&&fmt.bits===16&&fmt.ch>=1&&fmt.ch<=2) return {fmt:'wav',w:fmt,data,dur:data.size/fmt.ba/fmt.sr,ch:fmt.ch}; return {fmt:'other'}; }
 if(tag(0,3)==='ID3'||(h[0]===0xFF&&(h[1]&0xE0)===0xE0)) return {fmt:'mp3'}; return {fmt:'other'}; }
function probeDur(blob){ return new Promise(res=>{ const a=new Audio(); const u=URL.createObjectURL(blob); let done=false; const fin=d=>{ if(done) return; done=true; try{ URL.revokeObjectURL(u); }catch(e){} res(isFinite(d)&&d>0?d:null); };
 a.preload='metadata'; a.onloadedmetadata=()=>fin(a.duration); a.onerror=()=>fin(null); setTimeout(()=>fin(null),8000); a.src=u; }); }
function wavHdr(sr,ch,bytes){ const b=new ArrayBuffer(44), v=new DataView(b), w=(o,s)=>{ for(let i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i)); };
 w(0,'RIFF'); v.setUint32(4,36+bytes,true); w(8,'WAVEfmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,ch,true); v.setUint32(24,sr,true); v.setUint32(28,sr*ch*2,true); v.setUint16(32,ch*2,true); v.setUint16(34,16,true); w(36,'data'); v.setUint32(40,bytes,true); return b; }
async function sliceDecode(blob,sn,total,t0,t1){ t1=Math.min(t1,total);
 if(sn.fmt==='wav'){ const w=sn.w, b0=sn.data.off+Math.floor(t0*w.sr)*w.ba, b1=Math.min(sn.data.off+sn.data.size,sn.data.off+Math.floor(t1*w.sr)*w.ba); if(b1<=b0) return null;
  return decodeBuf(await new Blob([wavHdr(w.sr,w.ch,b1-b0),blob.slice(b0,b1)]).arrayBuffer()); }
 const bps=blob.size/total, b0=Math.floor(t0*bps), b1=Math.min(blob.size,Math.ceil(t1*bps)+16000);
 for(const skip of [0,211,523,1049]){ const r=await decodeBuf(await blob.slice(b0+skip,b1).arrayBuffer()); if(r) return r; } return null; }
function newFeat(totalS){ const nf=Math.ceil(totalS/FRAME_S)+3; return {feat:new Float32Array(Math.ceil(totalS*FS)+FACT*4),filled:0,fr:{rms:new Float32Array(nf),peak:new Float32Array(nf),clip:new Float32Array(nf),zero:new Float32Array(nf),hf:new Float32Array(nf)},sumsq:0,cnt:0}; }
function ingest(F,buf,t0){ const n=buf.length, nc=Math.min(2,buf.numberOfChannels), c0=buf.getChannelData(0), c1=nc>1?buf.getChannelData(1):null, i0=Math.round(t0*FS), nfeat=Math.floor(n/FACT);
 for(let k=0;k<nfeat&&i0+k<F.feat.length;k++){ let a=0; const o=k*FACT; for(let j=0;j<FACT;j++) a+=c1?(c0[o+j]+c1[o+j])*0.5:c0[o+j]; F.feat[i0+k]=a/FACT; } F.filled=Math.max(F.filled,Math.min(F.feat.length,i0+nfeat));
 const f0=Math.round(t0/FRAME_S), R=F.fr;
 for(let f=0;f*FR_N<n;f++){ const a=f*FR_N, b=Math.min(n,a+FR_N); if(f0+f>=R.rms.length) break; let ss=0,pk=0,cl=0,zr=0,hf=0,prev=0;
  for(let i=a;i<b;i++){ const x=c0[i], y=c1?c1[i]:x, m=(x+y)*0.5, ax=Math.abs(x), ay=Math.abs(y); ss+=m*m; const p=ax>ay?ax:ay; if(p>pk) pk=p; if(p>=0.985) cl++; if(Math.abs(m)<2e-4) zr++; const d=m-prev; hf+=d*d; prev=m; }
  const len=b-a; R.rms[f0+f]=Math.sqrt(ss/len); R.peak[f0+f]=pk; R.clip[f0+f]=cl/len; R.zero[f0+f]=zr/len; R.hf[f0+f]=Math.sqrt(hf/len)/(Math.sqrt(ss/len)+1e-9); F.sumsq+=ss; F.cnt+=len; } }
function quality(F,t0,t1){ const R=F.fr, a=Math.max(0,Math.floor(t0/FRAME_S)), b=Math.min(R.rms.length-1,Math.max(a,Math.ceil(t1/FRAME_S)-1)), notes=[]; let rejected=null, pen=0;
 const rm=[]; let clipF=0,zero=0,hf=0,mx=0; for(let f=a;f<=b;f++){ rm.push(R.rms[f]); if(R.clip[f]>0.002) clipF++; zero+=R.zero[f]; hf+=R.hf[f]; if(R.rms[f]>mx) mx=R.rms[f]; } const n=rm.length||1; const med=rm.slice().sort((x,y)=>x-y)[Math.floor(n/2)]||0;
 if(clipF>0){ rejected='clipped'; notes.push('clipped'); } if(med<0.0018){ rejected=rejected||'silent'; notes.push('almost silent'); }
 else { const drops=rm.filter(v=>v<0.15*med).length; if(drops/n>0.1||zero/n>0.2){ rejected=rejected||'dropouts'; notes.push('has dropouts'); }
  if(mx>3.5*med){ pen+=0.3; notes.push('has a sudden loud event'); } if(hf/n>1.2){ pen+=0.15; notes.push('hissy'); } if(med<0.01){ pen+=0.2; notes.push('quiet'); } }
 return {q:Math.max(0,1-pen),notes,rejected}; }

/* ---------- loop detection ---------- */
const TW={}; function tw(n){ if(TW[n]) return TW[n]; const c=new Float64Array(n/2), s=new Float64Array(n/2); for(let i=0;i<n/2;i++){ c[i]=Math.cos(2*Math.PI*i/n); s[i]=Math.sin(2*Math.PI*i/n); } return TW[n]=[c,s]; }
function fft(re,im,inv){ const n=re.length; for(let i=1,j=0;i<n;i++){ let bit=n>>1; for(;j&bit;bit>>=1) j^=bit; j^=bit; if(i<j){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
 const [C,Sn]=tw(n); for(let len=2;len<=n;len<<=1){ const h=len>>1, st=n/len; for(let i=0;i<n;i+=len) for(let k=0;k<h;k++){ const wr=C[k*st], wi=inv?Sn[k*st]:-Sn[k*st], a=i+k, b=a+h, xr=re[b]*wr-im[b]*wi, xi=re[b]*wi+im[b]*wr; re[b]=re[a]-xr; im[b]=im[a]-xi; re[a]+=xr; im[a]+=xi; } } }
function peaks(x,s0,n,bl){ const M=1<<(bl.log+1), re=new Float64Array(M), im=new Float64Array(M); let mean=0; for(let i=0;i<n;i++) mean+=x[s0+i]; mean/=n; for(let i=0;i<n;i++) re[i]=x[s0+i]-mean;
 fft(re,im,false); for(let i=0;i<M;i++){ re[i]=re[i]*re[i]+im[i]*im[i]; im[i]=0; } fft(re,im,true);
 const P=new Float64Array(n+1); for(let i=0;i<n;i++){ const v=x[s0+i]-mean; P[i+1]=P[i]+v*v; }
 const minL=Math.max(3,Math.round(bl.minL*FS)), maxL=Math.min(Math.round(bl.maxL*FS),Math.floor(n*0.4)); if(maxL<=minL+2||P[n]<1e-9) return [];
 const r=new Float32Array(maxL+2); for(let L=minL-1;L<=maxL+1;L++){ const den=Math.sqrt((P[n-L])*(P[n]-P[L]))+1e-12; r[L]=re[L]/M/den; }
 let pk=[]; for(let L=minL;L<=maxL;L++) if(r[L]>=0.3&&r[L]>=r[L-1]&&r[L]>=r[L+1]){ const a=r[L-1],b=r[L],c=r[L+1], d=a-2*b+c, off=d?0.5*(a-c)/d:0; pk.push({L:L+Math.max(-1,Math.min(1,off)),r:b}); }
 pk.sort((a,b)=>b.r-a.r); const out=[]; for(const p of pk){ if(out.length>=4) break; if(out.every(o=>Math.abs(o.L-p.L)>0.03*p.L)) out.push(p); }
 return out.filter(p=>!out.some(q=>q!==p&&q.L<p.L*0.9&&q.r>=0.8*p.r&&Math.abs(p.L/q.L-Math.round(p.L/q.L))<0.03&&Math.round(p.L/q.L)>=2)); }
function pairR(x,p,L){ let a=0,b=0,c=0; for(let i=0;i<L;i++){ const u=x[p+i], v=x[p+L+i]; a+=u*v; b+=u*u; c+=v*v; } return a/(Math.sqrt(b*c)+1e-12); }
function candidates(F,s0,n,pk){ const x=F.feat, out=[]; const L0=Math.floor(pk.L); if(s0+n-2*(L0+1)<=s0) return out; let sa=0,sb=0; for(const f of [0,0.15,0.3]){ const p=s0+Math.floor(f*n); if(p+2*(L0+1)<=s0+n){ sa+=pairR(x,p,L0); sb+=pairR(x,p,L0+1); } } const Li=sa>=sb?L0:L0+1; const stp=Math.max(2,Math.floor(Li/4)), end=s0+n-2*Li; if(end<=s0) return out;
 const pos=[], rr=[]; for(let p=s0;p<=end;p+=stp){ pos.push(p); rr.push(pairR(x,p,Li)); }
 let i=0; while(i<pos.length){ if(rr[i]<0.8){ i++; continue; } let j=i; while(j+1<pos.length&&rr[j+1]>=0.8) j++;
  let first=pos[i], last=pos[j]; const fine=Math.max(2,Math.round(0.05*FS)); while(first-fine>=0&&pairR(x,first-fine,Li)>=0.97) first-=fine; while(last+fine<=F.filled-2*Li&&pairR(x,last+fine,Li)>=0.97) last+=fine;
  const start=first, endR=last+2*Li, copies=Math.round((endR-start)/Li); let m=0; for(let k=i;k<=j;k++) m+=rr[k]; m/=(j-i+1);
  if(copies>=2){ let best=null; const g=Math.max(2,Math.floor(Li/2)); for(let p=start;p+2*Li<=endR+1;p+=g){ const ql=quality(F,p/FS,(p+2*Li)/FS), sc=ql.rejected?-1+ql.q*0.01:m*ql.q; if(!best||sc>best.sc) best={p,ql,sc}; }
   if(best){ const ql=best.ql; out.push({t:best.p/FS,L:Li/FS,copies,copiesFloor:Math.max(2,Math.floor((endR-start)/Li)),match:m,q:ql.q,notes:ql.notes,rejected:ql.rejected,runStart:start/FS,runEnd:endR/FS,score:ql.rejected?0:m*ql.q}); } }
  i=j+1; }
 return out; }
const isGood=c=>c&&!c.rejected&&c.match>=0.9&&c.q>=0.8;
async function scan(rec,opt){ opt=opt||{}; const T=window.__impTest||{}, blob=rec.blob, sn=await sniff(blob), total=sn.dur||rec.dur||await probeDur(blob)||blob.size*8/128000; const res={path:'',stoppedEarly:false,segmentsDone:0,segmentsTotal:0,scannedS:0,cands:[],rejected:[],good:null,fullBuf:null,joinClick:null,fmt:sn.fmt,total};
 const sliceable=(sn.fmt==='wav'||sn.fmt==='mp3')&&!T.forceUnsliceable; const full=total<=FULL_DECODE_MAX_S||(!sliceable&&opt.anyway);
 if(!full&&!sliceable){ res.path='unsupported'; return res; } res.path=full?'full':'sliced';
 const F=newFeat(total), winS=(opt.windowMin||20)*60; let windowSaid=false; let seen=[];
 const next=BLOCKS.map(()=>0), totalFeat=Math.floor(total*FS); BLOCKS.forEach((b,k)=>{ const N=1<<b.log; res.segmentsTotal+=totalFeat<=N?1:Math.ceil((totalFeat-N)/(N/2))+1; });
 const chunks=full?[[0,total]]:Array.from({length:Math.ceil(total/CHUNK_S)},(_,k)=>[k*CHUNK_S,Math.min(total,(k+1)*CHUNK_S)]);
 const run=async(eof)=>{ for(let k=0;k<BLOCKS.length;k++){ const b=BLOCKS[k], N=1<<b.log, hop=N/2;
   while(true){ const s0=next[k]; if(s0>=F.filled-8*FS) break; const avail=F.filled-s0; if(avail<N&&!eof) break; const n=Math.min(N,avail); if(n<Math.max(4*Math.round(b.minL*FS),FS*4)){ next[k]=1e12; break; }
    for(const pk of peaks(F.feat,s0,n,b)) for(const c of candidates(F,s0,n,pk)) seen.push(c);
    res.segmentsDone++; next[k]=s0+hop; if(avail<=N){ next[k]=1e12; } await new Promise(r=>setTimeout(r,0));
    const good=seen.filter(isGood).sort((a,b)=>b.score-a.score)[0]; if(good){ res.good=good; return true; } } } return false; };
 for(let ci=0;ci<chunks.length;ci++){ if(cancel.has(rec.id)){ res.cancelled=true; break; } const [t0,t1]=chunks[ci];
  const buf=full?await decodeBuf(await blob.arrayBuffer()):await sliceDecode(blob,sn,total,t0,t1); if(!buf){ if(ci===0){ res.path='undecodable'; return res; } continue; }
  if(full) res.fullBuf=buf; ingest(F,buf,t0); res.scannedS=Math.min(total,t1);
  if(opt.progress) opt.progress(Math.round(100*(ci+1)/chunks.length),res.scannedS);
  const found=await run(ci===chunks.length-1); if(found){ res.stoppedEarly=ci<chunks.length-1||res.segmentsDone<res.segmentsTotal; break; }
  if(!windowSaid&&res.scannedS>=winS&&ci<chunks.length-1){ windowSaid=true; if(opt.onWindow) opt.onWindow(); } }
 if(!res.good&&!res.cancelled) await run(true);
 const dedupe=[]; for(const c of seen.sort((a,b)=>b.score-a.score)) if(!dedupe.some(d=>Math.abs(d.L-c.L)<0.04*c.L&&c.runStart<d.runEnd&&d.runStart<c.runEnd)) dedupe.push(c);
 res.cands=dedupe.filter(c=>!c.rejected&&c.match>=0.6&&c.q>=0.4).slice(0,3); res.rejected=dedupe.filter(c=>c.rejected).slice(0,3); if(!res.good) res.good=null;
 if(F.cnt) res.lufs=Math.max(-50,Math.min(-10,20*Math.log10(Math.sqrt(F.sumsq/F.cnt)+1e-9)-0.7));
 if(res.fullBuf){ const b=res.fullBuf, ch=b.getChannelData(0); res.joinClick=joinClick(ch); }
 return res; }
function joinClick(x){ const n=x.length; if(n<4096) return false; let d=0; for(let i=n-2048;i<n;i++){ const v=x[i]-x[i-1]; d+=v*v; } d=Math.sqrt(d/2048); const jump=Math.abs(x[0]-x[n-1]); return jump>4*d&&jump>0.05; }

/* ---------- trimming ---------- */
function encodeWav(chs,sr){ const n=chs[0].length, nc=chs.length, b=new ArrayBuffer(n*nc*2), v=new DataView(b); let o=0; for(let i=0;i<n;i++) for(let c=0;c<nc;c++){ const s=Math.max(-1,Math.min(1,chs[c][i])); v.setInt16(o,s<0?s*32768:s*32767,true); o+=2; } return new Blob([wavHdr(sr,nc,n*nc*2),b],{type:'audio/wav'}); }
function refine(m,sr,a,L0){ const W=Math.min(L0,sr*3), d=Math.max(3,Math.round(sr*0.004)); let best=L0,bs=-1e9; for(let L=L0-d;L<=L0+d;L+=1){ if(a+L+W>m.length) break; let s=0,e1=0,e2=0; for(let i=0;i<W;i+=2){ const u=m[a+i],v=m[a+L+i]; s+=u*v; e1+=u*u; e2+=v*v; } const r=s/(Math.sqrt(e1*e2)+1e-12); if(r>bs){ bs=r; best=L; } } return best; }
function monoOf(chs){ if(chs.length===1) return chs[0]; const m=new Float32Array(chs[0].length); for(let i=0;i<m.length;i++) m[i]=(chs[0][i]+chs[1][i])*0.5; return m; }
function alignLoop(chs,sr,a0,Lsec){ const m=monoOf(chs); let a=Math.max(1,Math.round(a0)); for(let i=a;i<Math.min(m.length-1,a+Math.round(sr*0.05));i++) if(m[i-1]<=0&&m[i]>0){ a=i; break; }
 const Lr=refine(m,sr,a,Math.round(Lsec*sr)); return {a,Lr,m}; }
function makeLoop(chs,sr,a0,Lsec){ const {a,Lr}=alignLoop(chs,sr,a0,Lsec); const xf=Math.max(0,Math.min(Math.round(0.04*sr),Math.floor(Lr/4),chs[0].length-(a+Lr))); if(a+Lr>chs[0].length) return null; const out=chs.map(c=>{ const o=new Float32Array(Lr); for(let i=0;i<Lr;i++) o[i]=c[a+i];
  for(let i=0;i<xf;i++){ const w=Math.PI/2*i/xf; o[i]=c[a+i]*Math.sin(w)+c[a+Lr+i]*Math.cos(w); } return o; }); return {chs:out,Lr,sr,xf,click:joinClick(monoOf(out))}; }
async function buildTrim(rec,cand,res){ const sn=await sniff(rec.blob); let chs,sr=DEC_SR,a0; if(res.fullBuf){ const b=res.fullBuf; chs=[...Array(Math.min(2,b.numberOfChannels)).keys()].map(i=>b.getChannelData(i)); a0=cand.t*sr; }
 else { const b=await sliceDecode(rec.blob,sn,res.total,Math.max(0,cand.t),cand.t+cand.L+4.5); if(!b) return null; chs=[...Array(Math.min(2,b.numberOfChannels)).keys()].map(i=>b.getChannelData(i)); a0=0.2*sr; }
 const lp=makeLoop(chs,sr,a0,cand.L); return lp&&{blob:encodeWav(lp.chs,sr),dur:lp.Lr/sr,click:lp.click,chs:lp.chs}; }
function buildDelete(res,cand){ const b=res.fullBuf; if(!b) return null; const sr=DEC_SR, chs=[...Array(Math.min(2,b.numberOfChannels)).keys()].map(i=>b.getChannelData(i)); const {a,Lr}=alignLoop(chs,sr,cand.runStart*sr,cand.L), k=cand.copiesFloor||cand.copies;
 const cut0=a+Lr, cut1=Math.min(chs[0].length,a+k*Lr); if(cut1<=cut0+Lr/2) return null; const out=chs.map(c=>{ const o=new Float32Array(c.length-(cut1-cut0)); o.set(c.subarray(0,cut0),0); o.set(c.subarray(cut1),cut0); return o; }); return {blob:encodeWav(out,sr),dur:out[0].length/sr,removed:(cut1-cut0)/sr}; }

/* ---------- adding, saving, deleting ---------- */
function say2(m){ live(m); }
async function persist(rec){ try{ await dbPut(rec); return true; }catch(e){ say2('Sorry, "'+rec.name+'" could not be saved on this device ('+(e&&e.name||'storage error')+'). The browser may be short of space.'); return false; } }
function applyBlob(rec,blob,d,lufs){ if(!rec.orig) rec.orig=rec.blob; rec.blob=blob; rec.dur=d; if(lufs!=null) rec.lufs=lufs; layerFor(rec); }
async function addFile(file){ const nm=niceName(file.name);
 if(file.size>IMPORT_MAX_BYTES){ say2(nm+' is '+MBs(file.size)+', over the limit of '+IMPORT_MAX_MB+' MB per file, so it was not added.'); return null; }
 const sp=await space(); if(sp&&sp.quota){ if(sp.free<file.size*1.2){ say2('There is not enough free space for '+nm+': it is '+MBs(file.size)+' and this browser has about '+MBs(Math.max(0,sp.free))+' free for this app. Delete some imports or free space on the phone, then try again.'); return null; } if(sp.free<file.size*4) say2('Warning: space is getting short. About '+MBs(sp.free)+' is free for this app.'); }
 const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6), sn=await sniff(file); let d=sn.dur||await probeDur(file);
 const rec={id,name:nm,category:guess(file.name),blob:file,orig:null,bytes:file.size,dur:d||0,lufs:-23,ch:sn.ch||2,added:Date.now(),fmt:sn.fmt}; let lecture=false;
 if(d&&d>LECTURE_MIN_S){ rec.category='lecture'; lecture=true; } else if(!d&&rec.category==='other'){ /* unknown length: scan anyway */ }
 recs.set(id,rec); layerFor(rec); await persist(rec); try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist(); }catch(e){} return {rec,lecture}; }
async function handleFiles(files){ files=[...files].filter(f=>f&&f.size!==undefined); if(!files.length) return; live('Importing '+files.length+' file'+(files.length===1?'':'s')+'.'); const added=[];
 for(const f of files){ const r=await addFile(f); if(r) added.push(r); }
 if(!added.length) return; hooks.rebuild(); const first=added[0].rec;
 live('Added '+added.length+' sound'+(added.length===1?'':'s')+': '+added.map(a=>a.rec.name+' ('+(CATS.find(c=>c[0]===a.rec.category)||CATS[4])[1].toLowerCase()+')').join(', ')+'. Scanning for repeated loops now.');
 for(const a of added){ if(a.lecture){ pend.set(a.rec.id,{type:'lecture'}); live(a.rec.name+' is '+dur(a.rec.dur)+' long, so it looks like a lecture. It is filed under Lectures and was not scanned. Use Scan anyway if you want it scanned.'); hooks.render(); continue; } await scanRec(a.rec,{}); } }
async function handleUrl(u){ u=(u||'').trim(); if(!/^https?:\/\//i.test(u)){ live('Type or paste a web address that starts with http or https.'); return; } live('Fetching '+u+'.');
 try{ const r=await fetch(u,{mode:'cors'}); if(!r.ok) throw new Error('HTTP '+r.status); const len=+r.headers.get('content-length')||0; if(len>IMPORT_MAX_BYTES){ live('That file is '+MBs(len)+', over the '+IMPORT_MAX_MB+' MB limit per file.'); return; }
  const b=await r.blob(); const name=decodeURIComponent((u.split('?')[0].split('/').pop())||'web sound'); await handleFiles([new File([b],name,{type:b.type||'audio/mpeg'})]); }
 catch(e){ live('That web address could not be fetched. Most websites do not allow other pages to download their files (a browser rule called CORS), so this only works for sites that allow it. Download the file to your phone instead and use Choose sound files.'); } }
async function scanRec(rec,opt){ opt=opt||{}; const id=rec.id, win=(S.impOpts&&S.impOpts.scanMin)||20; cancel.delete(id); pend.set(id,{type:'working',msg:'Scanning for loops.'}); hooks.render();
 let said=0; const res=await scan(rec,{windowMin:win,anyway:opt.anyway,progress:(p)=>{ pend.set(id,{type:'working',msg:'Scanning, '+p+' percent.'}); if(p>=said+25&&p<100){ said=p; live(rec.name+': still scanning, '+p+' percent.'); } },
  onWindow:()=>{ live(rec.name+': nothing suitable in the first '+win+' minute'+(win===1?'':'s')+'. Carrying on through the rest of the file in the background.'); } });
 info[id]={path:res.path,fmt:res.fmt,stoppedEarly:res.stoppedEarly,segmentsDone:res.segmentsDone,segmentsTotal:res.segmentsTotal,scannedS:res.scannedS,window:win,good:res.good,cands:res.cands,rejected:res.rejected,joinClick:res.joinClick,cancelled:!!res.cancelled};
 if(res.lufs!=null&&!rec.orig){ rec.lufs=res.lufs; layerFor(rec); persist(rec); }
 const clickTxt=res.joinClick==null?'':res.joinClick?' The end to start join of the original clicks.':' The end to start join of the original is smooth.';
 if(res.path==='unsupported'){ pend.set(id,{type:'unsupported'}); live(rec.name+' is '+dur(res.total)+' long and in a format that cannot be scanned in pieces on this phone (only MP3 and WAV can), so it was not scanned. Use Scan anyway to try decoding it whole.'); hooks.render(); return res; }
 if(res.path==='undecodable'){ pend.delete(id); live('This browser could not read '+rec.name+' to scan it. It is still imported and may play.'); hooks.render(); return res; }
 if(res.cancelled){ pend.delete(id); live('Scan stopped. '+rec.name+' is kept as it was.'); hooks.render(); return res; }
 if(res.good){ const c=res.good, t=await buildTrim(rec,c,res); const base='Found '+c.copies+' repeats of a '+num(c.L)+' second loop'+(c.t>30?', clean section from '+at(c.t):'')+'.'+(res.stoppedEarly?' Scan stopped early.':'')+clickTxt;
  if(!t){ pend.delete(id); live(base+' The loop could not be prepared.'); hooks.render(); return res; }
  const del=res.fullBuf?buildDelete(res,c):null; const p={type:'loop',cand:c,trim:t,del,base};
  if(S.impOpts&&S.impOpts.autoTrim){ applyBlob(rec,t.blob,t.dur,null); await persist(rec); pend.set(id,{type:'done',msg:'Auto-trimmed to one '+num(t.dur)+' second loop. Restore the original if you prefer.'}); live(base+' Auto-trimmed to a single '+num(t.dur)+' second seamless loop. Restore the original is on its card.'); hooks.refresh(); hooks.render(); return res; }
  pend.set(id,p); live(base+' Seamless loop ready. Choose Use trimmed loop, Delete repeats, or Keep original.'); hooks.render(true); return res; }
 if(res.cands.length){ info[id]._res=res; pend.set(id,{type:'cands',list:res.cands}); live(rec.name+': no clean loop was found, but there are '+res.cands.length+' possible candidate'+(res.cands.length===1?'':'s')+'. '+res.cands.map((c,i)=>describe(c,i)).join(' ')+clickTxt); hooks.render(true); return res; }
 pend.delete(id); live('No repeated loops found in '+rec.name+'. It is kept as it is.'+(res.rejected.length?' One possible loop was rejected because it was '+res.rejected[0].rejected+'.':'')+clickTxt); hooks.render(); return res; }
function describe(c,i){ return 'Candidate '+(i+1)+': '+num(c.L)+'-second loop from '+at(c.t)+', '+(c.notes.length?c.notes.join(', '):'clean')+'.'; }

/* ---------- user interface ---------- */
const catName=c=>(CATS.find(x=>x[0]===c)||CATS[4])[1];
function bld(){ const B=(txt,fn,id,extra)=>{ const b=el('button',Object.assign({type:'button',text:txt},id?{id}:{},extra||{})); b.addEventListener('click',fn); return b; }; return B; }
function renderList(focusDecision){ const host=$$('impList'); if(!host) return; host.innerHTML=''; const B=bld(); let focusEl=null;
 if(!recs.size) host.appendChild(el('p',{text:'No imported sounds yet.'}));
 for(const rec of recs.values()){ const id=rec.id, L=LAY['import.'+id], pd=pend.get(id), a=S.imp&&S.imp[id], kids=[];
  kids.push(el('h3',{text:rec.name}));
  kids.push(el('p',{class:'about',text:catName(rec.category)+', '+(rec.dur?dur(rec.dur):'length unknown')+', '+MBs(rec.blob.size)+'. Saved on this device.'+(rec.orig?' Trimmed; the original is kept.':'')}));
  const nm=el('input',{type:'text',id:'nm-'+id,value:rec.name}); nm.addEventListener('change',()=>{ rec.name=(nm.value||'').trim()||rec.name; layerFor(rec); persist(rec); hooks.rebuild(); live('Renamed to '+rec.name+'.'); });
  kids.push(el('div',{class:'field'},[el('label',{for:'nm-'+id,text:'Name of this sound'}),nm]));
  const cs=el('select',{id:'cat-'+id},CATS.map(([v,t])=>el('option',{value:v,text:t}))); cs.value=rec.category; cs.addEventListener('change',()=>{ rec.category=cs.value; layerFor(rec); persist(rec); hooks.rebuild(); live(rec.name+' is now filed as '+catName(rec.category).toLowerCase()+'.'); });
  kids.push(el('div',{class:'field'},[el('label',{for:'cat-'+id,text:'Category (guessed from the name, change it if wrong)'}),cs]));
  const pv=B(previewId===id?'Stop preview of '+rec.name:'Play '+rec.name,()=>togglePreview(rec),'pv-'+id); kids.push(pv);
  kids.push(B('Delete '+rec.name,()=>removeRec(rec),'del-'+id));
  if(rec.orig) kids.push(B('Restore the original of '+rec.name,async()=>{ rec.blob=rec.orig; rec.orig=null; layerFor(rec); const sn=await sniff(rec.blob); rec.dur=sn.dur||await probeDur(rec.blob)||rec.dur; layerFor(rec); await persist(rec); pend.delete(id); refreshAfter(); live('Original restored for '+rec.name+'.'); },'undo-'+id));
  kids.push(B((pd&&(pd.type==='lecture'||pd.type==='unsupported'))?'Scan anyway: '+rec.name:'Scan '+rec.name+' for loops',()=>scanRec(rec,{anyway:true}),'scan-'+id));
  if(pd&&pd.type==='working'){ kids.push(el('p',{text:pd.msg,role:'status'})); kids.push(B('Stop scanning '+rec.name,()=>{ cancel.add(id); },'stop-'+id)); }
  if(pd&&pd.type==='done') kids.push(el('p',{text:pd.msg}));
  if(pd&&pd.type==='lecture') kids.push(el('p',{text:'Filed under Lectures and not scanned because it is over 20 minutes long.'}));
  if(pd&&pd.type==='unsupported') kids.push(el('p',{text:'Not scanned: this long file is in a format that cannot be read in pieces.'}));
  if(pd&&pd.type==='loop'){ const g=el('div',{role:'group','aria-label':'Loop found in '+rec.name,class:'layer'},[el('p',{text:pd.base})]);
   const ut=B('Use trimmed loop',async()=>{ applyBlob(rec,pd.trim.blob,pd.trim.dur,null); await persist(rec); pend.set(id,{type:'done',msg:'Trimmed to one '+num(pd.trim.dur)+' second loop. Restore the original is available.'}); refreshAfter(); live(rec.name+' trimmed to one '+num(pd.trim.dur)+' second seamless loop.'); },'useTrim-'+id); g.appendChild(ut); if(focusDecision&&!focusEl) focusEl=ut;
   if(pd.del) g.appendChild(B('Delete repeats',async()=>{ applyBlob(rec,pd.del.blob,pd.del.dur,null); await persist(rec); pend.set(id,{type:'done',msg:'Repeats removed, '+dur(pd.del.removed)+' cut. The rest is kept.'}); refreshAfter(); live('Deleted the repeats from '+rec.name+': '+dur(pd.del.removed)+' removed, the rest kept.'); },'delRep-'+id));
   g.appendChild(B('Keep original',()=>{ pend.delete(id); renderList(); live('Kept the original of '+rec.name+'.'); },'keep-'+id)); kids.push(g); }
  if(pd&&pd.type==='cands'){ const g=el('div',{role:'group','aria-label':'Possible loops in '+rec.name,class:'layer'},pd.list.map((c,i)=>el('p',{text:describe(c,i)})));
   pd.list.forEach((c,i)=>{ const b=B('Use candidate '+(i+1),async()=>{ live('Preparing candidate '+(i+1)+'.'); const t=await buildTrim(rec,c,info[id]._res||{total:rec.dur,fullBuf:null}); if(!t){ live('Could not prepare that candidate.'); return; } applyBlob(rec,t.blob,t.dur,null); await persist(rec); pend.set(id,{type:'done',msg:'Trimmed to candidate '+(i+1)+'.'}); refreshAfter(); live(rec.name+' trimmed to candidate '+(i+1)+', a '+num(t.dur)+' second loop.'); },'cand-'+id+'-'+i); g.appendChild(b); if(focusDecision&&!focusEl&&i===0) focusEl=b; });
   g.appendChild(B('Keep original',()=>{ pend.delete(id); renderList(); live('Kept the original of '+rec.name+'.'); },'keep-'+id)); kids.push(g); }
  /* world placement */
  const opts=[['','Not in a world']].concat(MAN.worlds.map(w=>[w.id,w.name])).concat([['tones','Tone layers: brainwave tones, bowls, gong, crystal bowl, didgeridoo and noise']]);
  const ws=el('select',{id:'wsel-'+id},opts.map(([v,t])=>el('option',{value:v,text:t}))); ws.value=a&&a.world||'';
  kids.push(el('div',{class:'field'},[el('label',{for:'wsel-'+id,text:'Add '+rec.name+' to a world'}),ws]));
  kids.push(B('Add '+rec.name+' to the chosen world',()=>{ if(!ws.value){ live('Choose a world first.'); return; } S.imp[id]={world:ws.value,bal:(a&&a.bal)!=null?a.bal:50}; applyWorlds(); save(); hooks.rebuild(); live(rec.name+' is now an extra layer in '+(WORLD[ws.value]?WORLD[ws.value].name:ws.value)+'. Balance is even.'); },'addw-'+id));
  if(a&&a.world){ kids.push(el('p',{text:'In '+(WORLD[a.world]?WORLD[a.world].name:a.world)+'.'}));
   kids.push(slider('bal-'+id,'Balance for '+rec.name+', the import against the world',0,100,5,()=>(S.imp[id]||{bal:50}).bal,v=>{ if(S.imp[id]) S.imp[id].bal=v; refreshMix(); },v=>v==50?'even, 50 percent':v<50?v+' percent, the world is louder':v+' percent, the import is louder'));
   kids.push(B('Remove '+rec.name+' from the world',()=>{ delete S.imp[id]; applyWorlds(); save(); hooks.rebuild(); live(rec.name+' removed from the world. It is still saved.'); },'remw-'+id)); }
  if(L&&!worldIsSection(L.world)) kids.push(layerUI(L)); else if(L) kids.push(el('p',{class:'hint',text:'Its invite box and volume slider are in the '+WORLD[L.world].name+' section.'}));
  host.appendChild(el('div',{class:'layer',id:'impcard-'+id},kids)); }
 if(focusEl) focusEl.focus(); }
function refreshAfter(){ hooks.refresh(); renderList(); }
function togglePreview(rec){ if(previewId===rec.id){ stopPreview(); renderList(); return; } stopPreview(); const a=new Audio(URL.createObjectURL(rec.blob)); a.setAttribute('playsinline',''); a.onended=()=>{ stopPreview(); renderList(); }; a.play().catch(()=>live('Preview could not start.')); preview=a; previewId=rec.id; renderList(); live('Playing '+rec.name+'.'); }
function stopPreview(){ if(preview){ try{ preview.pause(); }catch(e){} preview=null; } previewId=null; }
async function removeRec(rec){ const key='import.'+rec.id; if(room.present.has(key)) dismiss(key,1); stopPreview(); recs.delete(rec.id); const i=MAN.layers.findIndex(l=>l.key===key); if(i>=0) MAN.layers.splice(i,1); delete LAY[key]; delete S.layers[key]; if(S.imp) delete S.imp[rec.id]; pend.delete(rec.id);
 try{ URL.revokeObjectURL(rec.url); }catch(e){} delete RAW[rec.url]; for(const k in CTL) if(k==='bal-'+rec.id||k.endsWith(sid(key))) delete CTL[k]; try{ await dbDel(rec.id); }catch(e){} save(); hooks.rebuild(); live('Deleted '+rec.name+'.'); }

/* ---------- my mixes ---------- */
const MKEY='ultimate-sanctuary-mixes-v1';
function getMixes(){ try{ return JSON.parse(localStorage.getItem(MKEY))||[]; }catch(e){ return []; } }
function putMixes(m){ try{ localStorage.setItem(MKEY,JSON.stringify(m)); }catch(e){} }
function renderMixes(){ const ul=$$('mixList'); if(!ul) return; ul.innerHTML=''; const B=bld(), ms=getMixes(); if(!ms.length) ul.appendChild(el('li',{text:'No saved mixes yet.'}));
 ms.forEach((m,i)=>{ const rn=el('input',{type:'text',id:'mixrn-'+i,value:m.name}); const li=el('li',{},[B('Load mix '+m.name,()=>{ applyPreset({name:m.name,s:m.s,desc:''},true); },'mixload-'+i),
  el('div',{class:'field'},[el('label',{for:'mixrn-'+i,text:'New name for '+m.name}),rn]),
  B('Rename '+m.name,()=>{ const v=(rn.value||'').trim(); if(!v) return; const all=getMixes(); all[i].name=v; putMixes(all); renderMixes(); live('Mix renamed to '+v+'.'); },'mixren-'+i),
  B('Delete mix '+m.name,()=>{ const all=getMixes(); all.splice(i,1); putMixes(all); renderMixes(); live('Mix '+m.name+' deleted.'); },'mixdel-'+i)]); ul.appendChild(li); }); }
function saveMix(){ const inp=$$('mixName'), name=((inp&&inp.value)||'').trim()||('My mix '+(getMixes().length+1)); const all=getMixes(); if(all.length>=30){ live('You have 30 saved mixes, the most allowed. Delete one first.'); return; }
 const s=JSON.parse(JSON.stringify(S)); delete s.presets; delete s.open; const ex=all.findIndex(m=>m.name===name); if(ex>=0) all[ex].s=s; else all.push({name,s,at:Date.now()}); putMixes(all); if(inp) inp.value=''; renderMixes(); live('Saved the mix '+name+', including which imports are in which world and their balance.'); }

function sections(){ const B=bld();
 const file=el('input',{type:'file',id:'impFile',multiple:'multiple',accept:'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.caf,.aif,.aiff'}); file.addEventListener('change',()=>{ const f=[...file.files]; file.value=''; handleFiles(f); });
 const url=el('input',{type:'text',id:'impUrl',inputmode:'url',autocomplete:'off',autocapitalize:'off'});
 const imp=section('import','Import sounds',[
  el('p',{class:'hint',text:'Bring in sounds you downloaded. Choose Import sounds below and pick files from the Files app on the iPhone. You can pick several at once. Each file is added, named from its file name, given a guessed category, and scanned for repeated loops straight away. Results are read out in the status line at the top.'}),
  el('p',{class:'hint',id:'impLimit',text:'Limit: each file can be up to '+IMPORT_MAX_MB+' MB. There is no separate limit on how many files you pick at once, only the '+IMPORT_MAX_MB+' MB per file and the free space this browser gives the app.'}),
  el('p',{class:'hint',id:'impSpace',text:'Checking free space.'}),
  el('div',{class:'field'},[el('label',{for:'impFile',text:'Import sounds: choose one or more sound files'}),file]),
  el('div',{class:'field'},[el('label',{for:'impUrl',text:'Or paste the web address of a sound file'}),url]),
  B('Import from web address',()=>handleUrl(url.value),'impUrlBtn'),
  el('p',{class:'hint',text:'Web addresses only work when the other website allows downloads from other pages (a browser rule called CORS). Many do not. If it fails, download the file to the phone and use Import sounds instead.'}),
  checkbox('impAuto','Auto-trim repeated loops without asking',()=>S.impOpts.autoTrim,v=>{ S.impOpts.autoTrim=v; live(v?'Auto-trim on. Repeated loops will be trimmed straight away, and the original is kept for undo.':'Auto-trim off. You will be asked.'); }),
  slider('impScan','Scan window',1,60,1,()=>S.impOpts.scanMin,v=>{ S.impOpts.scanMin=v; },v=>v+(v===1?' minute':' minutes')+', how much of a long file is scanned before carrying on in the background'),
  el('p',{class:'hint',text:'Files over 20 minutes are filed under Lectures and not scanned unless you press Scan anyway. Loops from 1 to 45 seconds are looked for. Only MP3 and WAV files can be scanned in pieces; other long files need Scan anyway.'}),
  el('h3',{text:'Your imports'}),el('div',{id:'impList'})],false);
 const mixes=section('mixes','My mixes',[el('p',{class:'hint',text:'Save the whole current mix, including which imports are in which world and each balance, then bring it back later. Imports themselves are always saved on this device.'}),
  el('div',{class:'field'},[el('label',{for:'mixName',text:'Name for this mix'}),el('input',{type:'text',id:'mixName'})]),B('Save this mix',saveMix,'mixSave'),el('ul',{id:'mixList'})],false);
 const lecs=[...recs.values()].filter(r=>r.category==='lecture');
 const tog=section('together','Lectures, fire and clocks together',[el('p',{class:'hint',text:'Fire and clocks are already in the Clock and Fire world. The lecture series also play in the Lectures section on this page. The links below open the Cross-disciplinary Sanctuary lecture list and the Long Passage and Fun reader, and the sanctuary keeps playing while you open them, so everything can be on at once with its own volume. Your imported lectures ('+lecs.length+') play from their own cards under Import sounds.'}),
  B('Bring in the fire and the clocks together',()=>{ invite('clockfire.fire',true); invite('clockfire.clocks',true); },'fireClocks'),
  el('p',{},[el('a',{href:'../../#lectures',id:'lecLink',text:'Open the lectures list, the sanctuary keeps playing'})]),
  el('p',{},[el('a',{href:'../../#reader',id:'readerLink',text:'Open Long Passage and Fun listening'})])],false);
 tog.querySelectorAll('a').forEach(a=>a.addEventListener('click',e=>{ if(window.top!==window){ try{ window.top.location.hash=a.getAttribute('href').slice(3); e.preventDefault(); }catch(x){} } }));
 return [imp,mixes,tog]; }
async function afterBuild(){ renderList(); renderMixes(); const sp=await space(), e=$$('impSpace'); if(e) e.textContent=sp&&sp.quota?'Free space for this app: about '+MBs(sp.free)+' of '+MBs(sp.quota)+'. If free space gets short, you will be warned before a file is added.':'The browser does not report free space. If an import fails, the phone may be short of space.'; }
async function init(){ WORLD.imports={id:'imports',name:'Imported sounds'}; WORLD.tones={id:'tones',name:'Tone layers'}; try{ db=await dbOpen(); for(const r of await dbAll()){ recs.set(r.id,r); layerFor(r); } }catch(e){ console.warn('imports unavailable',e&&e.message); } }
window.IMP={init,sections,afterBuild,mult,applyWorlds,refreshMix,stopPreview,handleFiles,handleUrl,scanRec,guess,niceName,recs,pend,info,limits:{IMPORT_MAX_MB,IMPORT_MAX_BYTES,LECTURE_MIN_S,FULL_DECODE_MAX_S,CHUNK_S},hooks,saveMix,scan,joinClick,get previewId(){ return previewId; }};
hooks.render=renderList; hooks.refresh=()=>{ hooks.refreshAll&&hooks.refreshAll(); };
})();
