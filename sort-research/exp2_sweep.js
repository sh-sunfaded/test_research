'use strict';
// 実験2: 攪乱率スイープ（昇順ベース / 逆順ベース）で merge と Timsort風 の優劣が入れ替わる点を調べる
const P = require('./patterns'), Sel = require('./selector'), M = require('./measure'), S = require('./sorts');
const fs = require('fs');
const N = +(process.argv[2] || 5000);
function perturb(a, pct, rng) { const swaps = Math.round(a.length * pct / 100 / 2); for (let s = 0; s < swaps; s++) { const i = Math.floor(rng() * a.length), j = Math.floor(rng() * a.length); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function trueRuns(a) { return Sel.runsOf(a); }
const rows = [];
for (const base of ['asc', 'desc']) for (const pct of [0.1, 0.2, 0.5, 1, 2, 3, 5, 10, 20, 50]) {
  const agg = { base, pct, merge: 0, tim: 0, timBin: 0, ins: 0, trueAvgRun: 0, sAvgRun: 0, sMaxRun: 0, timWins: 0 };
  const K = 10;
  for (let seed = 1; seed <= K; seed++) {
    const a0 = Array.from({ length: N }, (_, i) => base === 'asc' ? i : N - 1 - i);
    const a = perturb(a0, pct, P.mulberry32(seed * 31 + Math.round(pct * 100)));
    const res = M.runAll(a, { variants: true, seed });
    const tr = trueRuns(a); const m = Sel.metrics(Sel.sampleStrided(a, 3, 80, 'int'));
    agg.merge += res.merge.cmp / K; agg.tim += res.timsort.cmp / K; agg.timBin += res.timsort_binary.cmp / K; agg.ins += res.insertion.cmp / K;
    agg.trueAvgRun += N / tr.length / K; agg.sAvgRun += m.avgRun / K; agg.sMaxRun += m.maxRun / K;
    if (res.timsort.cmp < res.merge.cmp) agg.timWins++;
  }
  rows.push(agg);
  console.log(base, String(pct).padStart(4), 'merge', agg.merge.toFixed(0).padStart(6), 'tim', agg.tim.toFixed(0).padStart(6), 'timBin', agg.timBin.toFixed(0).padStart(6), 'timWins', agg.timWins + '/10', 'trueAvgRun', agg.trueAvgRun.toFixed(1), 'sampleAvgRun', agg.sAvgRun.toFixed(1), 'sMaxRun', agg.sMaxRun.toFixed(0));
}
fs.writeFileSync(`results/exp2_sweep_N${N}.json`, JSON.stringify(rows, null, 1));
console.log('minrun', S.computeMinrun(N));
