'use strict';
// make_data10.js — 実時間計測に使う配列を書き出す（JS と C で同じ入力を使う）。設計用パターン（P19 + 群A）のみ。
// 形式: int32 件数, 各件 {name char[32], N int32, seed int32, skipIns int32, data int32[N]}
// 挿入ソートは比較回数が tim_ada_gal_trim の 30 倍を超えるケースでは時間がかかりすぎるので測らない（skipIns=1）
const CL = require('../candlib'), S = require('../sorts'), B = require('../boost'), L = require('../lib'), fs = require('fs');
const Ns = (process.argv[3] || '200,1000,5000,20000,100000').split(',').map(Number), seeds = (process.argv[4] || '1,2,3').split(',').map(Number);
const names = [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)];
const bufs = []; let cnt = 0;
for (const N of Ns) for (const seed of seeds) for (const name of names) {
  const a = CL.makeArray(name, N, seed), c = B.newCounter(); B.CANDS.tim_ada_gal_trim(a.slice(), c);
  const skip = S.insertionComparisonsExact(a) > 30 * c.c ? 1 : 0;
  const hdr = Buffer.alloc(44); hdr.write(name, 0, 32); hdr.writeInt32LE(N, 32); hdr.writeInt32LE(seed, 36); hdr.writeInt32LE(skip, 40);
  bufs.push(hdr, Buffer.from(Int32Array.from(a).buffer)); cnt++;
}
const head = Buffer.alloc(4); head.writeInt32LE(cnt, 0);
fs.writeFileSync(process.argv[2], Buffer.concat([head, ...bufs]));
console.log('cases', cnt);
