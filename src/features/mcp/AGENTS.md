# MCP 機能（`src/features/mcp/`）

MCP の読み取り応答、見える行、画面橋の控え、読み取り用 PNG、編集計画、`set_view`、`replace_schedule`、操作の実行、画面橋、操作のフック、登録用 JSON、JSON 作成スキルの道具の選択判定、JSON 作成スキルと画面の状態を読むスキルの配置に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`）。

## 層と依存

model・io・hooks・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。MCP の読み取り、編集、操作、登録の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が画面橋と操作のフックを載せ、Excel の列の読み、スケジュールファイルの読みと保存、窓の生成・前面・ドロップ読み、設定ファイル保存スロットの収集を渡す。閉じる待ちは `src/features/window/model/windowCloseCoordination.ts` を読み、登録解除は組み立て側が渡す
- **設定** — `src/app/layout/SettingsDialog.tsx` が登録用 JSON、JSON 作成スキルの道具の選択判定、スキルの配置を呼ぶ
- **説明** — 説明の model が読み取りの見える行と編集計画を呼ぶ
- **吹き出し** — 吹き出しの部品が PNG から外す印を呼ぶ
- **文書の確定** — `src/features/document/hooks/useScheduleDocumentCommit.ts` が編集計画と置き換えを呼ぶ
- **自動更新** — 操作のフックがアプリ更新の model の書き込みを呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/mcp/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。MCP の応答とスキルの注意は、いまは [docs/feature-notes/mcp-and-skills.md](../../../docs/feature-notes/mcp-and-skills.md) を読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`io/readScreenSkill.ts` と `io/jsonSkills.ts` は専用の単体試験を置かない。操作のフックとファイル操作を一緒に見る試験は `src/hooks/mcpActionExecutor.file.test.ts` に残る。説明のフックと絞り込みのフックを一緒に見る試験は `src/hooks/useMcpActionExecutor.bubblesHidden.explainView.test.ts` に残る。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useMcpActionExecutor.ts](hooks/useMcpActionExecutor.ts) | 画面の操作を MCP の実行口へ渡し、ファイルと見方の要求を実行する。 |
| [hooks/useMcpScreenBridge.ts](hooks/useMcpScreenBridge.ts) | 画面橋の要求を受け、読み取りと置き換えと操作を実行して応答する。 |
| [io/jsonSkills.ts](io/jsonSkills.ts) | JSON 作成スキルを Tauri で置くか外す。 |
| [io/mcpOpenNewWindowDiagnostic.ts](io/mcpOpenNewWindowDiagnostic.ts) | 新しいウィンドウを開く MCP 操作の診断を記録する。 |
| [io/mcpRegistration.ts](io/mcpRegistration.ts) | MCP の登録用 JSON を実行ファイルのパスから作る。 |
| [io/readScreenSkill.ts](io/readScreenSkill.ts) | 画面の状態を読むスキルを Tauri で置くか外す。 |
| [model/captureMainForMcp.ts](model/captureMainForMcp.ts) | MCP の読み取り用に本体の PNG を取り、説明の印を外す。 |
| [model/jsonSkillToolSelection.ts](model/jsonSkillToolSelection.ts) | JSON 作成スキルの道具の既定選択と、選択があるかを判定する。 |
| [model/mcpActionExecutor.ts](model/mcpActionExecutor.ts) | MCP の操作ツールを分け、対応する実行へ渡す。 |
| [model/mcpCalendarAction.ts](model/mcpCalendarAction.ts) | MCP のカレンダー操作を検証し、保存計画を返す。 |
| [model/mcpCatalogAction.ts](model/mcpCatalogAction.ts) | MCP のカタログ操作の内容を検証する。 |
| [model/mcpEditPlan.ts](model/mcpEditPlan.ts) | MCP の編集計画を検証し、文書へ適用する。 |
| [model/mcpInProgressInvalidation.ts](model/mcpInProgressInvalidation.ts) | MCP 読み取り中の世代を保持し、古い確定を判定する。 |
| [model/mcpOperationGate.ts](model/mcpOperationGate.ts) | MCP 操作の拒否条件と、画面が操作途中かを判定する。 |
| [model/mcpScreenBridgeSnap.ts](model/mcpScreenBridgeSnap.ts) | 画面橋の控えから読み取り用の欄を組み立てる。 |
| [model/mcpSetView.ts](model/mcpSetView.ts) | MCP の set_view の要求を検証し、見方の差分を返す。 |
| [model/mcpToolNames.ts](model/mcpToolNames.ts) | MCP ツール名の定数を置く。 |
| [model/mcpVisible.ts](model/mcpVisible.ts) | MCP の読み取りで見える行と範囲を決める。 |
| [model/replaceSchedule.ts](model/replaceSchedule.ts) | MCP の replace_schedule の入力を検証し、置き換えの可否を返す。 |
| [model/screenContext.ts](model/screenContext.ts) | MCP の読み取り応答を画面の状態から組み立てる。 |
<!-- feature-file-index:end -->
