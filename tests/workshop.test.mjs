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
const { advance, project, selectPlan, plots, blueprints, crafted } = await vite.ssrLoadModule('/src/workshop.ts');
const { canPlace, dims } = await vite.ssrLoadModule('/src/grid.ts');
const { recordFocus } = await vite.ssrLoadModule('/src/together.ts');
const { prizes } = await vite.ssrLoadModule('/src/house/growth.ts');
const { coins } = await vite.ssrLoadModule('/src/economy.ts');
const start = +new Date(2026, 11, 21, 10);
function begin(s, i = 0) {
  s.focus = { goal: s.districts[i].id, start, minutes: 60 };
}
test('the workshop advances through each stage, then carries excess time to the waterwheel exactly once', () => {
  let s = defaultState();
  begin(s);
  for (const [min, phase] of [
    [0, 0],
    [5, 1],
    [15, 2],
    [21, 3],
    [30, 4],
    [39, 5],
  ]) {
    advance(s, start + min * 60000);
    assert.equal(plots(s)[0].phase, phase);
    s = JSON.parse(JSON.stringify(s));
  }
  const [result] = advance(s, start + 45 * 60000);
  assert.equal(result.id, 'desk');
  assert.equal(result.stored, false);
  assert.equal(result.day, dateKey(new Date(start)));
  assert.equal(plots(s)[0].completed.desk, 1);
  assert.equal(project(s, 0).id, 'chair');
  assert.deepEqual(advance(s, start + 45 * 60000), []);
  advance(s, start + 90 * 60000);
  assert.equal(project(s, 0).seconds, 900);
  assert.equal(s.builds.length, 1);
  assert.equal(coins(s), 50);
});
test('switching and renaming preserve work and unrelated plots stay independent', () => {
  const s = defaultState();
  begin(s);
  assert.equal(selectPlan(s, 0, 'chair'), false);
  advance(s, start + 55000);
  recordFocus(s, start + 55000);
  assert.equal(plots(s)[0].active, false);
  assert.ok(selectPlan(s, 0, 'chair'));
  assert.equal(project(s, 0).seconds, 0);
  assert.equal(selectPlan(s, 0, 'bike'), false);
  s.districts[0].name = 'Self care';
  assert.ok(selectPlan(s, 0, 'desk'));
  assert.equal(project(s, 0).seconds, 55);
  assert.ok(blueprints(s, 0).some(([id]) => id === 'aquarium'));
  assert.equal(project(s, 1).seconds, 0);
});
test('a filled legacy room does not block a village plot or lose existing furniture', () => {
  const s = defaultState(),
    { rows, cols } = dims('0');
  for (let gx = 0; gx < cols; gx++)
    for (let gz = 0; gz < rows; gz++) s.placed.push({ uid: gx + '-' + gz, id: 'chair', zone: '0', gx, gz, r: 0 });
  const before = structuredClone(s.placed);
  begin(s);
  assert.equal(plots(s)[0].active, true);
  assert.equal(advance(s, start + 3600000)[0].village, true);
  assert.equal(plots(s)[0].completed.desk, 1);
  assert.deepEqual(s.placed, before);
});
test('a long timer can complete two projects, with no work lost or charged twice', () => {
  const s = defaultState();
  begin(s);
  advance(s, start + 40 * 60000);
  recordFocus(s, start + 40 * 60000);
  begin(s);
  assert.deepEqual(
    advance(s, start + 3600000).map((x) => x.id),
    ['desk', 'chair'],
  );
  assert.equal(project(s, 0).seconds, 25 * 60);
  assert.deepEqual(advance(s, start + 3600000), []);
});
test('all six goals cycle through blueprints without overlapping or granting construction for check-ins', () => {
  const s = defaultState();
  for (const theme of ['code', 'math', 'health', 'creator', 'english', 'money'])
    assert.ok(prizes(theme).every((id) => !crafted.has(id)));
  for (let i = 0; i < 6; i++) {
    for (let n = 0; n < 9; n++) {
      begin(s, i);
      advance(s, start + 3600000);
      recordFocus(s, start + 3600000);
    }
    for (const [key] of blueprints(s, i)) assert.ok(s.workshop[s.districts[i].id].counts[key]);
  }
  assert.ok(s.placed.every((p) => canPlace(s.placed, p)));
});
test('home milestones count completed projects across plots and keep old project progress', async () => {
  const { houseProgress } = await vite.ssrLoadModule('/src/village.ts');
  const s = defaultState();
  const [code, math] = s.districts;
  s.workshop = {
    [code.id]: { selected: 'desk', seconds: { desk: 2400 }, counts: { chair: 1 } },
    [math.id]: { selected: 'globe', seconds: {}, counts: { studyDesk: 1 } },
  };
  assert.equal(project(s, 0).seconds, 2400);
  assert.equal(project(s, 0).name, 'Workshop');
  assert.equal(houseProgress(plots(s)).total, 2);
  begin(s);
  advance(s, start + 5 * 60000);
  assert.equal(houseProgress(plots(s)).total, 3);
  assert.equal(houseProgress(plots(s)).next[1], 'Porch lanterns');
  assert.equal(plots(s, true, true).length, 6);
  assert.equal(houseProgress(plots(s)).total, 3);
});

