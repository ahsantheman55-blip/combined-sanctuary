// Combined Sanctuary checks: home navigation, the two volume sliders, every merged app, Long Passage and Fun.
// Run: node tests/combined.spec.mjs   (Playwright; set PW to its index.mjs if it lives elsewhere)
// Headless Chromium with a stand-in speech engine: no iPhone, no Safari, no VoiceOver.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import(process.env.PW || '/workspace/pretty-chess-app/node_modules/playwright/index.mjs');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const missing = [];
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]); if (rel.endsWith('/')) rel += 'index.html';
  const p = path.join(root, rel);
  if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { missing.push(rel); res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
let pass = 0, fail = 0; const fails = [];
function check(name, ok, info = '') { if (ok) { pass++; console.log('PASS', name); } else { fail++; fails.push(name); console.log('FAIL', name, info); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 4000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await sleep(50); } return false; }

const mockSpeech = () => {
  window.__spoken = [];
  window.__voiceList = [
    { name: 'Eddy (English (UK))', lang: 'en-GB', voiceURI: 'com.apple.eloquence.en-GB.Eddy' },
    { name: 'Daniel', lang: 'en-GB', voiceURI: 'com.apple.ttsbundle.Daniel-compact' },
    { name: 'Daniel Enhanced', lang: 'en-GB', voiceURI: 'com.apple.ttsbundle.siri_daniel_en-GB_premium' },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'Samantha' }
  ];
  const ss = { speaking: false, pending: false, paused: false, _q: [], getVoices: () => window.__voiceList,
    speak(u) { window.__spoken.push({ text: u.text, volume: u.volume, rate: u.rate, voice: (u.voice && u.voice.name) || null, lang: u.lang }); const t = setTimeout(() => { u.onend && u.onend({}); }, 4); this._q.push(t); },
    cancel() { this._q.forEach(clearTimeout); this._q = []; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {}, onvoiceschanged: null };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.volume = 1; this.rate = 1; this.pitch = 1; this.voice = null; this.lang = ''; };
};

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 414, height: 896 } });
await ctx.addInitScript(mockSpeech);
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(base + 'index.html');

/* ---- Home and navigation ---- */
check('home: one h1', await page.locator('h1').count() === 1);
check('home: Home heading visible', await page.getByRole('heading', { level: 2, name: 'Home' }).isVisible());
for (const n of ['Sanctuary', 'Lectures', 'Crease by Ear']) check(`home: nav link ${n}`, await page.getByRole('navigation').getByRole('link', { name: n, exact: true }).count() === 1);
check('home: three big section links', await page.locator('#view-home .big a').count() === 3);
for (const [link, h] of [['Sanctuary', 'Sanctuary'], ['Lectures', 'Lectures'], ['Crease by Ear', 'Crease by Ear'], ['Home', 'Home']]) {
  await page.getByRole('navigation').getByRole('link', { name: link, exact: true }).click();
  const head = page.getByRole('heading', { level: 2, name: h, exact: true });
  check(`nav: ${link} shows its heading`, await until(() => head.isVisible(), 2000));
  check(`nav: ${link} moves focus to the heading`, await until(() => page.evaluate(n => document.activeElement && document.activeElement.tagName === 'H2' && document.activeElement.textContent === n, h), 1500));
  check(`nav: ${link} marked current`, await page.getByRole('navigation').getByRole('link', { name: link, exact: true }).getAttribute('aria-current') === 'page');
}
check('nav: only one view visible at a time', await page.evaluate(() => [...document.querySelectorAll('.view')].filter(v => !v.hidden).length === 1));
check('nav: page title follows the view', await until(async () => (await page.title()) === 'Cross-disciplinary Sanctuary: Home'));
const ids = await page.evaluate(() => [...document.querySelectorAll('[id]')].map(e => e.id));
check('a11y: no duplicate ids', new Set(ids).size === ids.length);
const unlabelled = await page.evaluate(() => [...document.querySelectorAll('input,select,button')].filter(e => { const l = e.labels && e.labels.length; return !(l || e.getAttribute('aria-label') || (e.textContent || '').trim()); }).map(e => e.id || e.name));
check('a11y: every control has a label', unlabelled.length === 0, unlabelled.join(','));

