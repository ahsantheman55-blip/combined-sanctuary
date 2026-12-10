/* Combined Sanctuary home shell: views, app frames and the two volume sliders. */
(function () {
  'use strict';
  var APPS = window.COMBINED_APPS, byId = {};
  APPS.forEach(function (a) { byId[a.id] = a; });
  var $ = function (id) { return document.getElementById(id); };
  var VIEWS = ['home', 'sanctuary', 'lectures', 'crease', 'reader', 'app'];
  var TITLES = { home: 'Home', sanctuary: 'Sanctuary', lectures: 'Lectures', crease: 'Crease by Ear', reader: 'Long Passage and Fun' };

  /* ---- Volume sliders ---- */
  var VOL = { lecture: 'combined.vol.lecture', nature: 'combined.vol.nature' };
  var DEF = { lecture: 1, nature: 1 };
  function getVol(cat) { var v = parseFloat(localStorage.getItem(VOL[cat])); return isFinite(v) ? v : DEF[cat]; }
  window.CombinedVolume = { get: getVol, listeners: [] };
  function setupSlider(cat) {
    var input = $('vol-' + cat), out = $('vol-' + cat + '-out');
    var show = function (pct) { out.value = pct + ' percent'; out.textContent = pct + ' percent'; input.setAttribute('aria-valuetext', pct + ' percent'); };
    var pct = Math.round(getVol(cat) * 100); input.value = pct; show(pct);
    if (localStorage.getItem(VOL[cat]) === null) localStorage.setItem(VOL[cat], String(DEF[cat]));
    input.addEventListener('input', function () {
      var p = +input.value, v = p / 100; show(p);
      localStorage.setItem(VOL[cat], String(v));
      document.querySelectorAll('#frames iframe').forEach(function (f) {
        try { f.contentWindow.postMessage({ type: 'combined-volume', cat: cat, value: v }, location.origin); } catch (e) {}
      });
      window.CombinedVolume.listeners.forEach(function (fn) { fn(cat, v); });
    });
  }
  setupSlider('lecture'); setupSlider('nature');
  var det = $('volumes');
  if (localStorage.getItem('combined.volumesOpen') === '0') det.open = false;
  det.addEventListener('toggle', function () { localStorage.setItem('combined.volumesOpen', det.open ? '1' : '0'); });

  /* ---- App lists ---- */
  function fill(listId, cat) {
    var ul = $(listId);
    APPS.filter(function (a) { return a.cat === cat; }).forEach(function (a) {
      var li = document.createElement('li');
      var link = document.createElement('a'); link.className = 'btn'; link.href = '#app/' + a.id; link.textContent = a.name;
      link.setAttribute('aria-describedby', 'd-' + a.id);
      var d = document.createElement('span'); d.className = 'desc'; d.id = 'd-' + a.id; d.textContent = a.desc;
      li.appendChild(link); li.appendChild(d); ul.appendChild(li);
    });
  }
  fill('list-nature', 'nature'); fill('list-lecture', 'lecture'); fill('list-game', 'game');

  /* ---- Frames: one slot per kind, so a sanctuary and a lecture can run together ---- */
  var slots = {};  // cat -> {frame, app}
  var ALLOW = 'autoplay; camera; microphone; accelerometer; gyroscope; magnetometer; fullscreen; screen-wake-lock';
  function openApp(id, extra) {
    var a = byId[id]; if (!a) return show('home');
    if (a.kind === 'reader') { location.hash = '#reader/' + (a.series || a.id); return; }
    if (a.cat === 'lecture' && window.CombinedReader) window.CombinedReader.stopForOtherVoice(a.name);
    var s = slots[a.cat];
    if (!s || s.app.id !== a.id) {
      if (s) s.frame.remove();
      var f = document.createElement('iframe');
      f.title = a.name; f.src = 'apps/' + a.id + '/index.html' + (extra ? '#' + extra : ''); f.setAttribute('allow', ALLOW); f.dataset.app = a.id; f.dataset.cat = a.cat;
      $('frames').appendChild(f); s = slots[a.cat] = { frame: f, app: a };
    }
    Object.keys(slots).forEach(function (c) { slots[c].frame.hidden = (c !== a.cat); });
    $('h-app').textContent = a.name; $('app-own').href = 'apps/' + a.id + '/index.html';
    $('app-close').dataset.cat = a.cat;
    show('app', a.name); renderOpen();
  }
  function closeSlot(cat) {
    var s = slots[cat]; if (!s) return;
    s.frame.remove(); delete slots[cat]; renderOpen();
  }
  window.CombinedShell = {
    closeLectureApp: function () { var s = slots.lecture; if (s) { var n = s.app.name; closeSlot('lecture'); return n; } return null; },
    openSlots: function () { return Object.keys(slots).map(function (c) { return slots[c].app.id; }); }
  };
  $('app-close').addEventListener('click', function () { closeSlot(this.dataset.cat); location.hash = '#home'; });
  function renderOpen() {
    var ul = $('open-list'); ul.textContent = '';
    var cats = Object.keys(slots);
    if (window.CombinedReader && window.CombinedReader.isActive()) cats.push('reader');
    if (!cats.length) { var li0 = document.createElement('li'); li0.textContent = 'Nothing is open.'; ul.appendChild(li0); return; }
    cats.forEach(function (c) {
      var li = document.createElement('li');
      var name = c === 'reader' ? 'Long Passage and Fun reading' : slots[c].app.name;
      var go = document.createElement('a'); go.className = 'btn'; go.href = c === 'reader' ? '#reader' : '#app/' + slots[c].app.id; go.textContent = 'Return to ' + name;
      li.appendChild(go);
      if (c !== 'reader') {
        var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Close ' + name;
        x.addEventListener('click', function () { closeSlot(c); });
        li.appendChild(document.createTextNode(' ')); li.appendChild(x);
      }
      ul.appendChild(li);
    });
  }
  window.CombinedShell.renderOpen = renderOpen;

  /* ---- Views ---- */
  function show(view, appName) {
    VIEWS.forEach(function (v) { $('view-' + v).hidden = (v !== view); });
    if (view !== 'app') Object.keys(slots).forEach(function (c) { slots[c].frame.hidden = true; });
    document.querySelectorAll('.nav a').forEach(function (l) {
      if (l.dataset.view === view || (view === 'reader' && l.dataset.view === 'sanctuary')) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
    });
    document.title = 'Cross-disciplinary Sanctuary: ' + (appName || TITLES[view]);
    var h = $('h-' + view); if (h && route.moved) h.focus();
    if (view === 'home') renderOpen();
  }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1)) || 'home';
    if (h.indexOf('app/') === 0) { var parts = h.slice(4).split('/'); openApp(parts[0], parts[1]); }
    else if (h.indexOf('reader') === 0) {
      var series = h.indexOf('reader/') === 0 ? h.slice(7) : '';
      if (series && window.CombinedReader && window.CombinedReader.selectSeries) window.CombinedReader.selectSeries(series);
      show('reader');
    }
    else show(VIEWS.indexOf(h) >= 0 && h !== 'app' ? h : 'home');
    route.moved = true;
  }
  window.addEventListener('hashchange', route);
  route();
})();
