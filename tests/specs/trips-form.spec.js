// 2.70: a trip made from a new entry ("+ New trip" under Trip) is kept however you finish: the Create button, the
// keyboard's return key, or tapping Save straight away. Return and Save used to save the entry and drop the trip.
// The entry is marked with its trip in Activity.
// 2.71: a trip made that way gets its own popup once the entry is saved (one after another if there are several),
// for its real dates, budget and colour; the colour shows on the entry in Activity.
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
async function skipSetup(page, name) {
  await expect(page.locator('#sheet h2')).toHaveText('Set up ' + name);
  await page.tap('#sheet [data-act="tripsetupskip"]');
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
  await skipSetup(page, 'Moab');
  await expect(page.locator('#sheet')).not.toHaveClass(/\bon\b/);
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
  await skipSetup(page, 'Zion');
  await check(page, app, mock, 'Zion');
});

test('Save straight after typing a trip name keeps the trip', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Bryce');
  await page.tap('#f_save');
  await skipSetup(page, 'Bryce');
  await check(page, app, mock, 'Bryce');
});

test('after saving, the new trip pops up to set its dates and colour; the colour shows in Activity', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Lisbon');
  await page.tap('#f_save');
  await expect(page.locator('#sheet h2')).toHaveText('Set up Lisbon');
  await page.fill('#tp_start', '2027-03-10');
  await page.fill('#tp_end', '2027-03-17');
  await page.tap('#sheet .tcol[data-v="pink"]');
  await expect(page.locator('#sheet .tcol[data-v="pink"]')).toHaveAttribute('aria-pressed', 'true');
  await page.tap('#tp_save');
  await expect(page.locator('#sheet')).not.toHaveClass(/\bon\b/);
  var t = await app.S(function () { var x = window.__runway.S.trips.filter(function (y) { return y.name === 'Lisbon'; })[0]; return x && [x.start, x.end]; });
  expect(t).toEqual(['2027-03-10', '2027-03-17']);
  expect(await app.S(function () { return window.__runway.S.tripCol.lisbon; })).toBe('pink');
  await page.evaluate(function () { return window.__runway.sync(); });
  await expect.poll(function () { return mock.sheet.prefs && mock.sheet.prefs.tc && mock.sheet.prefs.tc.lisbon; }).toBe('pink');
  await page.tap('.tab[data-v="activity"]');
  var badge = page.locator('#view .tx', { hasText: 'Gas Stop' }).first().locator('.tbadge');
  await expect(badge).toContainText('Lisbon');
  expect(await badge.evaluate(function (el) { return getComputedStyle(el).getPropertyValue('--tc').trim(); })).toBe('#d9437a');
});

test('two new trips from "Save & add another" pop up one after the other', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Austin');
  await page.tap('#f_saveadd');
  await expect(page.locator('#sheet #txform')).toBeVisible();
  await page.fill('#f_a', '18');
  await page.fill('#f_v', 'Taxi');
  await page.tap('#f_quick button[data-v="groceries"]');
  if (!(await page.locator('#f_trips').isVisible())) await page.tap('#f_moreb');
  await page.locator('#f_trips [data-act="ftripnew"]').tap();
  await page.fill('#f_tripname', 'Denver');
  await page.tap('#f_save');
  await skipSetup(page, 'Austin');
  await expect(page.locator('#sheet h2')).toHaveText('Set up Denver');
  await page.tap('#tp_save');
  await expect(page.locator('#sheet')).not.toHaveClass(/\bon\b/);
  // each got its own colour without picking
  var cols = await app.S(function () { var c = window.__runway.S.tripCol; return [c.austin, c.denver]; });
  expect(cols[0]).toBeTruthy(); expect(cols[1]).toBeTruthy(); expect(cols[0]).not.toBe(cols[1]);
});

test('a trip\u2019s colour can be changed from Plan \u2192 Trips', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await startTrip(page, 'Kauai');
  await page.tap('#f_save');
  await skipSetup(page, 'Kauai');
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="trips"]').first().tap();
  await page.locator('#p_trips .tripcard', { hasText: 'Kauai' }).first().tap();
  await page.tap('#sheet [data-act="tripedit"][data-v="Kauai"]');
  await page.tap('#sheet .tcol[data-v="teal"]');
  await page.tap('#tp_save');
  await expect(page.locator('#sheet h2')).toContainText('Kauai');
  expect(await app.S(function () { return window.__runway.S.tripCol.kauai; })).toBe('teal');
  expect(await page.locator('#p_trips .tripcard', { hasText: 'Kauai' }).locator('.tdot').evaluate(function (el) { return getComputedStyle(el).backgroundColor; })).toBe('rgb(19, 156, 146)');
});
