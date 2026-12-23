import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const origin = new URL(process.env.APP_URL || 'http://localhost:5174/').origin;
const dir = await mkdtemp(join(tmpdir(), 'together-'));
console.log(dir);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
const sms = process.env.TEST_SMS === '1';
let cloud, notify;
const uploaded = new Promise((resolve) => {
  notify = resolve;
});
try {
  for (const width of [320, 1200]) {
    const p = await browser.newPage({
      locale: sms ? 'es-CO' : 'en-US',
      viewport: { width, height: width === 320 ? 568 : 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
    });
    p.on('pageerror', console.error);
    const user = {
      id: '00000000-0000-4000-a000-000000000001',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'test@example.invalid',
      app_metadata: { provider: 'email' },
      user_metadata: {},
      created_at: new Date().toISOString(),
    };
    let name = '',
      sent = false;
    const town = {
      id: user.id,
      code: 'ABCDABCDABCD',
      bonus: 0,
      water: 0,
      hearts: 0,
      goals: false,
      unread: false,
      presence: false,
      events: [],
      friends: [],
    };
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/src/supa.ts*', async (route) => {
      const res = await route.fetch();
      const body = (await res.text())
        .replace('import.meta.env.VITE_SUPABASE_URL', JSON.stringify(origin + '/fake'))
        .replace('import.meta.env.VITE_SUPABASE_ANON_KEY', '"mock"');
      await route.fulfill({ response: res, body });
    });
    await p.route(/\/fake\//, async (r) => {
      const req = r.request(),
        url = new URL(req.url()),
        end = url.pathname.split('/').pop();
      let body = {};
      if (end === 'settings') body = { external: { phone: sms } };
      else if (end === 'otp') {
        sent = true;
        if (sms) assert.equal(req.postDataJSON().phone, '+12025550123');
      } else if (end === 'verify' && sms && req.postDataJSON().token === '000000')
        return r.fulfill({ status: 403, json: { msg: 'Token has expired or is invalid' } });
      else if (end === 'verify')
        body = { access_token: 'test-session', refresh_token: 'local', expires_in: 3600, token_type: 'bearer', user };
      else if (end === 'user') body = user;
      else if (end === 'profiles') {
        if (req.method() === 'POST') name = req.postDataJSON().display_name;
        body = name ? [{ display_name: name }] : [];
      } else if (end === 'neighborhood') body = town;
      else if (end === 'cities_private') {
        if (req.method() === 'POST') {
          cloud = req.postDataJSON().data;
          notify();
        }
        body = cloud ? [{ data: cloud }] : [];
      } else if (end === 'my_gift_boxes') body = [];
      else if (end === 'my_letter_count') body = 0;
      await r.fulfill({ status: 200, json: body, headers: { 'access-control-allow-origin': '*' } });
    });
    p.setDefaultTimeout(20000);
    const hit = (sel) => p.locator(sel).first().click();
    try {
      await p.route('https://**', (route) => route.abort());
      await p.goto(origin + (width === 320 ? '/?friend=abcdabcdabcd' : '/'));
      await p.waitForSelector('[data-sync]');
      await p.screenshot({ path: join(dir, width + 'guest.png') });
      if (width === 320) {
        await hit('.pp-name button');
        await hit('[data-choice="0"]');
        await hit('[data-enter]');
        await p.waitForSelector('.dock');
        await p.reload();
        await p.waitForSelector('.dock');
        assert.equal(await p.locator('[data-form=email]').count(), 0);
        await hit('[data-act=focus-invite]');
        await hit('[data-form=email] + button');
        await hit('[popovertarget]');
        await hit('[data-act=sync]');
      } else await hit('[data-sync]');
      await p.waitForSelector('[data-form=email]');
      await p.screenshot({ path: join(dir, width + 'sync.png') });
      assert.ok(
        await p.evaluate(async () => {
          const { sb } = await import('/src/supa.ts');
          return sb.supabaseUrl.startsWith(location.origin);
        }),
      );
      if (sms) {
        await hit('[data-a=phone]');
        await p.fill('[name=phone]', '2025550123');
        await hit('[data-form=phone] button');
        await p.waitForSelector('.err');
        assert.equal(sent, false);
        await p.fill('[name=phone]', '+1 (202) 555-0123');
        await p.screenshot({ path: join(dir, width + 'phone.png') });
        await hit('[data-form=phone] button');
        await p.fill('[name=code]', '000000');
        await hit('[data-form=sms] button');
        await p.waitForSelector('[data-form=sms] .err');
        await p.fill('[name=code]', '123456');
        assert.ok(sent);
        await hit('[data-form=sms] button');
      } else {
        assert.equal(await p.isVisible('[data-a=phone]'), false);
        await p.fill('[name=email]', 'test@example.invalid');
        await hit('[data-form=email] button');
        await p.fill('[name=code]', '123456');
        assert.ok(sent);
        await hit('[data-form=code] button');
      }
      if (width === 320) {
        await p.waitForSelector('[data-a=signout]');
        await uploaded;
        assert.ok(cloud.onboarded);
        cloud.pet.name = 'Restored';
      } else {
        await p.waitForSelector('.dock');
        assert.match(await p.innerText('.profile'), /Restored/);
        assert.equal(await p.locator('.petpick').count(), 0);
      }
      assert.deepEqual(errors, []);
      console.log('sync passed', width);
    } catch (e) {
      console.error(e.message, errors, (await p.locator('body').innerText()).slice(-420));
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
