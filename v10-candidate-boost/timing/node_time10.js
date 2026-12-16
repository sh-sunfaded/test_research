'use strict';
// node_time10.js — make_data10.js の出力を読み、各候補の実行時間を測る（CSV を標準出力へ）。sorts_c10.c と同じ候補・同じ手順。
// insertion / merge_td / quick は前回の plain.js（Int32Array・計数なし）、それ以外は boost_plain.js（boost.js から計数を外したもの）。
const fs = require('fs'), Pl = require('./plain'), BP = require('./boost_plain');
const buf = fs.readFileSync(process.argv[2]), targetMs = +(process.argv[3] || 50);
const dummy = BP.newCounter();
const algos = {
  insertion: Pl.insertion, merge_td: Pl.mergeSort, merge_nat: a => BP.mergeNatural(a, dummy), quick: Pl.quickSort, quick_cut: a => BP.quickCut(a, dummy, 16),
};
for (const k of ['tim_lin', 'tim_bin', 'tim_bin_gal', 'tim_bin_gal_trim', 'tim_ada_gal_trim', 'tim_power_ada']) { const o = BP.TIM[k]; algos[k] = a => BP.timBoost(a, dummy, o); }
const cnt = buf.readInt32LE(0); let off = 4;
console.log('name,N,seed,algo,reps,median_us,p25_us,p75_us,min_us,skipped');
for (let c = 0; c < cnt; c++) {
  const name = buf.toString('utf8', off, off + 32).replace(/\0.*$/, ''), N = buf.readInt32LE(off + 32), seed = buf.readInt32LE(off + 36), skip = buf.readInt32LE(off + 40); off += 44;
  const base = new Int32Array(buf.buffer.slice(buf.byteOffset + off, buf.byteOffset + off + N * 4)); off += N * 4;
  const ref = base.slice().sort();
  for (const al of Object.keys(algos)) {
    if (al === 'insertion' && skip) { console.log(`${name},${N},${seed},${al},0,,,,,1`); continue; }
    const w = new Int32Array(N), ts = []; let total = 0;
    for (let it = 0; it < 5 + 2000; it++) {
      w.set(base); const t0 = process.hrtime.bigint(); algos[al](w); const dt = Number(process.hrtime.bigint() - t0);
      if (it >= 5) { ts.push(dt); total += dt; if ((total > targetMs * 1e6 && ts.length >= 7) || ts.length >= 2000) break; }
    }
    for (let k = 0; k < N; k++) if (w[k] !== ref[k]) throw new Error('not sorted ' + name + ' ' + al);
    ts.sort((x, y) => x - y); const q = p => (ts[Math.floor(p * ts.length)] / 1e3).toFixed(3);
    console.log(`${name},${N},${seed},${al},${ts.length},${q(0.5)},${q(0.25)},${q(0.75)},${(ts[0] / 1e3).toFixed(3)},0`);
  }
}