test('a home can be built with projects, active days, or whichever is farther along', async () => {
  const { homeStage, houseProgress } = await vite.ssrLoadModule('/src/village.ts');
  assert.deepEqual(
    [0, 1, 2, 3, 30].map((n) => homeStage(n)),
    [0, 1, 2, 3, 3],
  );
  assert.deepEqual(
    [0, 2, 3, 6, 7, 13, 14, 365].map((n) => homeStage(0, n)),
    [0, 0, 1, 1, 2, 2, 3, 3],
  );
  assert.equal(homeStage(2, 3), 2);
  assert.equal(houseProgress([], 7).next[1], 'Finished home');
});
test('weather presets override the calendar, clock and holiday preview', async () => {
  const { climate, weatherChoice } = await vite.ssrLoadModule('/src/weather.ts');
  const december = new Date(2026, 11, 25, 23);
  assert.equal(weatherChoice(null), 'auto');
  assert.equal(weatherChoice('unknown'), 'auto');
  assert.equal(climate('auto', december).snow, true);
  assert.equal(climate('auto', december).rain, false);
  assert.equal(climate('auto', new Date(2026, 6, 10, 12)).rain, true);
  for (const preset of ['sunny', 'night', 'rain', 'sunset', 'snow']) {
    const result = climate(preset, december, true);
    for (const key of ['night', 'snow', 'rain', 'sunset']) assert.equal(result[key], preset === key);
  }
});

