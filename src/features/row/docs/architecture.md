# 行部品の置き場所

行機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/rows.ts`、`model/visibleRow.ts`、`model/reorderDragBlock.ts`、`model/stickyRows.ts`、`model/taskOrder.ts`、`model/groupOrder.ts`、`model/categoryOrder.ts`、`model/outlineTaskOrder.ts` | 可視行、折りたたみキー、並べ替えドラッグの塊、固定見出し、選択行の縦スクロール、カテゴリ・グループ・タスク・アウトラインタスクの並べ替え位置 |
| hooks | `hooks/useStickyRowLayout.ts`、`hooks/useSidebarRowReorder.ts`、`hooks/useRowReorderPreview.ts`、`hooks/useScheduleRowReorder.ts` | 固定見出しの段の配線。左一覧の握りドラッグによる並べ替えの開始・プレビュー・確定・取り消し。文書側の仮の行、確定、挿入マーカーの縦位置 |
| components | `components/TimelineStickyParentRows.tsx` | スクロールで固定する親行のチャート描画内容 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 共有に残すもの

次は `src/features/row/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **タイムラインと一覧の組み立て** — `Timeline.tsx` が固定親行を載せる。握りドラッグの状態機械は `hooks/useSidebarRowReorder.ts` で、`App.tsx` がこの hook を呼び `viewportRef` を所有する。`src/features/sidebar/components/Sidebar.tsx` は渡された結果を受け、行のマウントとゴースト・マーカーの描画を担う。固定見出しの段は `hooks/useStickyRowLayout.ts`、選択行の縦スクロールは `App.tsx` が配線する。並べ替えのプレビューと文書への確定は `hooks/useRowReorderPreview.ts` と `hooks/useScheduleRowReorder.ts` で、`useSchedule.ts` が呼ぶ
- **絞り込み判定** — `src/features/filter/model/taskFilters.ts`
- **タスク検索と文書操作** — `src/features/task-edit/model/tasks.ts`（`findTaskById` を含む）
- **行の高さトークン** — `src/features/settings/model/layoutSizes.ts`。`computeVisibleRows` の既定値は `LAYOUT_ROW_HEIGHT` である
- **スケジュール文書の型** — `src/core/schedule/types.ts`
- **親行の要約棒** — 固定親行の描画部品と本体グリッドの組み立てはホストが渡す。要約棒の組み立ては `src/features/summary-bar/`
- **吹き出し** — `speech-bubble` は公開 `model/` のみ参照可能

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。