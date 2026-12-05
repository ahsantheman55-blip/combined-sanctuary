/* Combined Sanctuary volume bridge.
   Injected first into each copied app so the home screen's two sliders reach it:
   data-cat="lecture" follows Lecture volume, data-cat="nature" follows Nature and meditation volume.
   It scales Web Audio output, spoken utterances and media elements, and changes nothing else. */
(function () {
  'use strict';
  var me = document.currentScript;
  var cat = (me && me.getAttribute('data-cat')) || 'nature';
  var KEY = 'combined.vol.' + cat;
  function level() {
    try { var v = parseFloat(localStorage.getItem(KEY)); return isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; }
    catch (e) { return 1; }
  }
  var cur = level();
  window.__combinedVolume = { cat: cat, get: function () { return cur; }, masters: function () { return masters.map(function (m) { return m.g.gain.value; }); } };

  /* Web Audio: anything connected straight to a live context's destination goes through one master gain. */
  var masters = [];
  var AN = window.AudioNode, ADN = window.AudioDestinationNode, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (AN && ADN) {
    var oc = AN.prototype.connect, od = AN.prototype.disconnect;
    var masterFor = function (ctx) {
      for (var i = 0; i < masters.length; i++) if (masters[i].ctx === ctx) return masters[i].g;
      var g = ctx.createGain(); g.gain.value = cur; oc.call(g, ctx.destination);
      masters.push({ ctx: ctx, g: g }); return g;
    };
    var live = function (d) { return d instanceof ADN && !(OAC && d.context instanceof OAC); };
    AN.prototype.connect = function (dest) {
      if (dest && live(dest)) { var a = Array.prototype.slice.call(arguments); a[0] = masterFor(dest.context); return oc.apply(this, a); }
      return oc.apply(this, arguments);
    };
    AN.prototype.disconnect = function (dest) {
      if (dest && live(dest)) { var a = Array.prototype.slice.call(arguments); a[0] = masterFor(dest.context); return od.apply(this, a); }
      return od.apply(this, arguments);
    };
  }

  /* Speech: scale each utterance's own volume. */
  if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
    var ss = window.speechSynthesis, speak = ss.speak.bind(ss);
    ss.speak = function (u) {
      try { if (u.__cvBase === undefined) u.__cvBase = (typeof u.volume === 'number' && u.volume >= 0) ? u.volume : 1; u.volume = Math.min(1, u.__cvBase * cur); } catch (e) {}
      return speak(u);
    };
  }

  /* Media elements: the app's own volume is kept and multiplied (iOS ignores element volume; Web Audio paths still follow). */
  var HME = window.HTMLMediaElement, base = new WeakMap();
  if (HME) {
    var desc = Object.getOwnPropertyDescriptor(HME.prototype, 'volume');
    if (desc && desc.set) {
      Object.defineProperty(HME.prototype, 'volume', {
        configurable: true, enumerable: desc.enumerable,
        get: function () { return base.has(this) ? base.get(this) : desc.get.call(this); },
        set: function (v) { base.set(this, v); try { desc.set.call(this, Math.min(1, Math.max(0, v * cur))); } catch (e) {} }
      });
      var applyMedia = function (el) { var b = base.has(el) ? base.get(el) : 1; base.set(el, b); try { desc.set.call(el, Math.min(1, b * cur)); } catch (e) {} };
      document.addEventListener('play', function (e) { if (e.target instanceof HME) applyMedia(e.target); }, true);
      window.__combinedVolume.media = function () { document.querySelectorAll('audio,video').forEach(applyMedia); };
    }
  }

  function apply(v) {
    cur = v;
    masters.forEach(function (m) { try { m.g.gain.setTargetAtTime(v, m.ctx.currentTime, 0.05); } catch (e) { m.g.gain.value = v; } });
    if (window.__combinedVolume.media) window.__combinedVolume.media();
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(level()); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'combined-volume') return;
    if (e.data.cat === cat) apply(Math.min(1, Math.max(0, +e.data.value || 0)));
  });
})();
