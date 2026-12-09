// Imaginative Teachers in the main sanctuary app. Run: node tests/teachers.spec.mjs
// Serves the Combined Sanctuary folder itself, mocks speechSynthesis with iPhone-like, Android-like and empty voice lists.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(process.env.PW || '/workspace/pretty-chess-app/node_modules/playwright/index.mjs');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(b); }); });
await new Promise(r => server.listen(0, r));
const URL0 = 'http://localhost:' + server.address().port + '/apps/ultimate-sanctuary/';
let pass = 0, fail = 0;
const ok = (c, n, x) => { if (c) { pass++; console.log('  ok  ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' :: ' + JSON.stringify(x).slice(0, 300) : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await sleep(50); } return false; }
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/teachers.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/teachers/manifest.json'), 'utf8'));
const VOICES = {
  iphone: [{ lang: 'en-GB', name: 'Daniel', voiceURI: 'com.apple.ttsbundle.Daniel-compact' }, { lang: 'en-US', name: 'Samantha', voiceURI: 'Samantha' }],
  android: [{ lang: 'en-US', name: 'Google US English', voiceURI: 'Google US English', localService: false }, { lang: 'en-GB', name: 'English United Kingdom', voiceURI: 'en-gb-x-gba-local', localService: true }, { lang: 'en-GB', name: 'Google UK English Male', voiceURI: 'Google UK English Male', localService: false }, { lang: 'de-DE', name: 'Deutsch', voiceURI: 'de' }],
  usonly: [{ lang: 'en-US', name: 'Google US English', voiceURI: 'Google US English' }, { lang: 'fr-FR', name: 'Thomas', voiceURI: 'Thomas' }],
  none: []
};
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(kind, keepStorageFrom) {
  const cx = keepStorageFrom || await b.newContext();
  await cx.addInitScript(list => {
    window.__spoken = []; window.__voiceList = list;
    const ss = { _q: [], cancel() { this._q.forEach(clearTimeout); this._q = []; }, getVoices() { return window.__voiceList; },
      speak(u) { window.__spoken.push({ text: u.text, voice: (u.voice && u.voice.name) || null, lang: u.lang, rate: u.rate, volume: u.volume }); const t = setTimeout(() => { u.onend && u.onend({}); }, 2); this._q.push(t); },
      addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; this.rate = 1; this.voice = null; this.lang = ''; };
  }, VOICES[kind]);
  const p = await cx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL0);
  await p.waitForFunction(() => window.USTeachers && document.getElementById('btn-teachers'), null, { timeout: 30000 });
  await p.click('#btn-teachers');
  await until(() => p.evaluate(() => !!window.USTeachers.data()));
  return { p, cx, errs };
}
console.log('\n=== Imaginative Teachers');
{
  const { p, cx, errs } = await open('iphone');
  ok(await p.locator('#sec-teachers').isVisible(), 'section opens from its heading button');
  ok(/ready: \d+ pieces/.test(await p.textContent('#tchStatus')), 'status announces the pieces are ready');
  ok((await p.getAttribute('#tchStatus', 'aria-live')) === 'polite' && (await p.getAttribute('#tchAlert', 'aria-live')) === 'assertive', 'live regions present');
  const unl = await p.evaluate(() => [...document.querySelectorAll('#sec-teachers input, #sec-teachers select')].filter(i => !document.querySelector('label[for="' + i.id + '"]')).map(i => i.id));
  ok(unl.length === 0, 'every teachers control has a label', unl);
  ok(await p.evaluate(() => [...document.querySelectorAll('#sec-teachers input[type=range]')].every(i => i.getAttribute('aria-valuetext'))), 'sliders have spoken values');
  await p.fill('#tchSession', '10'); await p.dispatchEvent('#tchSession', 'input');
  await p.fill('#tchPause', '0'); await p.dispatchEvent('#tchPause', 'input');
  const plan = await p.evaluate(() => window.USTeachers.planSession().map(x => x.meta.seconds));
  const sum = plan.reduce((a, c) => a + c, 0);
  ok(plan.length > 0 && sum <= 10 * 60 + 25, 'a 10 minute session plan fits the length', { n: plan.length, sum });
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 3)), 'reading starts');
  const sp = await p.evaluate(() => window.__spoken);
  ok(sp.every(s => s.voice === 'Daniel'), 'iPhone: every sentence is read by Daniel');
  ok(/^In the spirit of /.test(sp[1].text) && !/^In the spirit of /.test(sp[0].text), 'each piece opens with its bridge line, then its in-the-spirit-of intro', [sp[0].text, sp[1].text]);
  const pl = await p.evaluate(() => window.USTeachers.plan());
  ok(pl.slice(1).every(x => ['exact', 'adjacent', 'pair', 'any'].includes(x.match)) && pl.slice(1).filter(x => x.match === 'exact' || x.match === 'adjacent' || x.match === 'pair').length >= Math.ceil((pl.length - 1) * 0.6), 'session pieces link by bridge subject', pl);
  ok(await until(() => p.evaluate(() => !window.USTeachers.isActive()), 30000), 'session finishes by itself');
  const heard = await p.evaluate(() => window.USTeachers.state().seen.length);
  ok(heard === plan.length || heard > 0, 'played pieces are remembered', heard);
  const st1 = await p.evaluate(() => window.USTeachers.state());
  await p.reload(); await p.waitForFunction(() => window.USTeachers && document.getElementById('btn-teachers'));
  await until(() => p.evaluate(() => !!window.USTeachers.data()));
  const st2 = await p.evaluate(() => window.USTeachers.state());
  ok(st2.seen.length === st1.seen.length && st2.bag.every(id => !st1.seen.includes(id)), 'after a reload, heard pieces are not in the remaining shuffle');
  const n = data.lectures.length;
  ok(st2.bag.length + st2.seen.length === n, 'shuffle covers every piece exactly once', { bag: st2.bag.length, seen: st2.seen.length, n });
  ok(errs.length === 0, 'no page errors', errs);
  await cx.close();
}
{
  const { p, cx, errs } = await open('android');
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 1), 6000), 'Android: reading starts without Daniel');
  const v = await p.evaluate(() => ({ v: window.__spoken[0].voice, k: window.USTeachers.voiceKind, info: document.getElementById('tchVoiceInfo').textContent }));
  ok(v.v === 'Google UK English Male' && v.k === 'british', 'Android: falls back to the best British English voice', v);
  ok(await p.locator('#tchVoice option').count() === 4, 'voice picker lists automatic plus the three English voices');
  await p.click('#tchStop');
  await p.selectOption('#tchVoice', 'Google US English');
  await p.evaluate(() => { window.__spoken = []; });
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 0 && window.__spoken[0].voice === 'Google US English'), 6000), 'voice picker choice is used');
  await p.click('#tchStop');
  ok(errs.length === 0, 'no page errors (Android)', errs);
  await cx.close();
}
{
  const { p, cx } = await open('usonly');
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.USTeachers.voiceKind === 'english'), 6000), 'no British voice: any English voice is used');
  await p.click('#tchStop'); await cx.close();
}
{
  const { p, cx, errs } = await open('none');
  await p.click('#startBtn'); await sleep(1200);
  const playingBefore = await p.evaluate(() => /Playing|playing/.test(document.getElementById('playState').textContent));
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => /No reading voice was found/.test(document.getElementById('tchAlert').textContent)), 6000), 'no voice: assertive alert explains, once');
  const playingAfter = await p.evaluate(() => /Playing|playing/.test(document.getElementById('playState').textContent));
  ok(playingBefore === playingAfter, 'no voice: sanctuary play state is untouched', { playingBefore, playingAfter });
  const t1 = await p.textContent('#tchAlert'); await p.evaluate(() => { document.getElementById('tchAlert').textContent = ''; });
  await p.click('#tchPlay'); await sleep(3000);
  ok((await p.textContent('#tchAlert')) === '', 'no voice: the alert is not repeated on every press', t1.slice(0, 40));
  ok(errs.length === 0, 'no page errors (no voice)', errs);
  await cx.close();
}

