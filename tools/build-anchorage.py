#!/usr/bin/env python3
"""Builds the Anchorage sound world for Combined Sanctuary (apps/ultimate-sanctuary).
Input: a folder of the Freesound high-quality preview MP3s named <freesound id>.mp3 (not committed).
Output: apps/ultimate-sanctuary/packs/anchorage/*.mp3 and the anchorage entries in manifest.json (rewritten each run).
Run: python3 tools/build-anchorage.py /workspace/anchorage-work/raw
"""
import json, os, re, subprocess, sys, tempfile
RAW = sys.argv[1] if len(sys.argv) > 1 else '/workspace/anchorage-work/raw'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'apps', 'ultimate-sanctuary')
OUT = os.path.join(APP, 'packs', 'anchorage')
os.makedirs(OUT, exist_ok=True)
CC0 = ('Creative Commons Zero 1.0 (public domain)', 'https://creativecommons.org/publicdomain/zero/1.0/')
BY = ('Creative Commons Attribution 4.0', 'https://creativecommons.org/licenses/by/4.0/')
FIRM = {'seq_03', 'seq_05', 'seq_08', 'cicadas', 'underway', 'ropes'}  # recordings with loud knocks and creaks get firmer compression
TARGET_LUFS = -23.0   # the app matches every file to -23 again at playback, so files are stored there
CLIPS = {
 265553: dict(title='Moored sailboat interior in strong breeze', author='AugustSandberg', url='https://freesound.org/people/AugustSandberg/sounds/265553/', lic=CC0,
   what='Recorded inside a moored sailboat on a windy morning: straining ropes, choppy waves, a complaining boat and wind in the rigging. Sony PCM-M10.'),
 747493: dict(title='wind in a dutch harbour - TB', author='studio-nowhere', url='https://freesound.org/people/studio-nowhere/sounds/747493/', lic=CC0,
   what='Sailboat rigging in the wind in the harbour of Hoorn, the Netherlands, recorded with a Zoom H1n. The recordist notes occasional wind noise on the microphone.'),
 360632: dict(title='Calm wind at a marina, rattling at masts and rigging of the yachts.', author='Pfannkuchn', url='https://freesound.org/people/Pfannkuchn/sounds/360632/', lic=CC0,
   what='Calm wind at a marina, the metal masts and rigging of sailing boats rattling as they sway. Neumann KM183 pair.'),
 360633: dict(title='Stronger wind at a marina, rattling at masts and rigging of the yachts.', author='Pfannkuchn', url='https://freesound.org/people/Pfannkuchn/sounds/360633/', lic=CC0,
   what='Stronger wind at the same marina, with the rigging rattling and the wind whistling through it.'),
 439368: dict(title='Ambience_Sea_Boat_Night_Ropes_1.wav', author='Falcet', url='https://freesound.org/people/Falcet/sounds/439368/', lic=CC0,
   what='Rope squeaks on a boat at night. A very quiet recording.'),
 627067: dict(title='Anchored boat rolling_Below deck recording.wav', author='KaleidacousticsAudio', url='https://freesound.org/people/KaleidacousticsAudio/sounds/627067/', lic=CC0,
   what='A sail boat rolling in long waves while anchored off a Croatian island, recorded from a stern cabin: squeaking wood, waves against the stern and cicadas in the background. Zoom H5.'),
 170550: dict(title='windy marina 02.flac', author='klankbeeld', url='https://freesound.org/people/klankbeeld/sounds/170550/', lic=BY,
   credit_author='klankbeeld (sound from http://www.freesound.org/people/klankbeeld/)', credit_url='http://www.freesound.org/people/klankbeeld/',
   what='Rattling rigging of sailing boats in a windy marina, recorded with a Sony PCM-D50, internal microphones in XY 90. Credit as the author asks: sound from http://www.freesound.org/people/klankbeeld/ (klankbeeld and freesound.org).'),
 804687: dict(title='Harbor Part 3 - high pitched squeaky metal, spooky water, crackling rope', author='FrédéricDubois', url='https://freesound.org/people/Fr%C3%A9d%C3%A9ricDubois/sounds/804687/', lic=BY,
   what='A sailing harbour in Corsica at night: distant waves, water under the dock, squeaking metal shock-absorber springs and ropes. The microphones were very close to the squeaks. Zoom F3, EM272 pair.'),
 573776: dict(title='R4_00191_FR_WindyMarina.wav', author='kevp888', url='https://freesound.org/people/kevp888/sounds/573776/', lic=BY,
   credit_author='kevp888 / Kevin Luce, www.freesound.org',
   what='Rattling rigging of sailboats in a windy marina in Morgat, Brittany, recorded in May 2021 (Centrance MixerFace R4R, PivoMic PM1). Credit as the author asks: kevp888 or Kevin Luce, and www.freesound.org.'),
 645974: dict(title='Sailing Ambience - Low Wind', author='iainmccurdy', url='https://freesound.org/people/iainmccurdy/sounds/645974/', lic=BY,
   what='A sailing trip on the west coast of Scotland in low wind, with the sail flopping lazily, waves, creaks and clanks. Recorded in 2007 with a Rode NT4 and Sony PCM-D50. The boat is under way, not at anchor.'),
 762311: dict(title='ambience boat docked in vancouver with water sloshing at night', author='jerry.berumen', url='https://freesound.org/people/jerry.berumen/sounds/762311/', lic=BY,
   what='A boat docked in Vancouver at night with water sloshing.'),
}
# (file, clip, start s, length s, high-pass Hz, low-pass Hz, level in the sequence in dB)
SEQ = [
 ('seq_01', 762311, 5, 130, 40, 9000, -5),
 ('seq_02', 360632, 0.5, 100, 60, 9000, -5),
 ('seq_03', 265553, 3, 130, 40, 9000, -4),
 ('seq_04', 747493, 230, 130, 60, 8500, -3),
 ('seq_05', 573776, 2, 130, 60, 8500, -2),
 ('seq_06', 360633, 0.5, 115, 60, 8500, -1),
 ('seq_07', 747493, 135, 110, 70, 8000, 0),
 ('seq_08', 265553, 228, 130, 40, 9000, 0),
 ('seq_09', 170550, None, 130, 60, 8500, -1),
 ('seq_10', 747493, 390, 120, 60, 8500, -3),
 ('seq_11', 762311, 140, 130, 40, 9000, -5),
]
EXTRA = [  # (file, key, clip, start, length, hp, lp, name, about)
 ('ropes', 'anchorage.ropes', 439368, 0.5, 118, 50, 8500, 'Night ropes on a boat', 'Rope squeaks on a boat at night. A very quiet recording that has been raised and softened, so it is off until you invite it. Not checked by ear.'),
 ('cicadas', 'anchorage.cicadas', 627067, 2, 130, 50, 8500, 'Anchored off a Croatian island, with cicadas', 'A sail boat rolling in long waves at anchor, from a stern cabin: squeaking wood and waves on the stern, with cicadas chirping in the background. Off until you invite it.'),
 ('underway', 'anchorage.underway', 645974, 100, 130, 50, 8500, 'Under way in low wind', 'A sailing trip in low wind, with the sail flopping lazily, waves and creaks. The boat is moving, not at anchor, so it is kept out of the main sequence. Off until you invite it.'),
 ('harbour', 'anchorage.harbour', 804687, 4, 130, 50, 8000, 'A night harbour, squeaking metal and rope', 'A Corsican harbour at night, with squeaking metal springs, ropes tugging and gentle bangs on masts, and water beneath the dock. High-pitched squeaks were softened, but it is the sharpest recording here, so it is off until you invite it.'),
]
def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)
def lufs_of(path):
    r = run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    s = r.stderr[r.stderr.rfind('Summary:'):]
    i = float(re.search(r'I:\s+(-?[0-9.]+) LUFS', s).group(1))
    p = re.search(r'Peak:\s+(-?[0-9.]+) dBFS', s)
    return i, float(p.group(1)) if p else None
