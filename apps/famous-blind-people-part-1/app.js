import { catalogue } from './catalogue.js';
import * as speech from './speech.js';
import * as sounds from './sounds.js';
import { sources } from './sources.js';

const byId = id => document.getElementById(id);
const stateKey = 'blind-history-part-1';
const layerNames = { room: 'Reading-room ambience', tone: 'Low pulsing tone bed', bowl: 'Crystal-bowl soundscape' };
const openingCues = [
  [], ['harp', 'river'], ['lyre'], ['stone', 'parchment'], ['bell', 'biwa'], ['coach', 'harpsichord'], ['quill'],
  ['braille'], ['classroom'], ['typewriter'], ['paper'], ['piano', 'blues'], ['phone']
];
const series = 'Famous Blind People Through History';
const chapters = [];
let playing = false;
let transition;
let deadline;
let fadeStart;
let timerId;
let fadeId;
let chapterTimer = false;
let skipped = 0;
let hadSavedPosition = false;

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}
const saved = readState();
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const number = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const state = {
  chapter: clamp(Math.trunc(number(saved.chapter, 0)), 0, catalogue.length - 1),
  chunk: Math.max(0, Math.trunc(number(saved.chunk, 0))),
  rate: clamp(number(saved.rate, 1), .7, 1.6),
  volume: clamp(number(saved.volume, 1), 0, 1),
  voice: typeof saved.voice === 'string' ? saved.voice : '',
  autoplay: saved.autoplay !== false,
  cues: saved.cues !== false,
  muted: saved.muted === true,
  layers: Object.fromEntries(Object.keys(layerNames).map(id => [id, {
    volume: clamp(number(saved.layers?.[id]?.volume, 0), 0, 100),
    mute: saved.layers?.[id]?.mute === true
  }]))
};
const positionOnLoad = { chapter: state.chapter, chunk: state.chunk };
hadSavedPosition = Number.isInteger(saved.chapter) && Number.isInteger(saved.chunk);

function save() {
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch {}
}
const announce = message => { byId('status').textContent = message; };

function append(tag, text, parent) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

function estimate(chunks) {
  let elapsed = 0;
  const timings = [0];
  for (const chunk of chunks) {
    elapsed += chunk.trim().split(/\s+/).length / 155 * 60 + .1;
    timings.push(elapsed);
  }
  return timings;
}

