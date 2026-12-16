'use strict';
// v10.1 — 凍結後に見つけた実装の誤りだけを直した版（規則・閾値は v10 と同じ）。
// 誤り: v10.js の v10Sort は判定コストを ctr.c に足してから予算つき挿入を呼んでいた。予算つき挿入は ctr.c（累積比較）で
//   打ち切りを判断するので、判定コストの分だけ最初から予算を超えていて、挿入を選んでも必ずすぐ打ち切られていた
//   （設計時の計算は判定コストと分けていたので、この誤りは評価器で初めて表に出た）。
// 修正: 予算つき挿入には新しいカウンタを渡し、終わってから足す。
const L = require('./lib'), B = require('./boost'), V10 = require('./v10');
require('./v9'); // lib.judge の rule:'v9' を使えるようにする（v10 は指標だけ使い、v9 の選択結果は使わない）
const { PARAMS, T_STAR, judgeCfg } = V10;
function v10_1Sort(a, ctr, seed = 4242) {
  const n = a.length; let pick = 'tim';
  if (n >= PARAMS.N0) {
    const j = L.judge(a, judgeCfg(n), seed), est = j.mt.invRatio * (n - 1) / 2;
    let cost = j.sampleCost + j.pr.baseCost;
    if (est < Math.log2(n) - 2) { const w = j.pr.getWinv(); cost += j.pr.cost - j.pr.baseCost; if (w < PARAMS.winvMax) pick = 'ins'; }
    ctr.c += cost; ctr.judge = (ctr.judge || 0) + cost;
  }
  const c2 = B.newCounter();
  if (pick === 'ins') B.guardedInsertion(a, c2, PARAMS.g, PARAMS.h, (x, c) => B.CANDS[T_STAR](x, c));
  else B.CANDS[T_STAR](a, c2);
  ctr.c += c2.c; ctr.aux = Math.max(ctr.aux || 0, c2.aux); ctr.auxTotal = (ctr.auxTotal || 0) + c2.auxTotal;
  return pick;
}
module.exports = { v10_1Sort };
