// What-if 2.0 (2.76, made a five-step story in 2.77): build a scenario line by line. Step 1 money in, step 2 costs,
// step 3 what you keep (a small profit and loss), step 4 what that does to your plan (the sum from your plan written
// out), step 5 is it worth it (break-even, pay-back, your own goal, and the first year).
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
var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };

test('a side business: every number comes from a sum you can see', async function ({ page, app }) {
  await open(page, app);
  // your plan today: $5,400 income − $4,740 spending − $540 savings = $120 unplanned
  await expect(page.locator('#wi_bar')).toContainText('$120');
  await page.fill('#wi_rev', '900');
  await add(page, 'out', 'Software', 50);
  await add(page, 'outyr', 'License', 120);          // $10 a month
  await add(page, 'pct', 'Fees', 3);
  await add(page, 'once', 'Equipment', 600);
  // step 2 adds up: $60 a month to run, 3% of sales, $600 to start
  await expect(page.locator('#wi_cost')).toContainText('$60 a month to run');
  await expect(page.locator('#wi_cost')).toContainText('$600 to start up');
  // step 3: 900 − 27 fees − 60 running = 813 profit; 25% tax (the starting point) = 203; you keep 610
  var pl = page.locator('#wi_pl');
  await expect(pl).toContainText('Profit before tax');
  await expect(pl.locator('tr', { hasText: 'Fees & materials' })).toContainText('−$27');
  await expect(pl.locator('tr', { hasText: 'Running costs' })).toContainText('−$60');
  await expect(pl.locator('tr', { hasText: 'Profit before tax' })).toContainText('$813');
  await expect(pl.locator('tr', { hasText: 'Taxes set aside' })).toContainText('−$203');
  await expect(pl.locator('.witot')).toContainText('You keep');
  await expect(pl.locator('.witot')).toContainText('$610');
  await expect(pl).toContainText('break even at $62 a month');
  await expect(pl).toContainText('68¢ of every $1');
  // step 4: 120 + 610 = 730
  await expect(page.locator('#wi_bud')).toContainText('$5,400 income − $4,740 spending − $540 savings');
  await expect(page.locator('#wi_bud .witot')).toContainText('$730');
  await expect(page.locator('#wi_bar')).toContainText('$120 → $730');
  // step 5: break-even 62; pay the $600 back in 12 months: keep $50 a month after tax → (60 + 50/0.75) / 0.97 = 130.6
  var be = page.locator('#wi_be');
  await expect(be.locator('.wimile', { hasText: 'To break even' }).locator('em')).toHaveText('$62');
  await expect(be.locator('.wimile', { hasText: 'To pay back the start-up in 12 months' }).locator('em')).toHaveText('$131');
  // the first year: kept 609.75 a month for 12 months, less the 600 start-up
  await expect(page.locator('#wi_year')).toContainText('$6,717 ahead');
  await expect(page.locator('#wi_year')).toContainText('paid back in the first month');
});

test('nothing coming in yet: it says what it would cost you and what it would take', async function ({ page, app }) {
  await open(page, app);
  await add(page, 'out', 'Insurance', 200);
  await expect(page.locator('#wi_bar')).toContainText('It would cost you');
  await expect(page.locator('#wi_bar')).toContainText('$120 → −$80');
  await expect(page.locator('#wi_pl .witot')).toContainText('It costs you');
  await expect(page.locator('#wi_pl')).toContainText('break even at $200 a month');
  await expect(page.locator('#wi_bud')).toContainText('short');
});

test('spending less elsewhere pays for part of it, and it stays when you leave and come back', async function ({ page, app }) {
  await open(page, app);
  await add(page, 'out', 'Tools', 100);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  await page.locator('.wirow').last().locator('input[data-wi="a"]').fill('30');
  // 120 − 100 + 30 = 50
  await expect(page.locator('#wi_bar')).toContainText('$120 → $50');
  await expect(page.locator('#wi_bud tr', { hasText: 'Spending less on' })).toContainText('+$30');
  await expect(page.locator('#wi_bud .witot')).toContainText('$50');
  await page.tap('[data-act="pback"]');
  await page.locator('[data-act="pgo"][data-v="whatif"]').first().tap();
  await expect(page.locator('#wi_bar')).toContainText('$120 → $50');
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

test('step 5 has a sentence for each question: break-even, pay-back, your goal, and keeping your plan', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '1000');
  await page.locator('[data-act="witax"][data-v="0"]').tap();
  await add(page, 'out', 'Software', 50);
  await add(page, 'once', 'Equipment', 600);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  await page.locator('.wirow').last().locator('input[data-wi="a"]').fill('30');
  await page.locator('#wi_want').fill('300');
  var be = page.locator('#wi_be');
  // no tax: break-even 50; pay back $50 a month: 50 + 50 = 100; take home 300: 350; keep your plan whole: 50 − 30 = 20
  await expect(be.locator('.wimile', { hasText: 'To break even' }).locator('em')).toHaveText('$50');
  await expect(be.locator('.wimile', { hasText: 'To pay back' }).locator('em')).toHaveText('$100');
  await expect(be.locator('.wimile', { hasText: 'To take home $300' }).locator('em')).toHaveText('$350');
  var hold = be.locator('.wimile', { hasText: 'To keep your plan as it is' });
  await expect(hold.locator('em')).toHaveText('$20');
  await expect(hold).toContainText('your $30 of changes in step 4 covers part of the costs');
  await expect(be.locator('.wimile', { hasText: 'To break even' }).locator('i')).toContainText('you’re above that');
});

