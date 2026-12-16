// sorts_c11.c — v11 実時間計測用。sorts_c10.c（v10, 変更なし）に PCF learned sort（pcf.js と同じ手順、int32 キー）を足したもの。
// 候補: insertion / merge_td / merge_nat / quick / quick_cut / tim_lin / tim_bin / tim_bin_gal / tim_bin_gal_trim / tim_ada_gal_trim / tim_power_ada / pcf
// 使い方: ./sorts_c11 data.bin targetMs [algo,...] → CSV を標準出力へ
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
static void merge_td(int32_t *a, int n) { mbuf = malloc((size_t)n * 4); mrec(a, 0, n); free(mbuf); }
static int med3(int32_t *a, int i, int j, int k) {
  if (a[i] < a[j]) { if (a[j] < a[k]) return j; return a[i] < a[k] ? k : i; }
  else { if (a[i] < a[k]) return i; return a[j] < a[k] ? k : j; }
}
static int qcut;
static void qrec(int32_t *a, int lo, int hi) {
  while (hi - lo + 1 > qcut && lo < hi) {
    int p = (hi - lo >= 2) ? med3(a, lo, (lo + hi) >> 1, hi) : lo; int32_t pv = a[p]; int i = lo - 1, j = hi + 1;
    for (;;) { do i++; while (a[i] < pv); do j--; while (a[j] > pv); if (i >= j) break; int32_t t = a[i]; a[i] = a[j]; a[j] = t; }
    if (j - lo < hi - j - 1) { qrec(a, lo, j); lo = j + 1; } else { qrec(a, j + 1, hi); hi = j; }
  }
  if (qcut > 1) for (int i = lo + 1; i <= hi; i++) { int32_t key = a[i]; int j = i - 1; while (j >= lo && a[j] > key) { a[j + 1] = a[j]; j--; } a[j + 1] = key; }
}
static void quick(int32_t *a, int n) { qcut = 1; if (n > 1) qrec(a, 0, n - 1); }
static void quick_cut(int32_t *a, int n) { qcut = 16; if (n > 1) qrec(a, 0, n - 1); }

// ---------------- 自然マージ（run 検出 + 隣同士をボトムアップに + 1比較で省略）
static void merge_nat(int32_t *a, int n) {
  if (n < 2) return; int *ends = malloc(sizeof(int) * (n + 1)), cnt = 0, lo = 0;
  int32_t *tmp = malloc((size_t)(n / 2 + 1) * 4);
  while (lo < n) { int r = lo + 1;
    if (r < n) { if (a[r] < a[lo]) { r++; while (r < n && a[r] < a[r - 1]) r++; for (int i = lo, j = r - 1; i < j; i++, j--) { int32_t t = a[i]; a[i] = a[j]; a[j] = t; } }
      else { r++; while (r < n && !(a[r] < a[r - 1])) r++; } }
    ends[cnt++] = r; lo = r; }
  while (cnt > 1) { int nc = 0, start = 0;
    for (int q = 0; q < cnt; q += 2) {
      if (q + 1 >= cnt) { ends[nc++] = ends[q]; break; }
      int m = ends[q], hi = ends[q + 1];
      if (a[m] < a[m - 1]) { int l1 = m - start, l2 = hi - m;
        if (l1 <= l2) { memcpy(tmp, a + start, (size_t)l1 * 4); int i = 0, j = m, k = start; while (i < l1 && j < hi) a[k++] = (a[j] < tmp[i]) ? a[j++] : tmp[i++]; while (i < l1) a[k++] = tmp[i++]; }
        else { memcpy(tmp, a + m, (size_t)l2 * 4); int i = m - 1, j = l2 - 1, k = hi - 1; while (i >= start && j >= 0) a[k--] = (tmp[j] < a[i]) ? a[i--] : tmp[j--]; while (j >= 0) a[k--] = tmp[j--]; } }
      ends[nc++] = hi; start = hi; }
    cnt = nc; }
  free(ends); free(tmp);
}

