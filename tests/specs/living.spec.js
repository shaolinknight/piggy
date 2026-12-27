// 2.85: the cities and seasons move: a WebGL picture behind the page, and a window onto it above the cards on phones.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

function withPlace(cfg) { var s = boot.connectedState(); Object.assign(s.cfg, { bg: 'paris', glass: 'on', vista: 'big' }, cfg || {}); return s; }
async function open(app, mock, cfg, flags) {
  var c = Object.assign({ bg: 'paris', glass: 'on' }, cfg && cfg.bg ? { bg: cfg.bg } : {});
  mock.sheet.prefs = Object.assign({}, mock.sheet.prefs, { cfg: Object.assign({}, (mock.sheet.prefs || {}).cfg, c), at: Date.now() });
  await app.boot({ state: withPlace(cfg), flags: Object.assign({ __noLive: false }, flags) });
  await app.synced();
}
function running(page) { return page.waitForFunction(function () { var L = window.__runway.LIV; return !!L.E && !!L.E.st.a; }); }
function bg(page) { return page.evaluate(function () { return window.__runway.S.cfg.bg; }); }
// a swipe on the picture window (dx: how far, in pixels)
function swipe(page, sel, dx) {
  return page.evaluate(async function (a) {
    var el = document.querySelector(a.sel), y = el.getBoundingClientRect().top + 30;
    function ev(type, x) { var e = new Event(type, { bubbles: true, cancelable: true }); e.touches = type === 'touchend' ? [] : [{ clientX: x, clientY: y }]; el.dispatchEvent(e); }
    ev('touchstart', 200);
    for (var i = 1; i <= 6; i++) { ev('touchmove', 200 + a.dx * i / 6); await new Promise(function (r) { setTimeout(r, 16); }); }
    ev('touchend');
  }, { sel: sel, dx: dx });
}

test('a place comes alive over the still picture, and a swipe on it goes to the next one', async function ({ page, app, mock }) {
  await open(app, mock);
  await running(page);
  await expect(page.locator('#liv canvas.on')).toHaveCount(1);
  await expect(page.locator('#vista b')).toHaveText('Paris');
  var month = await page.locator('#topTitle').textContent();
  await swipe(page, '#vista', -20);                                                 // a nudge springs back
  expect(await bg(page)).toBe('paris');
  await swipe(page, '#vista', -140);
  expect(await bg(page)).toBe('sf');
  await expect(page.locator('#vista b')).toHaveText('San Francisco');
  await page.waitForFunction(function () { return window.__runway.LIV.E.st.a === 'sf'; });
  await swipe(page, '#vista', 140); await swipe(page, '#vista', 140); await swipe(page, '#vista', 140); await swipe(page, '#vista', 140);
  expect(await bg(page)).toBe('winter');                                            // round the end, and never lost when hurried
  await page.waitForFunction(function () { return window.__runway.LIV.E.st.a === 'winter' && !window.__runway.LIV.busy; });
  expect(await page.locator('#topTitle').textContent()).toBe(month);                // the month underneath hasn't moved
});

test('it moves only when it may: off, Reduce Motion, and no picture', async function ({ page, app, mock }) {
  await open(app, mock);
  await running(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#liv canvas')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await running(page);                                                              // and wakes by itself
  await page.evaluate(function () { var R = window.__runway; R.S.cfg.live = 'off'; R.applyTheme(); });
  await expect(page.locator('#liv canvas')).toHaveCount(0);
  await expect(page.locator('#vista')).toBeVisible();                               // the still picture keeps its window
  await page.evaluate(function () { var R = window.__runway; R.S.cfg.live = 'on'; R.S.cfg.bg = ''; R.applyTheme(); });
  await expect(page.locator('#vista')).toBeHidden();
  await page.waitForTimeout(500);
  await expect(page.locator('#liv canvas')).toHaveCount(0);
});

test('nothing sits above your numbers unless you ask for it', async function ({ page, app, mock }) {
  await open(app, mock, { vista: undefined });
  await running(page);
  await expect(page.locator('#vista')).toBeHidden();
  expect((await page.locator('#view .card').first().boundingBox()).y).toBeLessThan(140);
});

test('a slow phone gets a softer picture; Low Power Mode, where softer is no quicker, keeps it sharp', async function ({ page, app, mock }) {
  await open(app, mock, null, { __noLive: true });
  var r = await page.evaluate(function () {
    var L = window.__runway.LIV, out = [];
    function run(ms) { var i; for (i = 0; i < 90; i++) L.pace(ms(st.scale) / 1000, st); }
    var st = { scale: 1 };
    run(function (s) { return s === 1 ? 40 : 16; }); run(function (s) { return s === 1 ? 40 : 16; }); out.push(st.scale);
    st.scale = 1; L.cut = 0;
    run(function () { return 33; }); run(function () { return 33; }); run(function () { return 33; }); out.push(st.scale);
    return out;
  });
  expect(r).toEqual([.8, 1]);
});

test('it comes back after the phone takes its graphics memory', async function ({ page, app, mock }) {
  await open(app, mock);
  await running(page);
  await page.evaluate(function () { window.__runway.LIV.cv.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
  await expect(page.locator('#liv canvas')).toHaveCount(0);
  await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); });
  await running(page);
});

