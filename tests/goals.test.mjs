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
const { progress, goalIslands, week } = await vite.ssrLoadModule('/src/goals.ts');
const { focusReport } = await vite.ssrLoadModule('/src/focusOverview.ts');
const goal = (kind) => ({
  kind,
  id: 'one',
  habits: ['a', 'b'],
  tasks: ['t'],
  entries: [],
  steps: [],
  target: 2,
  monument: 'tree',
});
const day = '2026-12-27';
test('linked tasks and habits count elapsed seconds only once, including midnight splits', () => {
  const s = defaultState();
  s.sessions = [
    {
      day,
      goal: 'a',
      taskId: 't',
      minutes: 60,
      seconds: 2400,
      done: false,
      spill: { day: '2026-12-26', seconds: 600 },
    },
    { day, goal: 'b', unlinked: true, minutes: 80 },
    { day, goal: 'c', taskId: 't', unlinked: true, minutes: 20 },
  ];
  const p = progress(s, goal('hours'));
  assert.equal(p.percent, 50);
  assert.equal(p.byDay.get(day), 3000);
  assert.equal(p.seconds, 3600);
  assert.equal(progress(s, goal('money')).value, 0);
});
test('consistency counts calendar days and tasks count completed items', () => {
  const s = defaultState();
  s.checkins = { [day]: ['a', 'b'], '2026-12-25': ['c'] };
  s.tasks = [
    { id: 't', goal: 'a', done: day },
    { id: 'u', goal: 'b' },
    { id: 'v', goal: 'c', done: day },
  ];
  assert.equal(progress(s, goal('days')).value, 1);
  assert.equal(progress(s, goal('tasks')).value, 1);
});
test('manual totals replace prior amounts and can be corrected', () => {
  const g = goal('money');
  g.entries = [
    { day, value: 10 },
    { day, value: 2 },
    { day, value: 1.5 },
  ];
  const p = progress(defaultState(), g);
  assert.equal(p.value, 1.5);
  assert.equal(p.percent, 75);
});
test('priority, page boundaries, milestones, and archive control islands', () => {
  const s = defaultState();
  s.goals = [1, 2, 3, 4, 5].map((i) => ({
    ...goal('steps'),
    id: String(i),
    priority: i === 5,
    archived: i === 1,
    steps: [{ done: day }, {}],
  }));
  assert.deepEqual(
    goalIslands(s).map((x) => x.id),
    ['5', '2', '3']
  );
  assert.deepEqual(goalIslands(s, 1), [{ id: '4', type: 'tree', stage: 2 }]);
});
test('Sunday reflection covers Monday through Sunday in local time', () => {
  const s = defaultState();
  s.goals = [goal('hours')];
  s.sessions = ['2026-12-20', '2026-12-21', day, '2026-12-28'].map((day) => ({ day, goal: 'a', minutes: 30 }));
  const w = week(s, new Date(2026, 11, 27, 18));
  assert.equal(w.start, '2026-12-21');
  assert.equal(w.minutes, 60);
  assert.equal(w.advanced.length, 1);
});
test('replay shows stages from creation, with no private text in island data', async () => {
  const { timeline } = await vite.ssrLoadModule('/src/memories.ts');
  const s = defaultState();
  s.goals = [
    {
      ...goal('amount'),
      created: '2026-12-24',
      title: 'Private',
      entries: [
        { day: '2026-12-25', value: 1 },
        { day: '2026-12-26', value: 2 },
      ],
    },
  ];
  const frames = timeline(s, []);
  assert.deepEqual(
    frames.map((f) => f.goalSites[0].stage),
    [0, 2, 4]
  );
  assert.ok(!JSON.stringify(frames).includes('Private'));
});

test('focus follows the chosen landmark even beyond the first three islands', async () => {
  const { focusLandmark } = await vite.ssrLoadModule('/src/goals.ts');
  const s = defaultState();
  s.goals = ['a', 'b', 'c', 'd'].map((id) => ({ ...goal('hours'), id }));
  s.focus = { goal: 'a', minutes: 5, start: Date.now() };
  assert.equal(focusLandmark(s, 'd'), 'd');
  s.focus.taskId = 'unrelated';
  assert.equal(focusLandmark(s), undefined);
  s.goals[1].tasks.push('unrelated');
  assert.equal(focusLandmark(s), 'b');
  s.goals[1].archived = true;
  assert.equal(focusLandmark(s), undefined);
});

test('focus overview ranks goals, separates overall progress and only counts shared time once', () => {
  const s = defaultState(),
    now = new Date(2027, 0, 1, 12);
  s.goals = [
    { ...goal('steps'), id: 'finished', title: 'Completed', habits: [], tasks: [], steps: [{ done: day }] },
    { ...goal('hours'), title: 'Main' },
    { ...goal('hours'), id: 'second', title: 'Shared', habits: ['a'], tasks: [] },
    { ...goal('days'), id: 'hidden', archived: true },
  ];
  s.sessions = [
    {
      goal: 'a',
      taskId: 't',
      minutes: 10,
      day: '2026-12-31',
      seconds: 650,
      pausedMinutes: 60,
      spill: { day: '2027-01-01', seconds: 50 },
    },
    { goal: 'a', taskId: 'x', unlinked: true, day: '2027-01-01', minutes: 2 },
    { goal: 'b', day, minutes: 60 },
  ];
  const today = focusReport(s, 'goals', 'today', now);
  assert.equal(today.total, 170);
  assert.equal(today.other, 120);
  assert.equal(today.overlap, true);
  assert.deepEqual(
    today.rows.map((x) => x.seconds),
    [50, 50, 0]
  );
  assert.equal(today.rows[2].percent, 100);
  assert.equal(focusReport(s, 'goals', 'week', now).rows[0].seconds, 650);
  assert.equal(focusReport(s, 'goals', 'all', now).rows[0].seconds, 4250);
});
test('unlinked task time stays out of habit totals and counts toward a directly linked goal', () => {
  const s = defaultState(),
    now = new Date(2026, 11, 27, 12);
  s.goals = [{ ...goal('hours'), title: 'Work' }];
  s.sessions = [{ day, taskId: 't', goal: s.districts[0].id, unlinked: true, minutes: 25 }];
  const habits = focusReport(s, 'habits', 'week', now);
  assert.equal(habits.rows.length, s.districts.length);
  assert.equal(habits.rows[0].seconds, 0);
  assert.equal(habits.other, 1500);
  assert.equal(focusReport(s, 'goals', 'week', now).rows[0].seconds, 1500);
});
