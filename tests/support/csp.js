// The page's Content-Security-Policy names its one script by fingerprint (SHA-256), so the browser runs that script and
// nothing else. Any change to the script changes the fingerprint: `npm run csp` (in tests/) writes the new one.
// With an old one the app stays blank, so tests/static/csp.test.js and every browser test fail until it's right.
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var FILE = path.join(__dirname, '..', '..', 'public', 'index.html');
var RE = /script-src 'sha256-[^;]*/;

function scripts(html) { return html.match(/<script>[\s\S]*?<\/script>/g) || []; }
function hashOf(tag) { return "'sha256-" + crypto.createHash('sha256').update(tag.slice('<script>'.length, -'</script>'.length), 'utf8').digest('base64') + "'"; }
// the page with the right fingerprint in it (a test's copy may have more than one script: perf/run.js adds a timing one)
function rehash(html) { return RE.test(html) && scripts(html).length ? html.replace(RE, function () { return 'script-src ' + scripts(html).map(hashOf).join(' '); }) : html; }

module.exports = { rehash: rehash, scripts: scripts, FILE: FILE };
if (require.main === module) {
  var was = fs.readFileSync(FILE, 'utf8'), now = rehash(was);
  if (now !== was) fs.writeFileSync(FILE, now);
  console.log(now !== was ? 'fingerprint updated' : 'fingerprint already right');
}
