// 2.73: Plan → Savings is the savings hub: what you put in this year and since you started, the last 12 months, and
// each savings or investing account (with its goal). Month's Savings group links to it.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

// the same sums worked out here from the entries: put into a Savings category, less "paid with savings"
function sums() {
  var R = window.__runway, S = R.S, y = new Date().getFullYear(), acc = {};
  S.tx.forEach(function (t) {
    if (t.k !== 'e') return;
    var a = t.a - (+t.ow || 0);
    if (t.fs) { var o = acc[t.fs.toLowerCase()] = acc[t.fs.toLowerCase()] || { all: 0, year: 0 }; o.all -= a; if (t.y === y) o.year -= a; return; }
    if (t.tr || t.c.toLowerCase() !== 'savings') return;
    var s = acc.savings = acc.savings || { all: 0, year: 0 }; s.all += a; if (t.y === y) s.year += a;
  });
  return acc;
}

test('the hub adds up: this year, since you started, and each account', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="goals"]').first().tap();
  await expect(page.locator('[data-act="psec"][data-v="goals"]').first()).toHaveText('Savings');
  await expect(page.locator('#view .svhero')).toBeVisible();
  var want = await page.evaluate(sums);
  var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var row = page.locator('#view .svacc .crow', { hasText: /^savings/ });
  await expect(row.locator('em')).toHaveText(money(want.savings.all));
  await expect(page.locator('#view .svhero .big')).toHaveText(money(want.savings.year + want['travel fund'].year));
  await expect(page.locator('#view .svhero .stats')).toContainText('Put in since');
  await expect(page.locator('#view .svhero .stats')).toContainText(money(want.savings.all));
  // the savings goal shows on its account
  await expect(row).toContainText('Goal: Emergency fund');
  // an account only ever paid from says so instead of showing a minus balance
  var tf = page.locator('#view .svacc .crow', { hasText: 'travel fund' });
  await expect(tf.locator('em')).toHaveText('—');
  await expect(tf).toContainText('nothing logged going in');
  // tapping an account opens its category
  await row.tap();
  await expect(page.locator('#sheet h2')).toContainText(/savings/i);
});

test('Month’s Savings group links to the hub', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  var g = page.locator('#view [data-act="mgrp"]', { hasText: 'Savings' }).first();
  await g.scrollIntoViewIfNeeded();
  await g.tap();
  await page.locator('#view [data-act="svhub"]').first().tap();
  await expect(page.locator('.tab[data-v="plan"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#view .svhero')).toBeVisible();
});

test('opening a goal shows what it takes each month straight away', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="goals"]').first().tap();
  await page.locator('#view [data-act="goaledit"][data-v="New car"]').first().tap();
  await expect(page.locator('#gl_need')).toContainText('a month for');
});

// 2.75 / sheet script 24: the savings section at the foot of the year's tab is the truth for each account, plus what
// was logged after the last month it has. Money used from an account that was never logged here comes off too.
test('with the sheet’s savings section: each account shows what’s really in it', async function ({ page, app, mock }) {
  var y = new Date(boot.TODAY || Date.now()).getFullYear();
  var none = function () { return [null, null, null, null, null, null, null, null, null, null, null, null]; };
  var sav = none(), used = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], emg = none();
  for (var m = 0; m <= 9; m++) { sav[m] = 2000; emg[m] = 1000; }        // through October; November not filled in yet
  used[4] = 750;
  mock.sheet.bal = {}; mock.sheet.bal[y] = [['savings', sav, used], ['emergency ', emg, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]]];
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.evaluate(function () { return window.__runway.sync(true); });
  await app.synced();
  var nov = await page.evaluate(function (yy) {
    return window.__runway.S.tx.filter(function (t) { return t.k === 'e' && t.y === yy && t.m === 10 && !t.tr && !t.fs && t.c.toLowerCase() === 'savings'; })
      .reduce(function (s, t) { return s + t.a - (+t.ow || 0); }, 0);
  }, y);
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="goals"]').first().tap();
  var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  await expect(page.locator('#view .svhero .eyebrow')).toHaveText('In your savings now');
  var row = page.locator('#view .svacc .crow', { hasText: /^savings/ });
  await expect(row.locator('em')).toHaveText(money(2000 + nov));          // October's amount + November logged
  await expect(row).toContainText('750 used this year');
  await expect(page.locator('#view .svacc .crow', { hasText: /^emergency/ }).locator('em')).toHaveText('$1,000');
  await expect(page.locator('#view .svhero .big')).toHaveText(money(2000 + nov + 1000));
  // the old fund that was only ever paid from isn't listed (the sheet's list is the real one)
  await expect(page.locator('#view .svacc .crow', { hasText: 'travel fund' })).toHaveCount(0);
});

test('an account only in an older year’s savings section drops off, unless something was logged into it since', async function ({ page, app, mock }) {
  var y = new Date(boot.TODAY).getFullYear(), full = function (v) { return [v, v, v, v, v, v, v, v, v, v, v, v]; }, z = full(0);
  mock.sheet.bal = {};
  mock.sheet.bal[y - 1] = [['travel fund', full(1218), z], ['savings', full(900), z]];       // renamed this year
  mock.sheet.bal[y] = [['travel savings', full(2818), z]];
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="goals"]').first().tap();
  await expect(page.locator('#view .svacc .crow', { hasText: /^travel savings/ }).locator('em')).toHaveText('$2,818');
  await expect(page.locator('#view .svacc .crow', { hasText: /^travel fund/ })).toHaveCount(0);
  // "savings" is only in last year's section, but money went into it this year: last year's amount + what's logged since
  await expect(page.locator('#view .svacc .crow', { hasText: /^savings/ })).toContainText('logged since');
});

test('a new year: the new tab’s savings section takes over, and blank months fall back to December', async function ({ page, app, mock }) {
  var none = function () { return [null, null, null, null, null, null, null, null, null, null, null, null]; };
  var full = function (v) { return [v, v, v, v, v, v, v, v, v, v, v, v]; }, z = full(0);
  mock.sheet.bal = {
    2026: [['savings', full(1645), z], ['emergency ', full(1000), z]],
    2027: [['savings', none(), z], ['travel', none(), z]]          // made for 2027, January not filled in yet; "emergency" left out
  };
  mock.sheet.prefs.hu = 2027 * 12;                                // January's welcome popup already seen, so it can't cover the tabs
  await app.boot({ state: boot.connectedState({ hu: 2027 * 12 }), today: '2027-01-10T10:00:00' });
  await app.synced();
  var jan = await page.evaluate(function () {
    return window.__runway.S.tx.filter(function (t) { return t.k === 'e' && t.y === 2027 && !t.tr && !t.fs && t.c.toLowerCase() === 'savings'; })
      .reduce(function (s, t) { return s + t.a - (+t.ow || 0); }, 0);
  });
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="goals"]').first().tap();
  var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  await expect(page.locator('#view .svacc .crow', { hasText: /^savings/ }).locator('em')).toHaveText(money(1645 + jan));
  await expect(page.locator('#view .svacc .crow', { hasText: /^emergency/ })).toHaveCount(0);   // not in 2027's list, nothing logged into it
});
