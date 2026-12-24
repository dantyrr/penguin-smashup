// The rules, with no drawing: an island of small squares, who owns each one, and the snakes.
import { LEVELS, GOAL, SLOTS, SPEED, FAST, SLUGGISH, SECONDS, EGG_SIZE, RIVALS, CLOSE, SKINS } from './data.js';
import { think, newMind } from './ai.js';

export const N = 232, SEA = 255, MID = N / 2;   // the grid is N by N; the island sits in the middle
export const STEP = 1 / 60;
const SPARE = Object.keys(SKINS).filter((k) => !SKINS[k].name);   // colours only rivals wear
const TURN = 6.6;            // radians a second
const BODY = 1.25;           // half the width of a body, in squares
const NECK = 2.6;            // the bit behind the head that doesn't count as a bite
const OWN_NECK = 8;          // the same, for your own tail
const NEST = 5;              // size of a starting patch
const HEADS = 2.3;           // heads closer than this bump

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class World {
  /** `skin: null` leaves the player out, for the title screen. `pilot` lets the computer steer the player, for tests. */
  constructor({ level = 'easy', skin = 'ember', seed = 1, pilot = null } = {}) {
    this.level = LEVELS[level]; this.rnd = rng(seed); this.time = 0; this.over = null; this.events = [];
    this.own = new Uint8Array(N * N); this.trail = new Uint8Array(N * N); this.trailAt = new Float32Array(N * N);
    this.seen = new Uint8Array(N * N); this.stack = new Int32Array(N * N);
    this.wave = [0, 1, 2].map((i) => [0.028 / (1 + i * 0.35), this.rnd() * Math.PI * 2]);
    this.land = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - MID, dy = y + 0.5 - MID;
      if (Math.hypot(dx, dy) > this.shore(Math.atan2(dy, dx))) this.own[y * N + x] = SEA; else this.land++;
    }
    this.snakes = [null]; this.items = []; this.nextItem = 1; this.nextId = 1;
    if (skin) this.join({ name: 'You', skin, bot: !!pilot, ways: pilot, you: true });
    const near = new Set([skin, ...(CLOSE[skin] || [])]);
    for (let i = 0; i < this.level.rivals; i++) {
      const r = RIVALS[i], look = [...r.skins, ...SPARE].find((s) => !near.has(s));
      near.add(look); this.join({ name: r.name, skin: look, bot: true, ways: this.level.ways });
    }
    for (const s of this.snakes) if (s) this.hatch(s);
    while (this.items.length < Math.ceil(this.level.items / 2)) this.dropItem();
  }

  /** Distance from the middle of the island to the water, in direction `a`. */
  shore(a) { let k = 1; this.wave.forEach(([size, turn], i) => { k += size * Math.sin(a * (i + 2) + turn); }); return this.level.radius * k; }
  cell(x, y) { return Math.floor(y) * N + Math.floor(x); }
  ownerAt(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? SEA : this.own[this.cell(x, y)]; }
  share(s) { return s.cells / this.land; }
  get you() { return this.snakes.find((s) => s?.you); }
  ranking() { return this.snakes.filter((s) => s?.alive).sort((a, b) => b.cells - a.cells); }

  join({ name, skin, bot, ways, you = false }) {
    this.snakes.push({ id: this.snakes.length, name, skin, bot, ways, you, alive: false, skins: you ? this.level.skins : 0, slots: [], kos: 0, best: 0, cells: 0, back: 0, x: 0, y: 0, a: 0, want: 0, trail: [], path: [], d: 0, mind: newMind() });
  }

  /** Put a snake on the island with a small patch of land. False when there's no room. */
  hatch(s) {
    let spot = null, best = -1e9;
    if (s.you && !this.time) { const a = this.rnd() * 7; spot = { x: MID + Math.cos(a) * this.level.radius * 0.45, y: MID + Math.sin(a) * this.level.radius * 0.45 }; }
    else for (let i = 0; i < 40; i++) {
      const a = this.rnd() * Math.PI * 2, r = Math.sqrt(this.rnd()) * (this.level.radius * 0.94 - NEST - 3), x = MID + Math.cos(a) * r, y = MID + Math.sin(a) * r;
      let taken = 0, near = 99;
      for (let j = 0; j < 12; j++) for (const k of [0.6, 1.3]) if (this.ownerAt(x + Math.cos(j) * NEST * k, y + Math.sin(j) * NEST * k)) taken++;
      for (const o of this.snakes) if (o?.alive) near = Math.min(near, Math.hypot(o.x - x, o.y - y));
      if (taken > 8 || near < 14) continue;
      const score = Math.min(near, 50) - taken * 4;
      if (score > best) { best = score; spot = { x, y }; }
    }
    if (!spot) return false;
    Object.assign(s, { x: spot.x, y: spot.y, alive: true, out: false, trail: [], path: [], d: 0, trailFrom: 0, chili: 0, shell: 0, cold: 0, dizzy: 0, safe: SECONDS.safe, bumped: 0, slots: s.you ? s.slots : [], mind: newMind() });
    s.a = s.want = Math.atan2(MID - s.y, MID - s.x);
    this.claimDisc(s, s.x, s.y, NEST);
    this.events.push({ type: 'hatch', s });
    return true;
  }

  // ---------------------------------------------------------------- land
  give(i, id) {
    const was = this.own[i]; if (was === id || was === SEA) return;
    if (was) this.snakes[was].cells--;
    if (id) this.snakes[id].cells++;
    this.own[i] = id;
  }
  claimDisc(s, x, y, r) {
    const got = [];
    for (let cy = Math.floor(y - r); cy <= y + r; cy++) for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
      if (cx < 0 || cy < 0 || cx >= N || cy >= N || Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > r) continue;
      const i = cy * N + cx; if (this.own[i] !== s.id && this.own[i] !== SEA) { this.give(i, s.id); got.push(i); }
    }
    this.gained(s, got);
    return got;
  }
  clearTrail(s) {
    for (const i of s.trail) if (this.trail[i] === s.id) this.trail[i] = 0;
    s.trail = []; s.out = false;
  }
  /** Back on home ground: the body's outline and everything inside it becomes yours. */
  closeLoop(s) {
    const { own, seen, stack } = this, got = [];
    for (const i of s.trail) if (own[i] !== s.id && own[i] !== SEA) { this.give(i, s.id); got.push(i); }
    this.clearTrail(s);
    // Flood in from the sea. Whatever the water can't reach is inside the loop.
    seen.fill(0); let n = 1; stack[0] = 0; seen[0] = 1;
    while (n) {
      const i = stack[--n], x = i % N;
      if (x > 0 && !seen[i - 1] && own[i - 1] !== s.id) { seen[i - 1] = 1; stack[n++] = i - 1; }
      if (x < N - 1 && !seen[i + 1] && own[i + 1] !== s.id) { seen[i + 1] = 1; stack[n++] = i + 1; }
      if (i >= N && !seen[i - N] && own[i - N] !== s.id) { seen[i - N] = 1; stack[n++] = i - N; }
      if (i < N * (N - 1) && !seen[i + N] && own[i + N] !== s.id) { seen[i + N] = 1; stack[n++] = i + N; }
    }
    for (let i = 0; i < own.length; i++) if (!seen[i] && own[i] !== s.id && own[i] !== SEA) { this.give(i, s.id); got.push(i); }
    this.gained(s, got);
  }
  gained(s, got) {
    s.best = Math.max(s.best, this.share(s));
    if (got.length) this.events.push({ type: 'claim', s, got, x: s.x, y: s.y });
    for (const o of this.snakes) if (o?.alive && o !== s && o.cells <= 0) this.beat(o, s, 'swallowed');
  }

  // ---------------------------------------------------------------- winning and losing
  /** `s` is beaten. Whoever did it (if anyone) gets all of the land. */
  beat(s, by, how) {
    if (!s.alive || this.over) return;
    const at = { x: s.x, y: s.y };
    if (s.skins > 0) {                                     // slip out of the skin and back home
      s.skins--; this.events.push({ type: 'shed', s, by, how, ...at, path: s.path.slice() });
      this.clearTrail(s);
      const home = this.heart(s);
      if (home) { s.x = home.x; s.y = home.y; } else { s.alive = false; if (!this.hatch(s)) this.claimDisc(s, at.x, at.y, NEST); s.alive = true; }
      Object.assign(s, { path: [], safe: SECONDS.safe, dizzy: 0, mind: newMind() });
      return;
    }
    this.events.push({ type: 'beat', s, by, how, ...at, land: s.cells, path: s.path.slice() });
    this.clearTrail(s); s.alive = false; s.back = this.level.respawn; s.path = []; s.slots = []; s.chili = s.shell = s.cold = 0;
    const got = [];
    for (let i = 0; i < this.own.length; i++) if (this.own[i] === s.id) { this.give(i, by ? by.id : 0); got.push(i); }
    if (by) { by.kos++; by.best = Math.max(by.best, this.share(by)); }
    if (got.length) this.events.push({ type: 'claim', s: by || null, got, x: at.x, y: at.y, spoils: true });
    if (this.items.length < this.level.items + 4) this.dropItem(at.x, at.y);   // the loser drops a power-up
    if (s.you) this.end(null, by, how);
  }
  end(winner, by = null, how = '') { if (!this.over) { this.over = { winner, by, how }; this.events.push({ type: 'over', ...this.over }); } }
  /** A roomy spot on a snake's own land. */
  heart(s) {
    let spot = null, best = -1;
    for (let i = 0, k = Math.floor(this.rnd() * 7); i < this.own.length; i += 7) {
      const j = i + k; if (this.own[j] !== s.id) continue;
      const x = j % N, y = Math.floor(j / N); let r = 0;
      while (r < 12 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => this.ownerAt(x + a, y + b) === s.id)) r++;
      if (r > best) { best = r; spot = { x: x + 0.5, y: y + 0.5 }; }
    }
    return spot;
  }

  // ---------------------------------------------------------------- power-ups
  dropItem(x, y) {
    if (x === undefined) {
      for (let i = 0; i < 20; i++) {
        const a = this.rnd() * Math.PI * 2, r = Math.sqrt(this.rnd()) * this.level.radius * 0.88; x = MID + Math.cos(a) * r; y = MID + Math.sin(a) * r;
        if (this.items.every((o) => Math.hypot(o.x - x, o.y - y) > 22) && this.snakes.every((s) => !s?.alive || Math.hypot(s.x - x, s.y - y) > 9)) break;
      }
    }
    const p = this.rnd(), kind = p < 0.27 ? 'chili' : p < 0.52 ? 'shell' : p < 0.7 ? 'cold' : p < 0.9 ? 'egg' : 'skin';
    this.items.push({ id: this.nextId++, kind, x, y, age: 0 });
  }
  /** Use a carried power-up. */
  use(s, slot = 0) {
    const kind = s.slots[slot]; if (!kind || !s.alive || this.over) return false;
    s.slots.splice(slot, 1);
    if (kind === 'cold') { for (const o of this.snakes) if (o?.alive && o !== s) o.cold = SECONDS.cold; } else if (kind !== 'egg') s[kind] = SECONDS[kind];
    this.events.push({ type: 'use', s, kind, x: s.x, y: s.y });
    if (kind === 'egg') { this.claimDisc(s, s.x, s.y, EGG_SIZE); if (s.out && s.alive) this.closeLoop(s); }
    return true;
  }

  // ---------------------------------------------------------------- moving
  speed(s) { return SPEED * (s.you && !s.ways ? 1 : this.level.pace) * (s.chili > 0 ? FAST : 1) * (s.cold > 0 ? SLUGGISH : 1) * (s.dizzy > 0 ? 0.35 : 1); }

  step(dt = STEP) {
    if (this.over) return;
    this.time += dt;
    if ((this.nextItem -= dt) <= 0) { this.nextItem = this.level.itemEvery; if (this.items.length < this.level.items) this.dropItem(); }
    for (const it of this.items) it.age += dt;
    for (const s of this.snakes) {
      if (!s || this.over) continue;
      if (!s.alive) { if (!s.you && (s.back -= dt) <= 0 && !this.hatch(s)) s.back = 2; continue; }
      for (const k of ['chili', 'shell', 'cold', 'dizzy', 'safe', 'bumped']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
      if (s.bot && !s.bumped) think(this, s, dt);
      this.move(s, dt);
    }
    if (this.over) return;
    this.heads();
    for (const s of this.snakes) if (s?.alive && this.share(s) >= GOAL) { this.end(s); return; }
  }

  move(s, dt) {
    const v = this.speed(s), most = TURN * dt * Math.sqrt(v / SPEED) * (s.dizzy > 0 ? 0.6 : 1), turn = turnTo(s.a, s.want);
    if (!s.bumped) s.a += Math.max(-most, Math.min(most, turn));
    let x = s.x + Math.cos(s.a) * v * dt, y = s.y + Math.sin(s.a) * v * dt;
    const a = Math.atan2(y - MID, x - MID), edge = this.shore(a) - 0.9;          // slide along the beach, never fall in
    if (Math.hypot(x - MID, y - MID) > edge) { x = MID + Math.cos(a) * edge; y = MID + Math.sin(a) * edge; }
    s.d += Math.hypot(x - s.x, y - s.y); s.x = x; s.y = y;
    const last = s.path[s.path.length - 1];
    if (!last || s.d - last[2] > 0.6) s.path.push([x, y, s.d]);

    const i = this.cell(x, y), other = this.trail[i];
    if (other && other !== s.id) {
      const o = this.snakes[other];
      if (o.alive && o.d - this.trailAt[i] > NECK) {
        if (o.shell > 0 || o.safe > 0) { if (!s.bumped) this.bounce(s, x, y, o); } else this.beat(o, s, 'bitten');
      }
    }
    if (!s.alive) return;
    if (this.own[i] === s.id) {
      if (s.out) this.closeLoop(s);
      if (s.path.length > 700) s.path.splice(0, 200);
    } else {
      if (other === s.id && this.level.selfBite && !s.dizzy && !s.shell && !s.safe && s.d - this.trailAt[i] > OWN_NECK) { this.beat(s, null, 'self'); return; }
      if (!s.out) { s.out = true; s.trail = []; s.trailFrom = s.d; this.events.push({ type: 'leave', s }); }
      this.lay(s, x, y);
    }
    for (let k = this.items.length - 1; k >= 0; k--) {
      const it = this.items[k];
      if (Math.hypot(it.x - x, it.y - y) > 2.9 || it.age < 0.5 || (s.bot && !s.ways.tricks)) continue;
      if (it.kind === 'skin') { if (s.skins >= 2) continue; s.skins++; } else { if (s.slots.length >= SLOTS) { if (s.you) this.events.push({ type: 'full', s, x, y }); continue; } s.slots.push(it.kind); }
      this.items.splice(k, 1); this.events.push({ type: 'take', s, kind: it.kind, x: it.x, y: it.y });
    }
  }
  lay(s, x, y) {
    for (let cy = Math.floor(y - BODY); cy <= y + BODY; cy++) for (let cx = Math.floor(x - BODY); cx <= x + BODY; cx++) {
      if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > BODY) continue;
      const i = cy * N + cx; if (this.trail[i] || this.own[i] === s.id || this.own[i] === SEA) continue;
      this.trail[i] = s.id; this.trailAt[i] = s.d; s.trail.push(i);
    }
  }
  /** Send a snake spinning away from (x, y). */
  bounce(s, x, y, off) {
    const p = s.path[Math.max(0, s.path.length - 5)] || [x, y];
    const away = Math.atan2(s.y - off.y, s.x - off.x), back = s.a + Math.PI;
    s.a = s.want = back + Math.max(-1, Math.min(1, turnTo(back, away) || 0.8)); s.x = p[0]; s.y = p[1];
    s.dizzy = SECONDS.dizzy; s.bumped = 0.35; this.events.push({ type: 'bounce', s, off, x, y });
  }
  heads() {
    const all = this.snakes.filter((s) => s?.alive);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (!a.alive || !b.alive || a.bumped || b.bumped || Math.hypot(a.x - b.x, a.y - b.y) > HEADS) continue;
      const guard = (s) => s.shell > 0 || s.safe > 0, wins = (s, o) => !s.out && o.out && !guard(o);   // on your own land, you're the boss
      if (wins(a, b)) this.beat(b, a, 'home'); else if (wins(b, a)) this.beat(a, b, 'home');
      else { const ax = a.x, ay = a.y; if (!a.shell) this.bounce(a, b.x, b.y, b); if (!b.shell) this.bounce(b, ax, ay, a); }
    }
  }
}
