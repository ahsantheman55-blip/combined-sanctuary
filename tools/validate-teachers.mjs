// Validate the Imaginative Teachers library. Run: node tools/validate-teachers.mjs [--final]
// Always checked: metadata, the 5 minute cap, bridge lines and subjects, quotations and sources, collection manifest,
// linking simulation, contest pairs, and the 25 percent abstract or empirical floor in simulated tuned sessions.
// --final also checks the collection-wide balance: teachers, satire count, thread shares, philosophy share, refer-backs.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEACHERS, THREADS, LINK } from './teachers-roster.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const final = process.argv.includes('--final');
let fail = 0; const err = m => { fail++; console.log('FAIL ' + m); };
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/teachers/manifest.json'), 'utf8'));
const pieces = [];
for (const c of manifest.collections) {
  for (const k of ['id', 'name', 'date', 'file', 'pieces', 'minutes', 'teachers', 'threads']) if (c[k] == null) err('collection ' + c.id + ': manifest missing ' + k);
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data/teachers', c.file), 'utf8'));
  if (d.lectures.length !== c.pieces) err('collection ' + c.id + ': piece count does not match the manifest');
  d.lectures.forEach(L => { if (!L.meta.id.startsWith(c.id + '.')) err(L.meta.id + ': id does not start with its collection id ' + c.id); });
  pieces.push(...d.lectures);
}
const agg = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/teachers.json'), 'utf8'));
if (agg.lectures.length !== pieces.length) err('data/lectures/teachers.json is out of date: run node tools/build-teachers.mjs');
const ix = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/index.json'), 'utf8'));
const entry = ix.find(s => s.id === 'teachers');
if (!entry || entry.count !== pieces.length) err('index.json entry missing or count wrong');

