# 左一覧部品の置き場所

左一覧機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/visibleRows.ts`、`model/columnChars.ts` | 見える行と内容の高さ、担当列とステータス列の文字数 |
| hooks | `hooks/useSidebarWidthResize.ts`、`hooks/useSidebarWheel.ts` | 一覧幅の境界のドラッグ・キー・ダブルクリック、一覧の上のホイール |
| components | `components/Sidebar.tsx`、`components/SidebarHeadingRow.tsx`、`components/SidebarTaskRow.tsx`、`components/SidebarDragGhost.tsx`、`components/SidebarName.tsx`、`components/RowGrip.tsx`、`components/CollapseButton.tsx`、`components/SidebarResizer.tsx`、`components/StatusSidebarCell.tsx`、`components/HierarchyGuideRail.tsx`、`components/TaskNoteButton.tsx` | 左一覧の行、カテゴリ行・グループ行・見出し行、タスク行、名前と進捗と TODO 件数、握り、折りたたみ三角、一覧幅のリサイズ、ステータス列、階層の縦線、ノートボタン、並べ替えゴースト |

いまの本番は components の `Sidebar.tsx`、`SidebarHeadingRow.tsx`、`SidebarTaskRow.tsx`、`SidebarDragGhost.tsx`、`SidebarName.tsx`、`RowGrip.tsx`、`CollapseButton.tsx`、`SidebarResizer.tsx`、`StatusSidebarCell.tsx`、`HierarchyGuideRail.tsx`、`TaskNoteButton.tsx` と、hooks の `hooks/useSidebarWidthResize.ts`、`hooks/useSidebarWheel.ts` です。`Sidebar.tsx` が行を組み立て、カテゴリ行・グループ行・見出し行は `SidebarHeadingRow.tsx` から、タスク行は `SidebarTaskRow.tsx` から、並べ替えゴーストは `SidebarDragGhost.tsx` から、名前は `SidebarName.tsx` から、一覧幅のリサイズは `SidebarResizer.tsx` から、一覧の上のホイール配線は `hooks/useSidebarWheel.ts` から import します。`Sidebar.tsx` は `src/shared/chart-space/model/chartVerticalMap.ts` の `contentYToViewportY` を読み、行レイヤの縦位置に使う。`SidebarResizer.tsx` は一覧幅の境界を描き、`hooks/useSidebarWidthResize.ts` を取り付けます。ゴーストは `SidebarDragGhost.tsx` が見出し行を `SidebarHeadingRow.tsx` から、タスク行を `SidebarTaskRow.tsx` から import します。タスク行は `SidebarTaskRow.tsx` が握りを `RowGrip.tsx` から、縦線を `HierarchyGuideRail.tsx` から、ノートを `TaskNoteButton.tsx` から、TODO 件数を `SidebarName.tsx` から、ステータス列を `StatusSidebarCell.tsx` から import します。見出し行は握りを `RowGrip.tsx` から、縦線を `HierarchyGuideRail.tsx` から、名前と進捗を `SidebarName.tsx` から import します。折りたたみ三角は `SidebarHeadingRow.tsx` が `CollapseButton.tsx` から import します。`Sidebar.tsx` は見える行と列幅の文字数を `model/visibleRows.ts` と `model/columnChars.ts` から読む。`columnChars.ts` は `src/model` の types と担当・ステータス文言（`assigneeDisplay`、`statusDisplay`）と、`src/core/catalog` の `memberTypes` と `statusCatalog` を読む。`visibleRows.ts` は `src/model/types` の `VisibleRow` と、`src/shared/chart-space/model/chartVerticalMap.ts` の `viewportYToContentY` を読む。`hooks/useSidebarWidthResize.ts` は React と `src/features/settings/model/sidebarWidth.ts` の `SIDEBAR_WIDTH_KEY_STEP` を import する。`hooks/useSidebarWheel.ts` は React だけを import する。hooks は components を import しない。

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 共有に残すもの

次は `src/features/sidebar/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウントと並べ替え配線** — `App.tsx` が `viewportRef`（`sidebarViewportRef`）を所有し `useSidebarRowReorder` を呼ぶ。`Sidebar.tsx` は hook の戻りを受け取り、握りと並べ替えゴーストを描く
- **可視行、固定段、並べ替え位置、握りドラッグの状態機械** — `src/features/row/`（`hooks/useSidebarRowReorder.ts`）
- **一覧の幅の計算と保存** — 計算は `src/features/settings/model/sidebarWidth.ts`。保存は `App.tsx` が `src/features/settings/io/sidebarWidth.ts` を呼ぶ。本機能は model だけを読む
- **階層の縦線の本数** — `src/model/hierarchyGuide.ts` の計算。描画は本機能の `components/HierarchyGuideRail.tsx`
- **担当とステータスの文言** — `src/features/catalogs/model/assigneeDisplay.ts`、`src/features/catalogs/model/statusDisplay.ts`
- **吹き出しの重ね** — `src/features/speech-bubble/`
- **マイルストン帯の高さと超過判定** — `src/features/milestone/`
- **見た目の CSS** — 左一覧の規則は `src/features/sidebar/sidebar.css` など。混在規則は `src/app/App.css` と `src/app/app-rules-*.css`。シェルは `src/shared/design/appChrome.css`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。