import test from 'node:test';
import assert from 'node:assert/strict';
import { rounds } from './snake-match.js';

test('a decent player rarely wins on Hard', () => {
  const r = rounds('hard', 20, 900);
  assert.ok(r.wins <= 0.25, `won ${r.wins}`); assert.ok(r.time > 25, `only lasted ${r.time} seconds`);
});
