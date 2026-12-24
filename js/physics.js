// The smash itself: no drawing, no DOM, same result every time for the same seed.
import { edgeGap, SEA } from './ice.js';

export const STEP = 1 / 120;
export const PENGUIN_R = 0.84, BALL_R = 0.80, WALRUS_R = 1.5, BANANA_R = 0.62, COIN_R = 0.55;
export const MAX_SPEED = 9, FRICTION = 4.2, DRAG = 0.35;
// After a bump penguins dig their feet in. Raise BUMP_GRIP for longer matches (now about 4 rounds).
const BOUNCE = 0.6, BUMP_GRIP = 1.5, GRAVITY = 20, WALRUS_SPEED = 3.6, WALRUS_CLIMB = 1.7;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far a penguin slides on clear ice when launched at speed v. */
export const slideDistance = (v) => v / DRAG - (FRICTION / (DRAG * DRAG)) * Math.log(1 + (DRAG * v) / FRICTION);

// Upgrades are kept gentle: any one of them maxed out wins about 7 in 10 even matches, not 10 in 10.
export function makePenguin(id, team, x, y, up = {}) {
  return {
    id, team, kind: 'penguin', x, y, z: 0, vx: 0, vy: 0, vz: 0,
    r: PENGUIN_R, m: 1 + 0.03 * (up.belly || 0), giant: false,
    grip: 1 + 0.22 * (up.grip || 0), kick: 1 + 0.04 * (up.power || 0),
    bumped: false, state: 'ice',                 // ice -> falling -> out
  };
}

export class World {
  constructor({ stage = 0, seed = 1, saves = [0, 0] } = {}) {
    Object.assign(this, { stage, seed, saves: [...saves], t: 0, acc: 0 });
    this.bodies = []; this.bananas = []; this.coins = []; this.events = [];
    this.walrus = null;
    this.rand = rng(seed);
  }

  /** A copy for the computer player to try shots on. */
  clone(seed = 1) {
    const w = new World({ stage: this.stage, seed, saves: this.saves });
    w.bodies = this.bodies.map((b) => ({ ...b }));
    w.bananas = this.bananas.map((b) => ({ ...b }));
    return w;
  }

  alive(team) { return this.bodies.filter((b) => b.kind === 'penguin' && b.state === 'ice' && (team === undefined || b.team === team)); }

  setGiant(b, on) {
    b.giant = on;
    b.r = PENGUIN_R * (on ? 1.55 : 1);
  }

  mass(b) { return b.m * (b.giant ? 4 : 1); }

  /** aim: {dx, dy} unit direction of travel, p: 0..1 power */
  launch(b, aim) {
    const v = MAX_SPEED * aim.p * (b.kick || 1);
    b.vx = aim.dx * v; b.vy = aim.dy * v; b.bumped = false;
  }

  sendWalrus() {
    const a = Math.floor(this.rand() * 8) * (Math.PI / 4);       // the art has 8 headings
    const dx = Math.sin(a), dy = Math.cos(a), off = (this.rand() * 2 - 1) * 1.4;
    const ox = dy * off, oy = -dx * off;
    let d = 0;                                                   // walk back until he is off the ice
    while (edgeGap(ox - dx * d, oy - dy * d, this.stage) > -0.6 && d < 14) d += 0.1;
    this.walrus = { kind: 'walrus', x: ox - dx * d, y: oy - dy * d, z: SEA, vx: 0, vy: 0, r: WALRUS_R, dx, dy, heading: a, phase: 'climb', t: 0 };
    this.events.push({ type: 'walrus', x: this.walrus.x, y: this.walrus.y });
  }

  step() {
    const dt = STEP, ice = this.bodies.filter((b) => b.state === 'ice');
    this.t += dt;
    for (const b of ice) {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        const mu = (b.kind === 'ball' ? 0.55 : 1) * (b.bumped ? (b.grip || 1) * BUMP_GRIP : 1);
        const n = Math.max(0, sp - (FRICTION * mu + DRAG * sp) * dt), k = n / sp;
        b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt;
      }
    }
    if (this.walrus) this.stepWalrus(dt);

    for (let i = 0; i < ice.length; i++) {
      for (let j = i + 1; j < ice.length; j++) this.collide(ice[i], ice[j]);
      if (this.walrus && this.walrus.phase === 'walk') this.collide(ice[i], this.walrus);
    }

