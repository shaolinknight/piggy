// 2.87: a budget changed for a month ahead has to reach the check-off list: new amounts, bills taken out, bills added.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;
var OUT = process.env.SHOTS, DEC = 2026 * 12 + 11, JAN = 2027 * 12;
function row(s, g, c, a, n) { return [s, g, c, a, 0, n || '']; }
// a bill as the sheet sends it: name, category, amount, day, auto, notes, row, every, unit, next due
function bill(n, c, a, day, every, unit, start) { return [n, c, a, day, false, '', 0, every || 1, unit || 'm', start || '']; }
async function open(app, mock, today, bmo, start) {
  mock.sheet.budget = mock.sheet.budget.filter(function (b) { return b[1] !== 'bills'; }).concat([
    row(2026 * 12, 'bills', 'car loan', 445), row(2026 * 12 + 9, 'bills', 'car loan', 430.5), row(JAN, 'bills', 'car loan', 390),
    row(2026 * 12, 'bills', 'music', 9.99), row(2026 * 12, 'bills', 'gym', 30),
    row(2026 * 12, 'bills', 'tv plan', 18), row(JAN, 'bills', 'tv plan', 0, 'removed'),
    row(2024 * 12, 'daily living', 'van bits', 0), row(JAN, 'daily living', 'van bits', 0, 'removed'),
    row(JAN, 'bills', 'new fund', 100)]);
  mock.sheet.recur = [bill('Lender', 'car loan', 430.5, 1, 1, 'm', start), bill('music', 'music', 9.99, 1), bill('Fitness Co', 'gym', 29.46, 1), bill('tv plan', 'tv plan', 18, 1),
    bill('van tax', 'van bits', 175, 4, 1, 'y', '2027-04-06')];
  var m = +today.slice(0, 4) * 12 + +today.slice(5, 7) - 1;
  mock.sheet.prefs = Object.assign({}, mock.sheet.prefs, { hu: m, bc: m, bmo: bmo, at: Date.now() });
  await app.boot({ state: boot.connectedState({ hu: m, bc: m, bmo: bmo }), today: today + 'T12:00:00', flags: { __noBillPrompt: false } });
  await app.synced();
}
// December's bills paid, so only January's are left to ask about; then open the check-off popup
async function askJanuary(page) {
  await page.evaluate(function () {
    var R = window.__runway; R.closeSheet();
    ['car loan', 'music', 'gym', 'tv plan'].forEach(function (c) { R.addTx({ k: 'e', y: 2026, m: 11, v: c, c: c, a: 20, n: '', d: '2026-12-01', tr: '' }); });
    R.render();
  });
  await page.waitForTimeout(390);
  await page.evaluate(function () { var b = document.createElement('button'); b.setAttribute('data-act', 'billsopen'); document.querySelector('#view').appendChild(b); b.click(); });
  await expect(page.locator('#sheet .brow').first()).toBeVisible();
  await page.waitForTimeout(450);
}
function brow(page, name) { return page.locator('#sheet .brow').filter({ hasText: name }); }
function rows(page) {
  return page.evaluate(function () { var o = {}; document.querySelectorAll('#sheet .brow').forEach(function (r) { o[r.querySelector('b').textContent] = r.querySelector('input').value; }); return o; });
}
var JANUARY = { Lender: '390', music: '9.99', 'Fitness Co': '29.46', 'new fund': '100' };

test('in the last days of December, January’s bills come from January’s budget', async function ({ page, app, mock }) {
  await open(app, mock, '2026-12-30', DEC);
  await askJanuary(page);
  expect(await rows(page)).toEqual(JANUARY);
  if (OUT) await page.screenshot({ path: OUT + '/bills-dec.png' });
  await expect(brow(page, 'new fund')).toContainText('in January’s budget · no due date yet');
  await expect(brow(page, 'new fund').locator('[data-act="catpaid"]')).toHaveCount(0);            // it isn't January yet
  await brow(page, 'new fund').locator('[data-act="recurfromcat"]').tap();
  await expect(page.locator('#rc_next')).toHaveValue('2027-01-01');
  await expect(page.locator('#rc_a')).toHaveValue(/^100/);
});

