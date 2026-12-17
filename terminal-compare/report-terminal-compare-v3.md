# 端末比較 v3 報告書 (Fluorite main vs kuraokami main)

プロトコル: `terminal-compare/protocol-v3.md`。生データ: `results-v3/phase2-raw-v3.csv`、`results-v3/phase3/`、`results-v3/version-v3.csv`、`results-v3/env-v3.txt`、`results-v3/meta-v3.txt`。

## 1. 結論

- 全 5 ケース (起動のみ + 4 ペイロード) で **kuraokami が速い**。生 wall の中央値は kuraokami が Fluorite の 0.38〜0.64 倍 (起動のみが最も小さい)。
- 起動のみ: kuraokami 0.068 秒 / Fluorite 0.180 秒。
- 16 MiB 負荷 (4 ペイロード中央値): kuraokami 0.173〜0.213 秒 / Fluorite 0.276〜0.331 秒。
- メモリ: 16 MiB 後 300 秒の RSS 伸びは Fluorite +30.8% (196 MB → 256 MB)、kuraokami 0%。Fluorite の RSS には Boehm 初期ヒープ 128 MiB を含む。
- idle CPU: Fluorite 60 秒で 24 tick (約 0.24 秒, 0.4%)、kuraokami 6 tick (約 0.06 秒, 0.1%)。
- 逸脱は 9 件 (§6)。特に逸脱 1 (CPU governor が performance ではなく powersave) と逸脱 3 (Fluorite を nix ではなく直接ビルド) は結果の解釈に影響するため、絶対値は指定条件と同一とはみなせない。

## 2. 中央値表 (生 wall、起動込み、差し引きなし)

単位: 秒。n = 各 20 回。p90 と max も併記。

| ケース | 端末 | n | 中央値 | p90 | max | 順位 | 参考: 16 MiB あたり (中央値 ÷ 16) |
|---|---|---|---|---|---|---|---|
| startup | fluorite | 20 | 0.180 | 0.182 | 0.186 | 2 | — |
| startup | kuraokami | 20 | 0.068 | 0.070 | 0.071 | 1 | — |
| 01-ascii-lf | fluorite | 20 | 0.331 | 0.339 | 0.348 | 2 | 0.0207 秒/MiB |
| 01-ascii-lf | kuraokami | 20 | 0.213 | 0.225 | 0.229 | 1 | 0.0133 秒/MiB |
| 02-sgr-jp | fluorite | 20 | 0.317 | 0.325 | 0.332 | 2 | 0.0198 秒/MiB |
| 02-sgr-jp | kuraokami | 20 | 0.196 | 0.200 | 0.203 | 1 | 0.0122 秒/MiB |
| 03-fullscreen-scroll | fluorite | 20 | 0.308 | 0.319 | 0.324 | 2 | 0.0192 秒/MiB |
| 03-fullscreen-scroll | kuraokami | 20 | 0.188 | 0.193 | 0.208 | 1 | 0.0117 秒/MiB |
| 04-sgr-dense-sync | fluorite | 20 | 0.276 | 0.289 | 0.295 | 2 | 0.0173 秒/MiB |
| 04-sgr-dense-sync | kuraokami | 20 | 0.173 | 0.178 | 0.180 | 1 | 0.0108 秒/MiB |

※ 順位は各ケースの中央値の昇順 (1 が最速)。「参考」列は中央値を 16 MiB で割っただけの単純換算で、起動時間は引いていない。

## 3. 比率 (Fluorite ÷ kuraokami、中央値)

| ケース | 比 |
|---|---|
| startup | 2.66 倍 |
| 01-ascii-lf | 1.56 倍 |
| 02-sgr-jp | 1.62 倍 |
| 03-fullscreen-scroll | 1.64 倍 |
| 04-sgr-dense-sync | 1.59 倍 |

## 4. RSS と idle (`results-v3/phase3/`)

| 指標 | Fluorite | kuraokami |
|---|---|---|
| 16 MiB 直後 VmRSS (kB) | 196080 | 112816 |
| +60 秒 VmRSS (kB) | 219388 | 112816 |
| +300 秒 VmRSS (kB) | 256384 | 112816 |
| 300 秒時点の伸び率 | +30.8% | +0.0% |
| 最大 VmHWM (kB) | 256384 | 112816 |
| idle 60 秒の CPU tick 合計 (100 Hz) | 24 (約 0.24 秒) | 6 (約 0.06 秒) |

- Fluorite の RSS は Boehm 初期ヒープ 128 MiB (build.sbt) を含む。絶対値ではなく伸び率で評価すること。
- 「無操作 30 秒でカーソル点滅が停止するか」は目視項目のため本計測では未確認 (未実施)。

