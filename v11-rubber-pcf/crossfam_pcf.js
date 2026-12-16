'use strict';
// crossfam_pcf.js — 仕様 B の cross-family 評価（その1: 学習済み CDF の持ち回し）。
// Zeighami & Shahabi (2024) の「学習時と試験時で分布がずれたとき」を、PCF の最上位モデルで見る。
// 族 X（P19, A, B, OLDX, C）の配列（シード 1〜5、族の全パターン）の値を混ぜて最上位の CDF を1つ学習し、
// 族 Y の配列（シード 101〜110）を、最上位だけその学習済みモデルで振り分けて整列する（下の段は通常どおりその場で学習）。
// 比べる相手は、同じ配列をその場で学習する通常の PCF。比 = 学習済み（比較+演算）/ その場学習（比較+演算）。
// 学習済みモデルは最小・最大の走査と標本取りをしないので、その分（約 1.5n 比較 + n^{3/4} 演算）は得になる。
// N = 5000, 20000。使い方: node crossfam_pcf.js → results/crossfam_pcf.json
const fs = require('fs'), path = require('path'), L = require('./lib'), C = require('./patternsC'), CL = require('./candlib'), B = require('./boost'), PC = require('./pcf'), P = require('./patterns');
const FAM = { P19: Object.keys(L.SETS.P19), A: Object.keys(L.SETS.A), B: Object.keys(L.SETS.B), OLDX: Object.keys(L.SETS.OLDX), C: Object.keys(C.GROUP_C) };
const out = { Ns: [5000, 20000], fams: Object.keys(FAM), ratio: {}, perPattern: {} };
for (const N of out.Ns) {
  const k = Math.floor(Math.pow(N, 0.75)), models = {};
  for (const [X, names] of Object.entries(FAM)) { // 学習: 族の各配列から k/|族|/5 点ずつ取って合計 k 点前後
    const rng = P.mulberry32(4711 + N), per = Math.max(1, Math.round(k / names.length / 5)), smp = [];
    for (const nm of names) for (let sd = 1; sd <= 5; sd++) { const a = CL.makeArray(nm, N, sd); for (let i = 0; i < per; i++) smp.push(a[Math.floor(rng() * N)]); }
    models[X] = PC.pretrain(smp, N);
  }
  for (const [Y, names] of Object.entries(FAM)) {
    const self = {}, pre = {}; for (const X of Object.keys(FAM)) pre[X] = 0; let selfSum = 0;
    for (const nm of names) {
      let sSelf = 0; const sPre = {}; for (const X of Object.keys(FAM)) sPre[X] = 0;
      for (let sd = 101; sd <= 110; sd++) {
        const base = CL.makeArray(nm, N, sd);
        const a = base.slice(), c = B.newCounter(); c.ops = 0; PC.pcfSort(a, c); sSelf += c.c + c.ops;
        for (const X of Object.keys(FAM)) { const b = base.slice(), d = B.newCounter(); d.ops = 0; PC.pcfSort(b, d, { model: models[X] }); for (let i = 1; i < N; i++) if (b[i] < b[i - 1]) throw new Error('unsorted'); sPre[X] += d.c + d.ops; }
      }
      selfSum += sSelf; for (const X of Object.keys(FAM)) pre[X] += sPre[X];
      out.perPattern[`${N}|${Y}|${nm}`] = Object.fromEntries(Object.keys(FAM).map(X => [X, +(sPre[X] / sSelf).toFixed(4)]));
    }
    out.ratio[`${N}|${Y}`] = Object.fromEntries(Object.keys(FAM).map(X => [X, +(pre[X] / selfSum).toFixed(4)]));
  }
}
fs.writeFileSync(path.join(__dirname, 'results', 'crossfam_pcf.json'), JSON.stringify(out, null, 1));
console.log('rows = 試験族 Y, cols = 学習族 X（学習済み / その場学習）');
for (const [k, v] of Object.entries(out.ratio)) console.log(k.padEnd(12), Object.entries(v).map(([X, r]) => X + '=' + r.toFixed(3)).join(' '));
const worst = Object.entries(out.perPattern).flatMap(([k, v]) => Object.entries(v).map(([X, r]) => [k, X, r])).sort((a, b) => b[2] - a[2]).slice(0, 12);
console.log('worst', JSON.stringify(worst));