test('December’s own bills still cost what December’s budget says', async function ({ page, app, mock }) {
  await open(app, mock, '2026-12-02', DEC - 1);
  await expect(brow(page, 'Lender')).toBeVisible();
  var r = await rows(page);
  expect([r.Lender, r['tv plan'], r['new fund']]).toEqual(['430.50', '18', undefined]);
});

test('January: marking them all paid logs the new amounts, the new bill too', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-01', DEC);
  await askJanuary(page);
  expect(await rows(page)).toEqual(JANUARY);
  await expect(brow(page, 'Lender')).toContainText('due today');
  await expect(brow(page, 'Lender')).toHaveCSS('border-left-width', '0px');                              // a row, not a card in a card
  if (OUT) await page.screenshot({ path: OUT + '/bills-jan.png' });
  await page.locator('#sheet [data-act="billall"]').tap();
  await expect.poll(function () {
    return page.evaluate(function () { return window.__runway.S.tx.filter(function (t) { return t.y === 2027 && t.m === 0 && t.k === 'e'; }).map(function (t) { return t.c + ' ' + t.a; }).sort(); });
  }).toEqual(['car loan 390', 'gym 29.46', 'music 9.99', 'new fund 100']);
});

test('a new bill can be marked paid by itself, and Undo takes it back', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-02', DEC);
  await expect(brow(page, 'new fund')).toBeVisible();                                                // the popup opened by itself
  await page.waitForTimeout(390);
  await brow(page, 'new fund').locator('input').fill('80');
  await brow(page, 'new fund').locator('[data-act="catpaid"]').tap();
  await expect(page.locator('#toastTxt')).toHaveText('new fund paid · $80.00');
  await expect(brow(page, 'new fund')).toHaveCount(0);
  await page.locator('#toastBtn').tap();
  await expect(brow(page, 'new fund')).toHaveCount(1);
});

test('tidying away an empty category never hides a bill you still owe', async function ({ page, app, mock }) {
  await open(app, mock, '2027-04-04', 2027 * 12 + 2);
  await expect(brow(page, 'van tax')).toContainText('due Apr 6');
});

test('the bills list says when the budget has dropped a bill', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-02', DEC);
  await expect(brow(page, 'new fund')).toBeVisible();
  await page.waitForTimeout(450);
  await page.locator('#sheet .hint [data-act="recur"]').tap();
  var item = function (n) { return page.locator('#sheet .rbtn').filter({ hasText: n }); };
  await expect(item('tv plan')).toContainText('not in your budget');
  await expect(item('Lender')).toContainText('$390.00');
  await expect(item('van tax')).not.toContainText('not in your budget');
});

// ---- the same mistake can't hide on another screen
test('every screen says the same amount for a bill whose budget changed', async function ({ page, app, mock }) {
  await open(app, mock, '2026-12-30', DEC);          // the bills list still has the old amount; January's budget has the new one
  await askJanuary(page);
  var texts = await page.evaluate(async function () {
    var R = window.__runway, out = {}, wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    function click(act, v, k) { var b = document.createElement('button'); b.setAttribute('data-act', act); if (v) b.setAttribute('data-v', v); if (k) b.setAttribute('data-k', k); document.querySelector('#view').appendChild(b); b.click(); }
    function text() { var s = document.querySelector('#sheet'); return s.innerText + ' ' + [].map.call(s.querySelectorAll('input'), function (i) { return i.value; }).join(' '); }
    var pops = [['billsopen'], ['recur'], ['recuredit', 'Lender'], ['cat', 'car loan', 'e']];
    for (var i = 0; i < pops.length; i++) { R.closeSheet(); await wait(450); click.apply(null, pops[i]); await wait(450); out[pops[i][0]] = text(); }
    return out;
  });
  ['billsopen', 'recur', 'recuredit', 'cat'].forEach(function (k) { expect(texts[k], k).toMatch(/\b390(\.00)?\b/); });
  ['recur', 'recuredit'].forEach(function (k) { expect(texts[k], k).not.toContain('430.5'); });
  expect(texts.cat, 'the Bill card in the category popup').toMatch(/Lender\s*\$390/);
});

