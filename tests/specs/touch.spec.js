// 2.84: things open from where you tap, dragging past an edge stretches and settles, a change that reached the sheet
// gives the dot one beat, the refresh arrow turns into a tick, and small controls answer across 44 pt.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;
async function ready(app) { await app.boot({ state: boot.connectedState() }); await app.synced(); }
// every element.animate() on one element: its first frame, and where the element was as it started
function watch(id) {
  var a = Element.prototype.animate; window.__an = [];
  Element.prototype.animate = function (k) { var x = a.apply(this, arguments); if (this.id === id) window.__an.push({ props: Object.keys(Object.assign.apply(null, [{}].concat(k))), top: this.getBoundingClientRect().top }); return x; };
}
async function drag(page, sel, dx, dy, look) {
  return page.evaluate(async function (o) {
    var el = document.querySelector(o.sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20);
    function fire(type, X, Y) { var e = new Event(type, { bubbles: true, cancelable: true }), t = [{ clientX: X, clientY: Y, target: el }]; e.touches = type === 'touchend' ? [] : t; e.changedTouches = t; el.dispatchEvent(e); }
    fire('touchstart', x, y);
    for (var i = 1; i <= 10; i++) { fire('touchmove', x + o.dx * i / 10, y + o.dy * i / 10); await new Promise(function (k) { setTimeout(k, 10); }); }
    var seen = new DOMMatrix(getComputedStyle(document.querySelector(o.look)).transform);
    fire('touchend', x + o.dx, y + o.dy);
    return { x: seen.m41, y: seen.m42 };
  }, { sel: sel, dx: dx, dy: dy, look: look });
}

test('a popup grows out of the row that was tapped, not from the top of the screen', async function ({ page, app }) {
  await page.addInitScript(watch, 'sheet');
  await ready(app);
  await page.locator('#view [data-act="mgrp"]').first().tap();
  await page.waitForTimeout(400);
  var row = page.locator('#view .crow').nth(1);
  await row.scrollIntoViewIfNeeded();
  var y = (await row.boundingBox()).y;
  await row.tap();
  await expect(page.locator('#sheet')).toHaveClass(/\bon\b/);
  var a = await page.evaluate(function () { return window.__an; });
  expect(a.length).toBe(1);
  expect(Math.abs(a[0].top - y)).toBeLessThan(6);
});
test('an entry’s form rises from its row, with transform and opacity only', async function ({ page, app }) {
  await page.addInitScript(watch, 'sheet');
  await ready(app);
  await page.tap('.tab[data-v="activity"]');
  var row = page.locator('#view button.tx[data-act="edit"]').nth(1), y = (await row.boundingBox()).y;
  await row.tap();
  await expect(page.locator('#sheet #txform')).toBeVisible();
  var a = await page.evaluate(function () { return window.__an; });
  expect(a.length).toBe(1);
  expect(a[0].props.filter(function (p) { return !/^(transform|opacity|offset)$/.test(p); })).toEqual([]);
  expect(Math.abs(a[0].top - y)).toBeLessThan(30);
});
test('pulling past the edge stretches less and less, then settles back', async function ({ page, app }) {
  await ready(app);
  var next = await drag(page, '#view .card', -300, 0, '#view');                    // no month after this one
  expect(next.x).toBeLessThan(-30); expect(next.x).toBeGreaterThan(-57);
  await expect(page.locator('#topTitle h1')).toContainText('November');
  await page.tap('#fab');
  await page.waitForTimeout(500);
  var up = await drag(page, '#sheet .grab', 0, -200, '#sheet');
  expect(up.y).toBeLessThan(-15); expect(up.y).toBeGreaterThan(-27);
  await page.waitForTimeout(700);
  await expect(page.locator('#sheet')).toHaveClass(/\bon\b/);
  await expect(page.locator('#sheet')).not.toHaveClass(/\bup\b/);
  expect(await page.evaluate(function () { return document.getElementById('sheet').style.transform; })).toBe('');
});
test('the dot gives one beat when a change reaches the sheet, and none when nothing was sent', async function ({ page, app, mock }) {
  await page.addInitScript(watch, 'syncDot');
  await ready(app);
  await page.evaluate(function () { return window.__runway.sync(); });
  expect(await page.evaluate(function () { return window.__an.length; })).toBe(0);
  await page.tap('#fab');
  await page.fill('#f_a', '4.10'); await page.fill('#f_v', 'One Beat');
  await page.tap('#f_quick button >> nth=0'); await page.tap('#f_save');
  await expect.poll(function () { return mock.count('add'); }).toBe(1);
  await expect.poll(function () { return page.evaluate(function () { return window.__an.length; }); }).toBe(1);
});
test('small controls in forms and tabs answer across 44 pt', async function ({ page, app }) {
  await ready(app);
  function short(sel) {
    return page.evaluate(function (sel) {
      return Array.from(document.querySelectorAll(sel)).filter(function (e) { return e.offsetHeight; }).map(function (e) {
        var r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, n = 1;
        function own(Y) { var h = document.elementFromPoint(x, Y); return h && (h === e || e.contains(h)); }
        for (var u = 1; u < 30 && own(y - u); u++) n++;
        for (var d = 1; d < 30 && own(y + d); d++) n++;
        return (e.innerText || '').trim() + ' ' + n;
      }).filter(function (t) { return +t.split(' ').pop() < 43; });
    }, sel);
  }
  await page.tap('#fab');
  await page.waitForTimeout(500);
  expect(await short('#sheet .seg button, #f_sugg button, #f_quick button')).toEqual([]);
  await page.evaluate(function () { window.__runway.closeSheet(); });
  await page.tap('.tab[data-v="plan"]');
  await page.waitForTimeout(500);
  expect(await short('.psegs button')).toEqual([]);
});
test('on a computer the refresh arrow turns into a tick, then back', async function ({ browser, baseURL }) {
  var ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), m = new (require('../support/mock-sheet').MockSheet)();
  await m.attach(ctx);
  await boot.boot(page, baseURL, { state: boot.connectedState() });
  await boot.synced(page);
  await page.click('#refreshBtn');
  await expect(page.locator('#refreshBtn')).toHaveClass(/\bdone\b/);
  await expect(page.locator('#refreshBtn .rok')).toHaveCSS('opacity', '1');
  await page.clock.runFor(1600);
  await expect(page.locator('#refreshBtn')).not.toHaveClass(/\bdone\b/);
  await expect(page.locator('#refreshBtn .rok')).toHaveCSS('opacity', '0');
  await ctx.close();
});
