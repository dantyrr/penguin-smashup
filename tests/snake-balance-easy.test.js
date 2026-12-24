import test from 'node:test';
import assert from 'node:assert/strict';
import { rounds } from './snake-match.js';

test('a decent player usually wins on Easy', () => {
  const r = rounds('easy', 16, 900);
  assert.ok(r.wins >= 0.75, `won ${r.wins}`); assert.ok(r.time > 45, `only lasted ${r.time} seconds`);
});
