import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, edgeGap, iceRadius, outline } from '../js/ice.js';
import { World, makePenguin, lineUp, slideDistance, MAX_SPEED } from '../js/physics.js';
import { ballSpot } from '../js/ai.js';

const right = { dx: 1, dy: 0, p: 1 };
const world = (bodies, opt) => { const w = new World(opt); w.bodies = bodies; return w; };

test('every iceberg fits inside the one before it', () => {
  for (let s = 1; s < STAGES.length; s++) for (let a = 0; a < 6.3; a += 0.02) assert.ok(iceRadius(a, s) < iceRadius(a, s - 1) - 0.2, `stage ${s} at ${a}`);
  for (const [x, y] of outline(2)) assert.ok(Math.abs(edgeGap(x, y, 2)) < 1e-9);
});

test('the aim preview matches where a penguin really stops', () => {
  const b = makePenguin(0, 0, -4, 0), w = world([b]);
  w.launch(b, { dx: 1, dy: 0, p: 0.6 }); w.finish();
  assert.ok(Math.abs(b.x + 4 - slideDistance(MAX_SPEED * 0.6)) < 0.15);
});

test('a full-power hit knocks a rival off, and edge saver brings one back', () => {
  for (const saves of [0, 1]) {
    const a = makePenguin(0, 0, 0, 0), b = makePenguin(10, 1, 3, 0), w = world([a, b], { saves: [0, saves] });
    w.launch(a, right); w.finish();
    assert.equal(b.state, saves ? 'ice' : 'out');
    assert.equal(w.saves[1], 0);
    if (saves) assert.ok(edgeGap(b.x, b.y, 0) > 0);
  }
});

test('upgrades and the giant do what the shop says', () => {
  const run = (up, giant) => {
    const a = makePenguin(0, 0, -3, 0), b = makePenguin(10, 1, 0, 0, up), w = world([a, b]);
    if (giant) w.setGiant(b, true);
    w.launch(a, { dx: 1, dy: 0, p: 0.5 }); w.finish();
    return b.x;
  };
  const plain = run({});
  assert.ok(run({ grip: 3 }) < plain * 0.8);
  assert.ok(run({ belly: 3 }) < plain);
  assert.ok(run({}, true) < plain * 0.4);
  const a = makePenguin(0, 0, 0, 0, { power: 3 }), w = world([a]); w.launch(a, right);
  assert.ok(a.vx > MAX_SPEED * 1.2);
});

test('banana peels trip whoever slides over them, once', () => {
  const a = makePenguin(0, 0, -3, 0), w = world([a]);
  w.bananas.push({ x: 0, y: 0 }); w.launch(a, { dx: 1, dy: 0, p: 0.7 }); w.finish();
  assert.ok(w.bananas[0].used && Math.abs(a.y) > 0.5);
});

test('the walrus crosses the ice, shoves penguins and leaves', () => {
  let shoved = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const w = world(lineUp(3, [{}, {}]), { seed }), start = w.bodies.map((b) => [b.x, b.y]);
    w.sendWalrus(); w.finish(14);
    assert.equal(w.walrus, null, `seed ${seed}: still here`);
    if (w.bodies.some((b, i) => Math.hypot(b.x - start[i][0], b.y - start[i][1]) > 0.5)) shoved++;
  }
  assert.ok(shoved >= 24, `only bothered anyone in ${shoved}/30`);
});

test('shrinking the ice drops whoever stands on the outer ring', () => {
  const a = makePenguin(0, 0, 0, 0), b = makePenguin(10, 1, iceRadius(0, 0) - 0.3, 0), w = world([a, b]);
  w.shrink(1); w.finish();
  assert.equal(a.state, 'ice'); assert.equal(b.state, 'out');
});

test('the bowling ball is set down on free ice', () => {
  for (let s = 0; s < 5; s++) {
    const w = new World({ stage: s }); w.bodies = lineUp(3, [{}, {}]).map((b) => ({ ...b, x: b.x * STAGES[s], y: b.y * STAGES[s] }));
    const p = ballSpot(w, 0), gap = edgeGap(p.x, p.y, s);
    assert.ok(gap > 0.3, `stage ${s}: ${gap}`);
  }
});
