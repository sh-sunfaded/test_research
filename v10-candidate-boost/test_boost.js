'use strict';
// test_boost.js — 強化版候補の正しさ（整列・安定性）と、既存実装との比較回数の一致を確かめる
const B = require('./boost'), S = require('./sorts'), L = require('./lib'), NP = require('./newpatterns'), C = require('./patternsC');
const P = require('./patterns');
const all = { ...L.P19, ...NP.GROUP_A, ...NP.GROUP_B, ...P.EXTRA, ...C.GROUP_C };
let bad = 0, eqLin = 0, eqGal = 0, tot = 0, galDiff = [];
for (const N of [2, 3, 17, 64, 65, 200, 1000, 5000]) for (const seed of [1, 2]) for (const [nm, gen] of Object.entries(all)) {
  const base = gen(N, P.mulberry32(seed * 7 + N));
  // 安定性: 値を (v, 元位置) の組にして、値だけで比べる。JS の比較演算子を使うので、組を数値 v*1e6+i ではなく v にして元位置を別配列で追跡する
  for (const [cn, f] of Object.entries(B.CANDS)) {
    const objs = base.map((v, i) => ({ v, i, valueOf() { return this.v; } }));
    const c = B.newCounter(); f(objs, c);
    for (let k = 1; k < N; k++) { if (objs[k].v < objs[k - 1].v) { bad++; console.log('NOT SORTED', cn, nm, N); break; } if (!cn.startsWith('quick') && objs[k].v === objs[k - 1].v && objs[k].i < objs[k - 1].i) { bad++; console.log('NOT STABLE', cn, nm, N); break; } }
  }
  const c1 = B.newCounter(); B.CANDS.tim_lin(base.slice(), c1); const c2 = S.newCounter(); S.timSort(base.slice(), c2, { linearInsertion: true });
  const c3 = B.newCounter(); B.CANDS.tim_bin_gal_trim(base.slice(), c3); const c4 = S.newCounter(); S.timSort(base.slice(), c4, { gallop: true });
  tot++; if (c1.c === c2.c) eqLin++; if (c3.c === c4.c) eqGal++; else galDiff.push((c3.c - c4.c) / c4.c);
  const g = B.newCounter(); const arr = base.slice(); B.guardedInsertion(arr, g, 4, 64, (x, cc) => B.timBoost(x, cc, B.TIM.tim_bin_gal_trim)); for (let k = 1; k < N; k++) if (arr[k] < arr[k - 1]) { bad++; console.log('guard NOT SORTED', nm, N); break; }
}
galDiff.sort((x, y) => x - y);
console.log(`errors ${bad}; tim_lin == old timsort(linear) ${eqLin}/${tot}; tim_bin_gal_trim == old gallop ${eqGal}/${tot}; diff range ${galDiff.length ? galDiff[0].toFixed(4) + '..' + galDiff[galDiff.length - 1].toFixed(4) : '-'}`);
