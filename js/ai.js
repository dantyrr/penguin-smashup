// The computer player: tries lots of shots on a copy of the ice and keeps the best one.
// It never sees your aim. It plans as if your penguins stay put, and the better rivals
// also check each shot against a few made-up replies.
import { edgeGap, LAST_STAGE } from './ice.js';
import { MAX_SPEED, BALL_R, slideDistance } from './physics.js';

function score(w, team, before) {
  const next = Math.min(LAST_STAGE, w.stage + 1);
  let s = 0;
  for (const b of w.bodies) {
    if (b.kind !== 'penguin' || !before.has(b.id)) continue;
    const mine = b.team === team, gone = b.state !== 'ice';
    const gap = gone ? 0 : edgeGap(b.x, b.y, next);
    if (gone) s += mine ? -130 : 100;
    else if (gap < 0) s += mine ? -75 : 55;                 // will go when the ring breaks off
    else s += (mine ? 1 : -1) * Math.min(gap, 2.2) * 6;
  }
  return s;
}

const powerFor = (dist) => {
  let lo = 0, hi = MAX_SPEED;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; slideDistance(m) < dist ? (lo = m) : (hi = m); }
  return lo / MAX_SPEED;
};

function candidates(w, b, team, n, rand) {
  const foes = w.alive(1 - team), list = [];
  const inward = Math.hypot(b.x, b.y);
  if (inward > 0.6) list.push({ dx: -b.x / inward, dy: -b.y / inward, p: powerFor(inward * 0.7) });
  while (list.length < n) {
    const f = foes[Math.floor(rand() * foes.length)];
    const a = f && rand() < 0.85 ? Math.atan2(f.y - b.y, f.x - b.x) + (rand() - 0.5) * 0.5 : rand() * Math.PI * 2;
    list.push({ dx: Math.cos(a), dy: Math.sin(a), p: 0.35 + rand() * 0.65 });
  }
  return list;
}

/** Decide this round for `team`. Returns {aims: {id: aim}, power: null | {key, ...}} */
export function plan(world, team, hand, rival, rand) {
  const it = planSteps(world, team, hand, rival, rand);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/** The same, a little at a time, so the game stays smooth while the computer thinks. */
export function* planSteps(world, team, hand, rival, rand) {
  const w = world.clone(), aims = {};
  const before = new Set(w.alive().map((b) => b.id));
  let power = null;
  yield;

  const usable = hand.filter(() => rand() < rival.power);
  if (usable.length) {
    const key = usable[Math.floor(rand() * usable.length)], mine = w.alive(team), foes = w.alive(1 - team);
    if (key === 'giant' && mine.length) {
      const b = mine[Math.floor(rand() * mine.length)];
      w.setGiant(w.bodies.find((q) => q.id === b.id), true);
      power = { key, id: b.id };
    } else if (key === 'banana' && foes.length && mine.length) {
      const f = foes[Math.floor(rand() * foes.length)], m = mine[Math.floor(rand() * mine.length)], k = 0.35 + rand() * 0.3;
      power = { key, x: f.x + (m.x - f.x) * k, y: f.y + (m.y - f.y) * k };
    } else if (key === 'ball' && foes.length) {
      const pos = ballSpot(w, team);
      w.bodies.push(makeBall(team, pos));
      power = { key, ...pos };
    } else if (key === 'walrus') power = { key };
  }

  const replies = [{}];                                     // {} = you do nothing
  for (let i = 0; i < rival.foresight; i++) {
    const r = {}, mine = w.alive(team);
    for (const f of w.alive(1 - team)) {
      const t = mine[Math.floor(rand() * mine.length)], a = Math.atan2(t.y - f.y, t.x - f.x) + (rand() - 0.5) * 0.35;
      r[f.id] = { dx: Math.cos(a), dy: Math.sin(a), p: 0.55 + rand() * 0.45 };
    }
    replies.push(r);
  }

  const movers = w.bodies.filter((b) => b.team === team && b.state === 'ice');
  for (const b of movers) {
    let best = null, bestScore = -Infinity;
    const list = candidates(w, b, team, rival.tries, rand);
    if (rival.tries > 10) list.push({ dx: 0, dy: 1, p: 0 });
    for (const aim of list) {
      let s = rand() * 4;
      for (const reply of replies) {
        const t = w.clone();
        for (const q of t.bodies) {
          const go = q.id === b.id ? aim : aims[q.id] || reply[q.id];
          if (go) t.launch(q, go);
        }
        s += score(t.finish(6), team, before) / replies.length;
      }
      if (s > bestScore) { bestScore = s; best = aim; }
      yield;
    }
    const off = ((rand() + rand() - 1) * rival.wobble * Math.PI) / 180, c = Math.cos(off), s = Math.sin(off);
    aims[b.id] = { dx: best.dx * c - best.dy * s, dy: best.dx * s + best.dy * c, p: Math.min(1, best.p * (1 + (rand() - 0.5) * rival.wobble * 0.02)) };
  }
  return { aims, power };
}

export const makeBall = (team, pos) => ({
  id: 100 + team, team, kind: 'ball', x: pos.x, y: pos.y, z: 0, vx: 0, vy: 0, vz: 0, r: BALL_R, m: 3, kick: 1.05, grip: 1, bumped: false, state: 'ice',
});

/** A free spot near the team's own edge to set the bowling ball down. */
export function ballSpot(world, team) {
  const s = team === 0 ? 1 : -1;
  let best = null;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    for (const back of [1.0, 1.7, 2.6]) {
      const ux = Math.cos(a), uy = Math.sin(a), r = edgeGap(ux * 0.01, uy * 0.01, world.stage) - back;
      const x = ux * r, y = uy * r;
      let room = 9;
      for (const b of world.bodies) if (b.state === 'ice') room = Math.min(room, Math.hypot(b.x - x, b.y - y) - b.r - BALL_R);
      const v = Math.min(room, 0.5) * 20 + y * s - back * 0.3;
      if (!best || v > best.v) best = { v, x, y };
    }
  }
  return { x: best.x, y: best.y };
}
