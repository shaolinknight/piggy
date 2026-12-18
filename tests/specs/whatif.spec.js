// 2.76: What-if 2.0, a scenario you build line by line (a side business, say): money in, costs (monthly, yearly,
// one-time, a share of sales), a tax set-aside and changes to the rest of the budget. It shows the change to your
// month and works the sum backwards: how much would have to come in to cover the costs, or to keep your budget the same.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot, audit = require('../support/contrast');

async function open(page, app) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="plan"]');
  await page.locator('[data-act="psec"][data-v="ahead"]').first().tap();
  await page.locator('[data-act="pgo"][data-v="whatif"]').first().tap();
  await expect(page.locator('.ptitle')).toHaveText('What if…');
}
async function add(page, chip, name, amount) {
  await page.locator('.wiadd [data-act="wiadd"][data-v="' + chip + '"]').first().tap();
  var row = page.locator('.wirow').last();
  if (name) await row.locator('input[data-wi="n"]').fill(name);
  await row.locator('input[data-wi="a"]').fill(String(amount));
  return row;
}

test('a side business: what it does to the month and what would have to come in', async function ({ page, app }) {
  await open(page, app);
  // today: $5,400 income − $4,740 spending − $540 savings = $120 left
  await expect(page.locator('#wi_bar')).toContainText('$120');
  await page.fill('#wi_rev', '1000');
  await add(page, 'out', 'Software', 50);
  await add(page, 'outyr', 'License', 120);          // $10 a month
  await add(page, 'pct', 'Fees', 3);
  await add(page, 'once', 'Equipment', 600);         // paid back over 12 months: $50 a month
  await page.locator('[data-act="witax"][data-v="25"]').tap();
  // money in 1000 − fees 30 − running 60 − one-time 50 = 860; tax 25% = 215; so +645 a month; left over 120 + 645
  await expect(page.locator('#wi_bar')).toContainText('$765');
  await expect(page.locator('#wi_res .witot')).toContainText('+$645');
  // what would have to come in: running costs 60 / 0.97, with the one-time costs (60 + 50) / 0.97
  var mile = page.locator('#wi_res .wimile');
  await expect(mile.filter({ hasText: 'Covers its running costs' }).locator('em')).toHaveText('$62');
  await expect(mile.filter({ hasText: 'Keeps your budget the same' }).locator('em')).toHaveText('$114');
  // at $1,000 a month the first year: (910 − 227.5) × 12 − 600
  await expect(page.locator('#wi_res')).toContainText('$7,590');
});

test('nothing coming in yet: it says what it would take', async function ({ page, app }) {
  await open(page, app);
  await add(page, 'out', 'Insurance', 200);
  await expect(page.locator('#wi_bar')).toContainText('Short each month');
  await expect(page.locator('#wi_bar')).toContainText('$80');
  await expect(page.locator('#wi_bar')).toContainText('To keep your budget');
  await expect(page.locator('#wi_res .wimile').first().locator('em')).toHaveText('$200');
});

test('spending less elsewhere pays for part of it; it survives leaving and coming back', async function ({ page, app }) {
  await open(page, app);
  await add(page, 'out', 'Tools', 100);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  await page.locator('.wirow').last().locator('input[data-wi="a"]').fill('30');
  // −100 + 30 = −70 a month from $120
  await expect(page.locator('#wi_bar')).toContainText('$50');
  await expect(page.locator('#wi_res .witot')).toContainText('−$70');
  await page.tap('[data-act="pback"]');
  await page.locator('[data-act="pgo"][data-v="whatif"]').first().tap();
  await expect(page.locator('#wi_bar')).toContainText('$50');
  await expect(page.locator('.wirow input[data-wi="n"]').first()).toHaveValue('Tools');
});

test('removing a line has an undo, and Start over asks twice', async function ({ page, app }) {
  await open(page, app);
  await add(page, 'out', 'Tools', 100);
  await page.locator('.wirow .wix').first().tap();
  await expect(page.locator('.wirow')).toHaveCount(0);
  await page.locator('#toast #toastBtn').tap();
  await expect(page.locator('.wirow input[data-wi="n"]').first()).toHaveValue('Tools');
  await page.tap('#wi_clear');
  await expect(page.locator('.wirow')).toHaveCount(1);
  await page.tap('#wi_clear');
  await expect(page.locator('.wirow')).toHaveCount(0);
});

