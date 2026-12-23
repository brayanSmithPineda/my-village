// Start Vite on localhost:5174 or set APP_URL. Use CHROME_PATH for a system Chromium installation.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const output = await mkdtemp(join(tmpdir(), 'house-check-'));
console.log('Screenshots', output);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
try {
  for (const touch of [true, false]) {
    const device = touch ? 'phone' : 'desktop';
    const p = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1200, height: 840 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(25000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    });
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    const shot = async (n) => p.screenshot({ path: join(output, device + '-' + n + '.png') });
    const click = async (sel) => {
      if ((sel.startsWith('[data-check') || sel === '[data-bond=Garden]') && (await p.locator('.dock').count()))
        await p.click('.dock nav [data-act=collapse]');
      return touch ? p.tap(sel) : p.click(sel);
    };
    async function setting(sel, value) {
      if (!(await p.locator('#village-menu:popover-open').count())) await click('[popovertarget]');
      if (value) await p.selectOption('#village-menu ' + sel, value);
      else await click('#village-menu ' + sel);
      if (await p.locator('#village-menu:popover-open').count()) await click('[popovertarget]');
    }
    const tap = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
    const text = (sel) => p.locator(sel).first().innerText();
    const cdp = await p.context().newCDPSession(p);
    const drag = async (x, y, endX, endY, hold = 100) => {
      if (touch) {
        const input = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
        await input('touchStart', [{ x, y }]);
        await input('touchMove', [{ x: endX, y: endY }]);
        await p.waitForTimeout(hold);
        await input('touchEnd', []);
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(endX, endY, { steps: 4 });
        await p.mouse.up();
      }
    };
    try {
      const base = new Date(2026, 11, 21, 10, 0, 0);
      await p.clock.setFixedTime(base);
      await p.goto(process.env.APP_URL || 'http://localhost:5174/');

      await click('[data-group=All]');
      await click('[data-sp=koala]');
      await click('.pp-name button');
      for (const i of [0, 1, 2]) await click('[data-choice="' + i + '"]');
      await click('[data-enter]');
      await click('.dock nav [data-act=collapse]');
      for (const name of ['English', 'Creator', 'Money & Sales']) {
        await click('[data-act=edit]');
        await p.fill('.achievement [name=name]', name);
        await click('.achievement .primary');
      }
      await click('.grab');
      await p.waitForSelector('.house-ui.outside');
      assert.equal(await p.locator('[data-hmode]').count(), 0);
      await p.waitForTimeout(1800);
      await p.waitForSelector('.village[data-stage="Campsite"]');
      const controls = await p.locator('.top').boundingBox();
      const panel = await p.locator('.panel').boundingBox();
      assert.ok(controls.y + controls.height <= panel.y);
      await shot('village');
      for (const sky of ['night', 'rain', 'snow', 'sunset', 'sunny']) {
        await setting('.weather', sky);
        await p.waitForSelector('.village[data-sky=' + sky + ']');
        await p.waitForTimeout(250);
        await shot(sky);
      }
      await p.reload();
      await p.waitForSelector('.village[data-sky=sunny]');
      assert.equal(await p.inputValue('#scene .weather'), 'sunny');
      await setting('.weather', 'auto');
      if (touch) {
        await tap(110, 435);
        await p.waitForSelector('[data-project=mic]', { timeout: 3500 });
        await click('[data-close]');
      }
      await setting('[data-act=preview]');
      await p.waitForTimeout(600);
      await p.waitForSelector('.village[data-stage="Finished home"]');
      await shot('dream');
      await click('[data-act=preview]');
      await click('[data-zoom=in]');
      await click('[data-zoom=out]');
      await drag(touch ? 160 : 690, 220, touch ? 272 : 840, 200);
      await click('[data-zoom=all]');
      if (touch) {
        await click('[data-act=collapse]');
        await p.waitForTimeout(450);
        await shot('open');
        await click('[data-act=collapse]');
      }
      await click('.dock nav [data-act=collapse]');
      for (let i = 0; i < 6; i++) {
        await p.locator('[data-check]').nth(i).click();
        await click('[data-plans]');
        const choices = p.locator('[data-b=plan]');
        assert.ok((await choices.count()) >= 3);
        for (const option of await choices.all()) {
          const label = await option.locator('b').innerText();
          await option.click();
          assert.equal(await text('.plot-preview'), 'Preview · ' + label);
          assert.equal(await option.getAttribute('aria-pressed'), 'true');
        }
        await click('[data-b=done]');
        await click('[data-close]');
      }
      await click('.back-btn');
      await click('.shop-entry');
      assert.equal(await p.locator('[data-b=buy][data-arg=desk]').count(), 0);
      await click('[data-b=buy][data-arg=plant]');

      await click('[data-b=store]');
      await click('[data-b=take][data-arg=plant]');
      await click('[data-b=done]');
      await setting('.home-type', 'island');
      for (const style of ['voxel', '90s', 'mini', 'toon', 'retro']) {
        await setting('.render-style', style);
        await p.waitForTimeout(300);
      }
      await click('[data-check]');
      assert.equal(await p.locator('[data-quick], [data-mark]').count(), 0);
      await click('[data-close]');
      assert.match(await text('.count'), /0\/6/);
      await p.reload();
      await p.waitForSelector('.house-ui');
      assert.equal(await p.inputValue('#scene .home-type'), 'island');
      assert.equal(await p.inputValue('#scene .render-style'), 'retro');
      assert.match(await text('.count'), /0\/6/);
      await setting('.render-style', 'classic');
      await click('[data-check]');
      await click('[data-min="15"]');
      await p.clock.setFixedTime(new Date(+base + 5 * 60000));
      await p.waitForSelector('#focus-time:text("10:00")');
      await p.waitForSelector('.focus-seed[data-stage="1"]');
      await shot('focus');
      await click('[data-act=endfocus]');
      assert.match(await text('.count'), /0\/6/);
      await click('[data-check]');
      await click('[data-min="15"]');
      await p.reload();
      await p.waitForSelector('#focus-time');
      await p.clock.setFixedTime(new Date(+base + 21 * 60000));
      await p.waitForSelector('.count:text("1/6")');
      assert.match(await text('.count'), /1\/6/);
      assert.match(await text('.title p'), /48/);
      await shot('done');
      await setting('[data-act=growth]');
      await click('[data-replay]');
      await click('[data-stop]');
      await click('[data-bond=Care]');
      for (const a of ['feed', 'pet', 'play']) await click('[data-care=' + a + ']');
      await click('[data-wear=flower]');
      await shot('care');
      await click('[data-bond-tab=Garden]');
      await p.waitForSelector('.focus-seed[data-minute="20"]');
      await shot('garden');
      await click('[data-bond-tab=Album]');
      assert.match(await text('.memory-list'), /Bellflower meadow/);
      await shot('album');
      await click('[data-dismiss]');
      await click('[data-check]');
      await click('[data-min="45"]');
      await p.clock.setFixedTime(new Date(+base + 61 * 60000));
      await p.waitForSelector('.focus-seed[data-stage="5"]');
      await shot('fruit');
      await p.clock.setFixedTime(new Date(+base + 67 * 60000));
      await p.waitForSelector('.count:text("1/6")');
      await p.reload();
      await p.waitForSelector('.house-ui');
      await click('[data-bond=Care]');
      await p.waitForSelector('[data-wear=flower][aria-pressed=true]');
      assert.match(await text('[data-care=pet]'), /Today/);
      await click('[data-bond-tab=Album]');
      assert.match(await text('.memory-list'), /Fruit tree #1/);
      await click('[data-dismiss]');
      await shot('grown');
      // Simulate two crew members without connecting test accounts to Supabase.
      if (touch && !process.env.APP_URL) {
        await p.route('**/src/supa.ts*', (route) =>
          route.fulfill({
            contentType: 'application/javascript',
            body: `
          export const sb={auth:{onAuthStateChange(){}}}, userId=async()=>'local',pullCity=async()=>null,
          pushCity=()=>{},giftBoxes=async()=>[],letterCount=async()=>0,getProfileName=async()=>'Tester',
          myCrews=async()=>[{id:'c',name:'Garden',invite_code:'sample'}],inviteLink=()=>'/sample',
          crewFriends=async()=>[{id:'f',name:'Robin',city:{districts:[],floors:{},day:'2026-12-21',today:0,smog:0,stops:[],
          garden:{week:'2026-12-21',minutes:55,trees:1,stage:4,fireflies:true,butterflies:false,trophies:0}}}];
        `,
          }),
        );
        await p.reload();
        await click('.dock [data-act=friends]');
        await p.waitForSelector('[data-a=sharing]');
        assert.equal(await p.locator('[data-a=claim]').count(), 0);
        await click('[data-a=sharing]');
        await click('[data-a=claim]');
        await click('[data-a=refresh]');
        await p.getByText(/Trophy collected/).waitFor();
        assert.equal(await p.locator('[data-a=claim]').count(), 0);
        await shot('crew');
        await click('[data-a=sharing]');
        await click('[data-a=visit]');
        await click('[data-act=home]');
        console.log('Crew challenge, trophy and visit passed');
      }
      console.log(device, 'care, outfits, growth and album passed');
      console.log(device, 'build, check-in, replay, persistence and focus passed');
    } catch (e) {
      await shot('failure');
      console.error(errors);
      throw e;
    } finally {
      await p.close();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
