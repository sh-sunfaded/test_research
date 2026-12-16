'use strict';
// candlib.js — 1ケース（パターン×N×シード）で全候補の比較回数とメモリを測り、キャッシュする
const B = require('./boost'), S = require('./sorts'), L = require('./lib'), C = require('./patternsC'), P = require('./patterns');
const fs = require('fs'), path = require('path');
const genOf = name => { for (const s of [L.SETS.P19, L.SETS.A, L.SETS.B, L.SETS.OLDX, C.GROUP_C]) if (s[name]) return s[name]; throw new Error('no pattern ' + name); };
// 生成は lib.js の makeArray と同じシード規則（群C も同じ規則で作る）
const makeArray = (name, N, seed) => genOf(name)(N, P.mulberry32(seed * 1000003 + N));
const CAND_NAMES = Object.keys(B.CANDS);
function measureCase(name, N, seed) {
  const base = makeArray(name, N, seed), out = { insertion: [S.insertionComparisonsExact(base), 0, 0, 0, 0] };
  for (const cn of CAND_NAMES) { const c = B.newCounter(), a = base.slice(); B.CANDS[cn](a, c); out[cn] = [c.c, c.aux, c.auxTotal, c.allocs, c.depth]; }
  return out;
}
const caches = {};
function cacheFile(tag) { return path.join(__dirname, 'results', `cand_${tag}.json`); }
function load(tag) { if (!caches[tag]) { const f = cacheFile(tag); caches[tag] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {}; } return caches[tag]; }
function save(tag) { fs.writeFileSync(cacheFile(tag), JSON.stringify(caches[tag])); }
function get(tag, name, N, seed) { const c = load(tag), k = `${name}|${N}|${seed}`; if (!c[k]) c[k] = measureCase(name, N, seed); return c[k]; }
const cmpOf = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v[0]]));
const O4 = ['insertion', 'merge_td', 'quick', 'tim_lin'];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SETS = {
  design19: { names: Object.keys(L.SETS.P19), Ns: [200, 500, 1000, 2000, 5000, 20000, 100000], seeds: range(1, 30) },
  designA: { names: Object.keys(L.SETS.A), Ns: [1000, 5000, 20000], seeds: range(1, 10) },
  H1: { names: [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A)], Ns: [700, 3000, 10000, 50000], seeds: range(31, 60) },
  H2: { names: [...Object.keys(L.SETS.B), ...Object.keys(L.SETS.OLDX)], Ns: [700, 3000, 5000, 10000, 50000], seeds: range(1, 30) },
  H3a: { names: [...Object.keys(L.SETS.P19), ...Object.keys(L.SETS.A), ...Object.keys(L.SETS.B), ...Object.keys(L.SETS.OLDX)], Ns: [400, 1500, 7000, 30000], seeds: range(61, 75) },
  H3b: { names: Object.keys(C.GROUP_C), Ns: [400, 1500, 7000, 30000], seeds: range(1, 20) },
};
function casesOf(set) { const s = SETS[set], out = []; for (const N of s.Ns) for (const seed of s.seeds) for (const name of s.names) out.push([name, N, seed]); return out; }
module.exports = { makeArray, measureCase, get, load, save, cmpOf, O4, CAND_NAMES, SETS, casesOf, range };
// CLI: node candlib.js <set> <part> <parts>  → results/cand_<set>_<part>.json を作る（並列計算用）
if (require.main === module) {
  const [set, part, parts] = [process.argv[2], +(process.argv[3] || 0), +(process.argv[4] || 1)];
  const tag = `${set}_${part}`; const cs = casesOf(set).filter((_, i) => i % parts === part); const t = Date.now();
  for (const [nm, N, sd] of cs) get(tag, nm, N, sd);
  save(tag); console.log(set, part, cs.length, 'cases', ((Date.now() - t) / 1000).toFixed(0) + 's');
}
