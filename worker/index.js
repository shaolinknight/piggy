// Piggy's one piece of server: it sends reminders to your phone (Web Push) at the time the app asked for.
//
// Everything else on the site is still static files, served straight from `public/` (wrangler.jsonc sends only
// /api/* here). The app works out the reminders itself (bills due, a new month) and sends this Worker the list;
// the Worker never sees your sheet, your passcode or your entries. One Durable Object ("the hub") keeps, per device:
// where to send (the browser's push subscription), a secret token the app proves itself with, and the reminders
// still to send. The hub sets an alarm for the next one, so nothing runs while there's nothing to do.
//
// Web Push in short: each reminder is encrypted for that one device (RFC 8291, aes128gcm) and posted to the push
// service its browser gave us (Apple's for an iPhone), signed with this server's key (VAPID, RFC 8292). The key pair
// is made by the hub the first time it's needed and never leaves it; the app asks for the public half.
import { DurableObject } from 'cloudflare:workers';

// push services we'll post to: Apple (Safari, iPhone and Mac), Google (Chrome, Edge), Mozilla, Microsoft
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const MAX_DEVICES = 20, MAX_ITEMS = 120, HORIZON = 70 * 864e5, STALE = 12 * 3600e3, MAX_BODY = 64 * 1024;
// 2.83: anyone can reach this address, so what a stranger can do here is limited: new devices per visitor and in all
// per hour, and test pushes per device per hour
const HOUR = 3600e3, NEW_EACH = 6, NEW_ALL = 30, TESTS = 10;
// the only problems named to the caller; anything else is just "failed", so nothing about the inside leaks out
const SAYS = /^(bad_subscription|bad_request|bad_items|too_many_devices|too_many_tries|too_big)$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/push/')) return env.PUSH.get(env.PUSH.idFromName('hub')).fetch(req);
    if (url.pathname.startsWith('/api/')) return json({ ok: false, error: 'not_found' }, 404);
    return env.ASSETS.fetch(req);
  }
};

