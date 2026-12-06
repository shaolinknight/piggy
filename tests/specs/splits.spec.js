// 2.65: splitting a bill with any number of people. What you paid counts in full until people pay you back; each
// payback brings it down (Activity shows that, with the total under it). The sheet gets what's come back so far in
// "owed back" and the split in the note. Older owed entries keep working as before.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;
var SHOT = process.env.SHOTS || '';

function rows(mock, v) { var out = []; Object.keys(mock.sheet.logs).forEach(function (k) { mock.sheet.logs[k].forEach(function (e) { if (e.v === v) out.push(e); }); }); return out; }
function tx(app, v) { return app.S(function () { return window.__runway.S.tx.filter(function (t) { return t.v === 'Team Dinner'; }).map(function (t) { return { a: t.a, ow: t.ow, n: t.n, pb: t.pb }; })[0]; }); }
async function newSplit(page, people, back) {
  await page.tap('#fab');
  await page.fill('#f_a', '120'); await page.fill('#f_v', 'Team Dinner');
  await page.tap('#f_quick button[data-v="restaurants"]');
  await page.tap('#f_owon');
  await expect(page.locator('#f_ow')).toHaveValue('60.00');                     // two people: half each
  for (var i = 2; i < people; i++) await page.locator('#f_owbox [data-act="fowp"][data-v="1"]').tap();
  for (var j = 0; j < back; j++) await page.locator('#f_owbox [data-act="fowk"][data-v="1"]').tap();
}

test('split 4 ways, 1 paid back: it counts $90 of $120 and the sheet knows', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await newSplit(page, 4, 1);
  await expect(page.locator('#f_owpn')).toHaveText('4');
  await expect(page.locator('#f_ow')).toHaveValue('90.00');
  await expect(page.locator('#f_owhint')).toContainText('Each person: $30.00');
  await expect(page.locator('#f_owhint')).toContainText('Counts as $90.00');
  if (SHOT) { await page.locator('#f_owf').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: SHOT + 'split-form.png' }); }
  await page.tap('#f_save');
  await expect.poll(function () { return tx(app); }).toMatchObject({ a: 120, ow: 30, n: '$90.00 owed by 3' });
  await expect.poll(function () { return rows(mock, 'Team Dinner').map(function (e) { return e.ow + '|' + e.n; }).join(); }).toBe('30|$90.00 owed by 3');
  await page.tap('.tab[data-v="activity"]');
  var row = page.locator('#view button.tx', { hasText: 'Team Dinner' }).first();
  await expect(row.locator('.amt')).toContainText('$90.00');
  await expect(row.locator('.amtof')).toHaveText('of $120.00');
  await expect(row).toContainText('1 of 3 paid back');
  await expect(row).not.toContainText('owed by');                                // the note tail stays out of sight
  if (SHOT) { await page.waitForTimeout(7500); await row.scrollIntoViewIfNeeded(); await row.screenshot({ path: SHOT + 'split-row.png' }); }
});

test('paybacks one at a time, then everyone, from Owed to you', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await newSplit(page, 4, 0);
  await page.tap('#f_save');
  await expect.poll(function () { return tx(app).then(function (t) { return t && t.ow; }); }).toBe(0);    // nobody's paid back: counts $120
  await page.evaluate(function () { window.__runway.openSheet('owed'); });
  var item = page.locator('#sheet .owitem', { hasText: 'Team Dinner' });
  await expect(item).toContainText('$90.00 left');
  await expect(item).toContainText('0 of 3 paid back');
  if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: SHOT + 'owed-sheet.png' }); }
  await item.locator('[data-act="owone"]').tap();
  await expect(page.locator('#sheet .owitem', { hasText: 'Team Dinner' })).toContainText('$60.00 left');
  expect((await tx(app)).ow).toBe(30);
  await page.locator('#sheet .owitem', { hasText: 'Team Dinner' }).locator('[data-act="owpaid"]').tap();
  await expect(page.locator('#sheet .owitem.done', { hasText: 'Team Dinner' })).toContainText('all 3 paid back');
  expect((await tx(app)).ow).toBe(90);                                            // counts $30, your part
  await page.tap('#toastBtn');                                                    // Undo: back to one paid back
  await expect.poll(function () { return tx(app).then(function (t) { return t.ow; }); }).toBe(30);
});

test('seven people', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await newSplit(page, 7, 0);
  await expect(page.locator('#f_owpn')).toHaveText('7');
  await expect(page.locator('#f_ow')).toHaveValue('102.86');
  await expect(page.locator('#f_owhint')).toContainText('Each person: $17.14');
  for (var i = 0; i < 6; i++) await page.locator('#f_owbox [data-act="fowk"][data-v="1"]').tap();
  await expect(page.locator('#f_owbox [data-act="fowk"][data-v="1"]')).toBeDisabled();   // can't go past everyone
  await page.tap('#f_save');
  await expect.poll(function () { return tx(app).then(function (t) { return t && t.n; }); }).toBe('$102.86 owed by 6');
});

test('more than the purchase is refused', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await newSplit(page, 2, 0);
  await page.fill('#f_ow', '200');
  await page.tap('#f_save');
  await expect(page.locator('#f_err')).toContainText('can’t be more than the purchase');
});

test('an owed entry from before 2.65 still shows and can be marked paid back', async function ({ page, app }) {
  var old = { id: 'Lold', k: 'e', y: 2026, m: 10, d: '2026-11-10', v: 'Old Concert', c: 'entertainment', a: 120, n: '', ow: 40, pb: '' };
  await app.boot({ state: { v: 1, demo: false, tx: [old], outbox: [], welcomed: true, toured: true, hu: 2026 * 12 + 10, cfg: { url: '', pass: '' } } });   // on this phone only: the entry stays as saved
  var counted = await app.S(function () { return window.__runway.monthStats(2026 * 12 + 10).cat.entertainment; });
  await page.tap('.tab[data-v="activity"]');
  var row = page.locator('#view button.tx', { hasText: 'Old Concert' }).first();
  await expect(row.locator('.amt')).toContainText('$80.00');
  await expect(row).toContainText('$40.00 owed');
  await page.evaluate(function () { window.__runway.closeSheet(); window.__runway.openSheet('owed'); });
  await page.locator('#sheet .owitem', { hasText: 'Old Concert' }).locator('[data-act="owpaid"]').tap();
  var after = await app.S(function () { var t = window.__runway.S.tx.filter(function (x) { return x.v === 'Old Concert'; })[0]; return { ow: t.ow, pb: !!t.pb, n: t.n }; });
  expect(after).toEqual({ ow: 40, pb: true, n: '' });                             // same meaning as before
  expect(counted).toBeGreaterThan(0);
});

test('Refund is a switch and still makes the amount negative', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await page.tap('#fab');
  await page.fill('#f_a', '25'); await page.fill('#f_v', 'Returned Shoes');
  await page.tap('#f_quick button[data-v="shopping"]');
  await page.tap('#f_refund');
  await expect(page.locator('#f_refund')).toHaveAttribute('aria-checked', 'true');
  await page.tap('#f_save');
  await expect.poll(function () { return app.S(function () { var t = window.__runway.S.tx.filter(function (x) { return x.v === 'Returned Shoes'; })[0]; return t && t.a; }); }).toBe(-25);
});
