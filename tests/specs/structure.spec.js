// 2.61 "structure": bills have one home (Plan → Bills), Settings keeps how Piggy reaches you (Reminders, with email
// alerts inside) and how it behaves on this device (This phone, with Quick add), and Trends on a phone leads with its
// three most useful cards, the rest under More.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

test('Settings: no bills list; email alerts sit in Reminders, Quick add in This phone', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('header [data-act="settings"]');
  await expect(page.locator('#sheet [data-act="recur"]')).toHaveCount(0);
  await expect(page.locator('#sheet details[data-sec="notify"] details[data-sec="alerts"]')).toHaveCount(1);
  await page.locator('#sheet details[data-sec="device"] > summary').tap();
  var q = page.locator('#sheet details[data-sec="device"] #q_launch');
  await expect(q).toBeVisible();
  await q.tap();
  await expect(page.locator('#sheet details[data-sec="device"] > summary span')).toContainText('Quick add');
  expect(await app.S(function () { return window.__runway.S.cfg.launchAdd; })).toBe(true);
});

test('Bills (from Plan) leads to Reminders', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="plan"]');
  await page.locator('#view [data-act="recur"]').first().tap();
  await expect(page.locator('#sheet .shead h2')).toHaveText('Recurring bills');
  await page.locator('#rc_remind').tap();
  await expect(page.locator('#sheet details[data-sec="notify"]')).toHaveAttribute('open', '');
});

test('Trends on a phone: three cards, then More', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="trends"]');
  await expect(page.locator('#view .tmorebtn')).toBeVisible();
  var shown = await page.evaluate(function () {
    return Array.from(document.querySelectorAll('#view > section.card, #view > .card')).map(function (c) { var h = c.querySelector('h3, b'); return h ? h.textContent.trim() : ''; });
  });
  expect(shown.filter(function (t) { return t !== 'More'; }).length).toBe(3);
  expect(shown.join('|')).toMatch(/Where it went/);
  expect(shown.join('|')).toMatch(/Spending vs income/);
  await expect(page.locator('#view .cmpentry')).toHaveCount(0);
  await expect(page.locator('#view .calnav')).toHaveCount(0);
  await page.locator('#view .tmorebtn').tap();
  await expect(page.locator('#view .cmpentry')).toBeVisible();
  await expect(page.locator('#view .calnav')).toHaveCount(1);
});

test.describe('computer', function () {
  test.use({ viewport: { width: 1280, height: 800 }, screen: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  test('Trends on a computer still shows everything', async function ({ page, app }) {
    await app.boot({ state: boot.connectedState() });
    await app.synced();
    await page.click('.tab[data-v="trends"]');
    await expect(page.locator('#view .cmpentry')).toBeVisible();
    await expect(page.locator('#view .tmorebtn')).toHaveCount(0);
  });
});
