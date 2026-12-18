# SLM BF16・Q8_0量子化比較

公式BF16と既存Q8_0のGGUF weightsを、同一のllama.cpp CPU条件で比較するスクリプトです。

## ファイル

- `run-bf16-quantization-compare.py`: 比較処理の本体
- このREADME: 実行条件と検証範囲の記録

## 実行条件

次の既存ファイルが必要です。

- llama.cpp build `13470`、commit `775593b4b` の `llama-server`
- 以前のローカル実測と同じcustom Jinja template
- `$HOME/models/smoke-request.json`
  - SHA-256: `6936d501640926abbad5f621975c6db088c0d8bf4db44760572926031c057ead`
- `$HOME/models/smoke-request-t0.json`
  - SHA-256: `bbda79c0a6ef00f7608ef1b26a3ebf5716504be9409b52761da51cc3712b9072`
- `$HOME/models/Ministral-3-3B-Instruct-2512-Q8_0.gguf`
  - サイズ: `3,652,204,704` bytes
  - SHA-256: `8c2b72eb5861304fcfd5e82f1eddd6efa4115737f4239fd216a028a8852413ef`

BF16は次を固定しています。

- ファイル: `$HOME/models/Ministral-3-3B-Instruct-2512-BF16.gguf`
- revision: `eb599d408350ea2bb60452cb86be7c7b2fc28227`
- サイズ: `6,866,745,504` bytes
- SHA-256: `17ef932bea952e007f9dad63151da5699132ec513d1033d618df7382e24aa3ee`

BF16が無い場合だけ取得し、サイズとSHA-256を検証してから `.part` を本ファイル名へ変更します。既存のモデルと出力は上書きしません。

Python標準ライブラリだけを使います。BF16が既にある場合、model取得のための通信は不要です。

## 実行方法

```bash
LLAMA_SERVER=/existing/llama-server \
TEMPLATE_FILE=/existing/custom-template.jinja \
python3 run-bf16-quantization-compare.py
```

省略可能な環境変数です。

- `MODEL_DIR`: 既定は `$HOME/models`
- `OUT`: 新しい出力ディレクトリ。既定は `MODEL_DIR` 配下の新規一時ディレクトリ
- `Q8_MODEL`: 既存Q8_0の位置を変える場合に指定
- `BF16_MODEL`: BF16の位置を変える場合に指定

凍結した2 requestをBF16とQ8_0へ1回ずつ送り、計4回だけローカル生成します。build、commit、CPU `--gpu-layers 0`、context `4096`、loopback host、custom template、requestを固定し、変えるのはローカルに保存した重みの精度だけです。

## 検証とguard

配布するscriptのSHA-256です。

```text
eda0e25ef8493501a03eb6d87859baf880ca2cd3619ce316eab405aca760a142
```

- `py_compile`: 合格
- mock flowとdownload guard: 12項目合格
- セキュリティパターン検査: 危険なパターンを検出せず
- subprocessはargument listで呼び、shellを使わない
- 接続先は `127.0.0.1` と、版を固定したHTTPSだけに限定
- 破損したダウンロードを最終モデルファイルへしない

実行時は、凍結request hashes、binary build/commit、modelサイズ/SHA-256、描画済みprompt hash、raw/chat IDs/pieces、生成時の `prompt_tokens=31`、新規出力ディレクトリ、サーバー終了を検査します。

mockの合格は、実測の重みによる生成や比較の成功を意味しません。

## 限界

- 2026-12-19時点で、実測用の重みについて、BF16のダウンロード、生成、比較は未実施です。
- 単一smoke inputの2 requestだけを比較し、他inputへ一般化しません。
- 元のmodel configurationにはstatic FP8 quantizationがあります。この比較はホスト版のFP8 weights/runtimeを完全には再現しません。
- ホスト版runtimeのtoken ID同一性は未検証です。
- ホスト版への問い合わせと144呼出しの本測定は行いません。
- 既存の凍結request、結果、hash、登録を変更しません。

## 参照

- [GGUF file metadata](https://huggingface.co/api/models/mistralai/Ministral-3-3B-Instruct-2512-GGUF/tree/main)
- [元のmodel configuration](https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512/raw/main/config.json)
- [使用commitのllama.cpp server README](https://raw.githubusercontent.com/ggml-org/llama.cpp/775593b4b/tools/server/README.md)