// ---------------- Timsort 系（ins: 0=線形 1=二分 2=適応、gallop、trim、power）
static int minrun_of(int n) { int r = 0; while (n >= 64) { r |= n & 1; n >>= 1; } return n + r; }
typedef struct { int ins, gallop, trim, power; } TOpt;
static int32_t *A, *T; static int NN, minGallop; static TOpt O;
static int gallop_left(int32_t key, const int32_t *arr, int len, int hint) {
  int lastOfs = 0, ofs = 1;
  if (arr[hint] < key) { int maxOfs = len - hint; while (ofs < maxOfs && arr[hint + ofs] < key) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; lastOfs += hint; ofs += hint; }
  else { int maxOfs = hint + 1; while (ofs < maxOfs && !(arr[hint - ofs] < key)) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; int t = lastOfs; lastOfs = hint - ofs; ofs = hint - t; }
  lastOfs++; while (lastOfs < ofs) { int m = lastOfs + ((ofs - lastOfs) >> 1); if (arr[m] < key) lastOfs = m + 1; else ofs = m; }
  return ofs;
}
static int gallop_right(int32_t key, const int32_t *arr, int len, int hint) {
  int ofs = 1, lastOfs = 0;
  if (key < arr[hint]) { int maxOfs = hint + 1; while (ofs < maxOfs && key < arr[hint - ofs]) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; int t = lastOfs; lastOfs = hint - ofs; ofs = hint - t; }
  else { int maxOfs = len - hint; while (ofs < maxOfs && !(key < arr[hint + ofs])) { lastOfs = ofs; ofs = (ofs << 1) + 1; } if (ofs > maxOfs) ofs = maxOfs; lastOfs += hint; ofs += hint; }
  lastOfs++; while (lastOfs < ofs) { int m = lastOfs + ((ofs - lastOfs) >> 1); if (key < arr[m]) ofs = m; else lastOfs = m + 1; }
  return ofs;
}
static void merge_lo(int b1, int l1, int b2, int l2, int pre) {
  int32_t *a = A, *tmp = T; memcpy(tmp, a + b1, (size_t)l1 * 4);
  int i = 0, j = b2, k = b1, e2 = b2 + l2, lim = pre ? l1 - 1 : l1;
  if (pre) a[k++] = a[j++];
  while (i < lim && j < e2) {
    int c1 = 0, c2 = 0;
    for (;;) {
      if (a[j] < tmp[i]) { a[k++] = a[j++]; c2++; c1 = 0; if (j >= e2) goto done; if (O.gallop && c2 >= minGallop) break; }
      else { a[k++] = tmp[i++]; c1++; c2 = 0; if (i >= lim) goto done; if (O.gallop && c1 >= minGallop) break; }
    }
    int n1, n2;
    do {
      n1 = gallop_right(a[j], tmp + i, l1 - i, 0); memcpy(a + k, tmp + i, (size_t)n1 * 4); k += n1; i += n1; if (i >= lim) goto done;
      a[k++] = a[j++]; if (j >= e2) goto done;
      n2 = gallop_left(tmp[i], a + j, e2 - j, 0); memmove(a + k, a + j, (size_t)n2 * 4); k += n2; j += n2; if (j >= e2) goto done;
      a[k++] = tmp[i++]; if (i >= lim) goto done;
      minGallop--;
    } while (n1 >= 7 || n2 >= 7);
    if (minGallop < 0) minGallop = 0; minGallop += 2;
  }
done:
  if (pre && i == lim) { while (j < e2) a[k++] = a[j++]; }
  memcpy(a + k, tmp + i, (size_t)(l1 - i) * 4);
}
static void merge_hi(int b1, int l1, int b2, int l2, int pre) {
  int32_t *a = A, *tmp = T; memcpy(tmp, a + b2, (size_t)l2 * 4);
  int i = b1 + l1 - 1, j = l2 - 1, k = b2 + l2 - 1, lim = pre ? 0 : -1;
  if (pre) a[k--] = a[i--];
  while (i >= b1 && j > lim) {
    int c1 = 0, c2 = 0;
    for (;;) {
      if (tmp[j] < a[i]) { a[k--] = a[i--]; c1++; c2 = 0; if (i < b1) goto done; if (O.gallop && c1 >= minGallop) break; }
      else { a[k--] = tmp[j--]; c2++; c1 = 0; if (j <= lim) goto done; if (O.gallop && c2 >= minGallop) break; }
    }
    int n1, n2;
    do {
      int len1 = i - b1 + 1; n1 = len1 - gallop_right(tmp[j], a + b1, len1, len1 - 1);
      k -= n1; i -= n1; memmove(a + k + 1, a + i + 1, (size_t)n1 * 4); if (i < b1) goto done;
      a[k--] = tmp[j--]; if (j <= lim) goto done;
      int len2 = j + 1; n2 = len2 - gallop_left(a[i], tmp, len2, len2 - 1);
      k -= n2; j -= n2; memcpy(a + k + 1, tmp + j + 1, (size_t)n2 * 4); if (j <= lim) goto done;
      a[k--] = a[i--]; if (i < b1) goto done;
      minGallop--;
    } while (n1 >= 7 || n2 >= 7);
    if (minGallop < 0) minGallop = 0; minGallop += 2;
  }
done:
  if (pre && j == 0) { while (i >= b1) a[k--] = a[i--]; }
  if (j >= 0) memcpy(a + k - j, tmp, (size_t)(j + 1) * 4);
}
static int base_[128], len_[128], pw_[128], sp;
static void merge_at(int m) {
  int b1 = base_[m], l1 = len_[m], b2 = base_[m + 1], l2 = len_[m + 1];
  len_[m] = l1 + l2; for (int t = m + 1; t < sp - 1; t++) { base_[t] = base_[t + 1]; len_[t] = len_[t + 1]; pw_[t] = pw_[t + 1]; } sp--;
  if (O.trim) {
    int k = gallop_right(A[b2], A + b1, l1, 0); b1 += k; l1 -= k; if (l1 == 0) return;
    l2 = gallop_left(A[b1 + l1 - 1], A + b2, l2, l2 - 1); if (l2 == 0) return;
  }
  if (l1 <= l2) merge_lo(b1, l1, b2, l2, O.trim); else merge_hi(b1, l1, b2, l2, O.trim);
}
static int power_of(int s1, int n1, int n2) { int r = 0; long long x = 2LL * s1 + n1, y = x + n1 + n2; for (;;) { r++; if (x >= NN) { x -= NN; y -= NN; } else if (y >= NN) break; x *= 2; y *= 2; } return r; }
static void tim(int32_t *a, int n, TOpt opt) {
  if (n < 2) return; A = a; NN = n; O = opt; minGallop = 7; sp = 0; T = malloc((size_t)(n / 2 + 1) * 4);
  int minrun = minrun_of(n), lo = 0, rem = n;
  while (rem > 0) {
    int r = lo + 1, runL;
    if (r == n) runL = 1;
    else { if (a[r] < a[lo]) { r++; while (r < n && a[r] < a[r - 1]) r++; for (int i = lo, j = r - 1; i < j; i++, j--) { int32_t t = a[i]; a[i] = a[j]; a[j] = t; } }
      else { r++; while (r < n && !(a[r] < a[r - 1])) r++; } runL = r - lo; }
    if (runL < minrun) {
      int force = rem < minrun ? rem : minrun, hi = lo + force;
      if (O.ins == 0) { for (int i = lo + runL; i < hi; i++) { int32_t key = a[i]; int j = i - 1; while (j >= lo && key < a[j]) { a[j + 1] = a[j]; j--; } a[j + 1] = key; } }
      else if (O.ins == 1) { for (int i = lo + runL; i < hi; i++) { int32_t p = a[i]; int l = lo, rr = i; while (l < rr) { int m = (l + rr) >> 1; if (p < a[m]) rr = m; else l = m + 1; } memmove(a + l + 1, a + l, (size_t)(i - l) * 4); a[l] = p; } }
      else { int inPlace = 1; for (int i = lo + runL; i < hi; i++) { int32_t p = a[i]; int l = lo, rr = i;
          if (inPlace) { if (!(p < a[i - 1])) continue; rr = i - 1; }
          while (l < rr) { int m = (l + rr) >> 1; if (p < a[m]) rr = m; else l = m + 1; }
          inPlace = (l == i); memmove(a + l + 1, a + l, (size_t)(i - l) * 4); a[l] = p; } }
      runL = force;
    }
    if (O.power) {
      if (sp) { int p = power_of(base_[sp - 1], len_[sp - 1], runL); while (sp > 1 && pw_[sp - 2] > p) merge_at(sp - 2); pw_[sp - 1] = p; }
      base_[sp] = lo; len_[sp] = runL; pw_[sp] = 0; sp++;
    } else {
      base_[sp] = lo; len_[sp] = runL; pw_[sp] = 0; sp++;
      while (sp > 1) { int m = sp - 2;
        if ((m > 0 && len_[m - 1] <= len_[m] + len_[m + 1]) || (m > 1 && len_[m - 2] <= len_[m - 1] + len_[m])) { if (len_[m - 1] < len_[m + 1]) m--; }
        else if (len_[m] > len_[m + 1]) break;
        merge_at(m); }
    }
    lo += runL; rem -= runL;
  }
  while (sp > 1) { int m = sp - 2; if (m > 0 && len_[m - 1] < len_[m + 1]) m--; merge_at(m); }
  free(T);
}
static void tim_lin(int32_t *a, int n) { tim(a, n, (TOpt){0, 0, 0, 0}); }
static void tim_bin(int32_t *a, int n) { tim(a, n, (TOpt){1, 0, 0, 0}); }
static void tim_bin_gal(int32_t *a, int n) { tim(a, n, (TOpt){1, 1, 0, 0}); }
static void tim_bin_gal_trim(int32_t *a, int n) { tim(a, n, (TOpt){1, 1, 1, 0}); }
static void tim_ada_gal_trim(int32_t *a, int n) { tim(a, n, (TOpt){2, 1, 1, 0}); }
static void tim_power_ada(int32_t *a, int n) { tim(a, n, (TOpt){2, 1, 1, 1}); }

