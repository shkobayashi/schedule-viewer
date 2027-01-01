# タスク棒機能（`src/features/bar/`）

タスク棒に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Timeline.tsx`、`TimelineChartBodyStage.tsx`）。

## 層と依存

model・hooks・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/` を import しない。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。タスク棒の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウントとポインタホスト** — 棒の載せ方、ドラッグ日付の状態配線、未選択棒のリサイズ取っ手の分離描画
- **親行の要約棒** — `src/features/summary-bar/`（本機能の外）
- **リンクと吹き出しのアンカー** — 本機能の `model/timelineLiveAnchors.ts`、吹き出しの `chartBarBubbleLayout`
- **当たり判定と幅** — 本機能の `model/chartHitTest.ts`、`timeline.ts` の棒色と幅
- **棒ラベル文言** — 本機能の `model/chartTextMetrics.ts` のチャート内ラベル
- **菱形とヘッダー列矩形** — 共有 `src/shared/chart-space/model/taskBarLayout.ts` の `TaskBarBodyRect`・`dateColumnRectInHeader`・菱形
- **日付チップ寸法** — 共有 `src/shared/chart-space/model/dragDateChipSize.ts`

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/bar/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

主 FT は `src/features/bar/feature-tests/` 直下には無い。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/bar/docs/spec-units.json`、32 単位）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 13 ファイルである。`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`。これらの `// spec:` も対応の正本に含む。

アプリ横断の DOM 試験やホストの煙試験で棒の文脈を含むものは機能外のままである（[docs/testing.md](docs/testing.md) の一覧）。`feature-tests/regression/` は空でよい（回帰試験 0 本）。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/TimelineBarResizeHandlePair.tsx](components/TimelineBarResizeHandlePair.tsx) | タスク棒の左右リサイズ取っ手を描き、フックが渡すドラッグハンドラを配線する。 |
| [components/timelineBarResizeHit.ts](components/timelineBarResizeHit.ts) | 棒リサイズ取っ手の排他当たり領域を描き、クリックの伝播を止める。 |
| [components/TimelineDragDateLabels.tsx](components/TimelineDragDateLabels.tsx) | 棒ドラッグ中の開始日と終了日チップを Konva で重ねて描く。 |
| [components/TimelineResizeHandles.tsx](components/TimelineResizeHandles.tsx) | 選択中タスクに載るリサイズ取っ手オーバーレイを描き、ドラッグで期間を変える。 |
| [components/TimelineTaskBar.tsx](components/TimelineTaskBar.tsx) | チャート上のタスク棒を描き、選択・移動・リサイズ・リンク操作のポインタを扱う。 |
| [hooks/useTimelineBarResize.ts](hooks/useTimelineBarResize.ts) | タスク棒の左右リサイズ取っ手ドラッグと確定・キャンセル・MCP 世代ガードを扱う。 |
| [hooks/useTimelineDragDates.ts](hooks/useTimelineDragDates.ts) | 棒ドラッグの日付プレビュー状態と Escape 取り消し、障害矩形の配線を扱う。 |
| [hooks/useTimelineTaskBarMove.ts](hooks/useTimelineTaskBarMove.ts) | タスク棒本体のポインタ移動ドラッグと確定・キャンセル・MCP 世代ガードを扱う。 |
| [model/chartHitTest.ts](model/chartHitTest.ts) | チャート上の棒・菱形・線・空白の当たりと、操作を始める移動量を返す。 |
| [model/chartTextMetrics.ts](model/chartTextMetrics.ts) | チャート上の棒ラベル文言と文字幅の見積もりを返す。 |
| [model/dragDates.ts](model/dragDates.ts) | 棒ドラッグの幾何、日付プレビュー、日付チップの配置候補を純粋に計算する。 |
| [model/excelBar.ts](model/excelBar.ts) | Excel 書き出し用にタスク棒の列位置・幅・色とハッチを組み立てる。 |
| [model/hatch.ts](model/hatch.ts) | 未確定タスクバーの斜線色と、画面と書き出しが使う斜線パターンを返す。 |
| [model/taskBarLayout.ts](model/taskBarLayout.ts) | チャート本体座標でタスク棒の矩形とリンク用アンカーを TaskBar と同じ式で求める。 |
| [model/timelineBarResize.ts](model/timelineBarResize.ts) | タスク棒リサイズ取っ手の寸法とドラッグ位置から新しい左端・幅を求める純粋な式。 |
| [model/timelineDragCommit.ts](model/timelineDragCommit.ts) | MCP 読み取り中に世代が進んだあとの棒ドラッグ確定を抑止する。 |
| [model/timelineDragDateChipMetrics.ts](model/timelineDragDateChipMetrics.ts) | ヘッダー高さから棒ドラッグ日付チップの文字サイズと余白を求める。 |
| [model/timelineDragDatePreviews.ts](model/timelineDragDatePreviews.ts) | 棒と取っ手のドラッグ幾何から、表示用の日付プレビュー列を組み立てる。 |
| [model/timelineLiveAnchors.ts](model/timelineLiveAnchors.ts) | 可視行からチャート本体のタスク棒アンカーとリンク右端を返す。 |
| [model/timelineVisibleBarObstacles.ts](model/timelineVisibleBarObstacles.ts) | 日付チップ避け用に、見えているタスク棒と親棒の矩形を集める。 |
<!-- feature-file-index:end -->