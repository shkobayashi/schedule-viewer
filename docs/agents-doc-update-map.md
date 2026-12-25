# 同じ変更で更新する文書（正本表）

implement-change・cut-release・publish-user-manual は、**この表に従う**とだけ書く。表の複写は [AGENTS.md](../AGENTS.md) に置かない（原則 1）。

| 変えたもの | 同じ変更で更新する文書 |
| --- | --- |
| 画面の挙動、操作、表示 | [external-spec.md](external-spec.md)。手順が変わるときは [getting-started](user-manual/getting-started.md)、[find-by-intent](user-manual/find-by-intent.md)、[tutorial](user-manual/tutorial.md)、[features](user-manual/features.md)。読み方だけ [user-manual.md](user-manual.md)。README の機能説明 [README.md](../README.md) |
| 操作の入口 | [operation-entries.md](operation-entries.md)、[feature-checklist.md](feature-checklist.md)「操作の入口」 |
| コードの境界・operations | [internal-spec.md](internal-spec.md)（層の向きが変わったとき） |
| 吹き出し機能の内部の操作・配置・診断 | `src/features/speech-bubble/docs/` の該当文書（入口は [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md) の話題表） |
| マイルストン機能の内部の操作・配置・診断 | `src/features/milestone/docs/` の該当文書（入口は [src/features/milestone/AGENTS.md](../src/features/milestone/AGENTS.md) の話題表） |
| 機能フォルダのファイル索引対象（本番 `.ts` / `.tsx` と `test/` 補助）と `src/shared/chart-space/` の索引対象（本番 `.ts` / `.tsx`、試験は含めない）の追加・削除、または先頭 `// 責務:` の変更 | 各 `src/features/<feature>/AGENTS.md` と `src/shared/chart-space/AGENTS.md` に索引マーカーを要し（参照は [speech-bubble](../src/features/speech-bubble/AGENTS.md)）、`npm run generate:feature-file-index` でマーカー囲み索引を再生成し、`npm run check:agent-docs` が通ること |
| 吹き出しの仕様単位、`feature-tests/` 直下と機能外の主 FT 9 ファイル（`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`）の `// spec:` 注釈、回帰用 `feature-tests/regression/` の試験 | カタログを変えたときは [src/features/speech-bubble/docs/spec-units.json](../src/features/speech-bubble/docs/spec-units.json) を同じ変更で直す。`npm run generate:speech-bubble-ft-map` で [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) を再生成する（手で編集しない）。`npm run check:speech-bubble-ft-map` または `npm run check:feature-ft-map` が通ること |
| マイルストンの仕様単位、`feature-tests/` 直下と `feature-tests/` 外の主 FT 6 ファイル（`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`）の `// spec:` 注釈 | カタログを変えたときは [src/features/milestone/docs/spec-units.json](../src/features/milestone/docs/spec-units.json) を同じ変更で直す。`npm run generate:feature-ft-map` で [ft-map.md](../src/features/milestone/docs/ft-map.md) を再生成する（手で編集しない）。`npm run check:feature-ft-map` が通ること |
| 機能 ID・チェックリスト行 | [feature-checklist.md](feature-checklist.md)。[external-spec.md](external-spec.md) から機能 ID の節を引くときは `npm run spec:show -- <機能ID>` を使う |
| JSON・schemaVersion | [data-format.md](data-format.md)、`docs/*.schema.json`。[update-schedule-schema](../.cursor/skills/update-schedule-schema/SKILL.md)。カレンダー・メンバー・色・workspace は各 write-* スキルと検証を同じ変更で |
| モジュール・状態・Tauri・描画 | [internal-spec.md](internal-spec.md)（共有の層の向き、または画面組み立て・検証・書き出し・差分・MCP など吹き出し外の接点が変わったとき） |
| テスト | [test-spec.md](test-spec.md) の自動テスト一覧へ試験名を書く。自動で足した `it` / `#[test]` には、試験の直前に `// feature: <機能ID>` を置く（複数 ID はカンマ区切り。`// spec:` とは別行。機能 ID は [external-spec.md](external-spec.md) の ID）。手動の回帰行を足すときは [regression-tc.md](regression-tc.md) と [regression-tc-ids.txt](regression-tc-ids.txt) も同じ変更で |
| 起動・CI・リリース・Pages | [development.md](development.md)。導入 [README.md](../README.md)、[getting-started](user-manual/getting-started.md)。LLM [tutorial](user-manual/tutorial.md)。公開 URL [user-manual.md](user-manual.md) |
| 方針・ロードマップ | [PLANNING.md](PLANNING.md) |
| 段階の手順と記録 | [.cursor/skills/work-phases/SKILL.md](../.cursor/skills/work-phases/SKILL.md) と [agents-phase-log.md](agents-phase-log.md) を同じ変更で揃える |
| エージェント向け Markdown（根の AGENTS、`docs/agents-*`、`docs/architecture-principles.md`、`docs/feature-notes/*.md`、`.cursor/rules`、各 SKILL とスキル直下の `reference.md` と `references/`、機能の `src/features/*/AGENTS.md` と `src/features/*/docs/*.md`、`src/shared/chart-space/AGENTS.md`） | [test-spec.md](test-spec.md) の node:test 表にケース名を足す。試験を足す案内を書くときは、一覧更新と `// feature:` 注釈の両方を指す（上の「テスト」行どおり）。リンクと SKILL の `name` / `description` は `npm run check:agent-docs` が通ること |

通常の不具合修正では [PLANNING.md](PLANNING.md) は更新しない。利用者向けリリースでは [CHANGELOG.md](../CHANGELOG.md) も更新する。
