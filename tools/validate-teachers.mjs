// Validate the Imaginative Teachers library. Run: node tools/validate-teachers.mjs [--final]
// --final also requires every teacher to have at least 2 pieces, roughly balanced counts, about 6 satires and the thread shares.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEACHERS, THREADS } from './teachers-roster.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const final = process.argv.includes('--final');
const d = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/teachers.json'), 'utf8'));
const ix = JSON.parse(fs.readFileSync(path.join(root, 'data/lectures/index.json'), 'utf8'));
let fail = 0; const err = m => { fail++; console.log('FAIL ' + m); };
const ids = new Set(); const per = {}; const threads = {}; let sat = 0, secs = 0, quotes = 0;
const REQ = ['id', 'teacher', 'seconds', 'subjects', 'mood', 'satire', 'text', 'source', 'thread', 'intro', 'label'];
for (const L of d.lectures) {
  const m = L.meta;
  for (const k of REQ) if (m[k] === undefined || m[k] === null || m[k] === '') err(m.id + ': missing ' + k);
  if (ids.has(m.id)) err('duplicate id ' + m.id); ids.add(m.id);
  if (!TEACHERS[m.teacher]) err(m.id + ': unknown teacher ' + m.teacher);
  (m.with || []).forEach(w => { if (!TEACHERS[w]) err(m.id + ': unknown co-teacher ' + w); });
  if (m.seconds < 30 || m.seconds > 300) err(m.id + ': duration ' + m.seconds + ' s is outside 30 to 300');
  if (!Array.isArray(m.subjects) || m.subjects.length < 2) err(m.id + ': needs at least two subjects in order');
  else if (m.thread === 'core' && m.subjects[0] !== 'history') err(m.id + ': core pieces should lead with history');
  if (!THREADS.includes(m.thread)) err(m.id + ': unknown thread ' + m.thread);
  if (m.thread === 'cross-commentary' && !(m.with && m.with.length)) err(m.id + ': cross-commentary needs a second teacher in with');
  if (m.text === 'quote') {
    quotes++;
    if (TEACHERS[m.teacher] && TEACHERS[m.teacher].modernOnly && (m.quotes || []).some(q => q.of === m.teacher)) err(m.id + ': ' + m.teacher + ' must be paraphrase only');
    for (const q of m.quotes) {
      if (!q.text || !q.source) err(m.id + ': quote without text or source');
      const body = L.blocks.map(b => b.t).join(' ');
      if (q.text && !body.includes(q.text)) err(m.id + ': quoted text not found word for word in the piece: ' + q.text.slice(0, 50));
      if (q.source && !/public domain|died|before 1956|ancient/i.test(q.source)) err(m.id + ': quote source must state why it is free to quote');
    }
  }
  if (TEACHERS[m.teacher] && TEACHERS[m.teacher].modernOnly && !/not (his|her) own words/.test(m.intro)) err(m.id + ': spoken intro must say it is not their own words');
  if (/\u2014/.test(L.blocks.map(b => b.t).join(' '))) err(m.id + ': contains an em dash');
  per[m.teacher] = (per[m.teacher] || 0) + 1; threads[m.thread] = (threads[m.thread] || 0) + 1;
  if (m.satire) sat++; secs += m.seconds;
}
const entry = ix.find(s => s.id === 'teachers');
if (!entry || entry.count !== d.lectures.length) err('index.json entry missing or count wrong');
const n = d.lectures.length;
const cls = { short: 0, medium: 0, long: 0 }; d.lectures.forEach(L => { const s = L.meta.seconds; cls[s <= 90 ? 'short' : s <= 210 ? 'medium' : 'long']++; });
if (final) {
  for (const k of Object.keys(TEACHERS)) if ((per[k] || 0) < 2) err('teacher ' + k + ' has fewer than 2 pieces');
  const counts = Object.keys(TEACHERS).map(k => per[k] || 0); const mx = Math.max(...counts), mn = Math.min(...counts);
  if (mn * 2 < mx) err('teacher counts are unbalanced: ' + mn + ' to ' + mx);
  if (sat < 5 || sat > 7) err('satire count ' + sat + ' is not about 6');
  const w = (threads['wise-things'] || 0) / n, c = (threads['cross-commentary'] || 0) / n;
  if (w < 0.14 || w > 0.22) err('wise-things share ' + (w * 100).toFixed(1) + '% is outside about 15 to 20%');
  if (c < 0.09 || c > 0.16) err('cross-commentary share ' + (c * 100).toFixed(1) + '% is outside about 10 to 15%');
  if (!cls.short || !cls.medium || !cls.long) err('needs short, medium and long pieces');
}
console.log(n + ' pieces, ' + (secs / 3600).toFixed(2) + ' hours, satire ' + sat + ', with quotations ' + quotes + '.');
console.log('Lengths: ' + JSON.stringify(cls) + '. Threads: ' + JSON.stringify(threads));
console.log('Per teacher: ' + Object.keys(TEACHERS).map(k => k + ' ' + (per[k] || 0)).join(', '));
console.log(fail ? fail + ' problems.' : 'All checks passed.');
process.exit(fail ? 1 : 0);
