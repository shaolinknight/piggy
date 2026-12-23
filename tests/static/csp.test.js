// The page must carry the fingerprint of the script it ships with (else the browser refuses it and Piggy is blank).
'use strict';
var fs = require('fs'), assert = require('assert'), csp = require('../support/csp');
var html = fs.readFileSync(csp.FILE, 'utf8');
assert.strictEqual(csp.scripts(html).length, 1, 'one inline script');
assert.ok(!/script-src [^;]*unsafe-/.test(html.slice(0, 4000)), 'no unsafe- in script-src');
assert.strictEqual(csp.rehash(html), html, 'the script changed: run `npm run csp` in tests/ to update its fingerprint');
console.log('  ok  the page allows exactly the script it ships with');
