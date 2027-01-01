import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
const { defaultState, dateKey } = await vite.ssrLoadModule('/src/store.ts');
await vite.close();
const origin = new URL(process.env.APP_URL || 'http://localhost:5174/').origin;
const dir = await mkdtemp(join(tmpdir(), 'goals-'));
console.log(dir);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const width of [1420, 390, 320, 1050]) {
    const s = defaultState(),
      day = dateKey();
    s.onboarded = true;
    s.pet = { species: 'cat', name: 'Kit', color: '#ffaa33', born: day };
    const [code, math, health] = s.districts;
    const goal = (id, title, d, monument) => ({
      id,
      title,
      monument,
      habits: [d.id],
      tasks: [],
      steps: [],
      entries: [],
      kind: 'hours',
      target: 5,
      created: day,
      due: day,
      unit: '',
      why: '',
      priority: false,
    });
    s.goals = [
      goal('fitness', 'Finish a 10K', health, 'stadium'),
      goal('project', 'Launch Foundry', code, 'castle'),
      goal('math', 'Master calculus', math, 'academy'),
    ];
    s.sessions = [
      { day, goal: code.id, seconds: 4500, minutes: 75, done: true },
      { day, goal: math.id, seconds: 770, minutes: 12, pausedMinutes: 120, task: 'Practice', done: false },
    ];
    s.checkins[day] = [code.id];
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 850 },
      hasTouch: width < 500,
      isMobile: width < 500,
      locale: width < 500 ? 'es-CO' : 'en-US',
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }],
      },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    const click = (sel) => p.locator(sel).first().click();
    const shot = async (name) => {
      await p.screenshot({ path: join(dir, width + name + '.png') });
      assert.ok(
        await p.evaluate(() =>
          [...document.querySelectorAll('.overview-content,.overview-rows,.focus-overview')].every(
            (e) => e.scrollWidth <= e.clientWidth + 1
          )
        )
      );
    };
    await p.goto(origin + '/');
    await p.waitForSelector('.focus-overview');
    await shot('home');
    if (width < 500) await click('.overview-chip');
    assert.equal(await p.innerText('.overview-range strong'), '1 h 27 min');
    assert.equal(await p.locator('.overview-name').first().innerText(), 'Launch Foundry');
    assert.equal(await p.locator('[data-row] b').last().innerText(), '0 min');
    assert.match(await p.locator('[data-row]').first().innerText(), /25%/);
    await shot('goals');
    await click('[data-mode=habits]');
    assert.equal(await p.locator('[data-row]').count(), 6);
    await shot('habits');
    await p.selectOption('.overview-range select', 'all');
    await click('[data-mode=goals]');
    await click('.overview-head button');
    await click('.overview-chip');
    await click('[data-row="0"]');
    await p.waitForSelector('.aim');
    assert.match(await p.innerText('.aim'), /Launch Foundry/);
    await click('.aim [data-do=close]');
    await p.reload();
    if (width < 500) await click('.overview-chip');
    assert.equal(await p.inputValue('.overview-range select'), 'all');
    await click('[data-mode=habits]');
    await click('[data-row="0"]');
    await p.waitForSelector('.focus-opts');
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await p.close();
  }
} finally {
  await browser.close();
}
