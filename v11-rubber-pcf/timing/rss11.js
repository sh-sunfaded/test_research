// RSS 計測 (Node): 子プロセスごとに 1 アルゴリズムを 1 回実行し process.resourceUsage().maxRSS を記録する。
// 使い方: node rss11.js            (親: 全組み合わせを実行して ../results/rss11.json を書く)
//         node rss11.js child algo pattern N   (子: 1 回実行して JSON を 1 行出力)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
function gen(pattern, n, seed) {
  let s = seed >>> 0; const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = new Array(n);
  if (pattern === 'random') { for (let i = 0; i < n; i++) a[i] = i; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } }
  else if (pattern === 'sorted') { for (let i = 0; i < n; i++) a[i] = i; }
  else if (pattern === 'few') { for (let i = 0; i < n; i++) a[i] = Math.floor(r() * 16); }
  return a;
}
if (process.argv[2] === 'child') {
  const [, , , algo, pattern, nStr] = process.argv; const n = +nStr;
  const a = gen(pattern, n, 12345);
  const before = process.resourceUsage().maxRSS;
  if (algo === 'tstar') require('./select_plain.js').tstar(a);
  else if (algo === 'pcf') require('./pcf_plain.js').pcfSort(a, require('./boost_plain.js').newCounter());
  else if (algo === 'v10_1') require('./select_plain.js').v10_1(a, 1);
  else if (algo === 'v11') require('./select_plain.js').v11(a, 1);
  else if (algo === 'quick') require('./plain.js').quickSort(a);
  else if (algo !== 'none') throw new Error('unknown algo ' + algo);
  if (algo !== 'none') for (let i = 1; i < n; i++) if (a[i - 1] > a[i]) throw new Error('not sorted');
  console.log(JSON.stringify({ algo, pattern, n, maxRSSkB_beforeSort: before, maxRSSkB: process.resourceUsage().maxRSS }));
} else {
  const out = [];
  for (const n of [100000, 1000000]) for (const pattern of ['random', 'sorted', 'few']) for (const algo of ['none', 'tstar', 'quick', 'pcf', 'v10_1', 'v11']) for (let rep = 0; rep < 3; rep++) {
    const line = execFileSync(process.execPath, [__filename, 'child', algo, pattern, String(n)], { encoding: 'utf8' }).trim();
    out.push(JSON.parse(line));
  }
  fs.writeFileSync(path.join(__dirname, '../results/rss11.json'), JSON.stringify(out, null, 1));
  const agg = {}; for (const o of out) { const k = o.n + '|' + o.pattern + '|' + o.algo; (agg[k] = agg[k] || []).push(o.maxRSSkB - o.maxRSSkB_beforeSort); }
  for (const [k, v] of Object.entries(agg)) console.log(k, 'median extra kB', v.sort((x, y) => x - y)[1]);
}