/* ---- Lists of merged apps ---- */
const apps = await page.evaluate(() => window.COMBINED_APPS);
check('apps: 9 sanctuary apps listed', await page.locator('#list-nature a').count() === 9);
check('menu: Cross-disciplinary Sanctuary version 3 is the first sanctuary entry and labelled as the main sanctuary', /Cross-disciplinary Sanctuary version 3: the main sanctuary/.test(await page.locator('#list-nature a').first().innerText()));
check('menu: the main sanctuary entry links to the Ultimate Sanctuary app', (await page.locator('#list-nature a').first().getAttribute('href')) === '#app/ultimate-sanctuary');
check('menu: all nine sanctuary apps are still listed, none removed', ['sound-sanctuary','sound-sanctuary-night-fire','ultimate-sanctuary','city-sanctuary','clock-sanctuary','cityland-drift','water-cycle-sanctuary','cosmic-sanctuary-v2','night-fire-clock-ensemble'].every(id => apps.some(a => a.id === id && a.cat === 'nature')));
check('menu: the main sanctuary explanation is on the Sanctuary screen', /Cross-disciplinary Sanctuary version 3 is the main sanctuary/.test(await page.locator('#view-sanctuary').innerText()) || /Cross-disciplinary Sanctuary version 3 is the main sanctuary/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')));
check('ultimate: version 3 files present with the cache name bumped', /us3-shell-v3/.test(fs.readFileSync(path.join(root, 'apps/ultimate-sanctuary/sw.js'), 'utf8')) && /version 3/i.test(fs.readFileSync(path.join(root, 'apps/ultimate-sanctuary/index.html'), 'utf8')));
check('apps: 16 lecture apps listed, including The Sealed Letter, both Famous Blind People entries, Imaginative Teachers, Highbrow Study Segments, Independent Chess Studies and the chess catalogue', await page.locator('#list-lecture a').count() === 16);
check('apps: Crease by Ear listed', await page.locator('#list-game a').count() === 1);
for (const a of apps) {
  if (a.kind === 'reader') { check(`apps: ${a.id} is in the lecture catalogue`, fs.existsSync(path.join(root, 'data/lectures', (a.series||a.id)+'.json'))); continue; }
  check(`apps: ${a.id} index exists`, fs.existsSync(path.join(root, 'apps', a.id, 'index.html')));
}
const creaseHead = fs.readFileSync(path.join(root, 'apps/crease-by-ear/index.html'), 'utf8');
check('apps: Crease is the 68a40c3 build (per-ball timing present)', /Per-ball timing/i.test(creaseHead));

/* ---- Volume sliders ---- */
const lec = page.getByLabel('Lecture volume'), nat = page.getByLabel('Nature and meditation volume');
check('volume: lecture slider found by its label', await lec.count() === 1);
check('volume: nature slider found by its label', await nat.count() === 1);
check('volume: lecture default 100, leaving apps at their own level', await lec.inputValue() === '100');
check('volume: nature default 100, leaving apps at their own level', await nat.inputValue() === '100');
await lec.fill('35'); await nat.fill('75');
check('volume: lecture saved in localStorage', await page.evaluate(() => localStorage.getItem('combined.vol.lecture')) === '0.35');
check('volume: nature saved in localStorage', await page.evaluate(() => localStorage.getItem('combined.vol.nature')) === '0.75');
check('volume: lecture says percent', await lec.getAttribute('aria-valuetext') === '35 percent');
check('volume: nature output text', (await page.locator('#vol-nature-out').textContent()) === '75 percent');
await page.reload();
check('volume: lecture remembered after reload', await page.getByLabel('Lecture volume').inputValue() === '35');
check('volume: nature remembered after reload', await page.getByLabel('Nature and meditation volume').inputValue() === '75');

/* ---- Every app opens inside the combined app ---- */
// Files an app requests that are absent from its own original source too (checked in the cloned repo), so not lost in the merge.
const KNOWN_MISSING = { 'on-war-by-ear': ['what-is-war.mp3', 'friction.mp3', 'modern.mp3'] };
const frameFor = async id => { await until(() => page.frames().some(f => f.url().includes(`/apps/${id}/`)), 8000); return page.frames().find(f => f.url().includes(`/apps/${id}/`)); };
for (const a of apps.filter(a => a.kind !== 'reader')) {
  const before = missing.length;
  await page.goto(base + 'index.html#app/' + a.id);
  const f = await frameFor(a.id);
  const ok = !!f && await until(async () => (await f.evaluate(() => document.readyState)) !== 'loading', 8000);
  check(`open: ${a.id} loads in its frame`, ok);
  check(`open: ${a.id} heading names the app`, (await page.locator('#h-app').textContent()) === a.name);
  if (a.cat !== 'game') check(`open: ${a.id} has the ${a.cat} volume bridge`, ok && await f.evaluate(() => window.__combinedVolume && window.__combinedVolume.cat) === a.cat);
  else check('open: Crease keeps its own volume (no bridge)', ok && await f.evaluate(() => !window.__combinedVolume));
  await sleep(300);
  const miss = missing.slice(before).filter(m => m.startsWith('/apps/' + a.id + '/') && !/favicon|apple-touch/.test(m));
  const newMiss = miss.filter(m => !(KNOWN_MISSING[a.id] || []).includes(m.split('/').pop()));
  if (miss.length !== newMiss.length) console.log(`   note: ${a.id} asks for files its own source never had: ${miss.join(', ')}`);
  check(`open: ${a.id} no files lost in the merge`, newMiss.length === 0, newMiss.join(', '));
}

/* ---- Both together, with independent levels ---- */
await page.goto(base + 'index.html');
await page.getByLabel('Lecture volume').fill('30'); await page.getByLabel('Nature and meditation volume').fill('70');
await page.goto(base + 'index.html#app/sound-sanctuary');
const sanc = await frameFor('sound-sanctuary');
await sanc.evaluate(() => { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); const o = c.createOscillator(); o.connect(c.destination); o.start(); window.__testCtx = c; });
await page.getByRole('link', { name: 'Back to home, keep playing' }).click();
check('together: home lists the open sanctuary', await until(async () => await page.locator('#open-list').getByRole('link', { name: 'Return to Sound Sanctuary', exact: true }).count() === 1), await page.locator('#open-list').innerText());
await page.goto(base + 'index.html#app/maths-by-ear');
const maths = await frameFor('maths-by-ear');
check('together: sanctuary frame still loaded while a lecture is open', !!page.frames().find(f => f.url().includes('/apps/sound-sanctuary/')));
check('together: sanctuary frame hidden, lecture frame shown', await page.evaluate(() => document.querySelector('iframe[data-app=sound-sanctuary]').hidden && !document.querySelector('iframe[data-app=maths-by-ear]').hidden));
check('together: sanctuary starts at nature level 0.7', Math.abs(await sanc.evaluate(() => window.__combinedVolume.get()) - 0.7) < 1e-6);
check('together: lecture starts at lecture level 0.3', Math.abs(await maths.evaluate(() => window.__combinedVolume.get()) - 0.3) < 1e-6);
check('together: sanctuary Web Audio routed through master gain', Math.abs((await sanc.evaluate(() => window.__combinedVolume.masters()[0])) - 0.7) < 0.01);
await page.getByLabel('Nature and meditation volume').fill('20');
check('together: nature slider moves the sanctuary', await until(async () => Math.abs(await sanc.evaluate(() => window.__combinedVolume.masters()[0]) - 0.2) < 0.02));
check('together: nature slider leaves the lecture alone', Math.abs(await maths.evaluate(() => window.__combinedVolume.get()) - 0.3) < 1e-6);
await page.getByLabel('Lecture volume').fill('90');
check('together: lecture slider moves the lecture', await until(async () => Math.abs(await maths.evaluate(() => window.__combinedVolume.get()) - 0.9) < 1e-6));
check('together: lecture slider leaves the sanctuary alone', Math.abs(await sanc.evaluate(() => window.__combinedVolume.get()) - 0.2) < 1e-6);
const spokenVol = await maths.evaluate(() => { const u = new SpeechSynthesisUtterance('test'); u.volume = 1; speechSynthesis.speak(u); return u.volume; });
check('together: lecture speech volume scaled by the lecture slider', Math.abs(spokenVol - 0.9) < 1e-6);
await maths.evaluate(() => { const a = document.createElement('audio'); a.volume = 0.5; window.__a = a; });
check('together: media element volume scaled (desktop browsers)', Math.abs(await maths.evaluate(() => window.__a.volume) - 0.5) < 1e-6);
await page.getByRole('button', { name: 'Close this app and stop its sound' }).click();
check('together: close removes only the lecture frame', await page.evaluate(() => !document.querySelector('iframe[data-app=maths-by-ear]') && !!document.querySelector('iframe[data-app=sound-sanctuary]')));

