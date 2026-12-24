// Every sound is made here with Web Audio, so there is nothing to download.
let ctx = null, out = null, musicBus = null, on = true, timer = 0, nextBeat = 0, beat = 0, noiseBuf = null;

export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); }

/** Call from a tap: phones only allow sound after one. */
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const squash = ctx.createDynamicsCompressor(); squash.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(squash);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.34; musicBus.connect(out);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) { nextBeat = ctx.currentTime + 0.1; timer = setInterval(music, 90); }
  } catch { ctx = null; }
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function tone(f, { at = 0, len = 0.2, type = 'sine', vol = 0.3, to = 0, bus = out, attack = 0.005 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.05);
}
function hiss({ at = 0, len = 0.3, vol = 0.3, from = 1200, to = 400, q = 1, type = 'bandpass', attack = 0.01 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05);
}

export const sfx = {
  tap: () => { tone(520, { len: 0.09, to: 760, vol: 0.16 }); },
  aim: (p) => tone(240 + p * 300, { len: 0.05, type: 'triangle', vol: 0.07 }),
  lock: () => { tone(392, { len: 0.14, type: 'triangle' }); tone(587, { at: 0.08, len: 0.2, type: 'triangle' }); },
  count: () => tone(440, { len: 0.16, type: 'triangle', vol: 0.3 }),
  launch: () => { hiss({ len: 0.55, from: 500, to: 2600, vol: 0.32, q: 0.8 }); tone(180, { len: 0.35, to: 520, type: 'triangle', vol: 0.22 }); },
  hit: (k) => { tone(210 + Math.random() * 90, { len: 0.16, to: 70, vol: 0.25 + 0.4 * k }); hiss({ len: 0.07, from: 2400, to: 900, vol: 0.12 + 0.2 * k }); if (k > 0.5) tone(880, { len: 0.1, to: 330, type: 'triangle', vol: 0.12 }); },
  slip: () => { tone(420, { len: 0.4, to: 1500, vol: 0.22 }); tone(1500, { at: 0.36, len: 0.22, to: 500, vol: 0.16 }); },
  fall: () => tone(900, { len: 0.55, to: 260, type: 'triangle', vol: 0.18 }),
  splash: () => { hiss({ len: 0.6, from: 1800, to: 300, vol: 0.42, q: 0.5, type: 'lowpass' }); for (let i = 0; i < 4; i++) tone(500 + Math.random() * 500, { at: 0.12 + i * 0.07, len: 0.07, to: 1200, vol: 0.09 }); },
  coin: () => { tone(988, { len: 0.09, type: 'triangle', vol: 0.24 }); tone(1319, { at: 0.08, len: 0.32, type: 'triangle', vol: 0.24 }); },
  crack: () => { for (let i = 0; i < 6; i++) hiss({ at: i * 0.06 + Math.random() * 0.04, len: 0.06 + Math.random() * 0.1, from: 3200 - i * 300, to: 500, vol: 0.34 }); tone(70, { len: 0.8, to: 38, vol: 0.5 }); },
  saved: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.06, len: 0.2, type: 'triangle', vol: 0.22 })),
  power: () => [330, 440, 660].forEach((f, i) => tone(f, { at: i * 0.05, len: 0.18, type: 'triangle', vol: 0.2 })),
  snore: () => { hiss({ len: 0.9, from: 240, to: 520, vol: 0.4, q: 3, attack: 0.4 }); tone(82, { len: 0.9, to: 64, type: 'sawtooth', vol: 0.12, attack: 0.3 }); tone(900, { at: 0.95, len: 0.5, to: 520, vol: 0.10, attack: 0.1 }); },
  buy: () => { sfx.coin(); [784, 988, 1175].forEach((f, i) => tone(f, { at: 0.2 + i * 0.07, len: 0.25, type: 'triangle', vol: 0.18 })); },
  nope: () => { tone(220, { len: 0.14, type: 'triangle' }); tone(175, { at: 0.11, len: 0.2, type: 'triangle' }); },
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.12, len: 0.4, type: 'triangle', vol: 0.26 })),
  lose: () => [440, 392, 349, 262].forEach((f, i) => tone(f, { at: i * 0.2, len: 0.45, type: 'triangle', vol: 0.22 })),
};

// A sleepy music box: four chords, a wandering pentatonic tune, soft bass.
const CHORDS = [[48, 64, 67, 71], [45, 60, 64, 67], [41, 57, 60, 64], [43, 59, 62, 67]], TUNE = [76, 79, 81, 84, 83, 79, 76, 74, 72, 76, 79, 76, 74, 71, 74, 79];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function music() {
  if (!ctx || ctx.state !== 'running' || !on) { if (ctx) nextBeat = Math.max(nextBeat, ctx.currentTime + 0.1); return; }
  while (nextBeat < ctx.currentTime + 0.3) {
    const at = nextBeat - ctx.currentTime, bar = Math.floor(beat / 8), c = CHORDS[bar % 4], i = beat % 8;
    if (i === 0) { tone(hz(c[0]), { at, len: 2.2, vol: 0.34, bus: musicBus, attack: 0.03 }); c.slice(1).forEach((m) => tone(hz(m), { at, len: 2.6, vol: 0.06, type: 'triangle', bus: musicBus, attack: 0.5 })); }
    tone(hz(c[1 + (i % 3)] + 12), { at, len: 0.5, vol: i % 2 ? 0.05 : 0.09, bus: musicBus });
    if ((i % 2 === 0 || (bar % 4 === 3 && i > 4)) && (bar % 8 < 6 || i < 4)) { const f = hz(TUNE[(beat * 3 + bar) % 16 >> 0]); tone(f, { at, len: 1.1, vol: 0.17, bus: musicBus }); tone(f * 4, { at, len: 0.25, vol: 0.022, bus: musicBus }); }
    beat++; nextBeat += 0.31;
  }
}
