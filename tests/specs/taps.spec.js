// 2.69: taps go where the finger pressed. Settings slides up for about half a second; a tap on Appearance during the
// slide used to open Categories, which had moved under the finger by the time it lifted. And a store suggestion is
// only ever a tap: holding it no longer hides the name.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

test('a tap while Settings is still sliding up opens the section that was pressed', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('header [data-act="settings"]');
  await page.waitForTimeout(800);
  var at = await page.evaluate(function () { var r = document.querySelector('#sheet details[data-sec="look"] > summary').getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // the popup moves up under the finger before it lifts, as it does while still sliding into place
  await page.evaluate(function () { var sh = document.getElementById('sheet'), r = document.querySelector('#sheet details[data-sec="look"]').getBoundingClientRect(); sh.style.transition = 'none'; sh.style.transform = 'translateY(-' + Math.round(r.height + 12) + 'px)'; });
  var under = await page.evaluate(function (p) { var e = document.elementFromPoint(p.x, p.y); var d = e && e.closest('details'); return d && d.getAttribute('data-sec'); }, at);
  expect(under).toBe('cats');
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(await page.evaluate(function () { return Array.from(document.querySelectorAll('#sheet details.set[open]')).map(function (d) { return d.getAttribute('data-sec'); }); })).toEqual(['look']);
});

test('holding a store suggestion just uses it; nothing is hidden', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('#fab');
  await expect(page.locator('#sheet #txform')).toBeVisible();
  await page.locator('#f_v').fill('t');
  var b = page.locator('#f_sugg button').first();
  await expect(b).toBeVisible();
  var name = await b.getAttribute('data-v');
  // a long press (pointer held most of a second) and then the tap the finger makes when it lifts
  await b.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(900);
  await b.dispatchEvent('pointerup', { pointerType: 'touch', isPrimary: true });
  await b.tap();
  await expect(page.locator('#f_v')).toHaveValue(name);
  expect(await app.S(function () { return Object.keys(window.__runway.S.hideV || {}).length; })).toBe(0);
  await expect(page.locator('#toast')).not.toContainText('won’t be suggested');
});

test('Name suggestions shows only when a name was hidden before, to bring it back', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('header [data-act="settings"]');
  await expect(page.locator('#sheet details[data-sec="sugg"]')).toHaveCount(0);
  await page.evaluate(function () { var R = window.__runway; R.closeSheet(); R.S.hideV = { 'e|starbucks': 1 }; R.save(); });
  await page.waitForTimeout(400);
  await page.tap('header [data-act="settings"]');
  await page.locator('#sheet details[data-sec="sugg"] > summary').tap();
  await page.locator('#sheet [data-act="unhidev"]').tap();
  expect(await app.S(function () { return Object.keys(window.__runway.S.hideV || {}).length; })).toBe(0);
});
