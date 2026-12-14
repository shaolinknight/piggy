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
  await expect(page.locator('#view .svhero .stats')).toContainText(money(want.savings.all + want['travel fund'].all));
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