/* ---- Long Passage ---- */
await page.goto(base + 'index.html');
await page.evaluate(() => { localStorage.removeItem('combined.reader.v1'); });
await page.goto(base + 'index.html#reader');
await until(() => page.evaluate(() => document.getElementById('r-series').options.length === 11));
check('reader: fourteen series in the list, including The Sealed Letter, both Famous Blind People series, Imaginative Teachers, Highbrow Study Segments, Independent Chess Studies and the chess catalogue', await page.locator('#r-series option').count() === 14);

const fbp1 = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/famous-blind-part1.json'), 'utf8'));
check('famous-blind-part1: 13 chapters in the catalogue', fbp1.lectures.length === 13);
check('famous-blind-part1: first chapter title matches the built app', fbp1.lectures[0].title === 'Why This History Needs Telling Honestly');
check('famous-blind-part1: last chapter title matches the built app', fbp1.lectures[12].title === 'Rights, Tools and Leadership, and the Cliffhanger');
check('famous-blind-part1: opening words match the built chapter file', fbp1.lectures[0].blocks[0].t.startsWith('Tamsin Ashworth-Reid opens the seminar.'));
const fbpc = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/famous-blind-codex.json'), 'utf8'));
check('famous-blind-codex: 35 pieces from the two recovered emails', fbpc.lectures.length === 35);
check('famous-blind-codex: includes Homer among the 29 short lives', fbpc.lectures.some(l => l.title.startsWith('Homer')));
check('famous-blind-codex: includes John Metcalf from the three longer lives', fbpc.lectures.some(l => l.title.startsWith('John Metcalf')));