export class PushHub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.signKey = null; this.tries = new Map(); }

  async fetch(req) {
    const url = new URL(req.url), what = url.pathname.slice('/api/push/'.length);
    try {
      if (req.method === 'GET' && what === 'key') return json({ ok: true, key: (await this.vapid()).pub });
      if (req.method !== 'POST') return json({ ok: false, error: 'bad_request' }, 405);
      // another website's page has no business here (a browser always says which site a POST comes from)
      const from = req.headers.get('Origin');
      if (from && from !== url.origin) return json({ ok: false, error: 'bad_request' }, 403);
      const text = await readUpTo(req, MAX_BODY);
      if (text === null) return json({ ok: false, error: 'too_big' }, 413);
      let p;
      try { p = JSON.parse(text || '{}'); } catch (e) { throw new Error('bad_request'); }
      if (what === 'register') return json(await this.register(p, url, req.headers.get('CF-Connecting-IP') || ''));
      const dev = await this.device(p);
      if (!dev) return json({ ok: false, error: 'unknown_device' }, 403);
      if (what === 'schedule') return json(await this.schedule(dev, p.items));
      if (what === 'test') {
        if (!this.allow('t:' + dev.id, TESTS)) throw new Error('too_many_tries');
        const st = await this.send(dev, { title: 'Notifications are on', body: 'Piggy will remind you here when a bill is due.', tag: 'test' });
        return json({ ok: st >= 200 && st < 300, status: st });
      }
      if (what === 'unregister') { await this.forget(dev.id); return json({ ok: true }); }
      return json({ ok: false, error: 'not_found' }, 404);
    } catch (e) {
      const m = String((e && e.message) || e);
      if (!SAYS.test(m)) console.error(m);
      return json({ ok: false, error: SAYS.test(m) ? m : 'failed' }, m === 'too_many_tries' ? 429 : 400);
    }
  }
  // at most `max` of something an hour. Kept in memory only: no visitor's address is ever stored
  allow(key, max) {
    const now = Date.now();
    this.tries.forEach((v, k) => { if (now - v.at > HOUR) this.tries.delete(k); });
    const t = this.tries.get(key) || { at: now, n: 0 };
    if (t.n >= max) return false;
    t.n++; this.tries.set(key, t);
    return true;
  }

  // ---- devices
  async ids() { return (await this.ctx.storage.get('devices')) || []; }
  async device(p) {
    if (!p || typeof p.id !== 'string' || typeof p.token !== 'string') return null;
    const d = await this.ctx.storage.get('d:' + p.id);
    return d && safeEqual(d.token, p.token) ? d : null;
  }
  async register(p, url, ip) {
    const sub = p && p.sub;
    if (!sub || typeof sub.endpoint !== 'string' || !sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') throw new Error('bad_subscription');
    if (sub.endpoint.length > 1024 || !URL.canParse(sub.endpoint) || !(await goodKeys(sub.keys))) throw new Error('bad_subscription');
    const ep = new URL(sub.endpoint);
    const testHost = this.env.PUSH_TEST_HOSTS && this.env.PUSH_TEST_HOSTS.split(',').indexOf(ep.hostname) >= 0;   // local tests only
    if (!testHost && (ep.protocol !== 'https:' || ep.port || ep.username || !PUSH_HOSTS.test(ep.hostname))) throw new Error('bad_subscription');
    // the same device signing up again (a new subscription, say) keeps its id
    let d = await this.device(p);
    if (!d) {
      if (!this.allow('ip:' + ip, NEW_EACH) || !this.allow('new', NEW_ALL)) throw new Error('too_many_tries');
      // full: a device that never received anything makes way, so made-up ones can't use up the places
      if ((await this.ids()).length >= MAX_DEVICES && !(await this.dropUnproven())) throw new Error('too_many_devices');
      const ids = await this.ids();
      d = { id: rand(12), token: rand(24), items: [], made: Date.now(), proven: false };
      ids.push(d.id);
      await this.ctx.storage.put('devices', ids);
    }
    d.sub = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
    d.site = url.origin;
    await this.ctx.storage.put('d:' + d.id, d);
    return { ok: true, id: d.id, token: d.token };
  }
  // forget the oldest device no push has ever reached (ones from before 2.83 have no mark and count as real)
  async dropUnproven() {
    let old = null;
    for (const id of await this.ids()) {
      const d = await this.ctx.storage.get('d:' + id);
      if (!d) { old = { id: id }; break; }
      if (d.proven === false && (!old || d.made < old.made)) old = d;
    }
    if (old) await this.forget(old.id);
    return !!old;
  }
  async forget(id) {
    await this.ctx.storage.delete('d:' + id);
    await this.ctx.storage.put('devices', (await this.ids()).filter(x => x !== id));
  }

  // ---- what to send, and when: the app's list replaces the one before
  async schedule(d, items) {
    if (!Array.isArray(items)) throw new Error('bad_items');
    const now = Date.now();
    d.items = items.slice(0, MAX_ITEMS).filter(x => x && typeof x === 'object').map(x => ({
      at: Math.round(+x.at), title: String(x.title || '').slice(0, 80), body: String(x.body || '').slice(0, 180), tag: String(x.tag || '').slice(0, 64)
    })).filter(x => x.at > now - STALE && x.at < now + HORIZON && x.title);
    await this.ctx.storage.put('d:' + d.id, d);
    await this.wake();
    return { ok: true, n: d.items.length };
  }
  async wake() {
    let next = Infinity;
    for (const id of await this.ids()) {
      const d = await this.ctx.storage.get('d:' + id);
      if (d) d.items.forEach(x => { if (x.at < next) next = x.at; });
    }
    if (next === Infinity) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 1000));
  }
  async alarm() {
    const now = Date.now();
    for (const id of await this.ids()) {
      const d = await this.ctx.storage.get('d:' + id);
      if (!d) continue;
      const due = d.items.filter(x => x.at <= now);
      if (!due.length) continue;
      d.items = d.items.filter(x => x.at > now);
      let gone = false;
      for (const x of due) {
        if (now - x.at > STALE) continue;                        // missed by more than half a day: no longer useful
        // one device that can't be reached mustn't stop the others' reminders
        const st = await this.send(d, x).catch(e => { console.error(String((e && e.message) || e)); return 0; });
        if (st === 404 || st === 410) { gone = true; break; }     // the browser dropped this subscription
      }
      if (gone) await this.forget(id); else await this.ctx.storage.put('d:' + id, d);
    }
    await this.wake();
  }

  // ---- Web Push
  async vapid() {
    let v = await this.ctx.storage.get('vapid');
    if (!v) {
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      v = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
      await this.ctx.storage.put('vapid', v);
    }
    return v;
  }
  async jwt(aud, sub) {
    const v = await this.vapid();
    if (!this.signKey) this.signKey = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
    const head = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sub });
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.signKey, new TextEncoder().encode(head));
    return { token: head + '.' + b64u(sig), key: v.pub };
  }
  async send(d, msg) {
    const ep = new URL(d.sub.endpoint);
    const auth = await this.jwt(ep.origin, d.site && d.site.startsWith('https:') ? d.site : 'https://piggy.invalid');
    const body = await encrypt(d.sub.keys, JSON.stringify({ title: msg.title, body: msg.body, tag: msg.tag }));
    const res = await fetch(d.sub.endpoint, {
      method: 'POST', redirect: 'manual',
      headers: { 'Authorization': 'vapid t=' + auth.token + ', k=' + auth.key, 'TTL': String(STALE / 1000), 'Urgency': 'normal',
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' },
      body: body
    });
    if (res.ok && d.proven === false) { d.proven = true; await this.ctx.storage.put('d:' + d.id, d); }
    return res.status;
  }
}

// the body as text, or null once it's longer than `max` (it stops reading there)
async function readUpTo(req, max) {
  if (+req.headers.get('Content-Length') > max) return null;
  const parts = []; let n = 0;
  if (req.body) for await (const c of req.body) { n += c.length; if (n > max) return null; parts.push(c); }
  return new TextDecoder().decode(concat(...parts));
}
// a browser's push keys: a real point on the curve and a 16-byte secret
async function goodKeys(k) {
  try {
    if (unb64u(k.auth).length !== 16 || unb64u(k.p256dh).length !== 65) return false;
    await crypto.subtle.importKey('raw', unb64u(k.p256dh), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    return true;
  } catch (e) { return false; }
}

// RFC 8291: the message is readable only by the browser that holds this subscription
async function encrypt(keys, text) {
  const ua = unb64u(keys.p256dh), secret = unb64u(keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, mine.privateKey, 256));
  const ikm = await hkdf(secret, shared, concat(utf8('WebPush: info\0'), ua, asPub), 32);
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(utf8(text), new Uint8Array([2]))));
  const head = new Uint8Array(21 + asPub.length);
  head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = asPub.length; head.set(asPub, 21);
  return concat(head, sealed);
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: info }, k, len * 8));
}

function json(o, status) { return new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }); }
function utf8(s) { return new TextEncoder().encode(s); }
function concat() { let n = 0; for (const a of arguments) n += a.length; const out = new Uint8Array(n); let i = 0; for (const a of arguments) { out.set(a, i); i += a.length; } return out; }
function b64u(buf) { let s = ''; new Uint8Array(buf).forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
function rand(n) { return b64u(crypto.getRandomValues(new Uint8Array(n))); }
function safeEqual(a, b) { if (typeof a !== 'string' || a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
