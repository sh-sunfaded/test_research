'use strict';
// lib.js — v8 / 軽量化版 / v9 の判定器と、パターン×シード×N の評価をまとめる
const P = require('./patterns'), Sel = require('./selector'), S = require('./sorts'), M = require('./measure');
const NP = require('./newpatterns');

// ---------- パターン集合
// 19パターン = 前回の18パターン + saw100（周期100ののこぎり波。v8 ブランチに名前だけあり、定義は推定）
const P19 = Object.assign({}, P.PATTERNS, { saw100: (n) => Array.from({ length: n }, (_, i) => i % 100) });
const SETS = { P19, A: NP.GROUP_A, B: NP.GROUP_B, OLDX: P.EXTRA };
const genOf = name => { for (const s of Object.values(SETS)) if (s[name]) return s[name]; throw new Error('no pattern ' + name); };
const makeArray = (name, N, seed) => genOf(name)(N, P.mulberry32(seed * 1000003 + N));

// ---------- 判定コスト（比較回数）を実際に数える小道具
function mergeCountCmp(seq) { // マージ法で整列（＝転倒数を数える）ときの比較回数と整列結果
  let a = seq.slice(); const tmp = new Array(a.length); let c = 0;
  for (let w = 1; w < a.length; w *= 2) for (let lo = 0; lo < a.length; lo += 2 * w) {
    const mid = Math.min(lo + w, a.length), hi = Math.min(lo + 2 * w, a.length); let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) { c++; if (a[i] <= a[j]) tmp[k++] = a[i++]; else tmp[k++] = a[j++]; }
    while (i < mid) tmp[k++] = a[i++]; while (j < hi) tmp[k++] = a[j++]; for (let t = lo; t < hi; t++) a[t] = tmp[t];
  }
  return { c, sorted: a };
}
function mergeTwoCmp(x, y) { let i = 0, j = 0, c = 0; const out = []; while (i < x.length && j < y.length) { c++; if (x[i] <= y[j]) out.push(x[i++]); else out.push(y[j++]); } while (i < x.length) out.push(x[i++]); while (j < y.length) out.push(y[j++]); return { c, out }; }

// 標本指標の計算コスト
//  'pairs'  : 全ペア O(s²)（v8 の元の判定。cost = s(s-1)/2 + 先頭×末尾 + run走査）
//  'merge'  : judge-cost-optimization の方式。全体をマージ法で転倒数、先頭/末尾も別にマージ法で整列して2ポインタ
//  'shared' : 各ブロックをマージ法で整列 → ブロック間をマージ（全体の転倒数）→ 整列済み先頭/末尾を2ポインタ（先頭/末尾の整列を使い回す）
function sampleCost(blocks, method) {
  const seq = blocks.flat(), s = seq.length, head = blocks[0], tail = blocks[blocks.length - 1];
  const scan = s - 1;
  if (method === 'pairs') return s * (s - 1) / 2 + head.length * tail.length + scan;
  if (method === 'merge') return mergeCountCmp(seq).c + mergeCountCmp(head).c + mergeCountCmp(tail).c + head.length + tail.length + scan;
  if (method === 'shared') {
    const sorted = blocks.map(b => mergeCountCmp(b)); let c = sorted.reduce((p, x) => p + x.c, 0);
    let acc = sorted[0].sorted; for (let b = 1; b < sorted.length; b++) { const m = mergeTwoCmp(acc, sorted[b].sorted); c += m.c; acc = m.out; }
    const ht = mergeTwoCmp(sorted[0].sorted, sorted[sorted.length - 1].sorted).c; // 2ポインタの比較回数（上界: 先頭+末尾）
    return c + ht + scan;
  }
  throw new Error(method);
}

// ---------- 局所プローブ（m 窓 × 長さ w）。winv は lazy にも即時にもできる
function probe(a, m, w, seed) {
  const pr = Sel.localProbe(a, m, w, seed);
  pr.baseCost = pr.cost; let winvV = null;
  pr.getWinv = () => { if (winvV === null) winvV = pr.winvLazy(); return winvV; }; // 呼ばれたときだけ窓内全ペアを数え、pr.cost に加算
  return pr;
}

