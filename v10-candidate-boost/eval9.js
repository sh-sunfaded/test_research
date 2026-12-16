'use strict';
// v8 / v9 / 基準（常にマージ、常に Timsort風、参考: 二分挿入＋ギャロップの Timsort）の評価器。
// v9 が挿入を選んだときは予算つき挿入を実際に走らせて比較回数を数える（結果はキャッシュ）。
const L = require('./lib'), S = require('./sorts'), V9 = require('./v9'), fs = require('fs'), path = require('path');
const GC = path.join(__dirname, 'results', 'cache_guard.json'); let gc = fs.existsSync(GC) ? JSON.parse(fs.readFileSync(GC)) : {};
function guardCost(name, N, seed, g, h) {
  const key = `${name}|${N}|${seed}|${g}|${h}`;
  if (gc[key] === undefined) { const a = L.makeArray(name, N, seed), c = S.newCounter(); S.guardedInsertionSort(a, c, g, h); gc[key] = c.c; }
  return gc[key];
}
const GAL = path.join(__dirname, 'results', 'cache_gallop.json'); let gal = fs.existsSync(GAL) ? JSON.parse(fs.readFileSync(GAL)) : {};
function gallopCost(name, N, seed) {
  const key = `${name}|${N}|${seed}`;
  if (gal[key] === undefined) { const a = L.makeArray(name, N, seed), c = S.newCounter(); S.timSort(a, c, { gallop: true }); gal[key] = c.c; }
  return gal[key];
}
function save() { fs.writeFileSync(GC, JSON.stringify(gc)); fs.writeFileSync(GAL, JSON.stringify(gal)); L.saveCache(); }
// which: 'v8' | 'v9'; over: v9 PARAMS の上書き（設計時の探索用）
function rowsFor(cases, which, over = {}, withGallop = false) {
  const rows = [];
  for (const [name, N, seed] of cases) {
    const res = L.caseRes(name, N, seed), b = L.bestOf(res), a = L.makeArray(name, N, seed);
    let pick, chosen, jc;
    if (which === 'v8') { const j = L.judge(a, { costMethod: 'shared', lazyWinv: true }, 4241 + seed); pick = j.pick; chosen = res[pick]; jc = j.cost; }
    else {
      const p = Object.assign({}, V9.PARAMS, over), j = L.judge(a, V9.judgeCfg(N, over), 4241 + seed);
      pick = j.pick; jc = j.cost; chosen = pick === 'insertion' ? guardCost(name, N, seed, p.g, p.h) : res[pick];
    }
    const r = { name, N, seed, pick, chosen, best: b.min, winners: b.winners, hit: chosen <= b.min, judge: jc, merge: res.merge, timsort: res.timsort };
    if (withGallop) r.gallop = gallopCost(name, N, seed);
    rows.push(r);
  }
  return rows;
}
function summ(rows) {
  const s = k => rows.reduce((p, r) => p + r[k], 0), out = { cases: rows.length, hitRate: rows.filter(r => r.hit).length / rows.length, ratio: s('chosen') / s('best'), ratioJ: (s('chosen') + s('judge')) / s('best'), merge: s('merge') / s('best'), tim: s('timsort') / s('best'), worst: Math.max(...rows.map(r => r.chosen / r.best)), judgePerCase: s('judge') / rows.length };
  if (rows[0] && rows[0].gallop !== undefined) out.gallop = s('gallop') / s('best');
  return out;
}
module.exports = { rowsFor, summ, save, guardCost, gallopCost };
