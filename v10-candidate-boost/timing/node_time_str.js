'use strict';
// node_time_str.js — 比較が重い場合の実時間（Node）。整数 v を「共通の長い接頭辞 + 10桁ゼロ埋めの v」という文字列にして並べる。
// 文字列の < は先頭から1文字ずつ比べるので、1回の比較が整数よりずっと重い（接頭辞 40 文字）。
// 使い方: node node_time_str.js N seeds targetMs → CSV を標準出力へ
const CL = require('../candlib'), L = require('../lib'), Pl = require('./plain'), BP = require('./boost_plain'), B = require('../boost'), S = require('../sorts');
const [N, seeds, targetMs] = [+(process.argv[2] || 20000), (process.argv[3] || '1').split(',').map(Number), +(process.argv[4] || 30)];
const PREFIX = 'x'.repeat(40), key = v => PREFIX + String(v + 1e9).padStart(10, '0');
const dummy = BP.newCounter();
const algos = { insertion: Pl.insertion, quick: Pl.quickSort, quick_cut: a => BP.quickCut(a, dummy, 16), merge_nat: a => BP.mergeNatural(a, dummy) };
for (const k of ['tim_lin', 'tim_bin_gal_trim', 'tim_ada_gal_trim']) { const o = BP.TIM[k]; algos[k] = a => BP.timBoost(a, dummy, o); }
console.log('name,N,seed,algo,reps,median_us,p25_us,cmp,skipped');
for (const seed of seeds) for (const name of [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)]) {
  const ints = CL.makeArray(name, N, seed), base = ints.map(key);
  const cmp = {}; { const c = B.newCounter(); B.CANDS.tim_ada_gal_trim(ints.slice(), c); const tc = c.c; cmp.insertion = S.insertionComparisonsExact(ints); for (const k of Object.keys(algos)) if (k !== 'insertion') { const cc = B.newCounter(); B.CANDS[k](ints.slice(), cc); cmp[k] = cc.c; } cmp._skipIns = cmp.insertion > 30 * tc; }
  for (const al of Object.keys(algos)) {
    if (al === 'insertion' && cmp._skipIns) { console.log(`${name},${N},${seed},${al},0,,,${cmp[al]},1`); continue; }
    const ts = []; let total = 0, w;
    for (let it = 0; it < 3 + 500; it++) { w = base.slice(); const t0 = process.hrtime.bigint(); algos[al](w); const dt = Number(process.hrtime.bigint() - t0); if (it >= 3) { ts.push(dt); total += dt; if ((total > targetMs * 1e6 && ts.length >= 5) || ts.length >= 500) break; } }
    for (let k = 1; k < N; k++) if (w[k] < w[k - 1]) throw new Error('not sorted ' + name + al);
    ts.sort((x, y) => x - y);
    console.log(`${name},${N},${seed},${al},${ts.length},${(ts[ts.length >> 1] / 1e3).toFixed(1)},${(ts[ts.length >> 2] / 1e3).toFixed(1)},${cmp[al]},0`);
  }
}