test('colour says whether you are worse off: green, amber, red', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '500');
  await add(page, 'out', 'Tools', 100);
  await expect(page.locator('#wi_bar b').nth(1)).toHaveClass(/ok/);          // keep 300 after tax: 120 → 420
  await page.fill('#wi_rev', '60');
  await expect(page.locator('#wi_bar b').nth(1)).toHaveClass(/warn/);        // keep −40: 120 → 80, worse than today
  await page.fill('#wi_rev', '0');
  await add(page, 'out', 'More', 100);
  await expect(page.locator('#wi_bar b').nth(1)).toHaveClass(/bad/);         // short
});

test('slow start: sales build up, and the chart shows when it pays back', async function ({ page, app }) {
  await open(page, app);
  await page.fill('#wi_rev', '600');
  await page.locator('[data-act="witax"][data-v="0"]').tap();
  await add(page, 'out', 'Tools', 100);
  await add(page, 'once', 'Gear', 500);
  await page.locator('[data-act="wiramp"][data-v="6"]').tap();
  await expect(page.locator('#wi_year .lchart')).toBeVisible();
  // sales climb 100, 200 … 600 over six months, so what's kept each month is 0, 100, 200, 300, 400, 500, then 500 a month.
  // From −$500: −500, −400, −200, +100 (month 4); the year ends at 4,500 − 500 = $4,000
  var yr = await page.locator('#wi_year').innerText();
  expect(yr).toContain('paid back by month 4');
  expect(yr).toContain('After 12 months you’d be $4,000 ahead');
});

test('you can only free up what is budgeted, and it says so', async function ({ page, app }) {
  await open(page, app);
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  var row = page.locator('.wirow').last();
  await row.locator('select').selectOption('groceries');
  await row.locator('input[data-wi="a"]').fill('5000');
  await expect(row.locator('.wilim')).toBeVisible();
  await expect(row.locator('.wilim')).toContainText('Only $720');
  await expect(page.locator('#wi_bar')).toContainText('$120 → $840');         // $120 + $720, not $5,120
});

test('a first look: it explains itself, and a worked example shows how the numbers fit', async function ({ page, app }) {
  await open(page, app);
  await expect(page.locator('#view')).toContainText('Nothing here changes your plan');
  await expect(page.locator('#view')).toContainText('“Unplanned money” is what’s left of your income');
  // all five steps are there from the start, so the flow is clear before anything is typed
  for (var n = 1; n <= 5; n++) await expect(page.locator('.wistep', { hasText: 'Step ' + n })).toBeVisible();
  await expect(page.locator('#wi_bud')).toContainText('$5,400 income − $4,740 spending − $540 savings');
  await expect(page.locator('#wi_bud .witot')).toContainText('$120');
  await page.locator('[data-act="wiexample"]').tap();
  // 800 − 24 fees (3%) − 65 running (30 + 15 + 240 ÷ 12) = 711; tax 25% = 178; keep 533
  await expect(page.locator('#wi_pl .witot')).toContainText('$533');
  await expect(page.locator('#wi_bar')).toContainText('$120 → $653');
  await expect(page.locator('#wi_pl')).toContainText('break even at $68');
  await expect(page.locator('#wi_be .wimile', { hasText: 'To take home $400' }).locator('em')).toHaveText('$617');
  await page.locator('#toast #toastBtn').tap();                                // the undo puts it back to empty
  await expect(page.locator('.wirow')).toHaveCount(0);
});

test('the builder reads at 4.5:1 and every tap is 44pt', async function ({ page, app }) {
  await open(page, app);
  await page.locator('[data-act="wiexample"]').tap();
  await page.locator('.wiadd [data-act="wiadd"][data-v="less"]').tap();
  await page.locator('.wirow').last().locator('input[data-wi="a"]').fill('30');
  await page.evaluate(function () { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  await page.waitForTimeout(400);                        // the page title fades back in at the top
  var bad = [];
  for (var y = 0; y < 10; y++) {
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
