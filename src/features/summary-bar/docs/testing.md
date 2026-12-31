# 親バー機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/summary.ts` と `model/summary.test.ts`）。いま 1 対 1 があるのは `summary`、`htmlSummaryBar`、`excelSummaryBar`、`TimelineSummaryBar`（`TimelineSummaryBar.dom.test.tsx`）です。

`TimelineSummaryBar.dom.test.tsx` は、途切れた親バーで塗り Rect が 2 つ（幅 10 と 20）、点線の Line が 1 つ、角の Line を含めて Line が 3 つ、グループ自身とその中がドラッグできないことを見ます。つながった親バーでは、同じ準備で先に点線が出ることを見てから、Rect が 1 つで幅 20、点線が無く、角の Line が 2 つ残ることを見ます。

`test/` 配下の共有ハーネスは、まだ親バー機能にはありません。

## 機能外に残す試験

親バーだけを深く試すわけではないが、親バーを含む経路を確認する試験は、引き続きホスト側や書き出し側に置きます。

- `src/components/timeline/timelineTaskBars.test.ts` — `TimelineSummaryBar` などの export
- `src/features/export/model/exportHtml.test.ts` — HTML payload に親バー区間が載ること
- `src/features/export/model/exportExcel.test.ts` — Excel payload に親バー形状が載ること
- `src/features/row/model/rows.test.ts` — 可視行への summary 列の組み立て
- ブラウザ回帰（`e2e/browser-regression/`）— チャート上の親バー表示

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/summary-bar/feature-tests/` 直下にはありません。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/summary-bar/docs/spec-units.json`、15 単位）です。主 FT がある単位は 15 です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（親バーを含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 4 ファイルです。`src/features/summary-bar/model/summary.test.ts`、`src/features/summary-bar/model/htmlSummaryBar.test.ts`、`src/features/summary-bar/model/excelSummaryBar.test.ts`、`src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は無い（回帰試験 0 本）です。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/summary-bar/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。