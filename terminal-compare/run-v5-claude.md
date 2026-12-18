# v5 ベンチマーク実行プロンプト (claude code 用)

このファイルをそのまま claude code に渡して実行する。
Fluorite (main HEAD、M23/M24 SIMD入り) と kuraokami (main HEAD) を protocol-v5.md で計測し、結果を test_research の hikaku_terminal ブランチ terminal-compare/ に results-v5/ と report-terminal-compare-v5.md として push する。

## 手順

1. **環境記録**: OS/KWin/CPU/GPU/モニタ出力先 (kscreen-doctor -o) を results-v5/env-v5.txt に記録。governor を performance に固定 (`sudo cpupower frequency-set -g performance`、実値を記録。不可なら逸脱申告)。他アプリは停止。
2. **リポジトリ取得**: /home/user/hikaku_terminal を hikaku_terminal 最新に pull。
3. **ペイロード再生成**: terminal-compare/scripts/gen_payloads.py を実行し /home/user/term-compare/payloads/ に配置。MD5 が v3 の期待値 (protocol-v5.md 記載) と一致することを確認。
4. **Fluorite ビルド**: /home/user/term-compare/fluorite を main 最新 (現時点 97924439) に pull。nix があれば `nix develop -c sbt nativeLink`、無ければシステム sbt で `sbt nativeLink` (逸脱申告)。バイナリは `find target/out -type f -name fluorite-out -perm -111 | grep -v selftest` で特定し、scripts-v5/launch_v5.sh の FL 行と一致させる (違っていたら書き換えて逸脱申告)。commit と sha256 を meta-v5.txt に記録。--version が「fluorite 0.1.2 (requires AVX2+FMA)」であることを確認 (cpuid 検査で exit 2 なら即報告)。
5. **kuraokami ビルド**: v3 と同じく /home/user/term-compare/kuraokami の main を ./build.sh。commit と sha256 を記録。
6. **設定配置**: XDG_CONFIG_HOME=/tmp/term-bench/config に config-v3/fluorite/alacritty.toml と config-v3/kuraokami/config を配置。
7. **計測**:
   - `bash terminal-compare/scripts-v5/bench_wall_v5.sh` → results-v5/phase2-raw-v5.csv (4ペイロード+起動、2端末x各20回、ローテーション)
   - `bash terminal-compare/scripts-v5/bench_resources_v5.sh` → results-v5/phase3/ (idle 60s、16MiB 後 RSS を 300s まで)
   - --version を各端末 20 回 → results-v5/version-v5.csv (p50/p90/max)
8. **検収**: 全回 rc=0、全回 CSI 18t 応答 120x40、生 CSV と報告書中央値の照合 (±0.001 秒)、v3 (results-v3/phase2-raw-v3.csv) との中央値差分を計算、逸脱は全件申告して再実行。
9. **報告書**: report-terminal-compare-v5.md に v5 中央値表 + v3 との delta (秒と比率) + 順位 + RSS 伸び率 + idle + --version + 逸脱一覧 + 環境表。Fluorite の RSS に Boehm 初期ヒープ 128MiB 含む註記を必ず入れる。起動差し引きは禁止 (生 wall のみ)。
10. **push**: results-v5/ と報告書を hikaku_terminal ブランチに commit/push。

## 禁則

- 計測中に Fluorite repo への commit/push・変更は禁止
- results-v3/ の上書き禁止 (v5 は results-v5/ へ)
- ペイロード生成スクリプトは変更禁止 (MD5 で同一性確認)
- 窓寸法逸脱回は再実行 (参考値分離はしない)
