'use strict';
// patternsC.js — 群C: v10 の新しい検証用パターン（v8・v9・v10 のどの設計にも使っていない。SPLIT-v10.md で封印）
// ユーザー依頼の「局所的な乱れの位置が偏ったもの、3周期 alternating、対数正規分布の値など」の、まだ誰も見ていない変種。
const { mulberry32 } = require('./patterns');
const iota = n => Array.from({ length: n }, (_, i) => i);
function shuffleRange(a, lo, hi, rng) { for (let i = hi - 1; i > lo; i--) { const j = lo + Math.floor(rng() * (i - lo + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } }
function perturb(a, pct, rng) { const swaps = Math.round(a.length * pct / 100 / 2); for (let s = 0; s < swaps; s++) { const i = Math.floor(rng() * a.length), j = Math.floor(rng() * a.length); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
// 位置を偏らせた攪乱: 交換する2点を pos(u) で選ぶ（pct% の要素が動く）
function perturbAt(a, pct, rng, pos) { const n = a.length, swaps = Math.round(n * pct / 100 / 2); for (let s = 0; s < swaps; s++) { const i = Math.min(n - 1, Math.floor(pos(rng()) * n)), j = Math.min(n - 1, Math.floor(pos(rng()) * n)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function lognormalVals(n, rng) { const v = []; for (let i = 0; i < n; i++) { const u1 = Math.max(rng(), 1e-12), u2 = rng(); const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v.push(Math.floor(Math.exp(z) * 1000)); } return v; }

const GROUP_C = {
  quarter_rand5: (n, r) => { const a = iota(n), w = Math.max(2, Math.round(n * 0.05)), lo = Math.floor(n / 4); shuffleRange(a, lo, lo + w, r); return a; }, // 25% 位置から幅5%だけ乱れ
  head20_perturb2: (n, r) => perturbAt(iota(n), 2, r, u => u * 0.2),            // 交換が先頭20%に集中（全体の2%が動く）
  tail20_perturb2: (n, r) => perturbAt(iota(n), 2, r, u => 0.8 + u * 0.2),      // 交換が末尾20%に集中
  skew_perturb2: (n, r) => perturbAt(iota(n), 2, r, u => u * u * u),            // 交換位置が先頭寄り（u³）
  alt3c: (n) => Array.from({ length: n }, (_, i) => (i % 3 === 1 ? n - i : i)),   // 3周期（上,下,上）
  alt4: (n) => Array.from({ length: n }, (_, i) => (i % 4 === 0 ? n - i : i)),    // 4周期（下,上,上,上）
  alt3_noisy: (n, r) => perturb(Array.from({ length: n }, (_, i) => (i % 3 === 0 ? i : n - i)), 1, r), // alt3 に1%攪乱
  lognormal_desc: (n, r) => lognormalVals(n, r).sort((x, y) => y - x),          // 対数正規の値を降順
  lognormal_runs: (n, r) => { const v = lognormalVals(n, r), out = []; let i = 0; while (i < n) { const L = Math.min(n - i, 20 + Math.floor(r() * 181)); out.push(...v.slice(i, i + L).sort((x, y) => x - y)); i += L; } return out; }, // 対数正規の値を長さ20〜200の昇順runに
  pareto_vals: (n, r) => Array.from({ length: n }, () => Math.floor(100 / Math.pow(Math.max(r(), 1e-9), 1 / 1.5))), // 裾の重い値（重複多め）、ランダム順
  few_nearly: (n, r) => perturb(Array.from({ length: n }, (_, i) => Math.floor(i * 10 / n)), 2, r), // 10種の値を整列して2%攪乱
  saw_randperiod: (n, r) => { const out = []; while (out.length < n) { const L = 20 + Math.floor(r() * 381); for (let k = 0; k < L && out.length < n; k++) out.push(k); } return out; }, // 歯の長さ20〜400のランダムなのこぎり波
  two_sorted_rand: (n, r) => { const v = Array.from({ length: n }, () => Math.floor(r() * n)), h = n >> 1; return v.slice(0, h).sort((x, y) => x - y).concat(v.slice(h).sort((x, y) => x - y)); }, // ランダム値の整列済み2列を連結
  block_moved5: (n, r) => { const a = iota(n), w = Math.round(n * 0.05), from = Math.floor(r() * (n - w)); const blk = a.splice(from, w); const to = Math.floor(r() * (n - w)); a.splice(to, 0, ...blk); return a; }, // 整列済みの5%ブロックを別の位置へ移動
  near_rev1: (n, r) => perturb(iota(n).reverse(), 1, r),                       // 逆順に1%攪乱（near_rev は2%）
  organ_noisy: (n, r) => perturb(Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i)), 2, r), // 山型に2%攪乱
};
module.exports = { GROUP_C };
