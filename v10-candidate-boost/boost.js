'use strict';
// boost.js — 強化版の候補ソート（比較回数とメモリを数える）。v10 実験用に新しく書いた。
// どれも in-place で整列し、比較は ctr.c に加算する。メモリは sorts.js と同じ counter（aux=補助配列の同時ピーク要素数,
// auxTotal=確保した要素数の合計, allocs=確保回数, depth=再帰深さのピーク）で数える。
const S = require('./sorts');
const { newCounter } = S;
function auxAlloc(ctr, k) { ctr.allocs++; ctr.auxTotal += k; ctr.auxNow += k; if (ctr.auxNow > ctr.aux) ctr.aux = ctr.auxNow; }
function auxFree(ctr, k) { ctr.auxNow -= k; }

// ============================================================ Timsort 系（設定で部品を切り替える）
// opts.ins      : 'linear'（右から線形走査の挿入。前回までの「Timsort風」）| 'binary'（二分挿入。CPython と同じ）
// opts.gallop   : マージ中のギャロップモード（MIN_GALLOP から適応的に上下）
// opts.trim     : マージ前の切り詰め（run2 先頭が run1 のどこに入るか、run1 末尾が run2 のどこに入るかをギャロップで探し、
//                 動かなくてよい両端を外す。左右が既に整列なら比較 O(log) でマージを省く）。CPython と同じ。
// opts.check    : マージ前の1比較チェック（run1 末尾 <= run2 先頭ならマージ省略）。trim より先に行う。
// opts.policy   : 'tim'（Timsort のスタック不変条件、修正版）| 'power'（Powersort。CPython 3.11 以降の方式）
// opts.minGallop: ギャロップモードに入る連続勝ち数の初期値（既定 7）
// opts.minrun   : 'std'（CPython と同じ 32〜64）| 数値で固定
function timBoost(a, ctr, opts = {}) {
  const n = a.length; if (n < 2) return;
  const ins = opts.ins || 'binary', useGallop = !!opts.gallop, trim = !!opts.trim, check = !!opts.check;
  const policy = opts.policy || 'tim', MG0 = opts.minGallop ?? 7;
  const lt = (x, y) => { ctr.c++; return x < y; };
  let minGallop = MG0;

  function binaryInsertion(lo, hi, start) { for (let i = start; i < hi; i++) { const p = a[i]; let l = lo, r = i; while (l < r) { const m = (l + r) >>> 1; if (lt(p, a[m])) r = m; else l = m + 1; } for (let k = i; k > l; k--) a[k] = a[k - 1]; a[l] = p; } }
  // adaptive: 直前の挿入が「その場」（動かさずに済んだ）なら、まず直前の要素と1回だけ比べる。外れたら残りを二分探索。
  //   ほぼ整列の run 延長では1要素1比較、ランダムでは二分挿入とほぼ同じ（直前がその場だった稀な場合だけ1比較多い）。
  function adaptiveInsertion(lo, hi, start) {
    let inPlace = true;
    for (let i = start; i < hi; i++) {
      const p = a[i]; let l = lo, r = i;
      if (inPlace) { if (!lt(p, a[i - 1])) continue; r = i - 1; }
      while (l < r) { const m = (l + r) >>> 1; if (lt(p, a[m])) r = m; else l = m + 1; }
      inPlace = l === i; for (let k = i; k > l; k--) a[k] = a[k - 1]; a[l] = p;
    }
  }
  // gallopback: 右端から指数探索（1, 3, 7, … 個戻る）してから二分探索。ずれが d なら約 2·log2(d) 比較。
  function gallopBackInsertion(lo, hi, start) {
    for (let i = start; i < hi; i++) {
      const p = a[i]; let ofs = 1, last = 0; // a[i-ofs] > p である間だけ戻る
      while (ofs <= i - lo && lt(p, a[i - ofs])) { last = ofs; ofs = ofs * 2 + 1; }
      let r = i - last, l = ofs > i - lo ? lo : i - ofs + 1;
      // 位置は (i-ofs, i-last] の中（a[i-ofs] <= p < a[i-last]）。last=0 なら r=i で「その場」
      while (l < r) { const m = (l + r) >>> 1; if (lt(p, a[m])) r = m; else l = m + 1; }
      for (let k = i; k > l; k--) a[k] = a[k - 1]; a[l] = p;
    }
  }
  function linearInsertion(lo, hi, start) { for (let i = start; i < hi; i++) { const key = a[i]; let j = i - 1; while (j >= lo && lt(key, a[j])) { a[j + 1] = a[j]; j--; } a[j + 1] = key; } }
  function countRun(lo, hi) {
    let r = lo + 1; if (r === hi) return 1;
    if (lt(a[r], a[lo])) { r++; while (r < hi && lt(a[r], a[r - 1])) r++; for (let i = lo, j = r - 1; i < j; i++, j--) { const t = a[i]; a[i] = a[j]; a[j] = t; } }
    else { r++; while (r < hi && !lt(a[r], a[r - 1])) r++; }
    return r - lo;
  }
  // gallopLeft: arr[base..base+len) で key より小さい要素の個数。gallopRight: key 以下の要素の個数。hint から指数探索。
  function gallopLeft(key, arr, base, len, hint) {
    let lastOfs = 0, ofs = 1;
    if (lt(arr[base + hint], key)) { const maxOfs = len - hint; while (ofs < maxOfs && lt(arr[base + hint + ofs], key)) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; lastOfs += hint; ofs += hint; }
    else { const maxOfs = hint + 1; while (ofs < maxOfs && !lt(arr[base + hint - ofs], key)) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; const t = lastOfs; lastOfs = hint - ofs; ofs = hint - t; }
    lastOfs++; while (lastOfs < ofs) { const m = lastOfs + ((ofs - lastOfs) >>> 1); if (lt(arr[base + m], key)) lastOfs = m + 1; else ofs = m; }
    return ofs;
  }
  function gallopRight(key, arr, base, len, hint) {
    let ofs = 1, lastOfs = 0;
    if (lt(key, arr[base + hint])) { const maxOfs = hint + 1; while (ofs < maxOfs && lt(key, arr[base + hint - ofs])) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; const t = lastOfs; lastOfs = hint - ofs; ofs = hint - t; }
    else { const maxOfs = len - hint; while (ofs < maxOfs && !lt(key, arr[base + hint + ofs])) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; lastOfs += hint; ofs += hint; }
    lastOfs++; while (lastOfs < ofs) { const m = lastOfs + ((ofs - lastOfs) >>> 1); if (lt(key, arr[base + m])) ofs = m; else lastOfs = m + 1; }
    return ofs;
  }
  // 前提を置かない一般形のマージ（trim なしでも正しい）。短い方を一時配列へ。useGallop=false なら素朴なマージ。
  // pre=true（切り詰め後）: run2 先頭 < run1 先頭、run1 末尾 > run2 末尾が保証されるので、CPython と同じく
  //   最初の1手と最後の1手を比較なしで置く（lim で「tmp の最後の1個」を残して止める）。
  function mergeLo(b1, l1, b2, l2, pre) { // l1 <= l2: run1 を退避して左から
    const tmp = a.slice(b1, b1 + l1); auxAlloc(ctr, l1);
    let i = 0, j = b2, k = b1; const e2 = b2 + l2, lim = pre ? l1 - 1 : l1;
    if (pre) { a[k++] = a[j++]; }
    outer: while (i < lim && j < e2) {
      let c1 = 0, c2 = 0;
      while (true) {
        if (lt(a[j], tmp[i])) { a[k++] = a[j++]; c2++; c1 = 0; if (j >= e2) break outer; if (useGallop && c2 >= minGallop) break; }
        else { a[k++] = tmp[i++]; c1++; c2 = 0; if (i >= lim) break outer; if (useGallop && c1 >= minGallop) break; }
      }
      let n1, n2;
      do {
        n1 = gallopRight(a[j], tmp, i, l1 - i, 0); for (let t = 0; t < n1; t++) a[k++] = tmp[i++]; if (i >= lim) break outer;
        a[k++] = a[j++]; if (j >= e2) break outer;                // tmp[i] > a[j] が確定
        n2 = gallopLeft(tmp[i], a, j, e2 - j, 0); for (let t = 0; t < n2; t++) a[k++] = a[j++]; if (j >= e2) break outer;
        a[k++] = tmp[i++]; if (i >= lim) break outer;              // a[j] >= tmp[i] が確定
        minGallop--;
      } while (n1 >= 7 || n2 >= 7);
      if (minGallop < 0) minGallop = 0; minGallop += 2;
    }
    if (pre && i === lim) { while (j < e2) a[k++] = a[j++]; }
    while (i < l1) a[k++] = tmp[i++];
    auxFree(ctr, l1);
  }
  function mergeHi(b1, l1, b2, l2, pre) { // l1 > l2: run2 を退避して右から
    const tmp = a.slice(b2, b2 + l2); auxAlloc(ctr, l2);
    let i = b1 + l1 - 1, j = l2 - 1, k = b2 + l2 - 1; const lim = pre ? 0 : -1; // pre: tmp[0] は全体の最小なので最後に置く
    if (pre) { a[k--] = a[i--]; }
    outer: while (i >= b1 && j > lim) {
      let c1 = 0, c2 = 0;
      while (true) {
        if (lt(tmp[j], a[i])) { a[k--] = a[i--]; c1++; c2 = 0; if (i < b1) break outer; if (useGallop && c1 >= minGallop) break; }
        else { a[k--] = tmp[j--]; c2++; c1 = 0; if (j <= lim) break outer; if (useGallop && c2 >= minGallop) break; }
      }
      let n1, n2;
      do {
        const len1 = i - b1 + 1; n1 = len1 - gallopRight(tmp[j], a, b1, len1, len1 - 1);
        for (let t = 0; t < n1; t++) a[k--] = a[i--]; if (i < b1) break outer;
        a[k--] = tmp[j--]; if (j <= lim) break outer;                // a[i] <= tmp[j] が確定
        const len2 = j + 1; n2 = len2 - gallopLeft(a[i], tmp, 0, len2, len2 - 1);
        for (let t = 0; t < n2; t++) a[k--] = tmp[j--]; if (j <= lim) break outer;
        a[k--] = a[i--]; if (i < b1) break outer;                 // tmp[j] < a[i] が確定
        minGallop--;
      } while (n1 >= 7 || n2 >= 7);
      if (minGallop < 0) minGallop = 0; minGallop += 2;
    }
    if (pre && j === 0) { while (i >= b1) a[k--] = a[i--]; }
    while (j >= 0) a[k--] = tmp[j--];
    auxFree(ctr, l2);
  }
  const base = [], len = [], pw = [];
  function mergeAt(i) {
    let b1 = base[i], l1 = len[i], b2 = base[i + 1], l2 = len[i + 1];
    len[i] = l1 + l2; base.splice(i + 1, 1); len.splice(i + 1, 1); pw.splice(i + 1, 1);
    if (check && !lt(a[b2], a[b1 + l1 - 1])) { ctr.skips = (ctr.skips || 0) + 1; return; }
    if (trim) {
      const k = gallopRight(a[b2], a, b1, l1, 0); b1 += k; l1 -= k; if (l1 === 0) { ctr.skips = (ctr.skips || 0) + 1; return; }
      l2 = gallopLeft(a[b1 + l1 - 1], a, b2, l2, l2 - 1); if (l2 === 0) return;
    }
    if (l1 <= l2) mergeLo(b1, l1, b2, l2, trim); else mergeHi(b1, l1, b2, l2, trim);
  }
  function collapseTim() {
    while (len.length > 1) {
      let m = len.length - 2;
      if ((m > 0 && len[m - 1] <= len[m] + len[m + 1]) || (m > 1 && len[m - 2] <= len[m - 1] + len[m])) { if (len[m - 1] < len[m + 1]) m--; }
      else if (len[m] > len[m + 1]) break;
      mergeAt(m);
    }
  }
  function powerOf(s1, n1, n2) { let r = 0, x = 2 * s1 + n1, y = x + n1 + n2; for (;;) { r++; if (x >= n) { x -= n; y -= n; } else if (y >= n) break; x *= 2; y *= 2; } return r; }
  function forceCollapse() { while (len.length > 1) { let m = len.length - 2; if (m > 0 && len[m - 1] < len[m + 1]) m--; mergeAt(m); } }

  const minrun = opts.minrun === undefined || opts.minrun === 'std' ? S.computeMinrun(n) : opts.minrun;
  let lo = 0, rem = n;
  while (rem > 0) {
    let runL = countRun(lo, n);
    if (runL < minrun) { const force = Math.min(rem, minrun); ({ linear: linearInsertion, binary: binaryInsertion, adaptive: adaptiveInsertion, gallopback: gallopBackInsertion })[ins](lo, lo + force, lo + runL); runL = force; }
    if (policy === 'power') {
      if (len.length) { const t = len.length - 1, p = powerOf(base[t], len[t], runL); while (len.length > 1 && pw[len.length - 2] > p) mergeAt(len.length - 2); pw[len.length - 1] = p; }
      base.push(lo); len.push(runL); pw.push(0);
    } else { base.push(lo); len.push(runL); pw.push(0); collapseTim(); }
    lo += runL; rem -= runL;
  }
  forceCollapse();
}

