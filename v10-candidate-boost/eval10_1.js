'use strict';
// eval10_1.js — 凍結後の追加評価: eval10 の各行に v10.1（実装の誤りを直した版）の列を足す。eval10.js 自体は凍結時のまま。
const fs = require('fs'), path = require('path'), CL = require('./candlib'), B = require('./boost'), V = require('./v10_1');
const [set, part] = [process.argv[2], +(process.argv[3] || 0)];
const f = path.join(__dirname, 'results', `eval10_${set}_${part}.json`), rows = JSON.parse(fs.readFileSync(f));
for (const r of rows) { const a = CL.makeArray(r.name, r.N, r.seed), c = B.newCounter(); r.v10_1pick = V.v10_1Sort(a, c, 4241 + r.seed); r.v10_1j = c.judge || 0; r.v10_1 = c.c - r.v10_1j; for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) throw new Error('unsorted'); }
fs.writeFileSync(f, JSON.stringify(rows)); console.log(set, part, rows.length);
