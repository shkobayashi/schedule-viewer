# 絞り込み機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます。いま 1 対 1 があるのは `taskFilters`、`fieldFilters`、`fieldFiltersTypes`、`filterChips`、`scheduleFilterPersistence`、`dependencies` です。`scheduleFilterWindowPersistence.test.ts` は `scheduleFilterPersistence.ts` の保存形式を見ます。`io/scheduleFilterFile.ts` の Tauri 呼び出しは、この段階では専用の単体試験を置きません。

## 機能外に残す試験

絞り込みだけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/components/searchErrorKeys.dom.test.tsx` — 画面操作の DOM 試験
- `src/hooks/schedule/scheduleFilterViewApply.test.ts` — 絞り込み表示の折りたたみキー
- `src/hooks/schedule/useScheduleFilters.bubblesHidden.test.ts` と `useScheduleFilters.explainBubbleCollapse.test.ts`
- `src/features/milestone/feature-tests/MilestoneFilter.dom.test.tsx` と `MilestoneBandFilter.dom.test.tsx`

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。
