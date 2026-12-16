# 4 ターミナル比較報告書: alacritty / kitty / Fluorite / kuraokami

作成日: 2026-12-16 / 作業ディレクトリ: `/home/user/term-compare`（リポジトリ外）

判定記号: ○ 対応 / × 非対応 / △ 条件付き / 未検証（根拠が得られなかったもの）
根拠の表記: **[実測]** 本計測で確認 / **[文書]** README・man・ソース / **[未検証]** 測定も文書確認もできず

---

## 0. 環境記録と測定条件

| 項目 | 値 |
|---|---|
| OS | Fedora Linux 45 (Forty Five) |
| kernel | 7.3.8-300.fc45.x86_64 |
| セッション | **Wayland**（`XDG_SESSION_TYPE=wayland`、X11 ではない） |
| Plasma / KWin | 6.8.4 / 6.8.4 |
| CPU | AMD Ryzen 5 5600X（6C/12T） |
| GPU | AMD Navi 14 (RX 5500 系) |
| CPU governor | `performance`（12 コアすべて、計測前に固定） |
| 電源 | 電源状態の記録は取得できず（`/sys/class/power_supply` に項目なし。デスクトップ機と思われる） |
| フォント | JetBrainsMono Nerd Font（4 端末で同一 family、12pt） |
| 設定の隔離 | `XDG_CONFIG_HOME=/tmp/term-bench/config`（既存の `~/.config` は不使用） |

### バージョンとビルド方式

| 端末 | バージョン | 入手・ビルド方式 |
|---|---|---|
| alacritty | 0.17.0 | Fedora dnf（`alacritty-0.17.0-2.fc45`）。計画の 0.17.0 と一致 |
| kitty | 0.48.2 | Fedora dnf |
| Fluorite | v0.1.0（c5ffc07） | リポジトリのタグ `v0.1.0` にチェックアウト。`sbt nativeLink`（build.sbt で `Mode.releaseFast`） |
| kuraokami | 0.2.0（main HEAD b59f2d2） | `./build.sh`（Odin nightly 2026-12-01 / dev-2026-12-nightly:709b1cf） |

補助: GLFW 3.4（ソースビルド、Wayland + X11 有効） / sbt 2.1.2 / JDK 25.0.5.1 / cmake 4.3.0

### 計画からの逸脱（すべて記録）

1. **JDK**: 計画の `java-21-openjdk-devel` は Fedora 45 のリポジトリに無いため、`java-25-openjdk-devel` を使用。
2. **ハードウェア**: kuraokami README の公称値は Ryzen 7 7735HS / 680M。本機は Ryzen 5 5600X / RX 5500 で、**直接比較できない**。
3. **ウィンドウ寸法 120x40**: alacritty と kitty は設定で指定。Fluorite は alacritty.toml の `window.dimensions` を読むが、kuraokami は列数・行数の設定項目がないため**反映できていない**（既定のウィンドウ寸法）。
4. **kitty / alacritty のカーソル点滅**: 既定のまま（計画どおり）。kuraokami は `animation = false` で点滅を含む全アニメーションを止めた。条件は揃っていない。
5. **vsync / compositor**: KWin のエフェクトは既定のまま。各端末の vsync 設定は統一していない。各端末の既定の vsync 挙動は今回の文書確認の対象外（未確認）。
6. **OSC 52 書き込みの再試験**: 事前に `wl-copy` でクリップボードを設定すると、alacritty を含む端末の書き込みが反映されなかった。事前設定を外すと 4 端末とも成功した（後述 1-A）。
7. **キー入力遅延（Typometer 方式）**: 機材がないため**未実施**。
8. **IME（fcitx5 実機）**: 実機の入力操作ができないため**未検証**。

---

## 1. 機能マトリクス（Phase 1）

