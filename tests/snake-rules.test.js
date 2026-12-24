import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World, MID, SEA, STEP } from '../snake/js/world.js';
import { LEVELS, LEVEL_KEYS, SECONDS, GOAL, SKINS, PLAYER_SKINS, CLOSE } from '../snake/js/data.js';

/** An island with you and one rival who does as it's told, each on a small patch, far apart. */
function duel(level = 'medium') {
  const w = new World({ level, seed: 5 }), [, me, foe] = w.snakes; w.items = []; w.nextItem = 1e9;
  for (const s of w.snakes) if (s && s !== me && s !== foe) { s.alive = false; s.back = 1e9; }
  for (let i = 0; i < w.own.length; i++) if (w.own[i] !== SEA) w.give(i, 0);
  foe.bot = foe.alive = false; me.skins = 0; place(w, me, MID - 30, MID, 0);
  foe.alive = true; place(w, foe, MID + 30, MID, Math.PI);       // a snake with no land at all is out, so it joins once it has some
  return { w, me, foe };
}
function place(w, s, x, y, a) { w.clearTrail(s); Object.assign(s, { x, y, a, want: a, path: [], safe: 0, dizzy: 0, bumped: 0 }); w.claimDisc(s, x, y, 5); w.events.length = 0; }
const go = (w, s, a, secs) => { s.want = a; for (let t = 0; t < secs; t += STEP) w.step(); };
const has = (w, type) => w.events.filter((e) => e.type === type);
const loop = (w, s) => { go(w, s, 0, 1.2); go(w, s, Math.PI / 2, 0.9); go(w, s, Math.PI, 1.2); go(w, s, -Math.PI / 2, 0.9); };
const count = (w, s) => w.own.reduce((n, o) => n + (o === s.id), 0);

test('a loop back home claims everything inside it', () => {
  const { w, me, foe } = duel(), before = me.cells; foe.want = 0; loop(w, me);
  assert.ok(me.cells > before + 180, `only grew from ${before} to ${me.cells}`); assert.equal(me.out, false);
  assert.equal(w.ownerAt(MID - 30 + 9, MID + 7), me.id, 'the middle of the loop is mine'); assert.equal(count(w, me), me.cells);
  assert.ok(!w.trail.includes(me.id), 'no body left behind');
});

test('biting a rival who is out beats them and wins all their land', () => {
  const { w, me, foe } = duel(); w.claimDisc(foe, MID + 30, MID + 10, 9); const theirs = foe.cells, mine = me.cells;
  go(w, foe, Math.PI, 1.6); assert.ok(foe.out); const p = foe.path[foe.path.length - 20];
  place(w, me, p[0], p[1] - 9, Math.PI / 2); const grown = me.cells; go(w, me, Math.PI / 2, 0.8);
  assert.equal(foe.alive, false); assert.equal(foe.cells, 0); assert.equal(me.kos, 1); assert.ok(me.cells >= grown + theirs - 40 && me.cells > mine); assert.equal(has(w, 'beat')[0].how, 'bitten');
});

test('being bitten ends your round and hands your land to the biter', () => {
  const { w, me, foe } = duel(); go(w, me, 0, 1.6); const p = me.path[me.path.length - 20], mine = me.cells;
  place(w, foe, p[0], p[1] - 9, Math.PI / 2); const theirs = foe.cells; go(w, foe, Math.PI / 2, 0.8);
  assert.equal(w.over.how, 'bitten'); assert.equal(w.over.by, foe); assert.equal(foe.cells, theirs + mine); assert.equal(me.cells, 0);
});

test('the turtle shell protects your body and leaves the biter dizzy', () => {
  const { w, me, foe } = duel(); go(w, me, 0, 1.6); const p = me.path[me.path.length - 20]; me.slots = ['shell']; assert.ok(w.use(me, 0)); assert.equal(me.shell, SECONDS.shell);
  place(w, foe, p[0], p[1] - 9, Math.PI / 2); foe.want = Math.PI / 2; for (let i = 0; i < 60 && !has(w, 'bounce').length; i++) w.step();
  assert.equal(has(w, 'bounce').length, 1); assert.ok(foe.dizzy > 0); assert.ok(me.alive && !w.over);
});

