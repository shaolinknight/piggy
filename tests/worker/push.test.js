// The reminder Worker (worker/index.js) end to end, run locally by Cloudflare's own dev server (wrangler dev, which
// runs the same runtime as Cloudflare, Durable Object and alarm included). A fake push service on this machine
// stands in for Apple's: the test checks that every push it gets is signed with the site's key and decrypts to the
// right reminder, that a reminder arrives at its time, that a dropped subscription is forgotten, and that the site's
// pages are still served as before.
//
//   WRANGLER="npx wrangler" node tests/worker/push.test.js        (needs wrangler 4; it isn't a dependency here)
'use strict';
var http = require('http'), crypto = require('crypto'), path = require('path'), os = require('os'), fs = require('fs');
var spawn = require('child_process').spawn, assert = require('assert');

var ROOT = path.join(__dirname, '..', '..'), WPORT = 8790 + Math.floor(Math.random() * 100);
var BASE = 'http://127.0.0.1:' + WPORT;
var got = [], status410 = {};
function b64u(b) { return Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function until(fn, ms, what) { var end = Date.now() + ms; while (Date.now() < end) { if (fn()) return; await wait(150); } throw new Error('timed out waiting for ' + what); }

// the browser's side of a push subscription: a key pair and an auth secret
function device(name, pushPort) {
  var ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  return { ecdh: ecdh, auth: crypto.randomBytes(16),
    sub: { endpoint: 'http://127.0.0.1:' + pushPort + '/push/' + name, keys: { p256dh: b64u(ecdh.getPublicKey()), auth: null } } };
}
function hkdf(salt, ikm, info, len) { return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len)); }
// RFC 8291 from the receiving end
function decrypt(dev, body) {
  var salt = body.subarray(0, 16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  var shared = dev.ecdh.computeSecret(asPub), ua = dev.ecdh.getPublicKey();
  var ikm = hkdf(dev.auth, shared, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  var cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  var d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
  var pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.strictEqual(pt[pt.length - 1], 2, 'last-record delimiter');
  return JSON.parse(pt.subarray(0, pt.length - 1).toString());
}
function checkVapid(auth, pub, pushPort) {
  var m = /^vapid t=([^,]+), k=(.+)$/.exec(auth || ''); assert.ok(m, 'vapid header: ' + auth);
  assert.strictEqual(m[2], pub);
  var parts = m[1].split('.'), claims = JSON.parse(unb64u(parts[1]).toString());
  assert.strictEqual(claims.aud, 'http://127.0.0.1:' + pushPort);
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 24 * 3600, 'expiry within a day');
  var raw = unb64u(pub), key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33, 65)) }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(parts[0] + '.' + parts[1]), { key: key, dsaEncoding: 'ieee-p1363' }, unb64u(parts[2])), 'signature');
}
function post(what, body) {
  return fetch(BASE + '/api/push/' + what, { method: 'POST', body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { j.http = r.status; return j; }); });
}

