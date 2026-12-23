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
const { status, weekStats } = await vite.ssrLoadModule('/src/schedule.ts');
const { defaultState, giftYear } = await vite.ssrLoadModule('/src/store.ts');
const { recordFocus } = await vite.ssrLoadModule('/src/together.ts');
const { coins, preserveBonuses, checkinReward } = await vite.ssrLoadModule('/src/economy.ts');
const { plots } = await vite.ssrLoadModule('/src/workshop.ts');
const { buildTotal } = await vite.ssrLoadModule('/src/village.ts');
const monday = new Date(2026, 11, 21, 12);
test('legacy goals stay daily and days follow the local calendar', () => {
  const s = defaultState(),
    d = s.districts[0];
  const sat = new Date(2026, 11, 26, 9);
  assert.equal(status(s, d, sat).due, true);
  d.schedule = { kind: 'weekdays' };
  assert.equal(status(s, d, sat).due, false);
  assert.equal(status(s, d, monday).due, true);
  d.schedule = { kind: 'days', days: [6] };
  assert.equal(status(s, d, sat).due, true);
  assert.equal(status(s, d, monday).due, false);
});
test('weekly frequency resets each Monday and one-time goals can be checked and undone', () => {
  const s = defaultState(),
    d = s.districts[0];
  s.checkins = { '2026-12-18': [d.id], '2026-12-19': [d.id] };
  d.schedule = { kind: 'weekly', target: 2 };
  assert.equal(status(s, d, new Date(2026, 11, 20)).due, false);
  assert.equal(status(s, d, monday).due, true);
  d.schedule = { kind: 'once', since: '2026-12-21' };
  assert.equal(status(s, d, monday).due, true);
  s.checkins['2026-12-21'] = [d.id];
  assert.equal(status(s, d, monday).checked, true);
  assert.equal(status(s, d, new Date(2026, 11, 22)).due, false);
  delete s.checkins['2026-12-21'];
  assert.equal(status(s, d, new Date(2026, 11, 22)).due, true);
});
test('weekly focus includes partial time on the right goal and splits Sunday at midnight', () => {
  const s = defaultState(),
    d = s.districts[0];
  d.schedule = { kind: 'minutes', target: 5 };
  s.focus = { goal: d.id, start: +new Date(2026, 11, 20, 23, 55), minutes: 20, task: 'Sketch' };
  recordFocus(s, +new Date(2026, 11, 21, 0, 5));
  assert.equal(s.sessions[0].task, 'Sketch');
  assert.equal(s.sessions[0].done, false);
  assert.equal(status(s, d, monday).met, true);
  assert.equal(status(s, d, monday).label, '5 / 5 min this week');
  assert.equal(status(s, { ...s.districts[1], schedule: d.schedule }, monday).met, false);
  assert.equal(weekStats(s, monday).minutes, 5);
});
test('recap counts the tree that crossed the hour this week and excludes older rewards', () => {
  const s = defaultState();
  s.sessions = [
    { day: '2026-12-20', minutes: 55 },
    { day: '2026-12-21', minutes: 6 },
  ];
  s.builds = [
    { day: '2026-12-20', village: true },
    { day: '2026-12-21', village: true },
  ];
  s.achievements = [{ day: '2026-12-22' }];
  const w = weekStats(s, monday);
  assert.deepEqual([w.trees, w.days, w.minutes, w.builds, w.achievements], [1, 1, 6, 1, 0]);
});
test('new gift dates respect server minimum and roll forward after Christmas', () => {
  assert.equal(giftYear(monday), 2027);
  assert.equal(giftYear(new Date(2030, 11, 24)), 2030);
  assert.equal(giftYear(new Date(2030, 11, 25)), 2031);
});
test('editing and archiving preserve bonuses and completed construction', () => {
  const s = defaultState(),
    [first, second] = s.districts;
  s.districts = [first];
  s.checkins = { '2026-12-20': [first.id] };
  const balance = coins(s);
  preserveBonuses(s);
  s.districts.push(second);
  assert.equal(coins(s), balance);
  s.workshop = { [first.id]: { counts: { desk: 1 }, seconds: {}, selected: 'chair' } };
  s.districts = [second];
  s.archived = [first];
  assert.equal(coins(s), balance);
  assert.equal(buildTotal(plots(s)), 1);
});
test('perfect-day bonus considers scheduled goals only and pays once', () => {
  const s = defaultState(),
    [a, b] = s.districts;
  s.districts = [a, b];
  b.schedule = { kind: 'weekdays' };
  const day = '2026-12-20';
  assert.equal(checkinReward(s, a.id, day), 30);
  s.checkins[day] = [a.id];
  assert.equal(checkinReward(s, b.id, day), 10);
  assert.equal(checkinReward(s, a.id, day), 0);
});
