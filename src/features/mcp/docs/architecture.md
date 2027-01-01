# MCP の置き場所

MCP 機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`components/`、`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/screenContext.ts`、`model/mcpVisible.ts`、`model/mcpScreenBridgeSnap.ts`、`model/captureMainForMcp.ts`、`model/mcpEditPlan.ts`、`model/mcpSetView.ts`、`model/replaceSchedule.ts`、`model/mcpOperationGate.ts`、`model/mcpCalendarAction.ts`、`model/mcpCatalogAction.ts`、`model/mcpActionExecutor.ts`、`model/jsonSkillToolSelection.ts` | 読み取り応答、見える行、画面橋の控え、読み取り用 PNG、編集計画、`set_view`、置き換え、操作の門と実行、JSON 作成スキルの道具の選択判定 |
| hooks | `hooks/useMcpScreenBridge.ts`、`hooks/useMcpActionExecutor.ts` | 画面橋の受け口と応答、画面の操作の実行 |
| io | `io/mcpRegistration.ts`、`io/readScreenSkill.ts`、`io/jsonSkills.ts` | 登録用 JSON と、JSON 作成スキルと画面の状態を読むスキルの配置 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。

## 外に残すもの

次は `src/features/mcp/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`
- **設定** — `src/app/layout/SettingsDialog.tsx`
- **文書の確定** — `src/features/document/hooks/useScheduleDocumentCommit.ts`
- **ツール名** — `src/features/mcp/model/mcpToolNames.ts`
- **進行中の世代** — `src/features/mcp/model/mcpInProgressInvalidation.ts`
- **新しいウィンドウの診断** — `src/features/mcp/io/mcpOpenNewWindowDiagnostic.ts`
- **MCP の注意** — `src/features/mcp/docs/mcp-and-skills.md`

画面橋のフックは `mcp_reply`、`mcp_screen_listener_ready`、`mcp_harness_gui_trace` を呼びます。操作のフックは、Excel の列の読み、スケジュールファイルの読みと保存、窓の生成・前面・ドロップ読みを画面の組み立てから受け取ります。画面橋のフックは、スケジュールファイルの読みを画面の組み立てから受け取ります。カレンダー操作の model は、設定ファイル保存スロットの収集を画面の組み立てから受け取ります。操作のフックは、自動更新のオンオフの書き込みをアプリ更新の model から読みます。閉じる待ちは `src/features/window/model/windowCloseCoordination.ts` を読み、登録解除は組み立て側が window の io から渡します。

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。
