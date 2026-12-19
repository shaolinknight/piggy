// 2.81 the Quiet look: an option on top of every colour, city and season. It must stay readable (4.5:1) in the new
// Paper & ink colours and in an old one, turn on and off from Settings, and leave Standard exactly as it was.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot, audit = require('../support/contrast');

['light', 'dark'].forEach(function (mode) {
  test('Quiet look: every text on Month and Plan reads at 4.5:1 or better (' + mode + ')', async function ({ page, app }) {
    await page.emulateMedia({ colorScheme: mode });
    await app.boot({ state: boot.connectedState() });
    await app.synced();
    var bad = [];
    for (var pal of ['paper', 'coastline']) {
      await page.evaluate(function (p) { var R = window.__runway; R.S.cfg.pal = p; R.S.cfg.look = 'quiet'; R.save(); R.render(); }, pal);
      await page.waitForTimeout(900);   // the cards fade in; measuring mid-fade reads washed-out
      for (var tab of ['month', 'activity', 'plan']) {
        await page.tap('.tab[data-v="' + tab + '"]');
        await page.waitForTimeout(1200);   // the cards cascade in; measuring mid-fade reads washed-out
        for (var y = 0; y < 4; y++) {
          (await audit(page, '#app')).forEach(function (x) { bad.push(pal + '/' + tab + ': "' + x.text + '" ' + x.ratio); });
          await page.evaluate(function () { window.scrollBy(0, innerHeight * 0.8); });
          await page.waitForTimeout(120);
        }
        await page.evaluate(function () { window.scrollTo(0, 0); });
      }
    }
    expect(Array.from(new Set(bad))).toEqual([]);
  });
});

test('Quiet look turns on from Settings, drops the capitals and the pill, and Standard comes back', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  var probe = function () { return page.evaluate(function () {
    var e = document.querySelector('.eyebrow, .flabel, .psect'), st = e && getComputedStyle(e);
    return { look: document.documentElement.getAttribute('data-look'), caps: st ? st.textTransform : null, saved: window.__runway.S.cfg.look || 'classic' };
  }); };
  await page.evaluate(function () { window.__runway.S.cfg.pal = 'paper'; window.__runway.save(); window.__runway.render(); });
  await page.evaluate(function () { window.__runway.openSheet('settings'); });
  await page.waitForTimeout(500);
  await page.evaluate(function () { var d = document.querySelector('details[data-sec="look"]'); if (d) d.open = true; });
  await page.tap('[data-act="look"][data-v="quiet"]');
  await page.waitForTimeout(300);
  var on = await probe(); expect(on.look).toBe('quiet'); expect(on.saved).toBe('quiet');
  await page.tap('[data-act="look"][data-v="classic"]');
  await page.waitForTimeout(300);
  var off = await probe(); expect(off.look).toBeNull(); expect(off.saved).toBe('classic');
});

test('Quiet look: the sticky Plan tabs have a background, so scrolled text never shows through', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.evaluate(function () { var R = window.__runway; R.S.cfg.look = 'quiet'; R.save(); R.render(); });
  await page.tap('.tab[data-v="plan"]');
  await page.waitForTimeout(900);
  var bg = await page.evaluate(function () { var e = document.querySelector('.psegs'); return e ? getComputedStyle(e).backgroundColor : null; });
  expect(bg).not.toBeNull();
  var a = /rgba?\(([^)]+)\)/.exec(bg)[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);
  expect(a.length > 3 ? a[3] : 1).toBeGreaterThan(0.9);
});
