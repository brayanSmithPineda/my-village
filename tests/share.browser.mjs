import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const origin = new URL(process.env.APP_URL || 'http://localhost:5174/').origin;
const dir = await mkdtemp(join(tmpdir(), 'together-'));
console.log(dir);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  const url = origin + '/';
  for (const width of [320, 390, 1200]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (r.url().includes('supabase.co')) errors.push(r.url());
    });
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: async (d) => {
        if (!window.allowShare) throw new DOMException('Cancelled', 'AbortError');
        window.shared = d;
      } });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (v) => (window.copied = v) } });
    });
    const hit = (sel) => p.locator(sel).first().click();
    await p.goto(origin + '/?friend=123456abcdef');
    await hit('.pp-name button');
    await hit('[data-choice="0"]');
    await hit('[data-enter]');
    await p.waitForSelector('.village[data-activity]');
    await p.screenshot({ path: join(dir, width + 'home.png') });
    await hit('.share-game');
    assert.equal(await p.inputValue('.game-url input'), url);
    for (const [id, key] of [
      ['wa', 'text'],
      ['mail', 'body'],
      ['fb', 'u'],
      ['tg', 'url'],
      ['x', 'url'],
    ]) {
      const href = new URL(await p.getAttribute('[data-channel=' + id + ']', 'href'));
      assert.ok(href.searchParams.get(key).endsWith(url));
      assert.ok(!href.href.includes('123456abcdef'));
    }
    await hit('[data-n=share]');
    assert.equal(await p.locator('.buddy-arrival').count(), 0);
    await p.evaluate(() => window.allowShare = true);
    if (width === 390) {
      await p.evaluate(() => document.querySelector('[data-channel=wa]').addEventListener('click', e => e.preventDefault()));
      await hit('[data-channel=wa]');
    } else await hit(width === 320 ? '[data-n=copy]' : '[data-n=share]');
    await p.waitForSelector('.buddy-arrival');
    await p.waitForSelector('[data-companion=dog], [data-companion=cat]', {state:'attached'});
    await hit('[data-n=copy]');
    assert.equal(await p.evaluate(() => window.copied), url);
    await hit('[data-n=share]');
    assert.equal(await p.evaluate(() => window.shared.url), url);
    await p.screenshot({ path: join(dir, width + 'sheet.png') });
    await hit('[data-id=Instagram]');
    await p.waitForSelector('.game-card img', { timeout: 9000 });
    await p.screenshot({ path: join(dir, width + 'card.png') });
    await p.addScriptTag({ path: 'node_modules/jsqr/dist/jsQR.js' });
    assert.equal(
      await p.evaluate(async () => {
        const img = document.querySelector('.game-card img');
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 1080;
        c.height = 1920;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return jsQR(ctx.getImageData(0, 0, 1080, 1920).data, 1080, 1920)?.data;
      }),
      url,
    );
    await hit('.game-share .close');
    await p.reload();
    await p.waitForSelector('[data-companion=dog], [data-companion=cat]', {state:'attached'});
    assert.equal(await p.locator('.buddy-arrival').count(), 0);
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await p.close();
  }
} finally {
  await browser.close();
}
