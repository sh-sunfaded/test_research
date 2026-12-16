'use strict';
// 実験7b: 決めた v9 の内訳（設計データのみ）。部品を1つずつ外したときの判定込みコスト比と、外れの一覧。
const L = require('./lib'), E = require('./eval9'), V9 = require('./v9'), Sel = require('./selector'), fs = require('fs');
const Ns = [200, 500, 1000, 2000, 5000, 20000, 100000], cases = [];
for (const N of Ns) for (let sd = 1; sd <= 30; sd++) for (const nm of Object.keys(L.SETS.P19)) cases.push([nm, N, sd]);
for (const N of [1000, 5000, 20000]) for (let sd = 1; sd <= 10; sd++) for (const nm of Object.keys(L.SETS.A)) cases.push([nm, N, sd]);
const meanJ = rows => { const v = Ns.map(N => rows.filter(r => r.N === N)).filter(x => x.length).map(E.summ); return v.reduce((p, x) => p + x.ratioJ, 0) / v.length; };
const out = {};
const base = V9.chooseV9;
function variant(label, choose, over) {
  L.setV9(choose); const rows = E.rowsFor(cases, 'v9', over); L.setV9(base);
  const s = E.summ(rows); out[label] = { meanRatioJ: meanJ(rows), hit: s.hitRate, worst: s.worst, byN: Object.fromEntries(Ns.map(N => [N, E.summ(rows.filter(r => r.N === N))])) };
  console.log(label.padEnd(40), 'mean+J', out[label].meanRatioJ.toFixed(4), 'hit', (s.hitRate * 100).toFixed(1) + '%', 'worst', s.worst.toFixed(2));
  return rows;
}
// 部品 (1) を外す: 挿入を選んだら予算なしの挿入（g を巨大に）
const rows = variant('v9 (final)', base, {});
variant('- (1) guard (plain insertion)', base, { g: 1e12 });
variant('- (2) keep avgRun>100 for insertion', (mt, pr, n, k, c) => (mt.avgRun <= 100 * k && mt.invRatio * (n - 1) / 2 < Math.log2(n) - 2 && pr.getWinv() < 0.35) ? (mt.maxRun > 40 * k || pr.turn <= 2 / Sel.minrunOf(n) ? 'timsort' : 'merge') : base(mt, pr, n, k, c), {});
variant('- (3) saw rule as v8', (mt, pr, n, k, c) => { const r = base(mt, pr, n, k, c); const mr = Sel.minrunOf(n); if (r === 'timsort' && pr.turn < 0.1 && mt.invRatio > 0.2 && mt.avgRun < 10 * k && pr.getWinv() < 0.05 && !(mt.invRatio * (n - 1) / 2 < Math.log2(n) - 2)) return 'merge'; return r; }, {});
variant('- (4) judge size fixed (240pts, m32)', base, { perOf: () => 80, mOf: () => 32 });
// 外れの一覧
const miss = {};
for (const r of rows.filter(r => !r.hit)) { const k = `${r.name}@${r.N}`; (miss[k] ||= { n: 0, picks: new Set(), best: new Set(), loss: 0 }); miss[k].n++; miss[k].picks.add(r.pick); miss[k].best.add(r.winners.join('/')); miss[k].loss += r.chosen / r.best; }
const ml = Object.entries(miss).map(([k, v]) => [k, v.n, [...v.picks].join(','), [...v.best].join(','), (v.loss / v.n).toFixed(3)]).sort((a, b) => b[1] - a[1]);
console.log('misses (pattern@N count pick best meanLoss):'); for (const m of ml) console.log('  ', m.join('  '));
const worst = rows.slice().sort((a, b) => b.chosen / b.best - a.chosen / a.best).slice(0, 8);
console.log('worst:', worst.map(r => `${r.name}@${r.N}s${r.seed} ${r.pick} x${(r.chosen / r.best).toFixed(2)}`).join(' | '));
out.misses = ml; out.worst = worst;
E.save(); fs.writeFileSync(__dirname + '/results/exp7b_v9_ablation.json', JSON.stringify(out));
