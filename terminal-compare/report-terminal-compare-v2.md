# 4 ターミナル比較 v2 報告書（正確比較）

手順の正本: [protocol-v2.md](protocol-v2.md)。v1 との差分と v1 の未統一要素の解消結果を記録する。
作成日: 2026-12-16。対象機: Fedora 45 KDE（Wayland, KWin 6.8.4, Ryzen 5 5600X, RX 5500 系）。

## 0. 結論（要約）

- **窓寸法は 4 端末とも 120x40 を実測で確認**（全 400 回、CSI 18 t の応答 `ESC[8;40;120t`）。v1 で未統一だった kuraokami も KWin で揃えた。
- **生 wall（起動込み）の中央値（n=20）は alacritty が全ワークロードで最速**。kuraokami は 0.51〜0.55 秒で最遅。ただし kuraokami の値には KWin のリサイズ待ち約 0.30 秒が含まれる（§3.3）。これを除くと v1 の値（約 0.25 秒）と整合し、v1 で最速だった順位は、この待ちを含めた生 wall では成り立たない。
- **RSS**: kuraokami と alacritty は負荷後に増えない。Fluorite は無操作でも増え続け（+60 秒で +11%、+300 秒で +24%）。
- **idle CPU**: kuraokami のカーソル点滅は 23 秒で停止（正本の「30 秒後に停止」と一致）。Fluorite は 60 秒間 点滅を続けた。
- **IME（4 項目）は未検証**。fcitx5 を KWin の入力メソッドとして登録できず、人間の操作以前に入力経路が開通していない（§6）。

## 1. 環境

| 項目 | 値 | 根拠 |
|---|---|---|
| OS / kernel | Fedora Linux 45 / 7.3.8-300.fc45.x86_64 | env.txt |
| セッション | Wayland（wayland-1）、KWin 6.8.4、Plasma 6.8.4 | 実測 |
| CPU / governor | Ryzen 5 5600X、12 コアすべて `performance` | 実測（計測前後に確認） |
| GPU | AMD Navi 14（RX 5500 系） | lspci |
| モニタ | DP-1 1920x1080@100Hz（現在のモード、`*`）／ HDMI-A-1 1920x1080@60Hz | kscreen-doctor -o（計測開始前） |
| 端末の出力先モニタ | **未記録**（計測中に取得していない。Konsole は HDMI-A-1 上で確認） | 実測の欠落 |
| フォント | JetBrainsMono Nerd Font Mono 12pt（全端末で明示指定） | fc-match で解決を確認。端末が実際にこの face を描いたかは未確認 |
| 設定の隔離 | `XDG_CONFIG_HOME=/tmp/term-bench/config`（config-v2/ に保存） | 実測 |
| 寸法の統一 | alacritty: `-o window.dimensions.*`、kitty: `--override initial_window_*c`、Fluorite: `window.dimensions`（--config-file）、kuraokami: KWin スクリプトで窓の枠を 1248x968 に設定 | scripts-v2/ |

### 1.1 描画バックエンドと vsync（記録）

| 端末 | 描画バックエンド | vsync | 確認 |
|---|---|---|---|
| alacritty 0.17.0 | OpenGL ES（Wayland）— プロトコル記載値 | 指定なし（既定） | **未検証**（プロセスのマップは未確認） |
| kitty 0.48.2 | OpenGL — プロトコル記載値 | `sync_to_monitor yes`（既定） | **実測**: kitty のオプション定義の既定値 `yes` を確認 |
| Fluorite v0.1.0 | OpenGL 3.3 core（GLFW）— プロトコル記載値 | 実装既定 | 未検証 |
| kuraokami 0.2.0 | SDL3 + OpenGL 3.3 — プロトコル記載値 | 実装既定 | 未検証 |

## 2. バイナリとビルド（v1 から変更なし）

| 端末 | バージョン | コミット / 方式 |
|---|---|---|
| alacritty | 0.17.0 | dnf |
| kitty | 0.48.2 | dnf |
| Fluorite | v0.1.0 | c5ffc07、`sbt nativeLink`（releaseFast）。再ビルドなし |
| kuraokami | 0.2.0 | b59f2d2、`build.sh`。再ビルドなし |

## 3. ワークロード（Phase 2）

### 3.1 窓寸法（全 400 回の実測）

