# v6ロジック検証レポート (2026-12-15)

## 概要
Claude duetのレポートで提案されたv6ロジック（局所プローブ追加）を実装し、18パターンで検証。結果: **17/18 ヒット**。

## v6ロジック

v5の3ブロック標本(240点)に加え、ランダムな位置から長さ8の連続窓を32個読む局所プローブ(隣接比較224回)を追加。

局所プローブ指標:
- turn: 隣接3点で向きが変わる割合
- descLoc: 隣接2点が降順である割合
- winv: 窓内の全ペア転倒率

選択ロジック:
```
if (invRatio*(n-1)/2 < log2(n)-2 && avgRun > 100 && winv < 0.35) → 挿入
else if (turn > 0.3) → マージ          // alternating対策
else if (降順優勢) → avgRun > 2*minrun ? Timsort風 : マージ  // near_rev対策
else if (maxRun > 40 || ... || turn < 1/minrun) → Timsort風
else → マージ
```

## 結果 (N=5000)

| パターン | turn | winv | 選択 | 最速 | 結果 |
|---|---|---|---|---|---|
| sorted | 0.00 | 0.000 | 挿入 | 挿入 | ✅ |
| nearly1 | 0.02 | 0.004 | Timsort風 | Timsort風 | ✅ |
| nearly2 | 0.05 | 0.032 | Timsort風 | Timsort風 | ✅ |
| nearly5 | 0.17 | 0.081 | Timsort風 | Timsort風 | ✅ |
| nearly10 | 0.29 | 0.171 | マージ | マージ | ✅ |
| random | 0.61 | 0.484 | マージ | マージ | ✅ |
| rev | 0.00 | 1.000 | Timsort風 | Timsort風 | ✅ |
| near_rev | 0.05 | 0.970 | マージ | マージ | ✅ (v5は外れ) |
| few | 0.62 | 0.458 | マージ | マージ | ✅ |
| saw | 0.01 | 0.016 | Timsort風 | マージ | ❌ |
| organ | 0.00 | 0.500 | Timsort風 | Timsort風 | ✅ |
| pipeorgan | 0.00 | 0.656 | Timsort風 | Timsort風 | ✅ |
| blocks | 0.63 | 0.518 | マージ | マージ | ✅ |
| halfsorted | 0.01 | 0.008 | Timsort風 | Timsort風 | ✅ |
| shuffled_runs | 0.70 | 0.507 | マージ | マージ | ✅ |
| rotated | 0.00 | 0.000 | Timsort風 | Timsort風 | ✅ |
| ksorted | 0.65 | 0.441 | マージ | マージ | ✅ |
| alternating | 1.00 | 0.509 | マージ | マージ | ✅ (v5は外れ) |

## 改善点
- near_rev と alternating の両方を正しくマージに振れた (v5は両方外れ)
- 残る外れは saw のみ。turn=0.01と低くTimsort風に振られたがマージが最速
- sawは周期30ののこぎり波で、局所的には整列に見える(winv低い)がマクロ転倒率が高い特徴

##ヒット率: 17/18 (94.4%)
