# 端末比較 v5 報告書 (Fluorite M24 入り main vs kuraokami main)

プロトコル: `terminal-compare/protocol-v5.md`。生データ: `results-v5/phase2-raw-v5.csv`、`results-v5/phase3/`、`results-v5/version-v5.csv`、`results-v5/env-v5.txt`、`results-v5/meta-v5.txt`。v3 の生データ (`results-v3/`) は変更していない。

## 1. 結論

- **M24 (SIMD + AVX2 必須化) による生 wall の変化は、本計測の誤差範囲内で見えない。** Fluorite の中央値は v3 比 −0.004〜+0.008 秒 (比 0.99〜1.03)。
- kuraokami も v3 比で +0.003〜+0.013 秒悪化している。両端末が同方向に動いたため、v3 と v5 の間には機体側の基準値の揺れがあったと見るのが妥当 (検証はしていない)。
- 相対関係は v3 と同じ: kuraokami が全 5 ケースで速い。起動のみで Fluorite / kuraokami = 2.60 倍 (v3: 2.66 倍)。
- 注意: 本計測の 4 ペイロードは ASCII/SGR/スクロール中心。M24 の SIMD が効く経路がこれらに含まれるかは本計測では確定できない (未検証)。

## 2. 中央値表 (生 wall、起動込み、差し引きなし)

単位: 秒。n = 各 20 回。

| ケース | 端末 | 中央値 | p90 | max | 順位 |
|---|---|---|---|---|---|
| startup | fluorite | 0.184 | 0.185 | 0.191 | 2 |
| startup | kuraokami | 0.071 | 0.073 | 0.074 | 1 |
| 01-ascii-lf | fluorite | 0.328 | 0.338 | 0.354 | 2 |
| 01-ascii-lf | kuraokami | 0.216 | 0.224 | 0.238 | 1 |
| 02-sgr-jp | fluorite | 0.320 | 0.332 | 0.338 | 2 |
| 02-sgr-jp | kuraokami | 0.204 | 0.207 | 0.216 | 1 |
| 03-fullscreen-scroll | fluorite | 0.316 | 0.324 | 0.329 | 2 |
| 03-fullscreen-scroll | kuraokami | 0.194 | 0.205 | 0.206 | 1 |
| 04-sgr-dense-sync | fluorite | 0.278 | 0.291 | 0.295 | 2 |
| 04-sgr-dense-sync | kuraokami | 0.186 | 0.187 | 0.197 | 1 |

## 3. v3 との差分 (中央値)

| ケース | 端末 | v3 | v5 | 差 (秒) | 比 (v5/v3) |
|---|---|---|---|---|---|
| startup | fluorite | 0.180 | 0.184 | +0.004 | 1.021 |
| startup | kuraokami | 0.068 | 0.071 | +0.003 | 1.045 |
| 01-ascii-lf | fluorite | 0.331 | 0.328 | -0.004 | 0.989 |
| 01-ascii-lf | kuraokami | 0.213 | 0.216 | +0.004 | 1.018 |
| 02-sgr-jp | fluorite | 0.317 | 0.320 | +0.003 | 1.009 |
| 02-sgr-jp | kuraokami | 0.196 | 0.204 | +0.008 | 1.043 |
| 03-fullscreen-scroll | fluorite | 0.308 | 0.316 | +0.008 | 1.025 |
| 03-fullscreen-scroll | kuraokami | 0.188 | 0.194 | +0.007 | 1.035 |
| 04-sgr-dense-sync | fluorite | 0.276 | 0.278 | +0.002 | 1.008 |
| 04-sgr-dense-sync | kuraokami | 0.173 | 0.186 | +0.013 | 1.076 |

※ 差は同一ケース・同一端末の中央値の差。起動差し引きはしていない。

## 4. RSS と idle (`results-v5/phase3/`)

