// 2.60: reminders (Web Push). Settings → Reminders turns them on for this device: the browser is asked for permission
// and a push subscription, Piggy's Worker gets the subscription, then the list of what to remind about. The phone's
// notification system and the Worker are stand-ins here (tests/worker/push.test.js runs the real Worker); what's
// checked is what the app asks for and sends.
'use strict';
var f = require('../support/fixtures');
var test = f.test, expect = f.expect, boot = f.boot;

// a browser that can do push, with permission granted when asked
function fakePush(o) {
  {
    var subs = [];
    window.__perm = o.perm || 'default';
    window.Notification = { get permission() { return window.__perm; }, requestPermission: function () { window.__perm = o.answer || 'granted'; return Promise.resolve(window.__perm); } };
    if (o.noPush) { try { delete window.PushManager; } catch (e) {} window.PushManager = undefined; return; }
    window.PushManager = function () {};
    var reg = { pushManager: {
      getSubscription: function () { return Promise.resolve(subs[0] || null); },
      subscribe: function (op) {
        var s = { options: op, toJSON: function () { return { endpoint: 'https://web.push.apple.com/QXBwbGU', keys: { p256dh: 'BPub', auth: 'auth' } }; },
          unsubscribe: function () { subs.length = 0; window.__unsubscribed = true; return Promise.resolve(true); } };
        subs[0] = s; return Promise.resolve(s);
      } }, update: function () {} };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
      ready: Promise.resolve(reg), register: function () { return Promise.resolve(reg); }, getRegistration: function () { return Promise.resolve(reg); },
      addEventListener: function () {}, controller: null } });
  }
}
async function fakeWorker(page) {
  var calls = [];
  await page.route('**/api/push/**', function (route) {
    var req = route.request(), what = new URL(req.url()).pathname.split('/').pop(), body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push({ what: what, body: body });
    var out = what === 'key' ? { ok: true, key: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U' }
      : what === 'register' ? { ok: true, id: 'dev1', token: 'tok1' } : { ok: true };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
  });
  return calls;
}
async function openReminders(page) {
  await page.tap('header [data-act="settings"]');
  await page.locator('#sheet details[data-sec="notify"] > summary').tap();
}

test('turning reminders on asks once, signs up, and sends the bills due and the new month', async function ({ page, app }) {
  await page.addInitScript(fakePush, {});
  var calls = await fakeWorker(page);
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await openReminders(page);
  await expect(page.locator('#sheet details[data-sec="notify"] > summary span')).toHaveText('Off');
  await page.locator('#push_on').tap();
  await expect(page.locator('#sheet [data-act="pushbills"][data-v="before"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sheet details[data-sec="notify"]')).toContainText('Reminders are on');

  var reg = calls.filter(function (c) { return c.what === 'register'; });
  expect(reg.length).toBe(1);
  expect(reg[0].body.sub.endpoint).toMatch(/^https:\/\/web\.push\.apple\.com\//);
  expect(JSON.stringify(reg[0].body)).not.toMatch(/script\.google|MOCK-DEPLOYMENT/);       // nothing about the sheet
  var sched = calls.filter(function (c) { return c.what === 'schedule'; }).pop().body;
  expect(sched).toMatchObject({ id: 'dev1', token: 'tok1' });
  var items = sched.items;
  expect(items.length).toBeGreaterThan(0);
  var pageNow = await app.now();                                                  // the page's frozen date, not this computer's
  expect(items.every(function (x) { return x.at > pageNow && /^(bill|month|week)\|/.test(x.tag); })).toBe(true);
  var bills = items.filter(function (x) { return /^bill\|/.test(x.tag); });
  expect(bills.length).toBeGreaterThan(0);
  expect(bills.every(function (x) { return / is due tomorrow$/.test(x.title); })).toBe(true);
  bills.forEach(function (x) { expect(new Date(x.at).getMinutes()).toBe(0); });
  expect(items.filter(function (x) { return x.tag === 'month|' + (2026 * 12 + 11); })[0].title).toBe('Welcome to December');
  expect(calls.some(function (c) { return c.what === 'test'; })).toBe(true);
  // the weekly check-in: every Sunday at 9, the first one this coming Sunday
  var weeks = items.filter(function (x) { return /^week\|/.test(x.tag); });
  expect(weeks[0]).toMatchObject({ title: 'Your week in Piggy', tag: 'week|2026-11-22' });
  weeks.forEach(function (x) { expect(new Date(x.at).toLocaleString('en-US', { timeZone: boot.TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })).toBe('Sun 9:00 AM'); });   // in the phone's time zone

  // the new month and the weekly check-in are switches
  var wk = page.locator('#sheet .tog[data-act="pushweek"]');
  await expect(wk).toHaveAttribute('role', 'switch');
  await expect(wk).toHaveAttribute('aria-checked', 'true');
  var n0 = calls.length;
  await wk.tap();
  await expect(page.locator('#sheet .tog[data-act="pushweek"]')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(function () { return calls.slice(n0).filter(function (c) { return c.what === 'schedule'; }).length; }).toBe(1);
  expect(calls.slice(n0).filter(function (c) { return c.what === 'schedule'; })[0].body.items.some(function (x) { return /^week\|/.test(x.tag); })).toBe(false);
  expect(await app.S(function () { return window.__runway.S.push && window.__runway.S.push.id; })).toBe('dev1');

  // on the day instead: the list is sent again
  var n = calls.length;
  await page.locator('#sheet [data-act="pushbills"][data-v="day"]').tap();
  await expect.poll(function () { return calls.slice(n).filter(function (c) { return c.what === 'schedule'; }).length; }).toBe(1);
  var again = calls.slice(n).filter(function (c) { return c.what === 'schedule'; })[0].body.items.filter(function (x) { return /^bill\|/.test(x.tag); });
  expect(again.every(function (x) { return / is due today$/.test(x.title); })).toBe(true);

  // turning off forgets this device on the server and in the browser
  await page.locator('#push_off').tap();
  await expect.poll(function () { return calls.filter(function (c) { return c.what === 'unregister'; }).length; }).toBe(1);
  expect(await app.S(function () { return window.__runway.S.push; })).toBeNull();
  await expect.poll(function () { return page.evaluate(function () { return !!window.__unsubscribed; }); }).toBe(true);
});

test('a bill checked off drops out of the reminders', async function ({ page, app }) {
  await page.addInitScript(fakePush, { perm: 'granted' });
  var calls = await fakeWorker(page);
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await openReminders(page);
  await page.locator('#push_on').tap();
  await expect(page.locator('#push_off')).toBeVisible();
  var first = calls.filter(function (c) { return c.what === 'schedule'; }).pop().body.items.filter(function (x) { return /^bill\|/.test(x.tag); });
  var one = first[0].tag.split('|');                          // bill|<name>|<date>
  await page.evaluate(function (k) { var R = window.__runway; R.S.bmark = R.S.bmark || {}; R.S.bmark[k] = 'paid'; R.save(); }, one[1] + '|' + one[2]);
  await expect.poll(function () {
    var last = calls.filter(function (c) { return c.what === 'schedule'; }).pop().body.items;
    return last.some(function (x) { return x.tag === first[0].tag; });
  }, { timeout: 8000 }).toBe(false);
});

test('blocked notifications, and an iPhone browser tab, say what to do', async function ({ page, app }) {
  await page.addInitScript(fakePush, { perm: 'denied' });
  await fakeWorker(page);
  await app.boot({ state: boot.connectedState() });
  await app.synced();
  await openReminders(page);
  await expect(page.locator('#sheet details[data-sec="notify"] > summary span')).toHaveText('Blocked');
  await expect(page.locator('#push_on')).toHaveCount(0);
});

test.describe('Safari tab on an iPhone', function () {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  test('explains that reminders need the Home Screen app', async function ({ page, app }) {
    await page.addInitScript(fakePush, { noPush: true });
    await app.boot({ state: boot.connectedState() });
    await app.synced();
    await openReminders(page);
    await expect(page.locator('#sheet details[data-sec="notify"]')).toContainText('Add to Home Screen');
  });
});

test('a backup file never carries this device’s reminder sign-up', async function ({ page, app }) {
  var fs = require('fs');
  await app.boot({ state: boot.connectedState({ push: { id: 'dev1', token: 'secret-token', bills: 'before', month: true, sig: '' } }) });
  await app.synced();
  await page.tap('header [data-act="settings"]');
  await page.locator('#sheet details[data-sec="backup"] > summary').tap();
  var dl = page.waitForEvent('download');
  await page.locator('#sheet [data-act="export"]').tap();
  var txt = fs.readFileSync(await (await dl).path(), 'utf8');
  expect(txt).not.toContain('secret-token');
});
