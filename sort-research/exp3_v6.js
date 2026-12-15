'use strict';
// 実験3: v5 と v6（と途中段階）を、設計用データと検証用データで比べる
const P = require('./patterns'), E = require('./evalsel');
const fs = require('fs');
const sets = {
  'design: N=5000, seed 1-10, 18pat': { N: 5000, seeds: [1, 10], names: P.NAMES, gens: P.PATTERNS },
  'holdout: N=5000, seed 11-40, 18pat': { N: 5000, seeds: [11, 40], names: P.NAMES, gens: P.PATTERNS },
  'holdout: N=1000, seed 1-20, 18pat': { N: 1000, seeds: [1, 20], names: P.NAMES, gens: P.PATTERNS },
  'holdout: N=20000, seed 1-10, 18pat': { N: 20000, seeds: [1, 10], names: P.NAMES, gens: P.PATTERNS },
  'holdout: N=100000, seed 1-3, 18pat': { N: 100000, seeds: [1, 3], names: P.NAMES, gens: P.PATTERNS },
  'holdout: N=5000, seed 1-10, extra7': { N: 5000, seeds: [1, 10], names: Object.keys(P.EXTRA), gens: P.EXTRA },
};
const out = {};
for (const [label, cfg] of Object.entries(sets)) {
  const t0 = Date.now();
  const cases = E.buildCases(cfg);
  out[label] = {};
  console.log(`\n== ${label} (${cases.length} cases, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  for (const [sn, sel] of Object.entries(E.SELECTORS)) {
    const r = E.score(cases, sel); out[label][sn] = r;
    const misses = Object.entries(r.perName).filter(([, v]) => v.hits < v.n).map(([k, v]) => `${k}:${v.n - v.hits}/${v.n}`).join(' ');
    console.log(sn.padEnd(15), 'hit', (r.hitRate * 100).toFixed(1).padStart(5) + '%', ' mean(chosen/best)', r.meanRatio.toFixed(3), ' total', r.totalRatio.toFixed(3), ' +sel(naive)', r.totalWithCost.toFixed(3), ' +sel(fast)', r.totalWithFastCost.toFixed(3), ' miss:', misses);
  }
}
fs.writeFileSync('results/exp3_v6.json', JSON.stringify(out, null, 1));
