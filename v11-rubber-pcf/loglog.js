'use strict';
// loglog.js — 仕様 B: PCF learned sort の期待 O(n log log n) を実測で確かめる。
// 入力: 一様乱数の順列（値 0..n−1 をシャッフル）、一様乱数の実数、対数正規（σ=1）、パレート（α=1.5、裾が重い＝密度の上下界の仮定を満たさない）。
// n = 1e3 .. 4e6（2倍刻み）、各 n で 3 シード。比較回数 / n、演算回数 / n、（比較+演算）/ n を記録し、
// log2 log2 n と log2 n のどちらに沿うかを、（比較+演算）/n を a + b·h(n) で最小二乗に当てはめた残差で比べる。T* の比較回数 / n も並べる。
// 使い方: node loglog.js → results/loglog.json
const fs = require('fs'), path = require('path'), B = require('./boost'), P = require('./patterns'), PC = require('./pcf');
const gens = {
  perm: (n, r) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
  uniform: (n, r) => Array.from({ length: n }, () => r()),
  lognormal: (n, r) => Array.from({ length: n }, () => Math.exp(Math.sqrt(-2 * Math.log(r() || 1e-300)) * Math.cos(2 * Math.PI * r()))),
  pareto: (n, r) => Array.from({ length: n }, () => Math.pow(1 - r(), -1 / 1.5)),
};
const Ns = []; for (let n = 1000; n <= 4096000; n *= 2) Ns.push(n);
const out = { Ns, rows: [] };
for (const [g, f] of Object.entries(gens)) for (const n of Ns) {
  const acc = { cmp: 0, ops: 0, tim: 0, fbElems: 0, depth: 0 }, S = n >= 1e6 ? 1 : 3;
  for (let sd = 1; sd <= S; sd++) {
    const a = f(n, P.mulberry32(sd * 7919 + n)), b = a.slice(), c = B.newCounter(); c.ops = 0; PC.pcfSort(a, c);
    acc.cmp += c.c; acc.ops += c.ops; acc.fbElems += c.fallbackElems || 0; acc.depth = Math.max(acc.depth, c.depth);
    if (n <= 1100000) { const ct = B.newCounter(); B.CANDS.tim_ada_gal_trim(b, ct); acc.tim += ct.c; } else acc.tim = NaN;
  }
  const row = { gen: g, n, seeds: S, cmpPerN: acc.cmp / S / n, opsPerN: acc.ops / S / n, totPerN: (acc.cmp + acc.ops) / S / n, timPerN: acc.tim / S / n, fbFrac: acc.fbElems / S / n, depth: acc.depth, log2: Math.log2(n), loglog: Math.log2(Math.log2(n)) };
  out.rows.push(row); console.log(g, n, row.totPerN.toFixed(3), row.cmpPerN.toFixed(3), row.timPerN.toFixed(3), row.fbFrac.toFixed(3), row.depth);
}
// 当てはめ
function fit(xs, ys) { const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; } const b = sxy / sxx, a = my - b * mx; const rss = xs.reduce((s, x, i) => s + (ys[i] - a - b * x) ** 2, 0); return { a, b, rss }; }
out.fits = {};
for (const g of Object.keys(gens)) { const r = out.rows.filter(x => x.gen === g), y = r.map(x => x.totPerN);
  out.fits[g] = { loglog: fit(r.map(x => x.loglog), y), log: fit(r.map(x => x.log2), y), first: y[0], last: y[y.length - 1] }; }
console.log(JSON.stringify(out.fits, null, 1));
fs.writeFileSync(path.join(__dirname, 'results', 'loglog.json'), JSON.stringify(out, null, 1));
