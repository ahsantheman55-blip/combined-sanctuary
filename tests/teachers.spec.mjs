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
      speak(u) { window.__spoken.push({ text: u.text, voice: (u.voice && u.voice.name) || null, lang: u.lang, rate: u.rate }); const t = setTimeout(() => { u.onend && u.onend({}); }, 2); this._q.push(t); },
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
  ok(/^In the spirit of /.test(sp[0].text), 'each piece opens with its in-the-spirit-of intro', sp[0].text);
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
await b.close(); server.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
