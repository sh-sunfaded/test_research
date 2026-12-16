'use strict';
// eval11.js — v10 の評価行（results/v10_rows/eval10_<set>_<part>.json: O4, O3, ALL, T*, v10_1 など）に、
// PCF の単独コストと v11 の実走（判定から整列まで、比較 + モデル演算を数える）の列を足す。
// 使い方: node eval11.js <set> <part> → results/eval11_<set>_<part>.json
const fs = require('fs'), path = require('path'), CL = require('./candlib'), B = require('./boost'), PL = require('./pcflib'), V11 = require('./v11');
function evalRow(set, r) {
  const q = PL.pcfRow(set, r.name, r.N, r.seed);
  const a = CL.makeArray(r.name, r.N, r.seed), c = B.newCounter(); c.ops = 0;
  const pick = V11.v11Sort(a, c, 4241 + r.seed);
  for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) throw new Error('unsorted');
  const j = c.judge || 0;
  return { ...r, pcf: q[0] + q[1], pcfCmp: q[0], pcfOps: q[1], v11: c.c + c.ops - j, v11j: j, v11pick: pick, v11cmpOnly: c.c };
}
function summ(rows) {
  const s = f => rows.reduce((p, r) => p + f(r), 0), mx = f => Math.max(...rows.map(f));
  const ALLp = r => Math.min(r.ALL, r.pcf);
  const o = { cases: rows.length };
  const algos = [['alwaysT', r => r.T, () => 0], ['alwaysPCF', r => r.pcf, () => 0], ['v10_1', r => r.v10_1, r => r.v10_1j], ['v11', r => r.v11, r => r.v11j], ['oracleTorPCF', r => Math.min(r.T, r.pcf), () => 0]];
  for (const [nm, cost, jc] of algos) {
    o[nm] = {
      vsO4: s(cost) / s(r => r.O4), vsO4J: (s(cost) + s(jc)) / s(r => r.O4),
      vsO3: s(cost) / s(r => r.O3), vsO3J: (s(cost) + s(jc)) / s(r => r.O3),
      vsALLJ: (s(cost) + s(jc)) / s(r => r.ALL), vsALLpJ: (s(cost) + s(jc)) / s(ALLp),
      worstO4J: mx(r => (cost(r) + jc(r)) / r.O4), worstO3J: mx(r => (cost(r) + jc(r)) / r.O3),
      hitO4: rows.filter(r => cost(r) <= r.O4).length / rows.length, hitO3: rows.filter(r => cost(r) <= r.O3).length / rows.length,
      judgePerCase: s(jc) / rows.length,
    };
  }
  o.picks = {}; for (const r of rows) o.picks[r.v11pick] = (o.picks[r.v11pick] || 0) + 1;
  o.v11cmpOnly_vsO4J = s(r => r.v11cmpOnly) / s(r => r.O4); // 参考: モデル演算を数えない場合（判定込み）
  return o;
}
function loadRows(sets, prefix = 'eval11') {
  const out = []; for (const s of sets) for (let p = 0; p < 4; p++) { const f = path.join(__dirname, 'results', `${prefix}_${s}_${p}.json`); if (fs.existsSync(f)) out.push(...JSON.parse(fs.readFileSync(f))); } return out;
}
module.exports = { evalRow, summ, loadRows };
if (require.main === module) {
  const [set, part] = [process.argv[2], +(process.argv[3] || 0)], t = Date.now();
  const f = path.join(__dirname, 'results', 'v10_rows', `eval10_${set}_${part}.json`);
  if (!fs.existsSync(f)) { console.log('no rows', set, part); process.exit(0); }
  const rows = JSON.parse(fs.readFileSync(f)).map(r => evalRow(set, r));
  fs.writeFileSync(path.join(__dirname, 'results', `eval11_${set}_${part}.json`), JSON.stringify(rows));
  console.log(set, part, rows.length, ((Date.now() - t) / 1000).toFixed(0) + 's');
}