// ============================================================ 適応マージ
// mergeSkip: トップダウン・マージ（n 要素バッファ1本）＋「左末尾 <= 右先頭ならマージ省略」の1比較。sorts.js の skipSorted と同じ。
function mergeSkip(a, ctr) { S.mergeSort(a, ctr, { skipSorted: true }); }
// mergeNatural: 自然マージソート。run を検出（厳密降順は反転）し、隣り合う run を2つずつ順にマージする（ボトムアップ）。
//   マージ前に1比較で「既に整列」を確かめて省略。一時領域は短い方の run（最大 n/2）。最初の run 検出を除いて minrun の延長はしない。
//   opts.minrun > 0 のときだけ、短い run をその長さまで二分挿入で延ばす（Timsort との違いを切り分けるため）。
function mergeNatural(a, ctr, opts = {}) {
  const n = a.length; if (n < 2) return;
  const lt = (x, y) => { ctr.c++; return x < y; };
  const runs = []; let lo = 0;
  while (lo < n) {
    let r = lo + 1;
    if (r < n) {
      if (lt(a[r], a[lo])) { r++; while (r < n && lt(a[r], a[r - 1])) r++; for (let i = lo, j = r - 1; i < j; i++, j--) { const t = a[i]; a[i] = a[j]; a[j] = t; } }
      else { r++; while (r < n && !lt(a[r], a[r - 1])) r++; }
    }
    if (opts.minrun && r - lo < opts.minrun) { const hi = Math.min(n, lo + opts.minrun); for (let i = r; i < hi; i++) { const p = a[i]; let l = lo, rr = i; while (l < rr) { const m = (l + rr) >>> 1; if (lt(p, a[m])) rr = m; else l = m + 1; } for (let k = i; k > l; k--) a[k] = a[k - 1]; a[l] = p; } r = hi; }
    runs.push(r); lo = r;   // run の終端を記録
  }
  let ends = runs;
  while (ends.length > 1) {
    const next = []; let start = 0;
    for (let q = 0; q < ends.length; q += 2) {
      if (q + 1 >= ends.length) { next.push(ends[q]); break; }
      const m = ends[q], hi = ends[q + 1];
      if (lt(a[m], a[m - 1])) {                 // 1比較チェック（a[m-1] <= a[m] なら省略）
        const l1 = m - start, l2 = hi - m;
        if (l1 <= l2) { const tmp = a.slice(start, m); auxAlloc(ctr, l1); let i = 0, j = m, k = start; while (i < l1 && j < hi) { if (lt(a[j], tmp[i])) a[k++] = a[j++]; else a[k++] = tmp[i++]; } while (i < l1) a[k++] = tmp[i++]; auxFree(ctr, l1); }
        else { const tmp = a.slice(m, hi); auxAlloc(ctr, l2); let i = m - 1, j = l2 - 1, k = hi - 1; while (i >= start && j >= 0) { if (lt(tmp[j], a[i])) a[k--] = a[i--]; else a[k--] = tmp[j--]; } while (j >= 0) a[k--] = tmp[j--]; auxFree(ctr, l2); }
      }
      next.push(hi); start = hi;
    }
    ends = next;
  }
}

