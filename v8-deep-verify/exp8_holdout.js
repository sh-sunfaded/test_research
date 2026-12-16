'use strict';
// 実験8: ホールドアウト評価（v9 凍結後に一度だけ実行。SPLIT.md）。
// H1 = 19パターン + 群A、シード 31〜60、N ∈ {700, 3000, 10000, 50000}
// H2 = 群B + 前回追加7パターン、シード 1〜30、N ∈ {700, 3000, 5000, 10000, 50000}
// v8 は判定コストを2通り: 元の方式（'merge'、winv を常に計算）と軽量版（'shared'、winv は必要なときだけ。選ぶソートは同じ）。
const L = require('./lib'), E = require('./eval9'), fs = require('fs');
const H = {
  H1: { names: [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)], seeds: L.range(31, 60), Ns: [700, 3000, 10000, 50000] },
  H2: { names: [...Object.keys(L.SETS.B), ...Object.keys(L.SETS.OLDX)], seeds: L.range(1, 30), Ns: [700, 3000, 5000, 10000, 50000] },
};
const out = {};
for (const [hn, h] of Object.entries(H)) {
  const cases = []; for (const N of h.Ns) for (const sd of h.seeds) for (const nm of h.names) cases.push([nm, N, sd]);
  const t = Date.now();
  const r8 = E.rowsFor(cases, 'v8', {}, true), r9 = E.rowsFor(cases, 'v9');
  // v8 の元の判定コスト
  const j8orig = cases.map(([nm, N, sd]) => L.judge(L.makeArray(nm, N, sd), { costMethod: 'merge' }, 4241 + sd).cost);
  r8.forEach((r, i) => { r.judgeOrig = j8orig[i]; });
  out[hn] = { byN: {}, perName: {} };
  for (const N of h.Ns) {
    const a8 = r8.filter(r => r.N === N), a9 = r9.filter(r => r.N === N), s8 = E.summ(a8), s9 = E.summ(a9);
    const orig = (a8.reduce((p, r) => p + r.chosen + r.judgeOrig, 0)) / a8.reduce((p, r) => p + r.best, 0);
    out[hn].byN[N] = { v8: s8, v8origJ: orig, v9: s9 };
    console.log(`${hn} N=${N}: v8 hit ${(s8.hitRate * 100).toFixed(1)}% ratio ${s8.ratio.toFixed(3)} +J(orig) ${orig.toFixed(3)} +J(lite) ${s8.ratioJ.toFixed(3)} worst ${s8.worst.toFixed(2)} | v9 hit ${(s9.hitRate * 100).toFixed(1)}% ratio ${s9.ratio.toFixed(3)} +J ${s9.ratioJ.toFixed(3)} worst ${s9.worst.toFixed(2)} | merge ${s8.merge.toFixed(3)} tim ${s8.tim.toFixed(3)} gallopTim ${s8.gallop.toFixed(3)}`);
  }
  for (const nm of h.names) {
    const a8 = r8.filter(r => r.name === nm), a9 = r9.filter(r => r.name === nm);
    const f = rows => ({ hit: rows.filter(r => r.hit).length, n: rows.length, ratio: rows.reduce((p, r) => p + r.chosen, 0) / rows.reduce((p, r) => p + r.best, 0), worst: Math.max(...rows.map(r => r.chosen / r.best)), picks: [...new Set(rows.map(r => r.pick))].join(','), best: [...new Set(rows.map(r => r.winners.join('/')))].join(',') });
    out[hn].perName[nm] = { v8: f(a8), v9: f(a9) };
    const p = out[hn].perName[nm];
    if (p.v8.hit < p.v8.n || p.v9.hit < p.v9.n) console.log(`   ${nm.padEnd(22)} v8 ${p.v8.hit}/${p.v8.n} x${p.v8.ratio.toFixed(3)} worst ${p.v8.worst.toFixed(2)} [${p.v8.picks}] | v9 ${p.v9.hit}/${p.v9.n} x${p.v9.ratio.toFixed(3)} worst ${p.v9.worst.toFixed(2)} [${p.v9.picks}] | best ${p.v8.best}`);
  }
  const all8 = E.summ(r8), all9 = E.summ(r9);
  out[hn].all = { v8: all8, v9: all9, v8origJ: r8.reduce((p, r) => p + r.chosen + r.judgeOrig, 0) / r8.reduce((p, r) => p + r.best, 0) };
  out[hn].rows = { v8: r8.map(r => [r.name, r.N, r.seed, r.pick, r.chosen, r.best, r.judge, r.judgeOrig, r.merge, r.timsort, r.gallop]), v9: r9.map(r => [r.name, r.N, r.seed, r.pick, r.chosen, r.judge]) };
  console.log(`${hn} ALL: v8 hit ${(all8.hitRate * 100).toFixed(1)}% +J(orig) ${out[hn].all.v8origJ.toFixed(3)} +J(lite) ${all8.ratioJ.toFixed(3)} worst ${all8.worst.toFixed(2)} | v9 hit ${(all9.hitRate * 100).toFixed(1)}% +J ${all9.ratioJ.toFixed(3)} worst ${all9.worst.toFixed(2)} | merge ${all8.merge.toFixed(3)} tim ${all8.tim.toFixed(3)} gallop ${all8.gallop.toFixed(3)} (${((Date.now() - t) / 1000).toFixed(0)}s)`);
  E.save();
}
fs.writeFileSync(__dirname + '/results/exp8_holdout.json', JSON.stringify(out));