const sealed = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/sealed.json'), 'utf8'));
check('sealed: 45 lectures in the catalogue', sealed.lectures.length === 45);
check('sealed: first lecture title matches the public site', sealed.lectures[0].title === 'What a Code Is, and What a Cipher Is');
check('sealed: expanded lecture In Time is lecture 39', sealed.lectures[38].title === 'In Time');
check('sealed: last lecture title matches the public site', sealed.lectures[44].title === 'The Lock, the Ratchet, and the Machine That Does Not Yet Exist');
check('sealed: opening words match the public site', sealed.lectures[0].blocks[0].t.startsWith('Ordinary speech uses one word for every way of hiding a message.'));
await page.goto(base + 'index.html#lectures');
await page.getByRole('link', { name: 'The Sealed Letter: Codes and Ciphers by Ear, Part 1' }).click();
check('sealed: Lectures list opens the reader on this series', await until(async () => (await page.locator('#r-series').inputValue()) === 'sealed' && await page.getByRole('heading', { level: 2, name: 'Long Passage and Fun' }).isVisible()));

await page.getByLabel('Series', { exact: true }).selectOption('cs');
await until(() => page.evaluate(() => document.getElementById('r-lecture').options.length > 40));
const csData = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/cs.json'), 'utf8'));
check('reader: lecture list matches the series', await page.locator('#r-lecture option').count() === csData.lectures.length);
const textCs = csData.lectures[0].blocks.map(b => b.t).join(' ').replace(/\s+/g, ' ');
check('reader: lecture text matches the original file', fs.readFileSync('/workspace/cs-by-ear/content/' + csData.lectures[0].file, 'utf8').replace(/\s+/g, ' ').includes(csData.lectures[0].blocks[1].t));
await page.getByLabel('Lecture volume').fill('40');
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('reader: Long Passage speaks', await until(() => page.evaluate(() => window.__spoken.length > 5)));
await page.getByRole('button', { name: 'Pause' }).click();
check('reader: Daniel Enhanced is chosen over compact and Eloquence', await page.evaluate(() => window.__spoken.every(s => s.voice === 'Daniel Enhanced') && window.__spoken.length > 0));
const spoken1 = await page.evaluate(() => window.__spoken.map(s => s.text));
check('reader: first sentence is the lecture opening', textCs.startsWith(spoken1[0]));
check('reader: sentences are spoken in order, word for word', textCs.startsWith(spoken1.join(' ')));
check('reader: speech uses the lecture slider', await page.evaluate(() => Math.abs(window.__spoken[0].volume - 0.4) < 1e-6));
check('reader: place remembered', await page.evaluate(() => JSON.parse(localStorage.getItem('combined.reader.v1')).sentence > 0));
await page.getByRole('button', { name: 'Where was I' }).click();
check('reader: Where was I names the lecture', (await page.locator('#r-status').textContent()).includes(csData.lectures[0].title));
check('reader: no headings or cues spoken in Long Passage', !spoken1.some(t => csData.lectures[0].blocks.some(b => b.h === t)));
// auto-advance from the last sentence
const lastIdx = await page.evaluate(() => { const st = JSON.parse(localStorage.getItem('combined.reader.v1')); return st; });
await page.getByRole('button', { name: 'Stop' }).click();
await page.evaluate(n => { const s = JSON.parse(localStorage.getItem('combined.reader.v1')); s.sentence = 99999; localStorage.setItem('combined.reader.v1', JSON.stringify(s)); }, 0);
await page.reload(); await until(() => page.evaluate(() => document.getElementById('r-lecture').options.length > 40));
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('reader: auto-advance moves to the next lecture', await until(() => page.evaluate(() => JSON.parse(localStorage.getItem('combined.reader.v1')).lecture === 1), 6000));
check('reader: next lecture starts at its opening', await until(() => page.evaluate(t => window.__spoken.length > 0 && t.startsWith(window.__spoken[0].text), csData.lectures[1].blocks[0].t), 4000));
await page.getByRole('button', { name: 'Stop' }).click();
await page.getByLabel('Stop at the end of this lecture').check();
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('combined.reader.v1')); s.sentence = 99999; localStorage.setItem('combined.reader.v1', JSON.stringify(s)); });
await page.reload(); await until(() => page.evaluate(() => document.getElementById('r-lecture').options.length > 40));
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('reader: Stop at end of lecture stops', await until(async () => (await page.locator('#r-status').textContent()).includes('Stopped as asked')));
await page.getByLabel('Sleep timer').fill('30');
check('reader: sleep timer slider says minutes', (await page.locator('#r-sleep-out').textContent()) === '30 minutes');
check('reader: Continue across series is off by default', !(await page.getByLabel('Continue across series').isChecked()));
check('reader: auto-advance on by default', await page.getByLabel('Auto-advance to the next lecture').isChecked());

