import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const shots = await mkdtemp(join(tmpdir(), 'areas-'));
console.log(shots);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  for (const width of [320, 1200]) {
    const phone = width === 320;
    const page = await browser.newPage({
      viewport: { width, height: phone ? 610 : 840 },
      hasTouch: phone,
      isMobile: phone,
      locale: phone ? 'es-CO' : 'en-US',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    const click = (sel) => page.locator(sel).first().click();
    const shot = (name) => page.screenshot({ path: join(shots, width + name + '.png') });
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('city2027:v1')));
    const today = () => click('.dock nav [data-act=collapse]');
    try {
      const url = process.env.APP_URL || 'http://localhost:5174/';
      const base = +new Date(2026, 11, 24, 10);
      await page.clock.setFixedTime(new Date(base));
      await page.goto(url);
      await click('.pp-name button');
      for (const i of [0, 1, 2]) await click('[data-choice="' + i + '"]');
      await click('[data-enter]');
      await today();
      await shot('today');
      for (let i = 4; i <= 13; i++) {
        await click('[data-act=edit]');
        await page.fill('.achievement [name=name]', 'Goal ' + i);
        await click('.achievement .primary');
        await page.waitForSelector('.goal-row:nth-child(' + i + ')');
      }
      const state = await read();
      assert.ok(state.districts.every((x) => /^#[0-9a-f]{6}$/i.test(x.color)));
      if (phone) assert.doesNotMatch(await page.innerText('.goal-list'), /Every day/);
      await shot('added');
      await click('.grab');
      assert.match(await page.innerText('.area-picker'), /3 \/ 3/);
      await click('[data-area="0"]');
      await today();
      const id = state.districts[6].id;
      await click('[data-check="' + id + '"]');
      await click('[data-plans]');
      const plan = page.locator('[data-b=plan]').nth(1);
      const selected = await plan.getAttribute('data-arg');
      await plan.click();
      await click('[data-b=confirm]');
      await click('[data-min="5"]');
      await page.waitForSelector('[data-job="' + selected + '"]');
      await shot('work');
      await page.clock.setFixedTime(new Date(base + 300001));
      await page.waitForSelector('.dock');
      const after = await read();
      assert.deepEqual(after.checkins['2026-12-24'], [id]);
      assert.equal(after.workshop[id].seconds[selected], 300);
      assert.match(await page.innerText('.area-picker'), /2 \/ 3/);
      await shot('area');
      await today();
      await click('[data-edit="' + id + '"]');
      await click('.achievement summary');
      await click('[data-archive]');
      await click('.goals-sheet details summary');
      await click('[data-restore="' + id + '"]');
      await click('.grab');
      await page.goto(new URL('?2d', url).href);
      await page.waitForSelector('[data-plot]');
      assert.equal(await page.locator('[data-plot]').count(), 1);
      await click('[data-plot="0"]');
      assert.match(await page.innerText('.goal-sheet'), /Goal 7/);
      assert.equal((await read()).workshop[id].seconds[selected], 300);
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (e) {
      await shot('error');
      console.log(errors);
      throw e;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
