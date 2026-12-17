# v3 ベンチマーク実行プロンプト (claude code 用)

このファイルをそのまま claude code に渡して実行する。
Fluorite (main HEAD) と kuraokami (main HEAD) の2端末を、v2 の検収で積み残した点をすべて解消した v3 プロトコル (`terminal-compare/protocol-v3.md`) で計測し、結果を `test_research` の `hikaku_terminal` ブランチ `terminal-compare/` に `results-v3/` と `report-terminal-compare-v3.md` として push する。

## 手順

1. **環境記録**: 機体情報 (OS 版、KWin 版、CPU、GPU、モニタ出力先とリフレッシュレート) を記録し、CPU governor を performance に固定して実値を記録。他アプリは停止。
2. **リポジトリ取得**: `/home/user/hikaku_terminal` に `sh-sunfaded/test_research` を clone し、`hikaku_terminal` ブランチを最新にする。
3. **ペイロード**: `terminal-compare/scripts/gen_payloads.py` を実行し、生成物を `/home/user/term-compare/payloads/` に配置。MD5 を記録。
4. **Fluorite 最新版ビルド**: `/home/user/term-compare/fluorite` に `sh-sunfaded/Fluorite` を clone し `main` を pull。`sbt shutdown` 後に `nix develop -c sbt nativeLink`。バイナリは `target/out/native0.5/scala-3.9.0/fluorite/fluorite-out`。commit と sha256 を記録。
5. **kuraokami 最新版ビルド**: `/home/user/term-compare/kuraokami` に `TatsuyaM2667/kuraokami` を clone し `main` を pull。依存 (Odin dev-2026-08 以降、Zig、SDL3、freetype、fontconfig) を確認して `./build.sh`。commit と sha256 を記録。
6. **設定配置**: `XDG_CONFIG_HOME=/tmp/term-bench/config` に `config-v3/fluorite/alacritty.toml` と `config-v3/kuraokami/config` を配置 (kuraokami は `window-columns = 120` / `window-rows = 40` で起動時から 120x40)。
7. **計測**:
   - `bash terminal-compare/scripts-v3/bench_wall_v3.sh` (4ペイロード+起動、2端末×20回、ローテーション) → `results-v3/phase2-raw-v3.csv`
   - `bash terminal-compare/scripts-v3/bench_resources_v3.sh` (idle 60s ticks、16MiB 後の RSS を 60s/300s まで)
   - `--version` を各端末 20 回、p50/p90/max を記録
8. **検収**: 全回 rc=0、全回 CSI 18t 応答が 120x40 (`window_cols`/`window_rows` 列)、生 CSV と報告書中央値の照合 (±0.001 秒)、逸脱は全件申告して再実行。
9. **報告書**: `report-terminal-compare-v3.md` に中央値表・順位・セルあたり正規化参考列・RSS 伸び率・idle・`--version`・逸脱一覧・環境表を載せる。Fluorite の RSS には Boehm 初期ヒープ 128MiB 含む註記を必ず入れる。起動差し引きは禁止 (生 wall のみ)。
10. **push**: `results-v3/` と報告書を `hikaku_terminal` ブランチに commit/push。

## 禁則

- 計測中に Fluorite repo への commit/push・変更は禁止
- 窓寸法は両端末 120x40 固定。逸脱回は参考値分離ではなく再実行
- ペイロード生成スクリプトは変更禁止 (MD5 で同一性確認)
