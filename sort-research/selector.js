// selector.js — サンプリング、指標、v5/v6 の選択ロジック
'use strict';
const { mulberry32 } = require('./patterns');

// ---------------------------------------------------------------- サンプリング
// strided: 配列を B ブロックに等分し、各ブロックから per 個を等間隔に取る（v5 既定: B=3, per=80）
// stride='int'（既定）: 整数ストライド step=floor(len/per) で lo, lo+step, ... を取る（素直な実装）
// stride='frac': 位置 lo + floor(j*len/per) を取る（ストライドが端数で揺れる）
function sampleStrided(a, B = 3, per = 80, stride = 'int') {
  const n = a.length, blocks = [];
  for (let b = 0; b < B; b++) {
    const lo = Math.floor(b * n / B), hi = Math.floor((b + 1) * n / B), len = hi - lo;
    const k = Math.min(per, len), blk = [];
    const step = Math.max(1, Math.floor(len / k));
    for (let j = 0; j < k; j++) blk.push(a[stride === 'int' ? lo + j * step : lo + Math.floor(j * len / k)]);
    blocks.push(blk);
  }
  return blocks;
}
// jitter: B ブロック × per 個の層化サンプリング。各セル（幅 len/per）の中でランダムな位置を1つ取る。
//   等間隔の位置ずれ（エイリアシング）を避けつつ、先頭・中央・末尾の網羅性は保つ。
function sampleJitter(a, B = 3, per = 80, seed = 12345) {
  const rng = mulberry32(seed), n = a.length, blocks = [];
  for (let b = 0; b < B; b++) {
    const lo = Math.floor(b * n / B), hi = Math.floor((b + 1) * n / B), len = hi - lo;
    const k = Math.min(per, len), blk = [];
    for (let j = 0; j < k; j++) {
      const c0 = lo + Math.floor(j * len / k), c1 = lo + Math.floor((j + 1) * len / k);
      blk.push(a[c0 + Math.floor(rng() * Math.max(1, c1 - c0))]);
    }
    blocks.push(blk);
  }
  return blocks;
}
// random: 一様ランダムな添字を s 個（重複なし）、添字順に並べる
function sampleRandomIdx(a, s, seed) {
  const rng = mulberry32(seed), n = a.length, set = new Set();
  while (set.size < Math.min(s, n)) set.add(Math.floor(rng() * n));
  return [...set].sort((x, y) => x - y).map(i => a[i]);
}
// probe: ランダムな位置から長さ w の連続窓を m 個読む（局所的な隣接関係を見る）
function sampleProbes(a, m, w, seed) {
  const rng = mulberry32(seed), n = a.length, wins = [];
  for (let k = 0; k < m; k++) { const s = Math.floor(rng() * (n - w)); wins.push(a.slice(s, s + w)); }
  return wins;
}

// ---------------------------------------------------------------- 指標
function runsOf(seq) { // Timsort と同じ run の切り方。{len, desc} の配列
  const runs = []; let i = 0;
  while (i < seq.length) {
    let j = i + 1;
    if (j >= seq.length) { runs.push({ len: 1, desc: false }); break; }
    if (seq[j] < seq[i]) { while (j + 1 < seq.length && seq[j + 1] < seq[j]) j++; runs.push({ len: j - i + 1, desc: true }); }
    else { while (j + 1 < seq.length && !(seq[j + 1] < seq[j])) j++; runs.push({ len: j - i + 1, desc: false }); }
    i = j + 1;
  }
  return runs;
}
function countedInversions(seq) { // マージ法で転倒数を数えるときの比較回数
  const a = seq.slice(), tmp = new Array(a.length); let c = 0;
  for (let w = 1; w < a.length; w *= 2) for (let lo = 0; lo < a.length; lo += 2 * w) {
    const mid = Math.min(lo + w, a.length), hi = Math.min(lo + 2 * w, a.length); let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) { c++; if (a[i] <= a[j]) tmp[k++] = a[i++]; else tmp[k++] = a[j++]; }
    while (i < mid) tmp[k++] = a[i++]; while (j < hi) tmp[k++] = a[j++]; for (let t = lo; t < hi; t++) a[t] = tmp[t];
  }
  return c;
}
function countedCross(h, t) { return countedInversions(h) + countedInversions(t) + h.length + t.length; }
function pairInversions(seq) { let inv = 0; for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) inv++; return inv; }

// v5 指標。blocks はブロックごとのサンプル配列（strided の出力）。
// 返り値 cost は指標計算に使った要素比較回数（全ペア方式の場合）。
function metrics(blocks) {
  const seq = blocks.flat(), s = seq.length;
  const pairs = s * (s - 1) / 2;
  const invRatio = pairs ? pairInversions(seq) / pairs : 0;
  const runs = runsOf(seq);
  const lens = runs.map(r => r.len);
  const avgRun = s / runs.length;
  const maxRun = Math.max(...lens);
  const descRatio = runs.filter(r => r.desc).length / runs.length;
  const head = blocks[0], tail = blocks[blocks.length - 1];
  let cross = 0; for (const x of head) for (const y of tail) if (x > y) cross++;
  const crossInvRatio = cross / (head.length * tail.length);
  const mean = lens.reduce((p, c) => p + c, 0) / lens.length;
  const runStd = Math.sqrt(lens.reduce((p, c) => p + (c - mean) ** 2, 0) / lens.length);
  // 指標計算の比較コスト: 全ペア転倒 + クロス転倒 + run走査
  const cost = pairs + head.length * tail.length + (s - 1);
  // 同じ値を O(s log s) で求めた場合の比較回数（マージ法の転倒数 + 先頭/末尾を整列して2ポインタ）
  const costFast = countedInversions(seq) + countedCross(head, tail) + (s - 1);
  return { s, invRatio, avgRun, maxRun, descRatio, crossInvRatio, runStd, runCount: runs.length, cost, costFast };
}

