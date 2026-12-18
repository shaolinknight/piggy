// 2.78: the opening is a coin drop. A screen in the season's colour (from today's date), the piggy walks in, a coin
// drops into its slot, a circle spreads from the slot to show the app, and the cards rise in. The first open of the
// day plays all of it; later opens that day get a quick version. Tap to skip. Settings can make it every time or off.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;
var SEASONS = { winter: '2026-12-12T10:00:00', spring: '2026-04-10T10:00:00', summer: '2026-07-04T10:00:00', autumn: '2026-10-18T10:00:00' };

test('the first open of the day: the piggy walks in, a coin drops, the app shows, the cards rise in', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
  var sp = page.locator('#splash');
  await expect(sp).toHaveClass(/\bfull\b/);
  await expect(sp.locator('.spwalk svg .spleg')).toHaveCount(4);
  await expect(sp.locator('.spcoin')).toBeAttached();
  await expect(sp.locator('.spname')).toHaveText('Piggy');
  await expect(sp.locator('.spreveal')).toBeAttached();
  await expect(page.locator('#view.enter .card[data-ci]').first()).toBeAttached({ timeout: 4000 });
  await expect(sp).toHaveCount(0);
  await expect(page.locator('#view.enter')).toHaveCount(0, { timeout: 3000 });
  // a reload in the same session (an update) goes straight to the app
  await page.reload();
  await page.waitForFunction(function () { return window.__runway && window.__runway.S; });
  await expect(page.locator('#splash')).toHaveCount(0);
});

Object.keys(SEASONS).forEach(function (se) {
  test('the colours and what falls follow the date: ' + se, async function ({ page, app }) {
    await app.boot({ state: boot.connectedState(), today: SEASONS[se], flags: { __noSplash: false, __splashHold: true } });
    var sp = page.locator('#splash');
    await expect(sp).toHaveClass(new RegExp('sp-' + se));
    expect(await sp.locator('.spp').count()).toBeGreaterThan(8);
    var bg = await sp.evaluate(function (e) { return getComputedStyle(e.querySelector('.spbg')).backgroundColor; });
    expect(bg).not.toBe('rgba(0, 0, 0, 0)');
    // the same screen whichever background you picked: this one has a city picked
  });
});

test('whatever background is picked, the season still comes from the date', async function ({ page, app }) {
  var st = boot.connectedState(); st.cfg.bg = 'nyc';
  await app.boot({ state: st, today: SEASONS.winter, flags: { __noSplash: false, __splashHold: true } });
  await expect(page.locator('#splash')).toHaveClass(/sp-winter/);
});

test('later opens the same day are quick, and Every time and Off in Settings are honoured', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
  await expect(page.locator('#splash')).toHaveClass(/\bfull\b/);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 4000 });
  var reopen = async function () {
    await page.evaluate(function () { sessionStorage.removeItem('piggy.opened'); });
    await page.reload();
    await page.waitForFunction(function () { return window.__runway && window.__runway.S; });
  };
  await reopen();
  await expect(page.locator('#splash')).toHaveClass(/\bquick\b/);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 3000 });
  await page.evaluate(function () { var R = window.__runway; R.S.cfg.splash = 'always'; R.save(); });
  await reopen();
  await expect(page.locator('#splash')).toHaveClass(/\bfull\b/);
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 4000 });
  await page.evaluate(function () { var R = window.__runway; R.S.cfg.splash = 'off'; R.save(); });
  await reopen();
  await expect(page.locator('#splash')).toHaveCount(0);
});

test('Settings → This phone → Opening animation changes the choice', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('[data-act="settings"]');
  await page.locator('#sheet summary', { hasText: /This phone|This device/ }).tap();
  await page.locator('#sheet [data-act="splashmode"][data-v="off"]').tap();
  expect(await app.S(function () { return window.__runway.S.cfg.splash; })).toBe('off');
  await expect(page.locator('#sheet [data-act="splashmode"][data-v="off"]')).toHaveAttribute('aria-pressed', 'true');
});

test('the coin slot is in the middle of the back, and the coin, the sparkles and the circle all aim at it', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false, __splashHold: true } });
  await page.waitForSelector('#splash .spstage');
  await page.evaluate(function () { document.getAnimations().forEach(function (a) { a.pause(); a.currentTime = 1230; }); });   // the coin has just landed
  var m = await page.evaluate(function () {
    function mid(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom }; }
    var body = mid(document.querySelector('#splash .spbody ellipse[rx="52"]')), slot = mid(document.querySelector('#splash .spbody rect[height="6"]')),
      coin = mid(document.querySelector('#splash .spcoin')), spark = mid(document.querySelector('#splash .spk')), rv = document.getElementById('spreveal');
    return { body: body.x, slot: slot.x, coin: coin.x, spark: spark.x, circle: parseFloat(rv.style.left), coinBottom: coin.bottom, slotTop: slot.top };
  });
  expect(Math.abs(m.slot - m.body)).toBeLessThan(1);       // the slot is at the middle of the body
  expect(Math.abs(m.coin - m.slot)).toBeLessThan(1);       // the coin lands in it
  expect(Math.abs(m.spark - m.slot)).toBeLessThan(2);      // the sparkles fly from it
  expect(Math.abs(m.circle - m.slot)).toBeLessThan(1);     // and the circle that shows the app starts there
  expect(Math.abs(m.coinBottom - m.slotTop)).toBeLessThan(2);
});

test('a tap skips it', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
  await expect(page.locator('#splash')).toHaveClass(/\bfull\b/);
  await page.waitForTimeout(300);
  await page.locator('#splash').dispatchEvent('pointerdown');
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 1000 });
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
  test('the piggy and its name just show, then it fades', async function ({ page, app }) {
    await app.boot({ state: boot.connectedState(), flags: { __noSplash: false } });
    await expect(page.locator('#splash')).toHaveClass(/\bred\b/);
    await expect(page.locator('#splash .spcoin')).toBeHidden();
    await expect(page.locator('#splash')).toHaveCount(0, { timeout: 2000 });
  });
});