| 端末 | 寸法（rows x cols） | 取得方法 | 再試行 |
|---|---|---|---|
| alacritty | 40 x 120（全 100 回） | CSI 18 t | 0 回 |
| kitty | 40 x 120（全 100 回） | CSI 18 t | 0 回 |
| Fluorite | 40 x 120（全 100 回） | CSI 18 t | 0 回 |
| kuraokami | 40 x 120（全 100 回） | CSI 18 t | 1 回（全回で KWin のリサイズ反映待ち） |

kuraokami の CSI 14 t（ピクセル）は 1200x880 で、セル 10x22 と一致する（`cols = 内容幅/10`, `rows = 内容高/22`）。この窓の枠は KWin で 1248x968 に設定した。

### 3.2 生 wall の中央値（秒、n=20、括弧は min–max）

| ペイロード | alacritty | kitty | Fluorite | kuraokami |
|---|---|---|---|---|
| 起動（`-e true`） | **0.086**（0.085–0.090） | 0.172（0.169–0.179） | 0.170（0.167–0.173） | 0.373（0.370–0.375） |
| 01 plain ASCII 16 MiB | **0.280**（0.272–0.315） | 0.351（0.344–0.363） | 0.327（0.320–0.341） | 0.545（0.536–0.562） |
| 02 SGR + 日本語 16 MiB | **0.283**（0.277–0.293） | 0.424（0.416–0.430） | 0.313（0.302–0.351） | 0.532（0.524–0.546） |
| 03 全画面スクロール 16 MiB | **0.271**（0.265–0.294） | 0.333（0.329–0.398） | 0.311（0.301–0.332） | 0.545（0.531–0.556） |
| 04 SGR 密集 + 同期出力 16 MiB | **0.238**（0.233–0.248） | 0.371（0.366–0.380） | 0.271（0.263–0.280） | 0.509（0.495–0.522） |

測定条件: 生 CSV は `results-v2/phase2-raw-v2.csv`（`window_cols` / `window_rows` / `size_src` / `size_tries` 列を含む）。rc != 0 は 0 件。各 (端末, ペイロード) の回数は 20 で一致。

### 3.3 kuraokami の 0.30 秒（計測ハーネスの影響）

- 子プロセスは最初に CSI 18 t を送るが、KWin のリサイズが窓の表示後に反映されるため、**80 回すべてで最初の確認は未反映（25x91 相当）→ 0.3 秒待って再確認 → 120x40**。
- 起動込みの生 wall に 0.3 秒が乗る。起動の差は 0.373 − 0.070（v1 起動）≈ 0.30、ASCII の差は 0.545 − 0.247（v1）≈ 0.30 で、一定の定数であることを確認した。
- プロトコルは差し引きを禁止しているため、**本表の値はそのまま生の値**。ただし、この 0.30 秒は kuraokami の処理能力ではなく計測の都合であることを明記する。
- 正規化（セルあたり）は、寸法が全端末 4,800 セルで一致しているため、生 wall と同じ順位になる。

### 3.4 逸脱: 1 回目の実行の破棄

最初の実行はラウンド数を 5 にしたため、各 (端末, ペイロード) が 5 回しか計測されなかった（プロトコルは 20 回）。その CSV は `results-v2/phase2-raw-v2-ROUND5-INVALID.csv` として残し、**本報告の値には使っていない**。ラウンド数を 20（4 回転 × 5 周）に修正して再実行した。

## 4. 起動（`--version`、20 回）

| 端末 | p50 | p90 | max |
|---|---|---|---|
| alacritty | 2.84 ms | 2.96 ms | 3.35 ms |
| kitty | 2.24 ms | 2.38 ms | 2.51 ms |
| Fluorite | 6.21 ms | 6.60 ms | 7.01 ms |
| kuraokami | 2.60 ms | 2.76 ms | 2.80 ms |

## 5. idle CPU（60 秒、1 秒刻み、tick = 10 ms）

| 端末 | 合計 | 0–30 秒 | 30–60 秒 | 最後に CPU を使った秒 |
|---|---|---|---|---|
| alacritty | 20 ms | 0 | 20 | 53 |
| kitty | 10 ms | 10 | 0 | 11 |
| Fluorite | 250 ms | 130 | 120 | 60（点滅が 60 秒続いた） |
| kuraokami | 90 ms | 90 | 0 | **23**（30 秒の前に停止） |

- kuraokami のカーソル点滅は、正本の想定（30 秒後に停止）と一致した。
- Fluorite は正本の想定（現行では継続）と一致した。
- alacritty の 30–60 秒の 20 ms は、カーソル点滅に由来する可能性がある（原因は未切り分け）。