## 5. `--version` (各 20 回)

| 端末 | p50 | p90 | max | rc |
|---|---|---|---|---|
| fluorite | 0.007 | 0.007 | 0.008 | 20 回 rc=0 |
| kuraokami | 0.004 | 0.004 | 0.004 | 20 回 rc=0 |

## 6. 検収と逸脱

### 検収 (合格)

- 生 CSV 200 行 (5 ケース × 20 ラウンド × 2 端末)、rc=0 は全 200 行。
- 全 200 行で CSI 18t の応答が `rows=40 cols=120`、`size_src=csi18t`、再試行 0 回。
- 上の表は生 CSV から直接生成 (手書きの転記なし)。
- RSS/idle 計測 (`phase3/`) の窓寸法も全 4 回 120x40 (`/tmp/term-bench/v3/*.size`、`size_src=csi18t`)。
- `--version` 40 回 (2 端末 × 20) 全て rc=0。

### 逸脱 (全件申告)

1. **CPU governor が powersave のまま** (performance 指定未達)。sudo にパスワードが必要で、本作業環境では設定できなかった。全 12 コアが powersave で計測。両端末に同条件を掛けているため相対比較は同一条件だが、絶対値は指定条件と異なる。再計測する場合は `sudo cpupower frequency-set -g performance` を先に実行する。
2. **他アプリを停止していない**: konsole、plasmashell、jetbrains-toolbox が起動したまま。計測前の ps 時点で、いずれも CPU 使用は 1% 未満。ユーザーのアプリを止めることは行っていない。
3. **Fluorite を nix devShell ではなく直接 `sbt nativeLink` でビルド**: 本機に nix が無いため。flake.nix の依存を手で再現し、`LIBRARY_PATH` / `CPATH` / `LD_LIBRARY_PATH` に `deps/` (ローカル GLFW 3.4 ビルド)、`/usr/lib64` (libgc、EGL/GL、freetype、fontconfig) を指定した。Boehm GC、GLFW は flake と版が同一とは保証できない。
4. **kuraokami の依存の一部が既定と異なる**: Odin は `dev-2026-12-nightly:709b1cf` (要件 dev-2026-08 以降を満たす)。zig が無いため `build.sh` は `cc` へフォールバック (kb_text_shape のみに影響)。
5. **実行権限の修正**: `scripts-v3/*.sh` が git 上で 644 (実行不可)。bench_wall_v3.sh が `$LAUNCH` を直接実行するため、そのままでは全回 rc=126 になる。`chmod +x` で修正して実行 (コミットでも mode を 755 にした)。
6. **両端末のソースを v3.1 指定の main HEAD に更新**: Fluorite c5ffc07 → 4503542 (タグ v0.1.2 を含む)、kuraokami b59f2d2 → 1f03b6c。
7. **ペイロード生成**: `scripts/gen_payloads.py` は変更せず、コピーした場所で実行 (スクリプトは自身の位置を基準に `payloads/` へ書き出すため、出力先をコピー先の下に置く)。生成物の MD5 は `terminal-compare/MD5SUMS` と完全一致 (既存の `/home/user/term-compare/payloads/` と同一)。
8. **IME は対象外のまま** (プロトコル §4 のとおり)。
9. 計測中に Fluorite repo への commit/push・変更は行っていない (pull は計測前に実施済み)。

## 7. 環境

詳細は `results-v3/env-v3.txt` と `results-v3/meta-v3.txt`。
- OS Fedora Linux 45、kernel 7.3.9-300.fc45、KDE Plasma Wayland、kwin_wayland 6.8.4-2.fc45
- CPU AMD Ryzen 5 5600X (6C12T)、メモリ 32 GiB、GPU AMD Navi 14 (RX 5500 系) / Mesa 26.3.2
- モニタ: DP-1 1920x1080@100Hz、HDMI-A-1 1920x1080@60Hz
- CPU governor: powersave (逸脱 1)
- Fluorite 0.1.2 (4503542)、kuraokami 0.2.0 (1f03b6c)
- sha256: fluorite-out `aa518448770b3ddbead27d828876c03c8e5bf62baaa1b49428c21abcca8a10a0`、kuraokami `ea82d83d34882c80d4aa3ce5de29dbed16d904489a7fee45219b40fe557cc405`

## 8. 注記

- 計測は起動を含む生 wall で比較。起動差し引きは行っていない (v2 検収で解釈不能と確定済みのため)。
- 中央値の差は起動・負荷の両方で kuraokami が速い。起動時間の内訳 (初期化など) は本計測では分解していない。
- 窓の寸法は両端末 120x40 で統一 (全回確認済み)。
