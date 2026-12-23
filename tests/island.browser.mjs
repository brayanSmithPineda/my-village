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
import { stat } from 'node:fs/promises';
const errors = [];
const s = defaultState();
s.onboarded = true;
s.pet = { species: 'cat', color: '#ffaa33', name: 'Sunny', born: '2025-12-01' };
const base = new Date(2026, 11, 21, 12);
for (let i = 365; i > 0; i--) s.checkins[dateKey(new Date(+base - i * 86400000))] = [s.districts[0].id];
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }] },
  });
  p.setDefaultTimeout(8500);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const shot = (n) => p.screenshot({ path: join(dir, n + '.png') });
  await p.clock.setFixedTime(base);
  await p.goto(origin);
  await p.waitForSelector('.village[data-region="Full island"]');
  await p.tap('[popovertarget]');
  await p.selectOption('#village-menu .weather', 'sunny');
  await p.waitForTimeout(800);
  await shot('island');
  await p.tap('[popovertarget]');
  await p.waitForSelector('#village-menu:popover-open');
  await p.tap('[data-act=sounds]');
  await p.tap('[data-audio]');
  assert.equal(await p.innerText('[data-audio]'), 'Mute village');
  await p.tap('[data-audio]');
  await p.tap('.sound .close');
  await p.tap('[data-bond=Album]');
  for (const kind of ['personal', 'project', 'course']) {
    await p.tap('[data-award]');
    await p.selectOption('[name=kind]', kind);
    await p.fill('[name=title]', kind + ' achieved');
    await p.tap('.achievement .primary');
    await p.waitForSelector('.memory');
    assert.match(await p.innerText('.memory-list'), new RegExp(kind + ' achieved'));
  }
  await p.tap('[data-bond-tab=Time]');
  await p.tap('[data-history]');
  await p.tap('[data-replay]');
  await p.tap('[data-play]');
  for (const [day, label] of [
    [0, 'Clearing'],
    [6, 'Clearing'],
    [7, 'Riverside'],
    [14, 'Wildflower meadow'],
    [30, 'Mountain trail'],
    [60, 'Waterfall'],
    [100, 'Shell beach'],
    [365, 'Full island'],
  ]) {
    await p.locator('.growth-player input').evaluate((input, n) => {
      input.value = String(n);
      input.dispatchEvent(new Event('input'));
    }, day);
    assert.equal(await p.getAttribute('.village', 'data-region'), label);
  }
  await shot('film');
  await p.tap('[data-stop]');
  await p.tap('[data-start]');
  await p.tap('[data-pick]');
  await p.tap('[data-min="45"]');
  await p.waitForSelector('.village[data-activity=build]');
  await p.clock.setFixedTime(new Date(+base + 45 * 60000));
  await p.waitForSelector('.village[data-activity=celebrate]');
  await p.waitForTimeout(1350);
  await shot('party');
  await p.waitForFunction(() => localStorage.getItem('village:photos'));
  await p.reload();
  await p.tap('[data-bond=Album]');
  await shot('album');
  assert.match(await p.innerText('.memory-list'), /course achieved/);
  await p.tap('[data-photo]');
  await p.waitForSelector('a[download="village.jpg"]');
  await p.tap('[data-bond-tab=Album]');
  await p.tap('[data-bond-tab=Time]');
  await p.tap('[data-history]');
  await p.tap('[data-replay]');
  const download = p.waitForEvent('download', { timeout: 65000 });
  await p.getByText('Save video', { exact: true }).click();
  const video = await download;
  console.log(video.suggestedFilename(), (await stat(await video.path())).size);
  assert.ok((await stat(await video.path())).size > 10000);
  const check = await browser.newPage();
  await check.setContent('<input type="file"><video muted></video>');
  await check.setInputFiles('input', await video.path());
  await check.evaluate(async () => {
    const el = document.querySelector('video');
    el.src = URL.createObjectURL(document.querySelector('input').files[0]);
    await el.play();
  });
  await check.waitForFunction(() => document.querySelector('video').currentTime > 0.4);
  assert.equal(await check.locator('video').evaluate((el) => el.videoWidth), 800);
  console.log('Playback verified');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
