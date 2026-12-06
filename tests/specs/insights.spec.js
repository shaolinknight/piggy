// 2.66: insights that point at something to do: a category ahead of where it usually is by today, charges that come
// back every month (and one that went up), the budget that keeps slipping and what would fix it, and what a habit
// costs in a year. Built from a made-up history on this phone, so each one has something to find.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

function history() {
  var tx = [], id = 0, cur = 2026 * 12 + 10;               // November 2026; today is the 18th
  function add(k, day, v, c, a) { var y = Math.floor(k / 12), m = k % 12; tx.push({ id: 'h' + (id++), k: 'e', y: y, m: m, d: y + '-' + String(m + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0'), v: v, c: c, a: a, n: '' }); }
  for (var k = cur - 6; k <= cur; k++) {
    var past = k < cur;
    if (past || true) add(k, 3, 'Netflix', 'entertainment', 15.49);
    add(k, 5, 'Spotify', 'entertainment', k === cur || k === cur - 1 ? 11.99 : 10.99);         // went up last month
    for (var i = 0; i < (past ? 8 : 6); i++) add(k, 2 + i * 2, 'Olive Garden', 'restaurants', 42);   // over its $200 budget
    for (var j = 0; j < (past ? 13 : 9); j++) add(k, 1 + j * 2, 'Local Grind', 'coffee', 6.5);     // a habit
    if (k === cur) add(k, 10, 'Best Buy', 'shopping', 380); else add(k, 20, 'Target', 'shopping', 40 + (k % 5) * 9);   // shopping running ahead
  }
  var b = [['going out', 'restaurants', 200], ['daily living', 'coffee', 90], ['going out', 'entertainment', 40], ['one-time', 'shopping', 150]]
    .map(function (x) { return { s: cur - 12, g: x[0], c: x[1], a: x[2], row: 0, n: '' }; });
  return { v: 1, demo: false, tx: tx, budget: b, outbox: [], welcomed: true, toured: true, hu: cur, cfg: { url: '', pass: '' } };
}
async function insights(page) {
  await page.tap('.tab[data-v="trends"]');
  await page.locator('#view [data-act="allins"]').first().tap();
  await expect(page.locator('#sheet .card.ins').first()).toBeVisible();
  return page.locator('#sheet .card.ins');
}

test('each new insight finds what it should', async function ({ page, app }) {
  await app.boot({ state: history() });
  var cards = await insights(page);
  var ahead = cards.filter({ hasText: 'Ahead of usual this month' });
  await expect(ahead).toContainText('shopping');
  await expect(ahead).toContainText('$380 so far');
  var rep = cards.filter({ hasText: 'Charges that come back every month' });
  await expect(rep).toContainText('Netflix');
  await expect(rep).toContainText('Spotify');
  await expect(rep).toContainText('went up from $10.99');
  await expect(rep).not.toContainText('Olive Garden');                           // a place you go often isn't a charge
  var slip = cards.filter({ hasText: 'The budget that keeps slipping' });
  await expect(slip).toContainText('restaurants');
  await expect(slip).toContainText('6 of the last 6 months');
  await expect(slip).toContainText('fewer trips a month to Olive Garden');
  var hab = cards.filter({ hasText: 'What a habit costs in a year' });
  await expect(hab).toContainText('Local Grind');
  await expect(hab).toContainText('13 times a month');
  if (process.env.SHOTS) { await slip.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOTS + 'insights.png' }); }
});

test('the slipping budget opens its category', async function ({ page, app }) {
  await app.boot({ state: history() });
  var cards = await insights(page);
  await cards.filter({ hasText: 'The budget that keeps slipping' }).locator('[data-act="cat"]').tap();
  await expect(page.locator('#sheet .shead h2')).toHaveText('restaurants');
});
