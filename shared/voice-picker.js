/* Pick Apple's British Daniel for speechSynthesis. No fallback to any other voice. */
(function (root) {
  'use strict';
  var DANIEL_MISSING = 'Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it.';

  function isDanielGB(v) {
    return /daniel/i.test((v && v.name) || '') && /^en[-_]GB/i.test((v && v.lang) || '');
  }
  function isEnhancedDaniel(v) {
    return /enhanced|premium/i.test(String((v && v.voiceURI) || '') + ' ' + String((v && v.name) || ''));
  }
  function pickDanielVoice(voices) {
    var list = Array.prototype.slice.call(voices || []).filter(isDanielGB);
    if (!list.length) return null;
    var rich = list.filter(isEnhancedDaniel);
    return rich[0] || list[0];
  }

  function setDanielAlert(el, missing) {
    if (!el) return;
    el.textContent = missing ? DANIEL_MISSING : '';
  }

  function whenDanielReady(synth, done) {
    var finished = false, timers = [];
    function voices() {
      try { return (synth && synth.getVoices && synth.getVoices()) || []; } catch (e) { return []; }
    }
    function cleanup() {
      timers.forEach(clearTimeout);
      try { if (synth && synth.removeEventListener) synth.removeEventListener('voiceschanged', check); } catch (e) {}
    }
    function finish(v) {
      if (finished) return;
      finished = true;
      cleanup();
      done(v || null);
    }
    function check() {
      if (finished) return;
      var v = pickDanielVoice(voices());
      if (v) finish(v);
    }
    check();
    if (finished) return;
    try {
      if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', check);
      else if (synth) synth.onvoiceschanged = check;
    } catch (e) {}
    [250, 600, 1200].forEach(function (ms) { timers.push(setTimeout(check, ms)); });
    timers.push(setTimeout(function () { finish(pickDanielVoice(voices())); }, 1500));
  }

  root.pickDanielVoice = pickDanielVoice;
  root.whenDanielReady = whenDanielReady;
  root.DANIEL_MISSING = DANIEL_MISSING;
  root.setDanielAlert = setDanielAlert;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { pickDanielVoice: pickDanielVoice, whenDanielReady: whenDanielReady, DANIEL_MISSING: DANIEL_MISSING, setDanielAlert: setDanielAlert };
  }
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
