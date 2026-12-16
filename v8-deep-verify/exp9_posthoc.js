'use strict';
// 実験9（事後分析・参考値）: ホールドアウトの結果を見たあとで、v9 の部品 (2)（挿入候補から avgRun>100 を外す）を戻した版を同じホールドアウトで評価する。
// ホールドアウトを見てから決めた変更なので、この数字は汎化性能の推定ではない（次回は新しい検証データで確かめる必要がある）。
const L = require('./lib'), E = require('./eval9'), V9 = require('./v9'), Sel = require('./selector'), fs = require('fs');
const base = V9.chooseV9;
const keepAvgRun = (mt, pr, n, k, c) => {
  const mr = Sel.minrunOf(n);
  if (mt.invRatio * (n - 1) / 2 < Math.log2(n) - 2 && mt.avgRun > 100 * k && pr.getWinv() < 0.35) return 'insertion';
  if (mt.invRatio * (n - 1) / 2 < Math.log2(n) - 2 && pr.getWinv() < 0.35) { // v9 では挿入になっていたもの → 残りの規則へ
    const saved = mt.invRatio; mt.invRatio = Infinity; const r = base(mt, pr, n, k, c); mt.invRatio = saved; return r;
  }
  return base(mt, pr, n, k, c);
};
const H = {
  H1: { names: [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)], seeds: L.range(31, 60), Ns: [700, 3000, 10000, 50000] },
  H2: { names: [...Object.keys(L.SETS.B), ...Object.keys(L.SETS.OLDX)], seeds: L.range(1, 30), Ns: [700, 3000, 5000, 10000, 50000] },
};
const out = {};
for (const [hn, h] of Object.entries(H)) {
  const cases = []; for (const N of h.Ns) for (const sd of h.seeds) for (const nm of h.names) cases.push([nm, N, sd]);
  L.setV9(keepAvgRun); const rows = E.rowsFor(cases, 'v9'); L.setV9(base);
  const s = E.summ(rows); out[hn] = { all: s, byN: Object.fromEntries(h.Ns.map(N => [N, E.summ(rows.filter(r => r.N === N))])) };
  console.log(hn, 'v9 without (2): hit', (s.hitRate * 100).toFixed(1) + '%', '+J', s.ratioJ.toFixed(3), 'worst', s.worst.toFixed(2), '| by N', Object.entries(out[hn].byN).map(([N, x]) => `${N}:${x.ratioJ.toFixed(3)}/${(x.hitRate * 100).toFixed(0)}%`).join(' '));
}
fs.writeFileSync(__dirname + '/results/exp9_posthoc.json', JSON.stringify(out));