test('the settings: weather, the window’s size, tapping the name', async function ({ page, app, mock }) {
  await open(app, mock, { bg: 'winter' });
  await running(page);
  expect(await page.evaluate(function () { return window.__runway.LIV.kind; })).toBe(0);     // winter snows by itself
  await page.tap('#vista button');
  await expect(page.locator('#sheet [data-act="bg"][data-v="winter"]')).toHaveAttribute('aria-pressed', 'true');
  await page.tap('#sheet [data-act="wx"][data-v="rain"]');
  await expect.poll(function () { return page.evaluate(function () { return window.__runway.LIV.kind; }); }).toBe(3);
  var big = (await page.locator('#vista').boundingBox()).height;
  await page.tap('#sheet [data-act="vistasize"][data-v="small"]');
  expect((await page.locator('#vista').boundingBox()).height).toBeLessThan(big / 1.7);
  await page.tap('#sheet [data-act="vistasize"][data-v="off"]');
  await expect(page.locator('#vista')).toBeHidden();
  // this device's own: none of it goes to the sheet
  await page.evaluate(function () { return window.__runway.sync(); });
  var cfg = mock.sheet.prefs.cfg;
  expect([cfg.wx, cfg.vista, cfg.live]).toEqual([undefined, undefined, undefined]);
});

test('the lights follow your savings goals, and saving sends a wave', async function ({ page, app, mock }) {
  await open(app, mock);
  await running(page);
  var lit = await page.evaluate(function () {
    var R = window.__runway, out = [];
    [0, 500, 1000].forEach(function (b) { R.S.goals = [{ name: 'Trip', target: 1000, c: 'no such', base: b, by: 99999 }]; R.render(); out.push(R.LIV.s.lit.to); });
    return out;
  });
  expect(lit[0]).toBeCloseTo(.25); expect(lit[1]).toBeCloseTo(.625); expect(lit[2]).toBeCloseTo(1);
  function wave(v) { return page.evaluate(function (v) { var R = window.__runway; R.LIV.wave = 0; R.addTx(Object.assign({ k: 'e', y: 2026, m: 10, v: 5, a: 5, n: 'x', d: 1 }, v)); return R.LIV.wave > 0; }, v); }
  expect(await wave({ c: 'groceries' })).toBe(false);
  var save = await page.evaluate(function () { var c = window.__runway.monthStats, R = window.__runway; return (R.S.goals[0] && c) ? Object.keys(R.budgetTotals ? c(2026 * 12 + 10).cat : {}) : []; });
  var hit = false; for (var c of save) hit = (await wave({ c: c })) || hit;           // one of them is a savings category
  expect(hit).toBe(true);
});

test('the window stays clear of what matters: left to spend is on the first screen', async function ({ page, app, mock }) {
  await open(app, mock, null, { __noLive: true });
  for (var z of [[375, 667], [390, 844], [402, 874]]) {
    await page.setViewportSize({ width: z[0], height: z[1] });
    var r = await page.evaluate(function () { var b = document.querySelector('#view .big').getBoundingClientRect(); return { bottom: b.bottom, tabs: document.querySelector('.tabs').getBoundingClientRect().top, wide: document.documentElement.scrollWidth - innerWidth }; });
    expect(r.bottom).toBeLessThan(r.tabs);
    expect(r.wide).toBeLessThanOrEqual(0);
  }
});
