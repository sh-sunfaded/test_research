# v11-rubber-pcf

v11 実験 (仕様書: ブランチ `v11-spec-20261216` の `v11-spec-20261216.md`) の実装と生データ。
レポートはリポジトリのルートの `claude-duet-v11-rubber-pcf-20261217.md`。

Node.js v22 と gcc だけで動く (外部パッケージなし)。

## ファイル

### v10 から変更せずに持ってきたもの (ブランチ claude-duet-v10-candidate-boost-20261216、6ccc309)

`patterns.js` `newpatterns.js` `patternsC.js` `selector.js` `sorts.js` `measure.js` `lib.js` `v9.js` `boost.js` `candlib.js` `v10.js` `v10_1.js` `test_boost.js`、
`timing/plain.js` `timing/make_plain.js` `timing/sorts_c10.c` `timing/make_data10.js`、
`results/v10_rows/` (v10 の評価行 `eval10_*.json` と `exp5_memory_v10.json`)。

### v11 で追加したもの

| ファイル | 内容 |
|---|---|
| `pcf.js` | PCF learned sort (Sato & Matsui 2024 方式)。比較回数とモデル演算回数、補助メモリを数える |
| `pcflib.js` | v10 と同じケースで PCF を数えて `results/pcf_<set>_<part>.json` に保存 |
| `v11feat.js` | 設計データの判定特徴量と値の特徴量 → `results/v11feat_design.json` |
| `design11.js` | 設計データだけでの閾値の格子探索 → `results/design11_grid.json` |
| `v11.js` | v11 セレクタ (P11) |
| `eval11.js` / `summarize11.js` | 比較回数の評価 → `results/eval11_*.json`、`results/v11_summary.json` |
| `rrt.js` / `summarize_rrt.js` | 仕様 A の Rubber Ruler Test → `results/rrt_*.json`、`results/rrt_summary.json` |
| `loglog.js` | O(n log log n) の実測 → `results/loglog.json` |
| `crossfam_pcf.js` | cross-family (PCF モデルの持ち回し) → `results/crossfam_pcf.json` |
| `crossfam_sel.js` | cross-family (セレクタ閾値の持ち回し、事後分析) → `results/crossfam_sel.json`、`results/v11feat_all.json` |
| `exp5_memory11.js` | exp5 方式のメモリ集計 → `results/exp5_memory11.json` |
| `timing/sorts_c11.c` | C 版の候補 (v10 の C 実装 + PCF)。`gcc -O2 -o sorts_c11 sorts_c11.c -lm` |
| `timing/make_plain11.js` | 計数を外した Node 版 (`boost_plain.js`、`pcf_plain.js`) を生成 |
| `timing/select_plain.js` | 計数なしの v10_1 / v11 (判定から整列まで) |
| `timing/check_plain.js` | 計数なし版の選択が計数版と一致するか確認 (375 ケースで不一致 0) |
| `timing/node_time11.js` | Node の実時間計測 |
| `timing/run_timing11.sh` | データ生成 → C run1 → Node run1 → C run2 → Node run2 (`results/time_*.csv`) |
| `timing/analyze11.js` | 実時間の集計と順位の食い違い → `results/timing11_summary.json` |
| `timing/rss11.js` | Node の RSS 計測 → `results/rss11.json` |
| `v11_freeze_sha256.txt` | ホールドアウト評価の前に固定したソースと設計データ結果の SHA-256 |
| `v11_sha256_all.txt` | 最終的な全ファイルの SHA-256 (リポジトリのルートからの相対パス) |

`<set>` は `design19 designA H1 H2 H3a H3b`、`<part>` は 0〜3。

## 実行順

```
S="design19 designA H1 H2 H3a H3b"
for s in $S; do for p in 0 1 2 3; do node pcflib.js $s $p 4; done; done
node v11feat.js && node design11.js
for s in $S; do for p in 0 1 2 3; do node eval11.js $s $p; done; done && node summarize11.js
for s in $S; do for p in 0 1 2 3; do node rrt.js $s $p; done; done && node summarize_rrt.js
node loglog.js; node crossfam_pcf.js; node crossfam_sel.js; node exp5_memory11.js
cd timing && ./run_timing11.sh && node analyze11.js && node rss11.js
```

確認:

```
cd v11-rubber-pcf && grep -v '^#' v11_freeze_sha256.txt | sha256sum -c -   # 凍結時のファイル (変更なし)
cd .. && sha256sum -c v11-rubber-pcf/v11_sha256_all.txt                     # 最終の全ファイル
```

## 注意

- 実時間とメモリはクラウド環境 (Intel Xeon 2.30GHz、4 コア) で測った値。
- C の v10_1 / v11 の時間は選ばれた候補の時間で、判定の時間を含まない。Node は判定込み。
- `timing/sorts_c11.c` の先頭コメントに `[algo,...]` とあるが、候補の絞り込みは実装していない。
- 分岐予測ミスは測っていない (性能カウンタが使えない環境)。