## 6. RSS（16 MiB 負荷時、および負荷後の伸び）

| 端末 | 負荷終了直後の VmHWM | 負荷終了直後の VmRSS | +60 秒 | +300 秒 | 全期間の最大 VmHWM |
|---|---|---|---|---|---|
| alacritty | 119.3 MB | 119.3 MB | 0.00% | 0.00% | 119.3 MB |
| kitty | 157.9 MB | 157.9 MB | +0.06% | +0.07% | 158.0 MB |
| Fluorite | 195.8 MB | 195.8 MB | **+11.4%**（218.1 MB） | **+24.4%**（243.5 MB） | **243.6 MB** |
| kuraokami | 114.5 MB | 114.5 MB | 0.00% | 0.00% | 114.5 MB |

- **Fluorite の注記**: RSS には Boehm GC の初期ヒープ 128 MiB（`build.sbt` の `GarbageCollectorConfig`）が含まれる。負荷後の伸びは、この初期ヒープに加えた増加分。
- kuraokami は v1 の 109.0 MB に対し、今回 114.5 MB。v2 では窓が 120x40（v1 は既定寸法）になったことが増加の原因と考えられる（未切り分け）。
- v1 の 16 MiB 負荷時の値（alacritty 119.3、kitty 159.3、Fluorite 195.4）と比べると、v2 の負荷直後の値は alacritty（119.3）と Fluorite（195.8）が一致し、kitty は 157.9 で約 1.4 MB 低い（計測の揺らぎの範囲と判断、未切り分け）。

## 7. IME（fcitx5）: 未検証

### 7.1 実施した内容

- fcitx5 5.1.25 と Mozc（fcitx5-mozc）を導入し、`~/.config/fcitx5/profile` を作成（Default グループに keyboard-us と mozc）。
- 仮想キーボードを uinput で作り（`scripts-v2/vkbd.py`）、キー入力をコンポジタ経由で送信できることを確認。
- 窓の内容は KWin の ScreenShot2 で撮影（`scripts-v2/shot.py`）。
- 入力前に対象窓を KWin で前面にする（`scripts-v2/focus_window.sh`）。

### 7.2 結果

| 窓 | 結果 |
|---|---|
| alacritty | ローマ字は ASCII のまま入力（Mozc 未起動） |
| mousepad（GTK 参照） | ローマ字は ASCII のまま入力 |
| fcitx5 の状態 | `Group [wayland:] has 0 InputContext(s)`（どの窓も入力コンテキストを登録していない） |

### 7.3 原因（切り分け済み）

- fcitx5 の Wayland フロントエンドは起動していたが、**KWin の入力メソッドとして登録されていなかった**。KWin は `kwinrc` の `[Wayland] InputMethod` に指定された IM を自分で起動するため、この設定を試した。
- 設定後も KWin は IM を起動せず、launcher（`fcitx5-wayland-launcher`）を手動で起動すると「Wayland 接続に失敗」した。launcher は KWin が渡すソケットを前提とするため、セッション外からは登録できない。
- KWin の再起動で登録できる可能性はあるが、Wayland セッション全体を落とすため、この作業では行わなかった。

### 7.4 残作業（人間の操作が必要）

1. システム設定 → キーボード → 仮想キーボード（または入力メソッド）で **Fcitx 5 を選択**し、ログアウト → ログインする。
2. ログイン後、`fcitx5-diagnose` で `Group [wayland:]` の IC 数が窓の前面化で増えることを確認する。
3. その後、`scripts-v2/ime_open.sh <端末>` と `vkbd.py` / `shot.py` で 4 項目を検証する（記録表: `results-v2/ime-v2.csv`）。

### 7.6 追加の試行（2 回目）

- KWin の D-Bus（`org.kde.KWin.reloadConfig`）で、`kwinrc` の `[Wayland] InputMethod` を読み直させたが、KWin は IM を起動しなかった。`kwinrc` は直後に元に戻し、`diff` で一致を確認した。
- fcitx5 のログ（ユーザーの journal）には `Using Wayland native input method protocol: 0` が出ていた。fcitx5 は KWin の入力メソッドプロトコルを使えていない。
- この fcitx5 は systemd のユーザーサービスから起動されており、KWin 経由ではない。KWin から IM として起動されない限り、入力コンテキストは登録されない。
- 残る手段は KWin の再起動（Wayland セッションの再起動）だけで、作業中の端末を含むすべての窓が落ちるため、実施していない。

