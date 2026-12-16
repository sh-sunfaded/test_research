'use strict';
// analyze.js — 実時間 CSV を集計し、比較回数の順位と実時間の順位を比べる
const fs = require('fs'), L = require('../lib');
function load(f) { const [h, ...ls] = fs.readFileSync(f, 'utf8').trim().split('\n'); const ks = h.split(','); return ls.map(l => Object.fromEntries(l.split(',').map((v, i) => [ks[i], v]))); }
const files = process.argv.slice(2), runs = Object.fromEntries(files.map(f => [f.replace(/.*\//, '').replace('.csv', ''), load(f)]));
const SORTS = ['insertion', 'merge', 'quick', 'timsort'];
const out = {};
for (const [rn, rows] of Object.entries(runs)) {
  const by = {}; for (const r of rows) { const k = `${r.name}|${r.N}|${r.seed}`; (by[k] = by[k] || {})[r.algo] = r; }
  let agree = 0, total = 0, quickWins = 0, cmpWinnerSlow = []; const judgeFrac = {}; const noise = [];
  const perCase = [];
  for (const [k, al] of Object.entries(by)) {
    const [name, N, seed] = k.split('|'); const res = L.caseRes(name, +N, +seed);
    const t = Object.fromEntries(SORTS.map(s => [s, al[s] && al[s].skipped === '0' ? +al[s].median_us : Infinity]));
    const tBest = SORTS.reduce((b, s) => (t[s] < t[b] ? s : b), 'merge');
    const cb = L.bestOf(res);
    const agreeK = cb.winners.includes(tBest); agree += agreeK; total++;
    if (tBest === 'quick') quickWins++;
    const pick = ['insertion', 'merge', 'quick', 'timsort'][+al.merge.judge_pick];
    const judgeUs = +al.judge.median_us;
    // ノイズ: 四分位範囲 / 中央値
    for (const s of SORTS) if (isFinite(t[s])) noise.push((+al[s].p75_us - +al[s].p25_us) / +al[s].median_us);
    perCase.push({ name, N: +N, seed: +seed, cmpWinners: cb.winners.join('/'), timeWinner: tBest, times: t, judgeUs, pick, pickTime: t[pick], bestTime: t[tBest], mergeTime: t.merge });
  }
  noise.sort((a, b) => a - b);
  // N ごとの合計時間比（v8選択 / 最速, +判定, 常にマージ / 最速）
  const byN = {};
  for (const c of perCase) { const b = byN[c.N] = byN[c.N] || { pick: 0, best: 0, judge: 0, merge: 0, tim: 0, n: 0, agree: 0, quickWin: 0, pickIsTimeBest: 0 }; b.pick += c.pickTime; b.best += c.bestTime; b.judge += c.judgeUs; b.merge += c.mergeTime; b.tim += c.times.timsort; b.n++; b.agree += c.cmpWinners.split('/').includes(c.timeWinner); b.quickWin += c.timeWinner === 'quick'; b.pickIsTimeBest += c.pick === c.timeWinner; }
  for (const [N, b] of Object.entries(byN)) b.summary = { cases: b.n, cmpTimeWinnerAgree: b.agree, quickFastest: b.quickWin, v8PickIsTimeFastest: b.pickIsTimeBest, v8_over_best: +(b.pick / b.best).toFixed(3), v8judge_over_best: +((b.pick + b.judge) / b.best).toFixed(3), merge_over_best: +(b.merge / b.best).toFixed(3), tim_over_best: +(b.tim / b.best).toFixed(3), judge_us_per_case: +(b.judge / b.n).toFixed(2) };
  out[rn] = { agree, total, quickWins, noiseIQRoverMedian: { p50: noise[noise.length >> 1], p90: noise[Math.floor(noise.length * 0.9)], max: noise[noise.length - 1] }, byN: Object.fromEntries(Object.entries(byN).map(([N, b]) => [N, b.summary])), perCase };
  console.log(rn, 'cmp winner == time winner:', agree, '/', total, ' quick fastest:', quickWins, ' noise IQR/median p50/p90/max', noise[noise.length >> 1].toFixed(3), noise[Math.floor(noise.length * 0.9)].toFixed(3), noise[noise.length - 1].toFixed(3));
  for (const [N, b] of Object.entries(byN)) console.log('  N', N, JSON.stringify(b.summary));
}
// run 間のばらつき（同じ言語の2回）
if (runs.c_run1 && runs.c_run2) {
  const m2 = Object.fromEntries(runs.c_run2.map(r => [`${r.name}|${r.N}|${r.seed}|${r.algo}`, r]));
  const d = []; for (const r of runs.c_run1) { const o = m2[`${r.name}|${r.N}|${r.seed}|${r.algo}`]; if (o && r.skipped === '0') d.push(Math.abs(+r.median_us - +o.median_us) / +r.median_us); }
  d.sort((a, b) => a - b); out.runToRunC = { p50: d[d.length >> 1], p90: d[Math.floor(d.length * 0.9)], max: d[d.length - 1] };
  console.log('C run-to-run |Δmedian|/median p50/p90/max', out.runToRunC);
}
fs.writeFileSync(__dirname + '/../results/exp4_timing_summary.json', JSON.stringify(out, null, 1));
