// Every button's action (data-act="…") written in the app has a handler (a `case '…':`), so splitting or moving the
// click handling can't leave a button that silently does nothing. (Actions built at run time, like data-act="' + x.act
// + '", are checked by the behaviour tests instead.)        node tests/static/actions.test.js
'use strict';
var fs = require('fs'), path = require('path'), assert = require('assert');
var s = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'index.html'), 'utf8');
var acts = {}, cases = {};
(s.match(/data-act=\\?"([a-z0-9_]+)\\?"/g) || []).forEach(function (m) { acts[m.replace(/.*data-act=\\?"|\\?"$/g, '')] = 1; });
(s.match(/case '([a-z0-9_]+)'/g) || []).forEach(function (m) { cases[m.slice(6, -1)] = 1; });
var missing = Object.keys(acts).filter(function (a) { return !cases[a]; });
assert.deepStrictEqual(missing, [], 'actions with no handler: ' + missing.join(', '));
console.log('  ok  all ' + Object.keys(acts).length + ' button actions have a handler');
