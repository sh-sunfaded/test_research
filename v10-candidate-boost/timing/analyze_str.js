'use strict';
// analyze_str.js — 重い比較（文字列キー）の実時間の集計
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', 'results');
const A = ['quick', 'quick_cut', 'merge_nat', 'tim_lin', 'tim_bin_gal_trim', 'tim_ada_gal_trim'], out = {};
for (const f of fs.readdirSync(R).filter(f => f.startsWith('time_node_str_'))) {
  const [h, ...ls] = fs.readFileSync(path.join(R, f), 'utf8').trim().split('\n'), ks = h.split(','), rows = ls.map(l => Object.fromEntries(l.split(',').map((v, i) => [ks[i], v])));
  const by = {}; for (const r of rows) (by[`${r.name}|${r.seed}`] = by[`${r.name}|${r.seed}`] || {})[r.algo] = r;
  const tot = {}, win = {}; let best = 0, agree = 0, n = 0;
  for (const al of Object.values(by)) {
    const t = a => (al[a] && al[a].skipped === '0' ? +al[a].median_us : Infinity), all = [...A, 'insertion'], tb = Math.min(...all.map(t)), w = all.find(a => t(a) === tb);
    win[w] = (win[w] || 0) + 1; best += tb; for (const a of A) tot[a] = (tot[a] || 0) + t(a); const cb = Math.min(...all.map(a => +al[a].cmp)); agree += +al[w].cmp === cb; n++;
  }
  out[f] = { cases: n, fastest: win, cmpBestIsTimeFastest: agree, totalOverBest: Object.fromEntries(A.map(a => [a, +(tot[a] / best).toFixed(3)])) };
  console.log(f, JSON.stringify(out[f]));
}
fs.writeFileSync(path.join(R, 'exp4b_heavy_compare_summary.json'), JSON.stringify(out, null, 1));
