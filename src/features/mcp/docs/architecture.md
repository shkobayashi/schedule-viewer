# MCP の置き場所

MCP 機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/`、`components/`、`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/screenContext.ts`、`model/mcpVisible.ts`、`model/mcpScreenBridgeSnap.ts`、`model/captureMainForMcp.ts` | 読み取り応答、見える行、画面橋の控え、読み取り用 PNG |
| io | `io/mcpRegistration.ts`、`io/readScreenSkill.ts` | 登録用 JSON と、画面の状態を読むスキルの配置 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。

## 外に残すもの

次は `src/features/mcp/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`
- **画面橋** — `src/hooks/useMcpScreenBridge.ts`
- **設定** — `src/components/SettingsDialog.tsx`
- **編集と操作** — `src/model/mcpEditPlan.ts`、`src/model/mcpSetView.ts`、`src/model/replaceSchedule.ts`、`src/hooks/mcpActionExecutor.ts`、`src/hooks/useMcpActionExecutor.ts`
- **ツール名** — `src/model/mcpToolNames.ts`
- **JSON スキル** — `src/model/jsonSkills.ts`
- **MCP の注意** — `docs/feature-notes/mcp-and-skills.md`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。
