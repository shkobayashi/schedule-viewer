# タスク棒機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/dragDates.ts` と `model/dragDates.test.ts`）。いま 1 対 1 があるのは `dragDates`、`timelineDragCommit`、`timelineDragDatePreviews`、`timelineDragDateChipMetrics`、`timelineVisibleBarObstacles`、`excelBar`、`taskBarLayout`、`timelineBarResize`、`useTimelineBarResize`、`useTimelineTaskBarMove`、`useTimelineDragDates`、`TimelineBarResizeHandlePair`（`TimelineBarResizeHandlePair.dom.test.tsx`）、`TimelineDragDateLabels`（`TimelineDragDateLabels.dom.test.tsx`）、`timelineBarResizeHit`、`TimelineTaskBar`（`TimelineTaskBar.dom.test.tsx`）、`TimelineResizeHandles`（`TimelineResizeHandles.dom.test.tsx`）です。

1 対 1 が無い本番ファイルは、いまはありません。

`TimelineTaskBar.dom.test.tsx` は、取っ手の有無に加えて、開始 `2026-04-02` の棒のグループ x 10、本体幅 30、進捗 40 の塗り幅 12、日表示で Text が 1 つで x 34 であること、dragWidth 80 で Text が 2 つで x 6 と x 84 であることを見ます。未確定の棒では、斜線のあと進捗の帯より前に抜き矩形があり、ダークでは地の色 `#2e3344` であること、幅に収まらない内側の名前が「…」で切れること、棒の高さ 14 でも余白が 2px であること、内側の名前が無いときは同じ準備で先に抜きが出ることを見てから抜きが無いことを見ます。`TimelineResizeHandles.dom.test.tsx` は、取っ手が 2 つあることを先に見てから、同じ開始日のグループ x 10 と最初の Rect の幅 30 を見ます。共有取っ手部品は `TimelineBarResizeHandlePair.dom.test.tsx` が対応します。

`test/` 配下の共有ハーネスは、まだタスク棒機能にはありません。

## 機能外に残す煙試験

棒だけを深く試すわけではないが、モジュールの export を確認する試験は、引き続きホスト側に置きます。

- `src/components/timeline/timelineTaskBars.test.ts` — `TimelineTaskBar`、`TimelineResizeHandles`、リサイズ当たりヘルパの export
- `src/components/timeline/timelineT5Modules.test.ts` — `timelineDragDateChipMetrics` など T5 配線の export
- `src/components/timeline/timelinePointerLayers.test.ts` — `TimelineDragDateLabels` とリンク系 Konva 部品の export

吹き出しの chrome 試験や MCP 試験で棒ホバーを触るものは、機能外のままです。

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/bar/feature-tests/` 直下にはありません。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/bar/docs/spec-units.json`、32 単位）です。主 FT がある単位は 30 です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（タスク棒を含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 13 ファイルです。`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は無い（回帰試験 0 本）です。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/bar/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。共有の `src/model/chartHitTest.test.ts` や `src/model/timelineLiveAnchors.test.ts` などは一覧の対象です。