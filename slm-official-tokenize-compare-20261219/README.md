# SLM公式tokenizer照合

Fedora機に保存済みのローカルtokenization結果と、公式 `mistral-common` の参照値を比較するスクリプトです。

## ファイル

- `run-official-tokenize-compare.sh`: 比較処理の本体
- このREADME: 実行条件と検証範囲の記録

## 実行条件

次の2ファイルが既存の位置にあり、内容が凍結済みのSHA-256と一致することが必要です。

- `$HOME/models/smoke-request.json`
  - SHA-256: `6936d501640926abbad5f621975c6db088c0d8bf4db44760572926031c057ead`
- `$HOME/models/tokenize-compare/summary.json`
  - SHA-256: `14343edaab525640d55b0c57cf7576ab8e8eedebd87758a756825969366c7a9e`

Python 3.11以上3.16未満と、パッケージ取得およびmodel repositoryへの通信が必要です。

## 実行方法

```bash
bash run-official-tokenize-compare.sh
```

スクリプトは次を行います。

1. `$HOME/.venvs/mistral-common-1.13.1` を作り、`mistral-common[hf-hub]==1.13.1` を導入する
2. `mistralai/Ministral-3-3B-Instruct-2512` の revision `d07744a1b69c36ce86636d90ac03c7ca710d40d4` から `tekken.json` を取得する
3. `tekken.json` のSHA-256が `600bb27946565481ecf51ba8aee252e49b9a68507866080ac9c30185bb312843` と一致することを確認する
4. raw入力とchat completionのIDs、pieces、textを保存し、凍結済みローカル結果と比較する
5. 新しい一時出力ディレクトリへ結果を書き出し、全文とSHA-256を表示する

既存のローカルsummaryは読み取り専用です。生成、クラウド側token数の取得、144呼出しの本測定は行いません。

## 検証済み範囲

2026-12-19時点で、配布するscriptのSHA-256は次です。

```text
c83d6b0ed086a74c807ec7302311e07c824d01d21d065e2f077f492180133c63
```

- `bash -n`: 合格
- 埋め込みPythonの `py_compile`: 合格
- mockを用いた比較フロー: 19項目合格

mockの合格は、公式tokenizerによる実測の成功を意味しません。

## 限界

- 公式参照値とローカル結果が一致しても、ホスト側実行環境のtoken IDsを直接観測したことにはなりません。
- ホスト側実行環境との同一性は、別途観測するまで未検証です。
- 既存のローカル実測値は raw 28、`add_special=false` 30、`add_special=true` 31です。
- 31は `<s>` + `[INST]` + raw 28 + `[/INST]` で説明できますが、tokenizationが答えの差の原因とも、完全に除外されたとも未確定です。

## 参照

- [mistral-common tokenizer usage](https://mistralai.github.io/mistral-common/usage/tokenizers/)
- [MistralTokenizer reference](https://mistralai.github.io/mistral-common/code_reference/mistral_common/tokens/tokenizers/mistral/)
- [mistral-common 1.13.1 on PyPI](https://pypi.org/project/mistral-common/1.13.1/)
- [Ministral-3-3B-Instruct-2512 model repository](https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512/tree/main)
