'use strict';
// check_plain.js — 計数なし版（select_plain）の選択が、計数版（v10_1.js / v11.js）の選択と全ケースで一致するかを確かめる。
const CL = require('../candlib'), B = require('../boost'), L = require('../lib'), SP = require('./select_plain'), V10_1 = require('../v10_1'), V11 = require('../v11'), PCP = require('./pcf_plain');
let n = 0, bad = 0;
for (const N of [200, 1000, 5000, 20000, 100000]) for (const seed of [1, 2, 3]) for (const name of [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)]) {
  const a = CL.makeArray(name, N, seed);
  const p10 = V10_1.v10_1Sort(a.slice(), B.newCounter(), 4241 + seed), p11 = V11.v11Sort(a.slice(), B.newCounter(), 4241 + seed);
  const x = Int32Array.from(a), y = Int32Array.from(a), z = Int32Array.from(a);
  const q10 = SP.v10_1(x, 4241 + seed), q11 = SP.v11(y, 4241 + seed); PCP.pcfSort(z, B.newCounter());
  const ref = Int32Array.from(a).sort(); for (let i = 0; i < N; i++) if (x[i] !== ref[i] || y[i] !== ref[i] || z[i] !== ref[i]) throw new Error('unsorted ' + name);
  n++; if (p10 !== q10 || p11 !== q11) { bad++; console.log('mismatch', name, N, seed, p10, q10, p11, q11); }
}
console.log('cases', n, 'mismatch', bad);
