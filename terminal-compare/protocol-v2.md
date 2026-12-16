# 端末比較 v2 プロトコル (正確比較)

v1 ([report-terminal-compare.md](report-terminal-compare.md)) の検収で判明した未統一要素を解消し、4 端末を額面通り比較するための手順書。主な変更は次の 3 点。

1. **窓寸法の実測と統一** (最重要。v1 では kuraokami のみ既定寸法のままだった)
2. **IME 検証の追加** (v1 では未実施)
3. **「起動差し引き」解釈の廃止** (生 wall のみ) と計測環境の記録

## 0. 固定条件 (v1 から継続)

- 対象: alacritty 0.17.0 / kitty 0.48.2 / Fluorite v0.1.0 (c5ffc07) / kuraokami 0.2.0 (b59f2d2)
- 機体: 同一機 (Fedora 45 KDE, Wayland, KWin 6.8.4, Ryzen 5 5600X, RX 5500 系)、他アプリ停止、XDG_CONFIG_HOME 隔離
- CPU governor: performance 固定。計測前に `scaling_governor` の実値を記録
- フォント: 全端末で JetBrainsMono Nerd Font Mono 12pt を明示指定 (kuraokami の既定に合わせる)
- ペイロード: v1 の `scripts/gen_payloads.py` を再利用 (変更禁止、MD5 を記録)
- 回転: 端末×ワークロードの順序を交互ローテーション 5 回、各 20 回計測

## 1. 窓寸法の統一 (今回の核心)

目標値は v1 と同じ **120x40 セル (4,800 セル)**。

### 1.1 起動時の寸法指定

| 端末 | 指定方法 |
|---|---|
| alacritty | `alacritty -o window.dimensions.columns=120 -o window.dimensions.lines=40` |
| kitty | `kitty --override initial_window_width=120c --override initial_window_height=40c` |
| Fluorite | alacritty 互換設定 `window.dimensions = { columns = 120, lines = 40 }` を `--config-file` で与える |
| kuraokami | cols/rows の設定項目が存在しないため、WM (KWin) で手動リサイズし、CSI 18 t の応答が 120x40 に最も近くなるよう調整 |

### 1.2 実セル数の実測 (全端末・全ワークロード)

計測の直前に端末内で CSI 18 t を送り、応答を記録して生 CSV の `window_cols` / `window_rows` 列に入れる。取得は各回の計測コマンド (端末の `-e` 内) の先頭で行う。

```bash
get_win_size() {
  # CSI 18 t → 応答 ESC[8;ROWS;COLSt (改行なし)
  local _head rows cols old
  old=$(stty -g)
  stty -echo -icanon min 0
  printf '\033[18t' > /dev/tty
  IFS=';' read -r -t 1 -d 't' _head rows cols < /dev/tty
  stty "$old"
  printf 'rows=%s cols=%s' "$rows" "$cols"
}

get_win_size > "$SIZE_LOG" 2>/dev/null   # 失敗時は下の stty で代替
stty size >> "$SIZE_LOG"                  # 出力: ROWS COLS
```

- CSI 18 t に応答しない端末は `stty size` の値で代用し、どちらで取ったかを記録する
- 窓寸法が端末間で一致していることを確認してから本採取する
- rows または cols が端末間で揃わない回は「窓寸法逸脱」として申告し、再実行する

### 1.3 kuraokami の扱い

kuraokami は窓の実ピクセルから `cols=(pane_w-2*pad)/cell_w` を毎回計算する方式 (cols/rows 設定なし、window-padding 既定 24px、窓の既定 960x600)。KWin のリサイズはピクセル刻みのため 120x40 に厳密一致しない可能性がある。

- 厳密一致しない場合は実セル数をそのまま記録し、**セルあたり処理時間 = wall 秒 / (cols*rows)** の正規化列を報告書に併記する
- 正規化列は参考値。本戦の順位は「実セル数が揃った回の生 wall」で判定する
- 揃わない回は参考値として分離する (検収基準 6 参照)

## 2. ワークロード

- v1 と同一の 4 種 (plain 16MiB / SGR+日本語 / 全画面スクロール / SGR 密集+2026) を再利用
- 中央値は**生 wall (起動込み)**。起動時間の差し引きは行わない (v1 検収で解釈不可と判定済み)
- 起動 (`-e true`) と `--version` p50 も再測定する

## 3. IME (v1 未実施)

fcitx5 (実機の既定) で次の 4 項目を各端末で手動検証し、「動く / 部分的 / 動かない」+ スクショで記録する。

1. ローマ字入力の preedit (未確定文字列) のインライン表示
2. 変換候補ウィンドウの表示と位置 (カーソル追従か)
3. 確定後の全角文字の描画
4. Esc キャンセル時の残骸の有無

補足:

- Fluorite v0.1.0 は IME preedit が既知の未対応。検証でその通りかを確認する
- OSC 52 は v1 の結果を引用する (alacritty は既定 OnlyCopy のため読み取り不可が正)

## 4. 計測環境の記録

- 各端末の描画バックエンドを環境表に明記する: alacritty (OpenGL ES, Wayland) / kitty (OpenGL) / Fluorite (OpenGL 3.3 core, GLFW) / kuraokami (SDL3 + OpenGL 3.3)
- vsync は各端末の既定のままとし、その旨を記録する (alacritty に vsync 指定は無し、kitty は `sync_to_monitor` 既定 yes、Fluorite/kuraokami は実装既定)
- 計測中のモニタ出力とリフレッシュレートを報告書に記録する
- 温度・バックグラウンドの影響は交互ローテーションで相殺する (v1 方式を維持)

## 5. RSS と idle

- ピーク RSS は v1 と同じ時点で採取し、**Fluorite の値には Boehm 初期ヒープ 128MiB (build.sbt GarbageCollectorConfig) が含まれる**旨の註記を必ず付ける
- RSS の伸び率 (1 分後・5 分後) を追加測定し、絶対値と併記する
- idle 60 秒の CPU に加えて「無操作 30 秒後にカーソル点滅が停止するか」を観察記録する (kuraokami は停止、Fluorite は現行では継続の想定)

## 6. 検収基準

- 生 CSV (`window_cols`, `window_rows` 列を含む) を必ず添付し、報告書の中央値と一致すること
- `rc != 0` の回は再実行、逸脱は全件申告 (v1 準拠)
- 本戦採用は「窓寸法が全端末で一致した回」のみ。揃わない回は参考値として分離する
- 報告書に各端末の実セル数と、セルあたり正規化の参考列を載せる
- 計測中の Fluorite repo への commit/push は禁止 (v1 準拠)

## 7. 成果物

- `report-terminal-compare-v2.md` (本プロトコルの結果)
- `results/phase2-raw-v2.csv` (既存生 CSV に `window_cols`, `window_rows`, `ime_preedit`, `ime_candidates`, `ime_commit`, `ime_cancel` の列を追加)
- `scripts/` は v1 の使い回し。`get_win_size()` の追加分のみパッチとして添付
