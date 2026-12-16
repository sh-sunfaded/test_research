'use strict';
// eval10.js — 「常に強化版 Timsort」「v9（前回の選択器・前回の候補）」「v10」を同じケースで比べる。
// v10 と v9 は判定から整列まで実際に走らせて比較回数を数える（判定コスト込み）。候補ごとの比較回数は candlib のキャッシュ。
// 使い方: node eval10.js <set> <part> <parts> → results/eval10_<set>_<part>.json（各ケースの行）
const L = require('./lib'), S = require('./sorts'), B = require('./boost'), CL = require('./candlib'), V9 = require('./v9'), V10 = require('./v10');
const fs = require('fs'), path = require('path');
function candRow(set, name, N, seed) {
  for (let p = 0; p < 4; p++) { const c = CL.load(`${set}_${p}`), r = c[`${name}|${N}|${seed}`]; if (r) return CL.cmpOf(r); }
  return CL.cmpOf(CL.measureCase(name, N, seed));
}
function evalCase(set, name, N, seed) {
  const r = candRow(set, name, N, seed), T = r[V10.T_STAR];
  const O4 = Math.min(...CL.O4.map(k => r[k])), O3 = Math.min(r.insertion, T, r.merge_nat), ALL = Math.min(...Object.values(r));
  // v10
  const a10 = CL.makeArray(name, N, seed), c10 = B.newCounter(); const p10 = V10.v10Sort(a10, c10, 4241 + seed); const j10 = c10.judge || 0;
  // v9（前回と同じ: 判定コスト j.cost、挿入なら予算つき挿入 g=4,h=64 → 打ち切ったら Timsort風、merge はトップダウン、timsort は Timsort風）
  const a9 = CL.makeArray(name, N, seed), j9 = L.judge(a9, V9.judgeCfg(N), 4241 + seed);
  let s9; if (j9.pick === 'insertion') { const c = S.newCounter(); S.guardedInsertionSort(a9, c, V9.PARAMS.g, V9.PARAMS.h); s9 = c.c; } else s9 = j9.pick === 'merge' ? r.merge_td : r.tim_lin;
  return { name, N, seed, O4, O3, ALL, T, mergeNat: r.merge_nat, ins: r.insertion, v10: c10.c - j10, v10j: j10, v10pick: p10, v9: s9, v9j: j9.cost, v9pick: j9.pick };
}
function summ(rows) {
  const s = f => rows.reduce((p, r) => p + f(r), 0), mx = f => Math.max(...rows.map(f));
  const o = { cases: rows.length };
  for (const [nm, cost, jc] of [['alwaysT', r => r.T, () => 0], ['v9', r => r.v9, r => r.v9j], ['v10', r => r.v10, r => r.v10j]]) {
    o[nm] = {
      vsO4: s(cost) / s(r => r.O4), vsO4J: (s(cost) + s(jc)) / s(r => r.O4),
      vsO3: s(cost) / s(r => r.O3), vsO3J: (s(cost) + s(jc)) / s(r => r.O3), vsALLJ: (s(cost) + s(jc)) / s(r => r.ALL),
      worstO4J: mx(r => (cost(r) + jc(r)) / r.O4), worstO3J: mx(r => (cost(r) + jc(r)) / r.O3),
      hitO4: rows.filter(r => cost(r) <= r.O4).length / rows.length, hitO3: rows.filter(r => cost(r) <= r.O3).length / rows.length,
      judgePerCase: s(jc) / rows.length,
    };
  }
  o.O3overO4 = s(r => r.O3) / s(r => r.O4); o.ALLoverO3 = s(r => r.ALL) / s(r => r.O3);
  return o;
}
module.exports = { evalCase, summ };
if (require.main === module) {
  const [set, part, parts] = [process.argv[2], +(process.argv[3] || 0), +(process.argv[4] || 1)];
  const cs = CL.casesOf(set).filter((_, i) => i % parts === part), t = Date.now();
  const rows = cs.map(([nm, N, sd]) => evalCase(set, nm, N, sd));
  fs.writeFileSync(path.join(__dirname, 'results', `eval10_${set}_${part}.json`), JSON.stringify(rows));
  console.log(set, part, rows.length, 'cases', ((Date.now() - t) / 1000).toFixed(0) + 's');
}
