# MCP 機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます。いま 1 対 1 があるのは `screenContext`、`mcpVisible`、`mcpScreenBridgeSnap`、`captureMainForMcp`、`mcpEditPlan`、`mcpSetView`、`replaceSchedule`、`mcpOperationGate`、`mcpCalendarAction`、`mcpCatalogAction`、`mcpActionExecutor`、`mcpRegistration` です。`io/readScreenSkill.ts` の専用の単体試験は置きません。

## 機能外に残す試験

MCP の読み取りや操作だけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/hooks/useMcpScreenBridge.setViewExport.dom.test.tsx` — 画面橋の DOM 試験
- `src/hooks/useMcpScreenBridge.replaceSchedule.dom.test.tsx` — 置き換えの DOM 試験
- `src/hooks/mcpActionExecutor.file.test.ts` — 操作のフックとファイル操作の試験
- `src/hooks/useMcpActionExecutor.setView.test.ts` — `set_view` のフック試験
- `src/features/filter/hooks/useScheduleFilters.bubblesHidden.test.ts` — 吹き出し非表示と選択吹き出しの読み取り
- `src/features/explain/hooks/useScheduleExplain.overlayRef.test.ts` — 説明の控えと読み取り
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` — 吹き出し画面の DOM 試験が読み取り用 PNG の除外を見る
- `src/test/mcpSetView.dom.test.tsx` — `set_view` の画面試験

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。
