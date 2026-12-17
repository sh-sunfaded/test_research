# 端末比較 v3 プロトコル (Fluorite vs kuraokami 直接対決)

v2 の検収で積み残した点を解消し、Fluorite と kuraokami の2端末だけを額面通り比較するための手順書。

## v2 からの変更点

1. **kuraokami の窓を起動時から 120x40 にする**: 2026-12-16 のコミットで `window-columns` / `window-rows` が追加されたため、KWin スクリプトによる手動リサイズを廃止する (v2 ではリサイズ待ちで約 +0.30 秒のアーティファクトがあった)。設定は `~/.config/kuraokami/config` に `window-columns = 120` / `window-rows = 40`。
2. **生 CSV の単一書き込み化**: v2 の生 CSV に書き込み競合による行分断 (~13 行) があったため、各計測行を個別の tmp ファイルに書き、最後に 1 プロセスで `cat` して連結する。
3. **対象を2端末に絞る**: fluorite / kuraokami のみ。回転は 2 位置。

## 0. 固定条件

- 対象バイナリ: **両端末とも main HEAD の最新版** (v3.1 で変更。当初は Fluorite を tag v0.1.0 = c5ffc07 に固定していたが、ユーザー指示「どちらも最新版で」により変更)。Fluorite は main を `nix develop -c sbt nativeLink` でビルド、kuraokami は main を `./build.sh` でビルドし、両方の commit とバイナリの sha256 を `results-v3/meta-v3.txt` に記録
- 機体: v2 と同一のデスクトップ機 (Fedora 45 KDE, Wayland, KWin 6.8.4, Ryzen 5 5600X, RX 5500 系)、他アプリ停止、`XDG_CONFIG_HOME=/tmp/term-bench/config` で隔離
- CPU governor: performance 固定。実値を meta に記録
- フォント: 全端末で JetBrainsMono Nerd Font Mono 12pt (kuraokami は既定、Fluorite は設定で明示)
- ペイロード: `scripts/gen_payloads.py` (v1 のもの、変更禁止) で 4 種 16MiB、MD5 を meta に記録
- モニタ出力とリフレッシュレートを meta に記録
- 実行者: claude code に `run-v3-claude.md` を渡して自動実行させる

## 1. 窓寸法 120x40 の統一と実測

- 起動時に両端末とも 120x40 セルで開く (Fluorite: alacritty 互換設定の `--config-file`、kuraokami: `window-columns` / `window-rows`)
- 各回の計測コマンド先頭で CSI 18 t を送出し、応答を sizelogs と生 CSV の `window_cols` / `window_rows` 列に記録 (応答なしは `stty size`、`size_src` 列で区別)
- 120x40 から逸脱した回は申告して再実行。本戦は「全回 120x40」の生 wall で判定

## 2. ワークロードと計測

- 4 ペイロード (01-ascii-lf / 02-sgr-jp / 03-fullscreen-scroll / 04-sgr-dense-sync) + 起動のみ (`-e` で payload 無し) を各 20 回。端末順序はラウンドごとに交互ローテーション
- 中央値は生 wall (起動込み)。起動差し引きは禁止 (v2 検収で解釈不可と確定済み)
- 別途 `--version` を各 20 回実行し p50/p90/max を記録
- `scripts-v3/bench_wall_v3.sh` が `results-v3/phase2-raw-v3.csv` を出力する

## 3. RSS と idle

- `scripts-v3/bench_resources_v3.sh` で端末ごとに: (a) idle 60 秒の CPU tick 差 (1 秒刻み), (b) 16MiB cat 中の VmHWM と終了後 60 秒 / 300 秒時点の RSS
- Fluorite の RSS には Boehm 初期ヒープ 128MiB が含まれる旨を報告書に必ず註記。絶対値ではなく伸び率で評価
- 「無操作 30 秒でカーソル点滅が停止するか」を観察記録 (kuraokami は停止、Fluorite は現行では継続の想定)

## 4. 検収基準

- 生 CSV と報告書の中央値が一致すること (±0.001 秒以内)
- `rc != 0` の回は再実行、逸脱は全件申告
- 計測中の Fluorite repo への commit/push は禁止
- IME は今回対象外 (v2 で fcitx5 が KWin に登録できず未検証の場合は保留のまま)

## 5. 成果物

- `report-terminal-compare-v3.md`
- `results-v3/` (phase2-raw-v3.csv, sizelogs/, meta-v3.txt, phase3/)
- `run-v3-claude.md` (claude code への実行プロンプト)