| 機能 | alacritty 0.17.0 | kitty 0.48.2 | Fluorite v0.1.0 | kuraokami 0.2.0 |
|---|---|---|---|---|
| タブ | × [文書: README "tabs or splits" は対象外] | ○ [文書: kitty options `tab_bar_style`] | × [文書: README 機能一覧に無し] | ○ [文書: README "タブと分割ペイン"] |
| 分割ペイン | × [文書: README] | ○ [文書: kitty options `enabled_layouts`] | × [文書: README 機能一覧に無し] | ○ [文書: README] |
| スクロールバック検索 | ○ [文書: man "search" 色設定・Search 関連バインディング] | 未検証 | △ [文書: README 検索、Pike VM 正規表現] | ○ [文書: README "スクロールバック検索"] |
| vi モード | ○ [文書: man `Vi Mode`] | 未検証 | ○ [文書: README "vi モード"] | 未検証 |
| ハイパーリンク (OSC 8) | ○ [文書: alacritty-escapes(7)] | ○ [文書: kitty options `hyperlink_*`] | ○ [文書: README "OSC 8 リンクのクリックで開く"] | ○ [文書: README "Ctrl+クリックで URL / OSC 8"] |
| OSC 52 書き込み | ○ [実測: 再試験で書き込み成功] | ○ [実測: 再試験で成功] | ○ [実測: 再試験で成功] | ○ [実測: 再試験で成功] |
| OSC 52 読み取り | × [実測: 無応答] [文書: 既定 `osc52 = "OnlyCopy"` で読み取り無効] | △ [文書: 既定 `read-clipboard-ask`（確認つき）。自動の応答は未計測] | 未検証 [実測: 無応答。既定の仕様は文書に記載なし] | 未検証 [実測: 無応答。既定の仕様は文書に記載なし] |
| 同期出力 2026 | ○ [実測: DECRQM 応答 2 = 対応・リセット状態] | ○ [実測: 同上] | ○ [実測: 同上] | ○ [実測: 同上] |
| kitty keyboard protocol | ○ [実測: `CSI ?0 u` 応答] | ○ [実測: 同上] | ○ [実測: 同上] [文書: README] | ○ [実測: 同上] |
| kitty graphics | × [実測: 応答なし] | ○ [実測: `_Gi=31;OK` 応答] | × [実測: 応答なし] [文書: README "画像系は未実装"] | ○ [実測: `_Gi=31;OK` 応答] [文書: README] |
| Sixel | × [実測: DA1 に `;4` 無し] | × [実測: DA1 に `;4` 無し] | × [実測: DA1 に `;4` 無し] [文書: README "sixel は M11 で削除"] | ○ [実測: DA1 に `;4`] [文書: README] |
| リガチャ | 未検証 | ○ [文書: kitty options に ligatures 関連の定義あり。描画は未確認] | 未検証 | ○ [文書: README "kb_text_shape による OpenType シェーピング"] |
| 書記素クラスタ | 未検証 | 未検証 | △ [文書: README "全角・結合文字"。ZWJ 等の記載なし] | ○ [文書: README "書記素クラスタ"] |
| リフロー | 未検証 | 未検証 | ○ [文書: README "リサイズの折り返し再配置"] | ○ [文書: README "リフロー"] |
| IME（Wayland, fcitx5） | 未検証 | 未検証 | △ [文書: README "Wayland のみ、zwp_text_input_v3"。著者の実機確認を記載。本計測は未検証] | △ [文書: README "IME インライン変換"。本計測は未検証] |
| PRIMARY selection 共有 | 未検証 | 未検証 | ○ [文書: README "PRIMARY 選択（M21）"] | ○ [文書: README "copy-on-select / Shift+Insert"] |
| 設定ホットリロード | △ [文書: man `live_config_reload = true`。ただし説明文に "changes require restart" とあり記述が矛盾] | 未検証 | 未検証 | ○ [文書: README "保存した瞬間に反映"] |
| シェル統合 (OSC 7/133) | 未検証 | ○ [文書: kitty options `shell_integration`] | 未検証 | ○ [文書: README "OSC 7 / 133"] |
| AI エージェント連携 | × [文書: 該当機能の記載なし] | 未検証 | 未検証 | ○ [文書: README "エージェント一覧サイドバー・通知"] |
| ライセンス | Apache-2.0 [文書: README] | GPL-3.0-only ほか（RPM の License 欄） | LGPL-3.0-only [文書: LICENSE] | GPL-3.0-or-later [文書: LICENSE・README] |
| 実装言語 | Rust [文書: README] | Python + C（`fast_data_types.so`） [実測: パッケージ内容] | Scala 3.9 + Scala Native、C/C++ 一部 [文書: README・build.sbt] | Odin（C は kb_text_shape のベンダリング） [文書: README] |
| バイナリサイズ | 7,637,344 B（`/usr/bin/alacritty`） | 起動スクリプト 98,568 B。パッケージ全体 約 20.3 MB（`/usr/lib64/kitty` 約 17 MB） | 5,987,136 B（`fluorite-out`） | 1,763,224 B（`kuraokami`） |