// ============================================================ 参考: カットオフつきクイック（実時間の比較用）
// 中央値3つ＋Hoare 分割、区間長 <= cut なら線形挿入。
function quickCut(a, ctr, cut = 16) {
  function med3(i, j, k) { ctr.c++; if (a[i] < a[j]) { ctr.c++; if (a[j] < a[k]) return j; ctr.c++; return a[i] < a[k] ? k : i; } ctr.c++; if (a[i] < a[k]) return i; ctr.c++; return a[j] < a[k] ? k : j; }
  function ins(lo, hi) { for (let i = lo + 1; i <= hi; i++) { const key = a[i]; let j = i - 1; while (j >= lo) { ctr.c++; if (a[j] > key) { a[j + 1] = a[j]; j--; } else break; } a[j + 1] = key; } }
  function rec(lo, hi) {
    while (hi - lo + 1 > cut) {
      ctr.depthNow++; if (ctr.depthNow > ctr.depth) ctr.depth = ctr.depthNow;
      const p = med3(lo, (lo + hi) >>> 1, hi), pv = a[p]; let i = lo - 1, j = hi + 1;
      for (;;) { do { i++; ctr.c++; } while (a[i] < pv); do { j--; ctr.c++; } while (a[j] > pv); if (i >= j) break; const t = a[i]; a[i] = a[j]; a[j] = t; }
      if (j - lo < hi - j - 1) { rec(lo, j); ctr.depthNow--; lo = j + 1; } else { rec(j + 1, hi); ctr.depthNow--; hi = j; }
    }
    ins(lo, hi);
  }
  if (a.length > 1) rec(0, a.length - 1);
}