| 指標 | Fluorite | kuraokami |
|---|---|---|
| 16 MiB 直後 VmRSS (kB) | 207536 | 113016 |
| +60 秒 VmRSS (kB) | 230844 | 113016 |
| +300 秒 VmRSS (kB) | 256328 | 113072 |
| 300 秒時点の伸び率 | +23.5% | +0.0% |
| 最大 VmHWM (kB) | 256328 | 113072 |
| idle 60 秒の CPU tick 合計 (100 Hz) | 23 (約 0.23 秒) | 8 (約 0.08 秒) |

- **Fluorite の RSS には Boehm 初期ヒープ 128 MiB (build.sbt) を含む。絶対値ではなく伸び率で評価すること。**
- v3 比: Fluorite 300 秒伸び +30.8% → +23.5%、idle 24 tick → 23 tick。kuraokami の RSS は 0% のまま。

## 5. `--version` (各 20 回)

| 端末 | p50 | p90 | max | rc |
|---|---|---|---|---|
| fluorite | 0.0070 | 0.0073 | 0.0077 | 20 回 rc=0 |
| kuraokami | 0.0036 | 0.0036 | 0.0037 | 20 回 rc=0 |

`--version` 出力: `fluorite 0.1.2 (requires AVX2+FMA)` (AVX2+FMA 検査を通過)。

## 6. 検収と逸脱

### 検収 (合格)

- 生 CSV 200 行、rc=0 は全 200 行。全 200 行で CSI 18t 応答 `rows=40 cols=120`、`size_src=csi18t`、再試行 0 回。
- 上の中央値表は生 CSV から直接生成 (手書きの転記なし)。
- RSS/idle の窓寸法も全 4 回 120x40 (`/tmp/term-bench/v5/*.size`)。
- ペイロード MD5 は protocol-v5 の期待値 4 点すべてと一致。

### 逸脱 (全件申告)

1. **CPU governor は powersave のまま** (performance 化は `sudo` にパスワードが必要で不可。`sudo -n` で確認済み)。全 12 コア powersave。両端末で同条件。
2. **他アプリは停止していない** (konsole、plasmashell、jetbrains-toolbox、本セッション)。v3 と同じ条件。
3. **Fluorite を nix ではなく直接 `sbt nativeLink` でビルド** (nix 未導入)。`LIBRARY_PATH`/`CPATH`/`LD_LIBRARY_PATH` に v3 と同じ `deps/` と `/usr/lib64` を指定。binary パス `target/out/native0.5/scala-3.9.0/fluorite/fluorite-out` は launch_v5.sh の `FL` と一致 (書き換えなし)。
4. **kuraokami は v3 と同じ commit (1f03b6c) を再ビルド**。sha256 は v3 と同一 (`ea82d83d…`)。zig 無しで cc フォールバックも v3 と同じ。
5. **モニタ出力先は固定していない** (プロトコル「可能なら DP-1 に固定」)。kscreen-doctor で記録のみ。
6. **`scripts-v5/*.sh` の実行権限**: 新規ファイルが 644 だったため chmod +x (v3 と同じ問題の再発防止として commit 時に mode を 755 にする)。
7. **Fluorite の commit は 97924439 (protocol 記載) ではなく 979244396692830f…** — 先頭 8 文字が一致することを確認 (`git rev-parse --short=8`)。

## 7. 環境

詳細は `results-v5/env-v5.txt`、`results-v5/meta-v5.txt`。
- OS Fedora Linux 45 (kernel 7.3.9-300.fc45)、KDE Plasma Wayland、kwin 6.8.4
- CPU AMD Ryzen 5 5600X (6C12T、AVX2 対応)、メモリ 32 GiB、GPU AMD Navi 14 (RX 5500 系)、Mesa 26.3.2
- モニタ: DP-1 1920x1080@100Hz (現行)、HDMI-A-1 1920x1080@60Hz (有効)
- CPU governor: powersave (逸脱 1)
- Fluorite 0.1.2 (979244396692830fe55a3f7f528b7f44d463a29d4f40e123c062b5a865cc15e8)、sha256 `7e38e2b4…`
- kuraokami 0.2.0 (1f03b6cfb9f4ea59c9422f564141b9b3c0cb4945)、sha256 `ea82d83d…`
