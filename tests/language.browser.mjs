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
  const guest = await browser.newPage({ locale: 'en-US' });
  await guest.goto(origin + '/?lang=es');
  await guest.waitForSelector('[data-language]');
  assert.equal(await guest.getAttribute('html', 'lang'), 'es');
  await guest.close();
  for (const width of [320, 1200]) {
    const p = await browser.newPage({
      locale: width === 320 ? 'es-CO' : 'en-US',
      viewport: { width, height: width === 320 ? 568 : 860 },
      hasTouch: width < 600,
      isMobile: width < 600,
    });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.stack));
    const hit = (s) => p.locator(s).first().click();
    const shot = async (n) => {
      await p.screenshot({ path: join(dir, width + n + '.png') });
    };
    try {
      await p.goto(origin);
      await p.waitForSelector('[data-language]');
      assert.equal(await p.getAttribute('html', 'lang'), width === 320 ? 'es' : 'en');
      await p.fill('.pp-name input', 'Lulú');
      if (width === 1200) await p.selectOption('[data-language]', 'es');
      assert.equal(await p.inputValue('.pp-name input'), 'Lulú');
      await shot('picker');
      await hit('.pp-name button');
      await shot('goals');
      assert.match(await p.innerText('[data-choice="0"]'), /Programación/);
      await hit('[data-choice="0"]');
      await hit('[data-enter]');
      await p.waitForSelector('.dock');
      await shot('home');
      await hit('.profile');
      await shot('care');
      await hit('[data-care=feed]');
      await hit('[data-bond-tab=Garden]');
      await shot('progress');
      await hit('[data-dismiss]');
      await hit('[popovertarget]');
      await hit('[data-act=growth]');
      await shot('growth');
      assert.match(await p.innerText('.journal'), /Explora la isla/);
      await hit('.journal .close');
      await hit('[popovertarget]');
      await shot('settings');
      await hit('[popovertarget]');
      await hit('.share-game');
      await shot('share');
      assert.match(await p.inputValue('.game-url input'), /lang=es/);
      assert.match(decodeURIComponent(await p.getAttribute('[data-channel=mail]', 'href')), /Mi aldea/);
      assert.match(decodeURIComponent(await p.getAttribute('[data-channel=wa]', 'href')), /aldea/);
      await hit('.game-share .close');
      await hit('[data-act=friends]');
      await p.waitForSelector('[name=email]');
      await shot('friends');
      await hit('.friends-sheet .close');
      await hit('[data-act=build]');
      await shot('shop');
      await hit('[data-b=done]');
      await hit('.dock nav [data-act=collapse]');
      await shot('today');
      await hit('[data-check]');
      await shot('timer');
      assert.match(await p.innerText('.goal-sheet h3'), /Programar/);
      await hit('[data-plans]');
      await shot('plans');
      await hit('[data-b=done]');
      await hit('[data-min="5"]');
      await shot('focus');
      assert.equal(await p.innerText('[data-act=pausefocus]'), 'Ⅱ Pausar');
      await hit('[data-act=pausefocus]');
      await shot('pause');
      await p.reload();
      await p.waitForSelector('.dock');
      assert.equal(await p.getAttribute('html', 'lang'), 'es');
      await hit('[popovertarget]');
      await p.selectOption('[data-language]', 'en');
      await p.reload();
      await p.waitForSelector('.dock');
      assert.equal(await p.getAttribute('html', 'lang'), 'en');
      assert.match(await p.innerText('.profile'), /Lulú/);
      assert.deepEqual(errors, []);
      console.log('passed', width);
    } catch (e) {
      console.error(errors, await p.innerText('body'));
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
