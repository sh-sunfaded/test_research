'use strict';
// 実験7: v9 の設計（設計データだけを使う。SPLIT.md）。
// 目的関数: N ごとの「判定込みコスト比（合計/最良合計）」の平均。ヒット率は参考（コストの重みがないため）。
const L = require('./lib'), E = require('./eval9'), fs = require('fs');
const Ns = [200, 500, 1000, 2000, 5000, 20000, 100000];
const cases = [];
for (const N of Ns) for (let sd = 1; sd <= 30; sd++) for (const nm of Object.keys(L.SETS.P19)) cases.push([nm, N, sd]);
for (const N of [1000, 5000, 20000]) for (let sd = 1; sd <= 10; sd++) for (const nm of Object.keys(L.SETS.A)) cases.push([nm, N, sd]);
const byN = rows => Object.fromEntries([...new Set(rows.map(r => r.N))].map(N => [N, E.summ(rows.filter(r => r.N === N))]));
const score = rows => { const b = byN(rows); const v = Object.values(b); return { meanRatioJ: v.reduce((p, x) => p + x.ratioJ, 0) / v.length, hit: E.summ(rows).hitRate, worst: E.summ(rows).worst, byN: b }; };
const out = {};
function run(label, which, over) {
  const t = Date.now(), rows = E.rowsFor(cases, which, over), s = score(rows); out[label] = s;
  console.log(label.padEnd(34), 'mean+J', s.meanRatioJ.toFixed(4), 'hit', (s.hit * 100).toFixed(1) + '%', 'worst', s.worst.toFixed(2), '| +J by N', Object.entries(s.byN).map(([N, x]) => N + ':' + x.ratioJ.toFixed(3)).join(' '), `(${((Date.now() - t) / 1000).toFixed(0)}s)`);
  return rows;
}
const v8rows = run('v8', 'v8');
const per = { f80: () => 80, n50: n => Math.min(80, Math.max(20, Math.floor(n / 50))), n25: n => Math.min(80, Math.max(20, Math.floor(n / 25))), n100: n => Math.min(80, Math.max(20, Math.floor(n / 100))) };
const ms = { m8: () => 8, m16: () => 16, m32: () => 32, step: n => (n < 5000 ? 8 : 16) };
for (const g of [3, 4, 6]) for (const [pn, pf] of Object.entries(per)) for (const [mn, mf] of Object.entries(ms)) for (const norm of [true, false])
  run(`g${g} ${pn} ${mn} ${norm ? 'norm' : 'raw'}`, 'v9', { g, perOf: pf, mOf: mf, norm });
E.save();
fs.writeFileSync(__dirname + '/results/exp7_v9_design.json', JSON.stringify(out));
