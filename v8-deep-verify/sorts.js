// sorts.js — 比較回数を数える4種のソート（＋変種）
// すべて Int32Array / Array を in-place で整列する。比較は ctr.c に加算する。
// メモリは ctr.aux（補助配列の要素数のピーク）と ctr.depth（再帰深さのピーク）で記録する。
'use strict';

// aux: 補助配列の同時ピーク要素数, allocs: 補助配列を確保した回数, auxTotal: 確保した要素数の合計（v8-deep-verify で追加）
function newCounter() { return { c: 0, aux: 0, auxNow: 0, depth: 0, depthNow: 0, allocs: 0, auxTotal: 0 }; }
function auxAlloc(ctr, k) { ctr.allocs++; ctr.auxTotal += k; ctr.auxNow += k; if (ctr.auxNow > ctr.aux) ctr.aux = ctr.auxNow; }
function auxFree(ctr, k) { ctr.auxNow -= k; }
function enter(ctr) { ctr.depthNow++; if (ctr.depthNow > ctr.depth) ctr.depth = ctr.depthNow; }
function leave(ctr) { ctr.depthNow--; }

// ---------------------------------------------------------------- 挿入ソート
// 右から線形に走査し、a[j] <= key で停止（安定）。
function insertionSort(a, ctr) {
  const n = a.length;
  for (let i = 1; i < n; i++) {
    const key = a[i];
    let j = i - 1;
    while (j >= 0) {
      ctr.c++;
      if (a[j] > key) { a[j + 1] = a[j]; j--; } else break;
    }
    a[j + 1] = key;
  }
}

// 挿入ソートの比較回数を実際に走らせずに正確に求める（大きなN用）。
// 比較回数 = 転倒数 + (n-1) - #{i>=1 : a[i] < min(a[0..i-1])}
function insertionComparisonsExact(arr) {
  const n = arr.length;
  let prefixMinHits = 0, mn = arr[0];
  for (let i = 1; i < n; i++) { if (arr[i] < mn) { prefixMinHits++; mn = arr[i]; } }
  return countInversions(arr) + (n - 1) - prefixMinHits;
}
function countInversions(arr) {
  const a = Array.from(arr), tmp = new Array(a.length);
  let inv = 0;
  for (let w = 1; w < a.length; w *= 2) {
    for (let lo = 0; lo < a.length; lo += 2 * w) {
      const mid = Math.min(lo + w, a.length), hi = Math.min(lo + 2 * w, a.length);
      let i = lo, j = mid, k = lo;
      while (i < mid && j < hi) {
        if (a[i] <= a[j]) tmp[k++] = a[i++]; else { inv += mid - i; tmp[k++] = a[j++]; }
      }
      while (i < mid) tmp[k++] = a[i++];
      while (j < hi) tmp[k++] = a[j++];
      for (let t = lo; t < hi; t++) a[t] = tmp[t];
    }
  }
  return inv;
}

