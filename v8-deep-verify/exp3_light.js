'use strict';
// 実験3: 判定の軽量化。標本 240/120/60 点 × 窓 32/16/8 × 閾値の正規化あり/なし。
// 判定コストは「共有マージ法 + winv は必要なときだけ」で数え、比較のため元の数え方（マージ法 + winv 常時）も出す。
const L = require('./lib'), fs = require('fs');
const names = Object.keys(L.P19), seeds = L.range(1, 30), Ns = [1000, 5000, 20000, 100000];
const out = [];
for (const per of [80, 40, 20]) for (const m of [32, 16, 8]) for (const norm of [false, true]) {
  const line = { per, s: per * 3, m, norm, byN: {} };
  for (const N of Ns) {
    const lite = L.summarize(L.evaluate({ names, seeds, Ns: [N] }, { per, m, norm, lazyWinv: true, costMethod: 'shared' }));
    const orig = L.summarize(L.evaluate({ names, seeds, Ns: [N] }, { per, m, norm, lazyWinv: false, costMethod: 'merge' }));
    line.byN[N] = { hitRate: lite.hitRate, ratioChosen: lite.ratioChosen, ratioLite: lite.ratioWithJudge, ratioOrigCost: orig.ratioWithJudge, judgeLite: lite.judgePerCase, judgeOrig: orig.judgePerCase, ratioMerge: lite.ratioMerge };
  }
  out.push(line);
  console.log(`s=${line.s} m=${m} norm=${norm ? 'Y' : 'N'} | ` + Ns.map(N => { const b = line.byN[N]; return `N${N}: hit ${(b.hitRate * 100).toFixed(1)} r ${b.ratioChosen.toFixed(3)} +J ${b.ratioLite.toFixed(3)} (J ${b.judgeLite.toFixed(0)}/${b.judgeOrig.toFixed(0)})`; }).join(' | '));
}
fs.writeFileSync(__dirname + '/results/exp3_light.json', JSON.stringify(out, null, 1));
