// audio.js — every sound synthesized with WebAudio: cast whoosh, bobber
// plip, bite ding, reel clicks, surge strain, catch chime, gentle water.
// No audio files; the context starts on the first user gesture.

let ctx = null;
let muted = false;
let master = null;
let noiseState = 22222;
function noiseRand() { noiseState = (Math.imul(noiseState, 1103515245) + 12345) & 0x7fffffff; return noiseState / 0x7fffffff; }

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWaterLoop();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain = 0.18, sweepTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (noiseRand() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startWaterLoop() {
  // Soft filtered noise, slowly breathing — the lake under everything.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.97 + (noiseRand() * 2 - 1) * 0.03;
    data[i] = last * 2.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  cast() { noiseBurst(0.38, 500, 0.16, 2400); },
  plip() { tone(620, 0.16, 'sine', 0.16, 240); noiseBurst(0.12, 900, 0.08); },
  nibble() { tone(880, 0.07, 'sine', 0.05, 700); },
  bite() { tone(1320, 0.22, 'triangle', 0.22); tone(1760, 0.3, 'triangle', 0.18, null, 0.09); },
  strike() { noiseBurst(0.2, 1600, 0.14, 500); },
  reelClick() { noiseBurst(0.03, 3200, 0.05); },
  surgeWarn() { tone(196, 0.3, 'sawtooth', 0.05, 233); },
  splash() { noiseBurst(0.45, 700, 0.22, 300); },
  snap() { noiseBurst(0.08, 4000, 0.25); tone(1400, 0.25, 'square', 0.06, 300); },
  escape() { tone(520, 0.4, 'sine', 0.12, 260); },
  coin() { tone(1568, 0.12, 'triangle', 0.14); tone(2093, 0.2, 'triangle', 0.12, null, 0.07); },
  buy() { tone(1046, 0.1, 'triangle', 0.14); tone(1318, 0.14, 'triangle', 0.14, null, 0.08); tone(1568, 0.2, 'triangle', 0.12, null, 0.16); },
  catchChime(rarity) {
    const base = [523, 587, 659, 784, 880][Math.min(4, rarity - 1)];
    [0, 4, 7, 12].forEach((semi, i) => {
      tone(base * Math.pow(2, semi / 12), 0.5, 'triangle', 0.16, null, i * 0.09);
    });
    if (rarity >= 4) tone(base * 2, 0.9, 'sine', 0.14, null, 0.4);
  },
  dayEnd() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.6, 'sine', 0.12, null, i * 0.16)); },
};
