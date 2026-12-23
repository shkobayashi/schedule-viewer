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

計画どおりにアプリへ変更を入れる。スケジュール等の JSON 作成とスキーマ変更は別スキル。

**再発防止:** 同じ失敗をテスト・lint・スキーマ検査・既存 check で止められるときは検査を先に足す。検査では止められないときだけ、該当 reference へ短く追記する。具体例は [agents-pitfall-examples.md](../../../docs/agents-pitfall-examples.md)。

## どの節を読むか

計画が節名を指定したときは下表の reference を読む。指定が無いときは触る層に合うものだけ。作業の最後に [完了条件](#完了条件) を必ず読む。

| 節 | reference |
| --- | --- |
| 画面と操作 | [references/screen.md](references/screen.md) |
| 状態・モデル・描画・Tauri | [references/state.md](references/state.md) |
| テストと確認 | [references/tests.md](references/tests.md) |
| 文書 | [references/docs.md](references/docs.md) |

`src/features/<feature>/AGENTS.md` がある機能では、その表が指す話題文書を読む。無い機能では [agents-agent-index.md](../../../docs/agents-agent-index.md) の「機能フォルダへ移す前の領域メモ」から該当する [feature-notes](../../../docs/feature-notes/) を読む。

## 着手前

[AGENTS.md](../../../AGENTS.md) の原則を読む。`src/features/<feature>/AGENTS.md` がある変更は、その AGENTS と表が指す話題文書を先に読む。無い変更は [agents-agent-index.md](../../../docs/agents-agent-index.md) で場所を絞ってからソースを開く。機能 ID がある変更は [external-spec.md](../../../docs/external-spec.md) のその節に合わせる。画面・状態・`src/model/`・Tauri・描画のどれを触るか決める（Rust は JSON の意味を解釈しない）。計画本文の出し入れ・主語の掛かり・手動テストの各条件をすべて照合し、結果を実装の結果に残す。変更は `develop` から feature ブランチを切る。

## 完了条件

- 計画が指定した範囲が入っている
- 対応する文書が同じ変更に含まれている
- その変更の場面に応じた検査が通っている（場面の表は [.cursor/rules/when-to-run-tests.mdc](../../../.cursor/rules/when-to-run-tests.mdc)、列挙は [development.md](../../../docs/development.md)）
- 画面を変えたときは操作を確認したか、確認できなかった箇所を結果に書いた
- 操作マニュアルの図に写る見た目が変わる変更では PNG を撮り直したか、変わらない理由・撮れない理由を結果に書く（手順は [docs-and-tests.md](../../../docs/feature-notes/docs-and-tests.md)）
- レビューで直した再発は、検査（テスト・lint・スキーマ・既存 check）を先に足す。足りないときだけ reference を追記し、足した検査または追記を結果に書く