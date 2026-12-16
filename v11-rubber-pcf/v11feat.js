'use strict';
// v11feat.js — v11 の設計用: 設計用データ（design19 + designA）の各ケースで、v10_1 と同じ判定器の指標と、
// 同じ標本の「値」から作る指標（PCF が学習しやすいか）を計算して保存する。設計はこのファイルの出力だけを見て行う。
// 使い方: node v11feat.js → results/v11feat_design.json
const fs = require('fs'), path = require('path'), L = require('./lib'), CL = require('./candlib'), PL = require('./pcflib');
const V10 = require('./v10'); require('./v9');
// 値の指標: 標本（判定器が既に読んだ 3ブロック分の値）を、標本の最小〜最大で8等分した区間に入れたときの最大の割合（vmax8）と、
// 重複の割合（dup = 1 − 異なる値の数/標本数）。最小・最大は 1.5s 比較、区間計算と重複の数え上げはそれぞれ s 回の演算として判定コストに足す。
function valueFeat(vals) {
  const s = vals.length; let mn = Infinity, mx = -Infinity; for (const x of vals) { if (x < mn) mn = x; if (x > mx) mx = x; }
  const cost = Math.ceil(1.5 * s) + 2 * s; // 最小・最大 1.5s 比較 + 区間計算 s 回 + 重複を数える s 回（ハッシュ）
  if (!(mn < mx)) return { vmax8: 1, dup: 1 - 1 / s, cost };
  const h = new Array(8).fill(0); for (const x of vals) { let i = Math.floor((x - mn) / (mx - mn) * 8); if (i > 7) i = 7; h[i]++; }
  return { vmax8: Math.max(...h) / s, dup: 1 - new Set(vals).size / s, cost };
}
function featOf(a, seed) {
  const n = a.length, cfg = V10.judgeCfg(n), j = L.judge(a, cfg, seed);
  const blocks = require('./selector').sampleStrided(a, 3, cfg.per, 'int'), vf = valueFeat(blocks.flat());
  const winv = j.pr.getWinv();
  return { inv: j.mt.invRatio, avgRun: j.mt.avgRun, maxRun: j.mt.maxRun, cross: j.mt.crossInvRatio, desc: j.mt.descRatio, turn: j.pr.turn, descLoc: j.pr.descLoc, winv,
    baseJudge: j.sampleCost + j.pr.baseCost, winvExtra: j.pr.cost - j.pr.baseCost, vmax8: vf.vmax8, dup: vf.dup, vcost: vf.cost, s: j.mt.s };
}
module.exports = { featOf, valueFeat };
if (require.main === module) {
  const out = [];
  for (const s of ['design19', 'designA']) for (let p = 0; p < 4; p++) {
    for (const r of JSON.parse(fs.readFileSync(path.join(__dirname, 'results', 'v10_rows', `eval10_${s}_${p}.json`)))) {
      const q = PL.pcfRow(s, r.name, r.N, r.seed);
      const f = featOf(CL.makeArray(r.name, r.N, r.seed), 4241 + r.seed);
      out.push({ set: s, name: r.name, N: r.N, seed: r.seed, O4: r.O4, O3: r.O3, ALL: r.ALL, T: r.T, ins: r.ins, v10_1: r.v10_1, v10_1j: r.v10_1j, v10_1pick: r.v10_1pick, pcf: q[0] + q[1], pcfCmp: q[0], ...f });
    }
  }
  fs.writeFileSync(path.join(__dirname, 'results', 'v11feat_design.json'), JSON.stringify(out)); console.log(out.length);
}
