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
const { bond, careFor, garden, recordFocus, monday, snapshot, challenge, collectChallenge } =
  await vite.ssrLoadModule('/src/together.ts');

test('partial timers accumulate across reloads and count one active day at one minute', () => {
  let s = defaultState();
  s.pet = { born: '2026-01-01' };
  const start = +new Date(2026, 0, 3, 12);
  for (const seconds of [29, 30, 1]) {
    s.focus = { start, minutes: 15, goal: 'read' };
    s = JSON.parse(JSON.stringify(s));
    assert.equal(recordFocus(s, start + seconds * 1000).done, false);
    assert.equal(recordFocus(s), undefined);
    assert.equal(bond(s).days, seconds === 1 ? 2 : 1);
  }
  assert.equal(garden(s).minutes, 1);
  assert.equal(bond(s).unlocked.size, 1);
});
test('old saves and new timers grow together, cap elapsed time and award one trip per finish', () => {
  const s = defaultState();
  s.sessions.push({ day: dateKey(), minutes: 45, done: true });
  for (const [trip, stage] of [
    [0, 5],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 2],
  ]) {
    s.focus = { start: 1000, minutes: 15, goal: 'read' };
    assert.equal(garden(s, 2000000).stage, stage);
    assert.equal(recordFocus(s, 2000000).trip, trip);
    assert.equal(recordFocus(s, 2000000), undefined);
  }
  assert.equal(s.inventory.parkBench, 1);
  assert.equal(s.inventory.fountain, 1);
  assert.equal(garden(s).trees, 2);
  assert.equal(snapshot(s).fireflies, true);
  assert.equal(snapshot(s).butterflies, true);
});
test('repeat care earns no extra points and breaks preserve growth', () => {
  const s = defaultState();
  s.pet = { born: '2025-01-01' };
  for (let i = 0; i < 365; i++) {
    const day = dateKey(new Date(2025, 0, 1 + i * 2));
    assert.ok(careFor(s, 'pet', day));
    assert.equal(careFor(s, 'pet', day), false);
    if (i === 13) assert.ok(bond(s).unlocked.has('leaf'));
  }
  const b = bond(s);
  assert.equal(b.days, 365);
  assert.equal(b.points, 365 * 2 + 364 * 5);
  assert.equal(b.personality, 'Affectionate');
  assert.ok(b.unlocked.has('star'));
});
test('weekly pairs require opt-in and participation from both buddies, with one trophy per week', () => {
  const s = defaultState();
  assert.equal(monday(new Date(2027, 0, 3)), '2026-12-28');
  const friend = { ...snapshot(s), minutes: 120 };
  assert.equal(challenge(snapshot(s), friend).won, false);
  s.sessions.push({ minutes: 15, done: true, day: dateKey(), goalName: 'Private goal' });
  assert.doesNotMatch(JSON.stringify(snapshot(s)), /Private goal/);
  assert.equal(collectChallenge(s, friend), false);
  s.together = { sharing: true };
  assert.equal(collectChallenge(s, { ...friend, week: '2000-01-03' }), false);
  assert.equal(collectChallenge(s, { ...friend, minutes: 104 }), false);
  assert.ok(collectChallenge(s, { ...friend, minutes: 105 }));
  assert.equal(collectChallenge(s, friend), false);
  assert.equal(s.inventory.trophy, 1);
});

test('a Sunday night timer credits Monday minutes only to the new week', () => {
  const s = defaultState();
  s.pet = { born: '2026-12-20' };
  const start = +new Date(2026, 11, 20, 23, 55);
  s.focus = { start, goal: s.districts[0].id, minutes: 15 };
  const entry = recordFocus(s, start + 15 * 60000);
  assert.equal(entry.day, '2026-12-20');
  assert.equal(snapshot(s, new Date(2026, 11, 21, 1)).minutes, 10);
  assert.equal(garden(s).minutes, 15);
  assert.equal(bond(s).days, 2);
  assert.equal(s.sessions.length, 1);
});

