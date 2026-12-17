# v4 起動ボトルネック識別 実行プロンプト (claude code 用)

このファイルをそのまま claude code に渡して実行する。
目的: v3 で判明した「Fluorite が kuraokami に負けている差はほぼ起動 0.112 秒に集中」の内訳を、`terminal-compare/protocol-v4.md` の決定表に沿って識別実測で確定する。

## 手順

1. **環境記録**: OS/KWin/CPU/GPU/モニタ/governor 実値を `results-v4/env-v4.txt` に記録 (v3 同様 powersave でもよいが必ず記録)。他アプリはそのままでよい (v3 と同条件にするため)。
2. **リポジトリ**: `/home/user/hikaku_terminal` の `hikaku_terminal` ブランチを最新に pull。
3. **バイナリ**: v3 と同じものを使う (Fluorite main HEAD の既存ビルド、kuraokami main HEAD)。**計測中に Fluorite repo を変更しない** (env 変更のみで切り分ける)。
4. **設定**: `XDG_CONFIG_HOME=/tmp/term-bench/config` に `config-v3/fluorite/alacritty.toml` と `config-v3/kuraokami/config` を配置 (v3 と同じ)。
5. **計測**: `bash terminal-compare/scripts-v4/bench_startup_v4.sh` を実行 (主マトリクス 100 回 + fc-cold/warm + strace + --version + bench + e2e)。
6. **集計**: `results-v4/startup-raw-v4.csv` から variant ごとの中央値/p90 を計算し、protocol-v4.md §2 の決定表に照らして H1〜H5 の存続/廃棄を判定する。strace ログは fontconfig/GL/Xcursor ファイルの open〜read の停滞を時系列で集計する。
7. **報告書**: `report-startup-v4.md` に、決定表・確定した H・**データから導く改善案 (protocol-v4.md §3 の決定木)**・逸脱一覧を書く。改善案は確定した H ごとに「案・期待効果 (測定値ベース)・トレードオフ・検収方法」まで書くこと。
8. **push**: `results-v4/` と報告書を `hikaku_terminal` ブランチに commit/push。

## 禁則

- 計測中の Fluorite repo 変更禁止 (バイナリは既存のものを使う)
- 生 CSV は単一書き込みのスクリプトの出力をそのまま使う (手編集禁止)
- 窓サイズ逸脱 (120x40/80x24 の実測値) は全行記録し、逸脱回は申告
