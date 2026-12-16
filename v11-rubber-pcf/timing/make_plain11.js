'use strict';
// make_plain11.js — 実時間計測用に、計数を外した版を作る。
//  boost_plain.js: v10 の make_plain.js と同じ変換（ctr.c++ を消す）。
//  pcf_plain.js  : pcf.js から ctr.c++ と ctr.ops への加算を消し、退避先を boost_plain の T* にしたもの。アルゴリズムは同じ。
require('./make_plain');
const fs = require('fs');
let s = fs.readFileSync(__dirname + '/../pcf.js', 'utf8');
s = s.replace("require('./boost')", "require('./boost_plain')").replace("require('./patterns')", "require('../patterns')");
s = s.replace(/ctr\.c\+\+;\s*/g, '').replace(/ctr\.c\+\+/g, '0');
s = s.replace(/if \(ctr\) \{ ctr\.ops \+= [^}]*\}/g, '').replace(/ctr\.ops \+= n;/g, '');
s = '// 自動生成（make_plain11.js）。編集しないこと。\n' + s;
fs.writeFileSync(__dirname + '/pcf_plain.js', s);
console.log('pcf_plain: ctr.c left', (s.match(/ctr\.c\b/g) || []).length, 'ctr.ops left', (s.match(/ctr\.ops/g) || []).length);
