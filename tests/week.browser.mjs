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
const dir = await mkdtemp(join(tmpdir(), 'together-'));
console.log(dir);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  for (const width of [390, 1200]) {
    const s = defaultState();
    s.onboarded = true;
    s.pet = { species: 'cat', color: '#ffaa33', name: 'Milo', born: '2025-12-01' };
    const goal = s.districts[0].id;
    for (const offset of [8, 6, 3, 0]) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const day = dateKey(d);
      s.sessions.push({ day, goal, minutes: 30, done: true, task: 'private draft' });
      s.checkins[day] = [goal];
    }
    s.workshop = { [goal]: { selected: 'chair', seconds: {}, counts: { chair: 1 } } };
    s.builds = [{ goalId: goal, goal, day: dateKey(), id: 'chair', village: true, stored: false }];
    const p = await browser.newPage({
      viewport: { width, height: 844 }, hasTouch: width < 600, isMobile: width < 600,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }] },
    });
    p.setDefaultTimeout(13500);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => true });
      Object.defineProperty(navigator, 'share', { value: async ({files}) => window.sent = files[0].size });
    });
    await p.goto(origin + (width === 390 ? '/?lang=es' : '/?lang=en'));
    await p.click('.share-game');
    assert.match(await p.innerText('.game-share'), /90 min/);
    assert.doesNotMatch(await p.innerText('.game-share'), /private draft/);
    await p.click('[data-n=week]');
    await p.click('.game-share .close');
    await p.click('.share-game');
    await p.click('[data-n=week]');
    await p.waitForFunction(() => document.querySelector('.week-preview video')?.readyState >= 2);
    const video = p.locator('.week-preview video');
    assert.deepEqual(await video.evaluate(v => [v.videoWidth,v.videoHeight]), [720,1280]);
    await p.screenshot({path:join(dir,width+'.png')});
    const download = p.waitForEvent('download');
    await p.click('.week-preview a');
    const file = await download;
    await file.saveAs(join(dir, width + file.suggestedFilename()));
    assert.equal(await p.locator('.buddy-arrival').count(), 0);
    await p.click('[data-id=Instagram]');
    await p.waitForSelector('.invite-preview img');
    await p.click('[data-n=send-video]');
    assert.ok(await p.evaluate(() => window.sent > 5000));
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally { await browser.close(); }
