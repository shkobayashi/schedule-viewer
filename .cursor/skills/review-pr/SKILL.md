---
name: review-pr
description: >-
  builder ステップの返却を触った領域だけ照合するほか、別コンテキストでプルリクエスト全体をレビューする。
  全体の REVIEW.md やリポジトリ丸ごとのレビューには使わない。
---

# review-pr

## 二つの使い方

**(a) 計画親（builder 各ステップ）** — builder の返却を、差分が触れた [reference.md](reference.md) の見出し**だけ**読み、そこに書いた観点で照合する。

**(b) PR レビュー（別コンテキスト）** — プルリクエスト全体を読み、差分が触れた reference の各節を一通り見る。指摘は `仕様バグ` または `実装バグ` のラベルを付ける。同種の抜けが他にも無いか、兄弟箇所まで一渡り見る。

リポジトリ全体をまとめるレビューは [review-project](../review-project/SKILL.md) である。

## 着手前

- [AGENTS.md](../../../AGENTS.md) を読む。触った機能に `src/features/<feature>/AGENTS.md` があればそこから話題文書を開く。無ければ [agents-agent-index.md](../../../docs/agents-agent-index.md)「機能フォルダへ移す前の領域メモ」の対応表から、触った領域の `docs/feature-notes/` を読む。
- ファイルは編集しない。推測だけの指摘は書かない。場所と根拠（差分・引用）を付ける。
- Stryker 設定の対象フォルダを触った差分では、`npm run test:mutation:chart-space` を回し、生き残った改変が 0 件かを見る。

## 報告

- 指摘があるときは、直す内容を書く。再発を防ぐ検査（テスト・lint・スキーマ・既存 check）を先に足す方針も書く。
- 指摘が無いときは、その旨を書く。