# 左一覧部品の置き場所

左一覧機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | （まだ無い） | いまこのディレクトリに左一覧専用の純粋な計算は無い |
| hooks | （まだ無い） | いまこのディレクトリに左一覧専用の React 配線は無い |
| components | `components/Sidebar.tsx`、`components/SidebarHeadingRow.tsx`、`components/SidebarName.tsx`、`components/RowGrip.tsx`、`components/CollapseButton.tsx`、`components/SidebarResizer.tsx`、`components/StatusSidebarCell.tsx`、`components/HierarchyGuideRail.tsx`、`components/TaskNoteButton.tsx` | 左一覧の行、カテゴリ行・グループ行・見出し行、名前と進捗と TODO 件数、握り、折りたたみ三角、一覧幅のリサイズ、ステータス列、階層の縦線、ノートボタン、並べ替えゴースト |

いまの本番は components の `Sidebar.tsx`、`SidebarHeadingRow.tsx`、`SidebarName.tsx`、`RowGrip.tsx`、`CollapseButton.tsx`、`SidebarResizer.tsx`、`StatusSidebarCell.tsx`、`HierarchyGuideRail.tsx`、`TaskNoteButton.tsx` です。`Sidebar.tsx` が行を組み立て、カテゴリ行・グループ行・見出し行は `SidebarHeadingRow.tsx` から、名前・握り・一覧幅のリサイズ・ステータス列は各ファイルから import します。折りたたみ三角は `SidebarHeadingRow.tsx` が `CollapseButton.tsx` から import します。model と hooks はまだこのディレクトリに無い。

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 共有に残すもの

次は `src/features/sidebar/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウントと並べ替え配線** — `App.tsx` が `viewportRef`（`sidebarViewportRef`）を所有し `useSidebarRowReorder` を呼ぶ。`Sidebar.tsx` は hook の戻りを受け取り、握りと並べ替えゴーストを描く
- **可視行、固定段、並べ替え位置、握りドラッグの状態機械** — `src/features/row/`（`hooks/useSidebarRowReorder.ts`）
- **一覧の幅の計算と保存** — `src/model/sidebarWidth.ts`
- **階層の縦線の本数** — `src/model/hierarchyGuide.ts` の計算。描画は本機能の `components/HierarchyGuideRail.tsx`
- **担当とステータスの文言** — `src/model/assigneeDisplay.ts`、`src/model/statusDisplay.ts`
- **吹き出しの重ね** — `src/features/speech-bubble/`
- **マイルストン帯の高さと超過判定** — `src/features/milestone/`
- **見た目の CSS** — `src/App.css`、`src/design/appChrome.css`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。