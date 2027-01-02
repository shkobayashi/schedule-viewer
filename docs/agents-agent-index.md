# エージェント向け索引（地図・スキル・作業）

[AGENTS.md](../AGENTS.md) は **8 原則** のみ。ここに索引と運用メモを置く。

## 先に読む文書

質問に合う文書だけを読む。広く検索してからソースを開かない。

| 知りたいこと | 文書 |
| --- | --- |
| 利用者の操作 | [user-manual.md](user-manual.md)。手順は [getting-started](user-manual/getting-started.md)、[find-by-intent](user-manual/find-by-intent.md)、[tutorial](user-manual/tutorial.md)、[features](user-manual/features.md) |
| 操作の入口（内部表） | [operation-entries.md](operation-entries.md) |
| 画面と機能の挙動、機能 ID | [external-spec.md](external-spec.md)。機能 ID が分かっているときは npm run spec:show -- <機能ID> |
| 仕様を足すときの影響 | [feature-checklist.md](feature-checklist.md) |
| JSON とアプリデータ | [data-format.md](data-format.md)、`docs/*.schema.json` |
| 横断の仕組み（使う API の一覧） | [src/shared/AGENTS.md](../src/shared/AGENTS.md) |
| チャートの座標系・レイヤー・寸法（UTC 暦日の葉は `src/shared/date/`） | [src/shared/chart-space/AGENTS.md](../src/shared/chart-space/AGENTS.md) |
| 文書の契約と純粋関数 | [src/core/AGENTS.md](../src/core/AGENTS.md) |
| 画面の組み立てと枠 | [src/app/AGENTS.md](../src/app/AGENTS.md) |
| 試験の共有道具 | [src/test-support/AGENTS.md](../src/test-support/AGENTS.md) |
| 構成、Tauri、描画、層と import（いまのコードの詳細） | [internal-spec.md](internal-spec.md)「コードの境界」（**詳細の正本**） |
| 機能の移行と新規設計の原則、最終形の置き場と import の向き（機能の移行と新規設計のときだけ） | [architecture-principles.md](architecture-principles.md)（**最終形の案内**） |
| 循環 import と CI | [model-circular-import-plan.md](model-circular-import-plan.md) |
| テスト | [test-spec.md](test-spec.md) |
| 環境・CI・リリース | [development.md](development.md) |
| ブランチとリリース | [development.md](development.md)（ブランチと CI、リリース） |
| 残している作業上の決定（#541、#436、PR599 の教訓） | [standing-decisions.md](standing-decisions.md) |
| UI デザイン #449 | [design/benchmark.md](design/benchmark.md)、[inventory.md](design/inventory.md) |
| 同じ変更で揃える文書 | [agents-doc-update-map.md](agents-doc-update-map.md) |
| 事故例 | [agents-pitfall-examples.md](agents-pitfall-examples.md) |
| 概要 | [README.md](../README.md) |

## 領域ごとの入口

文書の契約・画面の組み立て・試験の共有道具を触るときは、それぞれ [src/core/AGENTS.md](../src/core/AGENTS.md)、[src/app/AGENTS.md](../src/app/AGENTS.md)、[src/test-support/AGENTS.md](../src/test-support/AGENTS.md) から始める。触る機能に `src/features/<feature>/AGENTS.md` があるときは、その機能の AGENTS.md から始める。横断の仕組みを使う計算・変換は [src/shared/AGENTS.md](../src/shared/AGENTS.md) の表から入口を見る。チャートの座標系・レイヤー・寸法・画面矩形の詳しい説明が要るときは [src/shared/chart-space/AGENTS.md](../src/shared/chart-space/AGENTS.md) を読む。それ以外の領域を実装・レビューするときは、`docs/feature-notes/` 配下の対応する文書を読む。タイムラインチャート全体は [feature-notes/timeline-chart.md](feature-notes/timeline-chart.md) を読む。説明オーバーレイは [src/features/explain/docs/explain-overlay.md](../src/features/explain/docs/explain-overlay.md) を読む。のちに feature-notes の文書は `git mv` で `src/features/<feature>/docs/` へ移せる。

