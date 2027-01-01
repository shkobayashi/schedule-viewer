# 書き出し機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます。いま 1 対 1 があるのは `exportHtml`、`exportExcel`、`exportView`、`excelExportColumns`、`excelLayout`、`excelDateColumnBorder` です。`excelExportColumns.desktop.test.ts` はデスクトップの列保存の試験で、対応する本番は `io/excelExportColumnsStore.ts` です。`exportFilename.ts`、`excelExportDate.ts`、`excelExportTypes.ts`、`excelTimeColumns.ts`、`excelSheetColors.ts`、`io/scheduleExportFile.ts`、`io/excelExportColumnsStore.ts`、`components/ExportFormatDialog.tsx` の専用の単体試験は置きません。列の読み書きの一部は、既存の `model/excelExportColumns.test.ts` が io を呼んで見ます。

## 機能外に残す試験

書き出しだけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` — 吹き出し画面の DOM 試験が HTML 組み立てを呼ぶ
- `src/features/export/model/windowDisplayExcelPerWindow.test.ts` — ウィンドウ表示と Excel 列の試験
- `src/hooks/mcpActionExecutor.file.test.ts` — MCP のファイル操作試験
- `src/features/settings/hooks/useSharedSettingsRevision.test.ts` — 設定の読み直し試験

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。
