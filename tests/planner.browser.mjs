import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'planner-'));
console.log(dir);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
try {
  for (const width of [360, 1200]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 360 ? 740 : 850 },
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
      await add('Call Ana');
      await add('Review <notes>');
      await add('Send invoice');
      await hit('.todo-text');
      await p.fill('[name=due]', '2026-12-24');
      await hit('.todo-edit .primary');
      await hit('[data-todo=options]');
      await p.fill('[name=title]', 'Fix the login bug');
      await p.fill('[name=minutes]', '1');
      await p.selectOption('[name=goal]', { index: 1 });
      await p.check('[name=priority]');
      await shot('edit');
      await hit('.todo-edit .primary');
      assert.equal(await p.locator('.todo-text b').first().innerText(), '⭐ Fix the login bug');
      await hit('[data-todo=check]');
      assert.deepEqual((await read()).checkins, {});
      await shot('tasks');
      await hit('[data-todo=work]');
      await jump(18);
      await hit('[data-act=pausefocus]');
      assert.equal((await read()).tasks.filter((x) => x.done).length, 1);
      await p.reload();
      await today();
      await hit('[data-todo=work]');
      await jump(61);
      await p.waitForSelector('.dock');
      assert.equal((await read()).tasks.filter((x) => x.done).length, 2);
      assert.equal((await read()).checkins['2026-12-23'].length, 1);
      await today();
      await hit('[data-todo=check]');
      await p.waitForSelector('.task-fire');
      await shot('fire');
      await hit('.task-fire button');
      await hit('.grab');
      await hit('[data-bond=Album]');
      assert.ok((await read()).taskNights.length === 1);
      await p.waitForSelector('.memory');
      await shot('journal');
      await jump(2 * 86400);
      await p.reload();
      await today();
      await shot('carry');
      await hit('.past-tasks summary');
      assert.equal(await p.locator('.past-tasks .todo-row').count(), 3);
      await hit('[data-todo=all]');
      assert.equal((await read()).tasks[0].due, '2026-12-25');
      await hit('.todo-text');
      p.once('dialog', (d) => d.accept());
      await hit('[data-delete]');
      await p.waitForSelector('.todo-empty');
      assert.equal((await read()).tasks.length, 3);
      await hit('[data-todo=habits]');
      await p.waitForSelector('.goal-list');
      await hit('[data-todo=tasks]');
      await hit('[data-todo=options]');
      await p.fill('[name=title]', 'Sort photos');
      await p.fill('[name=minutes]', '1');
      await hit('.todo-edit .primary');
      await hit('[data-todo=work]');
      await jump(2 * 86400 + 15);
      await hit('[data-act=endfocus]');
      assert.equal((await read()).tasks.at(-1).done, undefined);
      await today();
      await hit('[data-todo=work]');
      await jump(2 * 86400 + 76);
      await p.waitForSelector('.task-fire');
      const completed = await read();
      assert.equal(completed.tasks.at(-1).done, '2026-12-25');
      assert.equal(completed.checkins['2026-12-25'], undefined);
      assert.equal(completed.taskNights.length, 2);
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
