# 書き出しの置き場所

書き出し機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/`、`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/exportHtml.ts`、`model/exportExcel.ts`、`model/exportView.ts`、`model/exportFilename.ts`、`model/excelExportColumns.ts`、`model/excelExportDate.ts`、`model/excelExportTypes.ts`、`model/excelTimeColumns.ts`、`model/excelLayout.ts`、`model/excelSheetColors.ts`、`model/excelDateColumnBorder.ts` | HTML と SVG と Excel の組み立て、提案ファイル名、Excel の左の列の判定 |
| io | `io/scheduleExportFile.ts`、`io/excelExportColumnsStore.ts` | 書き出しの保存と、Excel の左の列の読み書き |
| components | `components/ExportFormatDialog.tsx` | 形式と Excel の左の列の選択 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。React や Konva も入れません。

## 外に残すもの

次は `src/features/export/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`
- **JSON の提案名** — `src/features/schedule-file/model/scheduleFileName.ts`
- **MCP** — `src/features/mcp/hooks/useMcpActionExecutor.ts`
- **斜線** — `src/features/bar/model/hatch.ts`
- **フォルダ書き出し** — `src/features/workspace/io/workspaceExport.ts`、`src/features/workspace/model/workspaceFieldExtensionExport.ts`
- **Excel の図形** — `src/features/bar/model/excelBar.ts`、`src/features/summary-bar/model/excelSummaryBar.ts`、`src/features/milestone/model/excelMilestone.ts`、`src/features/lightning-line/model/excelLightning.ts`、`src/features/dependency-line/model/excelConnector.ts`、`src/features/dependency-line/model/excelConnectionCurve.ts`、`src/features/speech-bubble/model/exportSpeechBubble.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。