test('when the month arrives, the bill on the sheet takes the new amount too', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-20', JAN);
  await page.evaluate(function () { window.__runway.closeSheet(); });
  // December's was never checked off (no entry): the bill has no start date, so only this month counts
  await expect.poll(function () { return mock.sheet.recur.filter(function (r) { return r[0] === 'Lender'; }).map(function (r) { return r[2]; }); }).toEqual([390]);
  expect(mock.sheet.recur.filter(function (r) { return r[0] === 'Fitness Co'; })[0][2]).toBe(29.46);        // an amount of your own stays
});

test('before the month arrives, the sheet’s bill is left alone', async function ({ page, app, mock }) {
  await open(app, mock, '2026-12-20', DEC);
  await page.waitForTimeout(600);
  expect(mock.sheet.recur.filter(function (r) { return r[0] === 'Lender'; })[0][2]).toBe(430.5);
});

test('an older payment still waiting keeps its old amount, and the sheet’s bill waits for it', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-02', DEC, '2026-10-01');
  await expect(brow(page, 'Lender').first()).toBeVisible();
  await page.evaluate(function () { window.__runway.closeSheet(); });
  await page.waitForTimeout(800);
  expect(mock.sheet.recur.filter(function (r) { return r[0] === 'Lender'; })[0][2]).toBe(430.5);
  await page.evaluate(function () { var b = document.createElement('button'); b.setAttribute('data-act', 'billsopen'); document.querySelector('#view').appendChild(b); b.click(); });
  await expect(brow(page, 'Lender')).toHaveCount(2);
  expect(await brow(page, 'Lender').locator('input').evaluateAll(function (i) { return i.map(function (x) { return x.value; }); })).toEqual(['430.50', '390']);
});

test('renaming a bill keeps what you’ve skipped and paid', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-02', DEC);
  await expect(brow(page, 'Fitness Co')).toBeVisible();
  await page.waitForTimeout(500);
  await brow(page, 'Fitness Co').locator('[data-act="billskip"]').first().tap();
  await page.evaluate(function () { window.__runway.closeSheet(); });
  await page.waitForTimeout(500);
  await page.evaluate(function () { var b = document.createElement('button'); b.setAttribute('data-act', 'recuredit'); b.setAttribute('data-v', 'Fitness Co'); document.querySelector('#view').appendChild(b); b.click(); });
  await page.waitForTimeout(450);
  await page.locator('#rc_name').fill('Climbing Hall');
  await page.locator('#rc_save').tap();
  await expect(page.locator('#sheet .rbtn').filter({ hasText: 'Climbing Hall' })).toBeVisible();
  var marks = await page.evaluate(function () { return window.__runway.S.bmark; });
  expect(marks['climbing hall|2027-01-01']).toBe('skip');
});

test('two new bills in one save are each asked for a due date', async function ({ page, app, mock }) {
  await open(app, mock, '2027-01-20', JAN);
  await page.evaluate(function () {
    var R = window.__runway; R.closeSheet(); R.UI.tab = 'plan'; R.render();
    R.S.plan.vals = { 'water': { g: 'bills', a: 40 }, 'trash': { g: 'bills', a: 15 } }; R.save();
  });
  await page.waitForTimeout(500);
  await page.evaluate(function () { var b = document.createElement('button'); b.setAttribute('data-act', 'psconfirm'); document.querySelector('#view').appendChild(b); b.click(); });
  await expect(page.locator('#rc_name')).toHaveValue('water');
  await page.waitForTimeout(450);
  await page.locator('#rc_save').tap();
  await expect(page.locator('#rc_name')).toHaveValue('trash');
  await page.waitForTimeout(700);
  await page.locator('#rc_save').tap();
  await expect(page.locator('#sheet .rbtn').filter({ hasText: 'trash' })).toBeVisible();
  await expect(page.locator('#sheet .rbtn').filter({ hasText: 'water' })).toBeVisible();
});
