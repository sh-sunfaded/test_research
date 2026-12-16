// sorts_c.c — 実時間計測用。JS 版（sorts.js）と同じアルゴリズムを int32 で素直に書いたもの（比較回数の計数なし）
// 挿入 / マージ（トップダウン・n要素バッファ1本）/ クイック（median-of-3 + Hoare, カットオフなし）/ Timsort風（線形挿入・galloping なし）
// 使い方: ./sorts_c data.bin reps_small reps_large  → CSV を標準出力へ
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <time.h>
#include <math.h>

static void insertion(int32_t *a, int n) {
  for (int i = 1; i < n; i++) { int32_t key = a[i]; int j = i - 1; while (j >= 0 && a[j] > key) { a[j + 1] = a[j]; j--; } a[j + 1] = key; }
}
static int32_t *mbuf;
static void mrec(int32_t *a, int lo, int hi) {
  if (hi - lo < 2) return; int mid = (lo + hi) >> 1; mrec(a, lo, mid); mrec(a, mid, hi);
  int i = lo, j = mid, k = lo; while (i < mid && j < hi) mbuf[k++] = (a[i] <= a[j]) ? a[i++] : a[j++];
  while (i < mid) mbuf[k++] = a[i++]; while (j < hi) mbuf[k++] = a[j++]; memcpy(a + lo, mbuf + lo, (size_t)(hi - lo) * 4);
}
static void merge_sort(int32_t *a, int n) { mbuf = malloc((size_t)n * 4); mrec(a, 0, n); free(mbuf); }
static int med3(int32_t *a, int i, int j, int k) {
  if (a[i] < a[j]) { if (a[j] < a[k]) return j; return a[i] < a[k] ? k : i; }
  else { if (a[i] < a[k]) return i; return a[j] < a[k] ? k : j; }
}
static void qrec(int32_t *a, int lo, int hi) {
  while (lo < hi) {
    int p = (hi - lo >= 2) ? med3(a, lo, (lo + hi) >> 1, hi) : lo; int32_t pv = a[p]; int i = lo - 1, j = hi + 1;
    for (;;) { do i++; while (a[i] < pv); do j--; while (a[j] > pv); if (i >= j) break; int32_t t = a[i]; a[i] = a[j]; a[j] = t; }
    if (j - lo < hi - j - 1) { qrec(a, lo, j); lo = j + 1; } else { qrec(a, j + 1, hi); hi = j; }
  }
}
static void quick_sort(int32_t *a, int n) { if (n > 1) qrec(a, 0, n - 1); }
static int minrun_of(int n) { int r = 0; while (n >= 64) { r |= n & 1; n >>= 1; } return n + r; }
static int32_t *tbuf;
static void merge_simple(int32_t *a, int b1, int l1, int b2, int l2) {
  if (l1 <= l2) {
    memcpy(tbuf, a + b1, (size_t)l1 * 4); int i = 0, j = b2, k = b1, e2 = b2 + l2;
    while (i < l1 && j < e2) a[k++] = (a[j] < tbuf[i]) ? a[j++] : tbuf[i++];
    while (i < l1) a[k++] = tbuf[i++];
  } else {
    memcpy(tbuf, a + b2, (size_t)l2 * 4); int i = b1 + l1 - 1, j = l2 - 1, k = b2 + l2 - 1;
    while (i >= b1 && j >= 0) a[k--] = (tbuf[j] < a[i]) ? a[i--] : tbuf[j--];
    while (j >= 0) a[k--] = tbuf[j--];
  }
}
static void tim_sort(int32_t *a, int n) {
  if (n < 2) return; int minrun = minrun_of(n);
  int base[128], len[128], sp = 0; tbuf = malloc((size_t)(n / 2 + 1) * 4); // 一時領域は短い方の run（≦ n/2）
  int lo = 0, rem = n;
  while (rem > 0) {
    int runHi = lo + 1, runL;
    if (runHi == n) runL = 1;
    else {
      if (a[runHi] < a[lo]) { runHi++; while (runHi < n && a[runHi] < a[runHi - 1]) runHi++; for (int i = lo, j = runHi - 1; i < j; i++, j--) { int32_t t = a[i]; a[i] = a[j]; a[j] = t; } }
      else { runHi++; while (runHi < n && !(a[runHi] < a[runHi - 1])) runHi++; }
      runL = runHi - lo;
    }
    if (runL < minrun) {
      int force = rem < minrun ? rem : minrun;
      for (int i = lo + runL; i < lo + force; i++) { int32_t key = a[i]; int j = i - 1; while (j >= lo && key < a[j]) { a[j + 1] = a[j]; j--; } a[j + 1] = key; }
      runL = force;
    }
    base[sp] = lo; len[sp] = runL; sp++;
    while (sp > 1) { // mergeCollapse
      int m = sp - 2;
      if ((m > 0 && len[m - 1] <= len[m] + len[m + 1]) || (m > 1 && len[m - 2] <= len[m - 1] + len[m])) { if (len[m - 1] < len[m + 1]) m--; }
      else if (len[m] > len[m + 1]) break;
      merge_simple(a, base[m], len[m], base[m + 1], len[m + 1]); len[m] += len[m + 1];
      for (int t = m + 1; t < sp - 1; t++) { base[t] = base[t + 1]; len[t] = len[t + 1]; } sp--;
    }
    lo += runL; rem -= runL;
  }
  while (sp > 1) { int m = sp - 2; if (m > 0 && len[m - 1] < len[m + 1]) m--; merge_simple(a, base[m], len[m], base[m + 1], len[m + 1]); len[m] += len[m + 1]; for (int t = m + 1; t < sp - 1; t++) { base[t] = base[t + 1]; len[t] = len[t + 1]; } sp--; }
  free(tbuf);
}