def render(name, clip, start, length, hp, lp):
    src = os.path.join(RAW, '%d.mp3' % clip); out = os.path.join(OUT, name + '.mp3'); tmp = tempfile.mkdtemp()
    f1 = os.path.join(tmp, 'a.wav')
    comp = 'acompressor=threshold=0.02:ratio=6:attack=10:release=400:knee=4' if name in FIRM else 'acompressor=threshold=0.06:ratio=3:attack=40:release=500'
    chain = 'highpass=f=%d,lowpass=f=%d,%s' % (hp, lp, comp)
    r = run(['ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-t', str(length), '-i', src, '-ar', '44100', '-ac', '2', '-af', chain, f1])
    if r.returncode: raise SystemExit(r.stderr)
    li, _ = lufs_of(f1); gain = TARGET_LUFS - li
    r = run(['ffmpeg', '-v', 'error', '-y', '-i', f1, '-af', 'volume=%.2fdB,alimiter=limit=0.7:attack=5:release=100:level=disabled' % gain,
             '-c:a', 'libmp3lame', '-b:a', '96k', '-ar', '44100', '-ac', '2', out])
    if r.returncode: raise SystemExit(r.stderr)
    li2, pk = lufs_of(out)
    dur = float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).stdout)
    return dict(f=name + '.mp3', dur=round(dur, 3), bytes=os.path.getsize(out), lufs=round(li2, 1), ch=2), pk, gain
