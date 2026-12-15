'use strict';
// 実験4（追加実験）: サンプル数・ブロック数の感度、run長の標準偏差、メモリ使用量、選択コスト
const P = require('./patterns'), E = require('./evalsel'), Sel = require('./selector'), M = require('./measure');
const fs = require('fs');
const out = {};
const design = E.buildCases({ N: 5000, seeds: [1, 10], names: P.NAMES, gens: P.PATTERNS });
const hold = E.buildCases({ N: 5000, seeds: [11, 40], names: P.NAMES, gens: P.PATTERNS });

// (a) サンプル数・ブロック数。閾値は v5/v6 のまま（サンプル数に合わせた調整はしない）
const mk = (B, per, which) => a => {
  const m = Sel.metrics(Sel.sampleStrided(a, B, per, 'int'));
  if (which === 'v5') return { pick: Sel.chooseV5(m), cost: m.cost, costFast: m.costFast };
  const pr = Sel.localProbe(a); const pick = Sel.chooseV6(m, pr, a.length);
  return { pick, cost: m.cost + pr.cost, costFast: m.costFast + pr.cost };
};
const configs = [
  ['s=63 (3×21)', 3, 21], ['s=240 (3×80)', 3, 80], ['s=999 (3×333)', 3, 333],
  ['s=240 (5×48)', 5, 48], ['s=240 (10×24)', 10, 24],
];
out.sampling = {};
console.log('== (a) サンプル数・ブロック数（N=5000）');
for (const [label, B, per] of configs) for (const which of ['v5', 'v6']) {
  const rd = E.score(design, mk(B, per, which)), rh = E.score(hold, mk(B, per, which));
  const miss = r => Object.entries(r.perName).filter(([, v]) => v.hits < v.n).map(([k, v]) => `${k}:${v.n - v.hits}/${v.n}`).join(' ');
  out.sampling[`${label} ${which}`] = { design: rd, holdout: rh };
  console.log(label.padEnd(15), which, 'design', (rd.hitRate * 100).toFixed(1) + '%', 'holdout', (rh.hitRate * 100).toFixed(1) + '%',
    'total', rh.totalRatio.toFixed(3), '+sel(naive)', rh.totalWithCost.toFixed(3), '+sel(fast)', rh.totalWithFastCost.toFixed(3), '| miss(design):', miss(rd));
}

// (b) run長の標準偏差 runStd と run数（s=240, 3ブロック）。パターンごとの平均
console.log('\n== (b) 標本の run 長の標準偏差（N=5000, seed 1-10 平均）');
out.runStd = {};
for (const name of P.NAMES) {
  const cs = design.filter(c => c.name === name);
  const ms = cs.map(c => Sel.metrics(Sel.sampleStrided(c.base, 3, 80, 'int')));
  const avg = k => ms.reduce((p, m) => p + m[k], 0) / ms.length;
  const winners = [...new Set(cs.flatMap(c => c.best.winners))].join('/');
  out.runStd[name] = { avgRun: avg('avgRun'), runStd: avg('runStd'), cv: avg('runStd') / avg('avgRun'), maxRun: avg('maxRun'), winners };
  console.log(name.padEnd(14), 'avgRun', avg('avgRun').toFixed(1).padStart(6), 'runStd', avg('runStd').toFixed(1).padStart(6), 'CV', (avg('runStd') / avg('avgRun')).toFixed(2), 'maxRun', avg('maxRun').toFixed(0).padStart(4), 'best', winners);
}

// (c) メモリ: 補助配列のピーク要素数と再帰深さ（seed 1）
console.log('\n== (c) メモリ（N=5000, seed 1）: aux=補助配列のピーク要素数, depth=再帰深さのピーク');
out.memory = {};
for (const c of design.filter(c => c.seed === 1)) {
  const r = M.runAll(c.base, { seed: 1, variants: true });
  out.memory[c.name] = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { aux: v.aux, depth: v.depth }]));
  console.log(c.name.padEnd(14), ['merge', 'quick', 'timsort', 'timsort_gallop', 'quick_random'].map(k => `${k} aux=${r[k].aux} d=${r[k].depth}`).join(' | '));
}

// (d) 選択コストの N 依存（v6, 指標計算の比較回数 / 最良ソートの比較回数）
console.log('\n== (d) 選択コスト（v6, seed 1-3, 18パターン合計）');
out.selCost = {};
for (const N of [1000, 5000, 20000, 100000]) {
  const cs = E.buildCases({ N, seeds: [1, 3], names: P.NAMES, gens: P.PATTERNS });
  const r = E.score(cs, E.SELECTORS.v6);
  const best = cs.reduce((p, c) => p + c.best.min, 0);
  out.selCost[N] = { total: r.totalRatio, naive: r.totalWithCost, fast: r.totalWithFastCost };
  console.log('N=' + N, 'chosen/best', r.totalRatio.toFixed(3), '+sel(naive)', r.totalWithCost.toFixed(3), '+sel(fast)', r.totalWithFastCost.toFixed(3));
}
fs.writeFileSync('results/exp4_extra.json', JSON.stringify(out, null, 1));