test('the old two what-ifs are still there', async function ({ page, app }) {
  await open(page, app);
  await page.locator('[data-act="wimode"][data-v="inc"]').tap();
  await expect(page.locator('#wi_inc')).toBeVisible();
  await page.locator('[data-act="wimode"][data-v="avg"]').tap();
  await expect(page.locator('#wi_res')).toContainText('You’d spend');
});

test('the milestones climb like a ladder, and the headline answer is marked', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '1000');
  await add(page, 'out', 'Software', 50);
  await add(page, 'once', 'Equipment', 600);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  await page.locator('.wirow').last().locator('input[data-wi="a"]').fill('30');
  // running costs 50; keeping the budget the same: (50 + 50 − 30) = 70; paying back the $600 in 12 months: (50 + 50) = 100
  var ems = await page.locator('#wi_res .wimile em').allInnerTexts();
  expect(ems).toEqual(['$50', '$70', '$100']);
  await expect(page.locator('#wi_res .wimile.main')).toContainText('Keeps your budget the same');
});

test('colour says whether you are worse off: green, amber, red', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '500');
  await add(page, 'out', 'Tools', 100);
  await expect(page.locator('#wi_bar b').first()).toHaveClass(/ok/);          // +$400 a month
  await page.fill('#wi_rev', '60');
  await expect(page.locator('#wi_bar b').first()).toHaveClass(/warn/);        // −$40: $80 left, but worse than today
  await page.fill('#wi_rev', '0');
  await add(page, 'out', 'More', 100);
  await expect(page.locator('#wi_bar b').first()).toHaveClass(/bad/);         // short
});

test('slow start: sales build up, and the chart shows when it pays back', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '600');
  await add(page, 'out', 'Tools', 100);
  await add(page, 'once', 'Gear', 500);
  await page.locator('[data-act="wiramp"][data-v="6"]').tap();
  await expect(page.locator('#wi_res .lchart')).toBeVisible();
  // sales climb 100, 200 … 600 over six months, so what's kept each month is 0, 100, 200, 300, 400, 500, then 500 a month.
  // Starting from −$500: −500, −400, −200, +100 (month 4); the year ends at 4,500 − 500 = $4,000
  var res = await page.locator('#wi_res').innerText();
  expect(res).toContain('paid back by month 4');
  expect(res).toContain('After 12 months you’d be $4,000 ahead');
});

test('you can only free up what is budgeted, and it says so', async function ({ page, app }) {
  await open(page, app);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  var row = page.locator('.wirow').last();
  await row.locator('select').selectOption('groceries');
  await row.locator('input[data-wi="a"]').fill('5000');
  await expect(row.locator('.wilim')).toBeVisible();
  await expect(row.locator('.wilim')).toContainText('Only $720');
  await expect(page.locator('#wi_bar')).toContainText('$840');               // $120 + $720, not $5,120
});

test('an empty scenario explains itself; the builder reads at 4.5:1 and every tap is 44pt', async function ({ page, app }) {
  await open(page, app);
  await expect(page.locator('#view')).toContainText('Nothing here changes your budget');
  await page.fill('#wi_rev', '900');
  await add(page, 'out', 'Software', 50);
  await add(page, 'pct', 'Fees', 3);
  await add(page, 'once', 'Gear', 600);
  await page.locator('[data-act="witax"][data-v="25"]').tap();
  await page.evaluate(function () { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  await page.waitForTimeout(400);                        // the page title fades back in at the top
  var bad = [];
  for (var y = 0; y < 8; y++) {
    (await audit(page, '#app')).forEach(function (x) { bad.push('"' + x.text + '" ' + x.ratio); });
    await page.evaluate(function () { window.scrollBy(0, innerHeight * 0.8); });
    await page.waitForTimeout(300);                      // the little title bar at the top fades in over 200 ms
  }
  expect(Array.from(new Set(bad))).toEqual([]);
  var small = await page.evaluate(function () {
    var out = [];
    document.querySelectorAll('#view button,#view select,#view input,#view summary').forEach(function (e) {
      var r = e.getBoundingClientRect(); if (!r.width) return;
      var af = getComputedStyle(e, '::after'), w = r.width, h = r.height;
      if (af.content !== 'none' && af.position === 'absolute') { w = Math.max(w, parseFloat(af.width) || 0); h = Math.max(h, parseFloat(af.height) || 0); }
      if (h < 43.5 || w < 43.5) out.push((e.getAttribute('data-act') || e.tagName) + ' ' + Math.round(w) + 'x' + Math.round(h));
    });
    return out;
  });
  expect(small).toEqual([]);
});
