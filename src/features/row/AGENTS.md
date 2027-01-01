# 行機能（`src/features/row/`）

行の可視判定、固定見出し、並べ替え位置、固定親行の描画に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Timeline.tsx`、`src/features/sidebar/components/Sidebar.tsx`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。確定は `src/core/schedule/documentCommit.ts` の型で受け取り、`document` の hooks は読まない。`components/` は本機能の `model/` と core、shared を読んでよい。`io/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。行の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウントとポインタホスト** — 一覧とチャートへの行の載せ方はホスト側。握りドラッグの状態機械は `hooks/useSidebarRowReorder.ts`。`App.tsx` が `viewportRef` を所有しこの hook を呼び、戻りを `src/features/sidebar/components/Sidebar.tsx` に渡す。`src/features/sidebar/components/Sidebar.tsx` は行のマウントとゴースト・挿入マーカーの描画を担う。固定見出しの段の配線は `hooks/useStickyRowLayout.ts`、選択行の縦スクロールは `App.tsx`
- **文書確定** — `useSchedule.ts` が並べ替えのプレビューと確定のフックを呼び、core の確定型を渡す
- **絞り込み判定** — `src/features/filter/model/taskFilters.ts`。可視行の組み立ては本機能の `model/rows.ts` がこれを呼ぶ
- **タスク検索** — `src/features/task-edit/model/tasks.ts` の `findTaskById`
- **行の高さトークン** — 画面の倍率付き高さは `src/features/settings/model/layoutSizes.ts`。`computeVisibleRows` の既定値は同じファイルの `LAYOUT_ROW_HEIGHT` である
- **親行の要約棒** — 固定親行の描画部品と本体グリッドの組み立てはホストが渡す。要約棒の組み立ては `src/features/summary-bar/`
- **吹き出し** — `speech-bubble` は本機能の公開 `model/` のみ import してよい（eslint の一覧に従う）

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/row/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/outlineTaskOrder.ts` にも、1 対 1 の試験ファイルがある。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

主 FT は `src/features/row/feature-tests/` 直下に置く。NAV-04 の折りたたみ三角を扱う DOM 主 FT が 1 本（`RowCollapse.dom.test.tsx`）ある。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/row/docs/spec-units.json`、25 単位）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 9 ファイルである。`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`。これらの `// spec:` も対応の正本に含む。

アプリ横断の DOM 試験やホスト試験で行の文脈を含むもの（`src/app/layout/timeline/timelineT5Modules.test.ts`、`src/components/searchErrorKeys.dom.test.tsx`、吹き出しの chrome 試験など）は機能外のままである。`feature-tests/regression/` は空でよい（回帰試験 0 本）。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/TimelineStickyParentRows.tsx](components/TimelineStickyParentRows.tsx) | スクロールで固定する親行のチャート描画内容を組み立てる。 |
| [hooks/useRowReorderPreview.ts](hooks/useRowReorderPreview.ts) | 並べ替えのプレビュー対象を保持し、開始と取り消しを扱う。 |
| [hooks/useScheduleRowReorder.ts](hooks/useScheduleRowReorder.ts) | 並べ替え中の仮の行と、離したときの確定を文書へ反映する。 |
| [hooks/useSidebarRowReorder.ts](hooks/useSidebarRowReorder.ts) | 左一覧の握りドラッグによる行の並べ替え開始、プレビュー、確定、取り消しを扱う。 |
| [hooks/useStickyRowLayout.ts](hooks/useStickyRowLayout.ts) | 可視行と縦スクロールから、固定見出しの段を組み立てる。 |
| [model/categoryOrder.ts](model/categoryOrder.ts) | カテゴリの並べ替え可否、挿入位置、縦範囲を扱う。 |
| [model/groupOrder.ts](model/groupOrder.ts) | グループの並べ替え可否、挿入位置、ドロップ先を扱う。 |
| [model/outlineTaskOrder.ts](model/outlineTaskOrder.ts) | アウトライン上のタスク並べ替え可否とドロップ先を扱う。 |
| [model/reorderDragBlock.ts](model/reorderDragBlock.ts) | 並べ替えドラッグの半透明塊に含める可視行を返す。 |
| [model/rows.ts](model/rows.ts) | 可視行の組み立てと折りたたみキーを扱う。 |
| [model/stickyRows.ts](model/stickyRows.ts) | 固定見出しの段と、選択行を見せる縦スクロール位置を計算する。 |
| [model/taskOrder.ts](model/taskOrder.ts) | グループ内タスクの並べ替え可否、挿入位置、握りの移動判定を扱う。 |
| [model/visibleRow.ts](model/visibleRow.ts) | タイムラインと一覧で共有する可視行の型を置く。 |
<!-- feature-file-index:end -->