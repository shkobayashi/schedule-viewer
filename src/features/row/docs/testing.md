# 行機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/rows.ts` と `model/rows.test.ts`）。いま 1 対 1 があるのは `rows`、`reorderDragBlock`、`stickyRows`、`useStickyRowLayout`、`useSidebarRowReorder`、`taskOrder`、`groupOrder`、`categoryOrder`、`outlineTaskOrder` です。

`components/TimelineStickyParentRows.tsx` の組み立て確認は、機能外の `src/components/timeline/timelineT5Modules.test.ts` に残します。

## 機能外に残す試験

行だけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/components/searchErrorKeys.dom.test.tsx` — 画面操作の DOM 試験
- `src/hooks/schedule/scheduleFilterViewApply.test.ts` — 絞り込み表示の折りたたみキー
- 吹き出しの chrome 試験（`src/features/speech-bubble/feature-tests/`）
- MCP や画面情報の試験（`src/model/mcpVisible.test.ts` など）

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/row/feature-tests/` 直下に置きます。NAV-04 の折りたたみ三角を扱う DOM 主 FT が 1 本（`RowCollapse.dom.test.tsx`）あります。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/row/docs/spec-units.json`、25 単位）です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（行を含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 9 ファイルです。`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は空です（回帰試験 0 本で問題ありません）。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/row/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。共有の `src/features/filter/model/taskFilters.test.ts` も、試験名は一覧に載せず直前の `// feature: <機能ID>` で識別します。