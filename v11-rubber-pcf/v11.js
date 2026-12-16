'use strict';
// v11 — v10_1 の選択器に「PCF learned sort」の枝を1つ足したもの。設計は設計用データ（design19 + designA, 4170 ケース）だけで行った
//   （results/v11feat_design.json と design11.js のグリッド）。ホールドアウトはこのファイルを凍結（v11_freeze_sha256.txt）してから1回だけ評価する。
// 規則（N >= N0 のときだけ判定。N < N0 は v10_1 と同じく判定なしで T*）:
//   1) v10_1 と同じ判定器（標本 3ブロック×per、窓 8×8、比較コストは 'shared' 方式）で invRatio などを求める。
//   2) 推定転倒数 invRatio·(n−1)/2 < log2(n) − 2 なら v10_1 と同じ（窓内転倒率 winv < 0.35 なら予算つき挿入、でなければ T*）。
//   3) それ以外で、invRatio <= 0.8（ほぼ降順ではない）かつ（局所の向きの変化率 turn >= 0.4 か、標本の重複率 dup >= 0.3）
//      — つまり「ランダムに近い」か「重複が多い」— かつ、標本の値を [標本最小, 標本最大] で8等分したときの最大区間の割合 vmax8 <= 0.9
//      （値が一点に極端に集まっておらず、PCF の最上位バケットが溢れにくい）なら PCF learned sort。
//   4) それ以外は T*（強化版 Timsort, tim_ada_gal_trim）。
// 判定に使う指標のうち invRatio, turn, winv は比較だけで決まる（キーの単調変換で変わらない）。dup と vmax8 は値を使う
//   （PCF のコストそのものが値の分布で変わるので、それを見るために足した）。vmax8 の閾値 0.9 は設計用データでは効かない
//   （0.7〜1.0 で設計成績がほぼ同じ）ため、設計用データの lognormal の最大 0.83 より上で、極端な集中だけを除く値として置いた。
//   置く前に、ランダム順列に指数変換をかけた手元の試行（レポート 6 章に記載）を見ている。仕様 A の変換はこれとは別の乱数・別の変換族を使う。
const L = require('./lib'), B = require('./boost'), V10 = require('./v10'), Sel = require('./selector'), PC = require('./pcf');
require('./v9');
const { T_STAR, judgeCfg } = V10;
const P11 = { N0: 2000, g: 3, h: 32, winvMax: 0.35, invHi: 0.8, turnMin: 0.4, dupMin: 0.3, vmaxMax: 0.9 };
function valueFeat(vals) {
  const s = vals.length; let mn = Infinity, mx = -Infinity; for (const x of vals) { if (x < mn) mn = x; if (x > mx) mx = x; }
  const cost = Math.ceil(1.5 * s) + 2 * s;
  if (!(mn < mx)) return { vmax8: 1, dup: 1 - 1 / s, cost };
  const h = new Array(8).fill(0); for (const x of vals) { let i = Math.floor((x - mn) / (mx - mn) * 8); if (i > 7) i = 7; h[i]++; }
  return { vmax8: Math.max(...h) / s, dup: 1 - new Set(vals).size / s, cost };
}
// 返り値: 選んだ候補名。ctr.c に比較回数、ctr.ops にモデル演算（PCF の分と値の指標の分）、ctr.judge に判定コスト（比較 + 演算）を足す。
function v11Sort(a, ctr, seed = 4242, P = P11) {
  const n = a.length; let pick = 'tim'; if (ctr.ops === undefined) ctr.ops = 0;
  if (n >= P.N0) {
    const cfg = judgeCfg(n), j = L.judge(a, cfg, seed), est = j.mt.invRatio * (n - 1) / 2;
    let cost = j.sampleCost + j.pr.baseCost, ops = 0;
    if (est < Math.log2(n) - 2) { const w = j.pr.getWinv(); cost += j.pr.cost - j.pr.baseCost; if (w < P.winvMax) pick = 'ins'; }
    else {
      const vf = valueFeat(Sel.sampleStrided(a, 3, cfg.per, 'int').flat()); ops += vf.cost;
      if (j.mt.invRatio <= P.invHi && (j.pr.turn >= P.turnMin || vf.dup >= P.dupMin) && vf.vmax8 <= P.vmaxMax) pick = 'pcf';
    }
    ctr.c += cost; ctr.ops += ops; ctr.judge = (ctr.judge || 0) + cost + ops;
  }
  const c2 = B.newCounter(); c2.ops = 0;
  if (pick === 'ins') B.guardedInsertion(a, c2, P.g, P.h, (x, c) => B.CANDS[T_STAR](x, c));
  else if (pick === 'pcf') PC.pcfSort(a, c2);
  else B.CANDS[T_STAR](a, c2);
  ctr.c += c2.c; ctr.ops += c2.ops; ctr.aux = Math.max(ctr.aux || 0, c2.aux); ctr.auxTotal = (ctr.auxTotal || 0) + c2.auxTotal;
  return pick;
}
module.exports = { P11, v11Sort, valueFeat };
