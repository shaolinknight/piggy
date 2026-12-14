// v24: the sheet script reads the savings section at the foot of each year's tab (each account's amount under every
// month, and what was used beside it), in both layouts the owner's sheet has used.   node tests/script/savings-grid.test.js
'use strict';
var fs = require('fs'), path = require('path'), assert = require('assert');
var fake = require('./fake-gas');
var src = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'script.txt'), 'utf8').replace("var PASSCODE = 'CHANGE-ME';", "var PASSCODE = 'test';");
var checks = 0;
function check(name, fn) { fn(); checks++; console.log('  ok  ' + name); }
function pull(sheets) {
  var env = fake.install(sheets), names = Object.keys(env.globals);
  var api = new Function(names.join(','), src + '\nreturn { route_: route_ };').apply(null, names.map(function (n) { return env.globals[n]; }));
  var r = api.route_({ action: 'pull', pass: 'test', fresh: '1' });
  assert.ok(r.ok, r.error);
  return r;
}
// month headers in every other column: the amount under the month, "used" beside it
function wide(lead, cells) { var r = lead.slice(); cells.forEach(function (c) { r.push(c[0], c[1]); }); return r; }
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var head = wide([''], MONTHS.map(function (m) { return [m, '']; }));
function months(f) { var a = []; for (var m = 0; m < 12; m++) a.push(f(m)); return a; }

// 2026 layout: "savings account balance", a "Current / used" row, then one row per account, then "total used"
var g26 = new fake.Sheet('2026 spending', 1, [
  head,
  wide(['paychecks'], months(function () { return [3000, '']; })),
  ['summary'],
  wide(['total revenue'], months(function () { return [3000, '']; })),
  [],
  wide(['savings account balance'], months(function () { return ['Current', 'used']; })),
  wide(['savings'], months(function (m) { return [m < 10 ? 1345 : 1645, m === 0 ? 4880 : '']; })),
  wide(['travel savings'], months(function (m) { return [m < 4 ? 3318 : m < 10 ? 2318 : 2818, m === 4 ? 1000 : '']; })),
  wide(['total used'], months(function (m) { return ['', m === 0 ? 4880 : 0]; })),
  [],
  ['trip expenses'],
  ['', '', 'JAPAN', 986]
]);
// 2024 layout: "savings amounts" with "running total / used", labels in a later column
var g24 = new fake.Sheet('2024', 2, [
  ['', 'averages', 'goal', ''].concat(['jan', 'over/under', 'feb', '', 'mar', '', 'apr', '', 'may', '', 'june', '', 'july', '', 'aug', '', 'sept', '', 'oct', '', 'nov', '', 'dec', '']),
  ['', '', '', 'groceries'].concat(months(function () { return [300, 0]; }).reduce(function (a, b) { return a.concat(b); }, [])),
  ['', '', '', 'summary'],
  ['', '', '', 'savings amounts'].concat(months(function () { return ['running total', 'used']; }).reduce(function (a, b) { return a.concat(b); }, [])),
  ['', '', '', 'travel fund'].concat(months(function (m) { return [m === 2 ? 3630 : 2000, m === 2 ? 200 : '']; }).reduce(function (a, b) { return a.concat(b); }, [])),
  ['', '', '', 'total used'],
  ['', '', '', 'trip expenses']
]);
var budget = new fake.Sheet('app budget', 3, [['starting', 'group', 'category', 'monthly amount', 'notes'], [new Date(2026, 0, 1), 'savings', 'savings', 300, '']]);
var r = pull([g26, g24, budget]);
var y26 = r.grids.filter(function (g) { return g.y === 2026; })[0], y24 = r.grids.filter(function (g) { return g.y === 2024; })[0];

check('2026: each account with its amount per month and what was used', function () {
  assert.deepStrictEqual(y26.bal.map(function (b) { return b[0]; }), ['savings', 'travel savings']);
  assert.strictEqual(y26.bal[0][1][0], 1345); assert.strictEqual(y26.bal[0][2][0], 4880);
  assert.strictEqual(y26.bal[1][1][10], 2818); assert.strictEqual(y26.bal[1][2][4], 1000);
});
check('2026: the spending rows are as before (nothing from the savings or trips section)', function () {
  assert.deepStrictEqual(y26.rows.map(function (x) { return x[1]; }), ['paychecks']);
});
check('2024: "savings amounts" with "running total" is read too', function () {
  assert.deepStrictEqual(y24.bal.map(function (b) { return b[0]; }), ['travel fund']);
  assert.strictEqual(y24.bal[0][1][2], 3630); assert.strictEqual(y24.bal[0][2][2], 200);
  assert.deepStrictEqual(y24.rows.map(function (x) { return x[1]; }), ['groceries']);
});
console.log(checks + ' checks passed');
