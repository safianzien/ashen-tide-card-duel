// Ashen Tide — generated sound. Every effect is a few oscillators and a
// noise burst shaped by an envelope; no audio files, nothing to load.
// The context is created on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.08, delay = 0, cutoff = 1800) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(t0);
}

export const sfx = {
  select() {
    tone(660, 0.07, 'triangle', 0.05);
  },
  play() {
    noiseBurst(0.12, 0.05, 0, 2400);
    tone(392, 0.14, 'triangle', 0.09);
    tone(587, 0.18, 'triangle', 0.07, null, 0.05);
  },
  strike() {
    noiseBurst(0.16, 0.11, 0, 1200);
    tone(160, 0.2, 'sawtooth', 0.07, 60);
  },
  hurt() {
    tone(220, 0.22, 'square', 0.05, 110);
  },
  spell() {
    tone(880, 0.3, 'sine', 0.08, 1760);
    tone(1320, 0.34, 'sine', 0.05, 2200, 0.06);
    noiseBurst(0.25, 0.03, 0, 4000);
  },
  draw() {
    noiseBurst(0.08, 0.04, 0, 3000);
  },
  heal() {
    tone(523, 0.25, 'sine', 0.07);
    tone(659, 0.25, 'sine', 0.07, null, 0.09);
    tone(784, 0.35, 'sine', 0.07, null, 0.18);
  },
  death() {
    tone(320, 0.4, 'triangle', 0.09, 70);
    noiseBurst(0.3, 0.06, 0, 700);
  },
  turn() {
    tone(494, 0.12, 'triangle', 0.06);
    tone(740, 0.16, 'triangle', 0.06, null, 0.08);
  },
  win() {
    [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.45, 'triangle', 0.1, null, i * 0.13));
  },
  loss() {
    [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.5, 'triangle', 0.09, null, i * 0.16));
  },
  deny() {
    tone(180, 0.12, 'square', 0.045);
    tone(150, 0.14, 'square', 0.045, null, 0.09);
  },
};