{
  console.log('--- per-voice speed and volume, tuning, collections');
  const { p, cx, errs } = await open('iphone');
  ok(await p.locator('#tchCollections li').count() === manifest.collections.length, 'every collection in the manifest is listed and loaded');
  ok((await p.getAttribute('#tchDanRate', 'aria-valuetext')) === 'Daniel reading speed, 1 times', 'Daniel speed slider has a spoken label and value');
  ok((await p.getAttribute('#tchBakVol', 'aria-valuetext')) === 'Backup voice volume, 100 percent', 'backup volume slider has a spoken label and value');
  const set = async (id, v) => { await p.fill('#' + id, String(v)); await p.dispatchEvent('#' + id, 'input'); };
  await set('tchDanRate', 1.3); await set('tchDanVol', 50); await set('tchBakRate', 0.8); await set('tchBakVol', 20);
  await set('tchSession', 10); await set('tchPause', 0);
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 2)), 'iPhone reading starts');
  let sp = await p.evaluate(() => window.__spoken.slice(0, 3));
  ok(sp.every(s => s.voice === 'Daniel' && Math.abs(s.rate - 1.3) < 1e-9 && Math.abs(s.volume - 0.5) < 1e-9), 'Daniel uses the Daniel speed and volume, not the backup pair', sp);
  ok(await p.evaluate(() => window.USTeachers.activePair()) === 'daniel' && /Daniel speed and volume/.test(await p.textContent('#tchVoiceInfo')), 'the active pair is announced as Daniel');
  await p.click('#tchStop');
  await p.evaluate(() => { window.CombinedVolume = { get: () => 0.5 }; });
  ok(Math.abs(await p.evaluate(() => window.USTeachers.speechVol()) - 0.25) < 1e-9, 'per-voice volume multiplies with the Lectures volume');
  await p.evaluate(() => { window.CombinedVolume = { get: () => 4 }; });
  ok(await p.evaluate(() => window.USTeachers.speechVol()) === 1, 'combined volume is capped at 1');
  await p.evaluate(() => { delete window.CombinedVolume; });
  /* Manually chosen non-Daniel voice uses the backup pair. */
  await p.selectOption('#tchVoice', 'Samantha'); await p.evaluate(() => { window.__spoken = []; });
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 1)), 'chosen voice reads');
  sp = await p.evaluate(() => window.__spoken.slice(0, 2));
  ok(sp.every(s => s.voice === 'Samantha' && Math.abs(s.rate - 0.8) < 1e-9 && Math.abs(s.volume - 0.2) < 1e-9), 'a manually chosen non-Daniel voice uses the backup pair', sp);
  ok(/backup voice speed and volume/.test(await p.textContent('#tchVoiceInfo')), 'the active pair is announced as the backup voice');
  await p.click('#tchStop');
  /* Tuning */
  ok(/Mode: Automatic/.test(await p.textContent('#tchMode')), 'neutral sliders mean Automatic mode');
  await set('tchAxis', 100); await set('tchW-philosophy', 100); await set('tchSession', 60);
  ok(/Mode: Tuned/.test(await p.textContent('#tchMode')), 'moving a slider switches to Tuned mode');
  ok(await until(() => p.evaluate(() => /percent abstract and \d+ percent empirical/.test(document.getElementById('tchTuneSummary').textContent))), 'the tuned split is announced in plain words');
  const sh = await p.evaluate(() => { window.USTeachers.planSession(); return window.USTeachers.shares(); });
  ok(sh.empirical >= 0.25 - 1e-9, 'tuned towards abstract: at least 25 percent empirical', sh);
  await set('tchAxis', -100); await set('tchW-philosophy', 50); await set('tchW-engineering', 100);
  const sh2 = await p.evaluate(() => { window.USTeachers.planSession(); return window.USTeachers.shares(); });
  ok(sh2.abstract >= 0.25 - 1e-9, 'tuned towards empirical: at least 25 percent abstract', sh2);
  await p.reload(); await p.waitForFunction(() => window.USTeachers && document.getElementById('btn-teachers'));
  const st = await p.evaluate(() => window.USTeachers.state());
  ok(st.axis === -100 && st.weights.engineering === 100 && Math.abs(st.daniel.rate - 1.3) < 1e-9 && Math.abs(st.backup.vol - 0.2) < 1e-9, 'tuning and both voice pairs are saved locally', st);
  await p.click('#btn-teachers'); await p.click('#tchAuto');
  ok(await p.evaluate(() => window.USTeachers.state().axis === 0 && Object.values(window.USTeachers.state().weights).every(v => v === 50)), 'Back to automatic resets every slider');
  ok(errs.length === 0, 'no page errors (voices and tuning)', errs);
  await cx.close();
}
{
  const { p, cx } = await open('android');
  await p.fill('#tchBakRate', '1.2'); await p.dispatchEvent('#tchBakRate', 'input');
  await p.fill('#tchDanRate', '0.7'); await p.dispatchEvent('#tchDanRate', 'input');
  await p.click('#tchPlay');
  ok(await until(() => p.evaluate(() => window.__spoken.length > 1), 6000), 'Android reading starts');
  const sp = await p.evaluate(() => window.__spoken[0]);
  ok(sp.voice === 'Google UK English Male' && Math.abs(sp.rate - 1.2) < 1e-9 && await p.evaluate(() => window.USTeachers.activePair()) === 'backup', 'Android: the backup voice uses the backup speed, not Daniel\'s', sp);
  await p.click('#tchStop'); await cx.close();
}