// 局所プローブ指標: 窓内の隣接降下率と窓内 run 長
function probeMetrics(wins) {
  let desc = 0, adj = 0, runLens = [], descRuns = 0, runCnt = 0;
  for (const w of wins) {
    for (let i = 1; i < w.length; i++) { adj++; if (w[i] < w[i - 1]) desc++; }
    const rs = runsOf(w);
    // 窓の端で切れた run は過小評価になるので、内部の run のみ（両端以外）も数えたいが、単純化して全 run を使う
    for (const r of rs) { runLens.push(r.len); runCnt++; if (r.desc) descRuns++; }
  }
  const localAvgRun = runLens.reduce((p, c) => p + c, 0) / runLens.length;
  return { adjDescRate: desc / adj, localAvgRun, localDescRatio: descRuns / runCnt, cost: adj + runLens.length };
}

// ---------------------------------------------------------------- 選択ロジック
function minrunOf(n) { let r = 0; while (n >= 64) { r |= n & 1; n >>= 1; } return n + r; }

// 局所プローブ: ランダムな位置から長さ w の連続窓を m 個読む。
//   turn    = 隣接3点で向き（昇/降）が変わる割合（真の run 長の逆数の目安）
//   descLoc = 隣接2点が降順である割合
//   winv    = 窓内の全ペア転倒率（挿入ソートの判定時だけ計算する）
function localProbe(a, m = 32, w = 8, seed = 4242) {
  const rng = mulberry32(seed), n = a.length, wins = [];
  for (let k = 0; k < m; k++) { const st = Math.floor(rng() * Math.max(1, n - w)); wins.push(a.slice(st, st + w)); }
  let adj = 0, desc = 0, trip = 0, turn = 0, cost = 0;
  for (const x of wins) {
    let prev = null;
    for (let i = 1; i < x.length; i++) {
      const d = x[i] < x[i - 1]; cost++; adj++; if (d) desc++;
      if (prev !== null) { trip++; if (d !== prev) turn++; }
      prev = d;
    }
  }
  const res = { turn: trip ? turn / trip : 0, descLoc: adj ? desc / adj : 0, cost, wins };
  res.winvLazy = () => { let ip = 0, inv = 0; for (const x of wins) for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) { ip++; if (x[i] > x[j]) inv++; } res.cost += ip; return ip ? inv / ip : 0; };
  return res;
}

// v6（提案）: v5 の標本指標（3ブロック等間隔240点）に、局所プローブ（32窓×8要素）を足す。
//   1) 挿入: 標本から推定した1要素あたりの転倒数 invRatio·(n−1)/2 が log2(n)−2 未満、avgRun>100、
//      かつ窓内転倒率 < 0.35（等間隔標本では見えない局所的な乱れがないこと）。
//      ※ v5 の invRatio<0.005 は N=5000 では 1要素あたり約12.5転倒に当たり、ほぼ同じ線になる。N に比例して厳しくする。
//   2) 局所で向きが頻繁に変わる（turn > 0.3, 真の run がほぼ2〜3）なら merge（エイリアシング対策: alternating）
//   3) 降順優勢（標本 descRatio>0.8 かつ crossInv>0.9、または局所 descLoc>0.8）なら、
//      標本 avgRun > 2·minrun のときだけ timsort、他は merge（near_rev 対策。2·minrun は攪乱率スイープの交差点）
//   4) v5 の timsort 条件、または局所的に向きの変化がほぼない（turn < 1/minrun）なら timsort
//   5) それ以外は merge
function chooseV6(m, pr, n) {
  const mr = minrunOf(n);
  const estInvPerElem = m.invRatio * (n - 1) / 2;
  if (estInvPerElem < Math.log2(n) - 2 && m.avgRun > 100 && pr.winvLazy() < 0.35) return 'insertion';
  if (pr.turn > 0.3) return 'merge';
  const descDominant = (m.descRatio > 0.8 && m.crossInvRatio > 0.9) || pr.descLoc > 0.8;
  if (descDominant) return m.avgRun > 2 * mr ? 'timsort' : 'merge';
  if (m.maxRun > 40 || (m.descRatio > 0.8 && m.avgRun > 10) || (m.crossInvRatio < 0.1 && m.avgRun > 5) || pr.turn < 1 / mr) return 'timsort';
  return 'merge';
}

function chooseV5(m) {
  if (m.invRatio < 0.005 && m.avgRun > 100) return 'insertion';
  if (m.maxRun > 40 || (m.descRatio > 0.8 && m.avgRun > 10) || (m.crossInvRatio < 0.1 && m.avgRun > 5)) return 'timsort';
  return 'merge';
}

module.exports = { sampleJitter, chooseV6, minrunOf, localProbe, sampleStrided, sampleRandomIdx, sampleProbes, runsOf, metrics, probeMetrics, chooseV5, pairInversions };
