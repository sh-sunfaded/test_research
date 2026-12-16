'use strict';
// 実験5: メモリ。補助配列のピーク要素数（同時に確保している量の最大）、確保回数、確保した要素数の合計、再帰深さ。
// ソートの変種: マージ（n 要素を1回 / n/2 を1回 / マージごと）、Timsort風（線形挿入・galloping なし ＝ 本実験の基準、二分挿入、二分挿入＋galloping）
// 数えているのは論理的な要素数（4バイト整数なら ×4 バイト）。プロセスの RSS は測っていない。
const L = require('./lib'), S = require('./sorts'), fs = require('fs');
const VARIANTS = {
  insertion: (a, c) => S.insertionSort(a, c),
  quick: (a, c) => S.quickSort(a, c),
  merge_full: (a, c) => S.mergeSort(a, c, { buffer: 'full' }),
  merge_half: (a, c) => S.mergeSort(a, c, { buffer: 'half' }),
  merge_per: (a, c) => S.mergeSort(a, c, { buffer: 'per' }),
  tim_linear: (a, c) => S.timSort(a, c, { linearInsertion: true }),
  tim_binary: (a, c) => S.timSort(a, c),
  tim_gallop: (a, c) => S.timSort(a, c, { gallop: true }),
};
const names = [...Object.keys(L.P19), ...Object.keys(L.SETS.A)], out = {};
for (const N of [1000, 5000, 100000]) {
  out[N] = {};
  for (const name of names) {
    const a = L.makeArray(name, N, 1); out[N][name] = {};
    for (const [vn, f] of Object.entries(VARIANTS)) {
      if (vn === 'insertion' && N > 5000) continue; // 挿入は補助配列 0・再帰なしで自明
      const c = S.newCounter(); f(a.slice(), c);
      out[N][name][vn] = { cmp: c.c, peakAux: c.aux, allocs: c.allocs, auxTotal: c.auxTotal, depth: c.depth };
    }
  }
  // 要約: 変種ごとに、パターン間の min / 中央値 / max
  const summ = {};
  for (const vn of Object.keys(VARIANTS)) {
    const vals = names.map(nm => out[N][nm][vn]).filter(Boolean); if (!vals.length) continue;
    const st = k => { const xs = vals.map(v => v[k]).sort((x, y) => x - y); return [xs[0], xs[xs.length >> 1], xs[xs.length - 1]]; };
    summ[vn] = { peakAux: st('peakAux'), allocs: st('allocs'), auxTotal: st('auxTotal'), depth: st('depth'), cmp: st('cmp') };
    console.log(`N=${N} ${vn.padEnd(11)} peakAux ${st('peakAux').join('/')}  allocs ${st('allocs').join('/')}  auxTotal ${st('auxTotal').join('/')}  depth ${st('depth').join('/')}`);
  }
  out[N]._summary = summ;
}
fs.writeFileSync(__dirname + '/results/exp5_memory.json', JSON.stringify(out, null, 1));
