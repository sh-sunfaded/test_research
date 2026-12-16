'use strict';
// summarize10.js — eval10 の行を集計して results/exp2_holdout_summary.json に書く（設計 / H1 / H2 / H3a / H3b）
const fs = require('fs'), path = require('path'), E = require('./eval10');
const R = path.join(__dirname, 'results'), out = {};
const rowsOf = set => [0, 1, 2, 3].flatMap(p => JSON.parse(fs.readFileSync(path.join(R, `eval10_${set}_${p}.json`))));
const groups = { design: [...rowsOf('design19'), ...rowsOf('designA')], H1: rowsOf('H1'), H2: rowsOf('H2'), H3a: rowsOf('H3a'), H3b: rowsOf('H3b') };
const f = x => x.toFixed(3);
// eval10.summ に v10.1（凍結後の修正版）の列を足した集計
function summ(rows) { const s = E.summ(rows), g = rows.map(r => ({ ...r, v10: r.v10_1, v10j: r.v10_1j, v10pick: r.v10_1pick })); s.v10_1 = E.summ(g).v10; return s; }
for (const [g, rows] of Object.entries(groups)) {
  const s = summ(rows); out[g] = s;
  // N ごと
  const byN = {}; for (const r of rows) (byN[r.N] = byN[r.N] || []).push(r);
  s.byN = Object.fromEntries(Object.entries(byN).map(([N, rs]) => { const t = summ(rs); return [N, { cases: rs.length, alwaysT: +t.alwaysT.vsO3J.toFixed(4), v9: +t.v9.vsO3J.toFixed(4), v10: +t.v10.vsO3J.toFixed(4), v9_O4: +t.v9.vsO4J.toFixed(4), v10_O4: +t.v10.vsO4J.toFixed(4), v10_1: +t.v10_1.vsO3J.toFixed(4), v10_1_O4: +t.v10_1.vsO4J.toFixed(4) }]; }));
  // パターンごと（v10 の比と最悪、常に T* の比）
  const byP = {}; for (const r of rows) (byP[r.name] = byP[r.name] || []).push(r);
  s.byPattern = Object.fromEntries(Object.entries(byP).map(([p, rs]) => { const t = summ(rs); return [p, { alwaysT: +t.alwaysT.vsO3J.toFixed(3), alwaysTworst: +t.alwaysT.worstO3J.toFixed(2), v9: +t.v9.vsO3J.toFixed(3), v9worst: +t.v9.worstO3J.toFixed(2), v10: +t.v10.vsO3J.toFixed(3), v10worst: +t.v10.worstO3J.toFixed(2), v10_1: +t.v10_1.vsO3J.toFixed(3), v10_1worst: +t.v10_1.worstO3J.toFixed(2), v10_1ins: rs.filter(r => r.v10_1pick === 'ins').length, cases: rs.length }]; }));
  console.log(`== ${g} (${s.cases} cases)  O3/O4=${f(s.O3overO4)} ALL/O3=${f(s.ALLoverO3)}`);
  for (const k of ['alwaysT', 'v9', 'v10', 'v10_1']) { const t = s[k]; console.log(`  ${k.padEnd(8)} vsO4 ${f(t.vsO4)} +J ${f(t.vsO4J)} | vsO3 ${f(t.vsO3)} +J ${f(t.vsO3J)} | vsALL+J ${f(t.vsALLJ)} | worstO4+J ${t.worstO4J.toFixed(2)} worstO3+J ${t.worstO3J.toFixed(2)} | hitO4 ${f(t.hitO4)} hitO3 ${f(t.hitO3)} | judge/case ${t.judgePerCase.toFixed(1)}`); }
  console.log('  byN', JSON.stringify(s.byN));
}
fs.writeFileSync(path.join(R, 'exp2_holdout_summary.json'), JSON.stringify(out, null, 1));
