'use strict';
// plain.js — 実時間計測用の JS 版（Int32Array、比較回数の計数なし）。アルゴリズムは sorts_c.c と同じ
function insertion(a) { const n = a.length; for (let i = 1; i < n; i++) { const key = a[i]; let j = i - 1; while (j >= 0 && a[j] > key) { a[j + 1] = a[j]; j--; } a[j + 1] = key; } }
function mergeSort(a) {
  const n = a.length, buf = new Int32Array(n);
  function rec(lo, hi) { if (hi - lo < 2) return; const mid = (lo + hi) >>> 1; rec(lo, mid); rec(mid, hi);
    let i = lo, j = mid, k = lo; while (i < mid && j < hi) buf[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
    while (i < mid) buf[k++] = a[i++]; while (j < hi) buf[k++] = a[j++]; a.set(buf.subarray(lo, hi), lo); }
  rec(0, n);
}
function med3(a, i, j, k) { if (a[i] < a[j]) { if (a[j] < a[k]) return j; return a[i] < a[k] ? k : i; } if (a[i] < a[k]) return i; return a[j] < a[k] ? k : j; }
function quickSort(a) {
  function rec(lo, hi) { while (lo < hi) { const p = (hi - lo >= 2) ? med3(a, lo, (lo + hi) >>> 1, hi) : lo; const pv = a[p]; let i = lo - 1, j = hi + 1;
    for (;;) { do i++; while (a[i] < pv); do j--; while (a[j] > pv); if (i >= j) break; const t = a[i]; a[i] = a[j]; a[j] = t; }
    if (j - lo < hi - j - 1) { rec(lo, j); lo = j + 1; } else { rec(j + 1, hi); hi = j; } } }
  if (a.length > 1) rec(0, a.length - 1);
}
function minrunOf(n) { let r = 0; while (n >= 64) { r |= n & 1; n >>= 1; } return n + r; }
function timSort(a) {
  const n = a.length; if (n < 2) return; const minrun = minrunOf(n), tbuf = new Int32Array((n >>> 1) + 1);
  const base = [], len = [];
  function mergeSimple(b1, l1, b2, l2) {
    if (l1 <= l2) { tbuf.set(a.subarray(b1, b1 + l1)); let i = 0, j = b2, k = b1; const e2 = b2 + l2; while (i < l1 && j < e2) a[k++] = (a[j] < tbuf[i]) ? a[j++] : tbuf[i++]; while (i < l1) a[k++] = tbuf[i++]; }
    else { tbuf.set(a.subarray(b2, b2 + l2)); let i = b1 + l1 - 1, j = l2 - 1, k = b2 + l2 - 1; while (i >= b1 && j >= 0) a[k--] = (tbuf[j] < a[i]) ? a[i--] : tbuf[j--]; while (j >= 0) a[k--] = tbuf[j--]; }
  }
  function mergeAt(m) { mergeSimple(base[m], len[m], base[m + 1], len[m + 1]); len[m] += len[m + 1]; base.splice(m + 1, 1); len.splice(m + 1, 1); }
  let lo = 0, rem = n;
  while (rem > 0) {
    let runHi = lo + 1, runL;
    if (runHi === n) runL = 1;
    else { if (a[runHi] < a[lo]) { runHi++; while (runHi < n && a[runHi] < a[runHi - 1]) runHi++; for (let i = lo, j = runHi - 1; i < j; i++, j--) { const t = a[i]; a[i] = a[j]; a[j] = t; } }
      else { runHi++; while (runHi < n && !(a[runHi] < a[runHi - 1])) runHi++; } runL = runHi - lo; }
    if (runL < minrun) { const force = Math.min(rem, minrun); for (let i = lo + runL; i < lo + force; i++) { const key = a[i]; let j = i - 1; while (j >= lo && key < a[j]) { a[j + 1] = a[j]; j--; } a[j + 1] = key; } runL = force; }
    base.push(lo); len.push(runL);
    while (len.length > 1) { let m = len.length - 2;
      if ((m > 0 && len[m - 1] <= len[m] + len[m + 1]) || (m > 1 && len[m - 2] <= len[m - 1] + len[m])) { if (len[m - 1] < len[m + 1]) m--; }
      else if (len[m] > len[m + 1]) break; mergeAt(m); }
    lo += runL; rem -= runL;
  }
  while (len.length > 1) { let m = len.length - 2; if (m > 0 && len[m - 1] < len[m + 1]) m--; mergeAt(m); }
}
// v8 判定（sorts_c.c の judge_v8 と同じ手順）
function mulberry32(seed) { let t = seed >>> 0; return function () { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function invCount(s) { const n = s.length, tmp = new Int32Array(n); let inv = 0;
  for (let w = 1; w < n; w *= 2) for (let lo = 0; lo < n; lo += 2 * w) { const mid = Math.min(lo + w, n), hi = Math.min(lo + 2 * w, n); let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) { if (s[i] <= s[j]) tmp[k++] = s[i++]; else { inv += mid - i; tmp[k++] = s[j++]; } } while (i < mid) tmp[k++] = s[i++]; while (j < hi) tmp[k++] = s[j++]; s.set(tmp.subarray(lo, hi), lo); }
  return inv; }
function judgeV8(a, seed) {
  const n = a.length, per = 80, s = new Int32Array(240); let S = 0;
  for (let b = 0; b < 3; b++) { const lo = Math.floor(b * n / 3), hi = Math.floor((b + 1) * n / 3), len = hi - lo, k = Math.min(per, len), step = Math.max(1, Math.floor(len / k)); for (let j = 0; j < k; j++) s[S++] = a[lo + j * step]; }
  let runs = 0, desc = 0, maxRun = 0, i = 0;
  while (i < S) { let j = i + 1; if (j >= S) { runs++; maxRun = Math.max(maxRun, 1); break; } if (s[j] < s[i]) { while (j + 1 < S && s[j + 1] < s[j]) j++; desc++; } else { while (j + 1 < S && !(s[j + 1] < s[j])) j++; } runs++; maxRun = Math.max(maxRun, j - i + 1); i = j + 1; }
  const avgRun = S / runs, descRatio = desc / runs;
  const h = s.slice(0, per).sort(), t = s.slice(S - per).sort();
  const invRatio = invCount(s.slice(0, S)) / (S * (S - 1) / 2);
  let cross = 0, q = 0; for (let x = 0; x < per; x++) { while (q < per && t[q] < h[x]) q++; cross += q; }
  const crossInv = cross / (per * per);
  const rng = mulberry32(seed); let adj = 0, dsc = 0, trip = 0, turn = 0, ip = 0, wc = 0;
  for (let k = 0; k < 32; k++) { const st = Math.floor(rng() * Math.max(1, n - 8)); let prev = -1;
    for (let z = 1; z < 8; z++) { const d = a[st + z] < a[st + z - 1] ? 1 : 0; adj++; dsc += d; if (prev >= 0) { trip++; if (d !== prev) turn++; } prev = d; }
    for (let u = 0; u < 8; u++) for (let v = u + 1; v < 8; v++) { ip++; if (a[st + u] > a[st + v]) wc++; } }
  const tr = turn / trip, descLoc = dsc / adj, winv = wc / ip, mr = minrunOf(n);
  if (invRatio * (n - 1) / 2 < Math.log2(n) - 2 && avgRun > 100 && winv < 0.35) return 0;
  if (tr > 0.3) return 1;
  if ((descRatio > 0.8 && crossInv > 0.9) || descLoc > 0.8) return avgRun > 2 * mr ? 3 : 1;
  if (winv < 0.05 && tr < 0.1 && invRatio > 0.2 && avgRun < 10) return 1;
  if (maxRun > 40 || (descRatio > 0.8 && avgRun > 10) || (crossInv < 0.1 && avgRun > 5) || tr < 1 / mr) return 3;
  return 1;
}
module.exports = { insertion, mergeSort, quickSort, timSort, judgeV8 };