| 領域 | 文書 | いつ読むか |
| --- | --- | --- |
| タイムラインチャート | [feature-notes/timeline-chart.md](feature-notes/timeline-chart.md) | チャート、パン、線モード、スクロール原点 |
| 左サイドバー | [src/features/sidebar/AGENTS.md](../src/features/sidebar/AGENTS.md) | 並べ替え、札、選択、行の寄せ |
| 詳細パネル | [src/features/task-edit/docs/detail-panel.md](../src/features/task-edit/docs/detail-panel.md) | 詳細の保存、一括編集、件数切替 |
| ダイアログとメニュー | [feature-notes/dialogs-menus.md](feature-notes/dialogs-menus.md) | メニュー位置、ダイアログの焦点とスクロール |
| 絞り込みと候補 | [src/features/filter/docs/filters-candidates.md](../src/features/filter/docs/filters-candidates.md) | 候補一覧、強調行、空表示 |
| 説明半透明 | [src/features/explain/docs/explain-overlay.md](../src/features/explain/docs/explain-overlay.md) | 説明の印、試しの計画、読み取り |
| Tauri とファイル | [feature-notes/tauri-and-files.md](feature-notes/tauri-and-files.md) | 起動、ファイル、複数ウィンドウ、更新 |
| MCP とスキル | [src/features/mcp/docs/mcp-and-skills.md](../src/features/mcp/docs/mcp-and-skills.md) | MCP 応答、read-screen、同梱スキル |
| 文書とテスト | [agents-docs-and-tests.md](agents-docs-and-tests.md) | 文書の書き方、計画条件の試験、回帰文書 |

## コードの境界（要約）

詳細・層の表・自動検査の列挙は [internal-spec.md](internal-spec.md) が正本。要約だけ:

