# 行機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/rows.ts` と `model/rows.test.ts`）。いま 1 対 1 があるのは `rows`、`reorderDragBlock`、`stickyRows`、`taskOrder`、`groupOrder`、`categoryOrder` です。`model/outlineTaskOrder.ts` には、まだ 1 対 1 の試験ファイルがありません。

`components/TimelineStickyParentRows.tsx` の組み立て確認は、機能外の `src/components/timeline/timelineT5Modules.test.ts` に残します。

## 機能外に残す試験

行だけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/components/searchErrorKeys.dom.test.tsx` — 画面操作の DOM 試験
- `src/hooks/schedule/scheduleFilterViewApply.test.ts` — 絞り込み表示の折りたたみキー
- 吹き出しの chrome 試験（`src/features/speech-bubble/feature-tests/`）
- MCP や画面情報の試験（`src/model/mcpVisible.test.ts` など）

本機能に `feature-tests/`、`docs/spec-units.json`、`docs/ft-map.md` は置きません。試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。