function setMedia() {
  if (!navigator.mediaSession) return;
  try {
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    if ('MediaMetadata' in window) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Chapter ${state.chapter + 1}. ${chapters[state.chapter].title}`,
        artist: series,
        album: 'Part 1: A Complete Little History',
        artwork: [{ src: new URL('./assets/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }]
      });
    }
  } catch {}
}

function positionText() {
  const { timings } = chapters[state.chapter];
  const elapsed = Math.floor(timings[state.chunk] / state.rate);
  const min = Math.floor(elapsed / 60);
  const sec = elapsed % 60;
  const position = min ? `${min} min ${sec} sec in` : `${sec} sec in`;
  byId('progress').textContent = `Chapter ${state.chapter + 1} of ${chapters.length}, ${position}${state.chunk === timings.length - 1 ? ', finished' : ''}`;
  byId('progress-bar').value = Math.round(100 * timings[state.chunk] / timings.at(-1));
}

function renderEssay() {
  if (byId('essay').hidden) return;
  const target = byId('essay-text');
  target.replaceChildren();
  for (const block of chapters[state.chapter].essay) {
    append(block.heading ? 'h3' : 'p', block.text, target);
  }
}

function renderChapter() {
  const { title, era } = chapters[state.chapter];
  byId('chapter-title').textContent = title;
  byId('era').textContent = era;
  byId('previous').disabled = state.chapter === 0;
  byId('next').disabled = state.chapter === chapters.length - 1;
  byId('jump').value = String(state.chapter);
  for (const button of document.querySelectorAll('.chapter-link')) {
    const current = Number(button.dataset.index) === state.chapter;
    if (current) {
      button.setAttribute('aria-current', 'true');
      button.closest('details').open = true;
    } else button.removeAttribute('aria-current');
  }
  positionText();
  renderEssay();
  setMedia();
}

function showPlaying() {
  byId('play').textContent = playing ? 'Pause' : 'Play';
  sounds.updateLayers(state.layers, playing);
  try {
    if (navigator.mediaSession) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  } catch {}
}

function pause(message = 'Paused.') {
  playing = false;
  clearTimeout(transition);
  transition = undefined;
  speech.stop();
  sounds.stopCues();
  showPlaying();
  save();
  if (message) announce(message);
}

function timerGain() {
  if (!fadeStart || !deadline) return 1;
  return clamp((deadline - Date.now()) / (deadline - fadeStart), .04, 1);
}

function resetTimer() {
  clearTimeout(timerId);
  clearInterval(fadeId);
  fadeStart = undefined;
  deadline = undefined;
  chapterTimer = false;
  byId('timer').value = 'off';
  byId('timer-status').textContent = 'Timer off.';
  sounds.setMaster(state.muted, 1);
}

function expireTimer() {
  pause('Sleep timer ended. Paused.');
  resetTimer();
}

function updateFade() {
  sounds.setMaster(state.muted, timerGain());
}

function startEndFade() {
  if (!chapterTimer || fadeStart) return;
  const { timings } = chapters[state.chapter];
  const remaining = (timings.at(-1) - timings[state.chunk]) / state.rate * 1000;
  if (remaining <= 13_000 && remaining > 0) {
    fadeStart = Date.now();
    deadline = fadeStart + remaining;
    fadeId = setInterval(updateFade, 250);
  }
}

function clearEndFade() {
  if (chapterTimer && fadeStart) {
    clearInterval(fadeId);
    fadeStart = undefined;
    deadline = undefined;
    updateFade();
  }
}

function completeChapter() {
  const last = state.chapter === chapters.length - 1;
  if (chapterTimer) {
    expireTimer();
    return;
  }
  if (state.cues) sounds.cue('chime', .15);
  if (last || !state.autoplay) {
    playing = false;
    showPlaying();
    announce(last ? 'Part 1 finished.' : 'Chapter finished.');
    return;
  }
  transition = setTimeout(() => {
    transition = undefined;
    moveTo(state.chapter + 1, 0, true);
  }, 1550);
}

function readCurrentChunk() {
  startEndFade();
  speech.start(() => ({
    text: chapters[state.chapter].chunks[state.chunk],
    rate: state.rate,
    voice: state.voice,
    volume: state.volume * timerGain()
  }), {
    advance(didSkip) {
      if (didSkip) {
        skipped += 1;
        if (skipped >= 3) {
          pause('Device speech stopped. Tap Play to try again.');
          return false;
        }
      } else skipped = 0;
      state.chunk += 1;
      save();
      positionText();
      if (state.chunk >= chapters[state.chapter].chunks.length) {
        completeChapter();
        return false;
      }
      startEndFade();
      return true;
    }
  });
}

function play({ cue = true } = {}) {
  if (!speech.supported) {
    announce('Device speech is unavailable. You can read the essay.');
    return;
  }
  if (playing) return;
  sounds.unlock();
  if (state.chunk === chapters[state.chapter].chunks.length) state.chunk = 0;
  playing = true;
  skipped = 0;
  showPlaying();
  positionText();
  save();
  announce(`Playing chapter ${state.chapter + 1}.`);
  readCurrentChunk();
  if (cue && state.cues && state.chunk === 0) {
    for (const id of openingCues[state.chapter]) sounds.cue(id, .065);
  }
}

function moveTo(chapter, chunk = 0, keepPlaying = playing, announceMove = true) {
  if (chapter < 0 || chapter >= chapters.length) return;
  const changed = chapter !== state.chapter;
  pause('');
  clearEndFade();
  state.chapter = chapter;
  state.chunk = clamp(chunk, 0, chapters[chapter].chunks.length);
  renderChapter();
  save();
  if (changed && state.cues && keepPlaying) sounds.cue('paper', .07);
  if (keepPlaying) play({ cue: changed || chunk === 0 });
  else if (announceMove) announce(`Chapter ${chapter + 1} selected.`);
}

function skip(seconds) {
  const { timings, chunks } = chapters[state.chapter];
  const target = timings[state.chunk] + seconds * state.rate;
  let index = state.chunk;
  if (seconds < 0) {
    while (index > 0 && timings[index] > target) index -= 1;
  } else {
    while (index < chunks.length - 1 && timings[index] < target) index += 1;
  }
  moveTo(state.chapter, index, playing, false);
  if (!playing) announce(seconds < 0 ? 'Moved back.' : 'Moved forward.');
}

function changeRate(value) {
  state.rate = Math.round(clamp(value, .7, 1.6) * 10) / 10;
  byId('rate').value = state.rate;
  byId('rate-value').value = `${state.rate}×`;
  if (playing && !transition) {
    speech.stop();
    clearEndFade();
    readCurrentChunk();
  }
  positionText();
  save();
}

function populateChapters() {
  const list = byId('chapter-list');
  const select = byId('jump');
  let group;
  let options;
  let era;
  for (const [index, chapter] of chapters.entries()) {
    if (chapter.era !== era) {
      era = chapter.era;
      const details = append('details', '', list);
      append('summary', era, details);
      group = append('ul', '', details);
      options = append('optgroup', '', select);
      options.label = era;
    }
    const minutes = Math.round(chapter.timings.at(-1) / 60);
    const label = `${index + 1}. ${chapter.title} · about ${minutes} min`;
    const option = append('option', label, options);
    option.value = index;
    const button = append('button', label, append('li', '', group));
    button.className = 'chapter-link';
    button.dataset.index = index;
    button.addEventListener('click', () => moveTo(index));
  }
}

function populateLayers() {
  for (const [id, labelText] of Object.entries(layerNames)) {
    const panel = append('div', '', byId('layers'));
    panel.className = 'layer';
    const line = append('div', '', panel);
    line.className = 'range-line';
    const label = append('label', labelText, line);
    const range = append('input', '', line);
    range.type = 'range';
    range.id = 'layer-' + id;
    range.min = 0;
    range.max = 100;
    label.htmlFor = range.id;
    const output = append('output', '', line);
    output.htmlFor = range.id;
    const buttons = append('div', '', panel);
    buttons.className = 'row secondary';
    const less = append('button', '− ' + labelText, buttons);
    const more = append('button', '+ ' + labelText, buttons);
    const mute = append('button', 'Mute ' + labelText.toLowerCase(), buttons);
    const refresh = () => {
      range.value = state.layers[id].volume;
      output.value = `${range.value}%`;
      mute.setAttribute('aria-pressed', state.layers[id].mute);
    };
    const update = () => {
      refresh();
      sounds.updateLayers(state.layers, playing);
      save();
    };
    range.addEventListener('input', () => {
      state.layers[id].volume = Number(range.value);
      update();
    });
    less.addEventListener('click', () => {
      state.layers[id].volume = Math.max(0, state.layers[id].volume - 5);
      update();
    });
    more.addEventListener('click', () => {
      state.layers[id].volume = Math.min(100, state.layers[id].volume + 5);
      update();
    });
    mute.addEventListener('click', () => {
      state.layers[id].mute = !state.layers[id].mute;
      update();
    });
    refresh();
  }
}

function populateSources() {
  for (const [name, entries] of Object.entries(sources)) {
    const target = byId('source-list');
    append('h3', name, target);
    const list = append('ul', '', target);
    for (const [title, url] of entries) {
      append('a', title, append('li', '', list)).href = url;
    }
  }
  void sounds.loadCredits().then(credits => {
    const list = byId('audio-credits');
    for (const item of credits) {
      const entry = append('li', '', list);
      append('a', item.title, entry).href = item.url;
      entry.append(` by ${item.author} · `);
      append('a', item.licence, entry).href = item.licenceUrl;
      if (item.changes) entry.append(` · ${item.changes}`);
    }
    append('li', 'Low pulsing tone bed, made with Web Audio oscillators for this course.', list);
    sounds.updateLayers(state.layers, playing);
  });
}

function bindControls() {
  byId('play').addEventListener('click', () => playing ? pause() : play());
  byId('previous').addEventListener('click', () => moveTo(state.chapter - 1));
  byId('next').addEventListener('click', () => moveTo(state.chapter + 1));
  byId('back').addEventListener('click', () => skip(-30));
  byId('forward').addEventListener('click', () => skip(30));
  byId('restart').addEventListener('click', () => {
    moveTo(state.chapter, 0, playing, false);
    if (!playing) announce('At the start of the chapter.');
  });
  byId('resume').addEventListener('click', () => {
    moveTo(positionOnLoad.chapter, positionOnLoad.chunk, false, false);
    play({ cue: false });
  });
  byId('jump-form').addEventListener('submit', event => {
    event.preventDefault();
    moveTo(Number(byId('jump').value));
  });
  byId('continue').checked = state.autoplay;
  byId('continue').addEventListener('change', event => {
    state.autoplay = event.target.checked;
    if (!state.autoplay && transition) pause('Chapter finished.');
    save();
  });
  byId('rate').addEventListener('input', event => changeRate(Number(event.target.value)));
  byId('slower').addEventListener('click', () => changeRate(state.rate - .1));
  byId('faster').addEventListener('click', () => changeRate(state.rate + .1));
  byId('reset-rate').addEventListener('click', () => changeRate(1));
  byId('speech-volume').value = Math.round(state.volume * 100);
  byId('speech-volume-value').value = `${byId('speech-volume').value}%`;
  byId('speech-volume').addEventListener('input', event => {
    state.volume = Number(event.target.value) / 100;
    byId('speech-volume-value').value = `${event.target.value}%`;
    save();
  });
  let voiceOptions = [];
  const showVoice = () => {
    const { voice, status } = speech.resolveVoice(state.voice);
    byId('voices').value = state.voice && voiceOptions.some(option => option.key === state.voice)
      ? state.voice : voice?.voiceURI || voice?.name || '';
    byId('voice-status').textContent = status;
  };
  speech.watchVoices(options => {
    if (JSON.stringify(options) !== JSON.stringify(voiceOptions) || byId('voices').options[0]?.textContent === 'Finding device voices…') {
      voiceOptions = options;
      const selector = byId('voices');
      selector.replaceChildren();
      const fallback = append('option', options.length ? 'Automatic voice selection' : 'Device default', selector);
      fallback.value = '';
      for (const option of options) {
        append('option', `${option.name} (${option.lang})`, selector).value = option.key;
      }
    }
    showVoice();
  });
  if (!speech.supported) byId('voice-status').textContent = 'Speech synthesis is unavailable in this browser.';
  byId('voices').addEventListener('change', event => {
    state.voice = event.target.value;
    showVoice();
    announce(byId('voice-status').textContent);
    save();
  });

  byId('timer').addEventListener('change', event => {
    const value = event.target.value;
    resetTimer();
    byId('timer').value = value;
    if (value === 'off') {
      announce('Sleep timer off.');
      return;
    }
    const description = value === 'chapter' ? 'Sleep timer set to end of chapter.' : `Sleep timer set for ${value} minutes.`;
    if (value === 'chapter') {
      chapterTimer = true;
      if (transition) expireTimer();
      else if (playing) startEndFade();
    } else {
      deadline = Date.now() + Number(value) * 60_000;
      fadeStart = deadline - 15_000;
      fadeId = setInterval(() => { if (Date.now() >= fadeStart) updateFade(); }, 500);
      timerId = setTimeout(expireTimer, Number(value) * 60_000);
    }
    if (byId('timer').value !== 'off') {
      byId('timer-status').textContent = description;
      announce(description);
    }
  });

  byId('essay-button').addEventListener('click', event => {
    const essay = byId('essay');
    essay.hidden = !essay.hidden;
    event.target.setAttribute('aria-expanded', String(!essay.hidden));
    event.target.textContent = essay.hidden ? 'Read the essay' : 'Close the essay';
    renderEssay();
  });
  byId('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(chapters[state.chapter].essay.map(block => block.text).join('\n\n'));
      announce('Chapter text copied.');
    } catch {
      announce('Copy unavailable. You can select the essay text.');
    }
  });
  byId('mute-all').setAttribute('aria-pressed', state.muted);
  byId('mute-all').addEventListener('click', event => {
    state.muted = !state.muted;
    event.target.setAttribute('aria-pressed', state.muted);
    updateFade();
    save();
  });
  byId('cues').checked = state.cues;
  byId('cues').addEventListener('change', event => {
    state.cues = event.target.checked;
    if (!state.cues) sounds.stopCues();
    save();
  });
  updateFade();
  if (navigator.mediaSession) {
    const mediaActions = {
      play: () => play(),
      pause: () => pause(),
      previoustrack: () => moveTo(state.chapter - 1),
      nexttrack: () => moveTo(state.chapter + 1),
      seekbackward: event => skip(-(event.seekOffset ?? 30)),
      seekforward: event => skip(event.seekOffset ?? 30)
    };
    for (const [action, handler] of Object.entries(mediaActions)) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
    }
  }
  window.addEventListener('pagehide', save);
}

async function init() {
  const texts = await Promise.all(catalogue.map(async (_, index) => {
    const filename = String(index + 1).padStart(2, '0');
    const response = await fetch(`./chapters/${filename}.txt`);
    if (!response.ok) throw new Error(`Could not load chapter ${index + 1}`);
    return response.text();
  }));
  for (const [index, [era, title]] of catalogue.entries()) {
    const essay = texts[index].trim().split(/\n\s*\n|\n(?=## )/).map(block => {
      const heading = block.startsWith('## ');
      return { heading, text: (heading ? block.slice(3) : block).trim() };
    }).filter(block => block.text);
    const chunks = speech.prepare(essay);
    if (!chunks.length) throw new Error('Chapter is empty');
    chapters.push({ era, title, essay, chunks, timings: estimate(chunks) });
  }
  state.chunk = Math.min(state.chunk, chapters[state.chapter].chunks.length);
  populateChapters();
  populateLayers();
  populateSources();
  bindControls();
  renderChapter();
  byId('rate').value = state.rate;
  byId('rate-value').value = `${state.rate}×`;
  if (hadSavedPosition) {
    byId('resume').hidden = false;
    announce(`Saved place in chapter ${positionOnLoad.chapter + 1}. Ready to resume.`);
  } else announce('Ready to play.');
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      byId('offline-status').textContent = 'Course files saved for offline use.';
    } catch {
      byId('offline-status').textContent = 'Offline saving was unavailable.';
    }
  }
}

init().catch(error => {
  console.error(error);
  byId('load-error').hidden = false;
});
