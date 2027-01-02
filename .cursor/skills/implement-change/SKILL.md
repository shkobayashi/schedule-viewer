---
name: implement-change
description: >-
  Implements a planned change in the schedule-viewer app and updates the
  matching docs and tests in the same change. Use when implementing or fixing
  screen behavior, state, the model, Tauri commands, or rendering from a plan,
  or when the plan names implement-change. Schedule, member, and calendar JSON
  authoring uses write-schedule, write-members, and write-calendar. Schedule
  JSON shape changes use update-schedule-schema.
---

# implement-change

計画どおりにアプリへ変更を入れる。JSON 作成・スキーマ変更は別スキル。

**再発防止:** 再発をテスト・lint・スキーマ検査・既存 check で止められるときは検査を先に足す。検査では止められないときだけ reference へ短く追記する（例は [agents-pitfall-examples.md](../../../docs/agents-pitfall-examples.md)）。

## どの節を読むか

計画が節を指定したら reference を読む。無指定なら触る層だけ。最後に [完了条件](#完了条件) を読む。

| 節 | reference |
| --- | --- |
| 画面と操作 | [screen.md](references/screen.md) |
| 状態・モデル・描画・Tauri | [state.md](references/state.md) |
| テストと確認 | [tests.md](references/tests.md) |
| 文書 | [docs.md](references/docs.md) |

`src/features/<feature>/AGENTS.md` がある機能は、その表の話題文書を読む。無い機能は [agents-agent-index.md](../../../docs/agents-agent-index.md)「領域ごとの入口」から [feature-notes](../../../docs/feature-notes/) を読む。

## 着手前

文書の契約を触るときは [src/core/AGENTS.md](../../../src/core/AGENTS.md)、画面の組み立てを触るときは [src/app/AGENTS.md](../../../src/app/AGENTS.md)、試験の共有道具を触るときは [src/test-support/AGENTS.md](../../../src/test-support/AGENTS.md) を先に読む。[AGENTS.md](../../../AGENTS.md) の原則を読む。機能 AGENTS があればそれと話題文書を先に読む。無ければ [agents-agent-index.md](../../../docs/agents-agent-index.md) で場所を絞ってからソースを開く。変更が触れるチェックリストの行は [feature-checklist.md](../../../docs/feature-checklist.md) の「表示モードとの交点」も読む。機能 ID は [external-spec.md](../../../docs/external-spec.md) に合わせる。試験追加は [tests.md](references/tests.md) を読む。機能 ID が分かっているときは、先に npm run spec:show -- <機能ID> を実行する。画面・状態・model・Tauri・描画の層を決める（Rust は JSON の意味を解釈しない）。計画の条件・主語・手動項目をすべて照合し結果に残す。足りない操作種類を「未対応」と書いて終えない。計画に無い依存と `tsconfig.json` の `compilerOptions.types` は入れない。循環解消では計画に無いファイルの全文置換を見る（P-AG-04）。ブランチは `develop` から切る。計算・変換を触るときは [src/shared/AGENTS.md](../../../src/shared/AGENTS.md) の表で、使う横断の仕組みと入口を確かめる。

## 完了条件

- 計画の範囲が入っている。対応文書が同じ変更にある
- 場面どおり検査が通った（[when-to-run-tests.mdc](../../../.cursor/rules/when-to-run-tests.mdc)、[development.md](../../../docs/development.md)）
- 画面変更は確認済みか、未確認を結果に書いた
- マニュアル図の見た目が変わるときは PNG を撮り直すか、理由を結果に書く。撮影でポートが塞がっているときは、関係のないプロセスへシグナルを送らない（[docs-and-tests.md](../../../docs/agents-docs-and-tests.md)）
- レビュー後の再発は、検査（テスト・lint・スキーマ・既存 check）を先に足す。足りないときだけ reference を追記し、判断を結果に書く。足さない判断だけを書いて完了にしない
- Stryker 設定の対象フォルダを触ったら、`npm run test:mutation:chart-space` を回す。