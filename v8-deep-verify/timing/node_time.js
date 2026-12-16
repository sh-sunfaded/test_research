'use strict';
// node_time.js — make_data.js の出力を読み、plain.js の4種と v8 判定の実行時間を測る（CSV を標準出力へ）
const fs = require('fs'), Pl = require('./plain');
const buf = fs.readFileSync(process.argv[2]), targetMs = +(process.argv[3] || 200);
const cnt = buf.readInt32LE(0); let off = 4;
const algos = { insertion: Pl.insertion, merge: Pl.mergeSort, quick: Pl.quickSort, timsort: Pl.timSort };
console.log('name,N,seed,algo,reps,median_us,p25_us,p75_us,min_us,skipped,judge_pick');
for (let c = 0; c < cnt; c++) {
  const name = buf.toString('utf8', off, off + 32).replace(/\0.*$/, ''), N = buf.readInt32LE(off + 32), seed = buf.readInt32LE(off + 36), skip = buf.readInt32LE(off + 40); off += 44;
  const base = new Int32Array(buf.buffer.slice(buf.byteOffset + off, buf.byteOffset + off + N * 4)); off += N * 4;
  const pick = Pl.judgeV8(base, 4241 + seed);
  for (const al of [...Object.keys(algos), 'judge']) {
    if (al === 'insertion' && skip) { console.log(`${name},${N},${seed},${al},0,,,,,1,${pick}`); continue; }
    const w = new Int32Array(N), ts = []; let total = 0;
    for (let it = 0; it < 5 + 2000; it++) {
      w.set(base); const t0 = process.hrtime.bigint();
      if (al === 'judge') Pl.judgeV8(w, 4241 + seed); else algos[al](w);
      const dt = Number(process.hrtime.bigint() - t0);
      if (it >= 5) { ts.push(dt); total += dt; if ((total > targetMs * 1e6 && ts.length >= 7) || ts.length >= 2000) break; }
    }
    if (al !== 'judge') for (let k = 1; k < N; k++) if (w[k] < w[k - 1]) throw new Error('not sorted ' + name + al);
    ts.sort((x, y) => x - y); const q = p => (ts[Math.floor(p * ts.length)] / 1e3).toFixed(3);
    console.log(`${name},${N},${seed},${al},${ts.length},${q(0.5)},${q(0.25)},${q(0.75)},${(ts[0] / 1e3).toFixed(3)},0,${pick}`);
  }
}
