import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'golden-'));
console.log(dir);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const width of [390, 1200, 320]) {
    const p = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 600, isMobile: width < 600 });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    const click = (sel) => p.locator(sel).first().click();
    const pet = () => p.evaluate(() => JSON.parse(localStorage.getItem('city2027:v1')).pet);
    const shot = (key) => p.screenshot({ path: join(dir, width + key + '.png') });
    const change = async () => {
      await click('[popovertarget=village-menu]');
      await click('[data-act=editpet]');
    };
    try {
      await p.clock.setFixedTime(new Date(2026, 5, 14, 12));
      await p.goto((process.env.APP_URL || 'http://localhost:5174/') + '?lang=' + (width === 320 ? 'es' : 'en'));
      await click('[data-sp=golden]');
      assert.equal(await p.locator('[data-color]').count(), 5);
      assert.notEqual(
        await p.getAttribute('[data-sp=golden] img', 'src'),
        await p.getAttribute('[data-sp=dog] img', 'src')
      );
      await shot('pick');
      if (width === 320) await click('[data-sp=dog]');
      await p.fill('.pp-name input', 'Sunny');
      await click('.pp-name button');
      await click('[data-choice="0"]');
      await click('[data-enter]');
      await p.waitForSelector('.dock');
      const original = await pet();
      await change();
      await click('[data-sp=golden]');
      await shot('edit');
      if (width === 320) await click('[data-color="#ffedc2"]');
      await click('.pp-name button');
      await p.reload();
      await p.waitForSelector('.dock');
      assert.deepEqual(await pet(), { ...original, species: 'golden', color: width === 320 ? '#ffedc2' : '#efad4f' });
      for (let i = 0; i < 4; i++) await click('[data-zoom=in]');
      await p.waitForTimeout(500);
      await shot('village');
      await click('[data-start]');
      await click('[data-pick]');
      await click('[data-min="5"]');
      await p.waitForSelector('.panel.focus');
      await p.waitForTimeout(650);
      await shot('work');
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (e) {
      await shot('error');
      console.log(errors, (await p.innerText('body')).slice(-250));
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
