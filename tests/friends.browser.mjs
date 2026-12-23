// Isolated PostgreSQL cluster with test identities. No email, remote users or live records.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir = mkdtempSync('/tmp/village-test-'),
  shots = mkdtempSync('/tmp/neighbors-');
console.log(shots);
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sql = (q) => run('psql', ['-X', '-qAt', '-U', 'postgres', '-h', dir, '-v', 'ON_ERROR_STOP=1', '-c', q]);
const str = (v) => "'" + String(v).replaceAll("'", "''") + "'";
const json = (v) => str(JSON.stringify(v)) + '::jsonb';
const ids = [randomUUID(), randomUUID(), randomUUID()],
  names = ['Milo', 'Luna', 'River'];
const call = (n, op = 'read', args = {}) =>
  JSON.parse(
    sql(`set role authenticated; set app.viewer='${ids[n]}'; select public.neighborhood(${str(op)},${json(args)})`),
  );
let browser;
try {
  run('initdb', ['-D', dir, '-A', 'trust', '-U', 'postgres']);
  run('pg_ctl', ['-D', dir, '-l', join(dir, 'log'), '-o', "-h '' -k " + dir, 'start']);
  sql(
    "create schema auth;create table auth.users(id uuid primary key);create role authenticated;create role anon;create function auth.uid() returns uuid language sql as 'select current_setting(''app.viewer'',true)::uuid';",
  );
  for (const path of ['001_init', '002_neighborhood', '003_companion', '004_share_rewards'])
    run('psql', ['-U', 'postgres', '-h', dir, '-v', 'ON_ERROR_STOP=1', '-f', 'supabase/migrations/' + path + '.sql']);
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  const { defaultState, dateKey } = await vite.ssrLoadModule('/src/store.ts');
  await vite.close();
  const origin = process.env.APP_URL || 'http://localhost:5174';
  for (const [i, id] of ids.entries())
    sql(`insert into auth.users values('${id}');insert into profiles(id,display_name)values('${id}','${names[i]}');`);
  assert.throws(() => sql('set role anon;select neighborhood()'));
  assert.throws(() => call(2, 'water', { peer: ids[0] }));
  assert.throws(() => call(0, 'request', { code: call(0).code }));
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  async function page(i, width) {
    const s = defaultState();
    s.onboarded = true;
    s.pet = { name: 'Buddy', born: dateKey(), species: i ? 'dog' : 'cat', color: '#e98745' };
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 844 },
      hasTouch: width < 600,
      isMobile: width < 600,
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }],
      },
    });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Runtime.enable');
    cdp.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails.text));
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    p.setDefaultTimeout(8500);
    await p.exposeFunction('testRpc', (op, args) => {
      try {
        return { data: call(i, op, args) };
      } catch (e) {
        console.log(e.stderr);
        return { error: { message: e.stderr } };
      }
    });
    await p.exposeFunction('testCity', (city) =>
      sql(
        `insert into cities_public(user_id,data)values('${ids[i]}',${json(city)})on conflict(user_id) do update set data=excluded.data`,
      ),
    );
    await p.route('**/src/supa.ts*', async (route) => {
      const orig = await route.fetch();
      let source = await orig.text();
      const begin = source.indexOf('export const sb ='),
        end = source.indexOf('export const nextChristmas');
      if (begin < 0 || end < 0) throw Error('Adapter missing');
      source =
        source.slice(0, begin) +
        `export const sb={auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'${ids[i]}'}}}})},rpc:(name,p)=>name==='neighborhood'?window.testRpc(p.op,p.args):Promise.resolve({data:[]}),from:table=>({upsert:async v=>{if(table==='cities_public')await window.testCity(v.data)}})};\n` +
        source.slice(end);
      source =
        source.slice(0, source.indexOf('export async function getProfileName')) +
        `export const getProfileName=async()=>'${names[i]}',pullCity=async()=>null;\n` +
        source.slice(source.indexOf('let pushTimer'));
      await route.fulfill({ response: orig, body: source });
    });
    await p.route('https://**', (route) => route.abort());
    await p.clock.setFixedTime(Date.now());
    await p.route('**/src/invites.ts*', async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body: (await r.text()).replace('import.meta.env.VITE_INVITE_BASE_URL', '"https://village.example/"'),
      });
    });
    await p.goto(origin);
    await p.waitForSelector('.dock');
    return p;
  }
  const a = await page(0, 390),
    b = await page(1, 1150),
    c = await page(2, 320);
  const hit = async (p, op) =>
    p
      .locator('[data-n="' + op + '"]')
      .first()
      .click();
  const open = async (p) => {
    await p.click('.dock [data-act=friends]');
    await p.waitForSelector('.neighbors');
  };
  const shot = async (p, label) => {
    await p.waitForTimeout(350);
    assert.ok(
      await p.evaluate(() =>
        [...document.querySelectorAll('.neighbors,.dock')].every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
      label + ' overflow',
    );
    await p.screenshot({ path: join(shots, label + '.png') });
  };
  const wait = async (fn) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error('Wait timed out');
  };
  await open(a);
  await shot(a, 'empty');
  await hit(a, 'add');
  await a.waitForFunction(() => document.querySelector('.n-invite canvas')?.width === 200);
  await shot(a, 'invite');
  const qr = await a.locator('canvas[aria-label]').screenshot();
  const code = call(0).code;
  await a.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => (window.copied = text) } });
    Object.defineProperty(navigator, 'share', { value: async (data) => (window.shared = data) });
  });
  await hit(a, 'copy');
  await a.waitForFunction(() => window.copied);
  await wait(() => call(0).companion);
  await a.waitForSelector('[data-companion=dog]', {state:'attached'});
  assert.equal(call(0).bonus, 0);
  const invite = 'https://village.example/?friend=' + code;
  assert.equal(await a.evaluate(() => window.copied), invite);
  for (const [channel, param] of [
    ['wa', 'text'],
    ['x', 'url'],
    ['fb', 'u'],
    ['tg', 'url'],
    ['mail', 'body'],
  ]) {
    const link = new URL(await a.getAttribute('[data-channel=' + channel + ']', 'href'));
    assert.ok(link.searchParams.get(param)?.includes(invite), channel + ' invite missing');
  }
  await hit(a, 'share');
  await a.waitForFunction(() => window.shared);
  assert.ok((await a.evaluate(() => window.shared.text)).includes(code));
  assert.equal(await a.evaluate(() => window.shared.url), invite);
  await a.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => true }));
  await a.click('[data-id=Instagram]');
  await a.waitForSelector('.story-card img');
  await shot(a, 'story');
  await hit(a, 'share-card');
  await a.waitForFunction(() => window.shared.files?.length === 1);
  assert.equal(await a.evaluate(() => window.shared.files[0].type), 'image/png');
  const downloading = a.waitForEvent('download');
  await a.click('.story-card a');
  const png = await (await downloading).path();
  await hit(a, 'add');
  await a.click('[data-id=TikTok]');
  await a.waitForSelector('.story-card');
  await hit(a, 'add');
  await open(b);
  await hit(b, 'add');
  await b.setInputFiles('.neighbors input[type=file]', png);
  await b.waitForFunction(() => document.querySelector('[name=code]')?.value.length === 12);
  assert.equal(await b.inputValue('[name=code]'), code);
  await b.fill('[name=code]', '');
  await b.evaluate(
    async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      navigator.mediaDevices.getUserMedia = async () => {
        const s = c.captureStream(8);
        window.testVideo = s;
        ctx.drawImage(img, 0, 0);
        return s;
      };
    },
    'data:image/png;base64,' + qr.toString('base64'),
  );
  await hit(b, 'scan');
  await b.waitForFunction(() => document.querySelector('[name=code]')?.value.length === 12);
  assert.equal(await b.evaluate(() => window.testVideo.getTracks()[0].readyState), 'ended');
  await b.fill('[name=code]', '');
  await b.setInputFiles('.neighbors input[type=file]', { name: 'code.png', mimeType: 'image/png', buffer: qr });
  await b.waitForFunction(() => document.querySelector('[name=code]')?.value.length === 12);
  assert.equal(await b.inputValue('[name=code]'), code);
  await b.click('[data-social=request] button');
  await b.waitForSelector('[data-n=remove]');
  assert.equal(call(1).friends[0].city, null);
  assert.throws(() => call(1, 'note', { peer: ids[0], note: 'no' }));
  await hit(a, 'list');
  await hit(a, 'refresh');
  call(1, 'credit', { token: 'pending', done: true, seconds: 60 });
  assert.equal(call(1).companion, false);
  await hit(a, 'accept');
  assert.equal(call(1).canEarn, true);
  assert.equal(call(0).waitingForFriend, true);
  call(1, 'credit', { token: 'pending', done: true, seconds: 60 });
  call(1, 'credit', { token: 'paused', done: false, seconds: 0 });
  assert.equal(call(0).companion, true);
  assert.equal(call(0).bonus, 50);
  assert.equal(call(1).bonus, 50);
  assert.equal(call(1).charm, false);
  assert.equal(call(0).charm, false);
  assert.equal(call(1).companion, false);
  await a.waitForSelector('[data-n=profile]');
  assert.equal(call(1).friends[0].city.districts[0].name, 'Plot');
  await c.goto(origin + '/?friend=' + code);
  await c.waitForSelector('[data-social=request]');
  assert.equal(await c.inputValue('[name=code]'), code);
  await c.click('[data-social=request] button');
  await c.waitForSelector('[data-n=remove]');
  await hit(a, 'refresh');
  await hit(a, 'accept');
  await a.waitForFunction(() => document.querySelectorAll('[data-n=profile]').length === 2);
  await shot(a, 'list');
  await hit(a, 'map');
  await hit(a, 'trail');
  await a.waitForSelector('.n-square progress');
  await shot(a, 'map');
  await hit(b, 'refresh');
  await hit(b, 'map');
  await hit(b, 'joinTrail');
  await b.getByText(/2 hikers/).waitFor();
  await hit(c, 'refresh');
  await hit(c, 'map');
  await hit(c, 'joinTrail');
  await c.getByText(/3 hikers/).waitFor();
  await shot(c, 'small');
  await hit(c, 'list');
  await hit(c, 'profile');
  await shot(c, 'help');
  await hit(c, 'water');
  await c.getByText(/already|helped today/).waitFor();
  assert.throws(() => call(2, 'tidy', { peer: ids[0] }));
  await hit(a, 'list');
  await hit(a, 'refresh');
  await hit(a, 'visit');
  await a.waitForSelector('[data-act=home]');
  await shot(a, 'visit');
  await a.click('[data-act=friends]');
  await a.waitForSelector('[data-n=pet]');
  await hit(a, 'pet');
  await a.getByText(/helped today/).waitFor();
  await a.fill('[name=note]', 'Good luck today!');
  await a.click('[data-social=note] button.mint');
  await a.getByText('Note sent.').waitFor();
  await hit(b, 'feed');
  await b.getByText(/Good luck today/).waitFor();
  await hit(b, 'react');
  await shot(b, 'feed');
  await hit(b, 'list');
  await hit(a, 'focus');
  await a.fill('[name=minutes]', '45');
  await a.click('[data-social=focus] button');
  await wait(() => call(1).friends[0].until);
  await hit(b, 'refresh');
  await b.getByText('▶ Join focus').waitFor();
  await hit(b, 'focus');
  await b.fill('[name=minutes]', '45');
  await b.click('[data-social=focus] button');
  await wait(() => call(0).partner === ids[1]);
  await a.waitForSelector('.panel.focus .kicker:text("Luna")', { timeout: 15000 });
  await b.waitForSelector('.panel.focus .kicker:text("Milo")');
  await shot(a, 'paired');
  assert.match(await a.innerText('.panel.focus'), /Shared Campfire/);
  for (const p of [a, b]) {
    await p.clock.setFixedTime(Date.now() + 46 * 60000);
    await p.waitForSelector('.dock');
  }
  await wait(() => call(0).friends[0].seconds === 5400);
  assert.equal(call(0).companion, true);
  assert.equal(call(1).companion, false);
  assert.equal(call(0).charm, true);
  assert.equal(call(1).charm, true);
  assert.equal(call(2).charm, false);
  call(1, 'share');
  assert.equal(call(2).companion, false);
  await b.waitForSelector('[data-companion=cat]', { state: 'attached', timeout: 16000 });
  await shot(b, 'kitten');
  assert.equal(call(0).bonus, 113);
  assert.equal(call(1).bonus, 63);
  assert.equal(call(2).bonus, 60);
  await open(a);
  await hit(a, 'refresh');
  await a.getByText('Second buddy unlocked!').waitFor();
  await a.waitForSelector('[data-companion=dog]', { state: 'attached' });
  await shot(a, 'earned');
  await hit(a, 'map');
  await shot(a, 'summit');
  await hit(a, 'feed');
  await shot(a, 'news');
  for (let i = 0; i < 40; i++) call(1, 'credit', { seconds: 4500, done: true, token: 'mock-' + i });
  const final = call(0).friends[0];
  assert.ok(final.points >= 75);
  call(1, 'credit', { seconds: 4500, done: true, token: 'mock-0' });
  assert.equal(call(0).friends[0].seconds, final.seconds);
  await hit(a, 'list');
  await hit(a, 'refresh');
  await hit(a, 'profile');
  await hit(a, 'expedition');
  await a.getByText(/min to the moon/).waitFor();
  call(1, 'credit', { seconds: 3600, done: true, token: 'moon' });
  await hit(a, 'refresh');
  await a.getByText(/Moon garden discovered/).waitFor();
  await shot(a, 'max');
  await hit(a, 'list');
  await hit(a, 'privacy');
  await hit(a, 'presence');
  await a.getByText(/timers · On/).waitFor();
  await hit(a, 'goals');
  await a.getByText(/names · On/).waitFor();
  await wait(() => call(1).friends[0].city.districts[0].name === 'Code & Build');
  assert.equal(call(1).friends[0].city.districts[0].vision, '');
  await hit(a, 'goals');
  await a.getByText(/names · Off/).waitFor();
  assert.equal(call(1).friends[0].city.districts[0].name, 'Plot');
  a.once('dialog', (d) => d.accept());
  await hit(a, 'rotate');
  await wait(() => call(0).code !== code);
  assert.throws(() => call(1, 'request', { code }));
  await hit(a, 'close');
  await open(b);
  await hit(b, 'profile');
  await hit(b, 'gift');
  await wait(() => call(0).bonus === 116);
  await open(a);
  await hit(a, 'close');
  await shot(a, 'delivery');
  assert.equal(call(1).hearts, 2);
  assert.equal(call(0).water, 300);
  await hit(b, 'list');
  await hit(b, 'close');
  await b.click('.profile');
  await b.waitForSelector('[data-wear=ribbon]');
  await b.getByText('Your friendship companion').waitFor();
  await b.click('[data-wear=heart]');
  await b.waitForSelector('[data-wear=heart][aria-pressed=true]');
  await b.click('[data-wear=ribbon]');
  await b.click('[data-dismiss]');
  const before = call(0).friends.find((x) => x.id === ids[2]).seconds;
  call(0, 'build', { peer: ids[2] });
  assert.equal(call(0).friends.find((x) => x.id === ids[2]).seconds, before + 300);
  sql("update neighbor_events set day=current_date-1 where kind='water'");
  call(2, 'tidy', { peer: ids[0] });
  assert.equal(call(0).events[0].kind, 'tidy');
  call(0, 'start', { until: new Date(Date.now() + 600000).toISOString() });
  assert.ok(call(1).friends[0].until);
  call(0, 'privacy', { presence: false });
  assert.equal(call(1).friends[0].until, null);
  assert.throws(() => call(2, 'join', { peer: ids[0], until: new Date(Date.now() + 60000).toISOString() }));
  call(2, 'remove', { peer: ids[0] });
  assert.equal(call(2).friends.length, 0);
  assert.throws(() => call(2, 'visit', { peer: ids[0] }));
  call(1, 'remove', { peer: ids[0] });
  assert.equal(call(0).companion, true);
  assert.equal(call(1).companion, true);
  call(1, 'request', { code: call(2).code });
  call(2, 'accept', { peer: ids[1] });
  call(1, 'credit', { token: 'repeat', done: true, seconds: 60 });
  assert.equal(call(2).companion, false);
  const balance = call(0).bonus;
  call(1, 'request', {code: call(0).code});
  call(0, 'accept', {peer: ids[1]});
  assert.equal(call(0).bonus, balance);
  assert.equal(call(2).charm, false);
  assert.deepEqual(errors, []);
  console.log('Friends passed');
} catch (e) {
  console.error(e.stderr || e);
  for (const [i, p] of (browser?.contexts() ?? []).flatMap((c) => c.pages()).entries()) {
    console.log(i, (await p.locator('body').innerText()).slice(-450));
    await p.screenshot({ path: join(shots, 'error' + i + '.png') });
  }
  process.exitCode = 1;
} finally {
  await browser?.close();
  run('pg_ctl', ['-D', dir, 'stop']);
  rmSync(dir, { recursive: true, force: true });
}
