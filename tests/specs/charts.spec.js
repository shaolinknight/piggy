// 2.62: tapping a bar shows that bar's month (or day) on the line above the chart, in popups too, without changing
// the month you're looking at; and a bill checked off goes away inside its card instead of sliding past its edge.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

async function readout(page, id) { return (await page.locator('#ro_' + id).textContent()).trim(); }

test('a category’s chart: the tapped month shows above the bars, the month you’re on stays', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  var title = await page.locator('#topTitle h1').textContent();
  await page.locator('#view [data-act="mgrp"]').first().tap();
  await page.locator('#view .mgroup.open [data-act="cat"]').first().tap();
  await expect(page.locator('#sheet #ro_cat')).toContainText('November 2026');
  await page.locator('#sheet [data-chart="cat"][data-v="8"]').tap();                   // three months back: August
  await expect(page.locator('#sheet #ro_cat')).toContainText('August 2026');
  await expect(page.locator('#sheet [data-chart="cat"][data-v="8"]')).toHaveClass(/\bsel\b/);
  expect(await page.evaluate(function () { return window.__runway.UI.ym; })).toBe(2026 * 12 + 10);
  await expect(page.locator('#sheet .kpis')).toContainText('Nov 2026');               // the popup still shows November
  await page.evaluate(function () { window.__runway.closeSheet(); });
  await expect(page.locator('#topTitle h1')).toHaveText(title);
});

test('charts in All insights follow the bar you tap', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="trends"]');
  await page.locator('#view [data-act="allins"]').first().tap();
  var charts = await page.evaluate(function () { return Array.from(document.querySelectorAll('#sheet .readout')).map(function (r) { return r.id.slice(3); }); });
  expect(charts.length).toBeGreaterThan(0);
  for (var i = 0; i < charts.length; i++) {
    var id = charts[i], cols = page.locator('#sheet [data-chart="' + id + '"]');
    var n = await cols.count(), was = await readout(page, id), pickIdx = -1;
    for (var j = 0; j < n && pickIdx < 0; j++) if (!/\bsel\b/.test(await cols.nth(j).getAttribute('class'))) pickIdx = j;
    await cols.nth(pickIdx).tap();
    await expect(page.locator('#sheet [data-chart="' + id + '"]').nth(pickIdx)).toHaveClass(/\bsel\b/);
    await expect.poll(function () { return readout(page, id); }, { message: id }).not.toBe(was);
  }
});

test('a checked-off bill fades where it is, inside its card', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.evaluate(function () { window.__runway.openSheet('bills', {}); });
  var btn = page.locator('#sheet .brow [data-act="billpaid"]').first();
  await expect(btn).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(function () {
    var row = document.querySelector('#sheet .brow'), card = row.closest('.card'), cr = card.getBoundingClientRect(), r0 = row.getBoundingClientRect();
    window.__out = 0; window.__shift = 0;
    var end = performance.now() + 900;
    (function tick() {
      var r = row.getBoundingClientRect();
      if (row.isConnected) { window.__out = Math.max(window.__out, r.right - cr.right, cr.left - r.left); window.__shift = Math.max(window.__shift, Math.abs(r.left + r.width / 2 - (r0.left + r0.width / 2))); }
      if (performance.now() < end) requestAnimationFrame(tick);
    })();
  });
  await btn.tap();
  await page.waitForTimeout(1000);
  var m = await page.evaluate(function () { return { out: window.__out, shift: window.__shift }; });
  expect(m.out).toBeLessThanOrEqual(0.5);                                       // never past the card's edges
  expect(m.shift).toBeLessThanOrEqual(0.5);                                     // and no sideways travel
});
