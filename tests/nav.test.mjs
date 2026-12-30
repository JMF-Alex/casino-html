import test from 'node:test';
import assert from 'node:assert/strict';
import { createNav } from '../js/nav.js';

const nav = createNav({ x0: -10, x1: 10, z0: -10, z1: 10 }, [{ x0: -6, x1: 6, z0: -1, z1: 1 }, { x: 0, z: 6, r: 2 }]);

test('walks around a wall without entering it', () => {
  let at = { x: 0, z: -5 };
  const path = nav.path(at, { x: 0, z: 3 });
  assert.ok(path.length > 1);
  for (const p of path) {
    for (let k = 0; k <= 20; k++) assert.ok(!nav.blocked(at.x + ((p.x - at.x) * k) / 20, at.z + ((p.z - at.z) * k) / 20));
    at = p;
  }
  assert.deepEqual(at, { x: 0, z: 3 });
});

test('a blocked destination ends beside it', () => {
  const end = nav.path({ x: -8, z: 8 }, { x: 0, z: 6 }).at(-1);
  assert.ok(end && !nav.blocked(end.x, end.z) && Math.hypot(end.x, end.z - 6) < 4);
});
