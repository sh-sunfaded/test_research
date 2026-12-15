'use strict';
// 実験0: （timsort = 線形挿入版が本実験の既定） 「Timsort風」等の実装定義とサンプリングの細部で v5 のヒット数がどう変わるか（N=5000, シード1〜10）
const P = require('./patterns'), Sel = require('./selector'), M = require('./measure');
const fs = require('fs');
const N = 5000;
const cache = [];
for (let seed = 1; seed <= 10; seed++) for (const name of P.NAMES) {
  const base = P.PATTERNS[name](N, P.mulberry32(seed * 1000003 + N));
  const res = M.runAll(base, { variants: true, seed });
  const pick = { int: Sel.chooseV5(Sel.metrics(Sel.sampleStrided(base, 3, 80, 'int'))), frac: Sel.chooseV5(Sel.metrics(Sel.sampleStrided(base, 3, 80, 'frac'))) };
  cache.push({ seed, name, res, pick });
}
const out = [];
for (const tim of ['timsort', 'timsort_binary', 'timsort_gallop']) for (const merge of ['merge', 'merge_skip']) for (const stride of ['int', 'frac']) {
  const map = { insertion: 'insertion', merge, quick: 'quick', timsort: tim };
  const hits = {}, missNames = {};
  for (const c of cache) {
    const vals = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, c.res[v].cmp]));
    const mn = Math.min(...Object.values(vals));
    const hit = vals[c.pick[stride]] === mn;
    hits[c.seed] = (hits[c.seed] || 0) + (hit ? 1 : 0);
    if (!hit) missNames[c.name] = (missNames[c.name] || 0) + 1;
  }
  const hv = Object.values(hits);
  const row = { tim, merge, stride, mean: hv.reduce((p, x) => p + x, 0) / hv.length, min: Math.min(...hv), max: Math.max(...hv), missNames };
  out.push(row);
  console.log(tim.padEnd(15), merge.padEnd(11), stride.padEnd(5), 'hits/18 mean', row.mean.toFixed(1), `[${row.min}-${row.max}]`, JSON.stringify(missNames));
}
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync('results/exp0_defs.json', JSON.stringify(out, null, 1));
