const service = globalThis.speechSynthesis;
const british = /en[-_]GB/i;
const daniel = /Daniel/i;
const voiceKey = voice => voice.voiceURI || voice.name;
let available = [];
let utterance;
let watchdog;
let continuation;
let failures = 0;
let running = false;
let lastRefresh;
let configuration;
let callback;

export const supported = Boolean(service && globalThis.SpeechSynthesisUtterance);

const pronunciation = [
  [/Quinze[-–]Vingts/gi, 'kanz van'],
  [/Haüy/g, 'ah wee'],
  [/Tōdōza/g, 'Toh doh zah'],
  [/Meketre/g, 'Meh keh treh'],
  [/Molyneux/g, 'Molly new'],
  [/BCE\b/g, 'B C E'],
  [/\bUPIAS\b/g, 'U P I A S'],
  [/\bCRPD\b/g, 'C R P D'],
  [/\bNVDA\b/g, 'N V D A']
];

export function prepare(essay) {
  const chunks = [];
  for (const block of essay) {
    if (block.heading) continue;
    let text = block.text.replace(/\s+/g, ' ').trim();
    for (const [pattern, replacement] of pronunciation) text = text.replace(pattern, replacement);
    while (text.length > 200) {
      const window = text.slice(0, 201);
      const boundary = [/[.!?][”’"']? /g, /[;:] /g, /, /g, / /g]
        .map(pattern => [...window.matchAll(pattern)].map(match => match.index + match[0].length - 1).at(-1))
        .find(index => index >= 28) ?? window.lastIndexOf(' ');
      if (boundary <= 0) throw new Error('A spoken word exceeds the chunk limit');
      chunks.push(text.slice(0, boundary));
      text = text.slice(boundary).trimStart();
    }
    if (text) chunks.push(text);
  }
  return chunks;
}

export function resolveVoice(saved) {
  const preferred = available.find(voice => british.test(voice.lang) && daniel.test(voice.name)) ||
    available.find(voice => daniel.test(voice.name)) ||
    available.find(voice => british.test(voice.lang) && /\b(male|george|arthur|ryan|oliver|thomas|brian|guy)\b/i.test(voice.name)) ||
    available.find(voice => british.test(voice.lang)) ||
    available.find(voice => voice.default);
  const voice = available.find(option => voiceKey(option) === saved) || preferred;
  let status = 'No British voice was found. Using the device default.';
  if (voice && daniel.test(voice.name)) status = `Voice selected: ${voice.name}.`;
  else if (voice && saved === voiceKey(voice)) status = `Voice selected: ${voice.name}.`;
  else if (voice && british.test(voice.lang)) status = `Daniel is not on this device. Using ${voice.name}, a British English voice.`;
  return { voice, status };
}

export function watchVoices(onChange) {
  if (!supported) return;
  const refresh = () => {
    available = service.getVoices();
    onChange(available.map(voice => ({ key: voiceKey(voice), name: voice.name, lang: voice.lang })));
  };
  service.addEventListener('voiceschanged', refresh);
  refresh();
  for (const delay of [250, 600, 1200, 2300, 4000, 6500]) setTimeout(refresh, delay);
}

function clearWatchdog() {
  clearTimeout(watchdog);
  watchdog = undefined;
}

function finish(current, error) {
  if (utterance !== current || !running) return;
  clearWatchdog();
  utterance = undefined;
  if (error) {
    console.debug('Device speech interrupted', error);
    service.cancel();
    failures += 1;
    if (failures <= 2) {
      continuation = setTimeout(speak, 140);
      return;
    }
  }
  failures = 0;
  if (!callback.advance(Boolean(error))) {
    running = false;
    return;
  }
  if (Date.now() - lastRefresh > 4 * 60_000) {
    service.cancel();
    lastRefresh = Date.now();
    continuation = setTimeout(speak, 30);
    return;
  }
  speak();
}

function speak() {
  if (!running) return;
  const { text, rate, volume, voice } = configuration();
  const current = new SpeechSynthesisUtterance(text);
  const chosen = resolveVoice(voice).voice;
  if (chosen) {
    current.voice = chosen;
    current.lang = chosen.lang;
  }
  current.rate = rate;
  current.volume = volume;
  utterance = current;
  const arm = () => {
    if (utterance !== current || !running) return;
    clearWatchdog();
    const estimate = text.trim().split(/\s+/).length * (60_000 / 155) / rate;
    watchdog = setTimeout(() => finish(current, 'Speech timed out'), Math.max(10_000, estimate + 7500));
  };
  current.onstart = arm;
  current.onboundary = arm;
  current.onend = () => finish(current);
  current.onerror = event => finish(current, event.error || 'Speech error');
  arm();
  try {
    service.speak(current);
  } catch (error) {
    finish(current, error);
  }
}

export function start(getConfiguration, handlers) {
  if (!supported) return;
  configuration = getConfiguration;
  callback = handlers;
  running = true;
  failures = 0;
  lastRefresh = Date.now();
  speak();
}

export function stop() {
  running = false;
  const wasSpeaking = Boolean(utterance || continuation);
  utterance = undefined;
  clearTimeout(continuation);
  continuation = undefined;
  clearWatchdog();
  if (wasSpeaking) service?.cancel();
}
