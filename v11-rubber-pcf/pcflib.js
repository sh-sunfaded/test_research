'use strict';
// pcflib.js — PCF learned sort の比較回数・モデル演算回数・メモリを、v10 と同じケース（同じ配列）で数えてキャッシュする。
// 使い方: node pcflib.js <set> <part> <parts> → results/pcf_<set>_<part>.json
// 1ケースの値: [cmp, ops, aux, auxTotal, allocs, depth, fallbacks, fallbackElems]
const fs = require('fs'), path = require('path'), CL = require('./candlib'), B = require('./boost'), PC = require('./pcf');
const caches = {}, file = tag => path.join(__dirname, 'results', `pcf_${tag}.json`);
function measurePcf(name, N, seed, opts = {}) {
  const a = CL.makeArray(name, N, seed), c = B.newCounter(); c.ops = 0;
  PC.pcfSort(a, c, opts);
  for (let i = 1; i < a.length; i++) if (a[i] < a[i - 1]) throw new Error('unsorted ' + name);
  return [c.c, c.ops, c.aux, c.auxTotal, c.allocs, c.depth, c.fallbacks || 0, c.fallbackElems || 0];
}
function load(tag) { if (!caches[tag]) caches[tag] = fs.existsSync(file(tag)) ? JSON.parse(fs.readFileSync(file(tag))) : {}; return caches[tag]; }
function pcfRow(set, name, N, seed) {
  for (let p = 0; p < 4; p++) { const r = load(`${set}_${p}`)[`${name}|${N}|${seed}`]; if (r) return r; }
  return measurePcf(name, N, seed);
}
module.exports = { measurePcf, pcfRow, load };
if (require.main === module) {
  const [set, part, parts] = [process.argv[2], +(process.argv[3] || 0), +(process.argv[4] || 1)], tag = `${set}_${part}`, t = Date.now();
  const c = load(tag); const cs = CL.casesOf(set).filter((_, i) => i % parts === part);
  for (const [nm, N, sd] of cs) { const k = `${nm}|${N}|${sd}`; if (!c[k]) c[k] = measurePcf(nm, N, sd); }
  fs.writeFileSync(file(tag), JSON.stringify(c)); console.log(set, part, cs.length, 'cases', ((Date.now() - t) / 1000).toFixed(0) + 's');
}
