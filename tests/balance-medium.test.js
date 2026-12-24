import test from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS } from '../js/data.js';
import { tally } from './match.js';

test('medium beats easy more often than not, in a short match', () => {
  const r = tally(RIVALS.easy, RIVALS.medium, 60, 100);
  assert.ok(r.win > 0.55, `won ${r.win}`);
  assert.ok(r.rounds > 2.5 && r.rounds < 6 && r.worst <= 12, `rounds ${r.rounds}, longest ${r.worst}`);
});