### 1-A. OSC 52 書き込みの再試験（注記）

- 最初のプローブでは alacritty と kuraokami が成功、kitty と Fluorite は前回の値のまま（失敗）だった。
- 再試験で「事前に `wl-copy` で既知の値を設定 → 2 秒待って書き込み → `wl-paste`」とすると、**alacritty でも書き込みが反映されない**ことを確認した。
- 事前設定を外す（`wl-copy` を呼ばない）と、4 端末とも書き込みに成功した（マーカーに実行ごとの PID を含め、別の値が残っていないことを確認）。
- 結論: 失敗は端末側ではなく、Wayland のクリップボード所有権の切り替え（ハーネスの `wl-copy` 呼び出し）の影響と判断した。**本表の判定は事前設定なしの結果**。

### 1-B. 検証できなかった項目

- IME（fcitx5 の実機変換）、Fluorite / kuraokami の書記素・リガチャの見た目、alacritty / kitty のリフロー・PRIMARY・ホットリロード、kitty の OSC 52 読み取り（確認ダイアログ操作が必要）。

---

## 2. ワークロードマトリクス（Phase 2）

同一ハーネス（`scripts/bench_wall.sh`）。`-e sh -c 'cat <payload>'` の起動から終了までの wall time。各 5 回、端末順序は毎ラウンド回転。**中央値（秒）**。

| ペイロード | alacritty | kitty | Fluorite | kuraokami |
|---|---|---|---|---|
| 01 plain ASCII 16 MiB（LF のみ） | **0.299** | 0.370 | 0.345 | **0.247** |
| 02 SGR 色付き + 日本語 16 MiB | 0.301 | 0.433 | 0.324 | **0.227** |
| 03 全画面スクロール 16 MiB | 0.280 | 0.345 | 0.319 | **0.237** |
| 04 SGR 密集フレーム（同期出力 2026） 16 MiB | 0.242 | 0.384 | 0.280 | **0.213** |
| 起動（`-e true`、参考） | 0.085 | 0.176 | 0.231 | **0.070** |

各セルの幅（min〜max）は `results/phase2-raw.csv` を参照。どのセルも min と max の差は 0.05 秒以内で、ばらつきは小さい。

### 参考: Fluorite の内部指標（`--bench`）

`fluorite-out --bench` の全出力は `results/fluorite-bench.txt`。他端末に無い指標のため、比較には使わない。例: `micro: SGR multi` は grid 414.9 MiB/s、parser only 571.1 MiB/s。

### 注意（解釈の限界）

- **`cat` の終了時刻は端末の描画完了ではない**。pty バッファの分だけ端末側に未処理データが残る可能性がある。そのため値は「端末がデータを消費した時間の目安」であり、描画完了時間ではない。
- 起動時間を含む。起動成分を差し引いた値は、本表の値から上の「起動」行を引くと得られる（kuraokami 16 MiB ASCII: 0.247 − 0.070 ≈ 0.177 秒）。
- 計測は Wayland の compositor 配下で行い、vsync を統一していない。

---

## 3. リソースマトリクス（Phase 3）

| 指標 | alacritty | kitty | Fluorite | kuraokami |
|---|---|---|---|---|
| 起動 `--version` p50 / p90 / max（20 回） | 2.88 / 3.14 / 3.57 ms | 2.19 / 2.36 / 2.51 ms | 6.52 / 7.00 / 7.17 ms | 2.75 / 3.01 / 3.19 ms |
| アイドル CPU（60 秒の合計、tick=10 ms） | 0 ms（0〜30 秒、30〜60 秒とも 0） | 10 ms | 120 ms | 0 ms（0〜30 秒、30〜60 秒とも 0） |
| ピーク RSS（VmHWM、16 MiB cat 中） | 119.3 MB | 159.3 MB | 195.4 MB | 109.0 MB |
| バイナリサイズ | 7.6 MB | 98 KB（起動スクリプト）+ 約 20.3 MB（パッケージ） | 6.0 MB | 1.8 MB |

- 起動、アイドル、RSS は 1 秒刻みの生データを `results/phase3/` と `results/raw-data.json` に保存。
- アイドル区間は、子プロセス `sleep 70` で画面を静止させて計測した。
- Fluorite のアイドル CPU（120 ms）は、カーソル点滅による描画の可能性がある。原因の切り分けは未実施。

---

## 4. kuraokami README の公称値との突き合わせ