- 依存: `src/app` と `src/app/layout` が画面を組み立てる。機能・core・shared は `src/app` を読まない。`App` / `components` → `operations`（入口定義）・`hooks`（実行と状態）→ `model`（純粋関数）。操作 ID とラベルは `src/shared/operations/`。`model` は `hooks` / `components` / 機能の `operations` を import しない。`App.css` は `src/app` に 1 ファイルで残す
- 循環 import: `npm run check:madge-circular-baseline`（CI **エラー**、現状 0 件）
- jscpd は警告のまま（`check:architecture-warn`。上限は [check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold`）。coverage は CI の `test:ci` の中のカバレッジが [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds` を下回ると失敗する（上げ方は [development.md](development.md)）

## スキルとルール

計画には読むスキル名と節を書く。名指しが無いときは `description` が合うスキルを 1 つ。`implement-change` は指定節に対応する [references/](../.cursor/skills/implement-change/references/) と、常に入口の「着手前」；終了前は入口の「完了条件」。

| 用途 | スキル |
| --- | --- |
| アプリ実装・文書・テスト | [implement-change](../.cursor/skills/implement-change/SKILL.md)（入口。細目は [references/](../.cursor/skills/implement-change/references/)） |
| リリース・CI・配布 | [cut-release](../.cursor/skills/cut-release/SKILL.md) |
| 操作マニュアル Pages | [publish-user-manual](../.cursor/skills/publish-user-manual/SKILL.md) |
| 全体レビュー | [review-project](../.cursor/skills/review-project/SKILL.md) |
| 計画実装のレビュー・PR レビュー | [review-pr](../.cursor/skills/review-pr/SKILL.md)（観点は [reference.md](../.cursor/skills/review-pr/reference.md)） |
| 挙動レビュー（読むだけ・名指し） | [review-behavior](../.cursor/agents/review-behavior.md)。親が `/review-behavior` で起動。手順の正本は [review-pr](../.cursor/skills/review-pr/SKILL.md) |
| 承認済み計画の実装（ステップごと） | [builder](../.cursor/agents/builder.md)。親が [plan-then-build.mdc](../.cursor/rules/plan-then-build.mdc) に従い、1 ステップずつ渡す。手順の正本は [implement-change](../.cursor/skills/implement-change/SKILL.md) |
| 計画からマージまでの段階 | [work-phases](../.cursor/skills/work-phases/SKILL.md) |
| 起動中スケジュール相談 | [schedule-talk](../.cursor/skills/schedule-talk/SKILL.md) |
| `/consult` 相談モード | [consult](../.cursor/skills/consult/SKILL.md) + [session.md](../.cursor/skills/consult/references/session.md) + [consult.mdc](../.cursor/rules/consult.mdc) |
| 起動中の相談・試し計画（Issue #490 #344） | [schedule-talk/references/consultation-flow.md](../.cursor/skills/schedule-talk/references/consultation-flow.md) |
| 吹き出し機能 | 機能 [AGENTS.md](../src/features/speech-bubble/AGENTS.md)（[ファイル索引](../src/features/speech-bubble/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [click-and-edit.md](../src/features/speech-bubble/docs/click-and-edit.md)） |
| マイルストン機能 | 機能 [AGENTS.md](../src/features/milestone/AGENTS.md)（[ファイル索引](../src/features/milestone/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [band.md](../src/features/milestone/docs/band.md)） |
| 行機能 | 機能 [AGENTS.md](../src/features/row/AGENTS.md)（[ファイル索引](../src/features/row/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/row/docs/testing.md)） |
| タスク棒機能 | 機能 [AGENTS.md](../src/features/bar/AGENTS.md)（[ファイル索引](../src/features/bar/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/bar/docs/testing.md)） |
| 親バー機能 | 機能 [AGENTS.md](../src/features/summary-bar/AGENTS.md)（[ファイル索引](../src/features/summary-bar/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/summary-bar/docs/testing.md)） |
| イナズマ線機能 | 機能 [AGENTS.md](../src/features/lightning-line/AGENTS.md)（[ファイル索引](../src/features/lightning-line/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/lightning-line/docs/testing.md)） |
| 前後（VIEW-08）と繋がり（VIEW-15）の依存線機能 | 機能 [AGENTS.md](../src/features/dependency-line/AGENTS.md)（[ファイル索引](../src/features/dependency-line/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/dependency-line/docs/testing.md)） |
| 左一覧機能 | 機能 [AGENTS.md](../src/features/sidebar/AGENTS.md)（[ファイル索引](../src/features/sidebar/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/sidebar/docs/testing.md)） |
| 絞り込み機能 | 機能 [AGENTS.md](../src/features/filter/AGENTS.md)（[ファイル索引](../src/features/filter/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/filter/docs/testing.md)） |
| 差分機能 | 機能 [AGENTS.md](../src/features/diff/AGENTS.md)（[ファイル索引](../src/features/diff/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/diff/docs/testing.md)） |
| 書き出し機能 | 機能 [AGENTS.md](../src/features/export/AGENTS.md)（[ファイル索引](../src/features/export/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/export/docs/testing.md)） |
| 説明機能 | 機能 [AGENTS.md](../src/features/explain/AGENTS.md)（[ファイル索引](../src/features/explain/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/explain/docs/testing.md)） |
| MCP 機能 | 機能 [AGENTS.md](../src/features/mcp/AGENTS.md)（[ファイル索引](../src/features/mcp/AGENTS.md#ファイル索引) と話題表）と話題別 `docs/`（表の「いつ読むか」で必要な文書を開く。例 [testing.md](../src/features/mcp/docs/testing.md)） |
| タスク編集機能 | 機能 [AGENTS.md](../src/features/task-edit/AGENTS.md)（[ファイル索引](../src/features/task-edit/AGENTS.md#ファイル索引)） |
| 階層編集機能 | 機能 [AGENTS.md](../src/features/hierarchy-edit/AGENTS.md)（[ファイル索引](../src/features/hierarchy-edit/AGENTS.md#ファイル索引)） |
| カタログ機能 | 機能 [AGENTS.md](../src/features/catalogs/AGENTS.md)（[ファイル索引](../src/features/catalogs/AGENTS.md#ファイル索引)） |
| 設定機能 | 機能 [AGENTS.md](../src/features/settings/AGENTS.md)（[ファイル索引](../src/features/settings/AGENTS.md#ファイル索引)） |
| アプリ更新機能 | 機能 [AGENTS.md](../src/features/app-update/AGENTS.md)（[ファイル索引](../src/features/app-update/AGENTS.md#ファイル索引)） |
| 初回案内機能 | 機能 [AGENTS.md](../src/features/onboarding/AGENTS.md)（[ファイル索引](../src/features/onboarding/AGENTS.md#ファイル索引)） |
| スケジュールファイル機能 | 機能 [AGENTS.md](../src/features/schedule-file/AGENTS.md)（[ファイル索引](../src/features/schedule-file/AGENTS.md#ファイル索引)） |
| ウィンドウ機能 | 機能 [AGENTS.md](../src/features/window/AGENTS.md)（[ファイル索引](../src/features/window/AGENTS.md#ファイル索引)） |
| 作業領域機能 | 機能 [AGENTS.md](../src/features/workspace/AGENTS.md)（[ファイル索引](../src/features/workspace/AGENTS.md#ファイル索引)） |
| 文書機能 | 機能 [AGENTS.md](../src/features/document/AGENTS.md)（[ファイル索引](../src/features/document/AGENTS.md#ファイル索引)） |
| 操作機能 | 機能 [AGENTS.md](../src/features/commands/AGENTS.md)（[ファイル索引](../src/features/commands/AGENTS.md#ファイル索引)） |
| 横断の仕組み | [src/shared/AGENTS.md](../src/shared/AGENTS.md)（やりたいことと入口の一覧） |
| 文書の契約 | [src/core/AGENTS.md](../src/core/AGENTS.md) |
| 画面の組み立て | [src/app/AGENTS.md](../src/app/AGENTS.md) |
| 試験の共有道具 | [src/test-support/AGENTS.md](../src/test-support/AGENTS.md) |
| チャート座標系（chart-space） | [AGENTS.md](../src/shared/chart-space/AGENTS.md)（[ファイル索引](../src/shared/chart-space/AGENTS.md#ファイル索引) と各節） |
| 日本語（チャット含む） | [japanese-prose.mdc](../.cursor/rules/japanese-prose.mdc) **J1–J5**、[japanese-prose-examples.md](japanese-prose-examples.md)、[分析](japanese-prose-principles-analysis.md) |
| スケジュール JSON | write-schedule（他リポジトリ可） |
| メンバー / カレンダー / 色 / workspace / 拡張項目 | write-members, write-calendar, write-colors, write-workspace, write-fields |
| スケジュール schema | [update-schedule-schema](../.cursor/skills/update-schedule-schema/SKILL.md) |

ブランチとリリースは development と cut-release が正本である（v2.0.0 出荷後、統合は `develop` のみ。旧 `next` は廃止）。スキルリンクは SKILL から `../../../AGENTS.md` のように相対パス。

スキルの分割・更新はエージェントが同じ作業で行う。半分以上の節が不要なら種類別スキルへ分ける（スキーマ変更は update-schedule-schema のまま）。毎回 2 つの実装スキルを読む計画になっているときは 1 つに戻す。

レビュー指摘を直すとき、再発防止はテスト・lint・スキーマ検査・既存 check で止められるならその検査を先に足し、足りないときだけ該当 SKILL 節へ同じ変更で足す（review-pr）。計画だけの指摘は足さない。`write-*` へアプリ実装手順を書かない。

日本語: [japanese-prose.mdc](../.cursor/rules/japanese-prose.mdc)（J1–J5、**チャット含む**）と [japanese-prose-examples.md](japanese-prose-examples.md)。相談: [consult.mdc](../.cursor/rules/consult.mdc) + [consult/SKILL.md](../.cursor/skills/consult/SKILL.md) + [session.md](../.cursor/skills/consult/references/session.md)

## 作業の進め方

- GitHub Issue は gh を使う
- 個人の好みとマシン固有の事実は `.cursor/rules/personal.local.mdc`（Git 外）。`AGENTS.md` に Learned User Preferences / Workspace Facts を足さない。実行状態は `.cursor/hooks/state/`
- デスクトップ: `npm run tauri dev`（[development.md](development.md)）。`src-tauri/target/debug/schedule-viewer` を直接開かない。UI は `http://localhost:1420/`。`schedule-viewer --mcp` は画面プロセスと別
- Cloud Agent: **マージ済み PR の head ブランチへ push しない**（続きは新ブランチ・新 PR）。amend / force-push / rebase 禁止 — [development.md](development.md)「Cursor Cloud Agent」（P-AG-03）。リポジトリの [`.cursor/hooks.json`](../.cursor/hooks.json) が履歴書き換え系 git を `beforeShellExecution` で拒否する（#553 項目 6。手順は development の同節）
- 計画・実装・レビューを分けるとき: [work-phases/SKILL.md](../.cursor/skills/work-phases/SKILL.md)
