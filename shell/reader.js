/* Long Passage and Fun listening modes (Sound Sanctuary rebuild brief, listening-modes section).
   Text is read word for word from the original lecture files; bites are cut only at sentence ends. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'combined.reader.v1';
  var S = Object.assign({ series: 'maths', lecture: 0, sentence: 0, mode: 'long', rate: 1, auto: true, across: false,
    stopEnd: false, sleep: 0, bed: '', soft: false, bite: 12, gap: 2, jingle: 20, play: 30, keep: false, shuffleAll: false },
    (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  var index = [], cache = {}, cur = null;      // cur = {series, lecture, sentences:[{t,b}], bites:[[s,e]]}
  var playing = false, paused = false, token = 0, sleepAt = 0, sleepTimer = null, gapTimer = null, active = false;
  var biteNo = 0;
  var vol = function (c) { return window.CombinedVolume ? window.CombinedVolume.get(c) : 0.8; };
  function status(msg) { $('r-status').textContent = msg; }

  /* ---- Text ---- */
  var ABBR = /\b(Mr|Mrs|Ms|Dr|St|Prof|Sr|Jr|Mt|vs|etc|e\.g|i\.e|c|ca|cf|No|Vol|pp|ch|fig)\.$/i;
  function splitSentences(text) {
    var held = [];
    var masked = String(text).replace(/https?:\/\/[^\s]+/gi, function (m) { held.push(m); return '\u241f' + (held.length - 1) + '\u241f'; })
      .replace(/\d+\.\d+/g, function (m) { held.push(m); return '\u241f' + (held.length - 1) + '\u241f'; });
    var parts = masked.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g) || [masked], out = [], buf = '';
    parts.forEach(function (p) {
      buf += p;
      var t = buf.trim();
      if (ABBR.test(t) || /\b[A-Z]\.$/.test(t)) return;         // Dr. Smith, J. S. Bach
      if (t) out.push(t); buf = '';
    });
    if (buf.trim()) out.push(buf.trim());
    var merged = [];
    out.forEach(function (s) { if (merged.length && /^[a-z0-9,;:)]/.test(s)) merged[merged.length - 1] += ' ' + s; else merged.push(s); });
    return merged.map(function (s) { return s.replace(/\u241f(\d+)\u241f/g, function (_, i) { return held[Number(i)]; }); });
  }
  var FOLLOW = /^(however|but|except|yet|nevertheless|nonetheless|although|though|still|instead|otherwise|conversely|even so|on the other hand|and so|so|thus|therefore|hence|whereas)\b/i;
  function words(s) { return (s.match(/\S+/g) || []).length; }
  function secs(s, rate) { return words(s) / (2.6 * (rate || 1)) + 0.25; }   // about 156 words a minute at speed 1
  function cutBites(sents, target, rate) {
    var bites = [], i = 0;
    while (i < sents.length) {
      var start = i, dur = secs(sents[i].t, rate); i++;
      while (i < sents.length) {
        var d = secs(sents[i].t, rate), follow = FOLLOW.test(sents[i].t);
        if (follow) { dur += d; i++; continue; }                       // never start a bite on however, but, except...
        if (dur + d <= target || (dur < target && Math.abs(dur + d - target) < Math.abs(dur - target) && dur + d <= 15)) { dur += d; i++; continue; }
        break;
      }
      bites.push([start, i, dur]);
    }
    return bites;
  }
  window.CombinedReaderText = { splitSentences: splitSentences, cutBites: cutBites, secs: secs, FOLLOW: FOLLOW };

  function loadSeries(id) {
    if (cache[id]) return Promise.resolve(cache[id]);
    return fetch('data/lectures/' + id + '.json').then(function (r) { return r.json(); }).then(function (d) { cache[id] = d; return d; });
  }
  function prepare() {
    return loadSeries(S.series).then(function (d) {
      if (S.lecture >= d.lectures.length) S.lecture = 0;
      var L = d.lectures[S.lecture], sents = [];
      L.blocks.forEach(function (b, bi) { splitSentences(b.t).forEach(function (t) { sents.push({ t: t, b: bi }); }); });
      cur = { series: S.series, name: d.name, lecture: S.lecture, title: L.title, L: L, sentences: sents, bites: cutBites(sents, S.bite, S.rate) };
      if (S.sentence > sents.length) S.sentence = sents.length;   // a saved place past the end counts as the end of the lecture
      renderText(); return cur;
    });
  }
  function renderText() {
    var box = $('r-text'); box.textContent = '';
    var h = document.createElement('h4'); h.textContent = cur.name + ': ' + cur.title; box.appendChild(h);
    var lastH = null;
    cur.L.blocks.forEach(function (b) {
      if (b.h && b.h !== lastH) { var hh = document.createElement('h5'); hh.textContent = b.h; box.appendChild(hh); lastH = b.h; }
      var p = document.createElement('p'); p.textContent = b.t; box.appendChild(p);
    });
  }
  function fillSeries() {
    var sel = $('r-series'); sel.textContent = '';
    index.forEach(function (s) { var o = new Option(s.name + ', ' + s.count + ' lectures', s.id); sel.appendChild(o); });
    sel.value = S.series;
  }
  function fillLectures() {
    var s = index.filter(function (x) { return x.id === S.series; })[0], sel = $('r-lecture'); sel.textContent = '';
    if (!s) return;
    s.titles.forEach(function (t, i) { sel.appendChild(new Option((i + 1) + '. ' + t, String(i))); });
    sel.value = String(S.lecture);
  }

  /* ---- Audio: bed and jingle (Web Audio, so the volume works on iPhone) ---- */
  var ctx = null, bedGain = null, bedSrc = null, bedFor = '', bedBuffers = {}, BEDINFO = null;
  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); bedGain = ctx.createGain(); bedGain.gain.value = 0; bedGain.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function bedLevel() { return vol('nature') * 0.9; }
  function startBed() {
    if (!S.bed || !ac()) return Promise.resolve();
    if (bedSrc && bedFor === S.bed) { bedGain.gain.setTargetAtTime(bedLevel(), ctx.currentTime, 0.6); return Promise.resolve(); }
    stopBed(true);
    var name = S.bed;
    var info = BEDINFO ? Promise.resolve(BEDINFO) : fetch('apps/education-by-ear/snd/sounds.json').then(function (r) { return r.json(); }).then(function (j) { BEDINFO = j.beds || {}; return BEDINFO; });
    return info.then(function (beds) {
      var b = beds[name] || { file: name + '.mp3' };
      var got = bedBuffers[name] ? Promise.resolve(bedBuffers[name]) :
        fetch('apps/education-by-ear/snd/' + b.file).then(function (r) { return r.arrayBuffer(); })
          .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
          .then(function (buf) { bedBuffers[name] = buf; return buf; });
      return got.then(function (buf) {
        if (S.bed !== name) return;
        var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        if (b.ls != null && b.le != null && b.le <= buf.duration) { src.loopStart = b.ls; src.loopEnd = b.le; }
        src.connect(bedGain); src.start(); bedSrc = src; bedFor = name;
        bedGain.gain.cancelScheduledValues(ctx.currentTime); bedGain.gain.setValueAtTime(0, ctx.currentTime);
        bedGain.gain.setTargetAtTime(bedLevel(), ctx.currentTime, 0.8);
      });
    }).catch(function () { status('The ambient bed could not load.'); });
  }
  function stopBed(now) {
    if (!bedSrc) return;
    var s = bedSrc; bedSrc = null; bedFor = '';
    if (now) { try { s.stop(); } catch (e) {} return; }
    bedGain.gain.setTargetAtTime(0, ctx.currentTime, 1.2); setTimeout(function () { try { s.stop(); } catch (e) {} }, 5000);
  }
  function softDip() {
    if (!S.soft || !bedSrc) return;
    var t = ctx.currentTime, g = bedGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(bedLevel() * 0.35, t + 1.2); g.linearRampToValueAtTime(bedLevel(), t + 3.5);
  }
  function jingle() {
    var v = S.jingle / 100; if (v <= 0 || !ac()) return 0;
    var t = ctx.currentTime + 0.05, notes = [784, 988, 1175];
    notes.forEach(function (f, i) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.12); g.gain.linearRampToValueAtTime(0.25 * v, t + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.5);
      o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.55);
    });
    return 800;
  }

  /* ---- Speech ---- */
  var voice = null;
  var MISSING = window.DANIEL_MISSING || 'Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it.';
  function voicesNow() { try { return (window.speechSynthesis && speechSynthesis.getVoices()) || []; } catch (e) { return []; } }
  function pickVoice() {
    var pick = window.pickDanielVoice;
    voice = pick ? pick(voicesNow()) : voicesNow().filter(function (v) { return /daniel/i.test(v.name || '') && /^en[-_]GB/i.test(v.lang || ''); })[0] || null;
    return voice;
  }
  function showMissing() { var el = $('r-voiceAlert'); if (window.setDanielAlert) window.setDanielAlert(el, true); else if (el) el.textContent = MISSING; status(MISSING); }
  function hideMissing() { var el = $('r-voiceAlert'); if (window.setDanielAlert) window.setDanielAlert(el, false); else if (el) el.textContent = ''; }
  function waitForDaniel(done) {
    var w = window.whenDanielReady;
    if (w) { w(window.speechSynthesis, function (v) { voice = v || null; if (v) hideMissing(); else showMissing(); done(!!v); }); return; }
    pickVoice(); if (voice) { hideMissing(); done(true); } else { showMissing(); done(false); }
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, my, done) {
    if (!window.speechSynthesis) { status('This browser has no speech.'); return; }
    var v = pickVoice();
    if (!v) { showMissing(); return; }
    hideMissing();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = v.lang || 'en-GB'; try { u.voice = v; } catch (e) {}
    u.rate = S.rate; u.volume = Math.min(1, vol('lecture'));
    var fired = false, fin = function () { if (fired || my !== token) return; fired = true; clearTimeout(wd); done(); };
    u.onend = fin; u.onerror = function (e) { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; fin(); };
    var wd = setTimeout(fin, secs(text, S.rate) * 3000 + 8000);   // safety if Safari drops onend
    speechSynthesis.speak(u);
  }

  /* ---- Long Passage ---- */
  function sleepDue() { return sleepAt && Date.now() >= sleepAt; }
  function stepLong(my) {
    if (my !== token || !playing || paused) return;
    if (sleepDue()) { finish('Sleep timer: stopped after the sentence. Your place is saved.'); return; }
    if (S.sentence >= cur.sentences.length) { endOfLecture(my); return; }
    say(cur.sentences[S.sentence].t, my, function () { S.sentence++; save(); stepLong(my); });
  }
  function endOfLecture(my) {
    if (S.stopEnd) { S.stopEnd = false; $('r-stopend').checked = false; S.sentence = 0; advanceIndex(1, S.across); save(); finish('End of the lecture. Stopped as asked.'); return; }
    if (!S.auto) { S.sentence = 0; advanceIndex(1, S.across); save(); finish('End of the lecture.'); return; }
    if (!advanceIndex(1, S.across)) { finish('End of the series.'); return; }
    S.sentence = 0; save(); softDip();
    prepare().then(function () { fillLectures(); setTimeout(function () { stepLong(my); }, S.soft ? 2500 : 1200); });
  }
  function advanceIndex(dir, allowAcross) {
    var si = index.findIndex(function (x) { return x.id === S.series; }), s = index[si], n = S.lecture + dir;
    if (n >= 0 && n < s.count) { S.lecture = n; return true; }
    if (dir > 0 && allowAcross && si + 1 < index.length) { S.series = index[si + 1].id; S.lecture = 0; fillSeries(); return true; }
    return false;
  }

  /* ---- Fun mode ---- */
  var LEADS = ['Did you know?', "Here's a short piece.", 'A small one for you.', 'From the lecture.'];
  function biteAt(sentence) { for (var i = 0; i < cur.bites.length; i++) if (sentence < cur.bites[i][1]) return i; return cur.bites.length - 1; }
  function playBite(my) {
    if (my !== token || !playing || paused) return;
    clearTimeout(gapTimer);
    if (sleepDue()) { finish('Sleep timer: stopped. Your place is saved.'); return; }
    var b = cur.bites[biteNo]; if (!b) { finish('End of the lecture in Fun mode. Choose Next lecture, Shuffle bites or Full passage.'); return; }
    S.sentence = b[0]; save();
    var k = b[0];
    var lead = Math.random() * 100 < S.play ? LEADS[Math.floor(Math.random() * LEADS.length)] : null;
    var next = function () {
      if (my !== token || !playing || paused) return;
      if (k >= b[1]) { afterBite(my); return; }
      say(cur.sentences[k].t, my, function () { k++; next(); });
    };
    if (lead) say(lead, my, next); else next();
  }
  function afterBite(my) {
    var wait = S.gap * 1000, jl = 0;
    if (Math.random() * 100 < S.play) jl = jingle();
    status('Bite ' + (biteNo + 1) + ' of ' + cur.bites.length + ' done.' + (S.keep ? '' : ' Next bite, Repeat bite or Full passage.'));
    gapTimer = setTimeout(function () {
      if (my !== token) return;
      if (S.keep) { biteNo++; playBite(my); } else { playing = false; }
    }, Math.max(wait, jl));
  }

  /* ---- Controls ---- */
  function finish(msg) { token++; playing = false; paused = false; clearTimeout(gapTimer); if (window.speechSynthesis) speechSynthesis.cancel(); stopBed(false); clearSleep(); save(); status(msg); setActive(false); }
  function setActive(on) { active = on; if (window.CombinedShell && window.CombinedShell.renderOpen) window.CombinedShell.renderOpen(); }
  function clearSleep() { sleepAt = 0; clearTimeout(sleepTimer); }
  function armSleep() { clearSleep(); if (S.sleep > 0) sleepAt = Date.now() + S.sleep * 60000; }
  function start(fromBite) {
    var closed = window.CombinedShell && window.CombinedShell.closeLectureApp();
    token++; var my = token; clearTimeout(gapTimer);
    if (window.speechSynthesis) speechSynthesis.cancel();
    waitForDaniel(function (ok) {
      if (my !== token) return;
      if (!ok) { playing = false; paused = false; setActive(false); return; }
      playing = true; paused = false; ac(); setActive(true);
      if (!sleepAt) armSleep();
      prepare().then(function () {
        if (my !== token) return;
        startBed();
        var pre = closed ? 'Closed ' + closed + ' so two voices do not overlap. ' : '';
        if (S.mode === 'long') { status(pre + 'Long Passage: ' + cur.title + '.'); stepLong(my); }
        else { if (!fromBite) biteNo = biteAt(S.sentence); status(pre + 'Fun mode: ' + cur.title + ', bite ' + (biteNo + 1) + ' of ' + cur.bites.length + '.'); playBite(my); }
      });
    });
  }
  function where() {
    var go = function () {
      var b = cur.sentences[S.sentence] ? cur.sentences[S.sentence].b + 1 : 1;
      var msg = cur.name + '. Lecture ' + (S.lecture + 1) + ', ' + cur.title + '. Paragraph ' + b + ' of ' + cur.L.blocks.length + '. ' + (S.mode === 'long' ? 'Long Passage.' : 'Fun mode, bite ' + (biteAt(S.sentence) + 1) + ' of ' + cur.bites.length + '.');
      status(msg);
    };
    if (cur && cur.series === S.series && cur.lecture === S.lecture) go(); else prepare().then(go);
  }
  window.CombinedReader = {
    selectSeries: function (id) {
      if (!index.some(function (x) { return x.id === id; })) return false;
      if (S.series !== id) { S.series = id; S.lecture = 0; S.sentence = 0; save(); fillSeries(); fillLectures(); prepare(); }
      return true;
    },
    isActive: function () { return active; },
    stopForOtherVoice: function (name) { if (active) finish('Reading stopped because ' + name + ' opened. Your place is saved.'); },
    state: function () { return JSON.parse(JSON.stringify(S)); },
    bites: function () { return cur ? cur.bites.map(function (b) { return cur.sentences.slice(b[0], b[1]).map(function (s) { return s.t; }).join(' '); }) : []; },
    bedLevel: function () { return bedGain ? bedGain.gain.value : 0; }, bedPlaying: function () { return !!bedSrc; }
  };

  function bindRange(id, key, fmt, after) {
    var el = $(id), out = $(id + '-out');
    var show = function () { var t = fmt(+el.value); out.textContent = t; out.value = t; el.setAttribute('aria-valuetext', t); };
    el.value = S[key]; show();
    el.addEventListener('input', function () { S[key] = +el.value; show(); save(); if (after) after(); });
  }
  function bindCheck(id, key) { var el = $(id); el.checked = !!S[key]; el.addEventListener('change', function () { S[key] = el.checked; save(); }); }
  function init() {
    if (window.CombinedVolume) window.CombinedVolume.listeners.push(function (c) { if (c === 'nature' && bedSrc) bedGain.gain.setTargetAtTime(bedLevel(), ctx.currentTime, 0.1); });
    bindRange('r-sleep', 'sleep', function (v) { return v ? v + ' minutes' : 'off'; }, function () { if (playing) armSleep(); });
    bindRange('r-bite', 'bite', function (v) { return v + ' seconds'; }, function () { if (cur) cur.bites = cutBites(cur.sentences, S.bite, S.rate); });
    bindRange('r-gap', 'gap', function (v) { return v + ' seconds'; });
    bindRange('r-jingle', 'jingle', function (v) { return v ? v + ' percent' : 'silent'; });
    bindRange('r-play-amt', 'play', function (v) { return v + ' percent'; });
    bindRange('r-rate', 'rate', function (v) { return (+v.toFixed(2)) + ' times'; }, function () { if (cur) cur.bites = cutBites(cur.sentences, S.bite, S.rate); });
    bindCheck('r-auto', 'auto'); bindCheck('r-across', 'across'); bindCheck('r-stopend', 'stopEnd'); bindCheck('r-soft', 'soft');
    bindCheck('r-keep', 'keep'); bindCheck('r-shuffleall', 'shuffleAll');
    var bed = $('r-bed'); bed.value = S.bed;
    bed.addEventListener('change', function () { S.bed = bed.value; save(); if (playing) { if (S.bed) startBed(); else stopBed(false); } });
    document.querySelectorAll('input[name=r-mode]').forEach(function (r) {
      r.checked = r.value === S.mode;
      r.addEventListener('change', function () { if (!r.checked) return; S.mode = r.value; save(); if (playing) start(); });
    });
    $('r-series').addEventListener('change', function () { S.series = this.value; S.lecture = 0; S.sentence = 0; save(); fillLectures(); prepare(); if (location.hash.indexOf('#reader') === 0 && location.hash !== '#reader/' + S.series) location.hash = 'reader/' + S.series; if (playing) start(); });
    $('r-lecture').addEventListener('change', function () { S.lecture = +this.value; S.sentence = 0; save(); prepare(); if (playing) start(); });
    $('r-play').addEventListener('click', function () {
      if (paused && playing) { paused = false; status('Resumed.'); token++; var my = token; if (S.mode === 'long') stepLong(my); else playBite(my); return; }
      start();
    });
    $('r-pause').addEventListener('click', function () { if (!playing) return; paused = true; token++; clearTimeout(gapTimer); if (window.speechSynthesis) speechSynthesis.cancel(); save(); status(S.mode === 'long' ? 'Paused. Play carries on from the same sentence.' : 'Paused. Play starts this bite again.'); });
    $('r-stop').addEventListener('click', function () { finish('Stopped. Your place is saved.'); });
    $('r-where').addEventListener('click', where);
    $('r-next').addEventListener('click', function () { if (advanceIndex(1, true)) { S.sentence = 0; save(); fillLectures(); if (playing) start(); else prepare().then(function () { status('Lecture ' + (S.lecture + 1) + ': ' + cur.title + '.'); }); } });
    $('r-prev').addEventListener('click', function () { if (S.lecture > 0) { S.lecture--; S.sentence = 0; save(); fillLectures(); if (playing) start(); else prepare().then(function () { status('Lecture ' + (S.lecture + 1) + ': ' + cur.title + '.'); }); } });
    $('r-nextbite').addEventListener('click', function () { setMode('fun'); var go = function () { biteNo = Math.min(cur.bites.length - 1, biteAt(S.sentence) + (playing || S.sentence > 0 ? 1 : 0)); S.sentence = cur.bites[biteNo][0]; start(true); }; cur ? go() : prepare().then(go); });
    $('r-repeat').addEventListener('click', function () { setMode('fun'); var go = function () { biteNo = biteAt(S.sentence); S.sentence = cur.bites[biteNo][0]; start(true); }; cur ? go() : prepare().then(go); });
    $('r-full').addEventListener('click', function () { var go = function () { var b = cur.bites[biteAt(S.sentence)]; S.sentence = b ? b[0] : 0; setMode('long'); start(); }; cur ? go() : prepare().then(go); });
    $('r-shuffle').addEventListener('click', function () {
      var pool = S.shuffleAll ? index : index.filter(function (x) { return x.id === S.series; });
      var s = pool[Math.floor(Math.random() * pool.length)];
      S.series = s.id; S.lecture = Math.floor(Math.random() * s.count); S.sentence = 0; setMode('fun'); fillSeries(); fillLectures();
      prepare().then(function () { biteNo = Math.floor(Math.random() * cur.bites.length); S.sentence = cur.bites[biteNo][0]; start(true); });
    });
    fetch('data/lectures/index.json').then(function (r) { return r.json(); }).then(function (ix) {
      index = ix;
      var h = decodeURIComponent((location.hash||'').slice(1));
      if (h.indexOf('reader/') === 0 && index.some(function (x) { return x.id === h.slice(7); }) && S.series !== h.slice(7)) { S.series = h.slice(7); S.lecture = 0; S.sentence = 0; save(); }
      if (!index.some(function (x) { return x.id === S.series; })) S.series = index[0].id;
      fillSeries(); fillLectures(); prepare();
    });
  }
  function setMode(m) { S.mode = m; save(); document.querySelectorAll('input[name=r-mode]').forEach(function (r) { r.checked = r.value === m; }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
