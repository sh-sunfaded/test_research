'use strict';
// v9（設計データだけで決めた。SPLIT.md 参照）。v8 からの変更は4点:
//  (1) 挿入ソートを「予算つき挿入」にする: 累積比較 > g·i + h で打ち切って Timsort風に切り替える（S.guardedInsertionSort）。
//      v8 の最大の損失（nearly1/2 で等間隔標本がまばらな遠距離の乱れを見落とし、挿入を選んで N に比例して悪化）を上から抑える。
//  (2) 挿入の候補条件から「標本 avgRun > 100」を外す（推定転倒数と窓内転倒率だけで判断）。
//      小さい N の ksorted（標本の間隔が k より小さく run が短く見える）を拾うため。外れても (1) で損失が抑えられる。
//  (3) のこぎり波の規則（v8 の4番目: turn<0.1 かつ invRatio>0.2 かつ avgRun<10 かつ winv<0.05 → merge）に、
//      「局所から推定した真の run 長 2/turn が minrun 未満」を足す。run 長が minrun 以上なら Timsort風は延長の挿入をせずに
//      自然 run をそのまま使えるので、周期が長いのこぎり波（saw100）は Timsort風が有利になる、という仕組みからの条件。
//  (4) 判定の大きさを N に合わせる: 1ブロックの点数 per と窓数 m を N から決める（小さい N で判定が元を取れない問題への対処）。
const L = require('./lib'), Sel = require('./selector');

const PARAMS = { g: 4, h: 64, perOf: n => Math.min(80, Math.max(20, Math.floor(n / 100))), mOf: n => (n < 5000 ? 8 : 16), norm: true };

function chooseV9(mt, pr, n, k = 1, cfg = {}) {
  const mr = Sel.minrunOf(n);
  const estInv = mt.invRatio * (n - 1) / 2;
  if (estInv < Math.log2(n) - 2 && pr.getWinv() < 0.35) return 'insertion'; // 実行時は予算つき挿入
  if (pr.turn > 0.3) return 'merge';
  const descDominant = (mt.descRatio > 0.8 && mt.crossInvRatio > 0.9) || pr.descLoc > 0.8;
  if (descDominant) return mt.avgRun > 2 * mr * k ? 'timsort' : 'merge';
  if (pr.turn < 0.1 && pr.turn > 2 / mr && mt.invRatio > 0.2 && mt.avgRun < 10 * k && pr.getWinv() < 0.05) return 'merge';
  if (mt.maxRun > 40 * k || (mt.descRatio > 0.8 && mt.avgRun > 10 * k) || (mt.crossInvRatio < 0.1 && mt.avgRun > 5 * k) || pr.turn <= 2 / mr) return 'timsort';
  return 'merge';
}
function judgeCfg(n, over = {}) {
  const p = Object.assign({}, PARAMS, over);
  return { per: p.perOf(n), m: p.mOf(n), w: 8, norm: p.norm, lazyWinv: true, costMethod: 'shared', rule: 'v9' };
}
L.setV9(chooseV9);
module.exports = { PARAMS, chooseV9, judgeCfg };
