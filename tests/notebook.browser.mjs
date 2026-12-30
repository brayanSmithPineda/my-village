import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'notebook-'));
console.log(dir);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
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
      await p.goto(process.env.APP_URL || 'http://localhost:5174/?2d');
      await hit('.pp-name button');
      await hit('[data-choice="0"]');
      await hit('[data-enter]');
      await today();
      await add('Sketch the new garden');
      await hit('[data-notebook]');
      await p.fill('#scratch', 'Ideas for Friday\nBring seeds');
      const entry = '.notebook article';
      const notes = entry + ' .entry-note';
      const addItem = async (name) => {
        await p.fill('.notebook form input', name);
        await p.press('.notebook form input', 'Enter');
      };
      await p.fill(entry + ' .entry-title', 'Plan the garden');
      await p.fill(notes, 'Buy sunflower seeds\nCheck the soil');
      await addItem('Water the tomatoes');
      await addItem('Pick up groceries');
      await shot('book');
      assert.ok(
        await p.evaluate(() =>
          [...document.querySelectorAll('.notebook,.pages,.entries')].every(
            (el) => el.scrollWidth <= el.clientWidth + 1
          )
        )
      );
      const divider = p.locator('.notebook .divider');
      const bounds = await divider.boundingBox();
      const x = bounds.x + bounds.width / 2,
        y = bounds.y + bounds.height / 2;
      const before = Number(await divider.getAttribute('aria-valuenow'));
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(width === 320 ? x : x - 80, width === 320 ? y + 50 : y, { steps: 5 });
      await p.mouse.up();
      const after = Number(await divider.getAttribute('aria-valuenow'));
      assert.ok(after > before);
      await divider.press(width === 320 ? 'ArrowDown' : 'ArrowLeft');
      await hit('[data-size="2"]');
      await hit('aside [data-expand]');
      assert.ok(await p.locator('.writing #scratch').evaluate((el) => el.clientHeight > innerHeight * 0.55));
      await p.fill('#scratch', 'Friday plans\n' + 'Read chapter 4\n'.repeat(35));
      await shot('scratch');
      await p.fill('#scratch', 'Ideas for Friday\nBring seeds');
      await p.keyboard.press('Escape');
      await hit('article [data-expand]');
      const expanded = '.writing .entry-note';
      assert.ok(await p.locator(expanded).evaluate((el) => el.clientHeight > innerHeight * 0.55));
      await p.fill(expanded, 'Buy sunflower seeds\nCheck the soil');
      await shot('expanded');
      await hit('.notebook [data-close]');
      const url = new URL(p.url());
      url.searchParams.set('open', 'notebook');
      await p.goto(url.href);
      assert.equal(await p.inputValue('#scratch'), 'Ideas for Friday\nBring seeds');
      assert.equal(await p.locator('#scratch').evaluate((el) => getComputedStyle(el).fontSize), '20px');
      assert.equal(Number(await divider.getAttribute('aria-valuenow')), after + 4);
      await hit('[data-size="-2"]');
      await p.fill('.notebook [type=search]', 'soil');
      assert.equal(await p.locator(entry).count(), 1);
      assert.equal(await p.inputValue(entry + ' .entry-title'), 'Plan the garden');
      await hit('[data-op=edit]');
      assert.equal(await p.inputValue('[name=notes]'), 'Buy sunflower seeds\nCheck the soil');
      await p.fill('[name=minutes]', '5');
      await hit('.todo-edit .primary');
      await p.fill('.notebook [type=search]', '');
      await hit('[data-op=check]');
      assert.ok((await read()).tasks[1].done);
      await p.fill('.notebook [type=search]', 'groceries');
      await hit('[data-op=edit]');
      p.once('dialog', (d) => d.accept());
      await hit('[data-delete]');
      assert.equal((await read()).tasks.length, 2);
      await p.fill('.notebook [type=search]', '');
      await hit('[data-op=work]');
      await shot('focus');
      await hit('.focus-notebook');
      await p.fill('.running .entry-note', 'Working…');
      await hit('.running [data-expand]');
      await jump(301);
      await p.waitForFunction(() => !JSON.parse(localStorage.getItem('city2027:v1')).focus);
      await p.keyboard.type(' still');
      await hit('.notebook [data-close]');
      await p.waitForSelector('.finished .entry-note');
      assert.equal(await p.evaluate(() => document.activeElement.value), 'Working… still');
      await p.keyboard.type(' done!');
      assert.equal((await read()).tasks[0].notes, 'Working… still done!');
      await hit('.notebook [data-close]');
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (e) {
      console.log(errors);
      await shot('error');
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
