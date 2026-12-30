# 親バー機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/summary.ts` と `model/summary.test.ts`）。いま 1 対 1 があるのは `summary`、`htmlSummaryBar`、`excelSummaryBar`、`TimelineSummaryBar`（`TimelineSummaryBar.dom.test.tsx`）です。

`TimelineSummaryBar.dom.test.tsx` は、途切れた親バーで塗り Rect が 2 つ（幅 10 と 20）、点線の Line が 1 つ、角の Line を含めて Line が 3 つ、グループ自身とその中がドラッグできないことを見ます。つながった親バーでは、同じ準備で先に点線が出ることを見てから、Rect が 1 つで幅 20、点線が無く、角の Line が 2 つ残ることを見ます。

`test/` 配下の共有ハーネスは、まだ親バー機能にはありません。

## 機能外に残す試験

親バーだけを深く試すわけではないが、親バーを含む経路を確認する試験は、引き続きホスト側や書き出し側に置きます。

- `src/components/timeline/timelineTaskBars.test.ts` — `TimelineSummaryBar` などの export
- `src/model/exportHtml.test.ts` — HTML payload に親バー区間が載ること
- `src/model/exportExcel.test.ts` — Excel payload に親バー形状が載ること
- `src/features/row/model/rows.test.ts` — 可視行への summary 列の組み立て
- ブラウザ回帰（`e2e/browser-regression/`）— チャート上の親バー表示

## spec-units・ft-map

仕様単位カタログ（`spec-units.json`）と `ft-map.md` は、いまはまだ無い。足すときは別の変更で [architecture.md](architecture.md) と揃える。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/summary-bar/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。