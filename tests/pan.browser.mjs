import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const output = await mkdtemp(join(tmpdir(), 'pan-'));
console.log(output);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  for (const touch of [true, false]) {
    const width = touch ? 390 : 1200,
      height = 840;
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const click = (sel) => (touch ? p.tap(sel) : p.click(sel));
    await p.goto(process.env.APP_URL || 'http://localhost:5174/');
    await click('.pp-name button');
    for (const i of [0, 1, 2]) await click('[data-choice="' + i + '"]');
    await click('[data-enter]');
    if (!(await p.locator('#village-menu:popover-open').count())) await click('[popovertarget]');
    await p.selectOption('#village-menu .weather', 'sunny');
    if (await p.locator('#village-menu:popover-open').count()) await click('[popovertarget]');
    await p.waitForSelector('.village[data-sky=sunny]');
    const cdp = await p.context().newCDPSession(p);
    const move = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    async function drag(x, y, dx, dy, button = 'left') {
      if (touch) {
        await move('touchStart', [{ x, y }]);
        await move('touchMove', [{ x: x + dx, y: y + dy }]);
        await move('touchEnd', []);
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down({ button });
        await p.mouse.move(x + dx, y + dy, { steps: 6 });
        await p.mouse.up({ button });
      }
    }
    // Track the grass and tree canopy in screenshots, without access to camera internals.
    async function measure(name) {
      await p.waitForTimeout(260);
      const png = await p.screenshot({ path: join(output, width + name + '.png') });
      return p.evaluate(async (data) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + data;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
        let x = 0,
          y = 0,
          n = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i],
            g = pixels[i + 1],
            b = pixels[i + 2];
          if (g > r * 1.06 && g > b * 1.5 && g > 35) {
            n++;
            x += (i / 4) % img.width;
            y += Math.floor(i / 4 / img.width);
          }
        }
        return { x: x / n, y: y / n, n };
      }, png.toString('base64'));
    }
    const home = await measure('home');
    for (let i = 0; i < 4; i++) await click('[data-zoom=out]');
    const small = await measure('small');
    assert.ok(small.n < home.n * 0.23);
    const dx = touch ? 104 : 310,
      dy = -144;
    await drag(width / 2, 360, dx, dy);
    const moved = await measure('pan');
    console.log(width, { home, small, moved });
    assert.ok(Math.abs(moved.x - small.x - dx) < 8 && Math.abs(moved.y - small.y - dy) < 8);
    assert.equal(await p.locator('.goal-sheet,.companion').count(), 0);
    await click('[data-rotate]');
    await drag(width / 2, 390, 60, 45);
    const rotated = await measure('rotate');
    assert.ok(Math.abs(rotated.n - moved.n) > moved.n * 0.05);
    await click('[data-zoom=all]');
    const reset = await measure('reset');
    assert.ok(Math.abs(reset.x - home.x) < 4 && Math.abs(reset.y - home.y) < 4);
    assert.equal(await p.getAttribute('[data-rotate]', 'aria-pressed'), 'false');
    if (touch) {
      await move('touchStart', [
        { x: 120, y: 320, id: 1 },
        { x: 260, y: 320, id: 2 },
      ]);
      await move('touchMove', [
        { x: 145, y: 320, id: 1 },
        { x: 235, y: 320, id: 2 },
      ]);
      await move('touchEnd', []);
    } else {
      await p.mouse.move(600, 360);
      await p.mouse.wheel(0, 600);
    }
    assert.ok((await measure('zoom')).n < home.n * 0.85);
    await click('[data-zoom=all]');
    if (touch) {
      await drag(190, 330, 52, -45);
      await measure('beforetap');
      await p.touchscreen.tap(140, 320);
      await measure('aftertap');
      await p.waitForSelector('.goal-sheet');
      await click('[data-close]');
    } else {
      await drag(600, 360, 80, 50, 'right');
      const right = await measure('right');
      assert.ok(Math.abs(right.n - home.n) > home.n * 0.05);
    }
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await p.close();
  }
} finally {
  await browser.close();
}