    for (const b of ice) {
      this.triggers(b);
      if (edgeGap(b.x, b.y, this.stage) < -0.08) this.overEdge(b);
    }
    for (const b of this.bodies) if (b.state === 'falling') {
      b.vz -= GRAVITY * dt; b.z += b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.z < SEA - 0.5) { b.state = 'out'; this.events.push({ type: 'splash', b, x: b.x, y: b.y }); }
    }
  }

  stepWalrus(dt) {
    const w = this.walrus; w.t += dt;
    if (w.phase === 'climb') {
      const k = Math.min(1, w.t / 0.7);
      w.z = SEA * (1 - k); w.x += w.dx * WALRUS_CLIMB * dt; w.y += w.dy * WALRUS_CLIMB * dt;
      if (k === 1) { w.phase = 'walk'; w.z = 0; }
    } else if (w.phase === 'walk') {
      w.vx = w.dx * WALRUS_SPEED; w.vy = w.dy * WALRUS_SPEED;
      w.x += w.vx * dt; w.y += w.vy * dt;
      if (w.t > 1.5 && edgeGap(w.x, w.y, this.stage) < -0.2) { w.phase = 'dive'; w.vz = 3; }
    } else {
      w.vz -= GRAVITY * dt; w.z += w.vz * dt; w.x += w.vx * dt; w.y += w.vy * dt;
      if (w.z < SEA - 0.8) { this.events.push({ type: 'splash', b: w, x: w.x, y: w.y }); this.walrus = null; }
    }
  }

  collide(a, b) {
    let nx = b.x - a.x, ny = b.y - a.y, d = Math.hypot(nx, ny);
    const min = a.r + b.r;
    if (d >= min) return;
    if (d < 1e-6) { nx = 1; ny = 0; d = 1; }
    nx /= d; ny /= d;
    const ia = 1 / this.mass(a), ib = b.kind === 'walrus' ? 0 : 1 / this.mass(b), inv = ia + ib, push = min - d;
    a.x -= nx * push * (ia / inv); a.y -= ny * push * (ia / inv);
    if (ib) { b.x += nx * push * (ib / inv); b.y += ny * push * (ib / inv); }
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel >= 0) return;
    const j = (-(1 + BOUNCE) * rel) / inv;
    a.vx -= j * ia * nx; a.vy -= j * ia * ny;
    if (ib) { b.vx += j * ib * nx; b.vy += j * ib * ny; }
    a.bumped = b.bumped = true;
    if (-rel > 0.6) this.events.push({ type: 'hit', a, b, x: a.x + nx * a.r, y: a.y + ny * a.r, nx, ny, force: -rel });
  }

  triggers(b) {
    const sp = Math.hypot(b.vx, b.vy);
    if (b.kind === 'penguin') for (const c of this.coins) {
      if (!c.taken && Math.hypot(c.x - b.x, c.y - b.y) < b.r + COIN_R) { c.taken = true; this.events.push({ type: 'coin', coin: c, team: b.team, x: c.x, y: c.y }); }
    }
    if (sp < 0.4) return;
    for (const n of this.bananas) {
      if (n.used || Math.hypot(n.x - b.x, n.y - b.y) > b.r * 0.7 + BANANA_R) continue;
      n.used = true;
      const turn = (0.7 + this.rand() * 1.1) * (this.rand() < 0.5 ? -1 : 1);     // whoops: 40 to 100 degrees
      const v = Math.min(MAX_SPEED, sp * 1.15 + 3), a = Math.atan2(b.vy, b.vx) + turn;
      b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.bumped = false;
      this.events.push({ type: 'slip', b, x: n.x, y: n.y });
    }
  }

  overEdge(b) {
    if (b.kind === 'penguin' && this.saves[b.team] > 0) {
      this.saves[b.team]--;
      this.pullIn(b, this.stage);
      this.events.push({ type: 'saved', b, x: b.x, y: b.y });
      return;
    }
    b.state = 'falling'; b.vz = 2.6;
    const sp = Math.hypot(b.vx, b.vy), d = Math.hypot(b.x, b.y) || 1;
    if (sp < 2.4) { b.vx += (b.x / d) * 2.4; b.vy += (b.y / d) * 2.4; }          // tip clear of the ice
    this.events.push({ type: 'fall', b, x: b.x, y: b.y });
  }

  /** Put a penguin back on the ice, just inside the edge. */
  pullIn(b, stage) {
    const d = Math.hypot(b.x, b.y) || 1, k = Math.max(0.1, (d + edgeGap(b.x, b.y, stage) - 0.55) / d);
    b.x *= k; b.y *= k; b.vx = b.vy = 0;
  }

  /** The outer ring breaks off. Anyone standing on it goes swimming (or uses an Edge Saver). */
  shrink(stage) {
    this.stage = stage;
    for (const b of this.bodies) if (b.state === 'ice' && edgeGap(b.x, b.y, stage) < -0.08) this.overEdge(b);
  }

  settled() {
    return !this.walrus && this.bodies.every((b) => b.state === 'out' || (b.state === 'ice' && b.vx === 0 && b.vy === 0));
  }

  /** Run to the end without drawing; used by the computer player and the tests. */
  finish(max = 9) {
    for (let t = 0; t < max && !this.settled(); t += STEP) this.step();
    return this;
  }
}

/** Starting line-up: each team in a gentle arc on its own side. */
export function lineUp(count, ups) {
  const out = [];
  for (let team = 0; team < 2; team++) for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0 : (i / (count - 1)) * 2 - 1, s = team === 0 ? 1 : -1;
    out.push(makePenguin(team * 10 + i, team, k * 2.7, s * (3.35 - Math.abs(k) * 0.75), ups[team]));
  }
  return out;
}
