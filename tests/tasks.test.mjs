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
const { defaultState, dateKey } = await vite.ssrLoadModule('/src/store.ts');
const { agenda, finishTask } = await vite.ssrLoadModule('/src/tasks.ts');
const { dailyFocus, recordFocus, resumeFocus, pausedFor, garden } = await vite.ssrLoadModule('/src/together.ts');
const { coins } = await vite.ssrLoadModule('/src/economy.ts');
const day = dateKey();
const row = (id, extra = {}) => ({ id, title: 'Same title', due: day, ...extra });

test('quick tasks pay once without fabricating a session or habit', () => {
  const s = defaultState();
  const before = coins(s);
  s.tasks = [row('a', { goal: s.districts[0].id }), row('b', { minutes: 5 })];
  assert.equal(finishTask(s, 'a'), false);
  finishTask(s, 'a');
  finishTask(s, 'b');
  assert.equal(coins(s), before + 2);
  assert.equal(garden(s).minutes, 1);
  assert.equal(dailyFocus(s).size, 0);
  assert.deepEqual(s.checkins, {});
  assert.equal(s.tasks[1].done, undefined);
  assert.equal(finishTask(s, 'b', day, true), true);
  s.tasks.push(row('c'));
  finishTask(s, 'c');
  assert.equal(s.taskNights.length, 1);
});

test('paused tasks and a habit on the same plot keep independent clocks', () => {
  const s = defaultState(),
    goal = s.districts[0].id,
    start = Date.now();
  for (const [taskId, seconds] of [
    ['a', 18],
    ['b', 23],
    [undefined, 14],
  ]) {
    s.focus = { taskId, goal, start, minutes: 1, task: 'Same title' };
    recordFocus(s, start + seconds * 1000, true);
  }
  assert.equal(pausedFor(s, goal).seconds, 14);
  assert.ok(resumeFocus(s, goal, start + 30000, 'b'));
  assert.equal(s.focus.offset, 23);
  const finished = recordFocus(s, start + 67000);
  assert.equal(finished.taskId, 'b');
  assert.equal(finished.done, true);
  assert.equal(pausedFor(s, goal, 'a').seconds, 18);
  assert.equal(pausedFor(s, goal, 'b'), undefined);
  assert.equal(pausedFor(s, goal).seconds, 14);
});

test('overdue and future tasks stay separate and high priority comes first', () => {
  const s = defaultState();
  assert.equal(agenda(s).total, 0);
  s.tasks = [
    row('a'),
    row('b', { priority: true }),
    row('past', { due: '2001-01-01' }),
    row('later', { due: '2099-01-01' }),
  ];
  const list = agenda(s);
  assert.deepEqual(
    list.pending.map((x) => x.id),
    ['b', 'a'],
  );
  assert.equal(list.overdue[0].id, 'past');
  assert.equal(list.upcoming[0].id, 'later');
  finishTask(s, 'later');
  assert.equal(s.tasks[3].done, undefined);
});

test('unlinked task focus grows the village without advancing a weekly habit target', () => {
  const s = defaultState(),
    goal = s.districts[0].id,
    start = Date.now();
  s.tasks = [row('a', { minutes: 1 })];
  s.focus = { taskId: 'a', goal, minutes: 1, start };
  recordFocus(s, start + 60000);
  assert.equal(dailyFocus(s, goal).size, 0);
  assert.equal([...dailyFocus(s).values()][0], 60);
});

test('resizing a resumed task keeps checkpoints and cannot revive an expired session', async () => {
  const { adjustTask, worked } = await vite.ssrLoadModule('/src/taskTimer.ts');
  const s = defaultState();
  const start = Date.now();
  s.tasks = [row('job', { minutes: 60 })];
  s.focus = { start, offset: 600, credited: 1700, minutes: 60, taskId: 'job', goal: s.districts[0].id };
  const now = start + 1800000;
  for (const bad of [0, 40, 181, 45.5, NaN]) assert.equal(adjustTask(s, bad, now), false);
  assert.equal(s.tasks[0].minutes, 60);
  assert.equal(adjustTask(s, 75, now), true);
  assert.equal(s.tasks[0].minutes, 75);
  assert.equal(worked(s.focus, now), 2400);
  assert.equal(s.focus.credited, 1700);
  assert.equal(adjustTask(s, 90, start + 3900000), false);
});