(async function () {
  var push = http.createServer(function (req, res) {
    var chunks = [];
    req.on('data', function (c) { chunks.push(c); });
    req.on('end', function () {
      var name = req.url.split('/').pop();
      got.push({ name: name, headers: req.headers, body: Buffer.concat(chunks) });
      res.writeHead(status410[name] ? 410 : 201); res.end();
    });
  });
  await new Promise(function (r) { push.listen(0, '127.0.0.1', r); });
  var pushPort = push.address().port;

  var persist = fs.mkdtempSync(path.join(os.tmpdir(), 'piggy-worker-'));
  var cmd = (process.env.WRANGLER || 'npx wrangler').split(' ');
  var wr = spawn(cmd[0], cmd.slice(1).concat(['dev', '--port', String(WPORT), '--ip', '127.0.0.1', '--var', 'PUSH_TEST_HOSTS:127.0.0.1', '--persist-to', persist, '--show-interactive-dev-session=false']),
    { cwd: ROOT, env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' }) });
  var log = ''; wr.stdout.on('data', function (d) { log += d; }); wr.stderr.on('data', function (d) { log += d; });
  var checks = 0;
  function ok(name) { checks++; console.log('  ok  ' + name); }
  try {
    await until(function () { return /Ready on/.test(log); }, 60000, 'wrangler dev');

    var page = await fetch(BASE + '/');
    assert.strictEqual(page.status, 200); assert.ok(/<title>/.test(await page.text()));
    ok('the app itself is still served as static files');

    var key = (await (await fetch(BASE + '/api/push/key')).json()).key;
    assert.strictEqual(unb64u(key).length, 65);
    assert.strictEqual((await (await fetch(BASE + '/api/push/key')).json()).key, key);
    ok('the site has one push key, made the first time it was asked for');

    var bad = await post('register', { sub: { endpoint: 'https://evil.example/x', keys: { p256dh: 'a', auth: 'b' } } });
    assert.strictEqual(bad.ok, false);
    ok('a subscription to anything but a real push service is refused');

    var a = device('phone', pushPort); a.sub.keys.auth = b64u(a.auth);
    var reg = await post('register', { sub: a.sub });
    assert.ok(reg.ok && reg.id && reg.token, JSON.stringify(reg));
    assert.strictEqual((await post('schedule', { id: reg.id, token: 'nope', items: [] })).http, 403);
    ok('a device signs up and gets an id and a secret; the wrong secret is refused');

    var t = await post('test', { id: reg.id, token: reg.token });
    assert.ok(t.ok, JSON.stringify(t));
    await until(function () { return got.length === 1; }, 5000, 'the test push');
    checkVapid(got[0].headers.authorization, key, pushPort);
    assert.strictEqual(got[0].headers['content-encoding'], 'aes128gcm');
    assert.strictEqual(decrypt(a, got[0].body).title, 'Notifications are on');
    ok('a push is signed with the site key and only the device can read it');

    var at = Date.now() + 2500;
    var s = await post('schedule', { id: reg.id, token: reg.token, items: [
      { at: at, title: 'Rent is due tomorrow', body: '$1,500.00', tag: 'rent|2026-12-01' },
      { at: Date.now() + 40 * 864e5, title: 'Later', body: '', tag: 'x' },
      { at: Date.now() + 400 * 864e5, title: 'Too far ahead', body: '', tag: 'y' }] });
    assert.deepStrictEqual([s.ok, s.n], [true, 2]);
    await until(function () { return got.length === 2; }, 15000, 'the scheduled reminder');
    assert.ok(Date.now() >= at - 50, 'not early');
    var msg = decrypt(a, got[1].body);
    assert.deepStrictEqual(msg, { title: 'Rent is due tomorrow', body: '$1,500.00', tag: 'rent|2026-12-01' });
    await wait(1500);
    assert.strictEqual(got.length, 2, 'sent once');
    ok('a reminder arrives at its time, once (and one too far ahead is dropped)');

    var b = device('old', pushPort); b.sub.keys.auth = b64u(b.auth); status410.old = 1;
    var rb = await post('register', { sub: b.sub });
    await post('schedule', { id: rb.id, token: rb.token, items: [{ at: Date.now() + 1500, title: 'Gone', body: '', tag: 'g' }] });
    await until(function () { return got.some(function (g) { return g.name === 'old'; }); }, 15000, 'the push to a dropped subscription');
    await wait(500);
    assert.strictEqual((await post('schedule', { id: rb.id, token: rb.token, items: [] })).http, 403);
    ok('a subscription the push service says is gone is forgotten');

    // ---- someone else's mischief (2.83)
    var c = device('owner', pushPort); c.sub.keys.auth = b64u(c.auth);
    var evil = { endpoint: a.sub.endpoint.replace('phone', 'evil'), keys: { p256dh: 'AAAA', auth: 'AAAA' } };
    var re = await post('register', { sub: evil });
    if (re.ok) await post('schedule', { id: re.id, token: re.token, items: [{ at: Date.now() + 1000, title: 'x', body: '', tag: 'x' }] });
    var rc = await post('register', { sub: c.sub });
    await post('schedule', { id: rc.id, token: rc.token, items: [{ at: Date.now() + 1500, title: 'Still here', body: '', tag: 'c' }] });
    await until(function () { return got.some(function (g) { return g.name === 'owner'; }); }, 12000, 'a reminder while another device has a broken key');
    assert.strictEqual(re.error, 'bad_subscription');
    ok('a device with a broken key is refused and can’t stop anyone else’s reminders');

    function raw(what, body, headers) { return fetch(BASE + '/api/push/' + what, { method: 'POST', body: body, headers: headers || {} }); }
    assert.strictEqual((await raw('register', JSON.stringify({ sub: a.sub }), { Origin: 'https://evil.example' })).status, 403);
    assert.strictEqual((await raw('test', JSON.stringify({ id: rc.id, token: rc.token }), { Origin: BASE })).status, 200);
    ok('a page on another website is refused; Piggy’s own page isn’t');

    assert.strictEqual((await raw('schedule', JSON.stringify({ id: rc.id, token: rc.token, items: [], x: 'y'.repeat(70000) }))).status, 413);
    var odd = await (await raw('register', '{nope')).json(), nul = await post('schedule', { id: rc.id, token: rc.token, items: [null, 5, 'x', {}] });
    assert.deepStrictEqual([odd.error, nul.ok, nul.n], ['bad_request', true, 0]);
    var bads = [{ endpoint: 'http://web.push.apple.com/x' }, { endpoint: 'https://web.push.apple.com:8443/x' }, { endpoint: 'https://web.push.apple.com.evil.example/x' }, { endpoint: 'https://evil.example/push.apple.com' }, { endpoint: 'nonsense' }, { endpoint: 'https://web.push.apple.com/' + 'x'.repeat(2000) }];
    for (var i = 0; i < bads.length; i++) assert.strictEqual((await post('register', { sub: { endpoint: bads[i].endpoint, keys: c.sub.keys } })).error, 'bad_subscription', bads[i].endpoint.slice(0, 60));
    ok('oversized, broken and disguised requests are refused, without details of the inside');

    for (var n = 0, last; n < 12; n++) last = await post('test', { id: rc.id, token: rc.token });
    assert.strictEqual(last.http, 429);
    ok('test pushes are limited');

    // one visitor signing up device after device is stopped, and the devices already here keep working
    for (var k = 0, made = 0, r; k < 12; k++) { var f = device('flood' + k, pushPort); f.sub.keys.auth = b64u(f.auth); r = await post('register', { sub: f.sub }); if (r.ok) made++; }
    assert.strictEqual(r.error, 'too_many_tries'); assert.ok(made <= 6, made + ' made');
    assert.ok((await post('schedule', { id: rc.id, token: rc.token, items: [] })).ok);
    assert.ok((await post('register', { sub: c.sub, id: rc.id, token: rc.token })).ok, 'a device already signed up can still renew');
    ok('a flood of new devices from one visitor is stopped');

    assert.ok((await post('unregister', { id: reg.id, token: reg.token })).ok);
    assert.strictEqual((await post('test', { id: reg.id, token: reg.token })).http, 403);
    ok('turning notifications off forgets the device');
    console.log(checks + ' checks passed');
  } catch (e) {
    console.error(log.split('\n').slice(-30).join('\n'));
    throw e;
  } finally {
    wr.kill('SIGINT'); push.close();
    setTimeout(function () { fs.rmSync(persist, { recursive: true, force: true }); process.exit(process.exitCode || 0); }, 500);
  }
})().catch(function (e) { console.error(e); process.exitCode = 1; });
