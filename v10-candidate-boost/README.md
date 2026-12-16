# v10-candidate-boost — 実験コードと生データ

レポート本体はリポジトリ直下の `claude-duet-v10-candidate-boost-20261216.md`。
土台は `claude-duet-v8-deep-verify-20261215`（1414e9a）の `v8-deep-verify/`。次のファイルはそこから変更せずに複製した:
`patterns.js` `newpatterns.js` `selector.js` `sorts.js` `measure.js` `lib.js` `v9.js` `eval9.js` `timing/plain.js`。

## 動かし方（Node 22 以上、gcc。追加パッケージは不要）

```sh
cd v10-candidate-boost
node test_boost.js                      # 正しさ（整列・安定・前回実装との比較回数一致）

# 1. 候補ごとの比較回数（results/cand_<set>_<part>.json にキャッシュ）
node candlib.js design19 0 4 & node candlib.js design19 1 4 & node candlib.js design19 2 4 & node candlib.js design19 3 4 & wait
node candlib.js designA 0 1
sh run_holdout_cands.sh                 # H1/H2/H3a/H3b（凍結前はこれを集計していない）
node exp1_compare.js                    # → results/exp1_compare.json（実験1）

# 2. v10 の設計用の判定指標（シミュレーション用キャッシュ）
node v10feat.js design19 0 2 & node v10feat.js design19 1 2 & wait
node v10feat.js designA 0 1

# 3. v10 の凍結確認と評価
sha256sum -c results/split_sha256.txt
sh run_eval10.sh                        # → results/eval10_<set>_<part>.json（常に T*、v9、v10）
for s in design19 designA H1 H2 H3a H3b; do for p in 0 1 2 3; do node eval10_1.js $s $p; done; done  # v10.1 の列を追加
node summarize10.js                     # → results/exp2_holdout_summary.json

# 4. メモリ
node exp5_memory.js                     # → results/exp5_memory.json

# 5. 実時間（int32、C と Node）
sh timing/run_timing.sh                 # C 2回と Node 1回。3回目の C はレポートのために追加で1回走らせた:
/tmp/sorts_c10 /tmp/td10.bin 50 > results/time_c_run3.csv
node timing/analyze10.js                # → results/exp4_timing_summary.json

# 6. 実時間（重い比較: 40文字の共通接頭辞つき文字列、Node）
node timing/node_time_str.js 2000 1,2,3 > results/time_node_str_N2000.csv
node timing/node_time_str.js 20000 1 > results/time_node_str_N20000.csv
node timing/node_time_str.js 20000 2,3 > results/time_node_str_N20000_s23.csv
node timing/node_time_str.js 100000 1 > results/time_node_str_N100000.csv
node timing/analyze_str.js              # → results/exp4b_heavy_compare_summary.json
```

（6. の目標時間は引数4で指定でき、省略時は 30ms。レポートの計測で使った値は記録し忘れたため、上の再現手順は省略時の値。）

## ファイル

| ファイル | 内容 |
|---|---|
| `boost.js` | 強化版候補（Timsort の各変種、適応マージ、自然マージ、切替つきクイック、予算つき挿入）と計数 |
| `patternsC.js` | 新しい未使用パターン群C（16種） |
| `SPLIT-v10.md` | 設計用と検証用の分け方（設計前に固定） |
| `candlib.js` | データ生成・全候補の計測・キャッシュ・データ集合の定義 |
| `v10feat.js` | 判定指標のキャッシュ（閾値探索用） |
| `v10.js` | v10（凍結版。実装の誤りを含む。レポート3.2） |
| `v10_1.js` | v10.1（誤りだけ直した版、検証結果を見た後の修正） |
| `eval10.js` / `eval10_1.js` / `summarize10.js` | 検証用データでの評価と集計 |
| `exp1_compare.js` / `exp5_memory.js` | 実験1（候補比較）、実験5（メモリ） |
| `timing/sorts_c10.c` | C 実装（実時間用、N/2 の領域を1回だけ確保） |
| `timing/make_data10.js` / `node_time10.js` / `node_time_str.js` | 実時間用データ生成と Node の計測 |
| `timing/make_plain.js` → `boost_plain.js` | 計数を外した Node 用の候補（`guardedInsertion` は壊れるので使っていない） |
| `results/v10_freeze_sha256.txt` | 凍結時の SHA-256 |

## データの大きさ

`results/` 全体で約 16MB。候補ごとの比較回数とケースごとの評価をそのまま残した（再計算は 1. と 3. で数分〜十数分）。
