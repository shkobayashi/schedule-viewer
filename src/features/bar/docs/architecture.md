# タスク棒部品の置き場所

タスク棒機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/taskBarLayout.ts`、`model/dragDates.ts`、`model/timelineDragCommit.ts` ほか `model/*.ts` | 棒矩形とアンカー、ドラッグ日付の幾何とチップ配置、確定の世代判定、見える棒の障害矩形、Excel 用の棒ピクセル |
| hooks | `hooks/useTimelineDragDates.ts` | ドラッグ幾何から日付プレビュー列への配線、Escape 取り消し、ドラッグ中フラグ |
| components | `components/TimelineTaskBar.tsx`、`TimelineResizeHandles.tsx`、`TimelineDragDateLabels.tsx`、`timelineBarResizeHit.ts` | 棒本体の Konva 描画とポインタ、未選択棒のリサイズ取っ手、日付チップの描画、取っ手の排他当たり |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 共有に残すもの

次は `src/features/bar/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **親行の要約棒** — `TimelineSummaryBar` と `src/model/summaryBarLayout.ts`（集約行の細い棒）
- **タイムライン組み立て** — `App.tsx` がアンカー生成を配線し、`Timeline.tsx` と `TimelineChartBodyStage.tsx` が棒・取っ手・日付ラベルを載せ、ポインタとドラッグ状態を渡す
- **ドラッグ中のライブアンカー** — `src/model/timelineLiveAnchors.ts`（リンク・説明・吹き出しが参照）
- **棒ラベル文言** — `src/model/connections.ts` の `taskBarChartLabelStrings` など
- **当たり判定** — `src/model/chartHitTest.ts`（リサイズ端、ドラッグしきい値、取っ手幅）
- **棒の色と幅** — `src/model/timeline.ts` の `barColors`・`taskBarWidthPx` など
- **チャート横断の矩形型と菱形** — 共有 `src/model/taskBarLayout.ts` の `TaskBarBodyRect`、`dateColumnRectInHeader`、マイルストン菱形の中心座標
- **日付チップの文字枠サイズ** — 共有 `src/model/dragDateChipSize.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。