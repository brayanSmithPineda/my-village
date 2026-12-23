import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkRoute } from '../src/house/navigation.js';

const bounds = (x, z) => Math.abs(x) > 5 || Math.abs(z) > 5;
const wall = (x, z) => bounds(x, z) || (Math.abs(x) < 0.25 && Math.abs(z - 2) > 0.26);
test('a diagonal route takes the doorway and clears a tall obstacle', () => {
  const start = { x: -4.8, z: -4.7 },
    end = { x: 4, z: -3 };
  const blocked = (x, z) => wall(x, z) || (x > 1 && x < 3 && z > -2 && z < 2);
  const path = walkRoute(start, end, blocked);
  let p = start;
  for (const next of path) {
    for (let i = 1; i <= 100; i++) assert.ok(!blocked(p.x + ((next.x - p.x) * i) / 100, p.z + ((next.z - p.z) * i) / 100));
    p = next;
  }
  assert.ok(Math.hypot(end.x - p.x, end.z - p.z) < 0.2);
});
test('an unreachable destination stops at a wall', () => {
  const path = walkRoute({ x: -3, z: 0 }, { x: 3, z: 0 }, (x, z) => bounds(x, z) || Math.abs(x) < 0.25);
  assert.equal(path.at(-1).x, -0.25);
});
test('a clear path has no unnecessary turns', () => {
  assert.deepEqual(walkRoute({ x: 0, z: 0 }, { x: 3, z: 3 }, bounds), [{ x: 3, z: 3 }]);
});