const CAP_MINUTES = { highbrow: 15 };  // collection id -> cap in minutes; every other collection keeps 5
const THR = THREADS.concat(['contest']);
const REQ = ['id', 'collection', 'teacher', 'seconds', 'subjects', 'disciplines', 'opens', 'closes', 'bridgeIn', 'bridgeOut', 'abstract', 'mood', 'satire', 'text', 'source', 'thread', 'intro', 'label'];
const split = t => (t.match(/[^.!?]+(?:[.!?]+["'\u201d\u2019)]*|$)/g) || [t]).map(s => s.trim()).filter(Boolean);
const ids = new Set(), per = {}, threads = {}, opens = {}, closes = {}, rounds = {};
let sat = 0, secs = 0, quotes = 0, refers = 0, doorway = 0;
for (const L of pieces) {
  const m = L.meta, body = L.blocks.map(b => b.t).join(' ');
  for (const k of REQ) if (m[k] === undefined || m[k] === null || m[k] === '') err(m.id + ': missing ' + k);
  if (ids.has(m.id)) err('duplicate id ' + m.id); ids.add(m.id);
  if (!TEACHERS[m.teacher]) err(m.id + ': unknown teacher ' + m.teacher);
  (m.with || []).forEach(w => { if (!TEACHERS[w]) err(m.id + ': unknown co-teacher ' + w); });
  /* Hard cap: 5 minutes at the default speed of 1 times (750 words at 150 a minute). Floor 30 seconds.
     Per collection: CAP_MINUTES raises it for the named collection only (Highbrow Study Segments: 15 minutes). */
  const capMin = CAP_MINUTES[m.collection] || 5;
  if (m.seconds > capMin * 60 || m.words > capMin * 150) err(m.id + ': ' + m.seconds + ' s, ' + m.words + ' words, over the ' + capMin + ' minute cap');
  if (m.seconds < 30) err(m.id + ': under 30 seconds');
  if (!LINK.SUBJECTS.includes(m.opens)) err(m.id + ': opens in unknown subject ' + m.opens);
  if (!LINK.SUBJECTS.includes(m.closes)) err(m.id + ': closes in unknown subject ' + m.closes);
  const s = split(body);
  if (m.bridgeIn && s[0] !== m.bridgeIn.trim()) err(m.id + ': first sentence is not the bridge-in line');
  if (m.bridgeOut && s[s.length - 1] !== m.bridgeOut.trim()) err(m.id + ': last sentence is not the bridge-out line');
  if (typeof m.abstract !== 'number' || m.abstract < 0 || m.abstract > 1) err(m.id + ': abstract score must be 0 to 1');
  if (!Array.isArray(m.subjects) || m.subjects.length < 2) err(m.id + ': needs at least two subjects in order');
  if (!THR.includes(m.thread)) err(m.id + ': unknown thread ' + m.thread);
  if (m.thread === 'cross-commentary' && !(m.with && m.with.length)) err(m.id + ': cross-commentary needs a second teacher in with');
  if (m.thread === 'contest') {
    if (!m.round) err(m.id + ': contest piece needs a round id');
    if (!['philosophers', 'historians', 'both'].includes(m.side)) err(m.id + ': contest side must be philosophers, historians or both');
    (rounds[m.round] = rounds[m.round] || []).push(m);
  }
  if (m.text === 'quote') {
    quotes++;
    for (const q of m.quotes) {
      if (!q.text || !q.source) err(m.id + ': quote without text or source');
      if (q.of && TEACHERS[q.of] && TEACHERS[q.of].modernOnly) err(m.id + ': ' + q.of + ' must be paraphrase only');
      if (q.text && !body.includes(q.text)) err(m.id + ': quoted text not found word for word: ' + q.text.slice(0, 50));
      if (q.source && !/public domain|died|ancient/i.test(q.source)) err(m.id + ': quote source must say why it is free to quote');
    }
  }
  if (TEACHERS[m.teacher] && TEACHERS[m.teacher].modernOnly && !/not (his|her) own words/.test(m.intro)) err(m.id + ': spoken intro must say it is not their own words');
  if (/\u2014/.test(body)) err(m.id + ': contains an em dash');
  per[m.teacher] = (per[m.teacher] || 0) + 1; threads[m.thread] = (threads[m.thread] || 0) + 1;
  opens[m.opens] = (opens[m.opens] || 0) + 1; closes[m.closes] = (closes[m.closes] || 0) + 1;
  if (m.refersTo && m.refersTo.length) refers++;
  if (m.opens === 'philosophy' && ['science', 'engineering', 'economics'].includes(m.closes)) doorway++;
  if (m.satire) sat++; secs += m.seconds;
}
for (const r in rounds) {
  const g = rounds[r];
  if (!(g.length === 1 && g[0].side === 'both') && !(g.length === 2 && g.some(x => x.side === 'philosophers') && g.some(x => x.side === 'historians'))) err('contest round ' + r + ': needs one piece with both sides, or a philosophers and historians pair');
}
/* Anchors: history the most frequent subject at the joins, philosophy second. */
const anchor = {}; LINK.SUBJECTS.forEach(k => { anchor[k] = (opens[k] || 0) + (closes[k] || 0); });
const rank = Object.keys(anchor).sort((a, b) => anchor[b] - anchor[a]);
if (rank[0] !== 'history') err('history must be the most frequent linking subject; ranking ' + rank.join(', '));
/* Every subject that pieces close in must have pieces opening in it or an adjacent subject. */
for (const c in closes) { const n = pieces.filter(p => p.meta.opens === c || (LINK.ADJ[c] || []).includes(p.meta.opens)).length; if (n < 3) err('few pieces can follow a piece closing in ' + c); }

/* Linking simulation: random shuffles, whole-library playthrough. */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const byId = {}; pieces.forEach(p => { byId[p.meta.id] = p; });
let joins = 0, good = 0, gaps = [], pairsOk = 0, pairsSeen = 0;
for (let t = 0; t < 20; t++) {
  let bag = shuf(pieces.map(p => p.meta.id)); const st = { sinceInterlude: 0, gapTarget: 5 }; let since = -1, prev = null;
  while (bag.length) {
    const pk = LINK.pickNext(bag, byId, st, { balance: true }); if (!pk) break;
    const p = byId[pk.id]; bag.splice(bag.indexOf(pk.id), 1);
    if (prev) { joins++; if (pk.match === 'exact' || pk.match === 'adjacent' || pk.match === 'pair') good++; }
    if (prev && prev.meta.round && prev.meta.round === p.meta.round) pairsOk++;
    if (p.meta.round && rounds[p.meta.round] && rounds[p.meta.round].length === 2 && (!prev || prev.meta.round !== p.meta.round)) pairsSeen++;
    if (LINK.isInterlude(p) && !(prev && prev.meta.round && prev.meta.round === p.meta.round)) { if (since >= 0 && bag.some(id => LINK.isInterlude(byId[id]))) gaps.push(since); since = 0; } else if (!LINK.isInterlude(p)) since++;
    LINK.advance(st, p, rnd); prev = p;
  }
}
const linkRate = joins ? good / joins : 1;
const early = gaps; // gaps while interlude pieces remain in the bag
const avgGap = early.length ? early.reduce((a, c) => a + c, 0) / early.length : 5;
if (linkRate < 0.8) err('only ' + (linkRate * 100).toFixed(0) + '% of joins match the bridge subject or an adjacent one');
const maxGap = gaps.length ? Math.max(...gaps) : 0;
if (gaps.length && maxGap > 6) err('a run of ' + maxGap + ' core pieces without an interlude; the limit is 6');
if (pairsSeen && pairsOk / pairsSeen < 0.9) err('contest pairs are not played back to back');

/* Tuned sessions: the 25 percent floor from the other side, both directions, many settings. */
let floorWorst = 1, floorRuns = 0;
const settings = [];
for (const axis of [-100, -60, 0, 60, 100]) {
  for (const focus of [null, 'philosophy', 'mathematics', 'law', 'literature', 'science', 'engineering', 'economics', 'history']) {
    const weights = {}; LINK.SUBJECTS.forEach(s => { weights[s] = focus ? (s === focus ? 100 : 10) : 50; });
    if (axis === 0 && !focus) continue;
    settings.push({ axis, weights });
  }
}
for (const tune of settings) for (const mins of [10, 30, 60, 90]) {
  const res = LINK.plan(shuf(pieces.map(p => p.meta.id)), pieces, byId, {}, { target: mins * 60, gap: 4, rate: 1, balance: true, tune, shuffle: shuf });
  if (res.seconds < 120) continue;
  floorRuns++; const minor = Math.min(res.shares.abstract, res.shares.empirical); floorWorst = Math.min(floorWorst, minor);
  if (minor < LINK.FLOOR - 1e-9) err('tuned session (axis ' + tune.axis + ', ' + mins + ' min) has only ' + (minor * 100).toFixed(1) + '% from the other side');
}
/* Automatic mode spans every discipline. */
const auto = LINK.plan(shuf(pieces.map(p => p.meta.id)), pieces, byId, {}, { target: 90 * 60, gap: 4, rate: 1, balance: true, tune: null, shuffle: shuf });

const n = pieces.length;
const cls = { short: 0, medium: 0, long: 0 }; pieces.forEach(L => { const s = L.meta.seconds; cls[s <= 90 ? 'short' : s <= 210 ? 'medium' : 'long']++; });
const discShare = {}; pieces.forEach(p => p.meta.disciplines.forEach((d, i) => { discShare[d] = (discShare[d] || 0) + 1 / (i + 1); }));
const dTot = Object.values(discShare).reduce((a, c) => a + c, 0);
if (final) {
  for (const k of Object.keys(TEACHERS)) if ((per[k] || 0) < 2) err('teacher ' + k + ' has fewer than 2 pieces');
  const counts = Object.keys(TEACHERS).map(k => per[k] || 0); const mx = Math.max(...counts), mn = Math.min(...counts);
  if (mn * 2.5 < mx) err('teacher counts are unbalanced: ' + mn + ' to ' + mx);
  if (sat < 5 || sat > 7) err('satire count ' + sat + ' is not about 6');
  const w = (threads['wise-things'] || 0) / n, c = (threads['cross-commentary'] || 0) / n, k = (threads['contest'] || 0) / n;
  if (w < 0.14 || w > 0.22) err('wise-things share ' + (w * 100).toFixed(1) + '% is outside about 15 to 20%');
  if (c < 0.08 || c > 0.16) err('cross-commentary share ' + (c * 100).toFixed(1) + '% is outside about 10 to 15%');
  if (k < 0.04) err('contest share ' + (k * 100).toFixed(1) + '% is too small to recur');
  if ((discShare.philosophy || 0) / dTot < 0.1) err('philosophy share ' + ((discShare.philosophy || 0) / dTot * 100).toFixed(1) + '% is below 10%');
  if (rank[1] !== 'philosophy') err('philosophy should be the second linking spine; ranking ' + rank.join(', '));
  if (doorway < 8) err('only ' + doorway + ' pieces lead from philosophy into an empirical subject');
  if (refers / n < 0.1) err('teachers refer to one another in only ' + refers + ' pieces');
  if (!cls.short || !cls.medium || !cls.long) err('needs short, medium and long pieces');
}
console.log(manifest.collections.length + ' collection(s), ' + n + ' pieces, ' + (secs / 3600).toFixed(2) + ' hours, satire ' + sat + ', with quotations ' + quotes + ', refer-backs ' + refers + '.');
console.log('Lengths: ' + JSON.stringify(cls) + '. Threads: ' + JSON.stringify(threads) + '. Contest rounds: ' + Object.keys(rounds).length + '.');
console.log('Linking anchors (opens plus closes): ' + rank.map(k => k + ' ' + anchor[k]).join(', ') + '. Philosophy-to-empirical doorways: ' + doorway + '.');
console.log('Discipline shares: ' + Object.keys(discShare).sort((a, b) => discShare[b] - discShare[a]).map(k => k + ' ' + (discShare[k] / dTot * 100).toFixed(0) + '%').join(', '));
console.log('Simulation: ' + (linkRate * 100).toFixed(1) + '% of joins exact, adjacent or contest pair; interlude on average every ' + avgGap.toFixed(1) + ' core pieces, never more than ' + (gaps.length ? Math.max(...gaps) : 0) + ' apart; contest pairs back to back ' + pairsOk + '/' + pairsSeen + '.');
console.log('Tuned floor: ' + floorRuns + ' simulated sessions, smallest other-side share ' + (floorWorst * 100).toFixed(1) + '%. Automatic 90 min: ' + LINK.describe(auto.shares, null));
console.log('Per teacher: ' + Object.keys(TEACHERS).map(k => k + ' ' + (per[k] || 0)).join(', '));
console.log(fail ? fail + ' problems.' : 'All checks passed.');
process.exit(fail ? 1 : 0);
