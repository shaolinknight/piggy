// 2.72: opening the app draws its icon (outline, then fill) (instead of a blank screen), then the cards rise into place one
// after another with their bars growing; a tab change does the cascade too. Not again when Piggy reloads itself.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

test('opening: the icon pops in, then fades and the cards rise in', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
  var sp = page.locator('#splash');
  await expect(sp).toHaveClass(/\bgo\b/);
  // the icon draws itself: its shapes are traced (a dash that runs to 0), then filled
  expect(await page.locator('#splashIco svg .dr').count()).toBeGreaterThan(3);
  // at least .99: on a busy machine WebKit can leave the last frame a hair short of 1, which still reads as filled
  await expect.poll(function () { return page.locator('#splashIco svg .df').first().evaluate(function (e) { return +getComputedStyle(e).fillOpacity; }); }).toBeGreaterThanOrEqual(0.99);
  await expect(page.locator('#splashName')).toHaveText('Piggy');
  await expect(page.locator('#view.enter .card[data-ci]').first()).toBeAttached();
  await expect(sp).toHaveCount(0);
  await expect(page.locator('#view.enter')).toHaveCount(0, { timeout: 3000 });
  // a reload in the same session (an update) goes straight to the app
  await page.reload();
  await page.waitForFunction(function () { return window.__runway && window.__runway.S; });
  await expect(page.locator('#splash')).toHaveCount(0);
});

test('a tap on the opening icon goes straight in, and the tap doesn’t land on the app below', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
  await expect(page.locator('#splash')).toHaveClass(/\bgo\b/);
  // tap where Settings sits: the opening screen must take the whole tap, so no popup opens
  var gear = await page.locator('[data-act="settings"]').first().boundingBox();
  var t0 = await page.evaluate(function () { return performance.now(); });
  await page.touchscreen.tap(gear.x + gear.width / 2, gear.y + gear.height / 2);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 1000 });
  var t1 = await page.evaluate(function () { return performance.now(); });
  expect(t1 - t0, 'gone well before the 1.35 s drawing would end').toBeLessThan(900);
  await page.waitForTimeout(300);
  await expect(page.locator('body.locked')).toHaveCount(0);
});

test('a tab change: the cards cascade and chart columns grow, then everything is at rest', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="trends"]');
  await expect(page.locator('#view.enter .card[data-ci]').first()).toBeAttached();
  var n = await page.locator('#view .card[data-ci]').count();
  expect(n).toBeGreaterThan(1);
  expect(n).toBeLessThanOrEqual(10);
  await expect(page.locator('#view [data-ci]')).toHaveCount(0, { timeout: 3000 });
  var op = await page.locator('#view .card').first().evaluate(function (e) { return getComputedStyle(e).opacity; });
  expect(op).toBe('1');
});

test.describe('reduced motion', function () {
  test.use({ reducedMotion: 'reduce' });
  test('the icon only fades, and quickly', async function ({ page, app }) {
    await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 1500 });
  });
});
