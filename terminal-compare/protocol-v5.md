# 端末比較 v5 プロトコル (Fluorite M24入り vs kuraokami、v3 の再計測)

v3 (2026-12-17) と同一プロトコルで、Fluorite を M23/M24 (SIMD + AVX2 必須化) 入りの main HEAD に更新して再計測する。目的は M24 の実機効果の切り分け (v3 との中央値差分)。

## v3 からの変更点

1. **Fluorite を main HEAD 最新に**: 現時点で 97924439 (M24 merge 済み + test commit)。AVX2+FMA がバイナリ全体の必須要件になったため起動時 cpuid 検査が走る (Ryzen 5 5600X は AVX2+FMA 対応なので通過する想定。非対応なら exit 2 で即逸脱申告)。--version は「fluorite 0.1.2 (requires AVX2+FMA)」のはず
2. **governor を performance に固定**: v3 は powersave のまま未達の逸脱あり。今回は冒頭で `cpupower frequency-set -g performance` (root) を実行し実値を meta に記録。取れない場合は逸脱申告
3. **モニタ出力先を記録**: v2 検収指摘どおり、kscreen-doctor -o を env に記録し、可能なら計測中は出力先を DP-1 (100Hz) に固定
4. **成果物は results-v5/ と report-terminal-compare-v5.md**: v3 の results-v3/ は上書き禁止。報告書には v3 との中央値差分 (ペイロードごとの delta 秒と比率) を明記
5. **ペイロードは再生成して MD5 照合**: scripts/gen_payloads.py (変更禁止) で再生成し、v3 と一致することを確認 (期待値: 01=6b61b9f58a807abbd36f8aa1905f1f95, 02=651360bfa7956b8fe2a84b230d391042, 03=add87b3c0eaaf1c3e13ad701c2101af2, 04=bb42746d0631b3d1662426ddc62d00bb)

## v3 から変更しない点 (固定)

- 対象2端末 (fluorite / kuraokami) ともに main HEAD、窓は起動時 120x40 (config-v3 をそのまま使用: fluorite は alacritty 互換 toml、kuraokami は window-columns=120 / window-rows=40)
- 4 ペイロード + 起動のみを各 20 回、ローテーション、生 wall (起動込み) のみで判定、起動差し引き禁止
- 全回 CSI 18t で 120x40 を実測 (window_cols/window_rows 列)、逸脱回は再実行
- 単一書き込み CSV (tmp-rows に個別行を書き最後に cat)
- RSS/idle (phase3): idle 60 秒の tick 差、16MiB 後の VmHWM と 60s/300s 時点の RSS。Fluorite の RSS には Boehm 初期ヒープ 128MiB を含む註記を必ず入れる
- --version を各端末 20 回、p50/p90/max を version-v5.csv に記録
- 検収: 生 CSV と報告書中央値が ±0.001 秒以内、rc!=0 は再実行、逸脱は全件申告、計測中の Fluorite repo への変更は禁止、IME は対象外

## 成果物

- terminal-compare/results-v5/ (phase2-raw-v5.csv, sizelogs/, meta-v5.txt, env-v5.txt, phase3/, version-v5.csv)
- terminal-compare/report-terminal-compare-v5.md (中央値表、v3 との差分、順位、RSS 伸び率、idle、逸脱一覧、環境表)
- terminal-compare/scripts-v5/ (scripts-v3 を results-v5 用に改変したもの)
- terminal-compare/protocol-v5.md / run-v5-claude.md (このファイル群)