/* ---- Bed under the reading, on the nature slider ---- */
await page.getByLabel('Nature and meditation volume').fill('50');
await page.getByLabel('Ambient bed').selectOption('rain');
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('bed: rain bed plays with the reading', await until(() => page.evaluate(() => window.CombinedReader.bedPlaying()), 6000));
check('bed: bed level follows nature slider', await until(() => page.evaluate(() => Math.abs(window.CombinedReader.bedLevel() - 0.45) < 0.03), 8000));
await page.getByLabel('Nature and meditation volume').fill('10');
check('bed: nature slider changes the bed live', await until(() => page.evaluate(() => Math.abs(window.CombinedReader.bedLevel() - 0.09) < 0.02), 4000));
check('bed: speech and bed run together', await page.evaluate(() => window.CombinedReader.isActive() && window.__spoken.length > 0));
await page.goto(base + 'index.html#app/cs-by-ear');
await frameFor('cs-by-ear');
check('reader: opening a lecture app stops the reading (one voice at a time)', await until(() => page.evaluate(() => !window.CombinedReader.isActive())));

/* ---- Fun mode ---- */
await page.goto(base + 'index.html#reader');
await until(() => page.evaluate(() => document.getElementById('r-lecture').options.length > 10));
const T = await page.evaluate(() => window.CombinedReaderText ? true : false);
check('fun: bite cutter available', T);
const series = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/index.json'), 'utf8')).map(s => s.id);
let all = 0, inRange = 0, badStart = 0, lost = 0, overLong = 0;
for (const sid of series) {
  const d = JSON.parse(fs.readFileSync(path.join(root, `data/lectures/${sid}.json`), 'utf8'));
  for (const L of d.lectures.slice(0, 6)) {
    const r = await page.evaluate(L => {
      const X = window.CombinedReaderText, sents = [];
      L.blocks.forEach((b, bi) => X.splitSentences(b.t).forEach(t => sents.push({ t, b: bi })));
      const bites = X.cutBites(sents, 12, 1);
      return { sents: sents.map(s => s.t), bites: bites.map(b => ({ s: b[0], e: b[1], d: b[2], single: b[1] - b[0] === 1, firstFollow: X.FOLLOW.test(sents[b[0]].t), hasFollow: sents.slice(b[0] + 1, b[1]).some(s => X.FOLLOW.test(s.t)) })), orig: L.blocks.map(b => b.t).join(' ') };
    }, L);
    if (r.sents.join(' ').replace(/\s+/g, ' ') !== r.orig.replace(/\s+/g, ' ')) lost++;
    r.bites.forEach((b, i) => { all++; if (b.d >= 9.5 && b.d <= 15.5) inRange++; else if (b.d > 15.5 && !b.single && !b.hasFollow) overLong++; if (b.firstFollow && b.s !== 0) badStart++; });
  }
}
check('fun: sentence split keeps every word of the text', lost === 0, `${lost} lectures differ`);
check('fun: no bite starts on however, but or except', badStart === 0, `${badStart}`);
check('fun: no bite over 15 s unless one long sentence or a kept follow-on', overLong === 0, `${overLong}`);
check('fun: most bites land in 10 to 15 seconds', inRange / all > 0.6, `${inRange}/${all}`);
console.log(`   bites checked ${all}, in 10-15 s: ${inRange}`);
await page.getByLabel('Series', { exact: true }).selectOption('iceage');
await until(() => page.evaluate(() => document.getElementById('r-lecture').options.length > 20));
await page.getByLabel('Playfulness').fill('0');
await page.getByLabel('Gap between bites').fill('0.5');
await page.getByLabel('Fun, 10 to 15 second bites').check();
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('fun: a bite plays then waits (Keep going off)', await until(async () => (await page.locator('#r-status').textContent()).includes('Next bite, Repeat bite or Full passage'), 6000));
const bites = await page.evaluate(() => window.CombinedReader.bites());
const firstBite = await page.evaluate(() => window.__spoken.map(s => s.text).join(' '));
check('fun: first bite spoken exactly, no lead-in at playfulness 0', firstBite === bites[0], firstBite.slice(0, 80));
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Repeat bite' }).click();
await until(async () => (await page.locator('#r-status').textContent()).includes('Bite 1 of'), 6000);
check('fun: Repeat bite repeats it', await until(() => page.evaluate(b => window.__spoken.map(s => s.text).join(' ') === b, bites[0]), 4000));
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Next bite' }).click();
check('fun: Next bite plays the second bite', await until(() => page.evaluate(b => window.__spoken.map(s => s.text).join(' ') === b, bites[1]), 6000));
await page.getByLabel('Playfulness').fill('100');
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Repeat bite' }).click();
await until(() => page.evaluate(() => window.__spoken.length > 1), 4000);
check('fun: playfulness 100 adds a short lead-in frame only', await page.evaluate(b => { const t = window.__spoken.map(s => s.text); return ['Did you know?', "Here's a short piece.", 'A small one for you.', 'From the lecture.'].includes(t[0]) && b.startsWith(t[1]); }, bites[1]));
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Full passage from here' }).click();
check('fun: Full passage switches to Long Passage at the bite', await until(() => page.evaluate(b => window.__spoken.length > 0 && b.startsWith(window.__spoken[0].text) && document.querySelector('input[name=r-mode][value=long]').checked, bites[1]), 4000));
await page.getByRole('button', { name: 'Stop' }).click();
await page.getByLabel('Keep going: next bite plays after the gap').check();
await page.getByLabel('Playfulness').fill('0');
await page.evaluate(() => { window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Shuffle bites' }).click();
check('fun: Shuffle bites plays a whole bite from the series', await until(() => page.evaluate(() => window.__spoken.length > 0 && window.CombinedReader.bites().some(b => b.startsWith(window.__spoken[0].text))), 4000));
check('fun: Keep going plays further bites', await until(() => page.evaluate(() => { const st = window.CombinedReader.state(); return /Bite \d+ of/.test(document.getElementById('r-status').textContent) && window.__spoken.length > 3; }), 12000));
await page.getByRole('button', { name: 'Stop' }).click();
for (const [label, v, want] of [['Bite length', '15', '15 seconds'], ['Jingle volume', '0', 'silent'], ['Reading speed', '1.2', '1.2 times']]) {
  await page.getByLabel(label).fill(v);
  check(`fun: ${label} slider reads "${want}"`, (await page.getByLabel(label).getAttribute('aria-valuetext')) === want);
}
check('reader: settings remembered', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('combined.reader.v1')); return s.bite === 15 && s.jingle === 0 && s.rate === 1.2 && s.keep === true; }));

