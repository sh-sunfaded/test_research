'use strict';
// exp5_memory11.js — v10 の exp5_memory.js と同じ集計を PCF について行い、v10 の T*（tim_ada_gal_trim）・merge_nat と並べる。
// 値は比較回数と同時に数えたカウンタ（要素数）: aux = 補助配列の同時ピーク、auxTotal = 確保した要素数の合計、allocs = 確保回数、depth = 再帰の深さ。
// PCF の aux には振り分け用の2配列（バケット番号 n、作業配列 n）と度数配列（γ+2）、退避先の T* の分が入る。
// 各段のバケット境界の配列（γ+2 要素、再帰の間保持）は数えていない（n^{3/4} 程度、レポート 5 章）。
// v11 の行は、ケースごとに選んだ候補の aux（PCF なら PCF、T* なら v10 の T*、挿入はその場で 0、打ち切り後は T*）。設計用データ。
const fs = require('fs'), path = require('path'), E = require('./eval11'), PL = require('./pcflib');
const R = path.join(__dirname, 'results'), v10 = JSON.parse(fs.readFileSync(path.join(R, 'v10_rows', 'exp5_memory_v10.json')));
const rows = E.loadRows(['design19', 'designA']);
let peakMax = 0, peakMaxCase = '', peakSum = 0, nSum = 0, totSum = 0, allocSum = 0, depthMax = 0; const byPat = {};
for (const r of rows) {
  const set = r.N && ['alt3', 'partial_rev20', 'lognormal', 'head_rand10', 'tail_rand10', 'tail_append5'].includes(r.name) ? 'designA' : 'design19';
  const [, , aux, auxTotal, allocs, depth] = PL.pcfRow(set, r.name, r.N, r.seed);
  if (aux / r.N > peakMax) { peakMax = aux / r.N; peakMaxCase = `${r.name}|${r.N}|${r.seed}`; }
  peakSum += aux; nSum += r.N; totSum += auxTotal; allocSum += allocs; depthMax = Math.max(depthMax, depth);
  const b = byPat[r.name] = byPat[r.name] || { aux: 0, N: 0 }; b.aux += aux; b.N += r.N;
}
const out = {
  pcf: { peakAuxMaxOverN: +peakMax.toFixed(3), peakAuxMaxCase: peakMaxCase, peakAuxMeanOverN: +(peakSum / nSum).toFixed(3), auxTotalOverN: +(totSum / nSum).toFixed(2), allocsPerCase: +(allocSum / rows.length).toFixed(1), depthMax,
    peakAuxOverNbyPattern: Object.fromEntries(Object.entries(byPat).map(([p, b]) => [p, +(b.aux / b.N).toFixed(3)])) },
  tim_ada_gal_trim_v10: v10.tim_ada_gal_trim, merge_nat_v10: v10.merge_nat, quick_v10: v10.quick,
};
// v11 / v10_1 の選択ごとのピーク（設計用データ、要素数 / N の平均）。T* の値は v10 の型ごとの平均を使う（ケースごとの値は v10 ブランチのキャッシュにある）
const tPat = v10.tim_ada_gal_trim.peakAuxOverNbyPattern; let s11 = 0, s10 = 0, nn = 0;
for (const r of rows) {
  const set = ['alt3', 'partial_rev20', 'lognormal', 'head_rand10', 'tail_rand10', 'tail_append5'].includes(r.name) ? 'designA' : 'design19';
  const pc = PL.pcfRow(set, r.name, r.N, r.seed)[2], t = tPat[r.name] * r.N;
  s11 += r.v11pick === 'pcf' ? pc : r.v11pick === 'ins' ? 0 : t; s10 += r.v10_1pick === 'ins' ? 0 : t; nn += r.N;
}
out.selectorMeanPeakOverN = { v10_1: +(s10 / nn).toFixed(3), v11: +(s11 / nn).toFixed(3), note: '挿入を選んだケースは打ち切り後の T* の分を数えていない（0 とした）。T* は型ごとの平均値' };
fs.writeFileSync(path.join(R, 'exp5_memory11.json'), JSON.stringify(out, null, 1));
console.log('pcf', JSON.stringify({ ...out.pcf, peakAuxOverNbyPattern: undefined }));
console.log('T*', v10.tim_ada_gal_trim.peakAuxMaxOverN, v10.tim_ada_gal_trim.peakAuxMeanOverN, v10.tim_ada_gal_trim.auxTotalOverN, v10.tim_ada_gal_trim.allocsPerCase);
console.log('merge_nat', v10.merge_nat.peakAuxMaxOverN, v10.merge_nat.peakAuxMeanOverN, 'quick', v10.quick.peakAuxMaxOverN, v10.quick.depthMax);
console.log(JSON.stringify(out.selectorMeanPeakOverN));
