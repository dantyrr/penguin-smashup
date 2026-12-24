// Draws the world: pre-rendered 3D sprites on a canvas, over a WebGL sea.
import { STAGES, AX, AY, SEA, iceRadius, outline } from './ice.js';
import { TEAMS } from './data.js';

const GROUND = Math.sin((48 * Math.PI) / 180), UP = Math.cos((48 * Math.PI) / 180);   // camera tilt used in art/lib.py
const PEN = { width: 3.7, foot: 1.12 * Math.cos((31 * Math.PI) / 180) };                // sprite framing used in art/render_sprites.py
const ICE_W = 14.6, ICE_CY = -0.4;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- pictures
let sheet = {}; const atlases = {}, pictures = {};
const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${src}`)); i.src = src; });

export async function loadArt(onProgress) {
  const res = await fetch('assets/sprites.json');
  if (!res.ok) throw new Error('Could not load assets/sprites.json');
  sheet = await res.json();
  const jobs = [
    ...sheet.atlases.map((n) => [atlases, n, `assets/${n}.webp`]),
    ...STAGES.map((_, i) => [pictures, `ice${i}`, `assets/ice${i}.webp`]),
  ];
  let done = 0;
  await Promise.all(jobs.map(async ([into, k, src]) => { into[k] = await image(src); onProgress(++done / jobs.length); }));
}

/** Draw a trimmed frame as if it still filled its original square, `size` wide, centred on 0,0. */
function frame(g, name, size) {
  const f = sheet.frames[name];
  if (!f) return;
  const [a, x, y, w, h, ox, oy, s] = f, k = size / s;
  g.drawImage(atlases[sheet.atlases[a]], x, y, w, h, -size / 2 + ox * k, -size / 2 + oy * k, w * k, h * k);
}

/** A big penguin (with hat) or an item for the menus. */
export function portrait(canvas, names, zoom = 1, dy = 0) {
  const s = canvas.width = canvas.height = 480, g = canvas.getContext('2d');
  g.clearRect(0, 0, s, s); g.translate(s / 2, s / 2 + dy * s); g.scale(zoom, zoom); g.imageSmoothingQuality = 'high';
  for (const n of names) if (n) frame(g, n, s);
}
export const penguinArt = (team, pose, hat) => [`big_${TEAMS[team].key}_${pose}`, hat && `big_${hat}_${pose}`];

// ---------------------------------------------------------------- the sea
const SEA_SHADER = `precision mediump float;
uniform vec2 res; uniform float t; uniform vec2 c; uniform float u;
float n(vec2 p){ return sin(p.x+sin(p.y*1.3+t*.35))*sin(p.y*1.1+sin(p.x*.9-t*.28)); }
void main(){
  vec2 p=(gl_FragCoord.xy-c)/u; p.y/=.743;
  float a=n(p*.55)+.6*n(p*1.05+4.)+.35*n(p*2.1-t*.12);
  float web=smoothstep(.16,.0,abs(a*.5+.12*sin(t*.5+p.x*.4)));
  float d=length(p*vec2(1.,.8));
  vec3 deep=vec3(.110,.480,.640), mid=vec3(.200,.660,.770), pale=vec3(.460,.850,.885);
  vec3 col=mix(mid,deep,smoothstep(5.,17.,d+a*.8));
  col=mix(col,pale,web*.26*smoothstep(20.,4.,d));
  col+=vec3(.10,.09,.05)*smoothstep(.6,1.5,a)*.6;
  vec2 q=gl_FragCoord.xy/res;
  col=mix(col,vec3(1.,.83,.66),smoothstep(.62,1.12,q.y)*.42);
  float gl=pow(max(0.,n(p*2.3+t*.16)),22.); col+=vec3(1.,.93,.78)*gl*.55*smoothstep(.35,1.,q.y);
  gl_FragColor=vec4(col,1.);
}`;

function makeSea(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;                                        // the CSS gradient behind it shows instead
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, SEA_SHADER));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['res', 't', 'c', 'u'].map((k) => [k, gl.getUniformLocation(p, k)]));
  return (t, cx, cy, ppu) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform1f(U.t, t);
    gl.uniform2f(U.c, cx, canvas.height - cy); gl.uniform1f(U.u, ppu);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// ---------------------------------------------------------------- soft dabs of snow, shadow and light
function dab(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, col]) => r.addColorStop(o, col));
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
}
const SHADOW = dab([[0, 'rgba(38,66,120,.50)'], [0.45, 'rgba(38,66,120,.34)'], [1, 'rgba(38,66,120,0)']]);
const PUFF = dab([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
const GLOW = dab([[0, 'rgba(255,236,170,.95)'], [0.4, 'rgba(255,214,120,.45)'], [1, 'rgba(255,200,90,0)']]);

// ---------------------------------------------------------------- the view
export class View {
  constructor(canvas, seaCanvas) {
    this.canvas = canvas; this.g = canvas.getContext('2d'); this.seaCanvas = seaCanvas; this.sea = makeSea(seaCanvas);
    this.stage = 0; this.zoomStage = 0; this.shake = 0; this.t = 0; this.pad = { top: 96, bottom: 190 };
    this.actors = new Map(); this.bits = []; this.words = []; this.chunks = null; this.rings = []; this.swimmers = [];
    this.flakes = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), w: Math.random() * TAU }));
    this.quality = Math.min(window.devicePixelRatio || 1, 3); this.slow = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize(); addEventListener('resize', () => this.resize());
  }

  resize() {
    this.w = this.canvas.clientWidth || innerWidth; this.h = this.canvas.clientHeight || innerHeight;
    this.canvas.width = Math.round(this.w * this.quality); this.canvas.height = Math.round(this.h * this.quality);
    const q = Math.min(1, this.quality) * 0.75;
    this.seaCanvas.width = Math.round(this.w * q); this.seaCanvas.height = Math.round(this.h * q); this.seaScale = q;
    this.fit(true);
  }

  /** Zoom so the current iceberg fills the space between the scoreboard and the cards. */
  fit(now) {
    const k = STAGES[0] + (STAGES[Math.round(this.zoomStage)] - STAGES[0]) * 0.55, open = this.h - this.pad.top - this.pad.bottom;
    const want = Math.min(this.w / (2 * AX * 1.075 * k + 0.5), open / (2 * AY * GROUND * k + 2.6), 74);
    const cy = this.pad.top + open / 2 + 0.25 * want;
    this.target = { ppu: want, cx: this.w / 2, cy };
    if (now || !this.ppu) Object.assign(this, this.target);
  }

  sx(x) { return this.cx + x * this.ppu; }
  sy(y, z = 0) { return this.cy + (y * GROUND - z * UP) * this.ppu; }
  toWorld(px, py) { return { x: (px - this.cx) / this.ppu, y: (py - this.cy) / (this.ppu * GROUND) }; }

  reset(stage = 0) {
    this.stage = this.zoomStage = stage; this.actors.clear(); this.bits = []; this.words = []; this.chunks = null; this.rings = []; this.swimmers = []; this.shake = 0;
    this.fit(true);
  }

  actor(b) {
    let a = this.actors.get(b.id);
    if (!a) this.actors.set(b.id, a = { dir: 0, want: 0, look: 0, lookT: Math.random() * 3, blinkT: Math.random() * 4, pose: 'stand', oof: 0, spin: 0, squash: 0, sv: 0, size: 1, saved: 0, roll: 0, pop: 0 });
    return a;
  }

  // ---- reactions to what happened in the smash
  hit(e) {
    const k = clamp(e.force / 9, 0.1, 1);
    this.shake = Math.max(this.shake, this.calm ? 0 : k * 7);
    for (const b of [e.a, e.b]) if (b.kind === 'penguin') { const a = this.actor(b); a.sv -= 5 * k; if (e.force > 2.2) { a.oof = 0.35 + 0.35 * k; a.spin = (Math.random() < 0.5 ? -1 : 1) * (4 + 14 * k); } }
    const n = Math.round(4 + 8 * k);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random(), v = 2 + 4 * k; this.bits.push({ kind: i % 3 ? 'puff' : 'star', x: e.x, y: e.y, z: 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 3, life: 0.5 + Math.random() * 0.3, t: 0, s: 0.16 + 0.2 * k, r: Math.random() * TAU }); }
    if (e.force > 5 && !this.words.some((w) => w.t < 0.45)) this.say(['BONK!', 'BOP!', 'OOF!', 'WHUMP!'][Math.floor(Math.random() * 4)], e.x, e.y, '#fff', '#3b2f55', 0.8 + 0.3 * k);
  }
  splash(x, y, big = 1) {
    for (let i = 0; i < 16 * big; i++) { const a = Math.random() * TAU, v = Math.random() * 2.4 * big; this.bits.push({ kind: 'drop', x, y, z: SEA, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 5 + Math.random() * 5 * big, life: 0.9, t: 0, s: 0.10 + Math.random() * 0.13 }); }
    for (let i = 0; i < 3; i++) this.rings.push({ x, y, t: -i * 0.16, s: big });
  }
  puff(x, y, n = 1, s = 0.2) { for (let i = 0; i < n; i++) this.bits.push({ kind: 'puff', x: x + (Math.random() - 0.5) * 0.7, y: y + (Math.random() - 0.5) * 0.5, z: 0.05, vx: (Math.random() - 0.5), vy: (Math.random() - 0.5), vz: 0.8 + Math.random(), life: 0.45, t: 0, s: s * (0.7 + Math.random() * 0.6) }); }
  confetti(team) {
    const cols = [TEAMS[team].colour, '#ffc83d', '#fff6e8', '#3fc1b0', '#ff8fa9'];
    for (let i = 0; i < 90; i++) this.bits.push({ kind: 'paper', x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.5) * 6, z: 9 + Math.random() * 9, vx: Math.random() - 0.5, vy: 0, vz: -2.4 - Math.random() * 1.4, life: 6, t: 0, s: 0.13 + Math.random() * 0.1, r: Math.random() * TAU, col: cols[i % cols.length] });
  }
  say(text, x, y, fill, edge, s = 1) { this.words.push({ text, x, y, fill, edge, s, t: 0 }); }

  /** The outer ring of the old iceberg cracks into wedges that drift off and sink. */
  breakTo(stage) {
    const from = this.stage, n = 13, cut = [], j = Math.random() * TAU;
    for (let i = 0; i < n; i++) cut.push(j + ((i + (Math.random() - 0.5) * 0.45) / n) * TAU);
    this.chunks = { from, to: stage, t: 0, parts: cut.map((a, i) => ({ a, b: i === n - 1 ? cut[0] + TAU : cut[i + 1], wait: Math.random() * 0.35, tilt: (Math.random() - 0.5) * 0.22 })) };
    this.stage = stage; this.zoomStage = stage; this.shake = Math.max(this.shake, this.calm ? 0 : 6); this.fit();
    for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, r = iceRadius(a, stage); this.bits.push({ kind: 'puff', x: r * Math.cos(a), y: -r * Math.sin(a), z: 0, vx: Math.cos(a) * 1.2, vy: -Math.sin(a) * 1.2, vz: 1.5 + Math.random() * 2, life: 0.7, t: 0, s: 0.25 }); }
  }

  /** Knocked-out penguins paddle to the back and cheer from the water. */
  swim(b, x, y) {
    const n = this.swimmers.length, side = b.team === 0 ? -1 : 1, mine = this.swimmers.filter((s) => s.team === b.team).length;
    this.swimmers.push({ team: b.team, x, y, slot: { side, i: mine }, t: 0, id: b.id, n });
  }

  // ------------------------------------------------------------ drawing
  draw(dt, scene) {
    this.t += dt;
    if (dt > 0.024 && dt < 0.2) { if (++this.slow > 90 && this.quality > 1.25) { this.quality *= 0.8; this.slow = 0; this.resize(); } } else this.slow = Math.max(0, this.slow - 1);
    const e = 1 - Math.exp(-dt * 3.2);
    for (const k of ['ppu', 'cx', 'cy']) this[k] += (this.target[k] - this[k]) * e;
    if (this.sea) this.sea(this.t, this.cx * this.seaScale, this.cy * this.seaScale, this.ppu * this.seaScale);
    const g = this.g, q = this.quality;
    this.shake *= Math.exp(-dt * 7);
    g.setTransform(q, 0, 0, q, (Math.random() - 0.5) * this.shake * q, (Math.random() - 0.5) * this.shake * q);
    g.clearRect(-20, -20, this.w + 40, this.h + 40); g.imageSmoothingQuality = 'high';
    this.scenery(g);
    this.ripples(g, dt);
    const { world, aiming } = scene;
    const falling = world.bodies.filter((b) => b.state === 'falling'), back = (b) => b.y < 0;
    for (const s of this.swimmers) this.swimmer(g, s, dt);
    if (world.walrus && world.walrus.z < -0.05 && back(world.walrus)) this.walrus(g, world.walrus);
    for (const b of falling) if (back(b)) this.body(g, b, dt, scene);
    this.iceberg(g, dt);
    if (scene.crack !== undefined) this.crackLine(g, scene.crack);
    for (const b of world.bananas) if (!b.used) this.item(g, 'banana', b.x, b.y, 1.9 * (b.pop ? 1 : 1), 0.35, 38);
    for (const c of world.coins) if (!c.taken) this.coin(g, c);
    if (aiming) for (const a of aiming.arrows) this.arrow(g, a);
    const list = world.bodies.filter((b) => b.state === 'ice');
    for (const b of list) this.shadow(g, b.x, b.y, b.r * this.actor(b).size * (b.giant ? 1 / 1.55 : 1));
    if (world.walrus && world.walrus.z >= -0.05) { list.push(world.walrus); this.shadow(g, world.walrus.x, world.walrus.y, 1.9); }
    list.sort((a, b) => a.y - b.y);
    for (const b of list) b.kind === 'walrus' ? this.walrus(g, b) : this.body(g, b, dt, scene);
    for (const b of falling) if (!back(b)) this.body(g, b, dt, scene);
    if (world.walrus && world.walrus.z < -0.05 && !back(world.walrus)) this.walrus(g, world.walrus);
    this.particles(g, dt);
    this.snowfall(g, dt);
    this.wordsUp(g, dt);
  }

  scenery(g) {
    const w = this.w, u = Math.min(1.25, Math.max(0.8, w / 390)), b = (k) => Math.sin(this.t * 0.8 + k * 2) * 2.2;
    const top = this.pad.top, put = (n, x, y, s) => { g.save(); g.translate(x, y); frame(g, n, s); g.restore(); };
    const wide = w > 700;
    put('floe3', wide ? w * 0.5 - 330 : w - 62 * u, top + 30 + b(0), 172 * u);
    put('floe2', wide ? w * 0.5 + 340 : 42 * u, top + 16 + b(1), 124 * u);
    put('floe0', wide ? w * 0.5 + 420 : w - 26 * u, this.h - this.pad.bottom + 4 + b(2), 92 * u);
    put('floe1', wide ? w * 0.5 - 420 : 22 * u, this.h - this.pad.bottom - 22 + b(3), 82 * u);
  }

  ripples(g, dt) {
    g.lineWidth = 2;
    const R = (this.t * 0.35) % 1;
    for (let i = 0; i < 2; i++) {                                 // slow rings around the iceberg
      const k = (R + i * 0.5) % 1;
      this.path(g, outline(this.stage, 90, 0.35 + k * 1.1), SEA); g.strokeStyle = `rgba(255,255,255,${0.32 * (1 - k)})`; g.stroke();
    }
    for (const r of this.rings) {
      r.t += dt; if (r.t < 0) continue;
      const k = r.t / 1.1, s = (0.4 + 2.2 * k) * r.s * this.ppu;
      g.beginPath(); g.ellipse(this.sx(r.x), this.sy(r.y, SEA), s, s * GROUND, 0, 0, TAU); g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; g.lineWidth = 3 * (1 - k) + 0.5; g.stroke();
    }
    this.rings = this.rings.filter((r) => r.t < 1.1);
  }

  path(g, pts, z = 0) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(this.sx(x), this.sy(y, z)) : g.moveTo(this.sx(x), this.sy(y, z)))); g.closePath(); }

  icePicture(g, stage) {
    const s = ICE_W * this.ppu;
    g.drawImage(pictures[`ice${stage}`], this.cx - s / 2, this.cy + ICE_CY * -UP * this.ppu - s / 2, s, s);
  }

  iceberg(g, dt) {
    this.icePicture(g, this.stage);
    const c = this.chunks;
    if (!c) return;
    c.t += dt;
    for (const p of c.parts) {
      const k = clamp((c.t - p.wait) / 1.9, 0, 1), m = (p.a + p.b) / 2, out = ease(k) * 1.5, sink = ease(clamp(k * 1.5 - 0.35, 0, 1)) * 1.8;
      if (k >= 1) continue;
      g.save(); g.globalAlpha = 1 - ease(clamp(k * 1.7 - 0.7, 0, 1));
      const mx = this.sx(Math.cos(m) * 5), my = this.sy(-Math.sin(m) * 5);
      g.translate(Math.cos(m) * out * this.ppu, (-Math.sin(m) * out * GROUND + sink * UP) * this.ppu);
      g.translate(mx, my); g.rotate(p.tilt * ease(k)); g.translate(-mx, -my);
      g.beginPath();
      const N = 10;
      for (let i = 0; i <= N; i++) { const a = p.a + ((p.b - p.a) * i) / N, r = iceRadius(a, c.to); g.lineTo(this.sx(r * Math.cos(a)), this.sy(-r * Math.sin(a))); }
      for (let i = N; i >= 0; i--) { const a = p.a + ((p.b - p.a) * i) / N, r = iceRadius(a, c.from) + 0.35, f = Math.max(0, -Math.sin(a)); g.lineTo(this.sx((r + 0.2) * Math.cos(a)), this.sy(-r * Math.sin(a), -3.4 * f - 0.6 * (1 - Math.abs(Math.sin(a))))); }
      g.closePath(); g.clip(); this.icePicture(g, c.from); g.restore();
    }
    if (c.t > 2.4) this.chunks = null;
  }

  crackLine(g, stage) {
    const pts = outline(stage, 90).map(([x, y], i) => { const j = 1 + (((i * 7919) % 13) / 13 - 0.5) * 0.035; return [x * j, y * j]; });
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.4);
    g.save(); g.lineJoin = 'round';
    this.path(g, pts); const rim = outline(this.stage, 90, -0.05).reverse();
    rim.forEach(([x, y], i) => (i ? g.lineTo(this.sx(x), this.sy(y)) : g.moveTo(this.sx(x), this.sy(y)))); g.closePath();
    g.fillStyle = `rgba(255,120,96,${0.05 + 0.08 * pulse})`; g.fill('evenodd');
    this.path(g, pts.map(([x, y]) => [x, y + 0.05])); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.09 * this.ppu; g.stroke();
    this.path(g, pts); g.strokeStyle = '#4f9cc7'; g.lineWidth = 0.055 * this.ppu; g.stroke();
    g.beginPath();
    pts.forEach(([x, y], i) => { if (i % 5) return; const k = 1 + (0.02 + ((i * 31) % 7) * 0.007) * (i % 2 ? -1 : 1), t = ((i * 13) % 5 - 2) * 0.02; g.moveTo(this.sx(x), this.sy(y)); g.lineTo(this.sx(x * k - y * t), this.sy(y * k + x * t)); });
    g.lineWidth = 0.04 * this.ppu; g.stroke(); g.restore();
  }

  shadow(g, x, y, r, k = 1) {
    const s = r * 1.55 * this.ppu; g.globalAlpha = k;
    g.drawImage(SHADOW, this.sx(x + 0.16) - s, this.sy(y - 0.12) - s * 0.62, s * 2, s * 1.24); g.globalAlpha = 1;
  }

  item(g, name, x, y, width, cz, tilt, z = 0) {
    this.shadow(g, x, y, width * 0.30, 0.8);
    g.save(); g.translate(this.sx(x), this.sy(y, z) - cz * Math.cos((tilt * Math.PI) / 180) * this.ppu * (width / 2.8)); frame(g, name, width * this.ppu); g.restore();
  }

  coin(g, c) {
    const bob = 0.12 + 0.08 * Math.sin(this.t * 3 + c.x), s = 1.05 * this.ppu;
    this.shadow(g, c.x, c.y, 0.30, 0.7);
    g.save(); g.translate(this.sx(c.x), this.sy(c.y, bob) - 0.5 * this.ppu); frame(g, `coin_${String(Math.floor(this.t * 9 + c.x * 3) & 7).padStart(2, '0')}`, s); g.restore();
  }

  body(g, b, dt, scene) {
    const a = this.actor(b), sp = Math.hypot(b.vx, b.vy);
    if (b.kind === 'ball') {
      const h = Math.round(Math.atan2(b.vx || (scene.aiming?.look?.[b.id]?.dx ?? 0), b.vy || (scene.aiming?.look?.[b.id]?.dy ?? 1)) / (Math.PI / 4));
      a.roll += (sp * dt) / b.r / (Math.PI / 4); a.pop = Math.min(1, a.pop + dt * 5);
      const s = 2.0 * this.ppu * ease(a.pop);
      g.save(); g.translate(this.sx(b.x), this.sy(b.y, b.z) - 0.8 * Math.cos((31 * Math.PI) / 180) * this.ppu); frame(g, `ball${((h % 8) + 8) % 8}_${String(Math.floor(a.roll) & 7).padStart(2, '0')}`, s); g.restore();
      return;
    }
    // which way to face, and how
    a.oof = Math.max(0, a.oof - dt); a.saved = Math.max(0, a.saved - dt);
    const look = scene.aiming?.look?.[b.id];
    let pose = 'stand', heading = null;
    if (b.state === 'falling') { pose = 'oof'; a.dir += a.spin * dt * 0.8; }
    else if (a.oof > 0 && sp > 0.5) { pose = 'oof'; a.dir += a.spin * dt; }
    else if (sp > 1.1) { pose = 'slide'; heading = Math.atan2(b.vx, b.vy); }
    else if (a.saved > 0) pose = 'oof';
    else if (look) heading = Math.atan2(look.dx, look.dy);
    else {
      a.lookT -= dt; if (a.lookT < 0) { a.lookT = 1.5 + Math.random() * 3.5; a.look = (Math.floor(Math.random() * 5) - 2) * (Math.PI / 8); }
      heading = a.look;
    }
    if (heading !== null) { let d = ((heading - a.dir + Math.PI) % TAU + TAU) % TAU - Math.PI; a.dir += d * (1 - Math.exp(-dt * (pose === 'slide' ? 24 : 9))); }
    const k = ((Math.round(a.dir / (Math.PI / 8)) % 16) + 16) % 16;
    a.blinkT -= dt; if (a.blinkT < -0.13) a.blinkT = 1.5 + Math.random() * 4;
    const nn = String(k).padStart(2, '0'), key = TEAMS[b.team].key;
    const shut = pose === 'stand' && a.blinkT < 0 && (k < 2 || k === 15);
    const cheer = scene.cheer === b.team && b.state === 'ice';
    // squash is a little spring; giants grow with a wobble
    const goal = b.giant ? 1.62 : 1; a.sv += ((1 - a.squash - 1) * 190 - a.sv * 13) * dt; a.squash += a.sv * dt; a.size += (goal - a.size) * (1 - Math.exp(-dt * 9));
    const breathe = pose === 'stand' ? Math.sin(this.t * 2.6 + b.id) * 0.018 : 0, pull = look?.p ? look.p * 0.13 : 0;
    const hop = cheer ? Math.abs(Math.sin(this.t * 6 + b.id)) * 0.55 : 0, tip = a.saved > 0 ? Math.sin(this.t * 26) * 0.16 * a.saved : 0;
    const s = PEN.width * this.ppu * a.size;
    g.save(); g.translate(this.sx(b.x), this.sy(b.y, b.z + hop)); g.rotate(tip);
    g.scale(1 - (a.squash - breathe) * 0.6 + pull * 0.6, 1 + a.squash + breathe - pull); g.translate(0, (-PEN.foot * s) / PEN.width);
    const hat = scene.hats[b.team];
    if (cheer) { frame(g, `big_${key}_cheer`, s); if (hat) frame(g, `big_${hat}_cheer`, s); }
    else { frame(g, shut ? `${key}_blink_${nn}` : `${key}_${pose}_${nn}`, s); if (hat) frame(g, `hat_${hat}_${pose}_${nn}`, s); }
    g.restore();
    if (pose === 'slide' && sp > 3 && Math.random() < dt * 26) this.puff(b.x - b.vx * 0.08, b.y - b.vy * 0.08);
    if (a.saved > 0) { const z = clamp(a.saved * 3, 0, 1); g.save(); g.globalAlpha = z; g.translate(this.sx(b.x), this.sy(b.y, 1.0)); g.rotate(Math.sin(this.t * 5) * 0.12); frame(g, 'buoy', 3.1 * this.ppu); g.restore(); }
  }

  walrus(g, w) {
    const k = ((Math.round(w.heading / (Math.PI / 4)) % 8) + 8) % 8, step = Math.floor(w.t * 3.2) & 1, hop = w.phase === 'walk' ? Math.abs(Math.sin(w.t * 3.2 * Math.PI)) * 0.14 : 0;
    const s = 5.6 * this.ppu;
    g.save(); g.translate(this.sx(w.x), this.sy(w.y, w.z + hop) - 1.45 * Math.cos((31 * Math.PI) / 180) * this.ppu);
    if (w.z < 0) { const cut = this.sy(w.y, SEA) - this.sy(w.y, w.z + hop) + 1.45 * Math.cos((31 * Math.PI) / 180) * this.ppu; g.beginPath(); g.rect(-s, -s * 2, s * 2, s * 2 + cut + 0.5 * this.ppu); g.clip(); }
    frame(g, `walrus${step}_${String(k).padStart(2, '0')}`, s); g.restore();
    if (w.phase === 'walk') for (let i = 0; i < 3; i++) {                                // dreaming
      const z = (this.t * 0.55 + i / 3) % 1; g.globalAlpha = Math.sin(z * Math.PI); this.text(g, 'z', this.sx(w.x + 0.7 + z * 0.9), this.sy(w.y, 3.1 + z * 1.7), (0.45 + z * 0.5) * this.ppu, '#fff', '#4b6fb0'); g.globalAlpha = 1;
    }
  }

  swimmer(g, s, dt) {
    s.t += dt;
    const top = Math.max(this.toWorld(0, this.pad.top + 34).y - SEA * UP / GROUND, Math.min(this.toWorld(0, this.pad.top + 96).y - SEA * UP / GROUND, -iceRadius(Math.PI / 2, this.stage) - 1.5)), tx = s.slot.side * (0.75 + s.slot.i * 1.55), ty = top;
    if (s.t > 0.5) { const dx = tx - s.x, dy = ty - s.y, r = iceRadius(Math.atan2(-s.y, s.x), this.stage) + 1.3, d = Math.hypot(s.x, s.y); const v = Math.min(1, dt * 1.6); s.x += dx * v; s.y += dy * v; if (d < r) { const o = Math.sign(s.x || s.slot.side); s.x += o * dt * 7; } }
    const side = this.w / 2 / this.ppu - 0.8; if (s.t > 0.5) s.x = clamp(s.x, -side, side);
    const rise = ease(clamp(s.t * 1.6 - 0.4, 0, 1)), bob = Math.sin(this.t * 2.2 + s.n) * 0.07, size = PEN.width * this.ppu * 0.8, x = this.sx(s.x), y = this.sy(s.y, SEA);
    if (rise <= 0) return;
    g.save(); g.beginPath(); g.rect(x - size, y - size * 2, size * 2, size * 2); g.clip();
    g.translate(x, y - (PEN.foot * size) / PEN.width + size * (0.115 + (1 - rise) * 0.5 - bob)); const key = TEAMS[s.team].key, blink = (this.t + s.n) % 3.4 < 0.14;
    frame(g, blink ? `${key}_blink_00` : `${key}_stand_00`, size); const hat = this.hats?.[s.team]; if (hat) frame(g, `hat_${hat}_stand_00`, size); g.restore();
    const w = 0.80 * this.ppu * rise; g.beginPath(); g.ellipse(x, y, w, w * 0.34, 0, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.ellipse(x, y, w * (1.2 + bob * 2), w * 0.45, 0, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
  }

  /** Dots along the ice to the spot where the penguin would stop. */
  arrow(g, a) {
    const n = Math.max(3, Math.round(a.dist / 0.55)), col = TEAMS[a.team].colour, x1 = a.x + a.dx * a.dist, y1 = a.y + a.dy * a.dist, u = this.ppu;
    g.save();
    for (const pass of [0, 1]) for (let i = 1; i < n; i++) {
      const k = (i + (this.calm ? 0 : (this.t * 1.6) % 1)) / n; if (k * a.dist < a.r * 0.9) continue;
      const r = (0.13 + 0.06 * k) * u + (pass ? 0 : 2.5); g.beginPath(); g.ellipse(this.sx(a.x + a.dx * a.dist * k), this.sy(a.y + a.dy * a.dist * k), r, r * GROUND, 0, 0, TAU); g.fillStyle = pass ? col : '#fff'; g.fill();
    }
    const h = Math.atan2(a.dy * GROUND, a.dx), hx = this.sx(x1), hy = this.sy(y1), L = 0.62 * u;
    g.translate(hx, hy); g.rotate(h); g.beginPath(); g.moveTo(L * 0.75, 0); g.lineTo(-L * 0.45, -L * 0.62); g.lineTo(-L * 0.18, 0); g.lineTo(-L * 0.45, L * 0.62); g.closePath();
    g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(); g.fillStyle = g.strokeStyle = col; g.lineWidth = 2; g.fill(); g.stroke(); g.restore();
    if (a.off) this.text(g, '!', hx, hy - 0.75 * u, 0.9 * u, '#ff5a4d', '#fff');
  }

  ring(g, b, col) {
    const k = this.calm ? 0.5 : (this.t * 0.9) % 1, r = b.r * (1.05 + 0.35 * k) * this.ppu;
    g.beginPath(); g.ellipse(this.sx(b.x), this.sy(b.y), r, r * GROUND, 0, 0, TAU); g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
  }

  particles(g, dt) {
    for (const p of this.bits) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind !== 'paper') p.vz -= (p.kind === 'puff' ? 5 : 16) * dt;
      const k = p.t / p.life, x = this.sx(p.x + (p.kind === 'paper' ? Math.sin(p.t * 3 + p.r) * 0.3 : 0)), y = this.sy(p.y, p.z), s = p.s * this.ppu; if (k >= 1) continue;
      g.globalAlpha = 1 - k * k;
      if (p.kind === 'puff') { const q = s * (1 + k * 1.4); g.drawImage(PUFF, x - q, y - q, q * 2, q * 2); }
      else if (p.kind === 'drop') { g.fillStyle = '#e9fbff'; g.beginPath(); g.arc(x, y, s * (1 - k * 0.6), 0, TAU); g.fill(); }
      else if (p.kind === 'star') { g.save(); g.translate(x, y); g.rotate(p.r + p.t * 5); g.drawImage(GLOW, -s * 1.8, -s * 1.8, s * 3.6, s * 3.6); g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffd24a'; g.fill(); g.restore(); }
      else { g.save(); g.translate(x, y); g.rotate(p.r + p.t * 2); g.scale(1, Math.cos(p.t * 5 + p.r)); g.fillStyle = p.col; g.fillRect(-s, -s * 0.6, s * 2, s * 1.2); g.restore(); }
    }
    g.globalAlpha = 1; this.bits = this.bits.filter((p) => p.t < p.life);
  }

  snowfall(g, dt) {
    if (this.calm) return;
    for (const f of this.flakes) {
      f.y += dt * 0.035 * f.s; f.x += Math.sin(this.t * 0.7 + f.w) * dt * 0.012; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const r = 2.6 * f.s; g.globalAlpha = 0.75; g.drawImage(PUFF, f.x * this.w - r, f.y * this.h - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }

  text(g, s, x, y, size, fill, edge) {
    g.font = `600 ${size}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = edge; g.lineWidth = size * 0.26; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y);
  }

  wordsUp(g, dt) {
    for (const w of this.words) {
      w.t += dt; const k = w.t / 1.05; if (k >= 1) continue;
      const pop = k < 0.18 ? 0.4 + (k / 0.18) * 0.75 : 1.15 - Math.min(0.15, (k - 0.18) * 0.8);
      const size = 30 * w.s * pop, half = size * w.text.length * 0.34;
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; this.text(g, w.text, clamp(this.sx(w.x), half + 6, this.w - half - 6), this.sy(w.y, 2.6 + k * 1.1), size, w.fill, w.edge);
    }
    g.globalAlpha = 1; this.words = this.words.filter((w) => w.t < 1.05);
  }
}
