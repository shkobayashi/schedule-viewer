# 同じ変更で更新する文書（正本表）

implement-change・cut-release・publish-user-manual は、**この表に従う**とだけ書く。表の複写は [AGENTS.md](../AGENTS.md) に置かない（原則 1）。

| 変えたもの | 同じ変更で更新する文書 |
| --- | --- |
| 画面の挙動、操作、表示 | [external-spec.md](external-spec.md)。手順が変わるときは [getting-started](user-manual/getting-started.md)、[find-by-intent](user-manual/find-by-intent.md)、[tutorial](user-manual/tutorial.md)、[features](user-manual/features.md)。読み方だけ [user-manual.md](user-manual.md)。README の機能説明 [README.md](../README.md) |
| 操作の入口 | [operation-entries.md](operation-entries.md)、[feature-checklist.md](feature-checklist.md)「操作の入口」 |
| コードの境界・operations | [internal-spec.md](internal-spec.md)（層の向きが変わったとき） |
| 吹き出し機能の内部の操作・配置・診断 | `src/features/speech-bubble/docs/` の該当文書（入口は [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md) の話題表） |
| マイルストン機能の内部の操作・配置・診断 | `src/features/milestone/docs/` の該当文書（入口は [src/features/milestone/AGENTS.md](../src/features/milestone/AGENTS.md) の話題表） |
| 行機能の内部の操作・配置・診断 | `src/features/row/docs/` の該当文書（入口は [src/features/row/AGENTS.md](../src/features/row/AGENTS.md) の話題表） |
| タスク棒機能の内部の操作・配置・診断 | `src/features/bar/docs/` の該当文書（入口は [src/features/bar/AGENTS.md](../src/features/bar/AGENTS.md) の話題表） |
| 親バー機能の内部の操作・配置・診断 | `src/features/summary-bar/docs/` の該当文書（入口は [src/features/summary-bar/AGENTS.md](../src/features/summary-bar/AGENTS.md) の話題表） |
| イナズマ線機能の内部の操作・配置・診断 | `src/features/lightning-line/docs/` の該当文書（入口は [src/features/lightning-line/AGENTS.md](../src/features/lightning-line/AGENTS.md) の話題表） |
| 前後（VIEW-08）と繋がり（VIEW-15）の依存線機能の内部の操作・配置・診断 | `src/features/dependency-line/docs/` の該当文書（入口は [src/features/dependency-line/AGENTS.md](../src/features/dependency-line/AGENTS.md) の話題表） |
| 左一覧機能の内部の操作・配置・診断 | `src/features/sidebar/docs/` の該当文書（入口は [src/features/sidebar/AGENTS.md](../src/features/sidebar/AGENTS.md) の話題表） |
| 絞り込み機能の内部の操作・配置・診断 | `src/features/filter/docs/` の該当文書（入口は [src/features/filter/AGENTS.md](../src/features/filter/AGENTS.md) の話題表） |
| 差分機能の内部の操作・配置・診断 | `src/features/diff/docs/` の該当文書（入口は [src/features/diff/AGENTS.md](../src/features/diff/AGENTS.md) の話題表） |
| 書き出し機能の内部の操作・配置・診断 | `src/features/export/docs/` の該当文書（入口は [src/features/export/AGENTS.md](../src/features/export/AGENTS.md) の話題表） |
| 説明機能の内部の操作・配置・診断 | `src/features/explain/docs/` の該当文書（入口は [src/features/explain/AGENTS.md](../src/features/explain/AGENTS.md) の話題表） |
| MCP 機能の内部の操作・配置・診断 | `src/features/mcp/docs/` の該当文書（入口は [src/features/mcp/AGENTS.md](../src/features/mcp/AGENTS.md) の話題表） |
| 操作機能の内部の操作・配置 | 入口は [src/features/commands/AGENTS.md](../src/features/commands/AGENTS.md) |
| 機能フォルダのファイル索引対象（本番 `.ts` / `.tsx` と `test/` 補助）と `src/shared/chart-space/` の索引対象（本番 `.ts` / `.tsx`、試験は含めない）の追加・削除、または先頭 `// 責務:` の変更 | 各 `src/features/<feature>/AGENTS.md` と `src/shared/chart-space/AGENTS.md` に索引マーカーを要し（参照は [speech-bubble](../src/features/speech-bubble/AGENTS.md)）、`npm run generate:feature-file-index` でマーカー囲み索引を再生成し、`npm run check:agent-docs` が通ること |
| 吹き出しの仕様単位、`feature-tests/` 直下と機能外の主 FT（一覧は [testing.md](../src/features/speech-bubble/docs/testing.md)）の `// spec:` 注釈、回帰用 `feature-tests/regression/` の試験 | カタログを変えたときは [src/features/speech-bubble/docs/spec-units.json](../src/features/speech-bubble/docs/spec-units.json) を同じ変更で直す。`npm run generate:speech-bubble-ft-map` で [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) を再生成する（手で編集しない）。`npm run check:speech-bubble-ft-map` または `npm run check:feature-ft-map` が通ること |
| マイルストンの仕様単位、`feature-tests/` 直下と機能外の主 FT（一覧は [testing.md](../src/features/milestone/docs/testing.md)）の `// spec:` 注釈 | カタログを変えたときは [src/features/milestone/docs/spec-units.json](../src/features/milestone/docs/spec-units.json) を同じ変更で直す。`npm run generate:feature-ft-map` で [ft-map.md](../src/features/milestone/docs/ft-map.md) を再生成する（手で編集しない）。`npm run check:feature-ft-map` が通ること |
| 行の仕様単位、`feature-tests/` 直下と機能外の主 FT（一覧は [testing.md](../src/features/row/docs/testing.md)）の `// spec:` 注釈 | カタログを変えたときは [src/features/row/docs/spec-units.json](../src/features/row/docs/spec-units.json) を同じ変更で直す。`npm run generate:feature-ft-map` で [ft-map.md](../src/features/row/docs/ft-map.md) を再生成する（手で編集しない）。`npm run check:feature-ft-map` が通ること |
| タスク棒の仕様単位、機能外の主 FT（一覧は [testing.md](../src/features/bar/docs/testing.md)）。`feature-tests/` 直下は無い。主 FT の `// spec:` 注釈 | カタログを変えたときは [src/features/bar/docs/spec-units.json](../src/features/bar/docs/spec-units.json) を直し、`npm run generate:feature-ft-map` で [ft-map.md](../src/features/bar/docs/ft-map.md) を再生成し、`npm run check:feature-ft-map` が通ること |
| 左一覧の仕様単位、機能外の主 FT（一覧は [testing.md](../src/features/sidebar/docs/testing.md)）。`feature-tests/` 直下は無い。主 FT の `// spec:` 注釈 | カタログを変えたときは [src/features/sidebar/docs/spec-units.json](../src/features/sidebar/docs/spec-units.json) を直し、`npm run generate:feature-ft-map` で [ft-map.md](../src/features/sidebar/docs/ft-map.md) を再生成し、`npm run check:feature-ft-map` が通ること |
| 親バーの仕様単位、機能外の主 FT（一覧は [testing.md](../src/features/summary-bar/docs/testing.md)）。`feature-tests/` 直下は無い。主 FT の `// spec:` 注釈 | カタログを変えたときは [src/features/summary-bar/docs/spec-units.json](../src/features/summary-bar/docs/spec-units.json) を直し、`npm run generate:feature-ft-map` で [ft-map.md](../src/features/summary-bar/docs/ft-map.md) を再生成し、`npm run check:feature-ft-map` が通ること |
| イナズマ線の仕様単位、機能外の主 FT（一覧は [testing.md](../src/features/lightning-line/docs/testing.md)）。`feature-tests/` 直下は無い。主 FT の `// spec:` 注釈 | カタログを変えたときは [src/features/lightning-line/docs/spec-units.json](../src/features/lightning-line/docs/spec-units.json) を直し、`npm run generate:feature-ft-map` で [ft-map.md](../src/features/lightning-line/docs/ft-map.md) を再生成し、`npm run check:feature-ft-map` が通ること |
| 前後（VIEW-08）と繋がり（VIEW-15）の依存線の仕様単位、機能外の主 FT（一覧は [testing.md](../src/features/dependency-line/docs/testing.md)）。`feature-tests/` 直下は無い。主 FT の `// spec:` 注釈 | カタログを変えたときは [src/features/dependency-line/docs/spec-units.json](../src/features/dependency-line/docs/spec-units.json) を直し、`npm run generate:feature-ft-map` で [ft-map.md](../src/features/dependency-line/docs/ft-map.md) を再生成し、`npm run check:feature-ft-map` が通ること |
| 機能 ID・チェックリスト行 | [feature-checklist.md](feature-checklist.md)。[external-spec.md](external-spec.md) から機能 ID の節を引くときは `npm run spec:show -- <機能ID>` を使う |
| JSON・schemaVersion | [data-format.md](data-format.md)、`docs/*.schema.json`。[update-schedule-schema](../.cursor/skills/update-schedule-schema/SKILL.md)。カレンダー・メンバー・色・workspace は各 write-* スキルと検証を同じ変更で |
| モジュール・状態・Tauri・描画 | [internal-spec.md](internal-spec.md)（共有の層の向き、または画面組み立て・検証・書き出し・差分・MCP など吹き出し外の接点が変わったとき） |
| テスト | 自動試験は各試験の直前に `// feature: <機能ID>` を置く（複数 ID はカンマ区切り。`// spec:` とは別行。機能 ID は [external-spec.md](external-spec.md) の ID）。Rust の `#[test]` は [test-spec.md](test-spec.md) の [Rust 表](test-spec.md#rust) に試験名を書く。手動の回帰行を足すときは [regression-tc.md](regression-tc.md) と [regression-tc-ids.txt](regression-tc-ids.txt) も同じ変更で |
| 起動・CI・リリース・Pages | [development.md](development.md)。導入 [README.md](../README.md)、[getting-started](user-manual/getting-started.md)。LLM [tutorial](user-manual/tutorial.md)。公開 URL [user-manual.md](user-manual.md) |
| エージェント向け Markdown（根の AGENTS、`docs/agents-*`、`docs/architecture-principles.md`、`docs/feature-notes/*.md`、`.cursor/rules`、各 SKILL とスキル直下の `reference.md` と `references/`、機能の `src/features/*/AGENTS.md` と `src/features/*/docs/*.md`、`src/core/AGENTS.md`、`src/app/AGENTS.md`、`src/test-support/AGENTS.md`、`src/shared/AGENTS.md`、`src/shared/chart-space/AGENTS.md`） | 試験を足す案内を書くときは上の「テスト」行どおり、直前の `// feature:` 注釈を指す（Rust は Rust 表も）。リンクと SKILL の `name` / `description` は `npm run check:agent-docs` が通ること |

利用者向けリリースでは [CHANGELOG.md](../CHANGELOG.md) も更新する。
