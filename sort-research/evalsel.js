'use strict';
// evalsel.js — 選択器の評価ハーネス（データ生成と4種の計測をキャッシュして、選択器ごとに採点）
const P = require('./patterns'), Sel = require('./selector'), M = require('./measure');
function buildCases({ N, seeds, names, gens }) {
  const cases = [];
  for (let seed = seeds[0]; seed <= seeds[1]; seed++) for (const name of names) {
    const base = gens[name](N, P.mulberry32(seed * 1000003 + N));
    const res = M.runAll(base, { seed });
    cases.push({ N, seed, name, base, res, best: M.best(res) });
  }
  return cases;
}
// selector: (array) => {pick, cost}
function score(cases, selector) {
  let hits = 0, ratioSum = 0, chosen = 0, bestSum = 0, costSum = 0, costFastSum = 0;
  const perName = {};
  for (const c of cases) {
    const { pick, cost, costFast } = selector(c.base);
    const hit = c.best.winners.includes(pick);
    const r = c.res[pick].cmp / c.best.min;
    hits += hit; ratioSum += r; chosen += c.res[pick].cmp; bestSum += c.best.min; costSum += cost || 0; costFastSum += costFast || 0;
    const p = perName[c.name] || (perName[c.name] = { n: 0, hits: 0, picks: {} });
    p.n++; p.hits += hit; p.picks[pick] = (p.picks[pick] || 0) + 1;
  }
  return { cases: cases.length, hitRate: hits / cases.length, meanRatio: ratioSum / cases.length, totalRatio: chosen / bestSum, totalWithCost: (chosen + costSum) / bestSum, totalWithFastCost: (chosen + costFastSum) / bestSum, perName };
}
// cost: 指標計算の比較回数（v5 の素朴な全ペア計算）、costFast: 同じ指標を O(s log s) で計算した場合
const SELECTORS = {
  v5: a => { const m = Sel.metrics(Sel.sampleStrided(a, 3, 80, 'int')); return { pick: Sel.chooseV5(m), cost: m.cost, costFast: m.costFast }; },
  v6: a => { const m = Sel.metrics(Sel.sampleStrided(a, 3, 80, 'int')); const pr = Sel.localProbe(a); const pick = Sel.chooseV6(m, pr, a.length); return { pick, cost: m.cost + pr.cost, costFast: m.costFast + pr.cost }; },
  always_merge: () => ({ pick: 'merge', cost: 0, costFast: 0 }),
  always_timsort: () => ({ pick: 'timsort', cost: 0, costFast: 0 }),
};
module.exports = { buildCases, score, SELECTORS };
