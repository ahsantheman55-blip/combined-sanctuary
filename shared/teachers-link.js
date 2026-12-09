/* Linking and tuning rules for the Imaginative Teachers. Shared by apps/ultimate-sanctuary/teachers.js and tools/validate-teachers.mjs.
   - Bridges: each piece has meta.opens and meta.closes (one of SUBJECTS). The next piece opens in the subject the last one closed in,
     else an adjacent subject, else anything, taken in shuffle-bag order. History is the main anchor subject.
   - Interludes: wise-things, cross-commentary and contest (Philosophers versus Historians) pieces come every 4 to 6 core pieces;
     the two halves of a contest round (same meta.round) play back to back. Philosophy is the second spine after history.
   - Tuning: one weight per discipline (0 to 100, 50 is neutral) and an abstract-to-empirical axis (-100 empirical to +100 abstract,
     0 neutral). All neutral means Automatic mode. Each piece has meta.abstract from 0 (empirical) to 1 (abstract).
   - Floor: whatever the tuning, at least 25 percent of a session's listening time comes from the other side of the
     abstract-to-empirical axis (pieces with abstract >= 0.5 count as abstract). */
(function (root) {
  'use strict';
  var SUBJECTS = ['history', 'philosophy', 'law', 'mathematics', 'literature', 'science', 'engineering', 'economics'];
  var NAMES = { history: 'history', philosophy: 'philosophy', law: 'law', mathematics: 'mathematics', literature: 'English literature', science: 'the sciences', engineering: 'inventions and engineering', economics: 'economic and material history' };
  var ADJ = {
    history: ['law', 'literature', 'economics', 'philosophy'],
    philosophy: ['history', 'mathematics', 'law', 'literature', 'science'],
    law: ['history', 'philosophy', 'economics', 'mathematics'],
    mathematics: ['history', 'philosophy', 'science', 'engineering', 'law'],
    literature: ['history', 'philosophy', 'law'],
    science: ['history', 'mathematics', 'engineering', 'philosophy'],
    engineering: ['history', 'science', 'economics', 'mathematics'],
    economics: ['history', 'law', 'engineering']
  };
  var FLOOR = 0.25;
  function isInterlude(p) { return p.meta.thread === 'wise-things' || p.meta.thread === 'cross-commentary' || p.meta.thread === 'contest'; }
  function lenClass(s) { return s <= 90 ? 'short' : s <= 210 ? 'medium' : 'long'; }
  function side(p) { return p.meta.abstract >= 0.5 ? 'abstract' : 'empirical'; }
  function neutral(tune) {
    if (!tune) return true;
    if (Math.abs(tune.axis || 0) > 2) return false;
    var w = tune.weights || {};
    return SUBJECTS.every(function (s) { return w[s] == null || Math.abs(w[s] - 50) <= 2; });
  }
  function affinity(p, tune) {
    if (neutral(tune)) return 1;
    var w = tune.weights || {}, d = p.meta.disciplines || [p.meta.opens], tot = 0, norm = 0;
    for (var i = 0; i < d.length; i++) { var k = 1 / (i + 1); tot += k * ((w[d[i]] == null ? 50 : w[d[i]]) / 50); norm += k; }
    var a = norm ? tot / norm : 1;
    var axis = (tune.axis || 0) / 100;
    var lean = 1 + axis * (p.meta.abstract - 0.5) * 2;
    return Math.max(0.02, a * a) * Math.max(0.05, lean);
  }
  function pickNext(bag, byId, state, opts) {
    opts = opts || {};
    var look = opts.look || 60, rate = opts.rate || 1, left = opts.left == null ? Infinity : opts.left, tune = opts.tune;
    /* Philosophers versus Historians: the other half of a contest round plays straight after the first. */
    if (state.lastRound) {
      for (var r0 = 0; r0 < bag.length; r0++) { var pr = byId[bag[r0]]; if (pr && pr.meta.round === state.lastRound && pr.meta.id !== state.lastId && pr.meta.seconds / rate <= left + 20) return { id: pr.meta.id, match: 'pair' }; }
    }
    var wantInterlude = state.sinceInterlude >= (state.gapTarget || 5);
    var fits = function (p) { return p.meta.seconds / rate <= left + 20 && (!opts.force || side(p) === opts.force); };
    /* An interlude slot opens after 4 to 6 core pieces and must be filled by an interlude piece. Between slots any piece may
       play (interlude pieces are a third of the library, so they also appear in the main flow, at a lower weight). */
    var tiers = wantInterlude ? [isInterlude, function () { return true; }] : [function () { return true; }];
    var want = state.prevClose || 'history';
    var adj = ADJ[want] || [];
    var tuned = !neutral(tune);
    for (var t = 0; t < tiers.length; t++) {
      var pool = [];
      for (var i = 0; i < bag.length && pool.length < look; i++) { var p = byId[bag[i]]; if (p && tiers[t](p) && fits(p)) pool.push(p); }
      if (!pool.length) continue;
      var best = null, bestScore = -1;
      for (var j = 0; j < pool.length; j++) {
        var q = pool[j], m = q.meta.opens === want ? 3 : adj.indexOf(q.meta.opens) >= 0 ? (q.meta.opens === 'history' ? 1.8 : 1.6) : 1;
        var score = m * (tuned ? affinity(q, tune) : 1) * (1 - j / (pool.length * 4)) * (!wantInterlude && isInterlude(q) ? 0.55 : 1);
        if (opts.balance && state.prevLen && lenClass(q.meta.seconds) !== state.prevLen) score *= 1.15;
        if (score > bestScore) { bestScore = score; best = q; }
      }
      var match = !state.prevClose ? 'start' : best.meta.opens === want ? 'exact' : adj.indexOf(best.meta.opens) >= 0 ? 'adjacent' : 'any';
      return { id: best.meta.id, match: match };
    }
    return null;
  }
  function advance(state, p, rnd) {
    var pairDone = state.lastRound && p.meta.round === state.lastRound;
    state.prevClose = p.meta.closes; state.prevLen = lenClass(p.meta.seconds);
    state.lastRound = p.meta.round && !pairDone ? p.meta.round : null; state.lastId = p.meta.id;
    if (pairDone) return state;
    if (isInterlude(p)) { state.sinceInterlude = 0; state.gapTarget = 4 + Math.floor((rnd || Math.random)() * 3); }
    else state.sinceInterlude = (state.sinceInterlude || 0) + 1;
    return state;
  }
  function plan(bag, all, byId, state0, opts) {
    var st = {}; for (var k in (state0 || {})) st[k] = state0[k];
    if (st.sinceInterlude == null) st.sinceInterlude = 0; if (!st.gapTarget) st.gapTarget = 5;
    var rate = opts.rate || 1, gap = opts.gap || 0, target = opts.target, left = target;
    var queue = bag.slice(), used = {}, out = [], time = { abstract: 0, empirical: 0 }, guard = 0;
    while (left > 25 && guard++ < 600) {
      if (!queue.length) { queue = (opts.shuffle || function (a) { return a; })(all.map(function (p) { return p.meta.id; }).filter(function (id) { return !used[id]; })); if (!queue.length) break; }
      var spent = time.abstract + time.empirical;
      var minor = time.abstract <= time.empirical ? 'abstract' : 'empirical';
      var need = FLOOR * target - time[minor];
      var force = null;
      if (spent > 0 && (time[minor] < FLOOR * spent || (need > 0 && left - 60 < need * 1.6))) force = minor;
      var pk = pickNext(queue, byId, st, { left: left, rate: rate, balance: opts.balance, tune: opts.tune, force: force });
      if (!pk && force) pk = pickNext(queue, byId, st, { left: left, rate: rate, balance: opts.balance, tune: opts.tune });
      if (!pk) break;
      var p = byId[pk.id]; queue.splice(queue.indexOf(pk.id), 1); used[pk.id] = 1;
      out.push({ p: p, match: pk.match }); var d = p.meta.seconds / rate; time[side(p)] += d; left -= d + gap; advance(st, p);
    }
    function share() { var s = time.abstract + time.empirical; return s ? Math.min(time.abstract, time.empirical) / s : 1; }
    while (out.length > 2 && share() < FLOOR) {
      var maj = time.abstract > time.empirical ? 'abstract' : 'empirical', idx = -1;
      for (var x = out.length - 1; x >= 0; x--) if (side(out[x].p) === maj) { idx = x; break; }
      if (idx < 0) break; time[maj] -= out[idx].p.meta.seconds / rate; out.splice(idx, 1);
    }
    var disc = {}; out.forEach(function (o) { var ds = o.p.meta.disciplines || [o.p.meta.opens]; var d = o.p.meta.seconds / rate; ds.forEach(function (s, i) { disc[s] = (disc[s] || 0) + d / (i + 1); }); });
    var dt = 0; for (var s2 in disc) dt += disc[s2];
    var shares = { abstract: 0, empirical: 0, disciplines: {} };
    var tt = time.abstract + time.empirical; if (tt) { shares.abstract = time.abstract / tt; shares.empirical = time.empirical / tt; }
    for (var s3 in disc) shares.disciplines[s3] = dt ? disc[s3] / dt : 0;
    return { pieces: out, shares: shares, seconds: tt };
  }
  function describe(shares, tune) {
    var list = Object.keys(shares.disciplines).map(function (k) { return [k, shares.disciplines[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var top = list.slice(0, 2), pct = Math.round(top.reduce(function (a, c) { return a + c[1]; }, 0) * 100);
    var names = top.map(function (t) { return NAMES[t[0]] || t[0]; }).join(' and ');
    var mode = neutral(tune) ? 'Automatic mode, everything shuffled. ' : 'Tuned mode. ';
    return mode + 'About ' + pct + ' percent ' + names + ', ' + Math.round(shares.abstract * 100) + ' percent abstract and ' + Math.round(shares.empirical * 100) + ' percent empirical.';
  }
  var api = { SUBJECTS: SUBJECTS, NAMES: NAMES, ADJ: ADJ, FLOOR: FLOOR, pickNext: pickNext, advance: advance, plan: plan, describe: describe, isInterlude: isInterlude, lenClass: lenClass, side: side, neutral: neutral, affinity: affinity };
  root.TeachersLink = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
