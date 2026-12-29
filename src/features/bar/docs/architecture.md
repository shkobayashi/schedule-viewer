# タスク棒部品の置き場所

タスク棒機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/taskBarLayout.ts`、`model/taskBarInsideLabel.ts`、`model/dragDates.ts`、`model/timelineDragCommit.ts`、`model/timelineBarResize.ts` ほか `model/*.ts` | 棒矩形とアンカー、ドラッグ日付の幾何とチップ配置、確定の世代判定、リサイズ取っ手の寸法とドラッグ後の左端・幅、見える棒の障害矩形、Excel 用の棒ピクセル、バーの中の名前の省略と未確定バーの抜き矩形 |
| hooks | `hooks/useTimelineDragDates.ts`、`hooks/useTimelineBarResize.ts`、`hooks/useTimelineTaskBarMove.ts` | ドラッグ幾何から日付プレビュー列への配線と Escape 取り消し・ドラッグ中フラグ、左右取っ手のドラッグ・確定・取り消し・未選択時の MCP 世代ガード、棒本体の移動ドラッグ・確定・取り消し・MCP 世代ガード |
| components | `components/TimelineTaskBar.tsx`、`TimelineResizeHandles.tsx`、`TimelineBarResizeHandlePair.tsx`、`TimelineDragDateLabels.tsx`、`timelineBarResizeHit.ts` | 棒本体の Konva 描画とポインタ、未選択・選択中オーバーレイへの共有取っ手の描画、日付チップの描画、取っ手の排他当たり |

## 棒本体とリサイズ取っ手

`TimelineTaskBar` は、棒が未選択のときだけ共有部品 `TimelineBarResizeHandlePair` にリサイズ取っ手を載せます。棒本体の移動ドラッグ・確定・取り消しは `useTimelineTaskBarMove` に任せ、選択・ダブルクリック・リンク・パン・端の当たり判定はこの部品に残ります。

`TimelineResizeHandles` は、選択中のタスクに重ねるオーバーレイです。同じ `TimelineBarResizeHandlePair` で取っ手を描き、選択中オーバーレイのグループ右クリックはここに残します。

ホスト（`TimelineChartBodyStage` など）が、選択中の行にだけ `TimelineResizeHandles` を載せる分担は、この PR では変えません。

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 座標

日付の幅、行の縦位置、取っ手の Stage 絶対座標は、chart-space の変換と読み取りだけを使います。一日幅の割り算は `chartPxToDays`、確定後の横位置は `chartDaysToPx`、見える行の y は `contentYToViewportY`、親 Group の絶対座標は `readKonvaAbsolutePosition` です。ホストが渡す `dateToX` はそのまま使います。親行の要約棒はこの機能の外に残るので、この座標の移行対象に含めません。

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