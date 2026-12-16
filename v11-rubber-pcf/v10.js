'use strict';
// v10（設計データだけで決めた。SPLIT-v10.md・レポート3章参照）
// 候補: 強化版 Timsort（tim_ada_gal_trim: 適応挿入 + ギャロップ + マージ前の切り詰め）、自然マージ（merge_nat）、予算つき挿入。
// 規則:
//  (1) N < N0（=2000）なら判定せずに強化版 Timsort。小さい N では判定コストが元を取れない（設計データで確認）。
//  (2) N >= N0 なら判定する。判定の大きさは v9 の半分: 1ブロックの点数 per = clamp(N/200, 10, 40)、局所プローブ m = 8 窓 × 8。
//  (3) 推定転倒数 invRatio·(N-1)/2 < log2(N) - 2 かつ 窓内転倒率 winv < 0.35 なら予算つき挿入（累積比較 > 3·i + 32 で打ち切り、
//      打ち切ったら強化版 Timsort）。それ以外は強化版 Timsort。
//  自然マージは候補に入れたが、設計データで強化版 Timsort に勝つのは saw の一部だけで、合計の差は 0.1% 未満。
//  選び間違えたときの損（1.5〜6倍）の方が大きいので、v10 の規則は自然マージを選ばない（レポート3章）。
const L = require('./lib'), B = require('./boost');
const PARAMS = { N0: 2000, g: 3, h: 32, winvMax: 0.35, perOf: n => Math.min(40, Math.max(10, Math.floor(n / 200))), m: 8, w: 8 };
const T_STAR = 'tim_ada_gal_trim';
function judgeCfg(n) { return { per: PARAMS.perOf(n), m: PARAMS.m, w: PARAMS.w, norm: true, lazyWinv: true, costMethod: 'shared', rule: 'v9' }; }
// 判定指標から選ぶ（特徴量だけで決まる純関数）。返り値 { pick: 'tim'|'ins', usedWinv }
function chooseV10(ft, n) {
  if (n < PARAMS.N0) return { pick: 'tim', judged: false, usedWinv: false };
  const est = ft.invRatio * (n - 1) / 2;
  if (est < Math.log2(n) - 2) return { pick: ft.winv < PARAMS.winvMax ? 'ins' : 'tim', judged: true, usedWinv: true };
  return { pick: 'tim', judged: true, usedWinv: false };
}
// 実際に整列する（判定のコストも ctr.c に足す）。seed は局所プローブの乱数（評価では 4241 + シード）
function v10Sort(a, ctr, seed = 4242) {
  const n = a.length; let pick = 'tim';
  if (n >= PARAMS.N0) {
    const j = L.judge(a, judgeCfg(n), seed); // j.pick（v9 規則）は使わない。指標だけ使う
    const ft = { invRatio: j.mt.invRatio, winv: null };
    const est = ft.invRatio * (n - 1) / 2;
    let cost = j.sampleCost + j.pr.baseCost;
    if (est < Math.log2(n) - 2) { const w = j.pr.getWinv(); cost += j.pr.cost - j.pr.baseCost; if (w < PARAMS.winvMax) pick = 'ins'; }
    ctr.c += cost; ctr.judge = cost;
  }
  if (pick === 'ins') B.guardedInsertion(a, ctr, PARAMS.g, PARAMS.h, (x, c) => B.CANDS[T_STAR](x, c));
  else B.CANDS[T_STAR](a, ctr);
  return pick;
}
module.exports = { PARAMS, T_STAR, judgeCfg, chooseV10, v10Sort };
