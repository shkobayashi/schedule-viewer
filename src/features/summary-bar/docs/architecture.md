# 親バー部品の置き場所

親バー機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/` と `operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/summary.ts`、`model/htmlSummaryBar.ts`、`model/excelSummaryBar.ts` | 子期間の結合と親バーの開始・終了・塗り区間、高さと両端キャップと画面・HTML が使う配置（`summary.ts`）、HTML / SVG 書き出し用の塗り・点線・角（`htmlSummaryBar.ts`）、Excel 用の区間・点線・角（`excelSummaryBar.ts`） |
| components | `components/TimelineSummaryBar.tsx` | カテゴリ・グループ・見出し行の親バーを Konva で描く |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 座標

親バーの横位置は、ホストが渡す `dateToX` をそのまま使います。`src/features/summary-bar/` には、タスク棒機能と同様に chart-space のフォルダ全体ガードを掛けます（[eslint.config.js](../../../../eslint.config.js) と [scripts/eslint-rules/chart-space/guard-context.js](../../../../scripts/eslint-rules/chart-space/guard-context.js)）。

## 共有に残すもの

次は `src/features/summary-bar/` の外に残り、本機能から export されるモジュールをホストや書き出しが呼びます。

- **タイムライン組み立て** — `Timeline.tsx` と `TimelineChartBodyStage.tsx` が `TimelineSummaryBar` を載せる
- **書き出し** — `src/features/export/model/exportHtml.ts`、`src/features/export/model/exportExcel.ts`
- **可視行型** — `src/features/row/model/visibleRow.ts`
- **可視行と summary 列** — `src/features/row/model/rows.ts`
- **日付チップ避け** — `src/features/bar/model/timelineVisibleBarObstacles.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。