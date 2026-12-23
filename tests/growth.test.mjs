import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());
const { historyOf, grantFurniture, nextPrize, milestones } = await vite.ssrLoadModule('/src/house/growth.ts');
const { defaultState } = await vite.ssrLoadModule('/src/store.ts');
const { canPlace, dims } = await vite.ssrLoadModule('/src/grid.ts');
const { timeline } = await vite.ssrLoadModule('/src/memories.ts');
const day = (n) => new Date(Date.UTC(2024, 0, n)).toISOString().slice(0, 10);

test('a day counts once, including across leap day, and a break preserves the best streak', () => {
  const history = historyOf(
    { [day(61)]: ['a'], [day(59)]: ['a', 'b'], [day(60)]: ['b'], [day(62)]: [], [day(65)]: ['b'], [day(66)]: ['b'] },
    day(65),
  );
  assert.deepEqual(
    history.map((h) => h.best),
    [1, 2, 3, 3],
  );
  assert.deepEqual(history.at(-1).counts, { a: 2, b: 3 });
  assert.equal(history.at(-1).level, 3);
});
test('each milestone unlocks by streak or double the active days', () => {
  for (const step of [1, 2]) {
    const data = Object.fromEntries(Array.from({ length: 365 * step }, (_, i) => [day(1 + i * step), ['goal']]));
    const history = historyOf(data, '2030-01-01');
    for (const [n] of milestones) {
      assert.equal(history[n * step - 1].level, n);
      assert.ok(history[n * step - 2].level < n);
    }
  }
});
test('outdoor rewards stay in storage and cannot be claimed again after undo or sale', () => {
  const s = defaultState(),
    ids = s.districts.map((d) => d.id);
  const before = s.placed.length;
  s.checkins[day(1)] = ids;
  assert.deepEqual(grantFurniture(s), Array(6).fill('flowers'));
  assert.equal(nextPrize(s, 0).target, 3);
  s.placed.splice(before, 1);
  s.checkins = {};
  grantFurniture(s);
  s.checkins[day(1)] = ids;
  assert.deepEqual(grantFurniture(s), []);
  for (let i = 2; i <= 230; i++) s.checkins[day(i)] = ids;
  assert.equal(grantFurniture(s).length, 54);
  assert.ok(s.placed.slice(before).every((p) => canPlace(s.placed, p)));
});
test('legacy furniture does not block new garden rewards', () => {
  const s = defaultState(),
    { cols, rows } = dims('0');
  for (let gx = 0; gx < cols; gx++)
    for (let gz = 0; gz < rows; gz++) s.placed.push({ uid: gx + '-' + gz, id: 'chair', zone: '0', gx, gz, r: 0 });
  s.checkins[day(1)] = [s.districts[0].id];
  grantFurniture(s);
  assert.equal(s.inventory.flowers, 1);
});
test('seasonal collectibles stay unlocked after a new season begins', () => {
  const data = Object.fromEntries([1, 3, 17, 62, 63, 68, 104].map((n) => [day(n), ['a']]));
  assert.deepEqual(historyOf(data, day(104)).at(-1).charms, [0, 1]);
});

test('replay keeps focus, care, milestone and check-in dates distinct and honors renamed goals', () => {
  const s = defaultState();
  const goal = s.districts[0];
  s.pet = { born: day(1), name: 'A', species: 'cat' };
  s.checkins = { [day(1)]: [goal.id], [day(5)]: [goal.id] };
  s.sessions = [{ day: day(2), seconds: 3600, done: true, buddy: { ...s.pet, name: 'B' } }];
  s.builds = [
    { id: 'desk', goalId: goal.id, goal: 'Old name', day: day(2), village: true },
    { id: 'desk', goal: goal.name, day: day(5), village: true },
  ];
  s.together = { care: { [day(3)]: ['feed'] } };
  s.achievements = [{ kind: 'course', day: day(4) }];
  const frames = timeline(s, historyOf(s.checkins));
  assert.deepEqual(
    frames.map((f) => f.days),
    [1, 1, 1, 1, 2],
  );
  assert.deepEqual(
    frames.map((f) => f.plots[0].completed.desk),
    [undefined, 1, 1, 1, 2],
  );
  assert.deepEqual(
    frames.map((f) => f.garden.trees),
    [0, 1, 1, 1, 1],
  );
  assert.deepEqual(
    frames.map((f) => f.achievements.length),
    [0, 0, 0, 1, 1],
  );
  assert.equal(frames[2].buddy.name, 'B');
  assert.deepEqual(frames[1].lit, []);
  assert.equal(frames[1].buddyLevel, 2);
});
test('legacy saves without dated village events have no fictitious replay', () => {
  assert.deepEqual(timeline(defaultState(), []), []);
});
