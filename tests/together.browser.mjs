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
const errors = [];
const check = (ok, what) => {
  if (!ok) errors.push(what);
};
const base = new Date(2026, 11, 21, 10);
async function scenario(name, width, height, s, test) {
  const touch = width < 900;
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'city2027:v1', value: JSON.stringify(s) }] }] },
  });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
  });
  const shot = (label) => p.screenshot({ path: join(dir, name + '-' + label + '.png') });
  const hit = async (sel) => {
    if (sel === '[data-bond=Garden]') {
      await p.click('[data-bond=Care]');
      return p.click('[data-bond-tab=Garden]');
    }

    if ((sel.startsWith('[data-check') || sel === '[data-bond=Garden]') && (await p.locator('.dock').count()))
      await p.click('.dock nav [data-act=collapse]');
    return touch ? p.tap(sel) : p.click(sel);
  };
  const read = (sel) => p.locator(sel).first().innerText();
  const fit = async (sel, label) => {
    const overflow = await p
      .locator(sel)
      .first()
      .evaluate((e) => e.scrollWidth - e.clientWidth);
    check(overflow <= 1, name + ' ' + label + ' overflow ' + overflow);
  };
  try {
    await p.clock.setFixedTime(base);
    await p.goto(origin + (name === 'small' ? '/?2d' : '/'));
    await p.waitForSelector('[data-bond=Care]');
    await test({ p, hit, read, fit, shot });
    console.log(name, 'complete', errors);
  } catch (e) {
    await shot('failure');
    console.error(e);
    errors.push(name + ' failed');
  } finally {
    await p.close();
  }
}
function fixture(species, born) {
  return { ...defaultState(), onboarded: true, pet: { species, name: 'Milo', color: '#feba65', born } };
}
try {
  const old = fixture('cat', '2025-12-21');
  old.together = { care: {} };
  for (let i = 0; i < 364; i++) old.together.care[dateKey(new Date(2025, 11, 21 + i))] = ['feed'];
  old.sessions = Array.from({ length: 30 }, (_, i) => ({
    minutes: 60,
    goal: old.districts[0].id,
    day: dateKey(new Date(2026, 0, i + 1)),
    done: true,
    trip: i % 6,
    goalName: 'LongGoalNameWithoutSpaces1234567890123456789',
  }));
  old.pet.name = 'WWWWWWWWWWWWWWWW';
  await scenario('pause', 390, 844, fixture('cat', dateKey(base)), async ({ p, hit, read, shot }) => {
    const jump = (sec) => p.clock.setFixedTime(new Date(+base + sec * 1000));
    await hit('[data-check]');
    await p.fill('.task-input', 'Fix navigation');
    await hit('[data-min="25"]');
    await jump(422);
    await hit('[data-act=pausefocus]');
    await jump(3622);
    await p.reload();
    assert.match(await read('.saved-focus'), /17:58/);
    assert.match(await read('.saved-focus'), /Fix navigation/);
    assert.equal(await read('.count'), '0/6');
    await shot('paused');
    await hit('.saved-focus [data-resume]');
    assert.equal(await read('#focus-time'), '17:58');
    await jump(3682);
    await hit('[data-act=pausefocus]');
    await hit('.dock nav [data-act=collapse]');
    assert.match(await read('.goal-time'), /8 min 2 sec today/);
    await hit('[data-resume]');
    assert.equal(await read('#focus-time'), '16:58');
    await jump(4700);
    await p.waitForSelector('.count:text("1/6")');
    await hit('[data-check]');
    await hit('[data-min="25"]');
    await jump(5120);
    await hit('[data-act=endfocus]');
    assert.match(await read('.saved-focus'), /7 min added/);
    await hit('[data-bond=Album]');
    await hit('.focus-history summary');
    assert.match(await read('.focus-history'), /Today · 32 min/);
    assert.match(await read('.focus-history'), /7 min · Ended early/);
    assert.match(await read('.focus-history'), /Fix navigation · 25 min · Finished/);
  });
  await scenario('workshop', 390, 844, fixture('cat', dateKey(base)), async ({ p, hit, read, fit, shot }) => {
    assert.equal(await p.locator('.dock [data-act=build]').count(), 0);
    await hit('[data-start]');
    await hit('[data-pick]');
    await p.fill('.task-input', 'Navigation test');
    await hit('.timer-options summary');
    await p.fill('.timer-options input', '12');
    await shot('timer');
    await hit('[data-plans]');
    await fit('.panel.build', 'blueprints');
    await shot('plans');
    const panel = p.locator('.panel.build');
    const scroll = await panel.evaluate((el) => el.scrollTop);
    for (const [id, label] of [
      ['chair', 'Waterwheel'],
      ['desk', 'Workshop'],
      ['chair', 'Waterwheel'],
    ]) {
      await hit('[data-b=plan][data-arg="' + id + '"]');
      assert.equal(await panel.isVisible(), true);
      assert.equal(await panel.evaluate((el) => el.scrollTop), scroll);
      assert.equal(await read('.plot-preview'), 'Preview · ' + label);
      assert.equal(await p.locator('.plans [aria-pressed=true] b').innerText(), label);
    }
    await shot('waterwheel');
    await hit('[data-b=done]');
    await p.waitForSelector('.plot-preview', { state: 'hidden' });
    await p.waitForSelector('.goal-sheet [data-project=desk]');
    assert.equal(await p.inputValue('.task-input'), 'Navigation test');
    assert.equal(await p.inputValue('.timer-options input'), '12');
    await hit('[data-plans]');
    await hit('[data-b=plan][data-arg=chair]');
    await hit('[data-b=confirm]');
    await p.waitForSelector('.goal-sheet [data-project=chair]');
    assert.equal(await p.inputValue('.task-input'), 'Navigation test');
    await p.fill('.task-input', '');
    await hit('[data-min="15"]');
    await p.clock.setFixedTime(new Date(+base + 6 * 60000));
    await p.waitForSelector('[data-project=chair][data-phase="1"]');
    await p.waitForSelector(
      '.village[data-sites="chair:4"][data-job="chair"][data-tool="lay"],.village[data-sites="chair:4"][data-job="chair"][data-tool="carry"]',
    );
    await hit('[data-act=endfocus]');
    await p.waitForSelector('.village[data-sites="chair:4"][data-job=""][data-tool=""]');
    await hit('[data-check]');
    await hit('[data-plans]');
    await p.waitForSelector('.picker');
    await hit('[data-b=plan][data-arg="desk"]');
    await hit('[data-b=confirm]');
    await hit('[data-min="60"]');
    await p.clock.setFixedTime(new Date(+base + 21 * 60000));
    await p.waitForSelector('[data-project=desk][data-phase="2"]');
    await p.waitForSelector('.village[data-sites*="chair:4"][data-sites*="desk:6"][data-job="desk"]');
    await p.waitForTimeout(6500);
    await shot('frame');
    await p.reload();
    await p.waitForSelector('[data-project=desk][data-phase="2"]');
    await p.waitForSelector('.village[data-sites*="chair:4"][data-sites*="desk:6"][data-job="desk"]');
    await p.clock.setFixedTime(new Date(+base + 36 * 60000));
    await p.waitForSelector('[data-project=desk][data-phase="4"]');
    await p.clock.setFixedTime(new Date(+base + 52 * 60000));
    await p.waitForSelector('[data-project=chair]');
    assert.match(await read('.work-progress'), /7 \/ 30/);
    await hit('[data-act=endfocus]');
    await p.reload();
    await hit('[data-bond=Album]');
    assert.match(await read('.memory-list'), /Workshop complete/);
    await p.waitForSelector('.build-photo,.snapshot');
    assert.equal(await p.locator('.memory').count(), 2);
    await hit('[data-dismiss]');
    await hit('[data-act=build]');
    await p.waitForSelector('.village[data-stage="Foundation"]');
    await shot('built');
    await hit('[data-b=tab][data-arg=colors]');
    await hit('.build details:last-child summary');
    for (const c of ['walnut', 'natural', 'walnut']) {
      if (!(await p.locator('details[open]').count())) await hit('details:last-child summary');
      await hit('[data-b=finish][data-arg="desk:' + c + '"]');
    }
    assert.match(await read('.coins'), /35/);
    await p.reload();
    await hit('[data-act=build]');
    await hit('[data-b=tab][data-arg=colors]');
    await hit('.build details:last-child summary');
    await p.waitForSelector('.on[data-arg="desk:walnut"]');
    assert.match(await read('.coins'), /35/);
  });
  if (!process.env.WORK_ONLY) {
    await scenario('small', 320, 568, old, async ({ p, hit, read, fit, shot }) => {
      await fit('.panel', 'HUD');
      await hit('[data-bond=Care]');
      await fit('.companion', 'care');
      await hit('[data-care=pet]');
      assert.match(await read('.companion'), /365 days together/);
      for (const w of ['leaf', 'star', 'crown', 'flower', 'none', 'star']) await hit('[data-wear=' + w + ']');
      await shot('care');
      await hit('[data-bond-tab=Garden]');
      await fit('.companion', 'garden');
      await hit('[data-bond-tab=Album]');
      assert.equal(await p.locator('.memory').count(), 12);
      await fit('.companion', 'album');
      await shot('album');
      assert.match(await read('.memory-list'), /Anniversary picnic/);
      for (let i = 0; i < 5; i++) await hit('[data-more]');
      assert.equal(await p.locator('.memory').count(), 67);
      await hit('[data-dismiss]');
      await p.reload();
      await hit('[data-bond=Care]');
      await p.waitForSelector('[data-wear=star][aria-pressed=true]');
      await p.setViewportSize({ width: 568, height: 320 });
      await hit('[data-bond-tab=Garden]');
      await hit('[data-dismiss]');
    });
    await scenario('return', 844, 390, fixture('dog', '2026-11-01'), async ({ p, hit, read, fit, shot }) => {
      assert.match(await read('.buddy-note'), /Welcome back/);
      await hit('[data-act=pet]');
      await hit('[data-care=feed]');
      const points = await read('.bond-scene');
      await hit('[data-care=feed]');
      assert.equal(await read('.bond-scene'), points);
      await hit('[data-dismiss]');
      check(!(await read('.buddy-note')).includes('Welcome back'), 'Buddy still misses you after care');
      await hit('[data-check]');
      await hit('[data-min="60"]');
      await fit('.panel.focus', 'focus');
      for (const [width, height] of [
        [568, 320],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height });

        const panel = await p.locator('.panel.focus').boundingBox();
        const end = await p.locator('[data-act=endfocus]').boundingBox();
        check(panel.y >= 0, 'Panel covers controls at ' + width);
        check(end.y + end.height <= panel.y + panel.height, 'Timer control clipped at ' + width);
        await shot('focus-' + width);
      }
      for (const [minute, stage] of [
        [0, 0],
        [5, 1],
        [15, 2],
        [25, 3],
        [45, 4],
      ]) {
        await p.clock.setFixedTime(new Date(+base + 60000 * minute));
        await p.waitForSelector('.focus-seed[data-stage="' + stage + '"]');
      }
      await hit('[data-act=endfocus]');
      await hit('[data-bond=Garden]');
      assert.match(await read('.companion'), /45 min together · 0 focus/);
    });
    await scenario('trips', 1024, 768, fixture('cat', dateKey(base)), async ({ p, hit, read, fit, shot }) => {
      let t = +base;
      for (const [i, minutes] of [15, 25, 45, 60, 15, 25].entries()) {
        await hit('[data-check]');
        await hit('[data-min="' + minutes + '"]');
        await p.waitForSelector('#focus-time');
        t += minutes * 60000;
        await p.clock.setFixedTime(new Date(t));
        if (i === 1) await p.reload();
        await p.waitForSelector('.count:text("1/6")');
        const phase = ['Campsite', 'Campsite', 'Timber frame', 'Timber frame', 'Timber frame', 'Finished home'][i];
        await p.waitForSelector('.village[data-stage="' + phase + '"]');
        if (i === 2 || i === 5) await shot('stage-' + i);
        assert.match(await read('.count'), /1\/6/);
      }
      await p.reload();
      await hit('[data-bond=Garden]');
      assert.match(await read('.companion'), /185 min together · 6 focus/);
      assert.match(await read('.companion'), /Adventures · 6\/6/);
      await hit('[data-dismiss]');
      await hit('[data-bond=Care]');
      await hit('[data-wear=crown]');
      await hit('[data-bond-tab=Album]');
      assert.equal(await p.locator('.memory').count(), 12);
      await hit('[data-more]');
      assert.equal(await p.locator('.memory').count(), 13);
      await shot('album');
      await hit('[data-dismiss]');
      await hit('[data-act=build]');
      await hit('[data-b=tab][data-arg=rooms]');
      for (const item of ['parkBench', 'fountain']) {
        const sel = '[data-b=take][data-arg=' + item + ']';
        assert.match(await read(sel), /×1/);
        await hit(sel);
        await p.waitForSelector('[data-b=store]');
      }
      await hit('[data-b=done]');
      await p.reload();
      await hit('[data-act=build]');
      await hit('[data-b=tab][data-arg=rooms]');
      assert.equal(await p.locator('[data-b=take]:is([data-arg=parkBench],[data-arg=fountain])').count(), 0);
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
