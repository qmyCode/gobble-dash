// audio.js — all sound is synthesized with WebAudio. No audio files, no network.
// A tiny cheerful original music loop (square-wave lead + triangle bass) plus
// one-shot effects: gobble, thud, chime, whoosh, caught sting, escape fanfare.

let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

function ensureCtx() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
  } catch (e) {
    ctx = null;
  }
  return !!ctx;
}

function env(gainNode, t, peak, dur) {
  gainNode.gain.setValueAtTime(0.0001, t);
  gainNode.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slideTo = null, dest = null, delay = 0 } = {}) {
  if (!ensureCtx()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, vol, dur);
  osc.connect(g); g.connect(dest || master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.25, freq = 800, q = 1, slideTo = null, delay = 0 } = {}) {
  if (!ensureCtx()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  env(g, t, vol, dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

export const sfx = {
  // Turkey gobble: fast pitch-wobbling bursts.
  gobble() {
    if (!ensureCtx()) return;
    for (let b = 0; b < 2; b++) {
      const base = ctx.currentTime + b * 0.22;
      for (let i = 0; i < 6; i++) {
        const t = base + i * 0.032;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(620 + Math.random() * 260, t);
        osc.frequency.exponentialRampToValueAtTime(300, t + 0.03);
        env(g, t, 0.10, 0.035);
        osc.connect(g); g.connect(master);
        osc.start(t); osc.stop(t + 0.06);
      }
    }
  },
  thud() {
    tone(120, 0.18, { type: 'sine', vol: 0.5, slideTo: 45 });
    noise(0.12, { vol: 0.3, freq: 300, q: 0.7 });
  },
  chime(golden = false) {
    tone(golden ? 1320 : 880, 0.16, { type: 'sine', vol: 0.28 });
    tone(golden ? 1760 : 1174, 0.22, { type: 'sine', vol: 0.24, delay: 0.06 });
    if (golden) tone(2210, 0.3, { type: 'sine', vol: 0.2, delay: 0.12 });
  },
  whoosh() {
    noise(0.22, { vol: 0.22, freq: 500, q: 1.4, slideTo: 2600 });
  },
  jump() { tone(280, 0.16, { type: 'square', vol: 0.10, slideTo: 560 }); },
  slide() { noise(0.18, { vol: 0.13, freq: 900, q: 0.8, slideTo: 350 }); },
  step() { noise(0.05, { vol: 0.05, freq: 500, q: 0.6 }); },
  caught() {
    tone(392, 0.22, { type: 'triangle', vol: 0.35 });
    tone(370, 0.22, { type: 'triangle', vol: 0.35, delay: 0.2 });
    tone(349, 0.22, { type: 'triangle', vol: 0.35, delay: 0.4 });
    tone(311, 0.6, { type: 'triangle', vol: 0.4, delay: 0.6 });
    this.gobble();
  },
  fanfare() {
    const seq = [523, 659, 784, 1047, 784, 1047];
    seq.forEach((f, i) => tone(f, i === seq.length - 1 ? 0.7 : 0.18, { type: 'square', vol: 0.16, delay: i * 0.14 }));
    this.gobble();
  },
  gate() { tone(784, 0.3, { type: 'sine', vol: 0.3 }); tone(1175, 0.45, { type: 'sine', vol: 0.3, delay: 0.12 }); },
};

// Cheerful original loop in C major, 8th notes at ~132 BPM.
const LEAD = [523, 0, 659, 0, 784, 0, 659, 0, 587, 0, 659, 0, 587, 494, 0, 0,
              523, 0, 659, 0, 784, 0, 880, 0, 784, 659, 587, 0, 523, 0, 0, 0];
const BASS = [131, 0, 196, 0, 131, 0, 196, 0, 147, 0, 196, 0, 147, 0, 196, 0,
              131, 0, 196, 0, 165, 0, 196, 0, 175, 0, 196, 0, 131, 0, 0, 0];

export function startMusic() {
  if (!ensureCtx() || musicTimer) return;
  musicStep = 0;
  musicTimer = setInterval(() => {
    if (!ctx) return;
    const i = musicStep % 32;
    const lead = LEAD[i], bass = BASS[i];
    if (lead) tone(lead, 0.16, { type: 'square', vol: 0.11, dest: musicGain });
    if (bass) tone(bass, 0.2, { type: 'triangle', vol: 0.3, dest: musicGain });
    musicStep++;
  }, 227);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

export function setMuted(m) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}

export function isMuted() { return muted; }

export function unlockAudio() { ensureCtx(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