console.log('\n=== Play from one collection (opt-in shuffle)');
{
  const { p, cx, errs } = await open('iphone');
  ok(await p.evaluate(() => document.getElementById('tchOnly').value === '' && window.USTeachers.only() === ''), 'Play from defaults to all collections');
  const opts = await p.evaluate(() => [...document.getElementById('tchOnly').options].map(o => o.value));
  ok(opts.length === manifest.collections.length + 1, 'Play from lists every collection', opts);
  const target = manifest.collections[manifest.collections.length - 1].id;
  await p.selectOption('#tchOnly', target);
  await p.fill('#tchSession', '90'); await p.dispatchEvent('#tchSession', 'input');
  const ids1 = await p.evaluate(() => window.USTeachers.planSession().map(x => x.meta.id));
  ok(ids1.length > 0 && ids1.every(id => id.startsWith(target + '.')), 'a session plan uses only the chosen collection', ids1.slice(0, 5));
  ok(/^Playing only /.test(await p.textContent('#tchProgress')), 'progress line says which collection is playing');
  const st = await p.evaluate(() => window.USTeachers.state());
  const n = manifest.collections.find(c => c.id === target).pieces;
  ok(st.only === target && st.cbags[target].length === n && new Set(st.cbags[target]).size === n, 'the collection has its own saved bag with every piece once', { len: st.cbags[target].length, n });
  const { p: p2, cx: cx2 } = await open('iphone');
  await p2.selectOption('#tchOnly', target);
  const bag2 = await p2.evaluate(() => window.USTeachers.state().cbags);
  ok(JSON.stringify(bag2[Object.keys(bag2)[0]]) !== JSON.stringify(st.cbags[target]), 'a fresh session shuffles the collection into a different order');
  await cx2.close();
  await p.selectOption('#tchOnly', '');
  const ids3 = await p.evaluate(() => window.USTeachers.planSession().map(x => x.meta.id));
  ok(new Set(ids3.map(id => id.split('.')[0])).size > 1, 'All collections goes back to the usual mixed shuffle', ids3.slice(0, 5));
  ok(errs.length === 0, 'no page errors (play from)', errs);
  await cx.close();
}

await b.close(); server.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
