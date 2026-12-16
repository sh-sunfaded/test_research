// patterns.js — 18パターン（＋汎化確認用の追加パターン）の生成
'use strict';

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleRange(a, lo, hi, rng) { // [lo,hi)
  for (let i = hi - 1; i > lo; i--) {
    const j = lo + Math.floor(rng() * (i - lo + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
}
const iota = n => Array.from({ length: n }, (_, i) => i);

// 攪乱: 全体の pct% の要素が動くように、ランダムな2点の交換を round(n*pct/100/2) 回行う
function perturb(a, pct, rng) {
  const swaps = Math.round(a.length * pct / 100 / 2);
  for (let s = 0; s < swaps; s++) {
    const i = Math.floor(rng() * a.length), j = Math.floor(rng() * a.length);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

const PATTERNS = {
  sorted: (n) => iota(n),
  nearly1: (n, r) => perturb(iota(n), 1, r),
  nearly2: (n, r) => perturb(iota(n), 2, r),
  nearly5: (n, r) => perturb(iota(n), 5, r),
  nearly10: (n, r) => perturb(iota(n), 10, r),
  random: (n, r) => { const a = iota(n); shuffleRange(a, 0, n, r); return a; },
  rev: (n) => iota(n).reverse(),
  near_rev: (n, r) => perturb(iota(n).reverse(), 2, r),
  few: (n, r) => Array.from({ length: n }, () => Math.floor(r() * 10)),
  saw: (n) => Array.from({ length: n }, (_, i) => i % 30),
  // オルガンパイプ: 0,1,...,ピーク,...,1,0（山型）
  organ: (n) => Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i)),
  // 逆オルガンパイプ: 谷型
  pipeorgan: (n) => Array.from({ length: n }, (_, i) => Math.max(i, n - 1 - i)),
  // blocks: ブロック同士は整列済み（ブロック k は値 100k..100k+99）、ブロック内をシャッフル
  //   （「100要素ブロックごとにソート済み、内部シャッフル」の読み。別の読みは EXTRA.blocks_shuffled_order）
  blocks: (n, r) => { const a = iota(n); for (let lo = 0; lo < n; lo += 100) shuffleRange(a, lo, Math.min(n, lo + 100), r); return a; },
  // 前半に偶数を昇順、後半に奇数を昇順
  halfsorted: (n) => { const out = []; for (let v = 0; v < n; v += 2) out.push(v); for (let v = 1; v < n; v += 2) out.push(v); return out; },
  // 整列済みを200要素ごとにブロック内シャッフル
  shuffled_runs: (n, r) => { const a = iota(n); for (let lo = 0; lo < n; lo += 200) shuffleRange(a, lo, Math.min(n, lo + 200), r); return a; },
  // 回転: 整列済みを [n/4, 3n/4) のランダムな量だけ回転
  rotated: (n, r) => { const k = Math.floor(n / 4 + r() * n / 2); const a = iota(n); return a.slice(k).concat(a.slice(0, k)); },
  // 各要素がソート位置から ±10 以内: キー i + U(0,10) で並べ替えた添字列
  ksorted: (n, r) => { const key = iota(n).map(i => i + r() * 10); return iota(n).sort((x, y) => key[x] - key[y]); },
  // 交互: 0, n-1, 2, n-3, 4, ...
  alternating: (n) => Array.from({ length: n }, (_, i) => (i % 2 === 0 ? i : n - i)),
};
const NAMES = Object.keys(PATTERNS);

// 汎化確認用（18パターンに含まれない、v6設計に使っていない追加パターン）
const EXTRA = {
  // blocks の別の読み: 100要素ブロックの中身は整列済み、ブロックの並び順をシャッフル
  blocks_shuffled_order: (n, r) => {
    const B = 100, nb = Math.ceil(n / B), order = iota(nb); shuffleRange(order, 0, nb, r);
    const out = [];
    for (const b of order) for (let v = b * B; v < Math.min(n, (b + 1) * B); v++) out.push(v);
    return out;
  },
  // 整列済みの末尾10%だけランダム
  sorted_tail_random: (n, r) => { const a = iota(n); shuffleRange(a, Math.floor(n * 0.9), n, r); return a; },
  // ランダム長（10〜500）の昇順/降順runの連結（値域は全体でランダム）
  random_runs: (n, r) => {
    const vals = iota(n); shuffleRange(vals, 0, n, r);
    let i = 0; const out = [];
    while (i < n) { const L = Math.min(n - i, 10 + Math.floor(r() * 491)); const seg = vals.slice(i, i + L).sort((x, y) => x - y); if (r() < 0.5) seg.reverse(); out.push(...seg); i += L; }
    return out;
  },
  // 整列済み2列をランダムに混ぜた（各列内の順序は保つ）
  interleaved2: (n, r) => { const a = [], b = []; for (let v = 0; v < n; v++) (r() < 0.5 ? a : b).push(v); const out = []; let i = 0, j = 0; while (i < a.length || j < b.length) { if (j >= b.length || (i < a.length && r() < 0.5)) out.push(a[i++]); else out.push(b[j++]); } return out; },
  // 降順ブロック（50要素ずつ降順、ブロックは昇順に並ぶ）
  desc_blocks: (n) => { const out = []; for (let lo = 0; lo < n; lo += 50) { for (let v = Math.min(n, lo + 50) - 1; v >= lo; v--) out.push(v); } return out; },
  // 3要素周期の交互（0, n-1, n-2, 3, n-4, n-5, ...）: 交互パターンの変種
  alternating3: (n) => Array.from({ length: n }, (_, i) => (i % 3 === 0 ? i : n - i)),
  // 重複多め（値100種）＋ほぼ整列
  dup_nearly: (n, r) => perturb(Array.from({ length: n }, (_, i) => Math.floor(i / (n / 100))), 2, r),
};

module.exports = { mulberry32, PATTERNS, NAMES, EXTRA };
