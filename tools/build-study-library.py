#!/usr/bin/env python3
"""Build the lecture series Highbrow Study Segments, Independent Chess Studies and the chess catalogue
from the finished text files, word for word (sound cues, production notes and source notes are left out of
the spoken text; they are not to be read aloud). Run from the repo root:  python3 tools/build-study-library.py
Reads only: /workspace/highbrow-segments, /workspace/chess-studies. Writes data/lectures/{highbrow,chess,chess-catalogue}.json
and updates data/lectures/index.json."""
import json, re, os, sys, glob

HB = '/workspace/highbrow-segments'
CH = '/workspace/chess-studies'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'lectures')
HB_CAP_MINUTES = 15.0   # Highbrow only. Chess and the catalogue have no cap.

def blocks_from(lines, is_heading):
    """Blank-line separated paragraphs. A heading line sets h for the paragraphs that follow it."""
    out, h, buf = [], None, []
    def flush():
        nonlocal buf
        if buf:
            parts = [re.sub(r'^\s*[-*]\s+', '', l).strip() for l in buf]
            t = ' '.join(p for p in parts if p)
            if t: out.append({'h': h, 't': t})
        buf = []
    for l in lines:
        s = l.strip()
        if not s: flush(); continue
        if is_heading(s) and not buf:
            flush(); h = s; continue
        buf.append(l)
    flush()
    return out

# ---------- Highbrow ----------
def hb_heading(s):
    return s in ('Opening', 'Closing') or s.startswith('Open questions to carry') or re.match(r'^Section \d+:', s) is not None

def hb_index():
    txt = open(os.path.join(HB, '00-index.txt'), encoding='utf-8').read()
    items, batch = [], None
    for m in re.finditer(r'^(Batch \d+)$|^(\d+)\. (.+)\nFields joined: (.*)\nSpoken words: (\d+)\nSound cues: (\d+)\nEstimated minutes: ([\d.]+)\nFile: (\S+)', txt, re.M):
        if m.group(1): batch = m.group(1); continue
        items.append(dict(n=int(m.group(2)), title=m.group(3), fields=m.group(4), words=int(m.group(5)), cues=int(m.group(6)), minutes=float(m.group(7)), file=m.group(8), batch=batch))
    return items

def build_highbrow():
    items = hb_index()
    lectures = []
    for it in items:
        raw = open(os.path.join(HB, it['file']), encoding='utf-8').read().split('\n')
        body = []
        for l in raw[3:]:
            if l.startswith('=========='): break
            body.append(l)
        body = [l for l in body if not l.strip().startswith('[')]
        bl = blocks_from(body, hb_heading)
        spoken = sum(len(b['t'].split()) for b in bl)
        if it['minutes'] > HB_CAP_MINUTES: raise SystemExit('over the 15 minute Highbrow cap: %s (%s min)' % (it['file'], it['minutes']))
        lectures.append({'title': '%d. %s' % (it['n'], it['title']), 'file': it['file'], 'step': it['n'], 'part': it['batch'], 'fields': it['fields'], 'minutes': it['minutes'], 'words': spoken, 'blocks': bl})
    return {'id': 'highbrow', 'name': 'Highbrow Study Segments',
            'source': 'Original audio scripts, /workspace/highbrow-segments, pieces listed as finished in 00-index.txt. Spoken text only: sound cue lines, production notes and the Sources checked notes are not read aloud. Cap for this series: %d minutes.' % HB_CAP_MINUTES,
            'lectures': lectures}

# ---------- Chess ----------
def ch_heading(s):
    return re.match(r'^(SECTION \d+:|AFTER THE STUDY:)', s) is not None

def ch_index_finished():
    """Study numbers the index lists as finished (a line 'N. Title.' with a File: entry)."""
    txt = open(os.path.join(CH, 'studies', '00-index.txt'), encoding='utf-8').read()
    return {int(m.group(1)): m.group(2) for m in re.finditer(r'^(\d+)\. .*?File: (\S+?\.txt)\.', txt, re.M)}

