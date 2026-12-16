'use strict';
// analyze10.js — 実時間 CSV を集計する: 候補ごとの合計時間（ケースごとの最速比）、最速の候補、比較回数の順位との一致、
// 比較回数と時間の相関、クイックが最速になる条件、ノイズ（四分位範囲/中央値、C の2回の差）
const fs = require('fs'), path = require('path'), CL = require('../candlib');
const R = path.join(__dirname, '..', 'results');
function load(f) { const [h, ...ls] = fs.readFileSync(path.join(R, f), 'utf8').trim().split('\n'); const ks = h.split(','); return ls.map(l => Object.fromEntries(l.split(',').map((v, i) => [ks[i], v]))); }
const ALG = ['insertion', 'merge_td', 'merge_nat', 'quick', 'quick_cut', 'tim_lin', 'tim_bin', 'tim_bin_gal', 'tim_bin_gal_trim', 'tim_ada_gal_trim', 'tim_power_ada'];
const cmpCache = {};
function cmpOf(name, N, seed) {
  const k = `${name}|${N}|${seed}`; if (cmpCache[k]) return cmpCache[k];
  for (const t of ['design19_0', 'design19_1', 'design19_2', 'design19_3', 'designA_0']) { const c = CL.load(t)[k]; if (c) return (cmpCache[k] = CL.cmpOf(c)); }
  return (cmpCache[k] = CL.cmpOf(CL.measureCase(name, N, seed)));
}
function pearson(x, y) { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); }
function rank(v) { const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; }
const spearman = (x, y) => pearson(rank(x), rank(y));
const out = {};
for (const run of ['time_c_run1', 'time_c_run2', 'time_c_run3', 'time_node_run1'].filter(r => fs.existsSync(path.join(R, r + '.csv')))) {
  const rows = load(run + '.csv'), by = {};
  for (const r of rows) (by[`${r.name}|${r.N}|${r.seed}`] = by[`${r.name}|${r.N}|${r.seed}`] || {})[r.algo] = r;
  const tot = Object.fromEntries(ALG.map(a => [a, 0])); let totBest = 0; const fastest = {}, byN = {}, quickWins = [], noise = [];
  let agreeAll = 0, agreeTim = 0, nCase = 0; const spear = [], perAlgoTC = Object.fromEntries(ALG.map(a => [a, { t: [], c: [] }]));
  for (const [k, al] of Object.entries(by)) {
    const [name, N, seed] = k.split('|'); const cmp = cmpOf(name, +N, +seed);
    const t = Object.fromEntries(ALG.map(a => [a, al[a] && al[a].skipped === '0' ? +al[a].median_us : Infinity]));
    const fin = ALG.filter(a => isFinite(t[a])); const tb = Math.min(...fin.map(a => t[a])); const win = fin.find(a => t[a] === tb);
    fastest[win] = (fastest[win] || 0) + 1; totBest += tb; for (const a of ALG) tot[a] += isFinite(t[a]) ? t[a] : NaN;
    const bn = byN[N] = byN[N] || { cases: 0, fastest: {}, tot: Object.fromEntries(ALG.map(a => [a, 0])), best: 0 };
    bn.cases++; bn.fastest[win] = (bn.fastest[win] || 0) + 1; bn.best += tb; for (const a of ALG) if (a !== 'insertion') bn.tot[a] += t[a];
    if (win === 'quick' || win === 'quick_cut') quickWins.push(`${name}|${N}|${seed}:${win}`);
    const cb = Math.min(...fin.map(a => cmp[a])); agreeAll += cmp[win] === cb; nCase++;
    spear.push(spearman(fin.map(a => t[a]), fin.map(a => cmp[a])));
    for (const a of fin) { perAlgoTC[a].t.push(t[a] / +N); perAlgoTC[a].c.push(cmp[a] / +N); noise.push((+al[a].p75_us - +al[a].p25_us) / +al[a].median_us); }
  }
  noise.sort((a, b) => a - b); spear.sort((a, b) => a - b);
  const insFin = Object.values(by).every(al => al.insertion.skipped === '0');
  const res = {
    cases: nCase, fastestCount: fastest,
    totalOverBest: Object.fromEntries(ALG.filter(a => a !== 'insertion' || insFin).map(a => [a, +(tot[a] / totBest).toFixed(3)])),
    cmpBestIsTimeFastest: agreeAll,
    spearmanTimeVsCmpWithinCase: { p10: +spear[Math.floor(spear.length * 0.1)].toFixed(3), median: +spear[spear.length >> 1].toFixed(3), p90: +spear[Math.floor(spear.length * 0.9)].toFixed(3) },
    // 候補ごとに、ケースをまたいで「1要素あたり時間」と「1要素あたり比較回数」の相関（Spearman）
    perAlgoSpearmanAcrossCases: Object.fromEntries(ALG.map(a => [a, perAlgoTC[a].t.length > 2 ? +spearman(perAlgoTC[a].t, perAlgoTC[a].c).toFixed(3) : null])),
    quickFastest: quickWins.length, quickFastestCases: quickWins,
    byN: Object.fromEntries(Object.entries(byN).map(([N, b]) => [N, { cases: b.cases, fastest: b.fastest, overBest: Object.fromEntries(ALG.filter(a => a !== 'insertion').map(a => [a, +(b.tot[a] / b.best).toFixed(3)])) }])),
    noiseIQRoverMedian: { p50: +noise[noise.length >> 1].toFixed(3), p90: +noise[Math.floor(noise.length * 0.9)].toFixed(3), max: +noise[noise.length - 1].toFixed(3) },
  };
  out[run] = res;
  console.log('=== ' + run, JSON.stringify({ cases: res.cases, fastestCount: res.fastestCount, cmpBestIsTimeFastest: res.cmpBestIsTimeFastest, quickFastest: res.quickFastest, spearman: res.spearmanTimeVsCmpWithinCase, noise: res.noiseIQRoverMedian }));
  console.log('  total/best', JSON.stringify(res.totalOverBest));
  console.log('  perAlgo spearman', JSON.stringify(res.perAlgoSpearmanAcrossCases));
  for (const [N, b] of Object.entries(res.byN)) console.log('  N', N, JSON.stringify(b.fastest), JSON.stringify(b.overBest));
}
function r2r(fa, fb) {
  const a = load(fa), b = Object.fromEntries(load(fb).map(r => [`${r.name}|${r.N}|${r.seed}|${r.algo}`, r]));
  const d = []; for (const r of a) { const o = b[`${r.name}|${r.N}|${r.seed}|${r.algo}`]; if (o && r.skipped === '0') d.push(Math.abs(+r.median_us - +o.median_us) / +r.median_us); }
  d.sort((x, y) => x - y); return { p50: +d[d.length >> 1].toFixed(3), p90: +d[Math.floor(d.length * 0.9)].toFixed(3), max: +d[d.length - 1].toFixed(3) };
}
if (out.time_c_run1 && out.time_c_run2) { out.runToRunC = r2r('time_c_run1.csv', 'time_c_run2.csv'); console.log('C run1 vs run2 |Δmedian|/median', JSON.stringify(out.runToRunC)); }
if (out.time_c_run2 && out.time_c_run3) { out.runToRunC23 = r2r('time_c_run2.csv', 'time_c_run3.csv'); console.log('C run2 vs run3 |Δmedian|/median', JSON.stringify(out.runToRunC23)); }
if (out.time_c_run1 && out.time_c_run3) { out.runToRunC13 = r2r('time_c_run1.csv', 'time_c_run3.csv'); console.log('C run1 vs run3 |Δmedian|/median', JSON.stringify(out.runToRunC13)); }
fs.writeFileSync(path.join(R, 'exp4_timing_summary.json'), JSON.stringify(out, null, 1));
