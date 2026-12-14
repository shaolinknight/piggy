// 2.59 "clarity and accessibility": text readable in every look (WCAG AA, 4.5:1), VoiceOver told which tab and option
// is selected, headings that don't skip a level, empty screens that lead somewhere, and no leftover old names.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot, audit = require('../support/contrast');

var TABS = ['month', 'activity', 'plan', 'trends'];
async function everyTab(page, fn) {
  for (var i = 0; i < TABS.length; i++) {
    await page.tap('.tab[data-v="' + TABS[i] + '"]');
    await page.waitForFunction(function (t) { return (document.getElementById('view').getAttribute('data-v') || '').indexOf(t) === 0 && !document.documentElement.hasAttribute('data-vt'); }, TABS[i]);
    await page.waitForTimeout(250);
    await fn(TABS[i]);
  }
}

['light', 'dark'].forEach(function (mode) {
  test('every text on every tab reads at 4.5:1 or better, in three looks (' + mode + ')', async function ({ page, app }) {
    await page.emulateMedia({ colorScheme: mode });
    await app.boot({ state: boot.connectedState() });
    await app.synced();
    var bad = [];
    for (var pal of ['coastline', 'golden', 'ember']) {
      await page.evaluate(function (p) { var R = window.__runway; R.S.cfg.pal = p; R.save(); R.render(); }, pal);
      await everyTab(page, async function (tab) {
        for (var y = 0; y < 6; y++) {
          (await audit(page, '#app')).forEach(function (x) { bad.push(pal + '/' + tab + ': "' + x.text + '" ' + x.ratio); });
          await page.evaluate(function () { window.scrollBy(0, innerHeight * 0.8); });
          await page.waitForTimeout(120);
        }
        await page.evaluate(function () { window.scrollTo(0, 0); });
      });
    }
    expect(Array.from(new Set(bad))).toEqual([]);
  });
});

test('VoiceOver hears the current tab, the chosen option, and headings in order', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await everyTab(page, async function (tab) {
    var r = await page.evaluate(function () {
      var cur = Array.from(document.querySelectorAll('.tab[aria-current="page"]')).map(function (t) { return t.getAttribute('data-v'); });
      // a tablist must hold tabs; every other segmented control says which button is pressed
      var broken = Array.from(document.querySelectorAll('[role=tablist]')).filter(function (l) { return Array.from(l.children).some(function (c) { return c.getAttribute('role') !== 'tab'; }); }).length;
      var unpressed = Array.from(document.querySelectorAll('.seg:not([role=tablist]) > button')).filter(function (b) { return !b.hasAttribute('aria-pressed'); }).length;
      var levels = Array.from(document.querySelectorAll('#app h1, #app h2, #app h3, #app h4')).filter(function (h) { return h.offsetParent; })
        .map(function (h) { return +(h.getAttribute('aria-level') || h.tagName[1]); });
      var skips = levels.filter(function (l, i) { return i && l > levels[i - 1] + 1; }).length;
      return { cur: cur, broken: broken, unpressed: unpressed, skips: skips };
    });
    expect(r, tab).toEqual({ cur: [tab], broken: 0, unpressed: 0, skips: 0 });
  });
});

test('no leftover old names on any screen or in Settings', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  var text = '';
  await everyTab(page, async function () { text += await page.evaluate(function () { return document.body.innerText; }); });
  await page.tap('header [data-act="settings"]');
  await page.evaluate(function () { document.querySelectorAll('#sheet details').forEach(function (d) { d.open = true; }); });
  text += await page.evaluate(function () { return document.getElementById('sheet').innerText; });
  expect((text.match(/.{0,60}(Code\.gs|Runway|Put away).{0,40}/g) || [])).toEqual([]);
});

test('empty screens lead somewhere', async function ({ page, app }) {
  await app.boot({ state: { v: 1, demo: false, tx: [], outbox: [], welcomed: true, toured: true, hu: 2026 * 12 + 10, cfg: { url: '', pass: '' } } });
  await expect(page.locator('#view .mempty')).toContainText('Nothing in November yet');
  await expect(page.locator('#view')).not.toContainText('ahead');
  await page.locator('#view .mempty [data-act="add"]').tap();
  await expect(page.locator('#sheet #txform')).toBeVisible();
  await page.evaluate(function () { window.__runway.closeSheet(); });
  await page.tap('.tab[data-v="trends"]');
  await expect(page.locator('#view')).toContainText('Trends fill in as you log');
});

test('a search with no hits says it looked in every month', async function ({ page, app }) {
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await page.tap('.tab[data-v="activity"]');
  await page.fill('#q', 'zzqx');
  await expect(page.locator('#view .card.empty')).toContainText('Nothing matches “zzqx” in any month');
});

// 2.74: Plan's sections, too (past trips were faded under 4.5:1 and the tab-by-tab check never opened them)
['light', 'dark'].forEach(function (mode) {
  test('every Plan section reads at 4.5:1 or better (' + mode + ')', async function ({ page, app }) {
    await page.emulateMedia({ colorScheme: mode });
    await app.boot({ state: boot.connectedState() });
    await app.synced();
    await page.tap('.tab[data-v="plan"]');
    var bad = [];
    for (var sec of ['month', 'ahead', 'trips', 'goals']) {
      await page.locator('[data-act="psec"][data-v="' + sec + '"]').first().tap();
      await page.waitForTimeout(400);
      for (var y = 0; y < 5; y++) {
        (await audit(page, '#app')).forEach(function (x) { bad.push(sec + ': "' + x.text + '" ' + x.ratio); });
        await page.evaluate(function () { window.scrollBy(0, innerHeight * 0.8); });
        await page.waitForTimeout(120);
      }
      await page.evaluate(function () { window.scrollTo(0, 0); });
    }
    expect(Array.from(new Set(bad))).toEqual([]);
  });
});
