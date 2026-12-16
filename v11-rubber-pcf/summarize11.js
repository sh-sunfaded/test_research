'use strict';
// summarize11.js — eval11 の行から、設計用データと各ホールドアウトの集計を作る → results/v11_summary.json
const fs = require('fs'), path = require('path'), E = require('./eval11');
const groups = { design: ['design19', 'designA'], H1: ['H1'], H2: ['H2'], H3a: ['H3a'], H3b: ['H3b'] };
const out = {}; for (const [g, sets] of Object.entries(groups)) out[g] = E.summ(E.loadRows(sets));
fs.writeFileSync(path.join(__dirname, 'results', 'v11_summary.json'), JSON.stringify(out, null, 1));
for (const [g, o] of Object.entries(out)) { console.log('==', g, o.cases, JSON.stringify(o.picks)); for (const k of ['alwaysT', 'v10_1', 'v11', 'oracleTorPCF']) { const m = o[k]; console.log(k.padEnd(13), ['vsO4', 'vsO4J', 'vsO3J', 'vsALLJ', 'vsALLpJ', 'worstO4J', 'hitO4', 'judgePerCase'].map(x => x + '=' + m[x].toFixed(4)).join(' ')); } }
