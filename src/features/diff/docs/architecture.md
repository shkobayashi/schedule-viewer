# 差分の置き場所

差分機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/` と `operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/scheduleDiff.ts`、`model/scheduleDiffEntry.ts`、`model/scheduleDiffLoad.ts`、`model/baselineDiffs.ts`、`model/baselineDiffsOutline.ts`、`model/baselineDiffsLoad.ts`、`model/baselineDiffsClassification.ts`、`model/diffNavigation.ts`、`model/diffStripVisibility.ts`、`model/fieldValuesDiff.ts`、`model/baselineMerge.ts`、`model/baselineMergeDeferred.ts`、`model/baselineMergeReview.ts` | 画面とファイルの差分、分類、寄せ、列の表示、外部更新の合成判定。読み込みは画面の組み立てから渡された関数と、本機能の `io/` を呼ぶ |
| io | `io/scheduleDiffFileRead.ts` | 比べられる実行環境の判定と、開いているファイルの読み取り |
| components | `components/DiffStrip.tsx` | 差分列の取っ手、一覧、空の結果 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。React や Konva も入れません。読み込みの model は本機能の `io/` を呼びます。

## 外に残すもの

次は `src/features/diff/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`
- **外部更新の確認** — `src/features/schedule-file/components/ExternalReloadDialog.tsx`、`src/features/schedule-file/hooks/useScheduleExternalReload.ts`
- **ファイル読み** — 画面の組み立てが渡す関数。比べられるかの判定と手順書撮影時の読み取りは `io/scheduleDiffFileRead.ts`
- **吹き出しの差分追記** — `src/features/speech-bubble/model/bubbleScheduleDiff.ts`、`src/features/speech-bubble/model/baselineDiffsBubbles.ts`
- **依存線の差分追記** — `src/features/dependency-line/model/connectionScheduleDiff.ts`、`src/features/dependency-line/model/baselineDiffsConnections.ts`
- **左一覧の印** — `src/features/sidebar/components/Sidebar.tsx`
- **MCP** — `src/features/mcp/hooks/useMcpActionExecutor.ts`、`src/features/mcp/hooks/useMcpScreenBridge.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。
