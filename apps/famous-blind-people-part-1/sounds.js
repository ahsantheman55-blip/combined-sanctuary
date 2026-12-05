let context;
let master;
let speechGain = 1;
let muted = false;
let credits = [];
let layerSettings = {};
const buffers = new Map();
const layers = new Map();
const activeCues = new Set();

export async function loadCredits() {
  try {
    const response = await fetch('./audio/credits.json');
    if (response.ok) credits = await response.json();
  } catch {}
  return credits;
}

export function unlock() {
  const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(context.destination);
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {}
}

async function recording(id) {
  const credit = credits.find(item => item.id === id);
  if (!credit || !context) return null;
  if (!buffers.has(id)) {
    buffers.set(id, fetch('./' + credit.file).then(response => {
      if (!response.ok) throw new Error('Recording unavailable');
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data)).catch(() => {
      buffers.delete(id);
      return null;
    }));
  }
  return buffers.get(id);
}

function ramp(node, value, duration = .12) {
  const now = context.currentTime;
  node.gain.cancelScheduledValues(now);
  node.gain.setTargetAtTime(value, now, duration);
}

export function setMaster(isMuted, gain = speechGain) {
  muted = isMuted;
  speechGain = gain;
  if (master) ramp(master, muted ? 0 : gain, muted ? .02 : .12);
}

export function cue(id, volume = .08, fadeAfter = 2.3) {
  if (!context || muted) return;
  const ticket = { stop() { ticket.cancelled = true; } };
  activeCues.add(ticket);
  void recording(id).then(buffer => {
    if (ticket.cancelled || muted || !buffer) {
      activeCues.delete(ticket);
      return;
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(master);
    const now = context.currentTime;
    const time = Math.min(fadeAfter, buffer.duration);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + .12);
    gain.gain.setValueAtTime(volume, now + Math.max(.13, time - .55));
    gain.gain.linearRampToValueAtTime(0, now + time);
    source.onended = () => {
      activeCues.delete(ticket);
      gain.disconnect();
    };
    ticket.stop = () => source.stop();
    source.start();
    source.stop(now + time);
  });
}

export function stopCues() {
  for (const ticket of activeCues) ticket.stop();
  activeCues.clear();
}

function stopLayer(id) {
  const layer = layers.get(id);
  if (!layer) return;
  layers.delete(id);
  layer.stopped = true;
  if (layer.gain) ramp(layer.gain, 0, .035);
  if (layer.sources) for (const source of layer.sources) source.stop(context.currentTime + .18);
}

async function startLayer(id, layer) {
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  layer.gain = gain;
  if (id === 'tone') {
    const low = context.createOscillator();
    const pulse = context.createOscillator();
    const pulseDepth = context.createGain();
    const bed = context.createGain();
    low.frequency.value = 112;
    pulse.frequency.value = .22;
    pulseDepth.gain.value = .12;
    bed.gain.value = .6;
    pulse.connect(pulseDepth).connect(bed.gain);
    low.connect(bed).connect(gain);
    layer.sources = [low, pulse];
  } else {
    const buffer = await recording(id);
    if (layer.stopped || !buffer) {
      gain.disconnect();
      if (layers.get(id) === layer) layers.delete(id);
      return;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    layer.sources = [source];
  }
  layer.sources[0].onended = () => gain.disconnect();
  for (const source of layer.sources) source.start();
  const { volume } = layerSettings[id];
  ramp(gain, volume * .0013);
}

export function updateLayers(settings, playing) {
  layerSettings = settings;
  for (const [id, { volume, mute }] of Object.entries(settings)) {
    if (!context || !playing || mute || volume === 0) {
      stopLayer(id);
    } else if (layers.has(id)) {
      ramp(layers.get(id).gain, volume * .0013);
    } else {
      const layer = {};
      layers.set(id, layer);
      void startLayer(id, layer);
    }
  }
}
