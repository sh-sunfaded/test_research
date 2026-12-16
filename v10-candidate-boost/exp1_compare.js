'use strict';
// 実験1: 強化版候補の比較回数（設計用データのみ）。O4 = 元の4種の最良、ALL = 全候補（挿入含む）の最良
const fs = require('fs'), CL = require('./candlib');
function loadSet(set, parts) { const o = {}; for (let p = 0; p < parts; p++) Object.assign(o, JSON.parse(fs.readFileSync(`${__dirname}/results/cand_${set}_${p}.json`))); return o; }
const data = { ...loadSet('design19', 4), ...loadSet('designA', 1) };
const keys = Object.keys(data), cands = ['insertion', ...CL.CAND_NAMES];
const SHOW = ['tim_lin', 'tim_bin', 'tim_lin_gal', 'tim_bin_gal', 'tim_bin_trim', 'tim_bin_gal_trim', 'tim_ada_gal_trim', 'tim_gb_gal_trim', 'tim_power', 'tim_power_ada', 'merge_td', 'merge_skip', 'merge_nat'];
const rows = keys.map(k => { const [name, N, seed] = k.split('|'); const c = CL.cmpOf(data[k]); return { name, N: +N, seed: +seed, c, o4: Math.min(...CL.O4.map(x => c[x])), all: Math.min(...cands.map(x => c[x])) }; });
function summary(rs) {
  const o4 = rs.reduce((p, r) => p + r.o4, 0), all = rs.reduce((p, r) => p + r.all, 0), out = {};
  for (const cn of cands) { const s = rs.reduce((p, r) => p + r.c[cn], 0); out[cn] = { vsO4: s / o4, vsALL: s / all, worstVsALL: Math.max(...rs.map(r => r.c[cn] / r.all)), wins: rs.filter(r => r.c[cn] === r.all).length }; }
  return { cases: rs.length, allOverO4: all / o4, cand: out };
}
const res = { all: summary(rows), byN: {}, byName: {} };
for (const N of [...new Set(rows.map(r => r.N))].sort((a, b) => a - b)) res.byN[N] = summary(rows.filter(r => r.N === N));
for (const nm of [...new Set(rows.map(r => r.name))]) res.byName[nm] = summary(rows.filter(r => r.name === nm));
fs.writeFileSync(__dirname + '/results/exp1_compare.json', JSON.stringify(res, null, 1));
const f = x => x.toFixed(3);
console.log('ALL design cases', res.all.cases, 'oracleALL/O4', f(res.all.allOverO4));
console.log('cand'.padEnd(22), 'vsO4  vsALL worstALL wins');
for (const cn of cands) { const x = res.all.cand[cn]; console.log(cn.padEnd(22), f(x.vsO4), f(x.vsALL), x.worstVsALL.toFixed(2).padStart(8), x.wins); }
console.log('\nby N (vsO4): ' + SHOW.join(' '));
for (const [N, s] of Object.entries(res.byN)) console.log(String(N).padStart(6), SHOW.map(c => f(s.cand[c].vsO4)).join(' '), ' ALL/O4', f(s.allOverO4));
console.log('\nby pattern: vsALL for tim_power_chk / tim_bin_gal_trim / merge_skip / merge_nat / insertion / quick ; best candidate(s)');
for (const [nm, s] of Object.entries(res.byName)) { const best = cands.filter(c => s.cand[c].vsALL === Math.min(...cands.map(x => s.cand[x].vsALL))); console.log(nm.padEnd(16), ['tim_power_ada', 'tim_ada_gal_trim', 'tim_bin_gal_trim', 'tim_lin_gal', 'merge_nat', 'insertion'].map(c => f(s.cand[c].vsALL)).join(' '), ' worst PA', s.cand.tim_power_ada.worstVsALL.toFixed(2), ' best:', best.join(',')); }
