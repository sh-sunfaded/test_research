'use strict';
// make_data.js — 実時間計測に使う配列を書き出す（JS と C で同じ入力を使うため）
// 形式: int32 件数, 各件 {name char[32], N int32, seed int32, skipIns int32, data int32[N]}
// 挿入ソートは比較回数が最良の 30 倍を超えるケースでは時間がかかりすぎるので測らない（skipIns=1）
const L = require('../lib'), fs = require('fs');
const Ns = (process.argv[3] || '1000,5000,100000').split(',').map(Number), seeds = [1, 2, 3];
const names = [...Object.keys(L.P19), ...Object.keys(L.SETS.A)];
const bufs = []; let cnt = 0;
for (const N of Ns) for (const seed of seeds) for (const name of names) {
  const a = L.makeArray(name, N, seed), res = L.caseRes(name, N, seed), b = L.bestOf(res);
  const skip = res.insertion > 30 * b.min ? 1 : 0;
  const hdr = Buffer.alloc(44); hdr.write(name, 0, 32); hdr.writeInt32LE(N, 32); hdr.writeInt32LE(seed, 36); hdr.writeInt32LE(skip, 40);
  bufs.push(hdr, Buffer.from(Int32Array.from(a).buffer)); cnt++;
}
const head = Buffer.alloc(4); head.writeInt32LE(cnt, 0);
fs.writeFileSync(process.argv[2], Buffer.concat([head, ...bufs])); L.saveCache();
console.log('cases', cnt);
