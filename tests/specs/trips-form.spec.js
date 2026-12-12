// 2.70: a trip made from a new entry ("+ New trip" under Trip) is kept however you finish: the Create button, the
// keyboard's return key, or tapping Save straight away. Return and Save used to save the entry and drop the trip.
// The entry is marked with its trip in Activity.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

async function startTrip(page, name) {
  await page.tap('#fab');
  await expect(page.locator('#sheet #txform')).toBeVisible();
  await page.fill('#f_a', '42');
  await page.fill('#f_v', 'Gas Stop');
  await page.tap('#f_quick button[data-v="groceries"]');
  if (!(await page.locator('#f_trips').isVisible())) await page.tap('#f_moreb');
  await page.locator('#f_trips [data-act="ftripnew"]').tap();
  await page.fill('#f_tripname', name);
}
async function check(page, app, mock, name) {
  await expect.poll(function () { return app.S(function () { var t = window.__runway.S.tx.filter(function (x) { return x.v === 'Gas Stop'; })[0]; return t && t.tr; }); }).toBe(name);
  expect(await app.S(function () { return (window.__runway.S.trips || []).map(function (x) { return x.name; }); })).toContain(name);
  await page.evaluate(function () { return window.__runway.sync(); });
  await expect.poll(function () { return (mock.sheet.trips || []).some(function (t) { return JSON.stringify(t).indexOf(name) >= 0; }); }).toBe(true);
}

test('Create, then Save: the trip is made and the entry is in it, marked in Activity', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Moab');
  await page.locator('#f_tripnew [data-act="ftripcreate"]').tap();
  await page.tap('#f_save');
  await check(page, app, mock, 'Moab');
  await page.tap('.tab[data-v="activity"]');
  await expect(page.locator('#view .tx', { hasText: 'Gas Stop' }).first().locator('.tbadge')).toContainText('Moab');
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="trips"]').first().tap();
  await expect(page.locator('#p_trips')).toContainText('Moab');
});

test('the return key on the trip name makes the trip (it used to save without it)', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Zion');
  await page.press('#f_tripname', 'Enter');
  await expect(page.locator('#f_trips .chip.on')).toContainText('Zion');
  await page.tap('#f_save');
  await check(page, app, mock, 'Zion');
});

test('Save straight after typing a trip name keeps the trip', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Bryce');
  await page.tap('#f_save');
  await check(page, app, mock, 'Bryce');
});
