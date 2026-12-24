// Everything that moves: snakes, power-ups, sparkles, names, and the thumb stick.
import { N, MID, SEA, STEP } from './world.js';
import { SKINS, POWERS } from './data.js';
import { Ground, LIFT, THEMES } from './ground.js';

const TAU = Math.PI * 2, BODY = 12;                    // BODY: how long a snake looks at home
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hue = (t) => `hsl(${(t * 360) % 360} 92% 64%)`;

const TALL = { 'meadow-0': 9.5, 'meadow-1': 4, 'meadow-2': 3, 'dunes-0': 6.5, 'dunes-1': 3.2, 'dunes-2': 9, 'volcano-0': 3.6, 'volcano-1': 5, 'volcano-2': 7 };   // beach things, in squares

export const art = {};
/** Load pictures. A missing one is drawn by hand instead. */
export function loadArt(list, tick = () => {}) {
  let done = 0;
  return Promise.all(list.map((name) => new Promise((ok) => {
    const im = new Image(), end = () => { tick(++done / list.length); ok(); };
    im.onload = () => { art[name] = im; end(); }; im.onerror = end; im.src = `assets/${name}.webp`;
  })));
}

/** A snake's head from above, facing right, one unit = one square. */
export function drawHead(c, skin, { look = 0, tongue = 0, blink = 0, dizzy = 0, time = 0, shell = false, cold = false } = {}) {
  const k = SKINS[skin], a = k.mark === 6 ? hue(time * 0.12) : k.a;
  if (tongue > 0) {
    c.strokeStyle = '#e0244f'; c.lineWidth = 0.26; c.lineCap = 'round'; c.beginPath(); const r = 2 + tongue * 1.25, w = Math.sin(time * 30) * 0.18;
    c.moveTo(1.7, 0); c.quadraticCurveTo(2.1, w, r, w); c.moveTo(r, w); c.lineTo(r + 0.45, w - 0.38); c.moveTo(r, w); c.lineTo(r + 0.45, w + 0.38); c.stroke();
  }
  const shape = () => { c.beginPath(); c.moveTo(-1.7, -0.95); c.bezierCurveTo(-1.1, -2.05, 0.7, -1.95, 1.6, -1.1); c.bezierCurveTo(2.25, -0.55, 2.25, 0.55, 1.6, 1.1); c.bezierCurveTo(0.7, 1.95, -1.1, 2.05, -1.7, 0.95); c.closePath(); };
  shape(); c.lineJoin = 'round'; c.strokeStyle = k.b; c.lineWidth = 0.42; c.stroke(); c.fillStyle = a; c.fill();
  c.save(); shape(); c.clip();
  const g = c.createRadialGradient(0.2, 0, 0.2, 0, 0, 2.3); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.55, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(40,0,40,.22)'); c.fillStyle = g; c.fillRect(-3, -3, 6, 6);
  c.fillStyle = k.c; c.globalAlpha = 0.9; c.beginPath(); c.ellipse(-1.25, 0, 0.75, 0.5, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
  if (shell) { c.fillStyle = 'rgba(110,220,130,.45)'; c.fillRect(-3, -3, 6, 6); }
  if (cold) { c.fillStyle = 'rgba(150,215,255,.55)'; c.fillRect(-3, -3, 6, 6); }
  c.restore();
  c.fillStyle = k.b; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(1.72, s * 0.34, 0.13, 0.09, 0, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(255,90,120,.45)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(1.15, s * 1.12, 0.32, 0.2, s * 0.6, 0, TAU); c.fill(); }
  for (const s of [-1, 1]) {
    const x = 0.28, y = s * 1.12;
    c.fillStyle = k.b; c.beginPath(); c.arc(x, y, 0.86, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 0.72, 0, TAU); c.fill();
    if (dizzy > 0) { c.strokeStyle = '#3a2450'; c.lineWidth = 0.13; c.beginPath(); for (let i = 0; i < 22; i++) { const r = i * 0.028, t = i * 0.62 + time * 9 * s; c.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } c.stroke(); continue; }
    const px = x + Math.cos(look) * 0.24, py = y + Math.sin(look) * 0.24;
    c.fillStyle = '#2a1838'; c.beginPath(); c.arc(px, py, 0.46, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px + 0.14, py - 0.17, 0.16, 0, TAU); c.fill();
    if (blink > 0) { c.save(); c.beginPath(); c.arc(x, y, 0.76, 0, TAU); c.clip(); c.fillStyle = a; c.fillRect(x - 1, y - 1, 2, 2 * blink); c.restore(); }
  }
}

/** A power-up's picture, centred, `r` across the middle. */
export function drawPower(c, kind, r) {
  const im = art[`power-${kind}`]; if (im) { const s = r * 2.3; c.drawImage(im, -s / 2, -s / 2, s, s); return; }
  c.fillStyle = { chili: '#f0402c', shell: '#3aa35a', cold: '#8fdcff', egg: '#fff3d6', skin: '#d9c9ff' }[kind]; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
}

export class View {
  constructor(ground, top) { this.ground = new Ground(ground); this.canvas = top; this.c = top.getContext('2d'); this.cam = { x: MID, y: MID }; this.zoom = 10; this.time = 0; this.bits = []; this.words = []; this.husks = []; this.shake = 0; this.stick = null; this.slow = 0; this.marks = new Map(); }

  start(world, theme) {
    this.world = world; this.theme = theme; this.ground.show(world, theme); this.bits = []; this.words = []; this.husks = []; this.shake = 0; this.star = null; this.frost = 0;
    for (const s of world.snakes) if (s) { s.show = BODY; s.ox = s.x; s.oy = s.y; s.blink = Math.random() * 4; }
    const f = this.focus(); if (f) this.cam = { x: f.x, y: f.y };
    this.zoom = 0; document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES[theme].page); document.documentElement.style.setProperty('--sea', THEMES[theme].page);
    const rnd = (i) => { const v = Math.sin(i * 91.7 + theme.length * 13) * 43758.5; return v - Math.floor(v); };
    this.scenery = Array.from({ length: 46 }, (_, i) => { const a = (i + rnd(i) * 0.7) / 46 * TAU, r = world.shore(a) + 2.6 + rnd(i + 99) * 1.6; return { x: MID + Math.cos(a) * r, y: MID + Math.sin(a) * r, pic: Math.floor(rnd(i + 50) * 3), size: 0.8 + rnd(i + 7) * 0.5, flip: rnd(i + 3) < 0.5 }; }).sort((a, b) => a.y - b.y);
  }
  focus() { return this.world.you || this.star || (this.star = this.world.ranking()[0]); }

  // ---------------------------------------------------------------- reacting to what happened
  burst(x, y, n, make) { for (let i = 0; i < n && this.bits.length < 420; i++) this.bits.push({ x, y, vx: 0, vy: 0, life: 0.6, age: 0, r: 0.4, drag: 2.5, ...make(i) }); }
  say(x, y, text, colour = '#fff', size = 22) { this.words.push({ x, y, text, colour, size, age: 0 }); }
  on(e) {
    const near = (x, y) => Math.hypot(x - this.cam.x, y - this.cam.y) < 60, puff = (p, colours, k = 1) => p.forEach(([x, y], i) => { if (i % 3 === 0 && near(x, y)) this.burst(x, y, 2 * k, () => ({ colour: colours[Math.floor(Math.random() * colours.length)], vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16 - 3, r: 0.35 + Math.random() * 0.55, life: 0.5 + Math.random() * 0.5 })); });
    if (e.type === 'claim') {
      this.ground.claim(e); const k = e.s && SKINS[e.s.skin];
      if (e.s?.you && !e.spoils && e.got.length > 25) this.say(e.s.x, e.s.y - 4, `+${((e.got.length / this.world.land) * 100).toFixed(1)}%`, '#fff', clamp(20 + e.got.length / 60, 22, 44));
      if (e.s && near(e.x, e.y) && e.got.length > 40) this.burst(e.x, e.y, 14, (i) => ({ colour: i % 2 ? k.a : '#fff', vx: Math.cos(i) * (8 + (i % 4) * 4), vy: Math.sin(i) * (8 + (i % 4) * 4), r: 0.5 }));
    } else if (e.type === 'beat') {
      const k = SKINS[e.s.skin]; puff(e.path.slice(-260), [k.a, k.b, k.c], 1); if (near(e.x, e.y)) { this.burst(e.x, e.y, 26, () => ({ star: true, colour: '#ffe04a', vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 0.9, life: 0.9 })); this.shake = Math.max(this.shake, e.s.you || e.by?.you ? 1 : 0.35); }
      if (e.by?.you) this.say(e.x, e.y - 3, 'Got ’em!', '#ffe04a', 34);
    } else if (e.type === 'shed') { this.husks.push({ path: e.path.slice(-Math.ceil(80)), skin: e.s.skin, age: 0 }); e.s.show = 1; if (e.s.you) { this.shake = 0.7; this.say(e.s.x, e.s.y - 4, 'Phew!', '#fff', 34); } }
    else if (e.type === 'bounce') { this.burst(e.x, e.y, 14, () => ({ star: true, colour: '#fff3a0', vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 0.7 })); if (near(e.x, e.y)) this.say(e.x, e.y - 2, 'Bonk!', '#fff', 26); }
    else if (e.type === 'take') { this.burst(e.x, e.y, 12, (i) => ({ colour: i % 2 ? '#fff' : '#ffe04a', vx: Math.cos(i * 0.52) * 14, vy: Math.sin(i * 0.52) * 14, r: 0.4 })); if (e.s.you) this.say(e.x, e.y - 3, POWERS[e.kind].name, '#fff', 22); }
    else if (e.type === 'use') {
      if (e.kind === 'cold') { this.frost = 5; this.froster = e.s; this.burst(e.x, e.y, 60, (i) => ({ colour: i % 3 ? '#d8f4ff' : '#fff', vx: Math.cos(i) * (20 + (i % 5) * 12), vy: Math.sin(i) * (20 + (i % 5) * 12), r: 0.55, life: 1.1, drag: 1.4 })); }
      if (e.kind === 'egg') this.burst(e.x, e.y, 26, (i) => ({ colour: i % 2 ? '#fff6dd' : '#f2d9a4', shard: true, vx: Math.cos(i * 1.3) * (14 + (i % 4) * 7), vy: Math.sin(i * 1.3) * (14 + (i % 4) * 7), r: 0.8, life: 0.9 }));
    } else if (e.type === 'hatch') { e.s.show = 1; e.s.ox = e.s.x; e.s.oy = e.s.y; }
  }

  // ---------------------------------------------------------------- one frame
  frame(dt, alpha, w, h) {
    const W = this.world; this.time += dt; this.alpha = alpha; this.w = w; this.h = h; if (!W) return;
    this.ground.advance(dt);
    let f = this.focus(); if (!f.you && !f.alive) f = this.star = W.ranking()[0] || f;
    const fx = mix(f.ox ?? f.x, f.x, alpha), fy = mix(f.oy ?? f.y, f.y, alpha), title = !W.you;
    const wide = title ? 46 : 33 + 13 * Math.sqrt(W.share(f)) + Math.min(9, f.out ? (f.d - f.trailFrom) * 0.05 : 0), want = Math.min(w, h * 0.72) / wide * (w > h ? 1.12 : 1);
    this.zoom = this.zoom ? mix(this.zoom, want, 1 - Math.exp(-dt * 1.6)) : want;
    const lead = title ? 0 : 3.2, tx = fx + Math.cos(f.a) * lead, ty = fy + Math.sin(f.a) * lead + (title ? -4 : 1.5), k = 1 - Math.exp(-dt * (title ? 1.6 : 6.5));
    if (Math.hypot(tx - this.cam.x, ty - this.cam.y) > 70 && !title) { this.cam.x = tx; this.cam.y = ty; }
    if (f.alive) { this.cam.x = mix(this.cam.x, tx, k); this.cam.y = mix(this.cam.y, ty, k); }
    this.shake = Math.max(0, this.shake - dt * 2.4); const j = calm ? 0 : this.shake * this.shake * 0.8, cam = { x: this.cam.x + Math.sin(this.time * 71) * j, y: this.cam.y + Math.cos(this.time * 83) * j };
    this.ground.draw(cam, this.zoom, this.time, w, h);

    const q = Math.min(2, devicePixelRatio || 1), c = this.c, z = this.zoom; if (this.canvas.width !== Math.round(w * q) || this.canvas.height !== Math.round(h * q)) { this.canvas.width = Math.round(w * q); this.canvas.height = Math.round(h * q); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const o = { x: w / 2 - cam.x * z, y: h / 2 - cam.y * z }; this.o = o; const map = () => c.setTransform(q * z, 0, 0, q * z, q * o.x, q * o.y), flat = () => c.setTransform(q, 0, 0, q, 0, 0);
    this.box = { l: cam.x - w / z / 2 - 4, r: cam.x + w / z / 2 + 4, t: cam.y - h / z / 2 - 4, b: cam.y + h / z / 2 + 4 };
    map(); this.drawScenery(c); this.drawHusks(c, dt); this.drawItems(c);
    const all = W.snakes.filter((s) => s?.alive).sort((a, b) => (a.you ? 1 : 0) - (b.you ? 1 : 0) || a.id - b.id); for (const s of all) this.drawBody(c, s, dt); for (const s of all) this.drawHeadOf(c, s, dt);
    this.drawBits(c, dt); flat(); if (!title) this.drawNames(c, all); this.drawWords(c, dt); if (W.you?.alive && !W.over) { this.drawWarnings(c, all); this.drawStick(c); }
    if (this.frost > 0) { this.frost -= dt; if (this.froster && !this.froster.you) { const a = clamp(this.frost, 0, 1), g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) * 0.55); g.addColorStop(0, 'rgba(190,235,255,0)'); g.addColorStop(1, `rgba(205,240,255,${0.75 * a})`); c.fillStyle = g; c.fillRect(0, 0, w, h); } }
  }
  inBox(x, y, m = 0) { const b = this.box; return x > b.l - m && x < b.r + m && y > b.t - m && y < b.b + m; }
  lift(x, y) { const o = this.ground.shown[Math.floor(y) * N + Math.floor(x)]; return o && o !== SEA ? LIFT : 0; }

  drawScenery(c) {
    for (const s of this.scenery) {
      const name = `${this.theme}-${s.pic}`, im = art[name]; if (!im || !this.inBox(s.x, s.y, 10)) continue; const h = s.size * TALL[name], k = (h * im.width) / im.height;
      c.fillStyle = 'rgba(40,20,60,.2)'; c.beginPath(); c.ellipse(s.x + 0.6, s.y - 0.3, Math.min(k, h) * 0.42, h * 0.11, 0, 0, TAU); c.fill();
      c.save(); c.translate(s.x, s.y); if (s.flip) c.scale(-1, 1); c.drawImage(im, -k / 2, -h, k, h); c.restore();
    }
  }
  drawItems(c) {
    for (const it of this.world.items) {
      if (!this.inBox(it.x, it.y)) continue; const l = this.lift(it.x, it.y), t = this.time * 2.6 + it.id, pop = Math.min(1, it.age * 3), up = 0.9 + Math.sin(t) * 0.3;
      c.save(); c.translate(it.x, it.y - l); c.scale(pop, pop);
      c.fillStyle = 'rgba(40,20,60,.25)'; c.beginPath(); c.ellipse(0.3, 0.9, 1.5, 0.7, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.22; c.beginPath(); c.ellipse(0, 0.7, 2.3 + Math.sin(t) * 0.12, 1.45, 0, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
      c.translate(0, -up); drawPower(c, it.kind, 1.75); c.restore();
    }
  }

  /** Points from tail to head: [x, y, distance along the body]. */
  spine(s, dt) {
    const hx = mix(s.ox ?? s.x, s.x, this.alpha), hy = mix(s.oy ?? s.y, s.y, this.alpha), want = s.out ? Math.max(BODY, s.d - s.trailFrom + 5) : BODY;
    s.show = want >= (s.show ?? 1) ? Math.min(want, (s.show ?? 1) + Math.max(40, want) * dt * 2.5) : Math.max(want, s.show - Math.max(60, s.show * 3.4) * dt);
    if (s.out && want - s.show < 6) s.show = want;
    const p = s.path, from = s.d - s.show, pts = []; let i = p.length - 1; while (i > 0 && p[i - 1][2] > from) i--; i = Math.max(0, i);
    let l = p[i] ? this.lift(p[i][0], p[i][1]) : 0;
    for (; i < p.length; i++) {
      const [x, y, d] = p[i]; if (s.d - d < 0.4 && i > 0) break; const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      l += (this.lift(x, y) - l) * 0.4; const wig = Math.sin(d * 0.62) * 0.42 * clamp((s.d - d - 1.5) / 5, 0, 1);
      pts.push([x - (dy / m) * wig, y + (dx / m) * wig - l, d]);
    }
    s.high = l + (this.lift(hx, hy) - l) * 0.4; pts.push([hx, hy - s.high, s.d]); s.hx = hx; s.hy = hy - s.high; return pts;
  }
  line(c, pts, a, b, dx = 0, dy = 0) { c.beginPath(); for (let i = a; i <= b; i++) c.lineTo(pts[i][0] + dx, pts[i][1] + dy); c.stroke(); }
  drawBody(c, s, dt) {
    const pts = this.spine(s, dt), k = SKINS[s.skin], n = pts.length - 1; if (n < 1) return;
    if (!pts.some(([x, y]) => this.inBox(x, y))) return;
    const R = 2.25, tail = pts[0][2], at = (d) => { let i = 0; while (i < n && pts[i][2] < d) i++; return i; }, thin = Math.max(1, at(tail + Math.min(7, s.show * 0.55))), steps = Math.min(7, thin);
    if (s.safe > 0 && !s.shell) c.globalAlpha = 0.75 + 0.2 * Math.sin(this.time * 14);
    c.lineCap = c.lineJoin = 'round';
    const run = (w, style, dx = 0, dy = 0) => { c.strokeStyle = style; for (let i = 0; i < steps; i++) { c.lineWidth = Math.max(0.15, w * (0.18 + 0.82 * Math.sqrt((i + 0.6) / steps))); this.line(c, pts, Math.floor((i / steps) * thin), Math.floor(((i + 1) / steps) * thin), dx, dy); } c.lineWidth = w; this.line(c, pts, thin, n, dx, dy); };
    run(R * 1.05, 'rgba(40,15,60,.24)', 0.45, 0.75);
    if (s.shell > 0) run(R + 1.5, `rgba(120,235,130,${s.shell < 1.5 && Math.sin(this.time * 18) > 0 ? 0.25 : 0.75})`);
    if (s.chili > 0) run(R + 1.1, `rgba(255,${120 + Math.sin(this.time * 24) * 50},30,.55)`);
    run(R + 0.5, k.b);
    if (k.mark === 6) { for (let i = Math.max(1, 0); i <= n; i++) { c.strokeStyle = hue(pts[i][2] * 0.035); c.lineWidth = i < thin ? R * (0.18 + 0.82 * Math.sqrt(i / thin)) : R; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); } } else run(R, k.a);
    // the pattern down its back
    const gap = [2, 2.7, 1.9, 2.2, 1.7, 2, 99, 2.2, 2.6][k.mark]; let next = Math.ceil((tail + 3) / gap) * gap; c.fillStyle = k.c; c.strokeStyle = k.c;
    for (let i = 1; i < n; i++) {
      if (pts[i][2] < next) continue; next += gap; const [x, y, d] = pts[i]; if (s.d - d < 2.4 || !this.inBox(x, y)) continue;
      const a = Math.atan2(pts[i + 1][1] - pts[i - 1][1], pts[i + 1][0] - pts[i - 1][0]), t = clamp((d - tail) / 7, 0.3, 1); c.save(); c.translate(x, y); c.rotate(a); c.scale(t, t); c.beginPath();
      if (k.mark === 1) { c.moveTo(-0.85, 0); c.lineTo(0, -0.72); c.lineTo(0.85, 0); c.lineTo(0, 0.72); c.fill(); }
      else if (k.mark === 2) { c.lineWidth = 0.55; c.moveTo(0, -0.8); c.quadraticCurveTo(0.45, 0, 0, 0.8); c.stroke(); }
      else if (k.mark === 3) { c.arc(0, Math.round(d / gap) % 2 ? 0.42 : -0.42, 0.4, 0, TAU); c.fill(); }
      else if (k.mark === 4) { c.lineWidth = 0.42; const u = Math.round(d / gap) % 2 ? 1 : -1; c.moveTo(-0.85, u * 0.5); c.lineTo(0.85, -u * 0.5); c.stroke(); }
      else if (k.mark === 5) { const u = Math.round(d / gap) % 2 ? 0 : -0.8; c.rect(-0.8, u, 1.1, 0.8); c.fill(); }
      else if (k.mark === 8) { this.starPath(c, 0.6 + 0.12 * Math.sin(this.time * 4 + d)); c.fill(); }
      else { c.lineWidth = 0.26; c.arc(-0.35, 0, 0.75, -1.1, 1.1); c.stroke(); }
      c.restore();
    }
    run(0.42, 'rgba(255,255,255,.34)', -0.28, -0.5);
    if (s.cold > 0) run(R, 'rgba(170,225,255,.5)');
    c.globalAlpha = 1;
  }
  drawHeadOf(c, s, dt) {
    if (!this.inBox(s.hx, s.hy)) return; s.blink -= dt; if (s.blink < -0.16) s.blink = 1.5 + Math.random() * 4;
    const t = (this.time * 0.6 + s.id * 0.37) % 1, tongue = s.dizzy ? 0 : t < 0.22 ? Math.sin((t / 0.22) * Math.PI) : 0; if (s.safe > 0) c.globalAlpha = 0.78 + 0.2 * Math.sin(this.time * 14);
    c.save(); c.translate(s.hx, s.hy); c.fillStyle = 'rgba(40,15,60,.22)'; c.beginPath(); c.ellipse(0.4, 0.8, 2, 1.8, 0, 0, TAU); c.fill(); c.rotate(s.a); c.scale(1.06, 1.06);
    drawHead(c, s.skin, { look: Math.atan2(Math.sin(s.want - s.a), Math.cos(s.want - s.a)) * 0.9, tongue, blink: s.blink < 0 ? 1 : 0, dizzy: s.dizzy, time: this.time, shell: s.shell > 0, cold: s.cold > 0 }); c.restore(); c.globalAlpha = 1;
    if (s.shell > 0) { c.strokeStyle = 'rgba(190,255,190,.9)'; c.lineWidth = 0.3; c.beginPath(); c.arc(s.hx, s.hy, 3 + Math.sin(this.time * 8) * 0.15, 0, TAU); c.stroke(); }
    if (s.chili > 0 && this.bits.length < 300) { const a = s.a + Math.PI + (Math.random() - 0.5) * 0.9; this.bits.push({ x: s.hx + Math.cos(a) * 1.8, y: s.hy + Math.sin(a) * 1.8, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12 - 2, r: 0.5 + Math.random() * 0.6, life: 0.4, age: 0, drag: 2, colour: ['#ffdf4a', '#ff9a2a', '#ff5a2a'][Math.floor(Math.random() * 3)] }); }
    if (s.dizzy > 0) for (let i = 0; i < 3; i++) { const a = this.time * 6 + (i / 3) * TAU; c.save(); c.translate(s.hx + Math.cos(a) * 2.6, s.hy - 1.6 + Math.sin(a) * 1); c.fillStyle = '#ffe04a'; this.starPath(c, 0.65); c.fill(); c.restore(); }
    if (this.world.leader === s) {
      c.save(); c.translate(s.hx, s.hy - 2.5 + Math.sin(this.time * 3) * 0.12); c.lineJoin = 'round'; c.beginPath(); for (const [x, y] of [[-1.35, 0.5], [-1.6, -1.05], [-0.72, -0.35], [0, -1.5], [0.72, -0.35], [1.6, -1.05], [1.35, 0.5]]) c.lineTo(x, y); c.closePath(); c.strokeStyle = '#9a5a00'; c.lineWidth = 0.5; c.stroke(); c.fillStyle = '#ffd23c'; c.fill(); c.fillStyle = '#ff5a52'; c.beginPath(); c.arc(0, -0.15, 0.3, 0, TAU); c.fill(); c.restore();
    }
  }
  starPath(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? r * 0.46 : r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.closePath(); }
  drawHusks(c, dt) {
    for (const h of this.husks) { h.age += dt; const p = h.path.map(([x, y]) => [x, y - this.lift(x, y)]); if (p.length < 2) continue; c.globalAlpha = clamp(1.6 - h.age, 0, 0.75); c.lineCap = c.lineJoin = 'round'; c.setLineDash([]); c.strokeStyle = '#fff'; c.lineWidth = 2.5; this.line(c, p, 0, p.length - 1); c.strokeStyle = SKINS[h.skin].a; c.lineWidth = 1.7; c.globalAlpha *= 0.5; this.line(c, p, 0, p.length - 1); c.globalAlpha = clamp(1.6 - h.age, 0, 0.8); c.strokeStyle = '#fff'; c.lineWidth = 0.3; c.setLineDash([0.5, 1.1]); this.line(c, p, 0, p.length - 1); c.setLineDash([]); }
    c.globalAlpha = 1; this.husks = this.husks.filter((h) => h.age < 1.6);
  }
  drawBits(c, dt) {
    for (const b of this.bits) {
      b.age += dt; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; const t = 1 - b.age / b.life; if (t <= 0) continue;
      c.fillStyle = b.colour; c.globalAlpha = Math.min(1, t * 2);
      if (b.star) { c.save(); c.translate(b.x, b.y); c.rotate(b.age * 5); this.starPath(c, b.r * (0.4 + t * 0.6)); c.fill(); c.restore(); } else if (b.shard) { c.save(); c.translate(b.x, b.y); c.rotate(b.age * 7); c.beginPath(); c.moveTo(-b.r, 0); c.lineTo(0, -b.r); c.lineTo(b.r * 0.9, b.r * 0.5); c.fill(); c.restore(); } else { c.beginPath(); c.arc(b.x, b.y, b.r * t, 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1; this.bits = this.bits.filter((b) => b.age < b.life);
  }
  text(c, t, x, y, size, colour, edge = 'rgba(45,20,65,.85)') { c.font = `700 ${size}px Fredoka, 'Trebuchet MS', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.24; c.strokeStyle = edge; c.strokeText(t, x, y); c.fillStyle = colour; c.fillText(t, x, y); }
  drawNames(c, all) { for (const s of all) if (!s.you && this.inBox(s.hx, s.hy)) this.text(c, s.name, this.o.x + s.hx * this.zoom, this.o.y + (s.hy - (this.world.leader === s ? 5.2 : 3.6)) * this.zoom, 14, '#fff'); }
  drawWords(c, dt) {
    for (const w of this.words) { w.age += dt; const t = w.age / 1.2; if (t >= 1) continue; const pop = t < 0.15 ? t / 0.15 : 1; c.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; this.text(c, w.text, clamp(this.o.x + w.x * this.zoom, 60, this.w - 60), this.o.y + (w.y - t * 3) * this.zoom, w.size * (0.6 + 0.4 * pop), w.colour); }
    c.globalAlpha = 1; this.words = this.words.filter((w) => w.age < 1.2);
  }
  /** Arrows at the edge of the screen for rivals closing in on your body from out of sight. */
  drawWarnings(c, all) {
    const me = this.world.you; if (!me.out || me.shell > 0) return;
    for (const s of all) {
      if (s === me) continue; const sx = this.o.x + s.hx * this.zoom, sy = this.o.y + s.hy * this.zoom; if (sx > 0 && sx < this.w && sy > 0 && sy < this.h) continue;
      let d = 99; for (let i = me.path.length - 1; i >= 0 && me.path[i][2] > me.trailFrom; i -= 5) d = Math.min(d, Math.hypot(me.path[i][0] - s.x, me.path[i][1] - s.y)); if (d > 26) continue;
      const a = Math.atan2(sy - this.h / 2, sx - this.w / 2), mx = this.w / 2 - 34, my = this.h / 2 - 110, k = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6)), p = 1 + 0.14 * Math.sin(this.time * 12);
      c.save(); c.translate(this.w / 2 + Math.cos(a) * k, this.h / 2 + Math.sin(a) * k); c.rotate(a); c.scale(p, p); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-12, -17); c.lineTo(15, 0); c.lineTo(-12, 17); c.lineTo(-5, 0); c.closePath(); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#f02b3a'; c.fill(); c.restore();
    }
  }
  drawStick(c) {
    const s = this.stick; if (!s) return; c.fillStyle = 'rgba(255,255,255,.16)'; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, 46, 0, TAU); c.fill(); c.stroke();
    const m = Math.hypot(s.dx, s.dy), k = m > 40 ? 40 / m : 1; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(s.x + s.dx * k, s.y + s.dy * k, 21, 0, TAU); c.fill();
  }
}
