// The island, the sea and everyone's land, drawn by the graphics chip.
// Without WebGL it falls back to a plainer picture that plays the same.
import { N, SEA } from './world.js';
import { SKINS } from './data.js';

export const LIFT = 0.95;            // how high claimed land stands, in squares
export const THEMES = {
  meadow: { kind: 0, ground: ['#a5da5c', '#8acb4c'], rim: '#ffe6ad', sea: ['#2cc0d0', '#1590b4'], foam: '#f2fffb', page: '#1590b4' },
  dunes: { kind: 1, ground: ['#f7d08a', '#eebb69'], rim: '#fff0cc', sea: ['#22b8a8', '#0f8290'], foam: '#eafff4', page: '#0f8290' },
  volcano: { kind: 2, ground: ['#5a5068', '#473e56'], rim: '#2f283c', sea: ['#ff7a1c', '#c2240c'], foam: '#ffe45c', page: '#a81f10' },
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
const FRAG = `
precision highp float;
uniform sampler2D map, pal, fuzz;
uniform vec2 res, cam, wave0, wave1, wave2;
uniform vec3 gA, gB, rim, seaA, seaB, foam;
uniform float zoom, time, size, kind;
const float N = ${N}., H = ${LIFT};

float shore(vec2 p) {                        // squares from the water's edge; above 0 is land
  vec2 q = p - N * .5; float a = atan(q.y, q.x);
  return size * (1. + wave0.x * sin(a * 2. + wave0.y) + wave1.x * sin(a * 3. + wave1.y) + wave2.x * sin(a * 4. + wave2.y)) - length(q);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { return texture2D(fuzz, p / 64.).r; }

float at(vec2 c) { return floor(texture2D(map, (c + .5) / N).r * 255. + .5); }
// Who owns this spot, with the squares' corners rounded off. x: owner, y: how far from a border (0 to 1)
vec2 owner(vec2 p) {
  vec2 c = floor(p), f = p - c - .5; vec4 mid = texture2D(map, (c + .5) / N); float a = floor(mid.r * 255. + .5), b = 254., e = 254.;
  if (mid.b < .5 && a < 200.) return vec2(a, 1.);            // the middle of someone's land: nothing to smooth
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {     // at most three owners meet here
    float v = at(c + vec2(float(i), float(j))); if (v > 200. || v == a) continue; if (b > 200.) b = v; else if (v != b) e = v;
  }
  float sa = 0., sb = 0., se = 0., all = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 o = vec2(float(i), float(j)); float v = at(c + o); if (v > 200.) continue;
    vec2 k = max(vec2(0.), 1. - (o - f) * (o - f) / 6.25); float w = k.x * k.x * k.y * k.y; all += w;
    if (v == a) sa += w; else if (v == b) sb += w; else if (v == e) se += w;
  }
  float who = a > 200. ? 0. : a, top = a > 200. ? -1. : sa; if (sb > top) { top = sb; who = b; } if (se > top) { top = se; who = e; } if (who > 200.) who = 0.;
  return vec2(who, all > 0. ? clamp(2. * top / all - 1., 0., 1.) : 1.);
}

float glow(vec2 p) {                         // fresh land's shine, blended between squares
  vec2 q = p - .5, c = floor(q), f = fract(q); f = f * f * (3. - 2. * f); c += .5;
  return mix(mix(texture2D(map, c / N).g, texture2D(map, (c + vec2(1., 0.)) / N).g, f.x), mix(texture2D(map, (c + vec2(0., 1.)) / N).g, texture2D(map, (c + 1.) / N).g, f.x), f.y);
}

vec3 rainbow(float t) { return .62 + .38 * cos(6.2832 * (t + vec3(0., .36, .67))); }

// The pattern each snake prints on its land
vec3 land(float id, vec2 g) {
  vec4 a = texture2D(pal, vec2((id + .5) / 16., .25)); vec3 dark = texture2D(pal, vec2((id + .5) / 16., .75)).rgb;
  float mark = floor(a.a * 255. / 20. + .5), k = 0.; vec3 col = a.rgb;
  if (mark < .5 || (mark > 6.5 && mark < 7.5)) {                     // scales
    vec2 q = g / vec2(2.6, 1.5); float row = floor(q.y); q.x += mod(row, 2.) * .5; vec2 f = fract(q) - vec2(.5, 0.);
    float r = length(f * vec2(1., .92)); k = smoothstep(.42, .56, r) * .8 + f.y * .35;
  } else if (mark < 1.5) { vec2 q = abs(fract(vec2(g.x / 3.4, g.y / 3.4)) - .5); float d = q.x + q.y; k = smoothstep(.30, .26, abs(d - .5) + .18) * .0 + smoothstep(.27, .23, d) * .75; }
  else if (mark < 2.5) k = smoothstep(.46, .54, abs(fract((g.x + g.y) / 4.2) - .5) * 2.) * .6;
  else if (mark < 3.5) { vec2 q = g / 2.7; q.x += mod(floor(q.y), 2.) * .5; k = smoothstep(.28, .23, length(fract(q) - .5)) * .8; }
  else if (mark < 4.5) k = smoothstep(.44, .56, abs(fract(g.y / 3. + abs(fract(g.x / 3.) - .5) * 1.) - .5) * 2.) * .6;
  else if (mark < 5.5) k = step(.5, fract((floor(g.x / 1.9) + floor(g.y / 1.9)) * .5)) * .5;
  else if (mark < 6.5) { col = rainbow(floor(fract((g.x + g.y) / 26.) * 7.) / 7.); dark = col * .72; k = smoothstep(.44, .5, abs(fract((g.x + g.y) * 7. / 26.) - .5)) * .5; }
  col = mix(col, dark, k * .42);
  if (mark > 6.5 && mark < 7.5) col += vec3(.26, .22, .10) * smoothstep(.96, 1., sin((g.x - g.y) * .09 + time * 1.3));
  if (mark > 7.5) {
    col = mix(col, vec3(.72, .3, .85), smoothstep(.45, .8, noise(g * .7)) * .65);
    vec2 c = floor(g / 2.4), f = fract(g / 2.4) - .5; float h = hash(c); f += (vec2(hash(c + 7.), hash(c + 3.)) - .5) * .5;
    float s = max(0., .16 - abs(f.x) * abs(f.y) * 30. - length(f) * .35); col += vec3(1., .92, .7) * s * 7. * step(.55, h) * (.6 + .4 * sin(time * 3. + h * 40.));
  }
  return col;
}

vec3 wild(vec2 p, float d) {                 // land nobody owns yet
  float n = noise(p * .55), m = noise(p * 2.3 + 9.); vec3 col = mix(gA, gB, smoothstep(.38, .62, n));
  if (kind < .5) {
    vec2 c = floor(p / 3.2), f = fract(p / 3.2) - .5; float h = hash(c); f += (vec2(hash(c + 5.), hash(c + 11.)) - .5) * .5;
    if (h > .8) { float a = atan(f.y, f.x), r = length(f); col = mix(col, h > .93 ? vec3(1., .72, .82) : vec3(1.), smoothstep(.17, .14, r / (.75 + .3 * cos(a * 5.)))); col = mix(col, vec3(1., .78, .2), smoothstep(.06, .04, r)); }
    else if (h < .45) { float blade = min(abs(abs(f.x) - .06 + f.y * .55), abs(f.x) + step(f.y, -.2)); col = mix(col, gB * .82, smoothstep(.05, .015, blade) * step(-.17, f.y) * step(f.y, .1)); }
  } else if (kind < 1.5) {
    float r = sin(p.y * 1.5 + sin(p.x * .28 + n * 9.) * 1.8 + n * 12.); col = mix(col, gB * .93, smoothstep(.55, .95, r) * .55); col += .05 * smoothstep(-.6, -.95, r);
    vec2 c = floor(p / 5.5), f = fract(p / 5.5) - .5; float h = hash(c); f += (vec2(hash(c + 5.), hash(c + 11.)) - .5) * .6; if (h > .8) col = mix(col, vec3(.82, .58, .36), smoothstep(.10, .07, length(f * vec2(1., 1.5))));
  } else {
    float v = abs(n - .5) * 2.; float crack = smoothstep(.035, .0, v) * smoothstep(.42, .6, noise(p * .3 + 31.));
    col = mix(col, vec3(1., .42, .12), crack * (.65 + .25 * sin(time * 1.6 + p.x * .2))); col += vec3(.5, .13, .02) * smoothstep(.16, .0, v) * .35 * smoothstep(.42, .6, noise(p * .3 + 31.)); col *= .92 + .2 * m;
  }
  return mix(rim * .94, col, smoothstep(.0, 1.1, d + (m - .5) * 1.2));
}

vec3 water(vec2 p, float d) {
  float o = -d - 5.5, t = time * .5; float n = noise(p * .8 + vec2(t * .7, t * .4)) , m = noise(p * 1.3 - vec2(t * .5, -t * .6) + 17.);
  vec3 col = mix(seaA, seaB, smoothstep(0., 26., o + (n - .5) * 8.));
  if (kind > 1.5) { float crust = smoothstep(.47, .58, n * .6 + m * .4); col = mix(col, vec3(.24, .06, .07), crust * smoothstep(1.5, 9., o) * .88); col += vec3(1., .6, .1) * smoothstep(.05, .0, abs(n - m)) * .35; }
  else col += vec3(.75, 1., 1.) * smoothstep(.045, .0, abs(n - m)) * .28 * smoothstep(.45, .6, noise(p * .5 + t * .3));
  float wash = o + (n - .5) * 2.4 + sin(time * 1.1) * .4;
  col = mix(col, foam, smoothstep(1.0, .5, wash) * .95 + smoothstep(.35, .1, abs(wash - 2.4)) * .5);
  return col;
}

void main() {
  vec2 p = cam + (vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - .5 * res) / zoom, g = p + vec2(0., H);
  float d = shore(p), dg = shore(g); vec3 col;
  vec2 top = dg > 0. ? owner(g) : vec2(0., 1.);
  if (top.x > .5) {
    col = land(top.x, g); vec3 dark = texture2D(pal, vec2((top.x + .5) / 16., .75)).rgb;
    float m = min(top.y, dg * 1.4); col += .10 * smoothstep(.9, .5, m) * smoothstep(.2, .4, m);
    col = mix(dark * .85, col, smoothstep(.04, .26, m)); col = mix(col, vec3(1.), glow(g) * .75);
  } else {
    vec2 low = d > 0. ? owner(p) : vec2(0.), half_ = low.x < .5 && shore(p + vec2(0., H * .5)) > 0. ? owner(p + vec2(0., H * .5)) : low;
    float id = max(low.x, half_.x);
    if (id > .5) { vec3 dark = texture2D(pal, vec2((id + .5) / 16., .75)).rgb; col = dark * (low.x > .5 ? .92 : .72); }
    else {
      if (d > 0.) col = wild(p, d);
      else if (d > -5.5 + (noise(p * .8 + time * .03) - .5) * 1.6) { float n = noise(p * 2.); col = mix(rim, rim * .9, n * .6); col = mix(col, rim * .72, smoothstep(-4., -5.6, d) * .6); }
      else col = water(p, d);
      if (d > -.8) {
        float shade = 0.; vec2 q = p - vec2(.75, .35); if (shore(q) > 0.) { vec2 s = owner(q); if (s.x > .5) shade = smoothstep(.0, .5, s.y); }
        col *= 1. - .26 * shade;
      }
    }
  }
  gl_FragColor = vec4(col, 1.);
}`;

function fuzzyTexture() {                    // soft clouds of noise that repeat every 256 pixels
  const S = 256, out = new Uint8Array(S * S), sum = new Float32Array(S * S); let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [cells, amount] of [[8, 1], [16, 0.55], [32, 0.3], [64, 0.16]]) {
    const v = Float32Array.from({ length: cells * cells }, rnd), at = (x, y) => v[(y % cells) * cells + (x % cells)], ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x / S) * cells, w = (y / S) * cells, i = Math.floor(u), j = Math.floor(w), a = ease(u - i), b = ease(w - j);
      sum[y * S + x] += amount * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  let lo = 9, hi = -9; for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  sum.forEach((v, i) => { out[i] = ((v - lo) / (hi - lo)) * 255; });
  return out;
}

