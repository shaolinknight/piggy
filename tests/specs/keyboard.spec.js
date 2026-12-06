// 2.66: the New entry popup fits above the keyboard, and takes its full height again once the keyboard goes down,
// even when the iPhone leaves the box focused. A stand-in for the phone's visual viewport plays the keyboard.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

function fakeKeyboard() {
  var vv = new EventTarget();          // (sizes read when asked: at this point the page has none yet)
  Object.defineProperties(vv, { width: { get: function () { return innerWidth; } }, height: { get: function () { return vv._h || innerHeight; } },
    offsetTop: { get: function () { return 0; } }, offsetLeft: { get: function () { return 0; } }, scale: { get: function () { return 1; } } });
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: function () { return vv; } });
  window.__kb = function (up) { vv._h = up ? innerHeight - 336 : 0; vv.dispatchEvent(new Event('resize')); };
}
async function sheetH(page) { return page.evaluate(function () { var sh = document.getElementById('sheet'); return { kb: sh.classList.contains('kb'), h: Math.round(sh.getBoundingClientRect().height) }; }); }

test('the keyboard goes down with the box still focused: the popup grows back', async function ({ page, app }) {
  await page.addInitScript(fakeKeyboard);
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('#fab');
  await expect(page.locator('#sheet #txform')).toBeVisible();
  await page.waitForTimeout(500);
  var full = await sheetH(page);
  await page.locator('#f_v').focus();
  await page.evaluate(function () { window.__kb(true); });
  await page.waitForTimeout(800);
  var up = await sheetH(page);
  expect(up.kb).toBe(true);
  expect(up.h).toBeLessThan(full.h);
  await page.evaluate(function () { window.__kb(false); });                     // keyboard away, box still focused
  expect(await page.evaluate(function () { return document.activeElement.id; })).toBe('f_v');
  await page.waitForTimeout(800);
  var down = await sheetH(page);
  expect(down.kb).toBe(false);
  expect(down.h).toBeGreaterThanOrEqual(full.h - 2);
});

test('moving between boxes while the keyboard is up keeps the layout', async function ({ page, app }) {
  await page.addInitScript(fakeKeyboard);
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('#fab');
  await page.waitForTimeout(500);
  await page.locator('#f_v').focus();
  await page.evaluate(function () { window.__kb(true); });
  await page.waitForTimeout(800);
  await page.locator('#f_a').focus();
  await page.evaluate(function () { window.__kb(true); });                      // the keyboard stays up
  await page.waitForTimeout(800);
  expect((await sheetH(page)).kb).toBe(true);
});
