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
  for (const width of [390, 1200, 320]) {
    const s = defaultState();
    s.onboarded = true;
    s.pet = { species: 'cat', color: '#ffaa33', name: 'Milo', born: '2025-12-01' };
    s.sessions.push({ day: dateKey(), goal: s.districts[0].id, minutes: 30, done: true });
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }],
      },
    });
    p.setDefaultTimeout(13500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(7500);
    const click = (sel) => p.locator(sel).first().click();
    const action = (key) => click('.aim [data-do=' + key + ']');
    const shot = async (key) => {
      await p.screenshot({ path: join(dir, width + key + '.png') });
      assert.ok(
        await p.evaluate(() =>
          Array.from(document.querySelectorAll('.aim,.dock')).every((el) => el.scrollWidth <= el.clientWidth + 1)
        ),
        key
      );
    };
    const next = () => click('.aim form .primary');
    const stage = async (n) => p.waitForSelector('[data-goal-stages^="' + n + '"]', { state: 'attached' });
    try {
      await p.goto(origin + '/?lang=' + (width === 320 ? 'es' : 'en'));
      await click('[data-act=goals]');
      await shot('empty');
      if (width === 320) assert.match(await p.innerText('.aim'), /Mi /);
      await action('new');
      await p.fill('.aim [name=title]', 'Read 4 books');
      await next();
      await p.selectOption('.aim [name=kind]', 'amount');
      await p.fill('.aim [name=amount]', '4');
      await p.fill('.aim [name=unit]', 'books');
      await click('.aim [name=habit]');
      await shot('edit');
      await next();
      await next();
      await stage(0);
      for (let i = 1; i <= 4; i++) {
        await p.fill('.aim [name=total]', String(i));
        await click('.aim [data-form=log] button');
        await stage(i);
      }
      await action('star');
      await p.fill('.aim [data-form=task] input', 'Pick another book');
      await click('.aim [data-form=task] button');
      await shot('detail');
      await action('view');
      await p.waitForTimeout(450);
      await shot('village');
      await p.mouse.click(width / 2, 422);
      await p.waitForSelector('.aim [data-do=view]');
      await click('.aim [data-task]');
      await click('.todo-text');
      await click('.todo-edit summary');
      assert.ok(await p.isChecked('[name=longGoal]'));
      await click('.todo-edit .primary');
      await click('[data-todo=check]');
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('city2027:v1')).tasks[0].done);
      await p.reload();
      await stage(4);
      await click('[data-act=goals]');
      await action('review');
      await p.fill('.aim textarea', 'Read in the morning');
      await click('.aim form button');
      await action('review');
      assert.equal(await p.inputValue('.aim textarea'), 'Read in the morning');
      await action('back');
      await action('new');
      await p.fill('.aim [name=title]', 'Launch');
      await next();
      await p.fill('.aim [name=first]', 'Plan');
      await next();
      await next();
      await click('.aim [data-step]');
      await p.waitForSelector('[data-goal-stages="4,4"]', { state: 'attached' });
      await action('archive');
      await click('.aim details:last-child summary');
      await click('.aim details:last-child [data-open]');
      await action('restore');
      await action('new');
      await p.fill('.aim [name=title]', 'One hour');
      await next();
      await p.selectOption('.aim [name=kind]', 'hours');
      await p.fill('.aim [name=amount]', '1');
      await click('.aim [name=habit]');
      await next();
      await next();
      await p.waitForSelector('[data-goal-stages="4,4,2"]', { state: 'attached' });
      await action('edit');
      await next();
      await p.fill('.aim [name=amount]', '2');
      await next();
      await next();
      await p.waitForSelector('[data-goal-stages="4,4,1"]', { state: 'attached' });
      await click('.aim [data-habit]');
      await p.waitForSelector('.goal-sheet');
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (error) {
      console.log(errors, await p.innerText('body').then((x) => x.slice(-450)));
      await p.screenshot({ path: join(dir, 'err.png') });
      throw error;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
