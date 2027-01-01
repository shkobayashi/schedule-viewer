# 前後（VIEW-08）と繋がり（VIEW-15）の依存線部品の置き場所

前後（VIEW-08）と繋がり（VIEW-15）の依存線機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/dependencyGraph.ts`、`model/dependencyLineGeometry.ts`、`model/htmlDependencyLine.ts`、`model/timelineLinkPolylines.ts`、`model/timelineLinkPreviewPoints.ts`、`model/timelineLinkPointerClick.ts`、`model/excelConnector.ts`、`model/chartLinkMode.ts`、`model/connectionGraph.ts`、`model/connectionArcGeometry.ts`、`model/connectionArcLabelLayout.ts`、`model/timelinePreparedConnectionArcs.ts`、`model/excelConnectionCurve.ts`、`model/connectionScheduleDiff.ts`、`model/baselineDiffsConnections.ts` | 前後の依存グラフ（`dependencyGraph.ts`）、折れ線座標と当たりと経路上の点（`dependencyLineGeometry.ts`）、HTML / SVG 書き出し用の前後折れ線と矢印 marker（`htmlDependencyLine.ts`）、画面用の折れ線座標（`timelineLinkPolylines.ts`）、系統モードのプレビュー座標（`timelineLinkPreviewPoints.ts`）、リンク先クリック判定（`timelineLinkPointerClick.ts`）、Excel の前後コネクタ（`excelConnector.ts`）、線を引くモード（`chartLinkMode.ts`）、繋がりの組と検証（`connectionGraph.ts`）、繋がり円弧の幾何（`connectionArcGeometry.ts`）、繋がりラベル配置（`connectionArcLabelLayout.ts`）、画面用繋がり円弧の準備（`timelinePreparedConnectionArcs.ts`）、Excel の繋がり曲線（`excelConnectionCurve.ts`）、差分の繋がり行（`connectionScheduleDiff.ts`）、ベースライン差分の繋がり（`baselineDiffsConnections.ts`） |
| hooks | `hooks/useTimelineLinkGesture.ts`、`hooks/useDependencyLineMutations.ts` | 系統モードの押下、スクロール、対象クリック。前後関係と繋がりの追加、更新、削除の確定 |
| components | `components/TimelinePredecessorLinks.tsx`、`components/TimelineConnectionArcs.tsx`、`components/AddConnectionDialog.tsx`、`components/TaskConnectionSection.tsx` | チャート上の前後関係の矢印と系統プレビュー矢印（`TimelinePredecessorLinks.tsx`）、繋がり円弧とラベル（`TimelineConnectionArcs.tsx`）、繋がり追加ダイアログ（`AddConnectionDialog.tsx`）、タスク詳細の繋がり一覧（`TaskConnectionSection.tsx`） |
| operations | `operations/dependencyLineContextMenu.ts` | 前後関係と繋がりの線の右クリック項目 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 座標

画面の折れ線は、本機能の linkPoints と linkRight を使います。HTML の縦は、縦スクロールが無いので `contentYToViewportY(row.y, 0)` です。線の太さは `LINK_STROKE_WIDTH` と `LINK_BROKEN_STROKE_WIDTH` です。系統は `src/features/filter/model/dependencies.ts` にあり、`listTasks` は `src/core/schedule/listTasks.ts` にあります。src/features/dependency-line/ には、イナズマ線と同様に chart-space のフォルダ全体ガードを掛けます。

## 共有に残すもの

次は `src/features/dependency-line/` の外に残り、本機能から export されるモジュールをホストや書き出しが呼びます。

- **タイムライン組み立て** — `Timeline.tsx` と `TimelineChartBodyStage.tsx` が座標列と `TimelinePredecessorLinks`・`TimelineConnectionArcs` を載せる。前後関係と繋がりの確定は `hooks/useDependencyLineMutations.ts` で、`useSchedule.ts` が呼ぶ
- **書き出し** — `src/features/export/model/exportHtml.ts`、`src/features/export/model/exportExcel.ts`
- **系統** — `src/features/filter/model/dependencies.ts`
- **listTasks** — `src/core/schedule/listTasks.ts`
- **当たり判定とライブ端点** — `src/features/bar/model/chartHitTest.ts`、`src/features/bar/model/timelineLiveAnchors.ts`
- **混合試験** — `src/features/dependency-line/model/chartConnectionFromChart.test.ts`、`src/features/dependency-line/chartLinkSelectionDrift.dom.test.tsx`、`src/features/dependency-line/model/connections.test.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。