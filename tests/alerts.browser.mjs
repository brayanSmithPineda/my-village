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
  for (const width of [320, 1200]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 850 },
      isMobile: width === 320,
      hasTouch: width === 320,
      locale: width === 320 ? 'es-CO' : 'en-US',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(7000);
    await p.addInitScript(() => {
      window.notes = [];
      window.vibrations = [];
      window.notices = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.notes.push(this.frequency.value);
        return start.apply(this, args);
      };
      Object.defineProperty(navigator, 'vibrate', { value: (pattern) => window.vibrations.push(pattern) });
      Object.defineProperty(window, 'Notification', {
        value: { permission: 'granted', requestPermission: async () => 'granted' },
      });
      ServiceWorkerRegistration.prototype.showNotification = async function (title, options) {
        window.notices.push(options.body);
      };
    });
    const hit = (sel) => p.locator(sel).first().click();
    const notes = () => p.evaluate(() => window.notes);
    const step = async (n) => p.clock.fastForward(n * 1000);
    await p.clock.install({ time: new Date(2026, 11, 21, 10) });
    await p.goto(origin + '/?2d');
    await hit('.pp-name button');
    await hit('[data-choice="0"]');
    await hit('[data-enter]');
    await hit('[popovertarget]');
    await hit('[data-act=alerts]');
    await p.selectOption('[name=tone]', 'soft');
    await hit('[data-preview]');
    assert.deepEqual(await notes(), [392, 494, 587]);
    await hit('[name=vibrate]');
    await hit('[name=notify]');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.screenshot({ path: join(dir, width + 'alerts.png') });
    await hit('[data-dismiss]');
    await p.reload();
    await p.waitForSelector('.dock');
    await p.clock.pauseAt(new Date(2026, 11, 21, 10, 1));
    const start = async () => {
      await hit('[data-start]');
      await hit('[data-pick]');
      await hit('[data-min="5"]');
    };
    await start();
    await step(239);
    assert.deepEqual(await notes(), []);
    await step(1);
    assert.deepEqual(await notes(), [784]);
    await hit('[data-act=pausefocus]');
    await step(100);
    assert.deepEqual(await notes(), [784]);
    await hit('[data-resume]');
    await step(50);
    assert.deepEqual(await notes(), [784, 587, 784]);
    await step(7);
    await step(1);
    await step(1);
    await step(1);
    await p.waitForSelector('.dock');
    assert.deepEqual(await notes(), [784, 587, 784, 523, 523, 523, 392, 494, 587]);
    assert.equal(await p.evaluate(() => window.vibrations.length), 1);
    assert.equal(await p.evaluate(() => window.notices.length), 2);
    await start();
    await step(12);
    await hit('[data-act=endfocus]');
    await step(301);
    assert.equal((await notes()).length, 9);
    await hit('[popovertarget]');
    await hit('[data-act=alerts]');
    for (const item of ['finish', 'minute', 'countdown', 'notify', 'vibrate']) await hit('[name=' + item + ']');
    await hit('[data-dismiss]');
    await start();
    await step(240);
    await step(50);
    await step(10);
    assert.equal((await notes()).length, 9);
    assert.equal(await p.evaluate(() => window.notices.length), 2);
    assert.deepEqual(errors, []);
    console.log('Timer alerts passed', width);
    await p.close();
  }
} finally {
  await browser.close();
}
