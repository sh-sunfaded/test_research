'use strict';
// pcf.js — PCF learned sort 相当（Sato & Matsui, arXiv 2405.07122 の LEARNED-SORT を、比較回数とモデル演算を数えるように書いたもの）
//
// 1段の処理（長さ n の区間）:
//   1) n < TAU なら二分挿入ソート（安定、上側境界に挿入）で終わり。仕様書 3.1 の「衝突残差は二分挿入ソートで回収」。
//   2) 最小値・最大値を求める（ペアごとに比べる方式、約 1.5n 比較）。最小 = 最大なら全要素が等しいので終わり。
//   3) α = β = γ = δ = floor(n^{3/4})（論文の定理と実験の設定）。
//      α 個の標本（重複あり、決定的な乱数）から、[min, max] を β 個の等幅区間に分けた累積度数 b を作る（経験 CDF ＝ 区分定数関数）。
//   4) 各キー x を バケット floor(F~(x)·γ)（F~(x) = b[i(x)] / α、0..γ）に安定に振り分ける（計数ソートと同じ手順）。
//      F~ は単調非減少なので、バケット番号の順にキーの範囲が並ぶ。
//   5) 大きさ >= δ のバケットは「学習の失敗」とみなし、標準ソート（ここでは強化版 Timsort T*）で整列する。
//      それ以外は同じ手順を再帰的に適用する（論文と同じ。モデルはバケットごとに学習しなおす）。
//
// 数えるもの:
//   ctr.c   : キー同士の比較回数（最小・最大、二分挿入、標準ソートへの退避）
//   ctr.ops : モデル演算の回数（標本1点の区間計算、累積度数の1区間、キー1個のバケット計算をそれぞれ1回）
//   メモリ  : sorts.js と同じカウンタ（aux = 同時ピーク要素数、auxTotal、allocs、depth）
// 比較だけを数えると、キーの値を使う学習ソートは比較ソートより不当に有利になる。そこで v11 の評価では
//   「比較 + モデル演算」を主コストにし、比較だけの値は参考として並べる（レポート 1.3）。
const B = require('./boost'), P = require('./patterns');
const TAU = 32, EXP = 0.75;
function auxAlloc(ctr, k) { ctr.allocs++; ctr.auxTotal += k; ctr.auxNow += k; if (ctr.auxNow > ctr.aux) ctr.aux = ctr.auxNow; }
function auxFree(ctr, k) { ctr.auxNow -= k; }
function binaryInsertion(a, lo, hi, ctr) {
  for (let i = lo + 1; i < hi; i++) {
    const p = a[i]; let l = lo, r = i;
    while (l < r) { const m = (l + r) >>> 1; ctr.c++; if (p < a[m]) r = m; else l = m + 1; }
    for (let k = i; k > l; k--) a[k] = a[k - 1]; a[l] = p;
  }
}
// 最小・最大（ペア法）。比較回数は約 1.5n
function minMax(a, lo, hi, ctr) {
  let mn, mx, i;
  if ((hi - lo) % 2) { mn = mx = a[lo]; i = lo + 1; } else { ctr.c++; if (a[lo] < a[lo + 1]) { mn = a[lo]; mx = a[lo + 1]; } else { mn = a[lo + 1]; mx = a[lo]; } i = lo + 2; }
  for (; i < hi; i += 2) {
    let x = a[i], y = a[i + 1]; ctr.c++; if (y < x) { const t = x; x = y; y = t; }
    ctr.c++; if (x < mn) mn = x; ctr.c++; if (mx < y) mx = y;
  }
  return [mn, mx];
}
// モデル（区分定数 CDF）。range を外れたキーは端の区間に入れる（事前学習モデルを別の入力に使うときのため）
function trainModel(samples, mn, mx, beta, ctr) {
  const cum = new Int32Array(beta), w = (mx - mn) / beta;
  for (const x of samples) { let i = Math.floor((x - mn) / w); if (i >= beta) i = beta - 1; if (i < 0) i = 0; cum[i]++; }
  for (let i = 1; i < beta; i++) cum[i] += cum[i - 1];
  if (ctr) { ctr.ops += samples.length + beta; }
  return { mn, mx, beta, w, cum, alpha: samples.length };
}
function bucketOf(model, x, gamma) {
  let i = Math.floor((x - model.mn) / model.w); if (i >= model.beta) i = model.beta - 1; if (i < 0) i = 0;
  let b = Math.floor(model.cum[i] / model.alpha * gamma); if (b > gamma) b = gamma; return b;
}
// 振り分け（安定）。返り値: バケットの境界 starts（長さ γ+2）
function distribute(a, lo, hi, model, gamma, ctr) {
  const n = hi - lo, ids = new Int32Array(n), cnt = new Int32Array(gamma + 2), tmp = new Array(n);
  auxAlloc(ctr, 2 * n + gamma + 2);
  for (let k = 0; k < n; k++) { const b = bucketOf(model, a[lo + k], gamma); ids[k] = b; cnt[b + 1]++; }
  ctr.ops += n;
  for (let b = 1; b < gamma + 2; b++) cnt[b] += cnt[b - 1];
  const starts = cnt.slice();
  for (let k = 0; k < n; k++) tmp[cnt[ids[k]]++] = a[lo + k];
  for (let k = 0; k < n; k++) a[lo + k] = tmp[k];
  auxFree(ctr, 2 * n + gamma + 2);
  return starts;
}
function fallbackSort(a, lo, hi, ctr) {
  const sub = a.slice(lo, hi); auxAlloc(ctr, hi - lo);
  B.CANDS.tim_ada_gal_trim(sub, ctr);
  for (let k = 0; k < sub.length; k++) a[lo + k] = sub[k];
  auxFree(ctr, hi - lo); ctr.fallbacks = (ctr.fallbacks || 0) + 1; ctr.fallbackElems = (ctr.fallbackElems || 0) + (hi - lo);
}
function rec(a, lo, hi, ctr, rng, depth, opts, model0) {
  const n = hi - lo; if (n < 2) return;
  if (depth + 1 > ctr.depth) ctr.depth = depth + 1;
  const tau = opts.tau ?? TAU;
  if (n < tau) { binaryInsertion(a, lo, hi, ctr); return; }
  const k = Math.max(2, Math.floor(Math.pow(n, opts.exp ?? EXP)));
  let model;
  if (model0) model = model0; // 事前学習モデル（最上位だけ）。最小・最大も標本も使わない
  else {
    const [mn, mx] = minMax(a, lo, hi, ctr); if (!(mn < mx)) return; // 全部等しい（比較は minMax の中で数えた）
    const smp = new Array(k); auxAlloc(ctr, k + k);
    for (let j = 0; j < k; j++) smp[j] = a[lo + Math.floor(rng() * n)];
    model = trainModel(smp, mn, mx, k, ctr); auxFree(ctr, k + k);
  }
  const gamma = k, delta = k;
  const st = distribute(a, lo, hi, model, gamma, ctr);
  for (let b = 0; b <= gamma; b++) {
    const s = st[b], e = st[b + 1], m = e - s; if (m < 2) continue;
    if (m >= delta) fallbackSort(a, lo + s, lo + e, ctr);
    else rec(a, lo + s, lo + e, ctr, rng, depth + 1, opts, null);
  }
}
// pcfSort(a, ctr, opts): in-place、安定。opts.tau（既定 32）、opts.exp（既定 0.75）、opts.seed（標本の乱数）、opts.model（事前学習モデル）
function pcfSort(a, ctr, opts = {}) {
  if (ctr.ops === undefined) ctr.ops = 0;
  const rng = P.mulberry32((opts.seed ?? 20241217) ^ a.length);
  rec(a, 0, a.length, ctr, rng, 0, opts, opts.model || null);
}
// 事前学習モデル: ある族の配列の値（標本）から最上位の CDF を作る。値の範囲もその標本から決める
function pretrain(samples, n) { let mn = Infinity, mx = -Infinity; for (const x of samples) { if (x < mn) mn = x; if (x > mx) mx = x; } if (!(mn < mx)) mx = mn + 1; const k = Math.max(2, Math.floor(Math.pow(n, EXP))); return trainModel(samples, mn, mx, k, null); }
module.exports = { pcfSort, pretrain, trainModel, TAU, EXP };
