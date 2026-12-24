import test from 'node:test';
import assert from 'node:assert/strict';
import { rounds } from './snake-match.js';

test('a decent player sometimes wins on Medium', () => {
  const r = rounds('medium', 24, 900);
  assert.ok(r.wins >= 0.1 && r.wins <= 0.6, `won ${r.wins}`); assert.ok(r.time > 45, `only lasted ${r.time} seconds`);
});
