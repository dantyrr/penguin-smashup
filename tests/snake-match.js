// Plays whole rounds of Snakes & Acres with the computer steering for you, without drawing anything.
import assert from 'node:assert/strict';
import { World } from '../snake/js/world.js';

// How a decent player behaves. The numbers mean the same as `ways` in snake/js/data.js.
const PLAYER = { react: 0.28, sight: 24, nerve: 0.7, hunt: 0.5, pack: 9, grudge: 1, truce: 0, manners: 0, caution: 1.05, loop: [9, 24], oops: 0.12, tricks: 0.7 };

/** Share of rounds won, and how many seconds they last. */
export function rounds(level, n, seed) {
  let wins = 0, time = 0;
  for (let i = 0; i < n; i++) {
    const w = new World({ level, seed: seed + i, pilot: PLAYER });
    while (!w.over && w.time < 900) { w.step(); w.events.length = 0; }
    assert.ok(w.over, `round ${i} on ${level} never ended`);
    if (w.over.winner?.you) wins++; time += w.time;
  }
  return { wins: wins / n, time: time / n };
}