test('every design previews on its own plot without building or spending', () => {
  const s = defaultState();
  s.districts[0].name = 'Self care';
  const seen = new Set();
  for (const name of ['Self care', 'Code & Build']) {
    s.districts[0].name = name;
    s.districts.forEach((_, i) => {
      for (const [id] of blueprints(s, i)) {
        assert.ok(selectPlan(s, i, id));
        const model = plots(s, String(i))[i];
        assert.equal(model.project, id);
        assert.equal(model.active, false);
        assert.equal(model.highlight, true);
        assert.deepEqual(model.completed, {});
        assert.equal(plots(s)[i].project, undefined);
        assert.equal(project(s, i).seconds, 0);
        seen.add(id);
      }
    });
  }
  assert.deepEqual(seen, crafted);
  assert.equal(coins(s), 50);
  assert.equal(s.builds?.length ?? 0, 0);
});
test('paused sites keep their exact assembly step when switching projects and reloading', () => {
  let s = defaultState();
  begin(s);
  for (let step = 0; step < 20; step++) {
    advance(s, start + step * 135000);
    assert.deepEqual(plots(s)[0].sites, { desk: step });
  }
  recordFocus(s, start + 19 * 135000);
  assert.ok(selectPlan(s, 0, 'chair'));
  assert.deepEqual(plots(s)[0].sites, { desk: 19 });
  begin(s);
  advance(s, start + 90_000);
  recordFocus(s, start + 90_000);
  s = JSON.parse(JSON.stringify(s));
  assert.deepEqual(plots(s)[0].sites, { desk: 19, chair: 1 });
  assert.ok(selectPlan(s, 0, 'desk'));
  begin(s);
  advance(s, start + 135_000);
  assert.deepEqual(plots(s)[0].sites, { chair: 1 });
  assert.equal(plots(s)[0].completed.desk, 1);
});
test('resuming after midnight counts only active seconds, even across saves and other goals', async () => {
  const { dailyFocus, garden, resumeFocus, pausedFor } = await vite.ssrLoadModule('/src/together.ts');
  let s = defaultState();
  const goal = s.districts[0].id;
  const t = +new Date(2026, 11, 21, 23, 58);
  const stop = (now, pause = true) => {
    advance(s, now);
    return recordFocus(s, now, pause);
  };
  s.focus = { goal, minutes: 25, start: t, task: 'Fix navigation' };
  assert.equal(stop(t + 180000).pausedMinutes, 25);
  assert.equal(project(s, 0).seconds, 180);
  const later = t + 86400000;
  s.focus = { goal: s.districts[1].id, minutes: 15, start: later - 200000 };
  assert.equal(resumeFocus(s, goal, later), false);
  stop(later - 160000);
  s = JSON.parse(JSON.stringify(s));
  assert.ok(resumeFocus(s, goal, later));
  assert.equal(s.focus.task, 'Fix navigation');
  assert.equal(stop(later + 90000).seconds, 270);
  assert.equal(garden(s).minutes, 5);
  assert.ok(resumeFocus(s, goal, later + 200000));
  advance(s, later + 501000);
  s = JSON.parse(JSON.stringify(s));
  const session = stop(later + 5000000);
  assert.equal(session.done, true);
  assert.equal(session.minutes, 25);
  assert.equal(session.trip, 0);
  assert.equal(s.sessions.length, 2);
  assert.equal(project(s, 0).seconds, 1500);
  assert.equal(garden(s).minutes, 25);
  assert.equal(pausedFor(s, goal), undefined);
  assert.equal(resumeFocus(s, goal, later + 5000001), false);
  assert.deepEqual(Object.fromEntries(dailyFocus(s, goal)), { '2026-12-21': 120, '2026-12-22': 150, '2026-12-23': 1230 });
});
test('ending a resumed timer saves one incomplete session without a reward', async () => {
  const { resumeFocus } = await vite.ssrLoadModule('/src/together.ts');
  const s = defaultState();
  begin(s);
  const goal = s.focus.goal;
  recordFocus(s, start, true);
  assert.ok(resumeFocus(s, goal, start + 100000));
  recordFocus(s, start + 101000, true);
  assert.ok(resumeFocus(s, goal, start + 111000));
  const saved = recordFocus(s, start + 116000);
  assert.equal(saved.seconds, 6);
  assert.equal(saved.done, false);
  assert.equal(saved.trip, undefined);
  assert.equal(s.sessions.length, 1);
  assert.equal(resumeFocus(s, goal), false);
  assert.equal(coins(s), 50);
});

test('additional village areas keep the original plots and home upgrade totals', async () => {
  const { areaFirst, assignThemes } = await vite.ssrLoadModule('/src/house/themes.ts');
  const { buildTotal } = await vite.ssrLoadModule('/src/village.ts');
  const s = defaultState();
  const original = assignThemes(s.districts);
  const first = s.districts[0];
  s.districts.push(...Array.from({length:7}, (_, i) => ({ ...first, id: 'extra-' + i })));
  const themes = assignThemes(s.districts);
  assert.deepEqual(themes.slice(0, 6), original);
  assert.equal(themes.length, 13);
  assert.equal(new Set(themes.slice(6, 12)).size, 6);
  begin(s, 12);
  const all = plots(s);
  all[0].completed = { desk: 2 };
  all[6].completed = { studyDesk: 1 };
  const visible = areaFirst(all, 2);
  assert.ok(visible[0].active);
  assert.equal(buildTotal(visible), 3);
  assert.equal(all[0].active, false);
});