// ---------- 判定器
// cfg: per（1ブロックの点数, 既定80）, m（プローブ窓数, 既定32）, w（窓長, 既定8）, norm（run 閾値を標本数に比例させる）,
//      lazyWinv（winv を必要なときだけ計算）, costMethod（'pairs'|'merge'|'shared'）, rule（'v8'|'v9'）
function judge(a, cfg = {}, probeSeed = 4242) {
  const n = a.length, per = cfg.per ?? 80, m = cfg.m ?? 32, w = cfg.w ?? 8;
  const blocks = Sel.sampleStrided(a, 3, per, 'int');
  const mt = Sel.metrics(blocks);              // 値は O(s²) で正確に求める（コストは下で方式ごとに数える）
  const pr = probe(a, m, w, probeSeed);
  if (!cfg.lazyWinv) pr.getWinv();
  // 正規化: true = 240点のときの閾値を標本数に比例させる。'stride' = 標本の間隔（N/s）も合わせる（N=5000・240点のときの真の長さに揃える）
  const k = cfg.norm === 'stride' ? (mt.s / 240) * (5000 / n) : cfg.norm ? mt.s / 240 : 1;
  const rule = cfg.rule || 'v8';
  const pick = (rule === 'v9' ? chooseV9 : chooseV8)(mt, pr, n, k, cfg);
  const sCost = sampleCost(blocks, cfg.costMethod || 'merge');
  return { pick, cost: sCost + pr.cost, sampleCost: sCost, probeCost: pr.cost, mt, pr };
}

// v8（ユーザーの v8-full-hit-20261215 ブランチに書かれた chooseV8 を、k=1 でそのまま再現）
function chooseV8(mt, pr, n, k = 1) {
  const mr = Sel.minrunOf(n);
  if (mt.invRatio * (n - 1) / 2 < Math.log2(n) - 2 && mt.avgRun > 100 * k && pr.getWinv() < 0.35) return 'insertion';
  if (pr.turn > 0.3) return 'merge';
  const descDominant = (mt.descRatio > 0.8 && mt.crossInvRatio > 0.9) || pr.descLoc > 0.8;
  if (descDominant) return mt.avgRun > 2 * mr * k ? 'timsort' : 'merge';
  if (pr.turn < 0.1 && mt.invRatio > 0.2 && mt.avgRun < 10 * k && pr.getWinv() < 0.05) return 'merge'; // 評価順だけ変更（winv を最後に）。結果は同じ
  if (mt.maxRun > 40 * k || (mt.descRatio > 0.8 && mt.avgRun > 10 * k) || (mt.crossInvRatio < 0.1 && mt.avgRun > 5 * k) || pr.turn < 1 / mr) return 'timsort';
  return 'merge';
}
let chooseV9 = () => { throw new Error('v9 not loaded'); };
function setV9(f) { chooseV9 = f; }

// ---------- ケースの計算（4種の比較回数）。結果は cache に保存して使い回す
const fs = require('fs'), path = require('path');
const CACHE = path.join(__dirname, 'results', 'cache_cmp.json');
let cache = null;
function loadCache() { if (!cache) cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE)) : {}; return cache; }
function saveCache() { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(cache)); }
function caseRes(name, N, seed) {
  const c = loadCache(), key = `${name}|${N}|${seed}`;
  if (!c[key]) { const base = makeArray(name, N, seed); const r = M.runAll(base, { seed }); c[key] = { ins: r.insertion.cmp, merge: r.merge.cmp, quick: r.quick.cmp, tim: r.timsort.cmp }; }
  const r = c[key];
  return { insertion: r.ins, merge: r.merge, quick: r.quick, timsort: r.tim };
}
const SORTS = ['insertion', 'merge', 'quick', 'timsort'];
function bestOf(res) { const mn = Math.min(...SORTS.map(k => res[k])); return { min: mn, winners: SORTS.filter(k => res[k] === mn) }; }

// 評価: names × seeds × Ns。probe の乱数シードはデータのシードから決める（seed 1 → 4242 = v8 ブランチの値）
function evaluate({ names, seeds, Ns }, cfg) {
  const rows = [];
  for (const N of Ns) for (const seed of seeds) for (const name of names) {
    const res = caseRes(name, N, seed), b = bestOf(res);
    const a = makeArray(name, N, seed);
    const j = judge(a, cfg, 4241 + seed);
    rows.push({ N, seed, name, pick: j.pick, hit: b.winners.includes(j.pick), winners: b.winners, best: b.min, chosen: res[j.pick], merge: res.merge, timsort: res.timsort, judgeCost: j.cost });
  }
  return rows;
}
function summarize(rows) {
  const sum = k => rows.reduce((p, r) => p + r[k], 0);
  const hits = rows.filter(r => r.hit).length;
  return { cases: rows.length, hits, hitRate: hits / rows.length, ratioChosen: sum('chosen') / sum('best'), ratioWithJudge: (sum('chosen') + sum('judgeCost')) / sum('best'), ratioMerge: sum('merge') / sum('best'), ratioTim: sum('timsort') / sum('best'), judgePerCase: sum('judgeCost') / rows.length, sortPerCaseBest: sum('best') / rows.length };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
module.exports = { P19, SETS, makeArray, judge, chooseV8, setV9, evaluate, summarize, caseRes, bestOf, saveCache, loadCache, range, sampleCost, SORTS };
