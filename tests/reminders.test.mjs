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
const { reminder } = await vite.ssrLoadModule('/src/reminders.ts');
const prefs = { enabled: true, pending: true, time: '09:00', repeat: false, progress: true, titles: false };
const at = (hour, minute = 0) => new Date(2026, 11, 29, hour, minute);
const day = dateKey(at(9));
function example() {
  const s = defaultState();
  s.onboarded = true;
  s.tasks = [
    { title: 'Private', id: 'a', due: day, minutes: 20 },
    { title: 'Later', id: 'b', due: '2026-12-30' },
    { title: 'Done', id: 'c', due: day, done: day },
  ];
  return s;
}
test('pending reminders are opt-in and hide names and exclude completed or future tasks', () => {
  const s = example();
  assert.equal(reminder(s, { ...prefs, enabled: false }, at(9)), undefined);
  assert.equal(reminder(s, prefs, at(8, 59)), undefined);
  assert.equal(reminder(s, prefs, at(9)).body, 'One task is pending. Open Today to get started.');
  s.tasks[0].done = day;
  assert.equal(reminder(s, prefs, at(9)), undefined);
  s.tasks.push({ id: 'x', title: 'Yesterday', due: '2026-12-28' });
  assert.match(reminder(s, { ...prefs, titles: true }, at(9)).body, /Yesterday/);
});
test('late opens catch up only the latest slot and respect quiet hours', () => {
  const s = example(),
    repeat = { ...prefs, repeat: true };
  assert.equal(reminder(s, prefs, at(14, 28)).id, reminder(s, prefs, at(9)).id);
  assert.equal(reminder(s, prefs, at(20)), undefined);
  assert.equal(reminder(s, repeat, at(14, 28)).id, reminder(s, repeat, at(13)).id);
  assert.ok(reminder(s, { ...prefs, time: '21:00' }, at(21, 15)));
  assert.equal(reminder(s, { ...prefs, time: '21:00' }, at(22)), undefined);
  assert.equal(reminder(s, prefs, at(13)).id, reminder(s, prefs, at(9)).id);
  assert.notEqual(reminder(s, repeat, at(9)).id, reminder(s, repeat, at(13)).id);
  assert.ok(reminder(s, repeat, at(17)));
  assert.equal(reminder(s, repeat, at(21)), undefined);
});
test('paused task gets a resume prompt and resumed timers account for saved minutes', () => {
  const s = example();
  s.sessions = [{ taskId: 'a', pausedMinutes: 20, seconds: 300 }];
  assert.match(reminder(s, prefs, at(9)).body, /resume/);
  s.focus = { start: at(9).getTime(), taskId: 'a', minutes: 20, offset: 300 };
  assert.equal(reminder(s, prefs, at(9, 4)), undefined);
  assert.match(reminder(s, prefs, at(9, 5)).body, /10 min/);
  assert.equal(reminder(s, prefs, at(9, 6)), undefined);
  assert.equal(reminder(s, { ...prefs, progress: false }, at(9, 5)), undefined);
  delete s.focus.taskId;
  assert.equal(reminder(s, prefs, at(9, 5)), undefined);
});
