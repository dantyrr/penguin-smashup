// Every sound is made here with Web Audio, so there is nothing to download.
let ctx = null, out = null, band = null, on = true, timer = 0, next = 0, beat = 0, noise = null, mood = 'meadow';

export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); }
export function setMood(m) { mood = m; beat = 0; }

/** Call from a tap: phones only allow sound after one. */
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const squash = ctx.createDynamicsCompressor(); squash.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = on ? 0.8 : 0; out.connect(squash);
      band = ctx.createGain(); band.gain.value = 0.3; band.connect(out);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) { next = ctx.currentTime + 0.1; timer = setInterval(music, 90); }
  } catch { ctx = null; }
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function tone(f, { at = 0, len = 0.2, type = 'triangle', vol = 0.25, to = 0, bus = out, attack = 0.005 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.05);
}
function hiss({ at = 0, len = 0.3, vol = 0.3, from = 5000, to = 3000, q = 0.8, type = 'bandpass', attack = 0.02, bus = out } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + len + 0.05);
}
const run = (notes, gap, o = {}) => notes.forEach((f, i) => tone(f, { at: i * gap, len: 0.2, ...o }));

export const sfx = {
  tap: () => tone(520, { len: 0.09, to: 760, vol: 0.16, type: 'sine' }),
  leave: () => hiss({ len: 0.18, vol: 0.05 }),
  claim: (k) => { run([392, 494, 587, 784, 988].slice(0, 2 + Math.round(k * 3)), 0.055, { vol: 0.17 + k * 0.1 }); hiss({ len: 0.25 + k * 0.3, from: 1200, to: 5000, vol: 0.06 + k * 0.08 }); },
  take: () => run([659, 880, 1175], 0.05, { vol: 0.2 }),
  chili: () => { hiss({ len: 0.7, from: 600, to: 4000, vol: 0.3, q: 0.6 }); tone(200, { len: 0.5, to: 800, type: 'sawtooth', vol: 0.1 }); },
  shell: () => { tone(180, { len: 0.18, to: 120, vol: 0.4 }); run([523, 784], 0.08, { len: 0.4, vol: 0.18 }); },
  cold: () => run([2093, 1760, 1568, 1319, 1175], 0.07, { len: 0.5, type: 'sine', vol: 0.13 }),
  egg: () => { for (let i = 0; i < 4; i++) hiss({ at: i * 0.05, len: 0.05, from: 3500 - i * 400, to: 900, vol: 0.3 }); run([330, 494, 659], 0.07, { at: 0.2 }); },
  skin: () => { hiss({ len: 0.5, from: 3000, to: 7000, vol: 0.2 }); run([523, 659, 784, 1047], 0.06, { vol: 0.2 }); },
  bounce: () => { tone(300, { len: 0.18, to: 90, vol: 0.45 }); tone(900, { at: 0.08, len: 0.35, to: 500, type: 'sine', vol: 0.12 }); },
  bite: () => { hiss({ len: 0.08, from: 2600, to: 700, vol: 0.5, q: 0.5 }); tone(240, { len: 0.16, to: 70, vol: 0.5 }); run([659, 880, 1047, 1319], 0.06, { vol: 0.2, len: 0.25 }); },
  pop: () => tone(300, { len: 0.12, to: 120, vol: 0.12 }),
  hurt: () => { hiss({ len: 0.7, from: 6000, to: 800, vol: 0.4 }); tone(330, { len: 0.7, to: 70, type: 'sawtooth', vol: 0.16 }); },
  full: () => { tone(220, { len: 0.12 }); tone(175, { at: 0.1, len: 0.18 }); },
  danger: () => { tone(740, { len: 0.08, vol: 0.12 }); tone(740, { at: 0.12, len: 0.08, vol: 0.12 }); },
  win: () => run([523, 659, 784, 1047, 784, 1047, 1319], 0.12, { len: 0.4, vol: 0.24 }),
  lose: () => run([440, 415, 392, 311], 0.2, { len: 0.45, vol: 0.2 }),
};

// A plucky snake-charmer groove. Each island has its own key and tempo.
const SONGS = {
  meadow: { root: 57, step: 0.19, scale: [0, 2, 4, 7, 9, 12, 14, 16], bass: [0, 0, 5, 7] },
  dunes: { root: 52, step: 0.18, scale: [0, 1, 4, 5, 7, 8, 11, 12], bass: [0, 0, 1, 0] },
  volcano: { root: 50, step: 0.155, scale: [0, 2, 3, 6, 7, 8, 11, 12], bass: [0, 0, 3, -1] },
};
const TUNE = [0, -1, 2, 3, 2, -1, 1, -1, 4, -1, 3, 2, 3, 1, 0, -1, 4, -1, 5, 4, 6, -1, 5, 4, 3, 2, 3, -1, 1, 2, 0, -1];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function music() {
  if (!ctx || ctx.state !== 'running' || !on) { if (ctx) next = Math.max(next, ctx.currentTime + 0.1); return; }
  const S = SONGS[mood];
  while (next < ctx.currentTime + 0.3) {
    const at = next - ctx.currentTime, i = beat % 32, bar = Math.floor(beat / 16), root = S.root + S.bass[bar % 4];
    if (i % 8 === 0 || i % 8 === 3) tone(hz(root - 12), { at, len: 0.32, vol: 0.5, type: 'triangle', bus: band });
    if (i % 4 === 2) hiss({ at, len: 0.06, vol: 0.13, from: 7000, to: 6000, bus: band });
    if (i % 8 === 4) { tone(190, { at, len: 0.09, to: 110, vol: 0.32, type: 'sine', bus: band }); hiss({ at, len: 0.07, vol: 0.12, from: 2500, to: 1500, bus: band }); }
    const n = TUNE[(i + (bar % 8 > 5 ? 8 : 0)) % 32]; if (n >= 0 && bar % 8 !== 3) { const f = hz(S.root + 12 + S.scale[n]); tone(f, { at, len: 0.3, vol: 0.2, bus: band }); tone(f * 2, { at, len: 0.12, vol: 0.05, type: 'sine', bus: band }); }
    beat++; next += S.step * (i % 2 ? 0.92 : 1.08);
  }
}
