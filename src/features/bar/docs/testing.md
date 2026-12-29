# タスク棒機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/dragDates.ts` と `model/dragDates.test.ts`）。いま 1 対 1 があるのは `dragDates`、`timelineDragCommit`、`timelineDragDatePreviews`、`timelineDragDateChipMetrics`、`timelineVisibleBarObstacles`、`excelBar`、`taskBarLayout`、`timelineBarResize`、`useTimelineBarResize`、`useTimelineTaskBarMove`、`useTimelineDragDates`、`TimelineBarResizeHandlePair`（`TimelineBarResizeHandlePair.dom.test.tsx`）、`TimelineDragDateLabels`（`TimelineDragDateLabels.dom.test.tsx`）、`timelineBarResizeHit`、`TimelineTaskBar`（`TimelineTaskBar.dom.test.tsx`）、`TimelineResizeHandles`（`TimelineResizeHandles.dom.test.tsx`）です。

まだ 1 対 1 が無いのは、次の本番ファイルです。

- `components/TimelineTaskBar.tsx`
- `components/TimelineResizeHandles.tsx`

`TimelineTaskBar.tsx` と `TimelineResizeHandles.tsx` には、1 対 1 の DOM 試験（`TimelineTaskBar.dom.test.tsx` と `TimelineResizeHandles.dom.test.tsx`）はありますが、棒描画全体を見る 1 対 1 はまだありません。4b で足す予定です。共有取っ手部品は `TimelineBarResizeHandlePair.dom.test.tsx` が対応します。

`test/` 配下の共有ハーネスは、まだタスク棒機能にはありません。

## 機能外に残す煙試験

棒だけを深く試すわけではないが、モジュールの export を確認する試験は、引き続きホスト側に置きます。

- `src/components/timeline/timelineTaskBars.test.ts` — `TimelineTaskBar`、`TimelineResizeHandles`、リサイズ当たりヘルパの export
- `src/components/timeline/timelineT5Modules.test.ts` — `timelineDragDateChipMetrics` など T5 配線の export
- `src/components/timeline/timelinePointerLayers.test.ts` — `TimelineDragDateLabels` とリンク系 Konva 部品の export

吹き出しの chrome 試験や MCP 試験で棒ホバーを触るものは、機能外のままです。

## 主 FT・spec-units・ft-map（未配置）

仕様単位カタログ（`docs/spec-units.json`）、`src/features/bar/feature-tests/`、および `docs/ft-map.md` は、この構造移動 PR ではまだ置きません。他機能と同じ型で後続 PR が置くときは、試験の `// spec:` と `npm run check:feature-ft-map` を使う想定です。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/bar/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。共有の `src/model/chartHitTest.test.ts` や `src/model/timelineLiveAnchors.test.ts` などは一覧の対象です。