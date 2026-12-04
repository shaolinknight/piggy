// 2.64: the category picker closes like any iPhone sheet: pulled down, or with Cancel at the top. Closing without
// choosing keeps the entry's category; an entry with none still can't be saved, and the form says where to look.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

async function pull(page, fromSel, dy, ms) {
  var b = await page.locator(fromSel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + 10;
  // Playwright has no touch-drag helper (and WebKit here can't build Touch objects): send plain events shaped like touches
  await page.evaluate(function (a) {
    function fire(type, y) {
      var el = document.elementFromPoint(a.x, a.y0), t = { identifier: 1, target: el, clientX: a.x, clientY: y }, ev = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'touches', { value: type === 'touchend' ? [] : [t] });
      Object.defineProperty(ev, 'changedTouches', { value: [t] });
      el.dispatchEvent(ev);
    }
    return new Promise(function (done) {
      var steps = 8, i = 0;
      fire('touchstart', a.y0);
      (function next() {
        i++; fire('touchmove', a.y0 + a.dy * i / steps);
        if (i < steps) setTimeout(next, a.ms / steps); else { fire('touchend', a.y0 + a.dy); done(); }
      })();
    });
  }, { x: x, y0: y, dy: dy, ms: ms || 200 });
}
async function newEntryPicker(page, app) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('#fab');
  await page.locator('#sheet #f_csel').tap();
  await expect(page.locator('#picker')).toHaveClass(/\bon\b/);
  await page.waitForTimeout(400);
}

test('Cancel at the top closes it', async function ({ page, app }) {
  await newEntryPicker(page, app);
  var b = await page.locator('#pk_cancel').boundingBox();
  expect(b.y).toBeLessThan(120);
  expect(b.height).toBeGreaterThanOrEqual(44);
  await page.locator('#pk_cancel').tap();
  await expect(page.locator('#picker')).not.toHaveClass(/\bon\b/);
});

test('pulled down far enough, it closes; a small pull snaps back', async function ({ page, app }) {
  await newEntryPicker(page, app);
  await pull(page, '#picker .pktop', 40, 400);
  await page.waitForTimeout(400);
  await expect(page.locator('#picker')).toHaveClass(/\bon\b/);                 // just a nudge: it stays
  await pull(page, '#picker .pkitem', 220, 250);                                // from the list, at its top
  await expect(page.locator('#picker')).not.toHaveClass(/\bon\b/);
  await expect(page.locator('#sheet #txform')).toBeVisible();                   // back in the entry
});

test('closed without choosing: the entry has no category and Save says so', async function ({ page, app, mock }) {
  await newEntryPicker(page, app);
  await page.locator('#pk_cancel').tap();
  await page.fill('#f_a', '7.25');
  await page.fill('#f_v', 'No Category Yet');
  await page.tap('#f_save');
  await expect(page.locator('#f_err')).toHaveText('Pick a category.');
  await expect(page.locator('#f_csel')).toHaveClass(/\bneed\b/);
  await expect(page.locator('#sheet #txform')).toBeVisible();
  expect(await app.S(function () { return window.__runway.S.tx.filter(function (t) { return t.v === 'No Category Yet'; }).length; })).toBe(0);
  for (var k of ['e', 'i']) {                                                    // income too
    if (k === 'i') { await page.locator('#sheet [data-act="fkind"][data-v="i"]').tap(); await page.tap('#f_save'); await expect(page.locator('#f_err')).toHaveText('Pick a category.'); }
  }
  await page.locator('#sheet [data-act="fkind"][data-v="e"]').tap();
  await page.locator('#f_quick button[data-v="groceries"]').tap();               // picking one clears the warning
  await expect(page.locator('#f_csel')).not.toHaveClass(/\bneed\b/);
  await page.tap('#f_save');
  await expect.poll(function () { return app.S(function () { return window.__runway.S.tx.filter(function (t) { return t.v === 'No Category Yet'; }).length; }); }).toBe(1);
  void mock;
});

test('closed without choosing keeps the category an entry already had', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="activity"]');
  await page.locator('#view button.tx[data-act="edit"]').first().tap();
  var was = await page.locator('#f_c').inputValue();
  await page.locator('#sheet #f_csel').tap();
  await page.waitForTimeout(400);
  await page.locator('#pk_cancel').tap();
  expect(await page.locator('#f_c').inputValue()).toBe(was);
});
