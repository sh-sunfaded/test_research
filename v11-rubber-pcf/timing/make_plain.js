'use strict';
// make_plain.js — boost.js から比較回数の計数を外した実時間計測用の版（boost_plain.js）を作る。
// 変換は「ctr.c++」を消し、比較関数 lt を素の x < y にするだけ。アルゴリズムは同じ。メモリの計数（auxAlloc など）は残る（軽い）。
const fs = require('fs');
let s = fs.readFileSync(__dirname + '/../boost.js', 'utf8');
s = s.replace("require('./sorts')", "require('../sorts')");
s = s.replace(/ctr\.c\+\+;\s*/g, '');
s = s.replace(/ctr\.skips = \(ctr\.skips \|\| 0\) \+ 1;\s*/g, '');
s = '// 自動生成（make_plain.js）。編集しないこと。\n' + s;
fs.writeFileSync(__dirname + '/boost_plain.js', s);
console.log('ctr.c left:', (s.match(/ctr\.c\b/g) || []).length);
