# 前後の依存線部品の置き場所

前後の依存線機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/dependencyGraph.ts`、`model/dependencyLineGeometry.ts`、`model/htmlDependencyLine.ts`、`model/timelineLinkPolylines.ts`、`model/timelineLinkPreviewPoints.ts`、`model/timelineLinkPointerClick.ts`、`model/excelConnector.ts` | 前後の依存グラフ（`dependencyGraph.ts`）、折れ線座標と当たりと経路上の点（`dependencyLineGeometry.ts`）、HTML / SVG 書き出し用の前後折れ線と矢印 marker（`htmlDependencyLine.ts`）、画面用の折れ線座標（`timelineLinkPolylines.ts`）、系統モードのプレビュー座標（`timelineLinkPreviewPoints.ts`）、リンク先クリック判定（`timelineLinkPointerClick.ts`）、Excel のコネクタ種類と色と折れ位置（`excelConnector.ts`） |
| hooks | `hooks/useTimelineLinkGesture.ts` | 系統モードの押下、スクロール、対象クリック |
| components | `components/TimelinePredecessorLinks.tsx` | チャート上の前後関係の矢印と系統プレビュー矢印を Konva で描く |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 座標

画面の折れ線は、本機能の linkPoints と linkRight を使います。HTML の縦は、縦スクロールが無いので `contentYToViewportY(row.y, 0)` です。線の太さは `LINK_STROKE_WIDTH` と `LINK_BROKEN_STROKE_WIDTH` です。系統と listTasks は、src/model/dependencies.ts に残っています。src/features/dependency-line/ には、イナズマ線と同様に chart-space のフォルダ全体ガードを掛けます。

## 共有に残すもの

次は `src/features/dependency-line/` の外に残り、本機能から export されるモジュールをホストや書き出しが呼びます。

- **タイムライン組み立て** — `Timeline.tsx` と `TimelineChartBodyStage.tsx` が座標列と `TimelinePredecessorLinks` を載せる
- **書き出し** — `src/model/exportHtml.ts`、`src/model/exportExcel.ts`
- **系統と listTasks** — `src/model/dependencies.ts`
- **当たり判定とライブ端点** — `src/model/chartHitTest.ts`、`src/model/timelineLiveAnchors.ts`
- **線を引くモードの共有判定** — `src/model/chartLinkMode.ts`
- **繋がりの弧** — VIEW-15 の繋がりは本機能に含めない

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。