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

      const yr = String(new Date().getFullYear() + 1);
      await p.selectOption('.aim [name=year]', yr);
      await click('[data-example=steps]');
      await p.fill('.aim [name=title]', 'Launch a project');
      await p.fill('.aim [name=why]', 'Private reason');
      await next();
      await p.fill('.aim [name=first]', 'Prototype');
      await click('.aim [name=habit]');
      await next();
      await shot('landmarks');
      const upload = async () => {
        await p.setInputFiles('.aim [data-upload]', join(dir, width + 'empty.png'));
        await p.waitForSelector('.aim form[data-media]', { state: 'attached' });
      };
      await upload();
      await next();
      await p.fill('.aim [data-form=step] input', 'Launch');
      await click('.aim [data-form=step] button');
      await click('.aim [data-step]');
      await click('.aim details summary');
      await p.fill('.aim [name=note]', 'Private memory');
      await upload();
      await click('.aim [data-form=memory] button');
      await action('back');
      await p.reload();
      await click('[data-act=goals]');
      assert.equal(await p.inputValue('.aim [name=year]'), yr);
      await p.waitForSelector('.dream[data-photo] .vista:not(:has(.model))');
      await click('[data-tab=journey]');
      await p.waitForSelector('.trail img:not([hidden])');
      assert.match(await p.innerText('.trail'), /Private memory/);
      await shot('journey');
      await action('replay');
      await click('.growth-player [data-stop]');
      await click('[data-act=goals]');
      await action('poster');
      assert.ok(await p.isDisabled('.aim form button'));
      await click('.aim [name=pick]');
      await click('.aim form button');
      await p.waitForSelector('.poster');
      assert.deepEqual(await p.locator('.poster').evaluate((el) => [el.naturalWidth, el.naturalHeight]), [1080, 1920]);
      await shot('poster');
      const result = p.waitForEvent('download');
      await click('.aim a[download]');
      assert.ok((await result).suggestedFilename().endsWith('.png'));
      await action('back');
      await action('back');
      await click('[data-tab=letter]');
      await p.fill('.paper textarea', 'Private letter');
      await click('[value=draft]');
      await click('[data-tab=journey]');
      await click('[data-tab=letter]');
      assert.equal(await p.inputValue('.paper textarea'), 'Private letter');
      p.once('dialog', (d) => d.accept());
      await click('[value=seal]');
      await shot('sealed');
      assert.doesNotMatch(await p.innerText('.paper'), /Private letter/);
      await click('[data-tab=board]');
      await click('.dream');
      await click('.aim [data-habit]');
      await click('[data-min="5"]');
      await p.waitForSelector('[data-goal-work]:not([data-goal-work=""])', { state: 'attached' });
      await p.waitForTimeout(1350);
      assert.match(await p.innerText('.panel.focus .work-progress'), /Launch a project/);
      await shot('work');
      await p.clock.setFixedTime(new Date(Number(yr), 11, 31, 10));
      await p.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('city2027:v1'));
        delete state.focus;
        localStorage.setItem('city2027:v1', JSON.stringify(state));
      });
      await p.reload();
      await click('[data-act=goals]');
      await click('[data-tab=letter]');
      assert.match(await p.innerText('.paper'), /Private letter/);
      await click('[data-tab=board]');
      await p.selectOption('.aim [name=year]', String(Number(yr) + 1));
      assert.equal(await p.locator('.aim [data-open]').count(), 0);

      if (width === 390) {
        await p.evaluate(() => {
          const s = JSON.parse(localStorage.getItem('city2027:v1'));
          const labels = [
            'Practice English for 100 hours',
            'Launch my startup',
            'Run a marathon',
            'Record a video',
            'Grow a garden',
            'Travel to Japan',
            'Keep private',
          ];
          s.goals = ['academy', 'castle', 'stadium', 'theater', 'tree', 'airport', 'tower'].map((monument, i) => ({
            ...s.goals[0],
            id: 'test' + i,
            title: labels[i],
            monument,
            cover: undefined,
          }));
          s.visionYear = s.goals[0].year;
          localStorage.setItem('city2027:v1', JSON.stringify(s));
        });
        await p.reload();
        await click('[data-act=goals]');
        await shot('full');
        await action('poster');
        const picks = p.locator('.aim [name=pick]');
        for (let i = 0; i < 6; i++) await picks.nth(i).check();
        assert.ok(await picks.nth(6).isDisabled());
        await click('.aim form button');
        await p.waitForSelector('.poster');
        await shot('six');
      }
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
