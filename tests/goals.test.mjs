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
  s.goals = ['a','b','c','d'].map(id=>({...goal('hours'),id}));
  s.focus={goal:'a',minutes:5,start:Date.now()};
  assert.equal(focusLandmark(s,'d'),'d');
  s.focus.taskId='unrelated';
  assert.equal(focusLandmark(s),undefined);
  s.goals[1].tasks.push('unrelated');
  assert.equal(focusLandmark(s),'b');
  s.goals[1].archived=true;
  assert.equal(focusLandmark(s),undefined);
});
