# v8-deep-verify

適応型ソート v8 の深掘り検証と v9 の実験コード・生データ。結果と再現手順はリポジトリ直下の
`claude-duet-v8-deep-verify-20261215.md`（付録A・B）を参照。

- Node v22 で動く（依存パッケージなし）。`node test.js` で正しさを確認してから各 `exp*.js` を実行する。
- 実時間の入力データ（約32MB）はリポジトリに入れていない。`node timing/make_data.js <出力先>` で同じものを作り直せる。
- `results/cache_*.json` は計算済みの比較回数。消しても同じ値が再計算される。
