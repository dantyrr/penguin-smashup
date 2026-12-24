// Plays whole matches, computer against computer, without drawing anything.
import assert from 'node:assert/strict';
import { World, lineUp, rng } from '../js/physics.js';
import { LAST_STAGE } from '../js/ice.js';
import { plan, makeBall } from '../js/ai.js';
import { POWER_KEYS, SQUAD } from '../js/data.js';

function match(r0, r1, seed, up0 = {}, up1 = {}) {
  const rand = rng(seed), w = new World({ seed }); w.bodies = lineUp(SQUAD, [up0, up1]);
  for (let round = 1; round <= 30; round++) {
    w.bodies = w.bodies.filter((b) => b.kind === 'penguin' && b.state !== 'out'); w.bananas = [];
    const plans = [r0, r1].map((r, t) => plan(w, t, [POWER_KEYS[Math.floor(rand() * 4)]], r, rand));
    plans.forEach(({ aims, power }, t) => {
      if (power?.key === 'giant') w.setGiant(w.bodies.find((b) => b.id === power.id), true);
      if (power?.key === 'banana') w.bananas.push({ x: power.x, y: power.y });
      if (power?.key === 'ball') w.bodies.push(makeBall(t, power));
      if (power?.key === 'walrus' && !w.walrus) w.sendWalrus();
      for (const b of w.bodies) if (aims[b.id]) w.launch(b, aims[b.id]);
    });
    if (round > 5 && !w.walrus) w.sendWalrus();
    w.finish(14); w.bodies = w.bodies.filter((b) => b.kind === 'penguin'); w.bodies.forEach((b) => w.setGiant(b, false));
    if (w.alive(0).length && w.alive(1).length) { w.shrink(Math.min(LAST_STAGE, w.stage + 1)); w.finish(); }
    const n = [w.alive(0).length, w.alive(1).length];
    if (!n[0] || !n[1]) return { win: n[0] ? 0 : n[1] ? 1 : -1, round };
  }
  assert.fail('match never ended');
}

/** Score for the second rival (win 1, draw a half) and how long matches last. */
export function tally(a, b, n, seed) {
  let win = 0, rounds = 0, worst = 0;
  for (let i = 0; i < n; i++) { const r = match(a, b, seed + i); win += r.win === 1 ? 1 : r.win < 0 ? 0.5 : 0; rounds += r.round; worst = Math.max(worst, r.round); }
  return { win: win / n, rounds: rounds / n, worst };
}