test('care and accumulated short focus sessions end the away state', async () => {
  const { daysAway, mood } = await vite.ssrLoadModule('/src/pet.ts');
  const s = defaultState(),
    now = new Date(2026, 11, 21, 10);
  s.pet = { born: '2026-01-01' };
  assert.equal(mood(s, now), 'missing');
  careFor(s, 'play', dateKey(now));
  assert.equal(daysAway(s, now), 0);
  assert.notEqual(mood(s, now), 'missing');
  const later = new Date(2026, 11, 24, 10);
  for (let i = 0; i < 2; i++) s.sessions.push({ minutes: 0, seconds: 30, day: dateKey(later), done: false });
  assert.equal(daysAway(s, later), 0);
});

test('each focus threshold, rollover and backward clock', () => {
  const s = defaultState(),
    start = Date.now();
  s.focus = { goal: 'math', minutes: 60, start };
  for (const [minute, stage] of [
    [-1, 0],
    [0, 0],
    [5, 1],
    [15, 2],
    [25, 3],
    [45, 4],
    [60, 5],
    [90, 5],
  ]) {
    const at = start + minute * 60000;
    assert.equal(garden(s, at).stage, stage);
    if (minute > 0 && minute <= 60) assert.equal(garden(s, at - 1).stage, stage - 1);
  }
  recordFocus(s, start + 3600000);
  s.focus = { goal: 'math', minutes: 60, start: start + 3600000 };
  assert.equal(garden(s, start + 3660000).minute, 1);
  assert.equal(garden(s, start + 7200000).trees, 2);
});

test('a year of mixed sessions keeps exact seconds, trips, and tree counts through repeated saves', () => {
  let s = defaultState(), seconds = 0, completed = 0;
  const goal = s.districts[0].id;
  s.pet = { born: '2026-01-01', name: 'Milo', species: 'cat', color: '#ffeecc' };
  for (let i = 0; i < 365; i++) {
    const start = +new Date(2026, 0, i + 1, 11);
    const minutes = [15, 25, 45, 60][i % 4];
    const duration = i % 3 === 0 ? (i * 137) % (minutes * 60) : minutes * 60;
    s.focus = { goal, minutes, start };
    const end = start + duration * 1000;
    seconds += duration;
    const live = garden(s, end);
    const session = recordFocus(s, end);
    if (duration === minutes * 60) assert.equal(session.trip, completed++ % 6);
    else assert.equal(session?.trip, undefined);
    if (i % 7 === 0) s = JSON.parse(JSON.stringify(s));
    assert.deepEqual(garden(s), live);
    assert.equal(live.minutes, Math.floor(seconds / 60));
    assert.equal(live.trees, Math.floor(seconds / 3600));
  }
  assert.equal(s.inventory.parkBench, Math.floor((completed + 4) / 6));
  assert.equal(s.inventory.fountain, Math.floor(completed / 6));
  assert.equal(bond(s).finished, completed);
});

test('a completed adventure keeps its original buddy and goal after edits', () => {
  const s = defaultState();
  const start = +new Date(2026, 11, 21, 12);
  s.pet = { born: '2026-01-01', name: 'Milo', species: 'dog', color: '#ffeebb' };
  const goal = s.districts[0];
  goal.name = 'Practice guitar';
  s.focus = { goal: goal.id, minutes: 25, start };
  const session = recordFocus(s, start + 25 * 60000);
  s.pet.name = 'Riley';
  goal.name = 'Read';
  assert.equal(session.buddy.name, 'Milo');
  assert.equal(session.goalName, 'Practice guitar');
  assert.equal(collectChallenge(s, snapshot(s)), false);
});

test('all friendship milestones unlock at the intended active-day threshold', () => {
  const s = defaultState();
  s.pet = { born: '2026-01-01' };
  for (let i = 1; i <= 100; i++) {
    careFor(s, 'feed', dateKey(new Date(2026, 0, 2 * i - 1)));
    const b = bond(s);
    assert.equal(b.days, i);
    assert.equal(b.stage, i < 7 ? 'Little buddy' : i < 30 ? 'Explorer' : 'Companion');
    assert.equal(b.unlocked.has('leaf'), i >= 14);
    assert.equal(b.unlocked.has('star'), i >= 100);
    assert.equal(b.personality, i < 60 ? '' : 'Affectionate');
  }
});