// ---------------------------------------------------------------- マージソート
// トップダウン、要素数1まで分割、標準マージ（安定、<= で左優先）。
// opts.skipSorted: 左末尾 <= 右先頭 ならマージを省く（1比較）変種。
// opts.buffer: 'full'（既定: n 要素を1回確保）, 'half'（⌈n/2⌉ を1回確保し左半分だけ退避）, 'per'（マージごとに区間長を確保・解放）
//   比較回数はどの戦略でも同じ。違うのはメモリの確保回数とピーク。
function mergeSort(a, ctr, opts = {}) {
  const n = a.length;
  const mode = opts.buffer || 'full';
  let buf = null;
  if (mode === 'full') { buf = new Array(n); auxAlloc(ctr, n); }
  if (mode === 'half') { buf = new Array((n + 1) >>> 1); auxAlloc(ctr, (n + 1) >>> 1); }
  function rec(lo, hi) { // [lo, hi)
    if (hi - lo < 2) return;
    enter(ctr);
    const mid = (lo + hi) >>> 1;
    rec(lo, mid); rec(mid, hi);
    if (opts.skipSorted) { ctr.c++; if (a[mid - 1] <= a[mid]) { leave(ctr); return; } }
    if (mode === 'half') {
      const l1 = mid - lo; for (let t = 0; t < l1; t++) buf[t] = a[lo + t];
      let i = 0, j = mid, k = lo;
      while (i < l1 && j < hi) { ctr.c++; if (buf[i] <= a[j]) a[k++] = buf[i++]; else a[k++] = a[j++]; }
      while (i < l1) a[k++] = buf[i++];
      leave(ctr); return;
    }
    if (mode === 'per') { buf = new Array(hi - lo); auxAlloc(ctr, hi - lo); }
    const off = mode === 'per' ? lo : 0;
    let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) { ctr.c++; if (a[i] <= a[j]) buf[k++ - off] = a[i++]; else buf[k++ - off] = a[j++]; }
    while (i < mid) buf[k++ - off] = a[i++];
    while (j < hi) buf[k++ - off] = a[j++];
    for (let t = lo; t < hi; t++) a[t] = buf[t - off];
    if (mode === 'per') auxFree(ctr, hi - lo);
    leave(ctr);
  }
  rec(0, n);
  if (mode === 'full') auxFree(ctr, n);
  if (mode === 'half') auxFree(ctr, (n + 1) >>> 1);
}
// ---------------------------------------------------------------- クイックソート
// 既定: 3点中央値（先頭・中央・末尾）ピボット + Hoare分割、カットオフなし。
// opts.pivot = 'random' でランダムピボット（opts.rng 必須）。
function quickSort(a, ctr, opts = {}) {
  const pivotMode = opts.pivot || 'median3';
  const rng = opts.rng;
  function med3(i, j, k) {
    ctr.c++;
    if (a[i] < a[j]) {
      ctr.c++; if (a[j] < a[k]) return j;
      ctr.c++; return a[i] < a[k] ? k : i;
    } else {
      ctr.c++; if (a[i] < a[k]) return i;
      ctr.c++; return a[j] < a[k] ? k : j;
    }
  }
  function rec(lo, hi) { // [lo, hi] inclusive
    // 末尾再帰を除去し、短い側だけ再帰（深さ O(log n) を保証）
    while (lo < hi) {
      enter(ctr);
      let p;
      if (pivotMode === 'random') p = lo + Math.floor(rng() * (hi - lo + 1));
      else p = (hi - lo >= 2) ? med3(lo, (lo + hi) >>> 1, hi) : lo;
      const pv = a[p];
      let i = lo - 1, j = hi + 1;
      for (;;) {
        do { i++; ctr.c++; } while (a[i] < pv);
        do { j--; ctr.c++; } while (a[j] > pv);
        if (i >= j) break;
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      // [lo, j] と [j+1, hi]
      if (j - lo < hi - j - 1) { rec(lo, j); leave(ctr); lo = j + 1; }
      else { rec(j + 1, hi); leave(ctr); hi = j; }
    }
  }
  if (a.length > 1) rec(0, a.length - 1);
}

// ---------------------------------------------------------------- Timsort風
// CPython listsort に倣う: run検出（厳密降順は反転）、minrun まで二分挿入で延長、
// スタックの不変条件（修正版）でマージ。
// opts.gallop=false（既定）: ギャロップもマージ前のトリミングもしない素朴なマージ。
// opts.linearInsertion=true: minrun までの延長を線形挿入で行う（二分挿入の代わり）。
// opts.gallop=true: マージ前トリミング（gallop）とギャロップモード（MIN_GALLOP=7 適応）あり。
function computeMinrun(n) {
  let r = 0;
  while (n >= 64) { r |= n & 1; n >>= 1; }
  return n + r;
}
function timSort(a, ctr, opts = {}) {
  const n = a.length;
  const gallop = !!opts.gallop;
  if (n < 2) return;
  const lt = (x, y) => { ctr.c++; return x < y; };

  function binaryInsertion(lo, hi, start) { // a[lo,start) は整列済み
    for (let i = start; i < hi; i++) {
      const pivot = a[i];
      let l = lo, r = i;
      while (l < r) { const m = (l + r) >>> 1; if (lt(pivot, a[m])) r = m; else l = m + 1; }
      for (let k = i; k > l; k--) a[k] = a[k - 1];
      a[l] = pivot;
    }
  }
  function linearInsertion(lo, hi, start) { // 右から線形走査の挿入（素朴な実装でよく使われる形）
    for (let i = start; i < hi; i++) {
      const key = a[i]; let j = i - 1;
      while (j >= lo && lt(key, a[j])) { a[j + 1] = a[j]; j--; }
      a[j + 1] = key;
    }
  }
  function countRunAndMakeAscending(lo, hi) {
    let runHi = lo + 1;
    if (runHi === hi) return 1;
    if (lt(a[runHi], a[lo])) { // 厳密降順
      runHi++;
      while (runHi < hi && lt(a[runHi], a[runHi - 1])) runHi++;
      for (let i = lo, j = runHi - 1; i < j; i++, j--) { const t = a[i]; a[i] = a[j]; a[j] = t; }
    } else {
      runHi++;
      while (runHi < hi && !lt(a[runHi], a[runHi - 1])) runHi++;
    }
    return runHi - lo;
  }

  // --- ギャロップ（exponential search）
  // gallopLeft: key を arr[base..base+len) に入れる最左位置（key より小さい要素の個数）
  function gallopLeft(key, arr, base, len, hint) {
    let lastOfs = 0, ofs = 1;
    if (lt(arr[base + hint], key)) {
      const maxOfs = len - hint;
      while (ofs < maxOfs && lt(arr[base + hint + ofs], key)) { lastOfs = ofs; ofs = (ofs << 1) + 1; if (ofs <= 0) ofs = maxOfs; }
      if (ofs > maxOfs) ofs = maxOfs;
      lastOfs += hint; ofs += hint;
    } else {
      const maxOfs = hint + 1;
      while (ofs < maxOfs && !lt(arr[base + hint - ofs], key)) { lastOfs = ofs; ofs = (ofs << 1) + 1; if (ofs <= 0) ofs = maxOfs; }
      if (ofs > maxOfs) ofs = maxOfs;
      const tmp = lastOfs; lastOfs = hint - ofs; ofs = hint - tmp;
    }
    lastOfs++;
    while (lastOfs < ofs) { const m = lastOfs + ((ofs - lastOfs) >>> 1); if (lt(arr[base + m], key)) lastOfs = m + 1; else ofs = m; }
    return ofs;
  }
  // gallopRight: key を入れる最右位置（key 以下の要素の個数）
  function gallopRight(key, arr, base, len, hint) {
    let ofs = 1, lastOfs = 0;
    if (lt(key, arr[base + hint])) {
      const maxOfs = hint + 1;
      while (ofs < maxOfs && lt(key, arr[base + hint - ofs])) { lastOfs = ofs; ofs = (ofs << 1) + 1; if (ofs <= 0) ofs = maxOfs; }
      if (ofs > maxOfs) ofs = maxOfs;
      const tmp = lastOfs; lastOfs = hint - ofs; ofs = hint - tmp;
    } else {
      const maxOfs = len - hint;
      while (ofs < maxOfs && !lt(key, arr[base + hint + ofs])) { lastOfs = ofs; ofs = (ofs << 1) + 1; if (ofs <= 0) ofs = maxOfs; }
      if (ofs > maxOfs) ofs = maxOfs;
      lastOfs += hint; ofs += hint;
    }
    lastOfs++;
    while (lastOfs < ofs) { const m = lastOfs + ((ofs - lastOfs) >>> 1); if (lt(key, arr[base + m])) ofs = m; else lastOfs = m + 1; }
    return ofs;
  }

  let minGallop = 7;
  // 素朴マージ（gallop無し）: 短い方を一時配列へ
  function mergeSimple(b1, l1, b2, l2) {
    if (l1 <= l2) {
      const tmp = a.slice(b1, b1 + l1); auxAlloc(ctr, l1);
      let i = 0, j = b2, k = b1; const e2 = b2 + l2;
      while (i < l1 && j < e2) { if (lt(a[j], tmp[i])) a[k++] = a[j++]; else a[k++] = tmp[i++]; }
      while (i < l1) a[k++] = tmp[i++];
      auxFree(ctr, l1);
    } else {
      const tmp = a.slice(b2, b2 + l2); auxAlloc(ctr, l2);
      let i = b1 + l1 - 1, j = l2 - 1, k = b2 + l2 - 1;
      while (i >= b1 && j >= 0) { if (lt(tmp[j], a[i])) a[k--] = a[i--]; else a[k--] = tmp[j--]; }
      while (j >= 0) a[k--] = tmp[j--];
      auxFree(ctr, l2);
    }
  }
  // ギャロップ付きマージ（CPython/Java TimSort の mergeLo/mergeHi を簡潔化した移植）
  function mergeLo(b1, l1, b2, l2) {
    const tmp = a.slice(b1, b1 + l1); auxAlloc(ctr, l1);
    let c1 = 0, c2 = b2, dest = b1;
    a[dest++] = a[c2++];
    if (--l2 === 0) { for (let t = 0; t < l1; t++) a[dest + t] = tmp[c1 + t]; auxFree(ctr, tmp.length); return; }
    if (l1 === 1) { for (let t = 0; t < l2; t++) a[dest + t] = a[c2 + t]; a[dest + l2] = tmp[c1]; auxFree(ctr, tmp.length); return; }
    outer: for (;;) {
      let count1 = 0, count2 = 0;
      do {
        if (lt(a[c2], tmp[c1])) { a[dest++] = a[c2++]; count2++; count1 = 0; if (--l2 === 0) break outer; }
        else { a[dest++] = tmp[c1++]; count1++; count2 = 0; if (--l1 === 1) break outer; }
      } while ((count1 | count2) < minGallop);
      do {
        count1 = gallopRight(a[c2], tmp, c1, l1, 0);
        if (count1 !== 0) { for (let t = 0; t < count1; t++) a[dest + t] = tmp[c1 + t]; dest += count1; c1 += count1; l1 -= count1; if (l1 <= 1) break outer; }
        a[dest++] = a[c2++]; if (--l2 === 0) break outer;
        count2 = gallopLeft(tmp[c1], a, c2, l2, 0);
        if (count2 !== 0) { for (let t = 0; t < count2; t++) a[dest + t] = a[c2 + t]; dest += count2; c2 += count2; l2 -= count2; if (l2 === 0) break outer; }
        a[dest++] = tmp[c1++]; if (--l1 === 1) break outer;
        minGallop--;
      } while (count1 >= 7 || count2 >= 7);
      if (minGallop < 0) minGallop = 0;
      minGallop += 2;
    }
    if (minGallop < 1) minGallop = 1;
    if (l1 === 1) { for (let t = 0; t < l2; t++) a[dest + t] = a[c2 + t]; a[dest + l2] = tmp[c1]; }
    else { for (let t = 0; t < l1; t++) a[dest + t] = tmp[c1 + t]; }
    auxFree(ctr, tmp.length);
  }
  function mergeHi(b1, l1, b2, l2) {
    const tmp = a.slice(b2, b2 + l2); auxAlloc(ctr, l2);
    let c1 = b1 + l1 - 1, c2 = l2 - 1, dest = b2 + l2 - 1;
    a[dest--] = a[c1--];
    if (--l1 === 0) { for (let t = 0; t < l2; t++) a[dest - (l2 - 1) + t] = tmp[t]; auxFree(ctr, tmp.length); return; }
    if (l2 === 1) { dest -= l1; c1 -= l1; for (let t = l1 - 1; t >= 0; t--) a[dest + 1 + t] = a[c1 + 1 + t]; a[dest] = tmp[c2]; auxFree(ctr, tmp.length); return; }
    outer: for (;;) {
      let count1 = 0, count2 = 0;
      do {
        if (lt(tmp[c2], a[c1])) { a[dest--] = a[c1--]; count1++; count2 = 0; if (--l1 === 0) break outer; }
        else { a[dest--] = tmp[c2--]; count2++; count1 = 0; if (--l2 === 1) break outer; }
      } while ((count1 | count2) < minGallop);
      do {
        count1 = l1 - gallopRight(tmp[c2], a, b1, l1, l1 - 1);
        if (count1 !== 0) { dest -= count1; c1 -= count1; l1 -= count1; for (let t = count1 - 1; t >= 0; t--) a[dest + 1 + t] = a[c1 + 1 + t]; if (l1 === 0) break outer; }
        a[dest--] = tmp[c2--]; if (--l2 === 1) break outer;
        count2 = l2 - gallopLeft(a[c1], tmp, 0, l2, l2 - 1);
        if (count2 !== 0) { dest -= count2; c2 -= count2; l2 -= count2; for (let t = 0; t < count2; t++) a[dest + 1 + t] = tmp[c2 + 1 + t]; if (l2 <= 1) break outer; }
        a[dest--] = a[c1--]; if (--l1 === 0) break outer;
        minGallop--;
      } while (count1 >= 7 || count2 >= 7);
      if (minGallop < 0) minGallop = 0;
      minGallop += 2;
    }
    if (minGallop < 1) minGallop = 1;
    if (l2 === 1) { dest -= l1; c1 -= l1; for (let t = l1 - 1; t >= 0; t--) a[dest + 1 + t] = a[c1 + 1 + t]; a[dest] = tmp[c2]; }
    else { for (let t = 0; t < l2; t++) a[dest - (l2 - 1) + t] = tmp[t]; }
    auxFree(ctr, tmp.length);
  }

  const runBase = [], runLen = [];
  function mergeAt(i) {
    let b1 = runBase[i], l1 = runLen[i];
    let b2 = runBase[i + 1], l2 = runLen[i + 1];
    runLen[i] = l1 + l2;
    runBase.splice(i + 1, 1); runLen.splice(i + 1, 1);
    if (!gallop) { mergeSimple(b1, l1, b2, l2); return; }
    // トリミング: run2[0] が run1 のどこに入るか、run1 末尾が run2 のどこに入るか
    const k = gallopRight(a[b2], a, b1, l1, 0);
    b1 += k; l1 -= k;
    if (l1 === 0) return;
    l2 = gallopLeft(a[b1 + l1 - 1], a, b2, l2, l2 - 1);
    if (l2 === 0) return;
    if (l1 <= l2) mergeLo(b1, l1, b2, l2); else mergeHi(b1, l1, b2, l2);
  }
  function mergeCollapse() {
    while (runLen.length > 1) {
      let m = runLen.length - 2;
      if ((m > 0 && runLen[m - 1] <= runLen[m] + runLen[m + 1]) ||
          (m > 1 && runLen[m - 2] <= runLen[m - 1] + runLen[m])) {
        if (runLen[m - 1] < runLen[m + 1]) m--;
      } else if (runLen[m] > runLen[m + 1]) break;
      mergeAt(m);
    }
  }
  function mergeForceCollapse() {
    while (runLen.length > 1) {
      let m = runLen.length - 2;
      if (m > 0 && runLen[m - 1] < runLen[m + 1]) m--;
      mergeAt(m);
    }
  }

  const minrun = computeMinrun(n);
  let lo = 0, rem = n;
  while (rem > 0) {
    let runL = countRunAndMakeAscending(lo, n);
    if (runL < minrun) {
      const force = Math.min(rem, minrun);
      if (opts.linearInsertion) linearInsertion(lo, lo + force, lo + runL);
      else binaryInsertion(lo, lo + force, lo + runL);
      runL = force;
    }
    runBase.push(lo); runLen.push(runL);
    mergeCollapse();
    lo += runL; rem -= runL;
  }
  mergeForceCollapse();
}

module.exports = {
  newCounter, insertionSort, insertionComparisonsExact, countInversions,
  mergeSort, quickSort, timSort, computeMinrun,
};

// ---------------------------------------------------------------- v9 用: 予算つき挿入ソート
// 挿入ソートを進めながら、累積比較回数が g·i + h を超えたらその場で打ち切る（キーを現在位置に置くので配列は常に並べ替えの途中の正しい順列）。
// 打ち切ったら配列全体を Timsort風で整列する。前半は整列済みなので Timsort の run 検出がそのまま使える。
// 挿入が完走したときの比較回数は通常の挿入ソートと同じ。打ち切ったときの余分な損失は高々 g·i + h + (n−1)。
function guardedInsertionSort(a, ctr, g = 4, h = 64) {
  const n = a.length; let aborted = false, at = n;
  outer: for (let i = 1; i < n; i++) {
    const key = a[i]; let j = i - 1;
    while (j >= 0) {
      ctr.c++;
      if (a[j] > key) { a[j + 1] = a[j]; j--; } else break;
      if (ctr.c > g * i + h) { a[j + 1] = key; aborted = true; at = i; break outer; }
    }
    a[j + 1] = key;
  }
  if (aborted) timSort(a, ctr, { linearInsertion: true });
  return { aborted, at };
}
module.exports.guardedInsertionSort = guardedInsertionSort;
