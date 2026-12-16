'use strict';
// analyze11.js — 実時間 CSV（results/time_c_run*.csv, time_node_run*.csv）を集計する → results/timing11_summary.json
//  1) 候補ごとの時間: ケースごとの「12候補の最速」に対する比の幾何平均と、合計時間の比（T* = tim_ada_gal_trim を 1 とする）
//  2) 最速になった回数
//  3) 選択器の時間: Node は判定込みの実走（v10_1, v11 の列）。C は判定を実装していないので、各ケースで選ばれた候補の時間（判定なし）
//  4) 比較回数と時間の順位の乖離: ケースごとに12候補を「比較回数（PCF は比較+演算）」と「時間」で順位づけし、スピアマン相関の平均、
//     および候補の対ごとに「比較回数では A が少ないのに時間では B が速い」割合（Brodal & Moruz 2005 の分岐予測の議論に対応）
//  5) ノイズ: 四分位範囲/中央値の中央値、同じ処理系の2回の差
const fs = require('fs'), path = require('path'), CL = require('../candlib'), PL = require('../pcflib'), SP = require('./select_plain');
const R = path.join(__dirname, '..', 'results');
const ALG = ['insertion', 'merge_td', 'merge_nat', 'quick', 'quick_cut', 'tim_lin', 'tim_bin', 'tim_bin_gal', 'tim_bin_gal_trim', 'tim_ada_gal_trim', 'tim_power_ada', 'pcf'];
function load(f) { const [h, ...ls] = fs.readFileSync(path.join(R, f), 'utf8').trim().split('\n'); const ks = h.split(','); return ls.map(l => Object.fromEntries(l.split(',').map((v, i) => [ks[i], v]))); }
const cmpCache = {};
function cmpOf(name, N, seed) {
  const k = `${name}|${N}|${seed}`; if (cmpCache[k]) return cmpCache[k];
  const r = CL.cmpOf(CL.measureCase(name, N, seed)), q = PL.measurePcf(name, N, seed); r.pcf = q[0] + q[1];
  const a = CL.makeArray(name, N, seed); r.pick10 = SP.pickV10_1(a, 4241 + seed); r.pick11 = SP.pickV11(a, 4241 + seed);
  return (cmpCache[k] = r);
}
function pearson(x, y) { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sx * sy); }
function rank(v) { const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; }
const spearman = (x, y) => pearson(rank(x), rank(y));
const gm = xs => Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / xs.length);
const pickAlg = p => p === 'pcf' ? 'pcf' : p === 'ins' ? 'insertion_guarded' : 'tim_ada_gal_trim';
const out = {};
const runs = fs.readdirSync(R).filter(f => /^time_(c|node)_run\d+\.csv$/.test(f)).map(f => f.replace('.csv', '')).sort();
for (const run of runs) {
  const rows = load(run + '.csv'), by = {};
  for (const r of rows) (by[`${r.name}|${r.N}|${r.seed}`] = by[`${r.name}|${r.N}|${r.seed}`] || {})[r.algo] = r;
  const o = { cases: Object.keys(by).length, ratioToFastest: {}, totalVsTstar: {}, fastestCount: {}, byN: {}, rank: {} };
  const t = (c, a) => c[a] && c[a].skipped === '0' ? +c[a].median_us : null;
  const ratios = {}, totals = {}; let totT = 0; const sp = [], pair = {}, iqr = [];
  for (const [k, c] of Object.entries(by)) {
    const [name, N, seed] = k.split('|'), ts = ALG.map(a => t(c, a)), best = Math.min(...ts.filter(x => x !== null)), tT = t(c, 'tim_ada_gal_trim');
    totT += tT;
    for (const [i, a] of ALG.entries()) if (ts[i] !== null) { (ratios[a] = ratios[a] || []).push(ts[i] / best); totals[a] = (totals[a] || 0) + ts[i]; }
    const fa = ALG[ts.indexOf(best)]; o.fastestCount[fa] = (o.fastestCount[fa] || 0) + 1;
    for (const a of [...ALG, 'v10_1', 'v11']) { const x = t(c, a); if (x !== null) iqr.push((+c[a].p75_us - +c[a].p25_us) / x); }
    const cm = cmpOf(name, +N, +seed);
    // 選択器: Node は判定込みの実走の列、C は選ばれた候補の時間（挿入は予算つきなので C には同じものがなく、挿入の時間で代える）
    for (const [sel, pk] of [['v10_1', cm.pick10], ['v11', cm.pick11]]) {
      const x = t(c, sel) ?? (pk === 'pcf' ? t(c, 'pcf') : pk === 'ins' ? (t(c, 'insertion') ?? tT) : tT);
      totals[sel] = (totals[sel] || 0) + x; (ratios[sel] = ratios[sel] || []).push(x / best);
      const bn = o.byN[N] = o.byN[N] || {}; bn[sel] = (bn[sel] || 0) + x;
    }
    const bn = o.byN[N]; for (const a of ['tim_ada_gal_trim', 'quick', 'pcf']) bn[a] = (bn[a] || 0) + t(c, a);
    // 順位の乖離（挿入を飛ばしたケースは挿入を除く）
    const algs = ALG.filter(a => t(c, a) !== null), cx = algs.map(a => cm[a]), tx = algs.map(a => t(c, a));
    sp.push(spearman(cx, tx));
    for (const [A, Bb] of [['pcf', 'tim_ada_gal_trim'], ['quick', 'tim_ada_gal_trim'], ['pcf', 'quick'], ['merge_nat', 'tim_ada_gal_trim'], ['quick_cut', 'quick']]) {
      const key = `${A}_vs_${Bb}`, p = pair[key] = pair[key] || { cases: 0, disagree: 0, cmpSaysA: 0, timeSaysA: 0 };
      const ca = cm[A] < cm[Bb], ta = t(c, A) < t(c, Bb); p.cases++; if (ca) p.cmpSaysA++; if (ta) p.timeSaysA++; if (ca !== ta) p.disagree++;
    }
  }
  for (const a of Object.keys(ratios)) { o.ratioToFastest[a] = +gm(ratios[a]).toFixed(3); o.totalVsTstar[a] = +(totals[a] / totT).toFixed(3); }
  for (const bn of Object.values(o.byN)) { const b = bn.tim_ada_gal_trim; for (const k of Object.keys(bn)) bn[k] = +(bn[k] / b).toFixed(3); }
  o.rank = { meanSpearman: +(sp.reduce((a, b) => a + b, 0) / sp.length).toFixed(3), minSpearman: +Math.min(...sp).toFixed(3), pairs: pair };
  iqr.sort((a, b) => a - b); o.noiseMedianIqrOverMedian = +iqr[Math.floor(iqr.length / 2)].toFixed(3);
  out[run] = o;
}
// 同じ処理系の2回の差（中央値の比の中央値と 90% 点）
for (const [a, b] of [['time_c_run1', 'time_c_run2'], ['time_node_run1', 'time_node_run2']]) {
  if (!out[a] || !out[b]) continue;
  const A = load(a + '.csv'), Bm = new Map(load(b + '.csv').map(r => [`${r.name}|${r.N}|${r.seed}|${r.algo}`, r])), d = [];
  for (const r of A) { const s = Bm.get(`${r.name}|${r.N}|${r.seed}|${r.algo}`); if (r.skipped === '0' && s && s.skipped === '0') d.push(Math.abs(Math.log(+r.median_us / +s.median_us))); }
  d.sort((x, y) => x - y); out[`${a}_vs_${b}`] = { medianAbsLogRatio: +d[Math.floor(d.length / 2)].toFixed(3), p90AbsLogRatio: +d[Math.floor(d.length * 0.9)].toFixed(3) };
}
fs.writeFileSync(path.join(R, 'timing11_summary.json'), JSON.stringify(out, null, 1));
for (const [k, o] of Object.entries(out)) {
  if (!o.ratioToFastest) { console.log(k, JSON.stringify(o)); continue; }
  console.log('==', k, o.cases, 'noise', o.noiseMedianIqrOverMedian);
  console.log(' ratioToFastest(gm)', JSON.stringify(o.ratioToFastest)); console.log(' total vs T*', JSON.stringify(o.totalVsTstar)); console.log(' fastest', JSON.stringify(o.fastestCount));
  console.log(' byN (vs T*)', JSON.stringify(o.byN)); console.log(' rank', JSON.stringify(o.rank));
}
