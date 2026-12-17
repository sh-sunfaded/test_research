# 起動ボトルネック識別 v4 プロトコル (Fluorite vs kuraokami)

v3 の検収で「ペイロード単体はほぼ互角、差は起動の 0.112 秒に集中」が判明した。v4 ではその起動差の内訳を識別実測で確定し、そのデータから改善案を導く。

## 0. 仮説目録 (v3 検収からの引き継ぎ)

| H | 内容 | 根拠 |
|---|---|---|
| H1 | fontconfig/フォント読み込みが同期的に走る | kuraokami はウィンドウ準備と並行スレッドで実行と自ら記述。Fluorite は未対策の可能性 |
| H2 | カーソルテーマ (XCURSOR) 読み込みが起動経路に残る | Fluorite の M17 で「起動 208ms(XCURSOR) 削減」が課題だった |
| H3 | Boehm 初期ヒープ 128MiB の確保と初回タッチ | build.sbt の GarbageCollectorConfig に埋め込み済み。env で上書き可能 |
| H4 | GLFW+EGL/GL コンテキストと Wayland ラウンドトリップ | サーフェス確立コスト、サイズ依存ならこれ |
| H5 | プロセス/ランタイム初期化そのもの | 反証寄り: `--version` p50 は 7ms vs 4ms の差だけ (v3 実測) |

## 1. 実測マトリクス (すべてデスクトップ機、v3 と同条件)

- **起動のみ wall** (`-e` で payload 無し、CSI 18t で実セル数記録)、各セル 20 回、単一書き込み CSV:
  - fluorite default (初期ヒープ 128MiB)、120x40
  - fluorite `GC_INITIAL_HEAP_SIZE=0`、120x40 → T1 (H3 の切り分け)
  - fluorite `GC_INITIAL_HEAP_SIZE=33554432` (32MiB)、120x40 → H3 の線形性確認
  - fluorite default、80x24 → T4 (H4 のサイズ依存)
  - kuraokami default、120x40 (参照)
  - fluorite fc-cache コールド 1 回 → `fc-cache -f` → ウォーム 20 回 → T3 (H1 のコールド/ウォーム差)
- **strace** `-f -tt -T` で fluorite default と GC0 を各 3 回 → T2 (時刻付き syscall ログから fontconfig/GL/Xcursor ファイルの open と所要時間を集計)
- **`--version`** を default/GC0 で各 20 回 → H5 の再確認 (プロセス初期化のみ)
- **parser bench** (`--bench`、窓不要) を default/GC0 で各 5 回 → H3 がスループットにも効くか
- 16MiB ペイロード e2e を default/GC0 で各 10 回 → 起動以外への波及確認

## 2. 決定表 (T×予想結果→H の存続/廃棄)

| 実測 | 予想結果 | H への含意 |
|---|---|---|
| T1: GC0 で起動が大きく縮む (例: 0.18→0.10) | ヒープ確保が支配的 | H3 存続、H1/H2/H4 は残差分だけ |
| T1: GC0 でほぼ変わらない | ヒープは原因でない | H3 廃棄、H1/H2/H4 へ |
| T2: strace で fontconfig 関連ファイルの open〜read に大きな停滞 | 同期フォント初期化が支配 | H1 存続 |
| T2: GL/EGL 系 ioctl に停滞 | サーフェス確立が支配 | H4 存続 |
| T3: コールドでのみ遅い | フォントキャッシュ依存 | H1 の一部確定 |
| T4: 80x24 で起動が大きく縮む | サーフェスサイズ依存 | H4 存続 |
| `--version` 差が小さいまま | プロセス初期化は無関係 | H5 廃棄 (ほぼ確定済み) |

## 3. 改善案の決定木 (実測確定後に選ぶ)

- **H3 確定** → `GarbageCollectorConfig` の initialHeapSize を 128MiB から段階的に下げる (32MiB案) または遅延確保へ変更。RSS 伸び率と bench でトレードオフを検収。期待: 起動からヒープ確保分が消える
- **H1 確定** → fontconfig 初期化を別スレッドでウィンドウ/GL 準備と並行化 (kuraokami 方式。Fluorite でも PR#5 のカーソル遅延化と同じ手筋)
- **H2 確定** → カーソルテーマを初回使用時まで完全遅延 (PR#5 の一部済み、残りを潰す)
- **H4 確定** → first frame の defer、初期 FBO サイズの動的化
- **v3 で観測済みの別件** (起動とは独立): RSS +30.8%/300s → スクロールバック保持/GC の世代運用見直し。idle 24tick/60s → 無操作 30 秒でカーソル点滅停止 (v0.2 候補として既存)

## 4. 検収基準

- 生 CSV と集計の一致、rc=0、全回の実セル数記録
- 逸脱は全件申告 (governor は実値を記録。v3 同様 powersave なら明記)
- 計測中の Fluorite repo への変更禁止 (計測は既存バイナリ against env のみ。コード変更は別途)
- 成果物: `report-startup-v4.md` + `results-v4/` を `hikaku_terminal` ブランチに push