// ---- v8 判定（標本 3×80 を整数ストライドで取り、マージ法で転倒数、run 指標、先頭×末尾、局所プローブ 32×8）
static uint32_t mul_t;
static double mul32(void) { mul_t += 0x6D2B79F5u; uint32_t r = (mul_t ^ (mul_t >> 15)) * (1u | mul_t); r = (r + ((r ^ (r >> 7)) * (61u | r))) ^ r; return (double)((r ^ (r >> 14))) / 4294967296.0; }
static long long inv_count(int32_t *s, int32_t *tmp, int n) {
  long long inv = 0;
  for (int w = 1; w < n; w *= 2) for (int lo = 0; lo < n; lo += 2 * w) {
    int mid = lo + w < n ? lo + w : n, hi = lo + 2 * w < n ? lo + 2 * w : n, i = lo, j = mid, k = lo;
    while (i < mid && j < hi) { if (s[i] <= s[j]) tmp[k++] = s[i++]; else { inv += mid - i; tmp[k++] = s[j++]; } }
    while (i < mid) tmp[k++] = s[i++]; while (j < hi) tmp[k++] = s[j++]; memcpy(s + lo, tmp + lo, (size_t)(hi - lo) * 4);
  }
  return inv;
}
static int cmpi(const void *x, const void *y) { int32_t a = *(const int32_t *)x, b = *(const int32_t *)y; return (a > b) - (a < b); }
static int judge_v8(const int32_t *a, int n, unsigned seed) {
  int32_t s[240], tmp[240], h[80], t[80]; int per = 80, S = 0;
  for (int b = 0; b < 3; b++) { int lo = (int)((long long)b * n / 3), hi = (int)((long long)(b + 1) * n / 3), len = hi - lo; int k = per < len ? per : len; int step = len / k; if (step < 1) step = 1; for (int j = 0; j < k; j++) s[S++] = a[lo + j * step]; }
  int hb = per, tb0 = S - per; memcpy(h, s, (size_t)hb * 4); memcpy(t, s + tb0, (size_t)per * 4);
  // run 指標
  int runs = 0, desc = 0, maxRun = 0, i = 0;
  while (i < S) { int j = i + 1; if (j >= S) { runs++; if (1 > maxRun) maxRun = 1; break; }
    if (s[j] < s[i]) { while (j + 1 < S && s[j + 1] < s[j]) j++; desc++; } else { while (j + 1 < S && !(s[j + 1] < s[j])) j++; }
    runs++; if (j - i + 1 > maxRun) maxRun = j - i + 1; i = j + 1; }
  double avgRun = (double)S / runs, descRatio = (double)desc / runs;
  int32_t sc[240]; memcpy(sc, s, sizeof(sc));
  double invRatio = (double)inv_count(sc, tmp, S) / ((double)S * (S - 1) / 2);
  qsort(h, per, 4, cmpi); qsort(t, per, 4, cmpi); // 先頭×末尾の転倒: 整列して2ポインタ
  long long cross = 0; int q = 0; for (int x = 0; x < per; x++) { while (q < per && t[q] < h[x]) q++; cross += q; }
  double crossInv = (double)cross / (per * per);
  // 局所プローブ
  mul_t = seed; int adj = 0, dsc = 0, trip = 0, turn = 0, ip = 0, winvc = 0;
  for (int k = 0; k < 32; k++) { int st = (int)floor(mul32() * (n - 8 > 1 ? n - 8 : 1)); const int32_t *x = a + st; int prev = -1;
    for (int z = 1; z < 8; z++) { int d = x[z] < x[z - 1]; adj++; dsc += d; if (prev >= 0) { trip++; if (d != prev) turn++; } prev = d; }
    for (int u = 0; u < 8; u++) for (int v = u + 1; v < 8; v++) { ip++; if (x[u] > x[v]) winvc++; } }
  double tr = (double)turn / trip, descLoc = (double)dsc / adj, winv = (double)winvc / ip;
  int mr = minrun_of(n);
  if (invRatio * (n - 1) / 2 < log2(n) - 2 && avgRun > 100 && winv < 0.35) return 0;
  if (tr > 0.3) return 1;
  if ((descRatio > 0.8 && crossInv > 0.9) || descLoc > 0.8) return avgRun > 2 * mr ? 3 : 1;
  if (winv < 0.05 && tr < 0.1 && invRatio > 0.2 && avgRun < 10) return 1;
  if (maxRun > 40 || (descRatio > 0.8 && avgRun > 10) || (crossInv < 0.1 && avgRun > 5) || tr < 1.0 / mr) return 3;
  return 1;
}

