'use strict';
// exp5_memory.js — 候補ごとの補助メモリ（設計データ、比較回数と同時に数えたカウンタ）を集計する
// aux = 補助配列の同時ピーク（要素数）、auxTotal = 確保した要素数の合計、allocs = 確保回数、depth = 再帰深さのピーク
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, 'results'), d = {};
for (const t of ['design19_0', 'design19_1', 'design19_2', 'design19_3', 'designA_0']) Object.assign(d, JSON.parse(fs.readFileSync(path.join(R, `cand_${t}.json`))));
const cands = Object.keys(Object.values(d)[0]).filter(k => k !== 'insertion'), out = {};
for (const c of cands) {
  let peakMax = 0, peakSum = 0, totSum = 0, allocSum = 0, depthMax = 0, n = 0, nSum = 0, peakMaxCase = '';
  const byPat = {};
  for (const [k, r] of Object.entries(d)) {
    const [p, N] = k.split('|'), [, aux, auxTotal, allocs, depth] = r[c];
    if (aux / N > peakMax) { peakMax = aux / N; peakMaxCase = k; } peakSum += aux; nSum += +N; totSum += auxTotal; allocSum += allocs; depthMax = Math.max(depthMax, depth); n++;
    const b = byPat[p] = byPat[p] || { aux: 0, N: 0 }; b.aux += aux; b.N += +N;
  }
  out[c] = { peakAuxMaxOverN: +peakMax.toFixed(3), peakAuxMaxCase: peakMaxCase, peakAuxMeanOverN: +(peakSum / nSum).toFixed(3), auxTotalOverN: +(totSum / nSum).toFixed(2), allocsPerCase: +(allocSum / n).toFixed(1), depthMax,
    peakAuxOverNbyPattern: Object.fromEntries(Object.entries(byPat).map(([p, b]) => [p, +(b.aux / b.N).toFixed(3)])) };
  console.log(c.padEnd(22), 'peak/N max', out[c].peakAuxMaxOverN, 'mean', out[c].peakAuxMeanOverN, 'total/N', out[c].auxTotalOverN, 'allocs', out[c].allocsPerCase, 'depth', depthMax);
}
fs.writeFileSync(path.join(R, 'exp5_memory.json'), JSON.stringify(out, null, 1));