// ============================================================ 予算つき挿入（v9 と同じ打ち切り規則。打ち切り後の整列先を選べる）
function guardedInsertion(a, ctr, g = 4, h = 64, fallback = (x, c) => S.timSort(x, c, { linearInsertion: true })) {
  const n = a.length; let aborted = false, at = n;
  outer: for (let i = 1; i < n; i++) {
    const key = a[i]; let j = i - 1;
    while (j >= 0) { ctr.c++; if (a[j] > key) { a[j + 1] = a[j]; j--; } else break; if (ctr.c > g * i + h) { a[j + 1] = key; aborted = true; at = i; break outer; } }
    a[j + 1] = key;
  }
  if (aborted) fallback(a, ctr);
  return { aborted, at };
}

// ============================================================ 候補一覧（名前 → 実行関数）
const TIM = {
  tim_lin:              { ins: 'linear' },                                         // 前回までの「Timsort風」（O4 の timsort と同じ）
  tim_bin:              { ins: 'binary' },                                         // + 二分挿入
  tim_lin_gal:          { ins: 'linear', gallop: true },                           // + ギャロップ（線形挿入のまま、切り詰めなし）
  tim_bin_gal:          { ins: 'binary', gallop: true },                           // 二分挿入 + ギャロップ
  tim_bin_trim:         { ins: 'binary', trim: true },                             // 二分挿入 + 切り詰め
  tim_bin_gal_trim:     { ins: 'binary', gallop: true, trim: true },               // 二分挿入 + ギャロップ + 切り詰め（= CPython の listsort。前回の gallopTim と同じ）
  tim_bin_gal_trim_chk: { ins: 'binary', gallop: true, trim: true, check: true },  // + マージ前の1比較チェック
  tim_ada_gal_trim:     { ins: 'adaptive', gallop: true, trim: true },             // 適応挿入（直前がその場なら1比較で確かめる）+ ギャロップ + 切り詰め
  tim_gb_gal_trim:      { ins: 'gallopback', gallop: true, trim: true },           // 右端からの指数探索で挿入 + ギャロップ + 切り詰め
  tim_power:            { ins: 'binary', gallop: true, trim: true, policy: 'power' },              // Powersort 方式のマージ順
  tim_power_chk:        { ins: 'binary', gallop: true, trim: true, check: true, policy: 'power' }, // Powersort + 1比較チェック
  tim_power_ada:        { ins: 'adaptive', gallop: true, trim: true, policy: 'power' },            // Powersort + 適応挿入
};
const CANDS = {};
for (const [k, o] of Object.entries(TIM)) CANDS[k] = (a, c) => timBoost(a, c, o);
CANDS.merge_td = (a, c) => S.mergeSort(a, c);            // O4 のマージ（素朴なトップダウン）
CANDS.merge_skip = mergeSkip;
CANDS.merge_nat = (a, c) => mergeNatural(a, c);
CANDS.quick = (a, c) => S.quickSort(a, c);                // O4 のクイック（中央値3つ＋Hoare、カットオフなし）
CANDS.quick_cut = (a, c) => quickCut(a, c, 16);

module.exports = { timBoost, mergeSkip, mergeNatural, quickCut, guardedInsertion, TIM, CANDS, newCounter };