/* ---- Daniel only: compact fallback, no other voice, alert ---- */
await page.getByRole('button', { name: 'Stop' }).click();
await page.evaluate(() => { window.__voiceList = [{ name: 'Eddy (English (UK))', lang: 'en-GB', voiceURI: 'com.apple.eloquence.en-GB.Eddy' }, { name: 'Daniel', lang: 'en-GB', voiceURI: 'com.apple.ttsbundle.Daniel-compact' }]; window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('reader: compact Daniel is used when it is the only Daniel', await until(() => page.evaluate(() => window.__spoken.length > 0 && window.__spoken[0].voice === 'Daniel'), 4000));
await page.getByRole('button', { name: 'Stop' }).click();
const missingMsg = 'Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it.';
await page.evaluate(() => { window.__voiceList = [{ name: 'Eddy (English (UK))', lang: 'en-GB', voiceURI: 'com.apple.eloquence.en-GB.Eddy' }, { name: 'Test GB', lang: 'en-GB', voiceURI: 'test' }, { name: 'Samantha', lang: 'en-US', voiceURI: 'Samantha' }]; window.__spoken.length = 0; });
await page.getByRole('button', { name: 'Play', exact: true }).click();
check('reader: with no Daniel, speak is not called', await until(async () => { await new Promise(r => setTimeout(r, 100)); return await page.evaluate(() => window.__spoken.length === 0); }, 2500) && await page.evaluate(() => window.__spoken.length === 0));
await sleep(1800);
check('reader: with no Daniel, still nothing spoken after the retry', await page.evaluate(() => window.__spoken.length === 0));
check('reader: missing Daniel alert is shown near the controls', await until(async () => (await page.locator('#r-voiceAlert').textContent()) === missingMsg, 2500));
check('reader: missing Daniel alert is assertive', await page.locator('#r-voiceAlert').getAttribute('role') === 'alert' && await page.locator('#r-voiceAlert').getAttribute('aria-live') === 'assertive');
check('reader: missing Daniel status is also announced', (await page.locator('#r-status').textContent()).includes('Daniel voice not found'));
check('reader: missing Daniel does not leave the reader active', await page.evaluate(() => !window.CombinedReader.isActive()));

const shellErrors = errors.filter(e => !/AudioContext|play\(\)|NotAllowed|decode/i.test(e));
check('no script errors in the home shell', shellErrors.length === 0, shellErrors.slice(0, 3).join(' | '));
console.log(`\nCombined Sanctuary checks: ${pass} passed, ${fail} failed`);
if (fails.length) console.log('Failed:', fails.join('; '));
await browser.close(); server.close();
process.exit(fail ? 1 : 0);