| 項目 | README の公称（Ryzen 7 7735HS） | 本計測（Ryzen 5 5600X） | 所見 |
|---|---|---|---|
| 50 MB テキストを約 0.80 秒 | 約 0.80 秒 | 16 MiB ASCII で 0.247 秒（起動込み）→ 線形換算で約 0.74 秒（起動込み） | 同程度。ただし CPU・測定方法が違うため直接比較はできない |
| パーサ約 63 MB/s | 約 63 MB/s | 起動を引くと 16.8 MB / 0.177 秒 ≈ 95 MB/s | 本機では上振れ。測定の定義（端末の描画完了か）が違う可能性が高い |
| RSS 約 94 MB | 約 94 MB | ピーク VmHWM 109.0 MB | 約 15% 多い。ウィンドウ寸法（未統一）・フォント・計測方法の差が考えられる |
| アイドル CPU 0%（点滅停止後） | 0% | 60 秒間 0 tick（0 〜 30 秒、30 〜 60 秒とも） | **一致**。`animation = false` の条件下での値 |

kuraokami は「アニメーションを止めると CPU が 0%」を裏付けた。ただし、本比較では kuraokami のみ `animation = false` にしており、他 3 端末のカーソル点滅は既定のままなので、アイドル比較は条件が揃っていない。

---

## 5. 総合所見（計測範囲内）

- **ワークロード**: 4 ペイロードすべてで kuraokami が最速（0.213〜0.247 秒）、alacritty が次点、Fluorite と kitty が続いた。Fluorite は起動が遅い（約 0.23 秒）。
- **起動**: alacritty と kuraokami は `--version` が数ミリ秒。Fluorite はウィンドウ起動に約 0.23 秒かかる（本計測の起動行）。
- **メモリ**: kuraokami が最少（109 MB）、Fluorite が最多（195 MB）。
- **アイドル**: alacritty と kuraokami は 0 ms、Fluorite は 120 ms。
- **機能**: 本計測で確認できた範囲では、kitty と kuraokami が機能数で多く、alacritty は機能を絞った設計、Fluorite は alacritty 準拠（タブ・分割なし）。

本報告の数値は、Wayland・既定の compositor 設定・単一ハードウェアでの一回の計測に基づく。他の環境に一般化するには、再計測が必要。

---

## 6. 未実施・未検証の一覧

- キー入力遅延（Typometer 方式）: **未実施**（機材なし）
- IME（fcitx5 実機変換）: **未検証**
- kitty の OSC 52 読み取り（確認つき）: **未検証**（確認操作が必要）
- Fluorite / kuraokami / alacritty / kitty の書記素・リガチャの見た目: **未検証**（描画の目視確認が必要）
- クラッシュ: 全 100 回の wall 計測で終了コード 0。coredumpctl は照会していない（クラッシュは観測していない）
- kuraokami の列数（120x40）: 設定項目がなく**反映していない**

---

## 7. 生データと再現手順

| 成果物 | 場所 |
|---|---|
| 本報告書 | `/home/user/term-compare/report-terminal-compare.md` |
| 生データ（JSON） | `/home/user/term-compare/results/raw-data.json` |
| Phase 2 生 CSV | `/home/user/term-compare/results/phase2-raw.csv` |
| Phase 3 生データ | `/home/user/term-compare/results/phase3/` |
| 環境記録 | `/home/user/term-compare/results/env.txt` |
| ペイロード生成スクリプト | `/home/user/term-compare/scripts/gen_payloads.py` |
| ペイロード MD5 | `/home/user/term-compare/payloads/MD5SUMS` |
| 起動確認 | `scripts/check-launch.sh` |
| 機能プローブ | `scripts/probe_features.py`、`scripts/run_probe.sh` |
| OSC 52 再試験 | `scripts/osc52_write_test_nopreset.py` |
| Phase 2 計測 | `scripts/bench_wall.sh` |
| Phase 3 計測 | `scripts/bench_resources.sh`、`scripts/bench_rss.sh`（RSS 再計測） |
| 集計 | `scripts/build_raw_json.py` |

MD5（4 ペイロード）:
```
6b61b9f58a807abbd36f8aa1905f1f95  01-ascii-lf.bin
651360bfa7956b8fe2a84b230d391042  02-sgr-jp.bin
add87b3c0eaaf1c3e13ad701c2101af2  03-fullscreen-scroll.bin
bb42746d0631b3d1662426ddc62d00bb  04-sgr-dense-sync.bin
```

Fluorite リポジトリへの commit / push は行っていない。
