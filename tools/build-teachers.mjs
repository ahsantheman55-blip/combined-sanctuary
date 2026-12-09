// Build the Imaginative Teachers library from content/teachers/collection-*/ (each has pack.json and batch-*.json).
// Writes data/teachers/<pack id>.json for each collection, data/teachers/manifest.json listing them (the player reads this),
// and data/lectures/teachers.json with every piece, plus its entry in data/lectures/index.json (Lectures section and home reader).
// Piece ids are "<pack id>.<local id>", for example c01.t001, so collections never collide. Run: node tools/build-teachers.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEACHERS, WPM, wordsOf, introFor, labelFor, disciplinesOf, abstractOf } from './teachers-roster.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(root, 'content/teachers');
const outDir = path.join(root, 'data/teachers'); fs.mkdirSync(outDir, { recursive: true });
const packs = fs.readdirSync(base).filter(d => /^collection-\d+$/.test(d)).sort();
const all = [], manifest = { updated: new Date().toISOString().slice(0, 10), collections: [] };
for (const dirName of packs) {
  const dir = path.join(base, dirName);
  const pack = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8'));
  const files = fs.readdirSync(dir).filter(f => /^batch-\d+\.json$/.test(f)).sort();
  const lectures = [];
  for (const f of files) {
    for (const p of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      const paras = p.body.split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (p.bridgeIn) paras[0] = p.bridgeIn + ' ' + paras[0];
      if (p.bridgeOut) paras[paras.length - 1] = paras[paras.length - 1] + ' ' + p.bridgeOut;
      const intro = introFor(p.teacher);
      const words = paras.reduce((a, s) => a + wordsOf(s), 0) + wordsOf(intro);
      const quotes = p.quotes || [];
      const disc = disciplinesOf(p.subjects);
      if (p.opens && !disc.includes(p.opens)) disc.unshift(p.opens);
      if (p.closes && !disc.includes(p.closes)) disc.push(p.closes);
      const text = paras.join(' ');
      const refersTo = Object.keys(TEACHERS).filter(k => k !== p.teacher && new RegExp('\\b' + TEACHERS[k].short.replace(/^Bill /, '(Bill )?') + '\\b').test(text));
      lectures.push({
        title: p.title, file: pack.id + '.' + p.id, step: null,
        blocks: paras.map(t => ({ h: null, t })),
        meta: {
          id: pack.id + '.' + p.id, collection: pack.id, teacher: p.teacher, teacherName: TEACHERS[p.teacher] ? TEACHERS[p.teacher].name : p.teacher,
          with: p.with || [], thread: p.thread || 'core', round: p.round ? pack.id + '.' + p.round : null, side: p.side || null,
          seconds: Math.round(words / WPM * 60), words,
          subjects: p.subjects, disciplines: disc, opens: p.opens, closes: p.closes,
          bridgeIn: p.bridgeIn, bridgeOut: p.bridgeOut, abstract: abstractOf(p, disc),
          mood: p.mood, satire: !!p.satire,
          text: quotes.length ? 'quote' : 'paraphrase',
          source: quotes.length ? quotes.map(q => q.source).join('; ') : (p.source || 'Original writing for Combined Sanctuary'),
          quotes, refersTo, intro, label: labelFor(p.teacher), batch: dirName + '/' + f
        }
      });
    }
  }
  const secs = lectures.reduce((a, l) => a + l.meta.seconds, 0);
  const threads = {}; lectures.forEach(l => { threads[l.meta.thread] = (threads[l.meta.thread] || 0) + 1; });
  const teachers = [...new Set(lectures.map(l => l.meta.teacher))];
  const file = pack.id + '.json';
  fs.writeFileSync(path.join(outDir, file), JSON.stringify({ id: pack.id, name: pack.name, lectures }));
  manifest.collections.push({ id: pack.id, name: pack.name, date: pack.date, description: pack.description || '', file, pieces: lectures.length, minutes: Math.round(secs / 60), teachers, threads });
  all.push(...lectures);
}
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
fs.writeFileSync(path.join(root, 'data/lectures/teachers.json'), JSON.stringify({ id: 'teachers', name: 'Imaginative Teachers', source: 'Original writing for Combined Sanctuary. Direct quotations only from public-domain texts and translations whose translators died before 1956; sources in each piece metadata.', lectures: all }));
const ixPath = path.join(root, 'data/lectures/index.json');
const ix = JSON.parse(fs.readFileSync(ixPath, 'utf8')).filter(s => s.id !== 'teachers');
ix.push({ id: 'teachers', name: 'Imaginative Teachers', count: all.length, titles: all.map(l => l.title) });
fs.writeFileSync(ixPath, JSON.stringify(ix));
console.log('Built ' + all.length + ' pieces in ' + manifest.collections.length + ' collection(s), about ' + (all.reduce((a, l) => a + l.meta.seconds, 0) / 3600).toFixed(2) + ' hours.');
