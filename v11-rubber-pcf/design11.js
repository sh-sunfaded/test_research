'use strict';
// design11.js — v11 の閾値を設計用データ（results/v11feat_design.json, 4170 ケース）だけで決めたときのグリッド探索。
// 各ケースのコストは表から組み立てる（T*, PCF, v10_1 の予算つき挿入の値、判定コスト）。結果: results/design11_grid.json
const fs = require('fs'), path = require('path');
const R = JSON.parse(fs.readFileSync(path.join(__dirname, 'results', 'v11feat_design.json')));
function cost(r, p) { // [整列コスト, 判定コスト, 選択]
  if (r.N < p.N0) return [r.T, 0, 'tim'];
  let j = r.baseJudge; const est = r.inv * (r.N - 1) / 2;
  if (est < Math.log2(r.N) - 2) {
    if (r.N < 2000) return [r.T, j, 'tim']; // N < 2000 では挿入の値が表にないので T*（v10_1 も N < 2000 は挿入を使わない）
    j += r.winvExtra; if (r.winv < 0.35) return [r.v10_1, j, 'ins']; return [r.T, j, 'tim'];
  }
  j += r.vcost;
  if (r.inv <= p.invHi && (r.turn >= p.turn || r.dup >= p.dup) && r.vmax8 <= p.vmax) return [r.pcf, j, 'pcf'];
  return [r.T, j, 'tim'];
}
function ev(p, rows = R) {
  let sc = 0, sj = 0, so4 = 0, w = 0, hit = 0;
  for (const r of rows) { const [c, j] = cost(r, p); sc += c; sj += j; so4 += r.O4; w = Math.max(w, (c + j) / r.O4); if (c <= r.O4) hit++; }
  return { vsO4J: (sc + sj) / so4, worstO4J: w, hitO4: hit / rows.length };
}
module.exports = { cost, ev };
if (require.main === module) {
  const res = [];
  for (const N0 of [200, 500, 1000, 2000]) for (const invHi of [0.7, 0.8, 0.9]) for (const turn of [0.3, 0.4, 0.5, 9]) for (const dup of [0.2, 0.3, 0.5, 9]) for (const vmax of [0.7, 0.8, 0.9, 1.01])
    res.push({ p: { N0, invHi, turn, dup, vmax }, ...ev({ N0, invHi, turn, dup, vmax }) });
  res.sort((a, b) => a.vsO4J - b.vsO4J);
  const v10_1 = { vsO4J: R.reduce((s, r) => s + r.v10_1 + r.v10_1j, 0) / R.reduce((s, r) => s + r.O4, 0) };
  const chosen = { N0: 2000, invHi: 0.8, turn: 0.4, dup: 0.3, vmax: 0.9 };
  const out = { top: res.slice(0, 20), chosen: { p: chosen, ...ev(chosen) }, byN0: [200, 500, 1000, 2000].map(N0 => ({ N0, ...ev({ ...chosen, N0 }) })), v10_1 };
  fs.writeFileSync(path.join(__dirname, 'results', 'design11_grid.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.top.slice(0, 5))); console.log('chosen', JSON.stringify(out.chosen)); console.log(JSON.stringify(out.byN0)); console.log('v10_1', JSON.stringify(v10_1));
}
