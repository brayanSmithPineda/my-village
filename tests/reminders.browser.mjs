import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = new URL(process.env.APP_URL || 'http://localhost:5174/').origin;
const dir = await mkdtemp(join(tmpdir(), 'notices-'));
console.log(dir);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  for (const width of [1200, 320]) {
    const ctx = await browser.newContext({
      permissions: ['notifications'],
      viewport: { width, height: width === 320 ? 568 : 850 },
      locale: width === 320 ? 'es-CO' : 'en-US',
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    const click = (s) => p.locator(s).first().click();
    const shot = (name) => p.screenshot({ path: join(dir, width + name + '.png') });
    const open = async () => {
      await click('[popovertarget]');
      await click('[data-act=reminders]');
    };
    const step = async (seconds) => {
      await p.clock.fastForward(seconds * 1000);
      await p.waitForTimeout(250);
    };
    try {
      await p.clock.install({ time: new Date(2026, 11, 21, 8, 57) });
      await p.goto(origin + '/?2d&open=reminders&lang=' + (width === 320 ? 'es' : 'en'));
      await click('.pp-name button');
      await click('[data-choice="0"]');
      await click('[data-enter]');
      await p.waitForSelector('.reminders');
      assert.equal(await p.isChecked('.reminders [name=enabled]'), false);
      await click('.reminders [name=enabled]');
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await click('[data-test-reminder]');
      await p.waitForTimeout(400);
      const notices = await p.evaluate(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.tag, n.body, n.data.page])
      );
      console.log('Browser notifications', notices);
      assert.equal(notices[0][0], 'village-task-test');
      assert.equal(notices[0][2], 'tasks');
      await shot('on');
      await p.evaluate(async () => {
        for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close();
      });
      await click('.reminders [data-dismiss]');
      await click('.dock nav [data-act=collapse]');
      await click('[data-todo=tasks]');
      await p.fill('.todo-add input', 'Private example');
      await click('[data-todo=options]');
      await p.fill('.todo-edit [name=minutes]', '10');
      await click('.todo-edit .primary');
      await p.reload();
      await p.waitForSelector('.dock');
      await p.clock.pauseAt(new Date(2026, 11, 21, 8, 59));
      const other = await ctx.newPage();
      await other.goto(origin + '/?2d');
      await other.waitForSelector('.dock');
      for (const tab of [p, other])
        await tab.evaluate(() => {
          window.banners = [];
          const show = ServiceWorkerRegistration.prototype.showNotification;
          ServiceWorkerRegistration.prototype.showNotification = function (title, opts) {
            window.banners.push(opts);
            return show.call(this, title, opts);
          };
        });
      const banners = () => p.evaluate(() => window.banners);
      // Exercise the real service worker for all notifications.
      await step(5 * 3600 + 60);
      await p.waitForFunction(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).some((n) => n.tag === 'village-task-pending')
      );
      const scheduled = await p.evaluate(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.tag, n.body, n.renotify])
      );
      assert.equal(scheduled.length, 1);
      assert.doesNotMatch(scheduled[0][1], /Private/);
      assert.ok(scheduled[0][2]);
      console.log('Real scheduled reminder', scheduled);
      await step(45);
      const both = [...(await banners()), ...(await other.evaluate(() => window.banners))];
      assert.equal(both.length, 1);
      await other.close();
      await p.evaluate(() => (window.banners = []));
      await p.evaluate(() =>
        navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { page: 'tasks' } }))
      );
      await p.waitForSelector('.todo-list');
      await open();
      await click('.reminders [name=titles]');
      await click('.reminders [data-dismiss]');
      await click('[data-todo=work]');
      await step(300);
      await step(15);
      assert.equal((await banners()).length, 1);
      assert.match((await banners())[0].body, /Private example.*5 min/);
      await step(285);
      assert.equal((await banners()).length, 2);
      assert.match((await banners())[1].body, /Private example/);
      assert.deepEqual(errors, []);
      console.log(width, 'passed');
    } catch (e) {
      await shot('error');
      console.log(errors, (await p.innerText('body')).slice(-510));
      throw e;
    } finally {
      await ctx.close();
    }
  }
  const blocked = await browser.newContext({ permissions: [] });
  const p = await blocked.newPage();
  await p.goto(origin + '/?2d&open=reminders&lang=en');
  for (const sel of ['.pp-name button', '[data-choice="0"]', '[data-enter]']) await p.click(sel);
  assert.ok(await p.isHidden('.reminders [name=enabled]'));
  await p.click('[data-recheck]');
  assert.match(await p.innerText('.reminders [role=status]'), /Still blocked/);
  await blocked.grantPermissions(['notifications'], { origin });
  await p.click('[data-recheck]');
  await p.click('.reminders [name=enabled]');
  assert.ok(await p.isEnabled('[data-test-reminder]'));
  await p.click('.reminders [name=enabled]');
  assert.ok(await p.isDisabled('[data-test-reminder]'));
  await blocked.close();
  console.log('Denied permission passed');
} finally {
  await browser.close();
}
