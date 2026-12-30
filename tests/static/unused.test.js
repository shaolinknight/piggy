// Two things that have gone wrong before, checked by reading the code. No dependencies. node tests/static/unused.test.js
//  1. Code nothing uses any more: functions never called, button handlers no button points at, styles no element has.
//  2. A bill's own amount (b.a) on screen: with a due date in hand it has to be billAmt(b, d), or a budget changed for a
//     month ahead shows the old amount (2.87).
'use strict';
var fs = require('fs'), path = require('path'), assert = require('assert');
var page = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'index.html'), 'utf8');
var js = page.slice(page.lastIndexOf('<script>') + 8, page.lastIndexOf('</script>'));
var css = page.slice(page.indexOf('<style'), page.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\/|url\([^)]*\)/g, '');
var rest = page.slice(page.indexOf('</style>'));
var words = {}, code = js.replace(/(^|\s)\/\/.*$/gm, '$1');
(code.match(/[A-Za-z_$][\w$]*/g) || []).forEach(function (w) { words[w] = (words[w] || 0) + 1; });
function all(re, s) { var out = [], m; while ((m = re.exec(s))) out.push(m[1]); return out; }
function uses(w) { return (rest.match(new RegExp('(^|[^\\w-])' + w + '(?![\\w-])', 'g')) || []).length; }

var fns = all(/^function ([\w$]+)\(/gm, js), seen = {};
assert.deepStrictEqual(fns.filter(function (f) { return words[f] === 1; }), [], 'functions nothing calls');
assert.deepStrictEqual(fns.filter(function (f) { var twice = seen[f]; seen[f] = 1; return twice; }), [], 'functions written twice');
console.log('  ok  all ' + fns.length + ' functions are used, and each is written once');

var clicks = js.slice(js.indexOf('function clickNav('));
var cases = all(/case '([a-z][a-z0-9_]+)':/g, clicks);
assert.deepStrictEqual(cases.filter(function (c) { return uses(c) < 2; }), [], 'handlers no button points at');
console.log('  ok  every handler has something pointing at it');

var cls = Object.keys(all(/\.([a-zA-Z][\w-]*)/g, css).reduce(function (o, c) { o[c] = 1; return o; }, {}));
var built = /^sp-(spring|summer|autumn|winter)$/;             // splash: 'sp-' + season
assert.deepStrictEqual(cls.filter(function (c) { return !built.test(c) && !uses(c); }), [], 'styles no element has');
console.log('  ok  all ' + cls.length + ' style names are used');

var old = js.split('\n').filter(function (l) { return /(money|fmtAmt)\((x|m|pb)?\.?b\.a\b/.test(l) && /recur|bill/i.test(l); });
assert.deepStrictEqual(old, [], 'a bill\'s own amount on screen: use billAmt(b, dueDate)');
console.log('  ok  bills are shown at what they cost on their due date');