def build_chess():
    fin = ch_index_finished()
    lectures, listed = [], []
    for n in sorted(fin):
        f = fin[n]
        raw = open(os.path.join(CH, 'studies', f), encoding='utf-8').read().split('\n')
        i1 = next(i for i, l in enumerate(raw) if l.strip() == 'PART ONE: FULL STUDY MODE')
        i2 = next(i for i, l in enumerate(raw) if l.strip() == 'PART TWO: FUN MODE')
        title = raw[1].strip()
        head = [raw[2].strip(), raw[3].strip(), raw[4].strip()]
        full = [{'h': None, 't': t} for t in head] + blocks_from(raw[i1 + 1:i2], ch_heading)
        fun = blocks_from(raw[i2 + 1:], ch_heading)
        if not fun: raise SystemExit('no fun mode in ' + f)
        lectures.append({'title': title + ', full study mode', 'file': f, 'step': n, 'part': 'Full study mode', 'blocks': full})
        lectures.append({'title': title + ', fun mode', 'file': f, 'step': n, 'part': 'Fun mode', 'blocks': fun})
        listed.append(n)
    return {'id': 'chess', 'name': 'Independent Chess Studies',
            'source': 'Original audio scripts, /workspace/chess-studies/studies, studies listed as finished in 00-index.txt. Each study has two entries, full study mode then fun mode. Moves replayed with python-chess.',
            'lectures': lectures}, listed

# ---------- Catalogue ----------
def build_catalogue():
    raw = open(os.path.join(CH, 'catalog.md'), encoding='utf-8').read().split('\n')
    secs, cur = [], None
    for l in raw:
        if l.startswith('## '):
            cur = {'title': l[3:].strip(), 'lines': []}; secs.append(cur)
        elif cur is not None:
            cur['lines'].append(l)
    lectures = []
    for k, s in enumerate(secs):
        bl = []
        paras, p = [], []
        for l in s['lines']:
            if not l.strip():
                if p: paras.append(p); p = []
            else: p.append(l.strip())
        if p: paras.append(p)
        for p in paras:
            # Sources lines are web addresses: left out of the spoken text, kept on the web page.
            p = [x for x in p if not x.startswith('Sources:')]
            t = ' '.join(p).strip()
            if t: bl.append({'h': None, 't': t})
        if bl: lectures.append({'title': 'Catalogue, ' + s['title'], 'file': 'catalog.md', 'step': k + 1, 'part': 'Catalogue', 'blocks': bl})
    return {'id': 'chess-catalogue', 'name': 'Independent Chess Studies: research catalogue of verified games',
            'source': '/workspace/chess-studies/catalog.md. Web addresses (Sources lines) are not read aloud; they are on the GitHub Pages catalogue page.',
            'lectures': lectures}

def write_series(d):
    p = os.path.join(OUT, d['id'] + '.json')
    with open(p, 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False)
    return p

def main():
    hb = build_highbrow(); ch, listed = build_chess(); cat = build_catalogue()
    for d in (hb, ch, cat): write_series(d)
    ixp = os.path.join(OUT, 'index.json')
    ix = json.load(open(ixp, encoding='utf-8'))
    ix = [e for e in ix if e['id'] not in ('highbrow', 'chess', 'chess-catalogue')]
    for d in (hb, ch, cat):
        ix.append({'id': d['id'], 'name': d['name'], 'count': len(d['lectures']), 'titles': [l['title'] for l in d['lectures']]})
    with open(ixp, 'w', encoding='utf-8') as f: json.dump(ix, f, ensure_ascii=False)
    print('highbrow pieces', len(hb['lectures']), 'max est minutes', max(l['minutes'] for l in hb['lectures']))
    print('chess studies', len(listed), listed[0], '-', listed[-1], 'entries', len(ch['lectures']))
    print('catalogue sections', len(cat['lectures']))

main()