test('a spare skin saves you once, and you keep your land', () => {
  const { w, me, foe } = duel(); me.skins = 1; const mine = me.cells; go(w, me, 0, 1.6); w.beat(me, foe, 'bitten');
  assert.ok(me.alive && !w.over); assert.equal(me.skins, 0); assert.equal(me.cells, mine); assert.equal(w.ownerAt(me.x, me.y), me.id); assert.ok(me.safe > 0);
  w.beat(me, foe, 'bitten'); assert.ok(w.over);
});

test('chili is faster, cold snap slows rivals but not you, the egg claims land', () => {
  const { w, me, foe } = duel(), v = w.speed(me), u = w.speed(foe); me.slots = ['chili', 'cold']; w.use(me, 0); w.use(me, 0);
  assert.ok(w.speed(me) > v * 1.5); assert.ok(w.speed(foe) < u * 0.6); assert.equal(me.slots.length, 0);
  go(w, me, 0, 0.9); assert.ok(me.out); const n = me.cells; me.slots = ['egg']; w.use(me, 0); assert.ok(me.cells > n + 200); assert.equal(me.out, false, 'and it brings you home on the spot');
});

test('your own tail: deadly on Medium and Hard, harmless on Easy', () => {
  for (const level of LEVEL_KEYS) {
    const { w, me } = duel(level); go(w, me, 0, 1); for (let i = 0; i < 90 && !w.over; i++) { me.want = me.a + 1.5; w.step(); if (!me.out) break; }
    assert.equal(w.over?.how === 'self', LEVELS[level].selfBite, level);
  }
});

test('on your own land you win a head-on bump', () => {
  const { w, me, foe } = duel(); foe.x = me.x + 8; foe.y = me.y; foe.a = foe.want = Math.PI; foe.path = []; for (let i = 0; i < 60 && foe.alive && !has(w, 'bounce').length; i++) w.step();
  assert.equal(foe.alive, false); assert.equal(has(w, 'beat')[0].how, 'home');
});

test('half the island wins the round', () => { const { w, me } = duel(); w.claimDisc(me, MID, MID, w.level.radius * 0.8); w.step(); assert.equal(w.over.winner, me); assert.ok(w.share(me) >= GOAL); });

test('long games keep their books straight on every island', () => {
  for (const level of LEVEL_KEYS) {
    const w = new World({ level, skin: null, seed: 11 }); const colours = w.snakes.filter(Boolean).map((s) => s.skin); assert.equal(new Set(colours).size, colours.length, 'nobody shares a colour');
    while (!w.over && w.time < 60) { w.step(); w.events.length = 0; for (const s of w.snakes) if (s?.alive) assert.ok(w.ownerAt(s.x, s.y) !== SEA && Number.isFinite(s.x + s.a), `${s.name} left the island`); }
    for (const s of w.snakes) if (s) { assert.equal(count(w, s), s.cells, s.name); if (!s.alive) assert.equal(s.cells, 0); }
    w.trail.forEach((t) => { if (t) assert.ok(w.snakes[t].alive && w.snakes[t].out, 'only snakes who are out have a trail'); });
  }
});

test('whatever snake you pick, every rival looks different', () => { for (const skin of PLAYER_SKINS) for (const level of LEVEL_KEYS) { const s = new World({ level, skin }).snakes.filter(Boolean).map((o) => o.skin); assert.equal(new Set(s).size, s.length, `${skin} on ${level}: ${s}`); s.forEach((k) => assert.ok(SKINS[k])); s.slice(1).forEach((k) => assert.ok(!CLOSE[skin].includes(k), `${k} is too close to ${skin}`)); } });

test('every file the snake game uses is saved for offline play', () => {
  const root = new URL('../snake/', import.meta.url), listed = new Function('self', `${readFileSync(new URL('sw.js', root), 'utf8')}; return FILES;`)({ addEventListener() {} });
  const real = ['./', 'index.html', 'manifest.webmanifest', ...['css', 'js', 'assets'].flatMap((d) => readdirSync(new URL(d, root)).map((f) => `${d}/${f}`))].filter((f) => !f.endsWith('.txt'));
  assert.deepEqual([...listed].sort(), real.sort());
});
