'use strict';
// measure.js — パターン×シードごとに4種（＋変種）の比較回数とメモリを測る
const S = require('./sorts'), P = require('./patterns');

const MAIN = ['insertion', 'merge', 'quick', 'timsort'];
function runAll(base, opts = {}) {
  const out = {};
  const n = base.length;
  // 挿入: N<=5000 は実走、それより大きい場合は厳密式（test.js で一致を確認済み）
  if (n <= 5000 && !opts.insFormula) { const c = S.newCounter(); S.insertionSort(base.slice(), c); out.insertion = { cmp: c.c, aux: 0, depth: 0 }; }
  else out.insertion = { cmp: S.insertionComparisonsExact(base), aux: 0, depth: 0 };
  const run = (name, f) => { const c = S.newCounter(); f(base.slice(), c); out[name] = { cmp: c.c, aux: c.aux, depth: c.depth }; };
  run('merge', (a, c) => S.mergeSort(a, c));
  run('quick', (a, c) => S.quickSort(a, c));
  // 本実験の「Timsort風」: run検出 + minrun まで線形挿入で延長 + スタック不変条件でマージ（ギャロップなし）
  run('timsort', (a, c) => S.timSort(a, c, { linearInsertion: true }));
  if (opts.variants) {
    run('merge_skip', (a, c) => S.mergeSort(a, c, { skipSorted: true }));
    run('quick_random', (a, c) => S.quickSort(a, c, { pivot: 'random', rng: P.mulberry32(opts.seed * 7919 + 1) }));
    run('timsort_binary', (a, c) => S.timSort(a, c));                  // 二分挿入（CPython と同じ延長方法）
    run('timsort_gallop', (a, c) => S.timSort(a, c, { gallop: true })); // 二分挿入 + トリミング + ギャロップ
  }
  return out;
}
function best(res, keys = MAIN) {
  const m = Math.min(...keys.map(k => res[k].cmp));
  return { min: m, winners: keys.filter(k => res[k].cmp === m) };
}
module.exports = { runAll, best, MAIN };
