// Build data/lectures/teachers.json from content/teachers/batch-*.json and add or refresh its entry in data/lectures/index.json.
// Run: node tools/build-teachers.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEACHERS, WPM, wordsOf, introFor, labelFor } from './teachers-roster.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'content/teachers');
const files = fs.readdirSync(dir).filter(f => /^batch-\d+\.json$/.test(f)).sort();
const lectures = [];
for (const f of files) {
  const batch = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const p of batch) {
    const paras = p.body.split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const intro = introFor(p.teacher);
    const words = paras.reduce((a, s) => a + wordsOf(s), 0) + wordsOf(intro) + wordsOf(p.title);
    const quotes = p.quotes || [];
    lectures.push({
      title: p.title, file: p.id, step: null,
      blocks: paras.map(t => ({ h: null, t })),
      meta: {
        id: p.id, teacher: p.teacher, teacherName: TEACHERS[p.teacher] ? TEACHERS[p.teacher].name : p.teacher,
        with: p.with || [], thread: p.thread || 'core',
        seconds: Math.round(words / WPM * 60), words,
        subjects: p.subjects, mood: p.mood, satire: !!p.satire,
        text: quotes.length ? 'quote' : 'paraphrase',
        source: quotes.length ? quotes.map(q => q.source).join('; ') : (p.source || 'Original writing for Combined Sanctuary'),
        quotes, draws: p.draws || [], intro, label: labelFor(p.teacher), batch: f
      }
    });
  }
}
const out = { id: 'teachers', name: 'Imaginative Teachers', source: 'Original writing for Combined Sanctuary, December 2026. Direct quotations only from public-domain texts and translations whose translators died before 1956; sources in each piece metadata.', lectures };
fs.writeFileSync(path.join(root, 'data/lectures/teachers.json'), JSON.stringify(out));
const ixPath = path.join(root, 'data/lectures/index.json');
const ix = JSON.parse(fs.readFileSync(ixPath, 'utf8')).filter(s => s.id !== 'teachers');
ix.push({ id: 'teachers', name: 'Imaginative Teachers', count: lectures.length, titles: lectures.map(l => l.title) });
fs.writeFileSync(ixPath, JSON.stringify(ix));
const secs = lectures.reduce((a, l) => a + l.meta.seconds, 0);
console.log('Built ' + lectures.length + ' pieces from ' + files.length + ' batches, about ' + (secs / 3600).toFixed(2) + ' hours.');