export class Ground {
  constructor(canvas) {
    this.canvas = canvas; this.shown = new Uint8Array(N * N); this.data = new Uint8Array(N * N * 4); this.waves = []; this.lit = new Set(); this.quality = Math.min(2, devicePixelRatio || 1);
    const set = { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' };
    this.gl = canvas.getContext('webgl', set);
    if (this.gl) this.setup();
    else { this.ctx = canvas.getContext('2d'); this.small = document.createElement('canvas'); this.small.width = this.small.height = N; }
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); if (this.world) this.show(this.world, this.theme); });
  }
  setup() {
    const gl = this.gl, sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.at = (n) => (this.spots[n] ??= gl.getUniformLocation(p, n)); this.spots = {};
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const tex = (unit, name, smooth, repeat) => { gl.activeTexture(gl.TEXTURE0 + unit); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const f = smooth ? gl.LINEAR : gl.NEAREST, w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.uniform1i(this.at(name), unit); };
    tex(0, 'map'); tex(1, 'pal'); tex(2, 'fuzz', true, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, fuzzyTexture());
  }

  /** Start showing a world. */
  show(world, theme) {
    this.world = world; this.theme = theme; this.shown.set(world.own); this.waves = []; this.lit.clear(); this.data.fill(0);
    for (let i = 0; i < this.shown.length; i++) { this.data[i * 4] = this.shown[i]; this.edge(i); }
    this.stale = true;
    const colours = new Uint8Array(16 * 2 * 4);
    for (const s of world.snakes) if (s) { const k = SKINS[s.skin]; colours.set([...rgb(k.a), k.mark * 20], s.id * 4); colours.set([...rgb(k.b), 255], (16 + s.id) * 4); }
    this.flat = world.snakes.map((s) => (s ? rgb(SKINS[s.skin].a) : [0, 0, 0]));
    const t = THEMES[theme], gl = this.gl; if (!gl) return;
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, colours);
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.data);
    const c3 = (n, h) => gl.uniform3fv(this.at(n), rgb(h).map((v) => v / 255));
    c3('gA', t.ground[0]); c3('gB', t.ground[1]); c3('rim', t.rim); c3('seaA', t.sea[0]); c3('seaB', t.sea[1]); c3('foam', t.foam);
    gl.uniform1f(this.at('kind'), t.kind); gl.uniform1f(this.at('size'), world.level.radius); world.wave.forEach((w, i) => gl.uniform2fv(this.at(`wave${i}`), w));
  }
  /** New land spreads out from where the loop closed instead of popping in. */
  claim({ got, x, y, spoils }) {
    const rows = got.map((i) => [Math.hypot((i % N) - x, Math.floor(i / N) - y), i]).sort((a, b) => a[0] - b[0]);
    const far = rows[rows.length - 1][0]; this.waves.push({ rows, at: 0, r: 0, v: Math.max(70, far / (spoils ? 0.8 : 0.4)) });
  }
  /** Note whether a square has a different neighbour within two steps, so the shader can skip the ones that don't. */
  edge(i) {
    const s = this.shown, v = s[i], x = i % N, y = (i / N) | 0; let e = 0;
    if (x > 1 && y > 1 && x < N - 2 && y < N - 2) for (let b = -2; b <= 2 && !e; b++) for (let a = -2; a <= 2; a++) if (s[i + a + b * N] !== v) { e = 255; break; }
    this.data[i * 4 + 2] = e;
  }
  advance(dt) {
    const fresh = new Set();
    for (const w of this.waves) {
      w.r += w.v * dt;
      while (w.at < w.rows.length && w.rows[w.at][0] <= w.r) { const i = w.rows[w.at++][1]; this.shown[i] = this.data[i * 4] = this.world.own[i]; this.data[i * 4 + 1] = 255; this.lit.add(i); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) fresh.add(i + a + b * N); }
    }
    for (const i of fresh) this.edge(i);
    this.waves = this.waves.filter((w) => w.at < w.rows.length);
    if (!this.lit.size && !this.stale) return;
    const fade = Math.max(1, Math.round(dt * 620)); this.stale = false;
    for (const i of this.lit) { const v = this.data[i * 4 + 1] - fade; if (v <= 0) { this.data[i * 4 + 1] = 0; this.lit.delete(i); } else this.data[i * 4 + 1] = v; }
    if (this.gl) { this.gl.activeTexture(this.gl.TEXTURE0); this.gl.texSubImage2D(this.gl.TEXTURE_2D, 0, 0, 0, N, N, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.data); }
  }
  /** cam: middle of the screen in squares. zoom: screen pixels a square. */
  draw(cam, zoom, time, w, h) {
    const q = this.quality, W = Math.round(w * q), H = Math.round(h * q), c = this.canvas, gl = this.gl;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    if (!gl) return this.plain(cam, zoom * q, W, H);
    gl.viewport(0, 0, W, H); gl.uniform2f(this.at('res'), W, H); gl.uniform2f(this.at('cam'), cam.x, cam.y); gl.uniform1f(this.at('zoom'), zoom * q); gl.uniform1f(this.at('time'), time % 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  plain(cam, z, W, H) {
    const x = this.small.getContext('2d'), im = x.createImageData(N, N), t = THEMES[this.theme], g = rgb(t.ground[0]);
    this.shown.forEach((o, i) => { if (o !== SEA) im.data.set([...(o ? this.flat[o] : g), 255], i * 4); });
    x.putImageData(im, 0, 0); const c = this.ctx; c.fillStyle = t.sea[0]; c.fillRect(0, 0, W, H); c.drawImage(this.small, W / 2 - cam.x * z, H / 2 - cam.y * z, N * z, N * z);
  }
}