def mmss(s):
    s = int(round(s)); return '%d:%02d' % (s // 60, s % 60)
def credit(clip, sections, extra_change=''):
    c = CLIPS[clip]; lic = c['lic']
    secs = ', '.join('%s to %s' % (mmss(a), mmss(a + b)) for a, b in sections)
    ch = ('Sections of the high-quality preview (%s) joined by long crossfades in the app; a low-cut filter, a gentle high-cut filter to soften whistling, light compression to take the edge off gusts and loudness matched; MP3 at 96 kilobits per second, stereo.' % secs) + extra_change
    d = dict(title=c['title'], author=c.get('credit_author', c['author']), url=c.get('credit_url', c['url']), licence=lic[0], licenceUrl=lic[1], what=c['what'], changes=ch)
    d['pageUrl'] = c['url']
    return d
def main():
    # clip 170550 has loud rigging clatter near its start; choose the steadiest 130 seconds by a simple score
    import numpy as np
    wav = os.path.join(tempfile.mkdtemp(), 'k.wav'); run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(RAW, '170550.mp3'), '-ar', '22050', '-ac', '1', wav])
    import wave
    w = wave.open(wav); d = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768; sr = w.getframerate()
    sec = np.array([20 * np.log10(np.sqrt((d[i*sr:(i+1)*sr] ** 2).mean()) + 1e-9) for i in range(len(d) // sr)])
    best = None
    for s in range(0, len(sec) - 130, 5):
        win = sec[s:s+130]; score = win.std() + max(0, win.max() - np.median(win) - 6)
        if best is None or score < best[0]: best = (score, s)
    k_start = best[1]; print('170550 steadiest 130 s starts at', k_start)
    files = []; used = {}; info = []
    for name, clip, st, ln, hp, lp, lvl in SEQ:
        if st is None: st = k_start
        meta, pk, g = render(name, clip, st, ln, hp, lp); meta['lvl'] = lvl; files.append(meta); used.setdefault(clip, []).append((st, ln)); info.append((name, clip, st, ln, meta['lufs'], pk, round(g, 1)))
        print(name, clip, st, ln, meta['lufs'], 'peak', pk, 'gain', round(g, 1), meta['bytes'])
    xfade = 15
    core_credits = [credit(c, used[c]) for c in dict.fromkeys(x[1] for x in SEQ)]
    seq_len = sum(f['dur'] for f in files) - xfade * len(files)
    layers = []
    layers.append(dict(world='anchorage', key='anchorage.night', name='The Anchorage overnight sequence', type='sequence', files=files,
      about='A sailing boat at anchor in a mild storm, played in a fixed order as one continuous loop of about %d minutes, joined by long crossfades. It starts with calm water and gentle rigging, builds through stronger wind in the rigging, then settles back to calm water, and the last section fades into the first. Real recordings from marinas and moored sailboats; no engine, voices or animals. Use the crossfade slider to change the overlap. Not checked by ear.' % round(seq_len / 60),
      credits=core_credits, xfade=xfade, vol=40))
    layers.append(dict(world='anchorage', key='anchorage.shuffle', name='The Anchorage, shuffled', type='bed', files=[{k: v for k, v in f.items() if k != 'lvl'} for f in files],
      about='The same recordings as the overnight sequence, but played in random sections that crossfade in no fixed order, so the night never repeats exactly. Off until you invite it. Use it instead of the sequence, not with it.',
      credits=core_credits, minLen=40, maxLen=100, xfade=12, vol=40))
    for name, key, clip, st, ln, hp, lp, nm, ab in EXTRA:
        meta, pk, g = render(name, clip, st, ln, hp, lp); print(name, clip, meta['lufs'], 'peak', pk, 'gain', round(g, 1), meta['bytes'])
        layers.append(dict(world='anchorage', key=key, name=nm, type='bed', files=[meta], about=ab, credits=[credit(clip, [(st, ln)])], minLen=25, maxLen=60, xfade=8, vol=30))
    total = sum(f['bytes'] for l in layers if l['key'] != 'anchorage.shuffle' for f in l['files']); nfiles = len(files) + len(EXTRA)
    world = dict(id='anchorage', name='The Anchorage', about='A sailing boat at anchor in a mild storm: wind in the rigging, creaking ropes and water slapping at the hull, with no engine, voices or animals. A fixed overnight sequence that builds and settles, a shuffled version, and four optional extra recordings. Real Creative Commons recordings of about %d minutes in all.' % round(sum(f['dur'] for f in files) / 60), bytes=total, files=nfiles)
    mp = os.path.join(APP, 'manifest.json'); t = open(mp, encoding='utf8').read()
    m = json.loads(t)
    if any(w['id'] == 'anchorage' for w in m['worlds']):
        # idempotent rerun: drop the previous anchorage entries by rebuilding the text from the parsed original parts
        raise SystemExit('anchorage is already in manifest.json; restore it from git before rerunning')
    dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    marker = '],"layers":['
    assert t.count(marker) == 1 and t.rstrip().endswith(']}')
    t = t.replace(marker, ',' + dumps(world) + marker)
    t = t.rstrip()[:-2] + ',' + ','.join(dumps(l) for l in layers) + ']}'
    json.loads(t); open(mp, 'w', encoding='utf8').write(t)
    json.dump(dict(world=world, layers=layers, sequence_seconds=seq_len), open(os.path.join(ROOT, 'tools', 'anchorage-build.json'), 'w'), ensure_ascii=False, indent=1)
    print('sequence loop length %.0f s (%s), world bytes %d' % (seq_len, mmss(seq_len), total))
main()