static double now_ns(void) { struct timespec ts; clock_gettime(CLOCK_MONOTONIC, &ts); return ts.tv_sec * 1e9 + ts.tv_nsec; }
static int dcmp(const void *x, const void *y) { double a = *(const double *)x, b = *(const double *)y; return (a > b) - (a < b); }
int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "rb"); int targetMs = argc > 2 ? atoi(argv[2]) : 200;
  int cnt; fread(&cnt, 4, 1, f);
  printf("name,N,seed,algo,reps,median_us,p25_us,p75_us,min_us,skipped,judge_pick\n");
  const char *names[] = {"insertion", "merge", "quick", "timsort", "judge"};
  for (int c = 0; c < cnt; c++) {
    char name[32]; int n, seed, skipIns; fread(name, 1, 32, f); fread(&n, 4, 1, f); fread(&seed, 4, 1, f); fread(&skipIns, 4, 1, f);
    int32_t *base = malloc((size_t)n * 4), *w = malloc((size_t)n * 4); fread(base, 4, (size_t)n, f);
    int pick = judge_v8(base, n, 4241 + seed);
    for (int al = 0; al < 5; al++) {
      if (al == 0 && skipIns) { printf("%s,%d,%d,%s,0,,,,,1,%d\n", name, n, seed, names[al], pick); continue; }
      // ウォームアップ 3 回、その後 目標時間（targetMs）に達するか最大 2000 回まで計測（最低 7 回）
      double *ts = malloc(sizeof(double) * 2000); int r = 0; double total = 0;
      for (int it = 0; it < 3 + 2000; it++) {
        memcpy(w, base, (size_t)n * 4); double t0 = now_ns(); volatile int pk = 0;
        if (al == 0) insertion(w, n); else if (al == 1) merge_sort(w, n); else if (al == 2) quick_sort(w, n); else if (al == 3) tim_sort(w, n); else pk = judge_v8(w, n, 4241 + seed);
        double dt = now_ns() - t0; (void)pk;
        if (it >= 3) { ts[r++] = dt; total += dt; if ((total > targetMs * 1e6 && r >= 7) || r >= 2000) break; }
      }
      if (al < 4) for (int k = 1; k < n; k++) if (w[k] < w[k - 1]) { fprintf(stderr, "NOT SORTED %s %s\n", name, names[al]); return 1; }
      qsort(ts, r, sizeof(double), dcmp);
      printf("%s,%d,%d,%s,%d,%.3f,%.3f,%.3f,%.3f,0,%d\n", name, n, seed, names[al], r, ts[r / 2] / 1e3, ts[r / 4] / 1e3, ts[3 * r / 4] / 1e3, ts[0] / 1e3, pick);
      free(ts);
    }
    free(base); free(w);
  }
  return 0;
}
