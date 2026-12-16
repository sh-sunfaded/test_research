'use strict';
// v10feat.js — v10 の設計・評価用に、各ケースで判定器の指標と判定コスト、予算つき挿入（打ち切り後は強化版 Timsort）の比較回数を求めてキャッシュする。
// 判定は lib.js の judge（v9 と同じ標本・局所プローブ・コスト計算 'shared'）を使い、判定の大きさ（per, m）を変えて何通りか記録する。
const L = require('./lib'), S = require('./sorts'), B = require('./boost'), CL = require('./candlib'), V9 = require('./v9');
const fs = require('fs'), path = require('path');
const T_STAR = 'tim_ada_gal_trim';
// 判定の大きさの候補: v9（per=clamp(N/100,20,80), m=N<5000?8:16）と、それより小さいもの
const SIZES = {
  v9: n => ({ per: Math.min(80, Math.max(20, Math.floor(n / 100))), m: n < 5000 ? 8 : 16 }),
  half: n => ({ per: Math.min(40, Math.max(10, Math.floor(n / 200))), m: 8 }),
  tiny: n => ({ per: Math.min(20, Math.max(8, Math.floor(n / 400))), m: 4 }),
};
function featOf(name, N, seed) {
  const a = CL.makeArray(name, N, seed), out = {};
  for (const [sz, f] of Object.entries(SIZES)) {
    const { per, m } = f(N);
    const j = L.judge(a, { per, m, w: 8, norm: true, lazyWinv: true, costMethod: 'shared', rule: 'v9' }, 4241 + seed);
    const winv = j.pr.getWinv(); // 指標として常に記録（コストは使うときだけ足す: winvCost）
    out[sz] = { s: j.mt.s, invRatio: j.mt.invRatio, avgRun: j.mt.avgRun, maxRun: j.mt.maxRun, descRatio: j.mt.descRatio, cross: j.mt.crossInvRatio,
      turn: j.pr.turn, descLoc: j.pr.descLoc, winv, sampleCost: j.sampleCost, probeBase: j.pr.baseCost, winvCost: j.pr.cost - j.pr.baseCost, v9pick: j.pick };
  }
  return out;
}
function guardedCost(name, N, seed, g = 4, h = 64) {
  const a = CL.makeArray(name, N, seed), c = B.newCounter();
  const r = B.guardedInsertion(a, c, g, h, (x, cc) => B.CANDS[T_STAR](x, cc));
  return [c.c, r.aborted ? 1 : 0];
}
const caches = {};
const file = tag => path.join(__dirname, 'results', `feat_${tag}.json`);
function load(tag) { if (!caches[tag]) caches[tag] = fs.existsSync(file(tag)) ? JSON.parse(fs.readFileSync(file(tag))) : {}; return caches[tag]; }
function save(tag) { fs.writeFileSync(file(tag), JSON.stringify(caches[tag])); }
function get(tag, name, N, seed) {
  const c = load(tag), k = `${name}|${N}|${seed}`;
  if (!c[k]) { c[k] = featOf(name, N, seed); c[k].guard = guardedCost(name, N, seed); }
  return c[k];
}
module.exports = { get, load, save, SIZES, T_STAR, featOf, guardedCost };
if (require.main === module) {
  const [set, part, parts] = [process.argv[2], +(process.argv[3] || 0), +(process.argv[4] || 1)];
  const tag = `${set}_${part}`, cs = CL.casesOf(set).filter((_, i) => i % parts === part), t = Date.now();
  for (const [nm, N, sd] of cs) get(tag, nm, N, sd);
  save(tag); console.log(set, part, cs.length, 'cases', ((Date.now() - t) / 1000).toFixed(0) + 's');
}