### 7.5 IME の判定（現時点）

| 項目 | alacritty | kitty | Fluorite | kuraokami |
|---|---|---|---|---|
| 1 preedit のインライン表示 | 未検証 | 未検証 | 未検証（正本は「未対応」と記載） | 未検証 |
| 2 候補ウィンドウの位置 | 未検証 | 未検証 | 未検証 | 未検証 |
| 3 確定後の全角描画 | 未検証 | 未検証 | 未検証 | 未検証 |
| 4 Esc キャンセルの残骸 | 未検証 | 未検証 | 未検証 | 未検証 |

## 8. 計測中の出来事（記録）

1. **Claude Code の Konsole へのキー誤送**: 新しい Konsole の窓が前面に出ず、この作業をしている Konsole がアクティブだった。テスト入力（`ctrl+space`、`nihongo`）が、そのプロンプトに入力された。**Enter は送っていないため、会話は実行されていない**。入力欄は Backspace 7 回で空に戻した（スクリーンショットで確認）。以後、キーを送る前に `focus_window.sh` で対象窓を確認する。
2. **他アプリ**: Firefox（YouTube 再生中、CPU 約 37%）は計測前に閉じられた。`xwaylandvideobridge`（CPU 0%）と Konsole（この作業の端末）は開いたままだった。
3. **設定の一時変更と復元**: `kwinrc` に `[Wayland] InputMethod` を追加して試し、作業前のバックアップから復元した（`diff` で一致を確認）。`~/.config/fcitx5/profile` は新規作成し、そのまま残している。
4. **壊れたアプリ**: spectacle と kwrite は KIO のシンボル不一致で起動できなかった（`symbol lookup error`）。スクリーンショットは KWin の ScreenShot2 で代用した。

## 9. v1 からの変更点と解消状況

| v1 の未統一要素 | v2 の対応 | 状況 |
|---|---|---|
| kuraokami の窓寸法が既定のまま | KWin スクリプトで 120x40 を実測で揃えた | **解消**（全 100 回を確認） |
| 「起動差し引き」の解釈 | 生 wall のみ報告 | 解消（ただし kuraokami の 0.30 秒は計測由来で、§3.3 に記録） |
| IME 未実施 | fcitx5 とテスト基盤を整えた | **未解消**（KWin 登録が必要、§7） |
| フォントが非 Mono | JetBrainsMono Nerd Font Mono 12pt に統一 | 解消（ただし実際の描画 face は未確認） |
| 出力モニタ・リフレッシュレート未記録 | モニタ一覧のみ記録 | 一部（窓の出力先は未記録） |

## 10. 未検証・未実施の一覧

- IME の 4 項目（全端末）: **未検証**（§7）
- 端末の出力先モニタ（計測中）: **未記録**
- 描画バックエンドと vsync の実体（alacritty / Fluorite / kuraokami）: **未検証**（kitty の `sync_to_monitor` のみ確認）
- kuraokami の 0.30 秒の待ちを除いた生 wall の再計測: **未実施**（プロトコルは差し引きを禁止）
- キー入力遅延（Typometer 方式）: **未実施**（機材なし）
- Fluorite の `--bench` は v1 の値を引用（`results-v2/` には再取得していない）

## 11. 生データと再現

| 成果物 | 場所 |
|---|---|
| 本報告書 | `terminal-compare/report-terminal-compare-v2.md` |
| 正本 | `terminal-compare/protocol-v2.md` |
| 生 CSV（v2、窓寸法列付き） | `terminal-compare/results-v2/phase2-raw-v2.csv` |
| 失敗した 5 ラウンドの CSV（参考、未使用） | `terminal-compare/results-v2/phase2-raw-v2-ROUND5-INVALID.csv` |
| 窓寸法の再試行ログ | `terminal-compare/results-v2/sizelogs/` |
| 起動・アイドル・RSS の生データ | `terminal-compare/results-v2/phase3/` |
| 窓寸法の確認（既定寸法と 120x40 の比較） | `terminal-compare/results-v2/ws-*.json` |
| IME の記録表 | `terminal-compare/results-v2/ime-v2.csv`（未記入） |
| IME テスト画面（テスト文字のみ） | `terminal-compare/results-v2/ime/` |
| 設定（v2） | `terminal-compare/config-v2/` |
| スクリプト | `terminal-compare/scripts-v2/`（v1 の `scripts/` を再利用。`child_run.sh` が `get_win_size()` のパッチ） |
