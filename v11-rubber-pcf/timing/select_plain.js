'use strict';
// select_plain.js — v10_1 と v11 を、判定から整列まで計数なしの部品で走らせる（Node の実時間計測用）。
// 判定器は ../lib の judge（標本の比較を数えるが、配列全体の大きさに比べて小さい）。整列部分は boost_plain / pcf_plain。
// 予算つき挿入は打ち切りに比較回数を使うので、ここでは局所変数で数える（boost.js の guardedInsertion と同じ規則）。
const L = require('../lib'), Sel = require('../selector'), BP = require('./boost_plain'), PCP = require('./pcf_plain'), V10 = require('../v10'), V11 = require('../v11');
require('../v9');
const dummy = BP.newCounter(), TOPT = BP.TIM[V10.T_STAR], tstar = a => BP.timBoost(a, dummy, TOPT);
function guardedIns(a, g, h) {
  const n = a.length; let c = 0;
  for (let i = 1; i < n; i++) {
    const key = a[i]; let j = i - 1;
    while (j >= 0) { c++; if (a[j] > key) { a[j + 1] = a[j]; j--; } else break; if (c > g * i + h) { a[j + 1] = key; tstar(a); return 'aborted'; } }
    a[j + 1] = key;
  }
  return 'done';
}
function pickV10_1(a, seed) {
  const n = a.length; if (n < V10.PARAMS.N0) return 'tim';
  const j = L.judge(a, V10.judgeCfg(n), seed), est = j.mt.invRatio * (n - 1) / 2;
  if (est < Math.log2(n) - 2) return j.pr.getWinv() < V10.PARAMS.winvMax ? 'ins' : 'tim';
  return 'tim';
}
function pickV11(a, seed) {
  const P = V11.P11, n = a.length; if (n < P.N0) return 'tim';
  const cfg = V10.judgeCfg(n), j = L.judge(a, cfg, seed), est = j.mt.invRatio * (n - 1) / 2;
  if (est < Math.log2(n) - 2) return j.pr.getWinv() < P.winvMax ? 'ins' : 'tim';
  const vf = V11.valueFeat(Sel.sampleStrided(a, 3, cfg.per, 'int').flat());
  return j.mt.invRatio <= P.invHi && (j.pr.turn >= P.turnMin || vf.dup >= P.dupMin) && vf.vmax8 <= P.vmaxMax ? 'pcf' : 'tim';
}
function run(pick, a) { if (pick === 'ins') guardedIns(a, 3, 32); else if (pick === 'pcf') PCP.pcfSort(a, dummy); else tstar(a); return pick; }
const v10_1 = (a, seed) => run(pickV10_1(a, seed), a), v11 = (a, seed) => run(pickV11(a, seed), a);
module.exports = { v10_1, v11, pickV10_1, pickV11, tstar };
