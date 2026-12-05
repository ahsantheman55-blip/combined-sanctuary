#!/usr/bin/env python3
"""Build data/lectures/<series>.json from the original lecture text files (read only).
Text is kept word for word; only stage cues such as {coins}, formula boxes and metadata lines are dropped."""
import json, os, re, sys
W = '/workspace'
SERIES = [
  ('maths', 'Maths by Ear, Professor Pennyfeather', W+'/maths-by-ear-v4/content'),
  ('history', 'History by Ear, Dr Edmund Thornleigh', W+'/history-by-ear-v1/content'),
  ('cs', 'The Lost Library: Computer Science by Ear', W+'/cs-by-ear/content'),
  ('iceage', 'Ice Age by Ear', W+'/ice-age-by-ear/content'),
  ('education', 'Education by Ear', W+'/education-by-ear/content'),
  ('voices', 'Voices Across the Static', W+'/voices-across-the-static/content'),
  ('lastlight', 'The Last Light: Nuclear Apocalypse by Ear', W+'/the-last-light/content'),
]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'lectures')
os.makedirs(OUT, exist_ok=True)
cue = re.compile(r'\{[^}]*\}')
def clean(s):
    s = cue.sub('', s).replace('⟦', '').replace('⟧', '')
    return re.sub(r'\s+', ' ', s).strip()
def parse(path):
    raw = open(path, encoding='utf-8').read().replace('\r', '')
    lines = raw.split('\n'); title = None; meta = {}; blocks = []; para = []; heading = None
    def flush():
        nonlocal para
        t = clean(' '.join(para)); para = []
        if t: blocks.append({'h': heading, 't': t})
    if '\n---\n' in raw and re.match(r'^[a-z]+: ', raw):
        head, body = raw.split('\n---\n', 1)
        for l in head.split('\n'):
            if ': ' in l: k, v = l.split(': ', 1); meta.setdefault(k, v)
        title = meta.get('title'); lines = body.split('\n')
    for l in lines:
        s = l.strip()
        if s.startswith('=title '): title = s[7:].strip(); continue
        if s.startswith('='): continue
        if s.startswith('⟦') and s.endswith('⟧'): flush(); continue
        if s.startswith('## '): flush(); heading = clean(s[3:]); continue
        if s.startswith('@'):
            flush(); f = [x.strip() for x in s[1:].split('|')]
            heading = clean(f[1] if len(f) >= 3 else f[0]); continue
        if s.startswith('?? '): s = s[3:]
        if s.startswith('=> '): s = s[3:]
        if not s: flush(); continue
        para.append(s)
    flush()
    return {'title': clean(title or os.path.basename(path)), 'file': os.path.basename(path),
            'step': int(meta['step']) if meta.get('step', '').isdigit() else None, 'blocks': blocks}
index = []
for sid, name, d in SERIES:
    if not os.path.isdir(d): print('missing', d, file=sys.stderr); continue
    items = [parse(os.path.join(d, f)) for f in sorted(os.listdir(d)) if f.endswith('.txt')]
    items = [i for i in items if i['blocks']]
    if sid == 'maths': items.sort(key=lambda i: (i['step'] if i['step'] is not None else 9999, i['file']))
    json.dump({'id': sid, 'name': name, 'lectures': items}, open(f'{OUT}/{sid}.json', 'w'), ensure_ascii=False)
    index.append({'id': sid, 'name': name, 'count': len(items), 'titles': [i['title'] for i in items]})
json.dump(index, open(f'{OUT}/index.json', 'w'), ensure_ascii=False)
for i in index: print(i['id'], i['count'])
