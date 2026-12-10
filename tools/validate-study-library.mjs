// Checks the three study library series built by tools/build-study-library.py.
// Highbrow Study Segments: cap 15 minutes (the only series with a cap in this file). Chess and catalogue: no cap.
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rd = f => JSON.parse(fs.readFileSync(path.join(root, 'data/lectures', f), 'utf8'));
let bad = 0; const err = m => { bad++; console.log('FAIL: ' + m); };
const ix = rd('index.json');
const hb = rd('highbrow.json'), ch = rd('chess.json'), cat = rd('chess-catalogue.json');
for (const d of [hb, ch, cat]) {
  const e = ix.find(s => s.id === d.id);
  if (!e || e.count !== d.lectures.length || e.titles.length !== d.lectures.length) err(d.id + ': index.json entry missing or wrong');
  for (const L of d.lectures) {
    if (!L.title || !L.blocks.length) err(d.id + ': empty lecture ' + L.title);
    for (const b of L.blocks) if (/\[(SOUND|PRODUCTION)|^\s*\[/i.test(b.t)) err(d.id + ': cue or note left in spoken text in ' + L.title);
  }
}
for (const L of hb.lectures) if (L.minutes > 15 || L.words > 2250) err('Highbrow over the 15 minute cap: ' + L.title);
const nums = new Set(ch.lectures.map(L => L.step));
for (const n of nums) {
  const modes = ch.lectures.filter(L => L.step === n).map(L => L.part).sort().join('|');
  if (modes !== 'Full study mode|Fun mode') err('chess study ' + n + ' lacks both modes: ' + modes);
}
console.log('Highbrow pieces ' + hb.lectures.length + ', chess studies ' + nums.size + ' (' + ch.lectures.length + ' entries), catalogue sections ' + cat.lectures.length);
console.log(bad ? bad + ' problems' : 'All checks passed.');
process.exit(bad ? 1 : 0);
