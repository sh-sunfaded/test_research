'use strict';
// newpatterns.js — 検証6用の追加パターン（v8 の設計にも v9 の設計にも使っていないもの）
// 群A（v9 設計時に見てよい）と群B（v9 を凍結するまで一度も評価しない）に、評価の前に分けた。
const { mulberry32 } = require('./patterns');
const iota = n => Array.from({ length: n }, (_, i) => i);
function shuffleRange(a, lo, hi, rng) { for (let i = hi - 1; i > lo; i--) { const j = lo + Math.floor(rng() * (i - lo + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } }
function perturb(a, pct, rng) { const swaps = Math.round(a.length * pct / 100 / 2); for (let s = 0; s < swaps; s++) { const i = Math.floor(rng() * a.length), j = Math.floor(rng() * a.length); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
// 整列済みの [lo,hi) だけをシャッフル（位置 where: 'head' | 'mid' | 'tail'、幅 pct%）
function regionShuffle(n, rng, where, pct) {
  const a = iota(n), w = Math.max(2, Math.round(n * pct / 100));
  const lo = where === 'head' ? 0 : where === 'tail' ? n - w : Math.floor((n - w) / 2);
  shuffleRange(a, lo, lo + w, rng); return a;
}
// 整列済みの一部区間を逆順にする（開始位置はランダム）
function partialRev(n, rng, pct) { const a = iota(n), w = Math.round(n * pct / 100), lo = Math.floor(rng() * (n - w)); const seg = a.slice(lo, lo + w).reverse(); for (let k = 0; k < w; k++) a[lo + k] = seg[k]; return a; }
// 対数正規分布の値（exp(N(0,1)) を 1000 倍して切り捨て。小さい値に重複が多い）
function lognormalVals(n, rng) { const v = []; for (let i = 0; i < n; i++) { const u1 = Math.max(rng(), 1e-12), u2 = rng(); const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v.push(Math.floor(Math.exp(z) * 1000)); } return v; }

const GROUP_A = {
  alt3: (n) => Array.from({ length: n }, (_, i) => (i % 3 === 0 ? i : n - i)),          // 3周期 alternating（0, n-1, n-2, 3, n-4, n-5, ...）
  partial_rev20: (n, r) => partialRev(n, r, 20),                                         // 整列済みの20%区間を逆順
  lognormal: (n, r) => lognormalVals(n, r),                                              // 対数正規の値、ランダム順
  head_rand10: (n, r) => regionShuffle(n, r, 'head', 10),                                // 先頭10%だけ乱れ
  tail_rand10: (n, r) => regionShuffle(n, r, 'tail', 10),                                // 末尾10%だけ乱れ
  tail_append5: (n, r) => { const m = n - Math.round(n * 0.05); const a = iota(m).map(x => x * n / m | 0); for (let k = m; k < n; k++) a.push(Math.floor(r() * n)); return a; }, // 整列95% + 末尾に全範囲のランダム値5%を追記
};
const GROUP_B = {
  alt3b: (n) => Array.from({ length: n }, (_, i) => (i % 3 === 2 ? n - i : i)),         // 別の3周期（上,上,下）
  partial_rev5: (n, r) => partialRev(n, r, 5),
  lognormal_nearly: (n, r) => perturb(lognormalVals(n, r).sort((x, y) => x - y), 2, r),  // 対数正規の値を整列して2%攪乱
  mid_rand10: (n, r) => regionShuffle(n, r, 'mid', 10),                                  // 中央10%だけ乱れ
  head_rand1: (n, r) => regionShuffle(n, r, 'head', 1),
  mid_rand1: (n, r) => regionShuffle(n, r, 'mid', 1),
  tail_rand1: (n, r) => regionShuffle(n, r, 'tail', 1),
  tail_rand30: (n, r) => regionShuffle(n, r, 'tail', 30),
  head_prepend5: (n, r) => { const m = n - Math.round(n * 0.05); const pre = []; for (let k = 0; k < n - m; k++) pre.push(Math.floor(r() * n)); return pre.concat(iota(m).map(x => x * n / m | 0)); }, // 先頭にランダム値5% + 整列95%
  mid_rev10: (n) => { const a = iota(n), w = Math.round(n * 0.1), lo = Math.floor((n - w) / 2); const seg = a.slice(lo, lo + w).reverse(); for (let k = 0; k < w; k++) a[lo + k] = seg[k]; return a; },
};
module.exports = { GROUP_A, GROUP_B };