// ---------------- v11: PCF learned sort（pcf.js と同じ手順。キーは int32、モデル計算は double）
static uint32_t pcf_rs;
static double pcf_rand(void) { pcf_rs += 0x6D2B79F5u; uint32_t t = pcf_rs; t = (t ^ (t >> 15)) * (t | 1u); t ^= t + (t ^ (t >> 7)) * (t | 61u); return ((t ^ (t >> 14)) >> 0) / 4294967296.0; }
static void bin_ins(int32_t *a, int n) {
  for (int i = 1; i < n; i++) { int32_t p = a[i]; int l = 0, r = i; while (l < r) { int m = (l + r) >> 1; if (p < a[m]) r = m; else l = m + 1; } memmove(a + l + 1, a + l, (size_t)(i - l) * 4); a[l] = p; }
}
static void pcf_rec(int32_t *a, int n) {
  if (n < 2) return;
  if (n < 32) { bin_ins(a, n); return; }
  int32_t mn, mx; int i;
  if (n & 1) { mn = mx = a[0]; i = 1; } else { if (a[0] < a[1]) { mn = a[0]; mx = a[1]; } else { mn = a[1]; mx = a[0]; } i = 2; }
  for (; i < n; i += 2) { int32_t x = a[i], y = a[i + 1]; if (y < x) { int32_t t = x; x = y; y = t; } if (x < mn) mn = x; if (mx < y) mx = y; }
  if (!(mn < mx)) return;
  int k = (int)floor(pow((double)n, 0.75)); if (k < 2) k = 2;
  int *cum = calloc((size_t)k, sizeof(int)); double w = ((double)mx - (double)mn) / k;
  for (int j = 0; j < k; j++) { int32_t x = a[(int)(pcf_rand() * n)]; int b = (int)(((double)x - mn) / w); if (b >= k) b = k - 1; if (b < 0) b = 0; cum[b]++; }
  for (int j = 1; j < k; j++) cum[j] += cum[j - 1];
  int gamma = k; int *cnt = calloc((size_t)gamma + 2, sizeof(int)); int *ids = malloc((size_t)n * sizeof(int)); int32_t *tmp = malloc((size_t)n * 4);
  for (int j = 0; j < n; j++) { int b = (int)(((double)a[j] - mn) / w); if (b >= k) b = k - 1; if (b < 0) b = 0; int bb = (int)((double)cum[b] / k * gamma); if (bb > gamma) bb = gamma; ids[j] = bb; cnt[bb + 1]++; }
  for (int b = 1; b < gamma + 2; b++) cnt[b] += cnt[b - 1];
  int *st = malloc(((size_t)gamma + 2) * sizeof(int)); memcpy(st, cnt, ((size_t)gamma + 2) * sizeof(int));
  for (int j = 0; j < n; j++) tmp[cnt[ids[j]]++] = a[j];
  memcpy(a, tmp, (size_t)n * 4); free(tmp); free(ids); free(cnt); free(cum);
  for (int b = 0; b <= gamma; b++) { int s = st[b], m = st[b + 1] - s; if (m < 2) continue; if (m >= k) tim_ada_gal_trim(a + s, m); else pcf_rec(a + s, m); }
  free(st);
}
static void pcf(int32_t *a, int n) { pcf_rs = 20241217u ^ (uint32_t)n; pcf_rec(a, n); }
typedef void (*SortFn)(int32_t *, int);
static const char *NAMES[] = {"insertion", "merge_td", "merge_nat", "quick", "quick_cut", "tim_lin", "tim_bin", "tim_bin_gal", "tim_bin_gal_trim", "tim_ada_gal_trim", "tim_power_ada", "pcf"};
static SortFn FNS[] = {insertion, merge_td, merge_nat, quick, quick_cut, tim_lin, tim_bin, tim_bin_gal, tim_bin_gal_trim, tim_ada_gal_trim, tim_power_ada, pcf};
#define NA 12
static double now_ns(void) { struct timespec ts; clock_gettime(CLOCK_MONOTONIC, &ts); return ts.tv_sec * 1e9 + ts.tv_nsec; }
static int dcmp(const void *x, const void *y) { double a = *(const double *)x, b = *(const double *)y; return (a > b) - (a < b); }
int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "rb"); int targetMs = argc > 2 ? atoi(argv[2]) : 50; int cnt; if (fread(&cnt, 4, 1, f) != 1) return 1;
  printf("name,N,seed,algo,reps,median_us,p25_us,p75_us,min_us,skipped\n");
  for (int c = 0; c < cnt; c++) {
    char name[32]; int n, seed, skipIns; fread(name, 1, 32, f); fread(&n, 4, 1, f); fread(&seed, 4, 1, f); fread(&skipIns, 4, 1, f);
    int32_t *base = malloc((size_t)n * 4), *w = malloc((size_t)n * 4); fread(base, 4, (size_t)n, f);
    int32_t *ref = malloc((size_t)n * 4); memcpy(ref, base, (size_t)n * 4); quick(ref, n);
    for (int al = 0; al < NA; al++) {
      if (al == 0 && skipIns) { printf("%s,%d,%d,%s,0,,,,,1\n", name, n, seed, NAMES[al]); continue; }
      double *ts = malloc(sizeof(double) * 2000); int r = 0; double total = 0;
      for (int it = 0; it < 3 + 2000; it++) {
        memcpy(w, base, (size_t)n * 4); double t0 = now_ns(); FNS[al](w, n); double dt = now_ns() - t0;
        if (it >= 3) { ts[r++] = dt; total += dt; if ((total > targetMs * 1e6 && r >= 7) || r >= 2000) break; }
      }
      if (memcmp(w, ref, (size_t)n * 4)) { fprintf(stderr, "NOT SORTED %s %s %d\n", name, NAMES[al], n); return 1; }
      qsort(ts, r, sizeof(double), dcmp);
      printf("%s,%d,%d,%s,%d,%.3f,%.3f,%.3f,%.3f,0\n", name, n, seed, NAMES[al], r, ts[r / 2] / 1e3, ts[r / 4] / 1e3, ts[3 * r / 4] / 1e3, ts[0] / 1e3);
      free(ts);
    }
    free(base); free(w); free(ref);
  }
  return 0;
}
