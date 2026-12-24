import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'task-timer-'));
console.log(dir);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
try {
  for (const width of [320, 1200]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 600 : 850 },
      hasTouch: width < 600,
      isMobile: width < 600,
      locale: width < 600 ? 'es-CO' : 'en-US',
    });
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const base = +new Date(2026, 11, 23, 11);
    const jump = (sec) => p.clock.setFixedTime(new Date(base + sec * 1000));
    const hit = (sel) => p.locator(sel).first().click();
    const shot = (name) => p.screenshot({ path: join(dir, width + name + '.png') });
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('city2027:v1')));
    const today = () => hit('.dock nav [data-act=collapse]');
    const add = async (title) => {
      await p.fill('.todo-add input', title);
      await p.press('.todo-add input', 'Enter');
    };
    try {
      await jump(0);
      await p.goto(process.env.APP_URL || 'http://localhost:5174');
      await hit('.pp-name button');
      await hit('[data-choice="0"]');
      await hit('[data-enter]');
      await today();
      await add('Another job');
      async function start(title) {
        await hit('[data-todo=options]');
        await p.fill('[name=title]', title);
        await p.fill('[name=minutes]', '60');
        await p.selectOption('[name=goal]', { index: 1 });
        await hit('.todo-edit .primary');
        await hit('[data-todo=work]');
      }
      await start('Review the homepage');
      await jump(2400);
      await p.waitForFunction(() => document.querySelector('#focus-time')?.textContent === '20:00');
      await shot('running');
      await hit('[data-act=finish-early]');
      await shot('confirm');
      await hit('[data-cancel]');
      assert.ok((await read()).focus);
      await hit('[data-act=finish-early]');
      await hit('.time-edit .primary');
      const s = await read();
      assert.equal(s.sessions[0].seconds, 2400);
      assert.equal(s.sessions[0].finishedTask, true);
      assert.equal(s.sessions[0].done, false);
      assert.equal(s.tasks[1].done, '2026-12-23');
      assert.deepEqual(s.checkins, {});
      assert.equal(
        Object.values(s.workshop[s.districts[0].id].seconds).reduce((a, b) => a + b),
        2400,
      );
      await today();
      assert.match(await p.innerText('.todo-list'), /40 min/);
      await start('Write tests');
      await jump(3000);
      await hit('[data-act=pausefocus]');
      await jump(3300);
      await hit('[data-resume]');
      await jump(5100);
      await hit('[data-act=adjust]');
      await p.fill('[name=total]', '40');
      assert.ok(await p.isDisabled('.time-edit .primary'));
      await p.fill('[name=total]', '60');
      await hit('[data-extra="15"]');
      assert.equal(await p.innerText('[data-left]'), '35:00');
      assert.equal(await p.isVisible('#toast'), false);
      await shot('adjust');
      await hit('.time-edit .primary');
      await p.reload();
      await p.waitForSelector('#focus-time');
      assert.equal((await read()).focus.minutes, 75);
      assert.equal((await read()).tasks[2].minutes, 75);
      await jump(6300);
      await p.waitForFunction(() => document.querySelector('#focus-time')?.textContent === '15:00');
      await hit('[data-act=adjust]');
      await p.fill('[name=total]', '65');
      await hit('.time-edit .primary');
      await hit('[data-act=adjust]');
      await jump(6601);
      await p.waitForSelector('.dock');
      assert.equal(await p.locator('.time-edit').count(), 0);
      const end = await read();
      assert.equal(end.sessions[1].seconds, 3900);
      assert.equal(end.tasks[2].done, '2026-12-23');
      assert.deepEqual(end.checkins['2026-12-23'], [s.districts[0].id]);
      await hit('[data-start]');
      await hit('[data-pick]');
      await hit('[data-min="5"]');
      assert.equal(await p.locator('[data-act=finish-early]').count(), 0);
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (e) {
      await shot('error');
      console.log(errors);
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
