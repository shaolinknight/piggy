// 2.63: paying something off over months has its own Payment plan popup: what's paid and left, this month's payment
// (pay more now and the rest shrinks, live), how to pay the rest, and every payment month by month.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;
var OUT = process.env.SHOTS || '';

function rows(mock, v) { var out = []; Object.keys(mock.sheet.logs).forEach(function (k) { mock.sheet.logs[k].forEach(function (e) { if (e.v === v) out.push(e); }); }); return out; }
async function spreadOver(page, a, v, n) {
  await page.tap('#fab');
  await page.fill('#f_a', a); await page.fill('#f_v', v);
  await page.tap('#f_quick button[data-v="groceries"]');
  await page.tap('#f_spread');
  await page.tap('#sheet [data-act="fspreadn"][data-v="' + n + '"]');
  await page.tap('#f_save');
}
async function openPlan(page) {
  await page.tap('.tab[data-v="plan"]');
  await page.locator('#view [data-act="psec"][data-v="ahead"]').tap();
  await page.locator('#p_spreads [data-act="spopen"]').first().tap();
  await expect(page.locator('#sheet .shead h2')).toHaveText('Payment plan');
}

test('pay more this month and see the rest shrink, then save it', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await spreadOver(page, '1200', 'New Couch', 4);                               // $300 a month, Nov–Feb
  await expect.poll(function () { return rows(mock, 'New Couch').length; }).toBe(1);
  await openPlan(page);
  await expect(page.locator('#sheet .spcard')).toContainText('$300.00 paid');
  await expect(page.locator('#sheet .spcard')).toContainText('$900.00 left');
  await expect(page.locator('#sheet .sprows .strow')).toHaveCount(4);
  if (OUT) { await page.waitForTimeout(800); await page.screenshot({ path: OUT + test.info().project.name + '-plan-before.png' }); }

  await page.fill('#sp_cur', '600');                                            // paid $600 this month instead
  await expect(page.locator('#sp_sum')).toContainText('$200.00 a month');       // the other $600 over the same 3 months
  await expect(page.locator('#sheet .sprows .strow').first()).toContainText('$600.00');
  if (OUT) { await page.waitForTimeout(400); await page.screenshot({ path: OUT + test.info().project.name + '-plan-typed.png', fullPage: false }); }

  await page.locator('#sheet [data-act="spmode"][data-v="amt"]').tap();          // or: $300 a month, finishing sooner
  await page.fill('#sp_each', '300');
  await expect(page.locator('#sp_sum')).toContainText('2 more months');
  await expect(page.locator('#sheet .sprows .strow')).toHaveCount(3);

  await page.tap('#sp_save');
  await expect(page.locator('#toastTxt')).toContainText('Plan saved');
  await expect.poll(function () { return rows(mock, 'New Couch').map(function (e) { return e.a; }).join(); }).toBe('600');   // this month's payment, in the sheet
  var sp = await app.S(function () { var S = window.__runway.S; return Object.keys(S.spreads).map(function (k) { return S.spreads[k]; }).filter(function (x) { return !x.del; }).map(function (x) { return x.amts.join(','); }); });
  expect(sp).toEqual(['600,300,300']);
});

test('the plan is one tap from any of its payments', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await spreadOver(page, '90', 'Headphones', 3);
  await page.tap('.tab[data-v="activity"]');
  await page.locator('#view button.tx[data-act="edit"]', { hasText: 'Headphones' }).first().tap();
  await page.locator('#sheet #f_spplan').tap();
  await expect(page.locator('#sheet .shead h2')).toHaveText('Payment plan');
  await expect(page.locator('#sheet .shead [data-act="sback"]')).toHaveText('Back');      // back to the entry
  await page.locator('#sheet [data-act="spmode"][data-v="now"]').tap();
  await expect(page.locator('#sp_sum')).toContainText('paid off');
});

test('deleting the whole purchase takes two taps and can be undone', async function ({ page, app, mock }) {
  await app.boot({ state: boot.connectedState(), flags: { __openMore: true } });
  await app.synced();
  await spreadOver(page, '60', 'Gym Bag', 2);
  await expect.poll(function () { return rows(mock, 'Gym Bag').length; }).toBe(1);
  await openPlan(page);
  await page.tap('#sp_del');
  await expect(page.locator('#sp_del')).toContainText('Tap again');
  await page.tap('#sp_del');
  await expect(page.locator('#toastTxt')).toContainText('Deleted the whole purchase');
  await expect.poll(function () { return rows(mock, 'Gym Bag').length; }).toBe(0);
  await page.tap('#toastBtn');
  await expect.poll(function () { return rows(mock, 'Gym Bag').length; }).toBe(1);
});
