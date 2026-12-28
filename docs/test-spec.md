# テスト仕様

何を自動で確かめ、何を手で確かめるかを定める。機能 ID は [外部仕様](external-spec.md#機能) のものである。Vitest の Node 側のテスト名は、各 `src/model/*.test.ts` と `src/shared/date/**/*.test.ts` と `src/shared/chart-space/**/*.test.ts` と `src/features/speech-bubble/**/*.test.ts` と `src/features/milestone/**/*.test.ts` の `it` と、`src-tauri/src/lib.rs`、`src-tauri/src/recent_files.rs`、`src-tauri/src/json_skills.rs`、`src-tauri/src/mcp_app_data.rs`、`src-tauri/src/mcp_stdio.rs`、`src-tauri/src/schedule_drop.rs`、および Windows では `src-tauri/src/mcp_bridge_windows.rs` の `#[test]` の名前である。Rust の統合試験は `src-tauri/tests/mcp_stdio_client.rs` と `src-tauri/tests/mcp_running_app.rs` の `#[test]` 名を [Rust 表](#rust) に書く。jsdom 側は `src/**/*.test.tsx` の `it` 名を [自動テスト一覧](#自動テスト一覧) の Vitest 表に書く。

自動で試験を足すときは、[自動テスト一覧](#自動テスト一覧)（および [Rust 表](#rust)）へ試験名を書くほか、試験の直前に `// feature: <機能ID>` を置く。複数 ID はカンマ区切り（例: `// feature: VIEW-16, MCP-01`）。Vitest では `it` / `test` / `it.each` / `test.each` の直前、Rust では `#[test]` など属性の塊の直前。`// spec:` とは別行にし、同じ行に混ぜない。機能 ID は [外部仕様](external-spec.md#機能) の ID に合わせる。

## 方針

自動テストの対象は、共有 `src/model/` と各 `src/features/<feature>/model/` の純粋関数（マイルストーンを含む）、Rust 側のパス検査、および `src/**/*.test.tsx`（jsdom）で描くコンポーネントの DOM 特性である。吹き出しの機能シナリオ試験は `src/features/speech-bubble/feature-tests/` と回帰ピン用の `src/features/speech-bubble/feature-tests/regression/`、マイルストンの主 FT は `src/features/milestone/feature-tests/`、CSS の構造ガード試験は `src/features/speech-bubble/guards/` に置く。TypeScript の構造ガードは ESLint が見る。Konva の描画、Tauri のダイアログ、ファイルの監視、配布物は、手で確かめる。

どの機能 ID も、自動テストか下の手動テストケースの少なくとも一方に対応づける。

## テストの種類と実行方法

リポジトリ直下で実行する。Node.js 24 が必要である。Rust のテストには 1.98.1 と、[開発ガイド](development.md#ubuntu) のシステムパッケージも要る。

| 種類 | コマンド | 見ているもの |
| --- | --- | --- |
| node:test | `npm test` の中の `node --test scripts/*.test.mjs` | `scripts/*.test.mjs`。操作マニュアルサイトは、同じページ内の `#見出し` をその HTML の見出し id と照合する |
| Vitest（Node） | `npm test` | `src/**/*.test.ts`。環境は Node。先に検証器を生成する |
| Vitest（jsdom） | `npm test` | `src/**/*.test.tsx`。jsdom と Testing Library。React コンポーネントの DOM 特性（Issue #490、C3 のあと） |
| Rust | pull request の CI では `cargo test --locked --lib --test mcp_stdio_client`（`src-tauri`。Linux は xvfb 不要）。`tests/mcp_running_app.rs` の通過が期待できる試験は Release ワークフローで `cargo test --test mcp_running_app`（Issue #672）。`#[ignore]` 8 本は夜間の Browser regression ワークフローで `--ignored` を付けて回す。手元の Linux で当該ファイルを回すときは `xvfb-run -a` | `lib.rs`、`json_skills.rs`、MCP 関連のパスとフレーム検査、`tests/mcp_stdio_client.rs` の標準入出力と `--screen` CLI（GUI 不要）、`tests/mcp_running_app.rs` の起動中 GUI 向け MCP 統合試験（Linux は試験用 Vite がポート 1420 で応答することと `DISPLAY` を要する。Windows の Release・夜間ジョブは `npm run build` のあと dev プロファイルで `cargo test --test mcp_running_app --features tauri/custom-protocol` とし、埋め込み `dist/` を読む。起動待ちは、前面の `current_schedule` にシードタスクが載り、開いている全窓が起動復旧を終える（`startupSettled=true`）まで） |
| ESLint | `npm run lint` | `src` と `scripts` の TypeScript。`dist`、`src-tauri`、`mockup`、`.cursor` は対象外。共有 `src/model/**` は hooks / components / operations を import しない。共有 `src/hooks/**` は components を import しない。共有 `src/operations/**` は hooks / components を import しない（機能の hooks / components を含む）。`src/features/<feature>/model/**` は機能と共有の hooks / components / operations を import しない。`src/features/<feature>/hooks/**` は機能・共有の components を import しない。`src/features/<feature>/operations/**` は hooks / components を import しない。各 `src/features/<feature>/` の外からは当該機能の公開モジュールだけ import できる（正本は [eslint.config.js](../eslint.config.js)）。機能間では他機能の公開 `model/` のみ import でき、`hooks/` と `components/` のクロス機能 import は禁止である。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。正本は [eslint.config.js](../eslint.config.js)。警告の上限を超えると失敗する。上限は [package.json](../package.json) の `lint`（`--max-warnings`） |
| MCP ツール名 | `npm run check:mcp-tool-names` | `mcpToolNames.ts` と `mcp_tool_names.rs` の集合が一致すること |
| 操作の入口表（段階2） | `npm run check:operation-entries` | `operation-entries.md` 主表の各列とソースカタログ（`operationEntryCatalog.ts`）の機械照合。操作 ID のすべてに右クリック用ラベルがあること（P-CI-06） |
| エージェント向け文書 | `npm run check:agent-docs` | 根の `AGENTS.md`、`docs/agents-*.md`、`docs/architecture-principles.md`、`docs/feature-notes/*.md`、`.cursor/rules/*.mdc`、各スキルの `SKILL.md` とスキル直下の `reference.md` と `references/*.md`、`src/features/*/AGENTS.md`、`src/features/*/docs/*.md`、`src/shared/chart-space/AGENTS.md` の相対リンク（ファイルまたは既存ディレクトリ。`#` アンカーは見ない）。コードフェンス内とインラインの `` `...` `` 内は無視。`[text][ref]` 形式と HTML の `href` は見ない。`SKILL.md` の frontmatter に空でない `name` と `description`。スリム化した `implement-change`（入口 `SKILL.md` に `## 着手前` と `## 完了条件`、四つの `references/*.md` に各見出しが1回、入口から四ファイルへリンク）と `review-pr`（`SKILL.md` と `reference.md`。`review-implementation` ディレクトリは無いこと）の骨格。自動検査が無い普遍規則の文言（`keyCode` 229、blur、4.5:1、`:root`、表示モードとの交点、P-AG-04、ゾーンを主語、状態機械、REVIEW.md の指摘、足さない判断だけを書いて完了にしない など）が implement-change か `docs/feature-notes/` に残っていること。`review-pr/reference.md` は「表示モードとの交点」で意図した「対象外」「未記載」以外の空マスを見ること。builder と review-pr は索引の領域メモから feature-notes を読むこと。各 `src/features/<feature>/` と `src/shared/chart-space/` の索引対象ファイルは先頭に `// 責務:` 行が要り、当該 `src/features/<feature>/AGENTS.md` または `src/shared/chart-space/AGENTS.md` のマーカー囲み「ファイル索引」がそれと一致すること。`alwaysApply` ルールと根の `AGENTS.md` のバイト数を標準出力へ出す。ファイル名が `AGENTS.md` のものだけを対象に、根は 12,000 バイト、各 `src/features/*/AGENTS.md` と `src/shared/chart-space/AGENTS.md` は 16,000 バイトまで（生成物の `ft-map.md` や how-to の manual 写しは対象外）。同じ `AGENTS.md` だけを対象に、`PR` と数字の組（`#` や全角 `＃` が間にあっても落ちる）・`フェーズ分け`・`全4本の PR` が無いこと（`Issue #490` は対象外） |
| 回帰の対応 | `npm run check:regression-coverage` | 全機能の見出し、操作名、MCP ツール名、既存の手動ケースが [regression-matrix.md](regression-matrix.md) と [regression-tc.md](regression-tc.md) の項目と一致すること。対応表と付録の行は `|` で閉じ、閉じたあとに引用を続けないこと。注記の一部分では通さない。自動済みのテスト名と、番号付き手順の操作と期待が実在すること。付録 ID の追加と削除は、検査スクリプトの承認済みハッシュを変える。一部自動は計算だけが既存のテストで、残りは自動化予定か手動のままである。自動化予定と手動のままは合格にしない。振る舞いの正しさは保証しない |
| 吹き出し FT 対応表 | `npm run check:speech-bubble-ft-map` | 仕様単位カタログの正本は [spec-units.json](../src/features/speech-bubble/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下と、機能外の主 FT 9 ファイル（`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`）の `// spec:` 注釈。カタログの検証（`fivePlaces` は `required` か `n/a` のみ。`representative` は不可）、未知の仕様単位 ID、カタログ各行の主 FT または `noMainFtReason`、`fivePlaces=required` の5か所カバレッジ（主 FT の試験名トークンで sidebar／bar／milestone／predecessor／connection が揃うか、試験本体の `for…of` が解決した配列に実際に5か所（`sidebar/row` は sidebar とみなす）を含みループ変数を本文で参照する場合、同ファイルの参照ヘルパー本文の AST 上の文字列リテラル・識別子で5か所が揃うこと。コメントは場所トークンに数えない。試験名の `FivePlaces` などの部分一致では飛ばさない）、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) との一致（`npm run generate:speech-bubble-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 68 / 64 / 11 / 36 / 37 の5行）。上記 9 ファイルが `docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| マイルストン FT 対応表 | `npm run check:feature-ft-map`（マイルストン分） | 仕様単位カタログの正本は [spec-units.json](../src/features/milestone/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `src/features/milestone/feature-tests/` 直下と、`feature-tests/` 外の主 FT 6 ファイル（`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/milestone/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 37 / 29 / 0 / 0 の4行）。上記 6 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 機能 FT 対応表（汎用コマンド） | `npm run check:feature-ft-map` | `spec-units.json` がある機能（いまは吹き出しとマイルストン）を順に検査する。吹き出し向けの詳細は上の吹き出し FT 対応表の行、マイルストン向けはマイルストン FT 対応表の行が正本である。`// spec:` の未知 ID は全カタログ ID の和集合で判定する。`check:speech-bubble-ft-map` は吹き出しのカタログだけを未知 ID の判定に使う。振る舞いの正しさは保証しない |
| 循環 import | `npm run check:madge-circular-baseline` | madge とベースライン JSON の一致。**CI frontend で失敗扱い** |
| 重複（警告） | `npm run check:architecture-warn` | jscpd のみ。重複率の上限を超えても CI では失敗にしない。上限は [scripts/check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold` |
| カバレッジ | `npm run test:coverage` | Vitest coverage。閾値を下回ると CI で失敗する。数値は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds`。上げ方と緩和時の記載は [開発ガイド](development.md) |
| 型検査 | `npm run typecheck`（`tsc --noEmit`）。`npm run build` は本番ビルドを含む | `src` |
| Clippy | `cd src-tauri && cargo clippy -- -D warnings` | Rust。警告をエラーにする |
| スケジュール検証 | `npm run check:schedule` | 引数なしなら `src/sample/schedule.ts` |
| カレンダー検証 | `npm run check:calendar` | 引数なしなら `examples/jp-2026.calendar.json` |
| メンバー検証 | `npm run check:members` | 引数なしなら `examples/playground.members.json` |
| 機能 ID の仕様表示 | `npm run spec:show -- <機能ID>` | [external-spec.md](external-spec.md) の該当 `###` 節、仕様単位、主 FT、当該 ID の `// feature:` 注釈付き試験（機能 ID の試験（// feature:））、関連ファイルを出す。関連ファイルには、これまでの関連文書に加え、その ID の `// feature:` がある試験ファイルも含める。同じ ID の見出しが複数あるときは全部。MCP-01 は分割せずその節をそのまま出す。未知の ID は終了コード 1 |
| 機能 ID の `// feature:` 注釈 | `npm test` の中の `node --test scripts/*.test.mjs`（`scripts/check-feature-annotations.test.mjs`） | [external-spec.md](external-spec.md) の各機能 ID が `// feature:`、いずれかの `spec-units.json` の `featureId`、または [regression-tc.md](regression-tc.md) のいずれかに現れること。各 `// feature:` の ID が external-spec の ID か、検査スクリプトの明示例外であること。[自動テスト一覧](#自動テスト一覧) が残るあいだ、一覧の各機能 ID が `// feature:` か leftover 例外表にあること。一覧で照合できた行は、指す試験の `// feature:` にその行の機能 ID が揃っていること（取りこぼし例外表の行を除く）。`// feature:` 行の直後に試験があること |
| バージョン | `npm run version:check` | 5ファイルのバージョン番号と `X.Y.Z` / `X.Y.Z-alpha.N` / `X.Y.Z-beta.N` の形、`tauri.conf.json` の `plugins.updater.endpoints` がそのメジャー用 `updater-X` を指すこと |
| スキル同梱物 | `node --test scripts/how-to-citations.test.mjs` のあと `npm run build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、CI と同じパスで `git diff --exit-code` | 生成前の鮮度と引用、スキーマコピー、検証 bundle、`how-to/manual/` の6ファイルの差分 |

Playwright は手動スクリーンショット用に devDependencies にある。画面コンポーネントの単体 DOM テストには jsdom と `@testing-library/react` を使う（`src/**/*.test.tsx`）。ブラウザ回帰の E2E は `npm run test:browser-regression` で実行する（[development.md](development.md)）。

## ブラウザ回帰

`npm run test:browser-regression` で Playwright が `e2e/browser-regression/specs/*.spec.ts` を実行する（`konva-probe.spec.ts` と `manual-screenshot-only.spec.ts` は別プロジェクト）。機能 ID と `test` 名の対応は `e2e/browser-regression/feature-ids.json` を正本とし、下表はその写しである。DOM 回帰の `AppMenu.recent.dom.test.tsx` は [Vitest 表](#vitest) に載せる。

| ファイル | `test` 名 | 機能 ID |
| --- | --- | --- |
| `export-f5.spec.ts` | downloads HTML and SVG of the smoke schedule and opens the HTML | TC-EXPORT-01, RG-F5-1 |
| `export-f5.spec.ts` | exports only the rows left by the name filter, including rows below the viewport | TC-EXPORT-02 |
| `export-f5.spec.ts` | keeps connection arcs and labels out of HTML and SVG downloads | TC-EXPORT-05b |
| `export-f5.spec.ts` | matches exported summary bars, hollow milestones, and hatches to the screen | TC-HIER-07, TC-VIEW-03, TC-VIEW-04b, TC-VIEW-12 |
| `export-f5.spec.ts` | matches sidebar column visibility in the HTML export | TC-EXPORT-05 |
| `export-f5.spec.ts` | shows the Excel desktop-only message in the export dialog | TC-EXPORT-04 |
| `export-f5.spec.ts` | shows todo column off until enabled | TC-EDIT-22b |
| `export-f5.spec.ts` | filters extra fields by type and keeps them out of HTML and SVG exports | TC-EDIT-20f |
| `hierarchy-guides.spec.ts` | aligns hierarchy editor fields and refuses save when a level is added | TC-HIER-06b |
| `hierarchy-guides.spec.ts` | draws a thin summary bar with dotted gaps, solid spans, and downward caps | TC-VIEW-03 |
| `hierarchy-guides.spec.ts` | drops the stem under a collapsed five-level heading and rejoins it when expanded | RG-F10-1 |
| `hierarchy-guides.spec.ts` | keeps guide rail width and name starts aligned on five-level and three-level samples | TC-HIER-04 |
| `hierarchy-guides.spec.ts` | matches sidebar guides and parent bars for two, three, and five levels | TC-HIER-07 |
| `hierarchy-guides.spec.ts` | shows integer rollup percents beside names at the minimum sidebar width | TC-VIEW-03b |
| `hierarchy-guides.spec.ts` | shows level names above the band for two, three, four, and five levels and omits them when the file has no levels | TC-HIER-01 |
| `hierarchy-guides.spec.ts` | shows the outline mismatch and hides add-heading on a short branch and an empty middle branch | TC-HIER-02, TC-HIER-02b |
| `hierarchy-reorder.spec.ts` | adds a heading from the toolbar menu and from the row menu, then undoes | TC-HIER-05e, EDIT-18 |
| `hierarchy-reorder.spec.ts` | collapses and expands from the triangle | VIEW-01, TC-NAV-04, TC-HIER-04 |
| `hierarchy-reorder.spec.ts` | does not select or open a menu from a short grip click | EDIT-13 |
| `hierarchy-reorder.spec.ts` | does not start a reorder while a name filter leaves one row | EDIT-13, TC-EDIT-15c, TC-EDIT-16c, TC-EDIT-17c |
| `hierarchy-reorder.spec.ts` | renames a category and a group from double click and undoes | EDIT-13 |
| `hierarchy-reorder.spec.ts` | reorders a category on the five-level sample from the grip | TC-HIER-04 |
| `hierarchy-reorder.spec.ts` | reorders a task, a category, and a group from the grip and undoes once | EDIT-13 |
| `hierarchy-reorder.spec.ts` | shows one translucent row while a collapsed category or group grip is dragged | EDIT-13, TC-EDIT-16e, TC-EDIT-17e |
| `hierarchy-reorder.spec.ts` | shows the full name on hover... | VIEW-13, TC-NAV-05, TC-EDIT-15b, TC-EDIT-16b, TC-EDIT-17b |
| `issue-629-context-menu.spec.ts` | keeps the task context menu beside the bar without covering the detail panel at 1280 by 800 | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | scrolls horizontally after a left click when the detail panel would hide the bar at the chart edge | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | keeps scrollX where the user scrolled after selecting a bar | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | does not snap scrollX back after zooming with the bar still selected | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | does not change scrollX when the selected bar already fits in the chart | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | keeps the task context menu clear of the detail panel at 1024 by 768 | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | keeps the pre-click visible span inside the chart after a right click opens the detail panel | EDIT-01, EDIT-11 |
| `issue-629-context-menu.spec.ts` | does not jump scrollX when the window narrows after the user panned away from a selected bar | EDIT-01, EDIT-11 |
| `konva-probe.spec.ts` | probes Konva readability for regression helpers | — |
| `layout-f2.spec.ts` | compares light and dark screenshots of the sample without judging readability | VIEW-16 (#536) |
| `layout-f2.spec.ts` | folds the shortcut list into one column at 480 by 640 | VIEW-16 |
| `layout-f2.spec.ts` | keeps the corner context menu inside the 480 by 640 window | VIEW-16 |
| `layout-f2.spec.ts` | runs 今日 from the command palette and ignores the palette shortcut while a dialog is open | NAV-07 |
| `layout-f2.spec.ts` | shows only short toolbar labels at 1280 by 800 | VIEW-16 |
| `links-f4.spec.ts` | cancels a link drag onto an earlier task with Escape | RG-F4-2, MX-O-59, MX-O-60 |
| `links-f4.spec.ts` | deletes the hovered connection arc with Delete and restores the label with undo | RG-F4-4, MX-O-89 |
| `links-f4.spec.ts` | deletes the hovered predecessor with Delete and restores it with undo | RG-F4-1, MX-O-87, MX-O-88, MX-H-25 |
| `links-f4.spec.ts` | draws connection arcs without arrowheads and with a different stroke from predecessor links | TC-VIEW-15 |
| `links-f4.spec.ts` | drops only the arc of a deleted endpoint and keeps the other label in the file | TC-VIEW-15c |
| `links-f4.spec.ts` | keeps arcs on broken-only lineage and leaves connection-only rows hidden | TC-EDIT-23c |
| `links-f4.spec.ts` | keeps the arrow head outside the successor bar in week and month | TC-VIEW-08c |
| `links-f4.spec.ts` | marks only broken predecessor links red and removes the arrow when collapsed | TC-VIEW-08 |
| `links-f4.spec.ts` | reddens the predecessor while the end is dragged past the successor, before release | TC-VIEW-08b |
| `links-f4.spec.ts` | shows a filled approval diamond and a hollow tentative diamond | RG-F4-3, MX-O-83, TC-VIEW-04b |
| `manual-screenshot-only.spec.ts` | shows the April 2026 today line when the screenshot clock is 2026-04-15 | NAV-02 |
| `milestone-links.spec.ts` | adds a task in the selected group | EDIT-11 |
| `milestone-links.spec.ts` | adds one link by clicking another bar and leaves the mode with escape | EDIT-23 |
| `milestone-links.spec.ts` | changes confidence and tags from the detail and undoes | EDIT-04 |
| `milestone-links.spec.ts` | deletes a milestone and its bubble in one undo | EDIT-07, EDIT-10 |
| `milestone-links.spec.ts` | deletes a milestone used as a filter and leaves the selection | EDIT-07, FILTER-03 |
| `milestone-links.spec.ts` | does not add a link below the drag thresholds | EDIT-23 |
| `milestone-links.spec.ts` | duplicates from the menu with an empty predecessor and undoes | EDIT-10 |
| `milestone-links.spec.ts` | edits a milestone from the name menu and undoes | MX-O-84 |
| `milestone-links.spec.ts` | edits the title with enter, tab, and escape, and ignores composing keys as a stand-in | EDIT-03 |
| `milestone-links.spec.ts` | enters link mode from the button and ctrl or meta L, not from L alone | EDIT-23 |
| `milestone-links.spec.ts` | moves the milestone focus with escape without closing the detail | VIEW-04c |
| `milestone-links.spec.ts` | opens the note from the icon and from the menu | VIEW-11 |
| `milestone-links.spec.ts` | refuses a self predecessor and a cycle from the detail | EDIT-04 |
| `milestone-links.spec.ts` | replaces assignees from the detail and the bulk panel and undoes | EDIT-04s |
| `milestone-links.spec.ts` | toggles task confidence from the menu and undoes | EDIT-04 |
| `normal-clock.spec.ts` | does not install the screenshot clock in the normal browser | SYNC-01 |
| `settings-catalog.spec.ts` | adds a custom list without a dialog | TC-SET-08k |
| `settings-catalog.spec.ts` | adds a status, colors the bar, and keeps the description after reload | TC-SET-08d |
| `settings-catalog.spec.ts` | adds two new extensions with one field each and can return to the previous radio | TC-SET-10h |
| `settings-catalog.spec.ts` | aligns month-day, duration, percent, status, overrun, and assignee columns | TC-SET-01c |
| `settings-catalog.spec.ts` | downloads the renamed extension and shows the new id in settings | TC-SET-10i |
| `settings-catalog.spec.ts` | grays a non-working weekday and restores weekends after the calendar is removed | TC-SET-03, TC-SET-03b |
| `settings-catalog.spec.ts` | hides the member description on the list, the detail, and the chart | TC-SET-02o |
| `settings-catalog.spec.ts` | keeps 200 percent and auto after reload | TC-SET-01 |
| `settings-catalog.spec.ts` | keeps a description, drops a blank instruction, and keeps the footer inside a narrow overlay | TC-SET-08o |
| `settings-catalog.spec.ts` | keeps extension definitions after reload and leaves schedule field values unsaved | TC-SET-10c |
| `settings-catalog.spec.ts` | keeps one close button and the footer inside a viewport under 900 pixels | TC-SET-10g |
| `settings-catalog.spec.ts` | keeps settings rows inside the dialog at 50 and 200 percent in light and dark | TC-SET-07c |
| `settings-catalog.spec.ts` | keeps the assignee id and shows the unknown member after the person is deleted | TC-SET-02n |
| `settings-catalog.spec.ts` | leaves chart assignee text unchanged when an unused catalog is renamed | TC-SET-02j |
| `settings-catalog.spec.ts` | leaves the active catalog unchanged when a new catalog is created | TC-SET-02k |
| `settings-catalog.spec.ts` | leaves the active catalog unchanged when JSON is downloaded | TC-SET-02l |
| `settings-catalog.spec.ts` | opens a one-item color draft and leaves the active list unchanged | TC-SET-09e |
| `settings-catalog.spec.ts` | reorders statuses, downloads JSON that passes check:statuses, and leaves the active list unchanged when copied | TC-SET-08f |
| `settings-catalog.spec.ts` | shows catalog status colors, overdue borders, and lightning folds on the bars | TC-SET-08, TC-SET-08b, TC-SET-08c, TC-SET-08g |
| `settings-catalog.spec.ts` | shows the color field on detail, bulk, and duplicate, and separates leave-unchanged from none | TC-SET-09 |
| `settings-catalog.spec.ts` | steps the display scale from the shortcut without zooming the page | TC-SET-01b |
| `settings-diff.spec.ts` | adds a color list and refuses a blank or duplicate id | TC-SET-09h |
| `settings-diff.spec.ts` | clicks a diff row without changing a multi-selection | FILE-07 |
| `settings-diff.spec.ts` | closes the field overlay with escape | SET-10 |
| `settings-diff.spec.ts` | collapses back to the handle and copies with the shortcut without opening the column | TC-FILE-07p |
| `settings-diff.spec.ts` | discards or keeps a status draft and removes a catalog from the overlay | SET-08 |
| `settings-diff.spec.ts` | keeps the chart width as the remainder beside the detail and the diff column | TC-FILE-07r, RG-F11-2 |
| `settings-diff.spec.ts` | keeps the connection dialog open until both fields are filled | TC-EDIT-23 |
| `settings-diff.spec.ts` | leaves the chart still and shows the band-off message | TC-FILE-07y |
| `settings-diff.spec.ts` | leaves the chart still and shows the filter-hidden message | TC-FILE-07x |
| `settings-diff.spec.ts` | opens the diff from the right-edge handle and shows the old and new end | TC-FILE-07, RG-F11-1 |
| `settings-diff.spec.ts` | opens the diff handle after removing one connection | TC-FILE-07z, EDIT-23 |
| `settings-diff.spec.ts` | places the copy notice off the diff column and scrolls only the list at height 800 | TC-FILE-07b, RG-F11-4 |
| `settings-diff.spec.ts` | saves a member display name from the overlay and leaves an unused catalog unchanged | TC-SET-02c |
| `settings-diff.spec.ts` | scrolls only the list under the diff heading | TC-FILE-07q |
| `settings-diff.spec.ts` | scrolls to the parent row and marks it when a deleted task row is pressed | TC-FILE-07w |
| `settings-diff.spec.ts` | shows no difference after save and turns the empty column into a body when edited | TC-FILE-07c, TC-FILE-07m |
| `chart-bar-bubble-menu.spec.ts` | adds a bar bubble from the task bar context menu at the right edge | EDIT-24 |
| 同上 | adds a bar bubble from the task bar context menu at the top edge | EDIT-24 |
| `chart-space-layout.spec.ts` | matches timeline header css height to the header stage at 100 and 200 percent | VIEW-04 |
| `chart-space-layout.spec.ts` | matches timeline body height to the body stage at 100 and 200 percent | VIEW-04 |
| `chart-space-layout.spec.ts` | keeps playground milestone diamond vertical screen rect while dragging horizontally across the chart-space matrix | EDIT-07 |
| `chart-space-screen-rect.spec.ts` | matches milestone diamond screen rect to the diamond center and radius in integer pixels | VIEW-04 |
| `chart-space-screen-rect.spec.ts` | matches task bar screen rect to the bar body in integer pixels | VIEW-04 |
| `chart-space-overlay-matrix.spec.ts` | keeps chart bubble tail anchors on bar and diamond attach points across the chart-space matrix | VIEW-04, EDIT-24 |
| `chart-space-overlay-matrix.spec.ts` | matches milestone hover overlay screen edges to independent band geometry across the playground matrix | VIEW-04 |
| `chart-space-overlay-matrix.spec.ts` | matches milestone date chip edges to independent geometry across hover and drag playground matrix | VIEW-04, EDIT-07 |
| `chart-space-overlay-matrix.spec.ts` | clamps milestone date chip at chart left and right with independent left | VIEW-04, EDIT-07 |
| `chart-space-overlay-matrix.spec.ts` | shows date chip after horizontal drag starts and hides it after drop without restoring hover | TC-EDIT-07, TC-EDIT-07i |
| `chart-space-overlay-matrix.spec.ts` | does not show milestone date chip on zero-day click or in link draw mode | TC-VIEW-04d, TC-EDIT-07i |
| `chart-space-overlay-matrix.spec.ts` | matches milestone date chip size to task bar drag date chip at 200 percent display scale | EDIT-07 |
| `chart-space-overlay-matrix.spec.ts` | matches milestone drag date chip label to committed milestone date on drop | TC-EDIT-07i |
| `chart-space-overlay-matrix.spec.ts` | shows milestone hover date chip for short and visually empty names | TC-VIEW-04d |
| `chart-space-overlay-matrix.spec.ts` | shifts playground milestone dates by three days after a horizontal diamond drag at 100 and 200 percent | EDIT-07 |
| `sidebar-bubble-diff-strip.spec.ts` | shows the diff strip handle after adding a bubble to a saved file | FILE-07, EDIT-24 |
| `sidebar-bubble-visible-after-add.spec.ts` | long schedule bubble is visible and hit-testable after context-menu add | EDIT-24 |
| 同上 | smoke schedule add then keyboard edit commits multiline text | EDIT-24 |
| 同上 | smoke schedule bubble is visible and hit-testable after context-menu add | EDIT-24 |
| 同上 | smoke schedule bubble stays hit-testable at display scale 2 | EDIT-24 |
| `speech-bubble-collapse-clearance.spec.ts` | speech bubble body text does not overlap the collapse button | EDIT-24 |
| `sidebar-bubbles.spec.ts` | adds, edits, drags, widens, deletes, and undoes a sidebar bubble | EDIT-24 |
| `sidebar-bubbles.spec.ts` | explain overlay bubble mark highlights bubble not task bar | VIEW-16, EDIT-24 |
| `sidebar-bubbles.spec.ts` | retargets a sidebar bubble by dragging the attach handle to another row | EDIT-24 |
| `sidebar-bubbles.spec.ts` | retargets a sidebar bubble by dragging the attach handle to another bubble midpoint | EDIT-24 |
| `sidebar-bubbles.spec.ts` | deleteBubble_withChildren_removesDescendantsWithoutDialog | EDIT-10, EDIT-24 |
| 同上 | deleteBubble_withChildren_undoRestoresAllInOneStep | EDIT-10, EDIT-24 |
| `smoke-edit-drag.spec.ts` | clears the selection when the filter changes | TC-EDIT-01b |
| `smoke-edit-drag.spec.ts` | commits a drag that starts as a right click and undoes it once | EDIT-02, EDIT-11 |
| `smoke-edit-drag.spec.ts` | does not change horizontal scroll when a visible bar is clicked | NAV-01 |
| `smoke-edit-drag.spec.ts` | does not focus the detail name when the period edge is clicked | EDIT-03 |
| `smoke-edit-drag.spec.ts` | drags one bar across a non-working day without showing 休 | VIEW-09 |
| `smoke-edit-drag.spec.ts` | extends the selection with shift and arrow keys | EDIT-10 |
| `smoke-edit-drag.spec.ts` | keeps the empty group 後半 when delete is cancelled | EDIT-12 |
| `smoke-edit-drag.spec.ts` | opens the bar menu and keeps 設計 selected when the left edge is right-clicked | EDIT-02 |
| `smoke-edit-drag.spec.ts` | keeps 調査 when delete is cancelled | EDIT-10 |
| `smoke-edit-drag.spec.ts` | selects by click, shift range, and ctrl or meta toggle | EDIT-10 |
| `smoke-edit-drag.spec.ts` | shows month day chips mid drag without overlapping the bar (EDIT-02b) | TC-EDIT-02b |
| `smoke-edit-drag.spec.ts` | shows only add-milestone on an empty chart right click | EDIT-07 |
| `smoke-edit-drag.spec.ts` | shows only delete after shift-clicking 調査 and 設計 | EDIT-10 |
| `smoke-nav-scroll.spec.ts` | drags the sidebar boundary and keeps the row and bar on the same y | TC-NAV-06 |
| `smoke-nav-scroll.spec.ts` | keeps sticky headings in sync... | TC-NAV-01f |
| `smoke-nav-scroll.spec.ts` | scrolls the long list until row 40... | NAV-01, FILE-01 |
| `smoke-nav-scroll.spec.ts` | scrolls the sidebar horizontally with the wheel and zooms there | NAV-01 |
| `smoke-nav-scroll.spec.ts` | scrolls with ctrl or meta and the arrow keys... | NAV-01 |
| `smoke-nav-scroll.spec.ts` | shifts the chart horizontally with shift and the wheel | NAV-01 |
| `smoke-view-nav.spec.ts` | leaves 設計 unchanged when escape is pressed before release (EDIT-02) | EDIT-02 |
| `smoke-view-nav.spec.ts` | moves 設計 to 2026-04-06 through 2026-04-10 on release and adds one undo (EDIT-02) | EDIT-02 |
| `smoke-view-nav.spec.ts` | pans the empty chart 80px without moving the list vertically (NAV-01) | NAV-01 |
| `smoke-view-nav.spec.ts` | sets day week and month widths to 40 22 and 8 and fits (NAV-02, NAV-03) | NAV-02, NAV-03 |
| `smoke-view-nav.spec.ts` | shows the smoke fixture title and task names (VIEW-01) | VIEW-01 |
| `view-appearance.spec.ts` | adds no task on cancel or Escape and keeps the dialog open when the end is before the start | TC-EDIT-14b |
| `view-appearance.spec.ts` | asks to narrow the predecessor search when there are more than 50 tasks | TC-EDIT-05b |
| `view-appearance.spec.ts` | clears tag selection when a task is added under a tag filter | TC-EDIT-08d |
| `view-appearance.spec.ts` | relaxes a done status filter when a task is added and selects the new row | TC-EDIT-08 |
| `view-appearance.spec.ts` | closes only the predecessor list on Escape and leaves the detail open | TC-EDIT-05d |
| `view-appearance.spec.ts` | does not reorder a filtered task, category, or group from the grip | TC-EDIT-15c, TC-EDIT-16c, TC-EDIT-17c |
| `view-appearance.spec.ts` | drags the sidebar boundary, restores it on double click, and shrinks only the applied width | TC-NAV-06 |
| `view-appearance.spec.ts` | fills in-progress bars with a darker progress segment, done in green, and not-started in gray | TC-VIEW-02 |
| `view-appearance.spec.ts` | hides the extra-fields section on the startup sample | TC-EDIT-04l |
| `view-appearance.spec.ts` | keeps the confirmation calendar inside the viewport | TC-EDIT-04o |
| `view-appearance.spec.ts` | leaves unknown color ids and catalog-only risk unpainted, and hides the color field on the startup sample | TC-VIEW-14 |
| `view-appearance.spec.ts` | matches overdue borders, overrun frames, and lightning folds to isOverdue and lightningDate for the page today | TC-VIEW-05, TC-VIEW-06, TC-VIEW-07 |
| `view-appearance.spec.ts` | matches score and progress field widths to the note and shows a percent sign | TC-EDIT-04n |
| `view-appearance.spec.ts` | meets a 4.5 to 1 contrast for extra-field text and the percent sign in light and dark | TC-EDIT-04r |
| `view-appearance.spec.ts` | omits the task itself from predecessor options | TC-EDIT-05 |
| `view-appearance.spec.ts` | removes the survey on redo and restores it again on undo, with the selection still empty | RG-S3-11 |
| `view-appearance.spec.ts` | removes the task and the predecessor line after the delete is confirmed | TC-EDIT-09 |
| `view-appearance.spec.ts` | restores the survey note and the design link after delete and undo, and leaves the selection empty | RG-S3-10 |
| `view-appearance.spec.ts` | scrolls milestone names to the right edge, ellipsizes past 24 characters, and shows the full name on hover | TC-VIEW-04 |
| `view-appearance.spec.ts` | scrolls the highlighted milestone into view and leaves the value unchanged on Enter | TC-EDIT-04i |
| `view-appearance.spec.ts` | selects from the bar and the row and clears on the background | TC-EDIT-01 |
| `view-appearance.spec.ts` | shows tentative hatch, committed solid bar, and no 未確定 in the task list | TC-VIEW-12 |
| `view-appearance.spec.ts` | shows the full name on hover and does not drag the name, then reorders from the grip | TC-NAV-05, TC-EDIT-15b, TC-EDIT-16b, TC-EDIT-17b |
| `view-appearance.spec.ts` | shows the full task name, ellipsizes the hierarchy line, and shows the full path on hover | TC-EDIT-05c |
| `view-appearance.spec.ts` | shows unassigned, known, and unknown assignee chips on the list and in the HTML and SVG download | TC-VIEW-10 |
| `view-appearance.spec.ts` | ties todo checks to progress, hides checks under the row, and omits todos from HTML and SVG | TC-EDIT-22 |

## CI での実行

| ワークフロー | きっかけ | 実行するもの |
| --- | --- | --- |
| `.github/workflows/ci.yml` | `develop`、`main` 向けの pull request | 変更パスがフロントなら `version:check`、`build`、`lint`、`check:mcp-tool-names`、`check:operation-entries`、`check:regression-coverage`、`check:madge-circular-baseline`（循環 import）、`test:ci`（閾値未満は失敗）、`check:architecture-warn`（jscpd。上限超過は警告）、`check:schedule`、`check:calendar`、`check:members`、`node --test scripts/how-to-citations.test.mjs`（生成前）、`build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、`npm audit --audit-level=moderate` の報告（失敗にしない）、`npm audit --audit-level=high`、スキル同梱物と `how-to/manual/` の差分。Rust なら `npm ci` のあと `version:check`、Ubuntu と Windows で Clippy と `cargo test --locked`、Ubuntu だけ `cargo audit` の報告（失敗にしない）。操作マニュアルのサイト入力なら `npm ci` のあと `build:manual-site`、`node --test scripts/how-to-citations.test.mjs`（生成前）、`build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、マニュアル6ファイルと `how-to/manual/` の差分。エージェント向け文書だけ（フロント・Rust・`manual` と重ならないパス）なら `npm run check:agent-docs` と `node --test scripts/check-agent-docs.test.mjs`。最後に集約ジョブ `ci` が成功する |
| `.github/workflows/pages.yml` | `main` への push（操作マニュアルとサイトビルドの入力）または `workflow_dispatch` | `npm ci` のあと `build:manual-site` を GitHub Pages へ公開する |
| `.github/workflows/release.yml` | `main` または `release/**` への push | 版、ブランチ、タグの検査のあと、環境 `release` の承認のあと、更新用署名付きの Ubuntu deb と Apple Silicon の dmg を GitHub Release へ出す。安定版では Windows が署名しない MSIX を Microsoft Store（`9PP41TRJ8ZT8`）へ提出する。Pre-release では Windows NSIS と `schedule-viewer-codesign.cer` と `latest-windows-x86_64.json` を出す。`latest-linux-x86_64.json`、`latest-darwin-aarch64.json` と、安定版では `linux-x86_64` と `darwin-aarch64` の `latest.json`、Pre-release では `windows-x86_64` も含む `latest.json`、`SHA256SUMS` を載せる。Pre-release では Latest を付けず `updater-X` も更新しない。安定版の `checksums` は deb と dmg の成功を待ち、Store 提出の成否では止まらない。`main` は安定版で CHANGELOG から本文を組み立てる。安定版ではビルド前に GitHub Release を作り、`checksums` が `updater-X` を更新し、より大きいメジャーが無いときだけ Latest を付ける。`release/X.Y.Z` は Pre-release で、アルファまたはベータに応じた短い確認用の本文 |

`develop` への push だけでは CI は動かない。`docs/*.md` だけの変更（操作マニュアル以外）ではフロントと Rust と `manual` はスキップするが、集約ジョブ `ci` は成功する。`agentdocs` ジョブは `npm run check:agent-docs` と `node --test scripts/check-agent-docs.test.mjs` を走らせる。**agentdocs だけ**が立つのは、変更がフロント・Rust・`manual` に当たらないときである。`.cursor/skills/write-*` と `how-to/` の SKILL・`references` は frontend と重なり、`.cursor/skills/schedule-talk/` の SKILL・`references` は Rust と重なる。詳細は [開発ガイド](development.md#ブランチと-ci) にある。

## 自動テスト一覧

### 吹き出しのポインター診断

| ファイル | ケース | 機能 ID |
| --- | --- | --- |
| `src/features/speech-bubble/model/speechBubblePointerTrace.test.ts` | `pointer trace ring keeps the newest 500 entries` | — |
| 同上 | `pointer trace export includes app version os platform and uiScale` | — |
| `src/features/speech-bubble/hooks/useSpeechBubblePointerTrace.test.tsx` | `pointer trace stays empty and adds no listeners while off` | — |
| 同上 | `pointer trace records a mounted pointer sequence in order while on` | — |
| 同上 | `pointer trace records press and selection apply in order` | — |
| 同上 | `pointer trace keeps the opening pointerdown press and drag-start across a long unselected drag` | — |
| `src/features/speech-bubble/model/speechBubblePointerTraceExport.test.ts` | `pointer trace save and clipboard send app version os platform and uiScale` | — |
| `src/features/speech-bubble/components/SpeechBubblePointerTraceSettings.test.tsx` | `pointer trace settings checkbox starts off` | — |
| 同上 | `pointer trace settings and recording stay off in production builds` | — |
| `src/features/speech-bubble/feature-tests/SpeechBubblePointerTracePlaces.dom.test.tsx` | `pointer trace records press then drag-start for every bubble place` | — |
| 同上 | `pointer trace records press then drag-start once from the retarget handle at every bubble place` | — |
| 同上 | `pointer trace records press then drag-start once from the retarget hit at every bubble place` | — |

### node:test

| ファイル | ケース | 機能 ID |
| --- | --- | --- |
| `scripts/build-user-manual-site.test.mjs` | 同じページ内の `#見出し` は、その HTML の見出し id と照合する。無いときは HTML ファイル名を出して失敗する | — |
| `scripts/how-to-citations.test.mjs` | `how-to manual bundle matches stripped sources and exact six files` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `assertHowToManualBundleState rejects missing file` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `assertHowToManualBundleState rejects extra file` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `assertHowToManualBundleState rejects extra directory` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `assertHowToManualBundleState rejects stale content` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `assertHowToManualBundleState rejects leftover image tokens` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `strip removes image tokens from features sample` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `declared citations in SKILL and questions use known manual slugs`（`SKILL.md` と `docs/how-to-questions.md` に書いた引用だけ。LLM の返答は対象外） | SET-05 |
| `scripts/how-to-citations.test.mjs` | `docs how-to-questions has eight fixed question headings` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `features.md#設定 is a valid citation` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `features.md#この見出しは無い is rejected` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `features.md heading ファイルを開く・保存する uses slug ファイルを開く保存する` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `duplicate manual headings use github-slugger -1 suffix` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `slash-qualified citation manual/features.md#設定 is rejected` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `unknown file bogus.md#foo is rejected` | SET-05 |
| `scripts/how-to-citations.test.mjs` | `extractFileHeadingCitations finds citations in markdown` | SET-05 |
| `scripts/check-madge-circular-baseline.test.mjs` | `check-madge-circular-baseline matches madge-circular-baseline.json` | — |
| `scripts/check-feature-ft-map.test.mjs` | `check-feature-ft-map passes on the repository` | — |
| 同上 | `feature with spec-units.json but no ft-map fails` | — |
| 同上 | `unknown spec id belonging to no catalog fails generic check` | — |
| 同上 | `other feature catalog id does not fail generic check` | — |
| 同上 | `other feature catalog id does not fail speech-bubble check` | — |
| `scripts/check-speech-bubble-ft-map.test.mjs` | `check-speech-bubble-ft-map passes on the repository` | EDIT-24 |
| 同上 | `unknown spec ID in // spec: comment fails` | EDIT-24 |
| 同上 | `missing // spec: for a covered unit fails` | EDIT-24 |
| 同上 | `// spec: in regression file fails` | EDIT-24 |
| 同上 | `stale ft-map.md fails freshness` | EDIT-24 |
| 同上 | `unreadable it.each in feature-tests fails` | EDIT-24 |
| 同上 | `a subdirectory other than regression under feature-tests fails` | EDIT-24 |
| 同上 | `ftMatrixCases unwrap reads all each titles` | EDIT-24 |
| 同上 | `fivePlaces representative fails` | EDIT-24 |
| 同上 | `required unit missing one of five places fails` | EDIT-24 |
| 同上 | `probe_sidebar_onlyAtFivePlaces fails without five-place body coverage` | EDIT-24 |
| 同上 | `probe PLACES sidebar-only loop fails five-place coverage` | EDIT-24 |
| 同上 | `probe five-place names only in comments fails coverage` | EDIT-24 |
| 同上 | `toolbar in test name is not counted as bar` | EDIT-24 |
| 同上 | `unparseable ftMatrixCases wrapper fails` | EDIT-24 |
| 同上 | `it.each .map titles are still parsed with // spec:` | EDIT-24 |
| 同上 | `nested regression tests are counted in metrics` | EDIT-24 |
| 同上 | `wrong regression test count in ft-map metrics fails` | EDIT-24 |
| 同上 | `parseSpecIdsFromLine rejects a long hyphen run without hanging` | EDIT-24 |
| 同上 | `docs missing an outside main FT path fails` | EDIT-24 |
| 同上 | `generated ft-map escapes backslash in table cells` | EDIT-24 |
| `scripts/check-regression-coverage.test.mjs` | `a matrix row that continues after the closing pipe fails` | — |
| 同上 | `a manual-case row that continues after the closing pipe fails` | — |
| 同上 | `ftMatrixCases wrapped it.each titles satisfy auto refs` | — |
| `scripts/check-operation-entries.test.mjs` | `check-operation-entries matches labels and MCP names in operation-entries.md` | — |
| 同上 | `wrong TOOLBAR_SHORT key in toolbar column fails validation` | — |
| 同上 | `removed context menu label token fails validation` | — |
| 同上 | `forbidden --window on open_windows CLI fails validation` | — |
| 同上 | `unresolved feature ID 他 fails validation` | — |
| 同上 | `false quoted guide span fails validation` | — |
| 同上 | `schedule_diff row must not use baseline_diffs MCP name` | — |
| 同上 | `missing TOOLBAR_SHORT catalog citation fails toolbar short coverage` | — |
| 同上 | `hamburger label drift from SHARED_FILE_MENU_ROWS fails validation` | — |
| 同上 | `wrong Mac shortcut for palette tierDay fails validation` | — |
| 同上 | `palette label absent from buildCommandPaletteItems fails validation` | — |
| 同上 | `production doc passes direct validateOperationEntryCoverage` | — |
| 同上 | `toolbar visible label must match TOOLBAR_SHORT value exactly` | — |
| 同上 | `empty fixed context-menu label fails catalog coverage` | — |
| 同上 | `visible right-click text outside backticks fails validation` | — |
| 同上 | `focus_window without --window fails validation` | — |
| 同上 | `file_action with invalid action fails validation` | — |
| 同上 | `recent palette double prefix fails validation` | — |
| 同上 | `malformed main-table column count fails parse` | — |
| 同上 | `fake toolbar undo label fails validation` | — |
| 同上 | `fake toolbar today label fails validation` | — |
| 同上 | `cleared hierarchy toolbar fails validation` | — |
| 同上 | `wrong display scale enlarge keys fail validation` | — |
| 同上 | `delete shortcut with NotAKey fails validation` | — |
| 同上 | `empty tierDay shortcut with palette label fails validation` | — |
| 同上 | `wrong context menu template placeholder fails validation` | — |
| 同上 | `empty chart-scroll shortcut cell fails shortcutReference consumption` | — |
| 同上 | `empty zoom-wheel shortcut cell fails shortcutReference consumption` | — |
| 同上 | `display scale enlarge without Mac counterpart fails validation` | — |
| 同上 | `fake toolbar lineage follow label fails validation` | — |
| 同上 | `fake toolbar clear-all-filters label fails validation` | — |
| 同上 | `fake toolbar shortcuts glyph fails validation` | — |
| 同上 | `fake toolbar add-milestone label fails validation` | — |
| 同上 | `fake toolbar edit-title label fails validation` | — |
| 同上 | `fake toolbar lineage button label fails validation` | — |
| 同上 | `fake toolbar dirty save-status label fails validation` | — |
| 同上 | `fake filter-panel toolbar backtick fails validation` | — |
| 同上 | `fake external reload status-bar toolbar label fails validation` | — |
| 同上 | `fake toolbar search toggle literals fail validation` | — |
| 同上 | `fake link-mode toolbar static label fails validation` | — |
| 同上 | `fake explanation-dismiss banner toolbar label fails validation` | — |
| 同上 | `fake add-task split menu label fails validation` | — |
| 同上 | `redo toolbar showing delete formal fails wrong-owner validation` | — |
| 同上 | `delete-task toolbar showing fit formal fails wrong-owner validation` | — |
| 同上 | `required redo toolbar empty cell fails validation` | — |
| 同上 | `undo toolbar extra slash segment fails validation` | — |
| 同上 | `dirty save toolbar extra plain text fails validation` | — |
| 同上 | `required undo toolbar note-only cell fails validation` | — |
| 同上 | `go-today toolbar hides delete formal in note fails validation` | — |
| 同上 | `fit toolbar hides delete formal in note fails validation` | — |
| 同上 | `undo toolbar fake word in note fails validation` | — |
| 同上 | `toolbar catalog source extractions are non-empty and live-derived` | — |
| 同上 | `parseToolbarUiSourceFromText throws when toolbar search block is missing` | — |
| 同上 | `undo toolbar backtick delete in note fails validation` | — |
| 同上 | `undo toolbar backtick fake in note fails validation` | — |
| 同上 | `go-today invalid title tail without ni fails validation` | — |
| 同上 | `undo toolbar ASCII fake in note fails validation` | — |
| 同上 | `undo toolbar long japanese garbage in note fails validation` | — |
| 同上 | `search toolbar suffix after note with fake token fails validation` | — |
| 同上 | `add-task toolbar menu suffix fake token fails validation` | — |
| 同上 | `dirty save toolbar backtick delete formal instead of saveStatus fails validation` | — |
| 同上 | `dirty save toolbar extra delete backtick in note fails validation` | — |
| 同上 | `lineage toolbar fake dynamic template backtick fails validation` | — |
| 同上 | `undo toolbar tierDay TOOLBAR_SHORT in note fails validation` | — |
| 同上 | `undo toolbar pencil metadata in note fails validation` | — |
| 同上 | `undo toolbar cross-row saveStatus citation backtick fails validation` | — |
| 同上 | `dirty save toolbar cross-row undo formal backtick fails validation` | — |
| 同上 | `undo toolbar cross-row tier-toggle metadata fails validation` | — |
| `scripts/check-consult-lazy-loading.test.mjs` | `stub must reject every relocated session body heading` | — |
| `scripts/check-consult-lazy-loading.test.mjs` | `check-consult-lazy-loading structural guard` | — |
| `scripts/check-feature-annotations.test.mjs` | `repository feature annotations pass the checker` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker fails when one // feature: annotation is removed` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker fails when a // feature: ID is shifted to EDIT-0` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker fails on an unknown // feature: ID that is not in the exception table` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker fails when a // feature: line is not followed by a test` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker accepts a leftover-only list ID that is in the leftover exception table` | — |
| `scripts/check-feature-annotations.test.mjs` | `checker fails when a matched list row loses its // feature: ID while the ID remains on another test` | — |
| `scripts/format-check-record.test.mjs` | `shaIdentity valid when full SHAs match` | — |
| `scripts/format-check-record.test.mjs` | `shaIdentity stale when full SHAs differ` | — |
| `scripts/format-check-record.test.mjs` | `shaIdentity invalid when SHA missing or malformed` | — |
| `scripts/format-check-record.test.mjs` | `missing command output yields unknown metrics not zero` | — |
| `scripts/format-check-record.test.mjs` | `parseLintWarningCount from synthetic eslint fixture` | — |
| `scripts/format-check-record.test.mjs` | `parseCoverageLinesPercent from synthetic vitest text-summary fixture` | — |
| `scripts/format-check-record.test.mjs` | `parseCoverageLinesPercent prefers global summary over scoped threshold errors` | — |
| `scripts/format-check-record.test.mjs` | `parseMadgeCycleCount from synthetic madge OK fixture` | — |
| `scripts/format-check-record.test.mjs` | `parseJscpdDuplicatedLinesPercent from synthetic jscpd ERROR over threshold` | — |
| `scripts/format-check-record.test.mjs` | `parseJscpdDuplicatedLinesPercent from synthetic jscpd silent detection line` | — |
| `scripts/format-check-record.test.mjs` | `parseJscpdDuplicatedLinesPercent without detection percent stays unknown` | — |
| `scripts/format-check-record.test.mjs` | `parseJscpdDuplicatedLinesPercent from synthetic jscpd total row` | — |
| `scripts/format-check-record.test.mjs` | `collectMetrics maps synthetic fixtures to command rows` | — |
| `scripts/format-check-record.test.mjs` | `nonzero command exit marks failed aggregate status` | — |
| `scripts/format-check-record.test.mjs` | `failed or missing command exit makes usableForGuideline false despite valid sha` | — |
| `scripts/format-check-record.test.mjs` | `durationMs provenance is provided only when caller supplied a number` | — |
| `scripts/format-check-record.test.mjs` | `record limits state shaIdentity is not execution proof` | — |
| `scripts/format-check-record.test.mjs` | `phase log migration preserves #551 and #475 structured history` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator allows future numeric token fields` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator rejects #475 plan effort not high` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator rejects #475 review effort not high` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator rejects #475 implement effort not unknown` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator rejects #475 fix composer effort not unknown` | — |
| `scripts/format-check-record.test.mjs` | `phase log validator rejects fabricated old table March migration phrase` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects high effort without effort_basis` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord accepts configured high plan with effort_basis configured` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects fix_rounds mismatch` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects dropped earlier phase` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision allows appended correction and integration status change` | — |
| `scripts/format-check-record.test.mjs` | `#591 record uses as-of integration_status without validator pinning open forever` | — |
| `scripts/format-check-record.test.mjs` | `committed #592 canonical record matches high plan configured and fix_rounds 1` | — |
| `scripts/format-check-record.test.mjs` | `phase log practice entries link canonical #591 and #592 records` | — |
| `scripts/format-check-record.test.mjs` | `#591 committed record reflects GitHub user merge and keeps verified_head_sha` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision accepts #591 user merge phase and merged integration_status` | — |
| `scripts/format-check-record.test.mjs` | `#591 committed record verified_head_sha matches latest MERGE-READY review` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects verified_head_sha missing when MERGE-READY review exists` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects mutated committed #591 phase prefix` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects replaced committed #591 correction prefix` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects reordered committed #591 phases` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects deleted committed #591 correction` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects stale verified_head_sha after appended NOT-READY review` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord accepts null verified_head_sha after NOT-READY withdrawal` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord preserves verified_head when appended review has no readiness judgment` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord requires new head after MERGE-READY re-ready on later head` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord review_outcome NOT-READY overrides positive findings text` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects invalid review_outcome on review phase` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects uncited merge_summary tokens on committed #591 clone (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord accepts cited merge_summary tokens with appended observation (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecordRevision rejects merge_summary token change without fresh observation (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord accepts merge_summary token change with fresh observation (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects rollup_observation without provenance (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects rollup_observation key value mismatch (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects MERGE-READY without head_sha_reviewed on #591 clone (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects MERGE-READY with malformed head_sha_reviewed (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord rejects legacy Ready findings without head_sha_reviewed on #591 clone (example)` | — |
| `scripts/format-check-record.test.mjs` | `validatePhaseRecord NOT-READY with Ready prose does not require positive head (example)` | — |
| `scripts/format-check-record.test.mjs` | `shaIdentityStatus unit cases` | — |
| `scripts/check-review-agent-frontmatter.test.mjs` | `review-behavior agent frontmatter name model readonly` | — |
| `scripts/check-review-agent-frontmatter.test.mjs` | `review-behavior agent explicit invocation and review-pr link` | — |
| `scripts/check-speech-bubble-pointer-decision.test.mjs` | `check-speech-bubble-pointer-decision exits 0 on repository sources` | — |
| `scripts/eslint-speech-bubble-guards.test.mjs` | `runs snap rule on src/features/speech-bubble/model/bubbleSnapAnchor.ts` | EDIT-24 |
| `scripts/eslint-chart-space-guards.test.mjs` | `no-milestone-offset-y-math-outside-helper` | — |
| 同上 | `no-scroll-y-math-outside-helper` | — |
| `scripts/eslint-chart-space-guards.test.mjs` | `runs scroll rule on milestone band production file` | — |
| 同上 | `does not run scroll rule on Timeline.tsx` | — |
| 同上 | `does not run chart-space scroll-y rule on Timeline.tsx` | — |
| 同上 | `does not run chart-space guards on chart-space test files` | — |
| 同上 | `current repository guard targets have zero chart-space rule errors` | — |
| 同上 | `runs chart-space getBoundingClientRect rule on src/features/speech-bubble/model/chartBarBubbleLayout.ts` | — |
| 同上 | `runs chart-space getBoundingClientRect rule on src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx` | — |
| 同上 | `runs chart-space getBoundingClientRect rule on src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts` | — |
| 同上 | `runs chart-space getBoundingClientRect rule on src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts` | — |
| 同上 | `does not run chart-space getBoundingClientRect rule on src/App.tsx` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/model/bubbleLayout.ts` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/model/chartBarBubbleLayout.ts` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/model/chartLinkBubbleLayout.ts` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/model/chartBubbleRetarget.ts` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/components/ChartMilestoneBubbles.tsx` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/components/ChartBarBubbles.tsx` | — |
| 同上 | `runs chart-space scroll-y rule on src/features/speech-bubble/components/ChartLinkBubbles.tsx` | — |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/model/bubbleLayout.ts` | — |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/model/chartBarBubbleLayout.ts` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/model/chartLinkBubbleLayout.ts` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/model/chartBubbleRetarget.ts` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/components/ChartMilestoneBubbles.tsx` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/components/ChartBarBubbles.tsx` | EDIT-24 |
| 同上 | `runs chart-space scroll and px-per-day rules on src/features/speech-bubble/components/ChartLinkBubbles.tsx` | EDIT-24 |
| 同上 | `does not run chart-space scroll rule on chartBubbleViewport.ts source` | EDIT-24 |
| 同上 | `does not run chart-space guards on speech-bubble layout test files` | EDIT-24 |
| `scripts/eslint-speech-bubble-guards.test.mjs` | `runs snap rule on src/features/speech-bubble/model/chartBubbleRetarget.ts` | EDIT-24 |
| 同上 | `runs snap rule on src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx` | EDIT-24 |
| 同上 | `runs snap rule on src/features/speech-bubble/components/SidebarBubbles.tsx` | EDIT-24 |
| 同上 | `runs snap rule on src/features/speech-bubble/operations/speechBubbleAddMenu.ts` | EDIT-24 |
| 同上 | `does not run snap rule outside configured files` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/model/chartLinkBubbleLayout.ts` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/model/chartBarBubbleLayout.ts` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/model/chartBubbleRetarget.ts` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/components/ChartMilestoneBubbles.tsx` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/components/ChartBarBubbles.tsx` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on src/features/speech-bubble/components/ChartLinkBubbles.tsx` | EDIT-24 |
| 同上 | `runs scroll layout rule on src/App.tsx` | EDIT-24 |
| 同上 | `does not run speech-bubble scroll layout rule on chartBubbleViewport.ts` | EDIT-24 |
| 同上 | `does not run scroll layout rule on layout test files` | EDIT-24 |
| 同上 | `does not run scroll layout rule outside App.tsx for dateToX scrollX math` | EDIT-24 |
| 同上 | `runs fill rule on src/features/speech-bubble/components/SpeechBubbleBox.tsx` | EDIT-24 |
| 同上 | `runs fill rule on src/features/speech-bubble/components/SidebarBubbles.tsx` | EDIT-24 |
| 同上 | `runs fill rule on src/features/speech-bubble/components/SpeechBubbleLayer.tsx` | EDIT-24 |
| 同上 | `runs fill rule on src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx` | EDIT-24 |
| 同上 | `does not run fill rule for decision.kind only in SidebarBubbles.tsx` | EDIT-24 |
| 同上 | `does not run fill rule for decision.kind only in SpeechBubbleLayer.tsx` | EDIT-24 |
| 同上 | `does not run fill rule for decision.kind only in SpeechBubblePaintedBoxes.tsx` | EDIT-24 |
| 同上 | `does not run fill rule on ChartBarBubbles` | EDIT-24 |
| 同上 | `current repository targets have zero speech-bubble rule errors` | EDIT-24 |
| `scripts/check-no-dev-trace-in-dist.test.mjs` | `dev trace markers are found and clean text is not` | — |
| 同上 | `missing speechBubbleCollapseToggleDecision in SpeechBubbleBox is a violation` | — |
| 同上 | `missing distancePx in SpeechBubbleBox is a violation` | — |
| 同上 | `stopCollapsedMarker string in scanned file is a violation` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility reads a leading 責務 line` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility rejects a missing 責務 line` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility rejects text without Japanese` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility rejects text containing \|` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility rejects text longer than 80 characters` | — |
| `scripts/feature-file-index.test.mjs` | `parseFeatureFileResponsibility rejects text that does not end with 。` | — |
| `scripts/feature-file-index.test.mjs` | `collectFeatureFileIndexTargets excludes test files and docs` | — |
| `scripts/feature-file-index.test.mjs` | `renderFeatureFileIndex is stable for the same headers` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex fails when AGENTS index is stale` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex fails when header is missing` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex indexes a second feature with markers` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex fails when second feature production file lacks 責務` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex fails when second feature AGENTS lacks index markers` | — |
| `scripts/feature-file-index.test.mjs` | `writeFeatureFileIndex replaces only the marker-bounded block` | — |
| `scripts/feature-file-index.test.mjs` | `collectChartSpaceFileIndexTargets excludes test files` | — |
| `scripts/feature-file-index.test.mjs` | `checkFeatureFileIndex fails when chart-space AGENTS index is stale` | — |
| `scripts/feature-file-index.test.mjs` | `writeFeatureFileIndex writes chart-space index from 責務 lines` | — |
| `scripts/check-agent-docs.test.mjs` | `repository feature file index is fresh` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentDocRelPaths includes nested feature AGENTS and docs` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentDocRelPaths includes chart-space AGENTS.md when present` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentDocRelPaths includes architecture-principles.md when present` | — |
| `scripts/check-agent-docs.test.mjs` | `broken relative link in architecture-principles.md fails` | — |
| `scripts/check-agent-docs.test.mjs` | `broken relative link in nested feature doc fails` | — |
| `scripts/check-agent-docs.test.mjs` | `stripFencedCodeBlocks removes fenced links` | — |
| `scripts/check-agent-docs.test.mjs` | `resolveRelativeFileLink rejects broken relative link` | — |
| `scripts/check-agent-docs.test.mjs` | `validateSkillFrontmatter rejects missing description` | — |
| `scripts/check-agent-docs.test.mjs` | `valid relative links and frontmatter pass in fixture tree` | — |
| `scripts/check-agent-docs.test.mjs` | `check-agent-docs passes on repository agent-doc tree` | — |
| `scripts/check-agent-docs.test.mjs` | `resolveRelativeFileLink accepts external URL without file check` | — |
| `scripts/check-agent-docs.test.mjs` | `resolveRelativeFileLink accepts existing directory target` | — |
| `scripts/check-agent-docs.test.mjs` | `inline backtick link is ignored after fence strip` | — |
| `scripts/check-agent-docs.test.mjs` | `unquoted broken prose link still fails` | — |
| `scripts/check-agent-docs.test.mjs` | `validateSkillFrontmatter rejects empty quoted description` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects destination 58 for old 54` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects missing pair for old 52` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects duplicate new 55` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects duplicate old 52` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects malformed mapping row` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects indented duplicate new 55` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects single-cell malformed row` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table accepts indented valid mapping row` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects mixed numeric and new header cell after data` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects mixed old header cell and numeric after data` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table rejects repeated header row after data` | — |
| `scripts/check-agent-docs.test.mjs` | `clause move table accepts extra mapping rows after required pairs` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentDocRelPaths includes feature-notes and skill-root reference.md` | — |
| `scripts/check-agent-docs.test.mjs` | `repository slim skill structure passes` | — |
| `scripts/check-agent-docs.test.mjs` | `repository restored universal rule phrases remain` | — |
| `scripts/check-agent-docs.test.mjs` | `universal rule phrase check fails when keyCode 229 is removed` | — |
| `scripts/check-agent-docs.test.mjs` | `universal rule phrase check fails when intersection review is removed` | — |
| `scripts/check-agent-docs.test.mjs` | `check-agent-docs command fails on slim skill structure mutation` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsSizeErrors fails when root AGENTS.md exceeds 12000 bytes` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsSizeErrors allows root AGENTS.md at 12000 bytes` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsSizeErrors fails when feature AGENTS.md exceeds 16000 bytes` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsSizeErrors fails when chart-space AGENTS.md exceeds 16000 bytes` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsSizeErrors ignores oversized ft-map.md` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors fails when AGENTS.md contains PR 1` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors fails when AGENTS.md contains PR #1` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors fails when AGENTS.md contains PR#12` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors fails when AGENTS.md contains PR ＃914` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors fails when AGENTS.md contains フェーズ分け` | — |
| `scripts/check-agent-docs.test.mjs` | `collectAgentsHistoryErrors allows Issue #490 in root AGENTS.md` | — |
| `scripts/check-agent-docs.test.mjs` | `repository AGENTS.md files are within size limits and have no finished PR history` | — |
| `scripts/block-history-rewrite.test.mjs` | `allows ordinary status commit push and merge` | — |
| `scripts/block-history-rewrite.test.mjs` | `denies commit amend through global options and wrappers` | — |
| `scripts/block-history-rewrite.test.mjs` | `denies force push flags short clusters and plus refspecs` | — |
| `scripts/block-history-rewrite.test.mjs` | `denies rebase and pull rebase but allows rebase false` | — |
| `scripts/block-history-rewrite.test.mjs` | `allows quoted text that mentions forbidden words` | — |
| `scripts/block-history-rewrite.test.mjs` | `denies a forbidden command after a chain operator` | — |
| `scripts/block-history-rewrite.test.mjs` | `malformed hook input denies with json` | — |
| `scripts/block-history-rewrite.test.mjs` | `stdin fixtures do not execute the command` | — |
| `scripts/block-history-rewrite.test.mjs` | `sandbox and confirmation words do not allow a rewrite` | — |
| `scripts/block-history-rewrite.test.mjs` | `substitution with rewrite is denied` | — |
| `scripts/block-history-rewrite.test.mjs` | `unbalanced double quotes deny` | — |
| `scripts/block-history-rewrite.test.mjs` | `empty command is allowed` | — |
| `scripts/block-history-rewrite.test.mjs` | `denies substitutions inside double quotes and commit -m with them` | — |
| `scripts/block-history-rewrite.test.mjs` | `backslash outside quotes preserves argv boundaries for amend` | — |
| `scripts/block-history-rewrite.test.mjs` | `pull rebase flag order terminator and qr cluster` | — |
| `scripts/block-history-rewrite.test.mjs` | `git globals support documented options and deny unknown globals` | — |
| `scripts/block-history-rewrite.test.mjs` | `shell dash c skips long rcfile options` | — |
| `scripts/block-history-rewrite.test.mjs` | `env command exec wrappers peel to git` | — |
| `scripts/block-history-rewrite.test.mjs` | `push force policy push options and no force independence` | — |
| `scripts/block-history-rewrite.test.mjs` | `trailing shell comments do not hide git verbs` | — |
| `scripts/block-history-rewrite.test.mjs` | `pull rebase from git config global only with explicit override` | — |
| `scripts/block-history-rewrite.test.mjs` | `simple grouped commands still classify git` | — |
| `scripts/block-history-rewrite.test.mjs` | `hooks.json registers beforeShellExecution block-history-rewrite` | — |
| `scripts/block-history-rewrite.test.mjs` | `env peeled through assignments chdir and double hyphen` | — |
| `scripts/block-history-rewrite.test.mjs` | `git informational globals without subcommand allow` | — |
| `scripts/check-implement-change-split.test.mjs` | `implement-change references are scanned by the agent-doc checker` | — |
| `scripts/check-implement-change-split.test.mjs` | `reference files do not require skill frontmatter` | — |
| `scripts/check-implement-change-split.test.mjs` | `entry keeps before-start and completion and omits moved headings` | — |
| `scripts/check-implement-change-split.test.mjs` | `slim implement-change reference headings size and entry links` | — |
| `scripts/check-quality-doc-sources.test.mjs` | `development quality table links sources and omits mutable limits` | — |
| `scripts/check-quality-doc-sources.test.mjs` | `copied limit guard tolerates Issue #436 in scoped jscpd cell` | — |
| `scripts/check-quality-doc-sources.test.mjs` | `agent-facing quality pointers reference config sources` | — |
| `scripts/check-quality-doc-sources.test.mjs` | `recurrence instructions require checks before skill prose in four sources` | — |
| `scripts/check-quality-doc-sources.test.mjs` | `recurrence mutation fixtures reject prose-only regressions` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci.yml changes job pipes git diff into ci-changed-path-flags.sh` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: build-user-manual-site.mjs is manual only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: manual-site render.mjs is manual only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: ci.yml is frontend and rust` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: pages.yml is frontend and rust` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: architecture-principles.md is agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: docs agents non-md still sets agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: rules non-mdc still sets agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: check-agent-docs files are agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: ci-changed-path-flags files are frontend only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: write-schedule SKILL is frontend and agentdocs` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: schedule-talk reference is rust and agentdocs` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: src App is frontend only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: src-tauri lib is rust only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: consult rule and session are agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: feature AGENTS is frontend and agentdocs` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: feature docs md is frontend and agentdocs` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: feature-notes md is agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: review-pr reference.md is agentdocs only` | — |
| `scripts/ci-changed-path-flags.test.mjs` | `ci workflow script: review-pr SKILL is agentdocs only` | — |
| `scripts/spec-show.test.mjs` | `extractFeatureSections returns the EDIT-07 section and stops before EDIT-08` | — |
| `scripts/spec-show.test.mjs` | `extractFeatureSections returns both FILTER-13 headings in document order` | — |
| `scripts/spec-show.test.mjs` | `extractFeatureSections rejects unknown id NOPE-99` | — |
| `scripts/spec-show.test.mjs` | `extractFeatureSections does not match EDIT-07 when the query is EDIT-0` | — |
| `scripts/spec-show.test.mjs` | `extractFeatureSections does not include the next heading line in the EDIT-07 body` | — |
| `scripts/spec-show.test.mjs` | `collectSpecUnitsForFeatureId returns EDIT-07 units with main FT from milestone catalog` | — |
| `scripts/spec-show.test.mjs` | `collectSpecUnitsForFeatureId reports no catalog for FILE-01` | — |
| `scripts/spec-show.test.mjs` | `collectSpecUnitsForFeatureId does not return EDIT-07 units when the query is EDIT-0` | — |
| `scripts/spec-show.test.mjs` | `collectRelatedFiles includes milestone edit.md for EDIT-07` | — |
| `scripts/spec-show.test.mjs` | `collectRelatedFiles for FILE-01 keeps external-spec and omits milestone edit.md` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations finds // feature: EDIT-07 and ignores EDIT-0` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations matches one id inside a comma-separated // feature: line` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations skips // spec: and blank lines before the test` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations reads a Rust fn after #[test] and #[ignore]` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations reads it.each as one annotated test` | — |
| `scripts/spec-show.test.mjs` | `collectFeatureAnnotations reads a test name from the line after it(` | — |
| `scripts/spec-show.test.mjs` | `collectRelatedFiles includes a file that has the matching // feature: annotation` | — |
| `scripts/spec-show.test.mjs` | `formatSpecShow lists annotated tests for EDIT-07` | — |
| `scripts/spec-show.test.mjs` | `formatSpecShow prints both FILTER-13 headings in order` | — |
| `scripts/spec-show.test.mjs` | `formatSpecShow for FILE-01 says the spec-units catalog is absent` | — |
| `scripts/spec-show.test.mjs` | `formatSpecShow for EDIT-07 includes EDIT-07-ADD-VALIDATE and its main FT name` | — |
| `scripts/spec-show.test.mjs` | `formatSpecShow rejects unknown id NOPE-99` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI prints EDIT-07 section units and main FT` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI prints both FILTER-13 headings` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI for FILE-01 says the spec-units catalog is absent` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI exits 1 for unknown id NOPE-99` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI exits 1 for partial id EDIT-0 and does not print EDIT-07` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI EDIT-07 output does not contain heading EDIT-08` | — |
| `scripts/spec-show.test.mjs` | `spec-show CLI prints the whole MCP-01 section and stops before MCP-02` | MCP-01 |
| `scripts/write-schedule-bubbles.test.mjs` | `write-schedule validate-schedule accepts a valid bubble fixture` | FILE-01 |
| `scripts/write-schedule-bubbles.test.mjs` | `write-schedule validate-schedule rejects dangling bubble row id` | FILE-01 |
| `scripts/write-schedule-bubbles.test.mjs` | `write-schedule validate-schedule rejects whitespace-only bubble text` | FILE-01 |
| `scripts/write-schedule-bubbles.test.mjs` | `write-schedule validate-schedule rejects bubble width 71` | FILE-01 |
| `scripts/write-schedule-bubbles.test.mjs` | `write-schedule validate-schedule rejects duplicate bubble id` | FILE-01 |

### Vitest

| ファイル | ケース | 機能 ID |
| --- | --- | --- |
| `catalogMismatch.test.ts` | `reports status only when a task has an id missing from the catalog` | VIEW-13 |
| 同上 | `reports assignee only when a task has an id missing from the member catalog` | VIEW-13 |
| 同上 | `reports both when status and assignee are missing from their catalogs` | VIEW-13 |
| 同上 | `does not treat unassigned assignee as a mismatch` | VIEW-13 |
| 同上 | `treats any assignee id as unknown when no catalog is selected` | VIEW-13 |
| 同上 | `returns null when every status and assignee resolves` | VIEW-13 |
| 同上 | `reports unknown field values` | VIEW-13 |
| 同上 | `scans the whole task list, not only tasks that would pass a filter` | VIEW-13 |
| `statusDisplay.test.ts` | `uses at least three characters and caps at eight` | VIEW-13 |
| 同上 | `shows the display name for a known id` | VIEW-13 |
| 同上 | `shows the raw id for an unknown id` | VIEW-13 |
| `viewPreferences.test.ts` | `treats a missing status key as off` | SET-01, VIEW-13 |
| 同上 | `reads status when explicitly true` | SET-01, VIEW-13 |
| `assigneeDisplay.test.ts` | `keeps empty as unassigned` | VIEW-10 |
| 同上 | `resolves a known id to text label` | VIEW-10 |
| 同上 | `marks ids missing from the catalog as allUnknown` | VIEW-10 |
| 同上 | `joins multiple assignees with読点` | VIEW-10 |
| 同上 | `uses allUnknown badge only when every id is unknown` | VIEW-10 |
| 同上 | `keeps empty and unknown-only, and drops resolved members` | FILTER-03 |
| 同上 | `matches when id is in the list` | FILTER-03 |
| 同上 | `appends the id only when the display name is duplicated` | VIEW-10 |
| 同上 | `TC-EDIT-04u: resolves workspace-only ids for sidebar, detail, bulk, and duplicate labels` | EDIT-04, FILE-10 |
| 同上 | `matches bar-right label for empty assignees` / `joins all assignees in order with読点` / `appends id only for duplicate display names and marks unknown ids` / `does not truncate long labels` | EXPORT-05 |
| `assigneeIds.test.ts` | `maps null, string, and array` / `serializes empty, one, and many` / `compares order` / 重複拒否 / 正規化 / `validateSchedule assigneeId json` / `accepts unassigned tasks after documentToJson for baseline merge validation` | FILE-01, FILE-02, SYNC-01 |
| `rows.test.ts` | `taskMatchesFilter assignee` | FILTER-03 |
| `scheduleDiff.test.ts` | `shows ordered assigneeId for multiple ids and order-only changes` | FILE-07 |
| `baselineDiffs.test.ts` | `classifies assignee order mismatch as 異なる without merging ids` | FILE-07 |
| `bulkTaskEdit.test.ts` | `replaces assigneeIds on all selected tasks including empty` / `applyBulkTaskEditOutline assigneeIds` / `sets and clears colorId on selected tasks only` | EDIT-04 |
| `taskColorId.test.ts` | `applyTaskColorId` | EDIT-04, EDIT-14, VIEW-14 |
| `tasks.test.ts` | `categoriesAfterTaskEdit colorId` / duplicate `uses patch colorId` / `clears colorId when patch sets null` | EDIT-04, EDIT-14 |
| `calendarAppData.test.ts` | `stores imported JSON under calendars and reads it back` | SET-03 |
| 同上 | `keeps two catalogs when deleting one selection only clears the selected id` | SET-03, SET-03b |
| 同上 | `migrates legacy body and label keys once` | SET-03 |
| `useAppCalendar.clearedNotice.test.ts` | `shows the cleared sentence when the selected catalog disappears` | SET-03c |
| `src/shared/date/utcDays.test.ts` | `matches previous dates.ts utc helpers at month end` | — |
| 同上 | `matches previous dates.ts utc helpers across a year boundary` | — |
| 同上 | `matches previous dates.ts utc helpers on a leap day` | — |
| 同上 | `adds fractional days through millisecond offset` | — |
| 同上 | `uses the integer calendar branch for whole-day offsets` | — |
| 同上 | `resets time to utc midnight on the integer calendar branch` | — |
| 同上 | `re-exports the same utc helpers from dates.ts` | — |
| `src/shared/chart-space/model/chartCoordinates.test.ts` | `names the five chart coordinate spaces` | — |
| `src/hooks/useTimelinePointer.test.ts` | `maps band pointer through clientToStage to the shared fixture stage point`, `writes band and body stage rects before the first hover` | — |
| `src/shared/chart-space/model/chartClientMap.test.ts` | `maps client coordinates into the stage with clientToStage` | — |
| 同上 | `maps stage coordinates back to client with stageToClient` | — |
| 同上 | `round-trips client and stage through the stage rect` | — |
| 同上 | `matches clientOffsetInRect to clientToStage` | — |
| 同上 | `detects points inside and outside the client rect` | — |
| 同上 | `treats each client rect edge as inside` | — |
| 同上 | `treats points just outside each client rect edge as outside` | — |
| `src/shared/chart-space/model/chartDateScale.test.ts` | `maps origin date to content x 0 and day 3 to 3 times pxPerDay` | — |
| 同上 | `subtracts scrollX once for viewport x at day week and month scales` | — |
| 同上 | `round-trips viewport x back to the same utc day` | — |
| 同上 | `createChartSpace matches the standalone converters` | — |
| 同上 | `does not multiply date x by uiScale` | — |
| 同上 | `fails viewport expectation when scrollX is not subtracted from content x` | — |
| 同上 | `createChartSpace defaults scrollY and uiScale without changing date x` | — |
| 同上 | `adds scrollY once in createChartSpace viewportYToContentY` | — |
| 同上 | `createChartSpace uses 40px header at uiScale 1 and 80px at uiScale 2` | — |
| 同上 | `createChartSpace does not multiply date x by uiScale` | — |
| 同上 | `createChartSpace keeps stage rects passed by the caller` | — |
| 同上 | `divides pixels by pxPerDay with chartPxToDays` | — |
| 同上 | `uses 0.5 as the minimum day width in chartPxToDays` | — |
| `src/shared/chart-space/model/chartVerticalMap.test.ts` | `subtracts scrollY once for viewport y` | — |
| 同上 | `round-trips content and viewport y through scrollY` | — |
| 同上 | `places band stage y below the scaled header` | — |
| 同上 | `places body stage y below header and band` | — |
| 同上 | `fails band timeline y when header height stays 48 at uiScale 1` | — |
| `src/shared/chart-space/model/chartScrollMap.test.ts` | `content and viewport x round-trip through scrollX` | — |
| 同上 | `keeps day left edge on the same calendar day when pxPerDay does not divide evenly` | — |
| 同上 | `returns null from chartDayIndexAtViewportX when pxPerDay is not positive` | — |
| 同上 | `returns null from chartDayIndexAtViewportX when coordinates are not finite` | — |
| 同上 | `adds scrollX when mapping viewport x to a day index` | — |
| 同上 | `returns the first timeline day at chart x zero` | — |
| 同上 | `returns null from isoDateAtChartX when chartX is not finite` | — |
| 同上 | `returns null from isoDateAtChartX before the first day and at or past totalDays` | — |
| 同上 | `returns null from isoDateAtChartX when scrollX is not finite` | — |
| 同上 | `returns null from isoDateAtChartX when pxPerDay is not positive` | — |
| 同上 | `returns null from isoDateAtChartX when chartDayIndexAtViewportX cannot resolve a day` | — |
| 同上 | `resolves iso dates along a scrolled chart x` | — |
| 同上 | `floors scroll offset into timelineHeaderScrollAnchorDay range` | — |
| 同上 | `clamps timelineHeaderScrollAnchorDay when pxPerDay is zero` | — |
| 同上 | `derives visibleDayIndexRange from scroll width and margin` | — |
| 同上 | `returns the full day span from visibleDayIndexRange when pxPerDay is not positive` | — |
| `src/shared/chart-space/model/chartSpaceConcreteTable.test.ts` | `reads date and axis conversions from the shared fixture as concrete values` | — |
| 同上 | `reads createChartSpace conversions from the shared fixture as concrete values` | — |
| 同上 | `reads overlay layout from the shared fixture as concrete values for each placement stage and coordSpace` | — |
| 同上 | `reads branch paths from the shared fixture as concrete values` | — |
| `src/shared/chart-space/model/chartLayers.test.ts` | `lists chart layers from header through explain balloons` | — |
| 同上 | `keeps explain balloons above chart bubbles and band hover` | — |
| `src/shared/chart-space/model/chartLayoutTokens.test.ts` | `uses 40px as the unscaled chart header height` | — |
| 同上 | `rounds the header height at 100 percent to 40` | — |
| 同上 | `rounds the header height at 200 percent to 80` | — |
| 同上 | `rounds the header height at 150 percent to 60` | — |
| 同上 | `rounds the header height at 125 percent to 50` | — |
| `src/shared/chart-space/model/chartOverlayLayout.test.ts` | `places an above-center overlay from viewport band coordinates` | — |
| 同上 | `subtracts scrollX once when coordSpace is content` | — |
| 同上 | `does not subtract scrollX when coordSpace is viewport` | — |
| 同上 | `clamps overlay left to the chart edges` | — |
| 同上 | `keeps overlay below the header when overflow is not allowed` | — |
| 同上 | `allows overlay into the header when overflow is allowed` | — |
| 同上 | `uses 80px header at uiScale 2 when clamping` | — |
| 同上 | `does not treat a later group relative y as band absolute y` | — |
| 同上 | `uses explain balloon z-index above chart bubbles` | — |
| 同上 | `does not multiply overlay size by uiScale` | — |
| 同上 | `subtracts scrollY once when coordSpace is content` | — |
| 同上 | `does not subtract scrollY when coordSpace is viewport` | — |
| 同上 | `places an above-center overlay from viewport body coordinates` | — |
| 同上 | `places a below-center overlay with concrete left and top` | — |
| 同上 | `shifts above-center and below-center top by gap in opposite directions` | — |
| 同上 | `places a center overlay from viewport band coordinates` | — |
| 同上 | `keeps content left independent of scrollY when scrollX is applied` | — |
| 同上 | `uses chart bubble z-index on the chart bubble layer` | — |
| 同上 | `leaves horizontal clamp off when anchor sits inside chart width` | — |
| 同上 | `uses band hover z-index on the band hover layer` | — |
| 同上 | `does not clamp band overlay below the header when overflow is allowed` | — |
| 同上 | `keeps clamped left at maxLeft when anchor lands exactly on the right edge` | — |
| 同上 | `places a top-left overlay without horizontal centering or gap offset` | — |
| 同上 | `subtracts scrollX once for top-left when coordSpace is content` | — |
| `src/shared/chart-space/components/lockKonvaDragAxis.test.ts` | `keeps the node absolute y and uses the proposed x` | EDIT-07 |
| 同上 | `does not return a group-relative y as the absolute y` | EDIT-07 |
| 同上 | `does not keep the proposed absolute y when it differs from the node` | EDIT-07 |
| `src/shared/chart-space/components/ChartDomOverlay.test.tsx` | `renders overlay at the layout left and top` | — |
| 同上 | `sets explain balloon z-index on the overlay root` | — |
| 同上 | `does not mount overlay styles with uiScale multiplied size` | — |
| 同上 | `throws when useChartSpace is used outside the provider` | — |
| 同上 | `renders overlay styles from the shared fixture as concrete values for viewport and content` | — |
| `src/shared/chart-space/model/chartHeaderCss.guard.test.ts` | `reads sidebar and timeline header height from the chart header css variable` | — |
| 同上 | `sets the chart header height css variable on the app root` | — |
| 同上 | `does not keep a 48px layout header height` | — |
| `layoutSizes.test.ts` | `uses 40 as the layout header height` | — |
| 同上 | `keeps the milestone band offscreen cull at 40` | — |
| 同上 | `scales the header height to 40 at uiScale 1` | — |
| 同上 | `scales the header height to 80 at uiScale 2` | — |
| 同上 | `matches chart-space rounded header height` | — |
| `chartCatalogDisplay.test.ts` | `uses workspace calendar when bound even if the entry still has a library selection` | SET-03, FILE-10 |
| `mcpCalendarAction.test.ts` | `clear deselects without importing or saving workspace` | MCP-01, SET-03 |
| 同上 | `refuses clear while bound to a workspace file` | MCP-01, SET-03 |
| 同上 | `importPath imports into the library on an unbound front window only` | MCP-01, SET-03 |
| 同上 | `refuses importPath while bound to a workspace file` | MCP-01, SET-03 |
| 同上 | `removeBinding omits the calendar key from the workspace file` | MCP-01, FILE-12, SET-03 |
| 同上 | `refuses removeBinding on an unbound window` | MCP-01, SET-03 |
| `useMcpActionExecutor.setView.test.ts` | `applySetView calendar clear runs executeMcpCalendarAction and only deselects` | MCP-01, SET-03 |
| `chartCatalogDisplay.test.ts` | `paints weekends only when the workspace calendar is unset, not the library` | SET-03, FILE-10 |
| 同上 | `paints weekends only when the workspace calendar failed to load` | SET-03, FILE-10 |
| `collectWorkspaceSaveSlots.test.ts` | `omits the bound workspace calendar when explicitly unbinding` | FILE-12, SET-03 |
| `window_session.rs` | `delete_clears_only_entries_that_selected_it` | SET-03b, SET-03c, TC-WIN-03 |
| 同上 | `migrate_root_calendar_once` | SET-03 |
| 同上 | `import_two_calendars_keeps_both` | SET-03 |
| 同上 | `new_window_workspace_does_not_take_the_front_library_calendar` | SET-03 |
| `workspaceSave.test.ts` | `copies only the selected calendar body from app data` | FILE-12 |
| `dates.test.ts` | `steps across US DST end without losing a calendar day` | — |
| 同上 | `supports fractional days for timeline dragging` | EDIT-02 |
| 同上 | `includes the left edge of a day and excludes the next left edge` | EDIT-07, EDIT-11 |
| 同上 | `uses the day under a scrolled pointer` | EDIT-07, EDIT-11 |
| 同上 | `keeps the left edge when a day width does not divide evenly` | EDIT-07, EDIT-11 |
| 同上 | `returns null outside the timeline and when a day has no width` | EDIT-07, EDIT-11 |
| 同上 | `formats UTC calendar date` | VIEW-07 |
| `dragDates.test.ts` | `places both dates above the ends when the bar is long enough` | EDIT-02, EDIT-03 |
| 同上 | `separates the chips when the bar is shorter than the labels` | EDIT-02, EDIT-03 |
| 同上 | `shifts a chip inward when the end is at the screen edge` | EDIT-02 |
| 同上 | `moves dates off the bar when the row is at the top of the chart` | EDIT-02 |
| 同上 | `keeps chips off the handle padding` | EDIT-03 |
| 同上 | `avoids another bar when a clear slot exists` | EDIT-02 |
| 同上 | `sizes the date chip from the display font, not the timeline zoom` | EDIT-02 |
| 同上 | `moves start and end by the same rounded day count` | EDIT-02 |
| 同上 | `snaps a resized end to the inclusive day and stops at the start` | EDIT-03 |
| 同上 | `stops a resized start from passing the end` | EDIT-03 |
| 同上 | `recolors only the link touched by the dragged task` | VIEW-08, EDIT-02 |
| 同上 | `uses the successor start when that task is dragged` | VIEW-08 |
| 同上 | `returns a preview per selected visible task` | EDIT-02 |
| 同上 | `recolors when either endpoint is in the override map` | VIEW-08, EDIT-02 |
| `taskSelection.test.ts` | `selects a range with shift+click` | EDIT-01 |
| 同上 | `toggles with meta+click` | EDIT-01 |
| 同上 | `does not toggle with ctrl+click on Mac` | EDIT-01 |
| 同上 | `shrinks range when extending back with shift+arrow` | EDIT-01 |
| 同上 | `extends selection with shift+arrow` | EDIT-01 |
| `bulkTaskEdit.test.ts` | `returns null when two tasks are selected` | EDIT-01, EDIT-04 |
| `bulkTaskEdit.test.ts` | `applies status to all selected tasks` | EDIT-04 |
| 同上 | `rejects when end is before start for any task` | EDIT-04 |
| 同上 | `rejects draft with end before start using the first task name` | EDIT-04 |
| 同上 | `skips existing predecessor links` | EDIT-04, EDIT-05 |
| 同上 | `rejects when all tasks already have the tag` | EDIT-04 |
| 同上 | `adds tag only to tasks that do not have it` | EDIT-04 |
| 同上 | `rejects a cycle for the whole apply` | EDIT-04, EDIT-05 |
| `src/hooks/useTimelineView.zoom.test.ts` | `keeps the zoom anchor day at the same viewport x after changing pxPerDay` | — |
| `appKeyboard.test.ts` | `shifts dates when multiple tasks are selected without a primary id` | EDIT-03, EDIT-04 |
| 同上 | `deletes when multiple tasks are selected` | EDIT-01, EDIT-09 |
| `baselineDiffsConnections.test.ts` | `classifies screen-only removal as 画面のみ` / `mergeBaselineConnections` の片側削除と両側追加 | SYNC-01, FILE-07 |
| `baselineDiffsBubbles.test.ts` | `mergeBaselineBubbles` の両側削除・画面のみ追加・衝突 | SYNC-01, FILE-07 |
| `scheduleMigrate.test.ts` | `only bumps schemaVersion` | FILE-01, FILE-04 |
| 同上 | `canonicalizes to v9 without content change besides version` | FILE-01, FILE-04 |
| `bubbles.test.ts` | `replaceSpeechBubble_canClearFillWithNull` | EDIT-24 |
| `bubbles.test.ts` | `replaceSpeechBubble_canClearTextColorWithNull` | EDIT-24 |
| `bubbles.test.ts` | `speechBubbleStyle_undoRestoresOmittedFill` | EDIT-24 |
| `bubbles.test.ts` | `speechBubbleStyle_undoRestoresBoldAndSizeInOneStep` | EDIT-24 |
| `bubbles.test.ts` | `cloneBubbles_copiesAttachAndOmitsUndefined` | EDIT-24 |
| `bubbles.test.ts` | `bubblesEqual_falseWhenPeerDiffers` | EDIT-24 |
| `bubbles.test.ts` | `normalizeSpeechBubblesInDocument_lowercasesFill` | EDIT-24 |
| `bubbles.test.ts` | `removeSpeechBubble_returnsUndefinedWhenLastRemoved` | EDIT-24 |
| `speechBubbleRemoval.test.ts` | `removeSpeechBubbleAndDescendants_removesParentAndChild` | EDIT-24 |
| `speechBubbleValidate.test.ts` | `validateBubbles`（参照切れ・重複 id・幅） | FILE-01, FILE-04 |
| `bubbleAttach.test.ts` | `bubbleAttach_migratesAnchorEToRightHalf` | FILE-01, EDIT-24, MCP-01 |
| `bubbleAttach.test.ts` | `parseScheduleText_attachWinsOverAnchor` | FILE-01, EDIT-24, MCP-01 |
| `bubbleAttach.test.ts` | `bubbleAttach_cornerKeepsTheSamePoint` | EDIT-24 |
| `bubbleAttach.test.ts` | `parseBubbleAttachSide_rejectsUnknown` | EDIT-24 |
| `bubbleAttach.test.ts` | `parseBubbleAttachRatio_rejectsOutOfRangeAndNonFinite` | EDIT-24 |
| `bubbleAttach.test.ts` | `resolveSpeechBubbleAttachFromFields_attachWinsAndRejectsMissing` | EDIT-24 |
| `speechBubbleAppearance.test.ts` | `parseSpeechBubbleFontSize_acceptsSmAndLgOnly` | EDIT-24 |
| `speechBubbleAppearance.test.ts` | `speechBubbleFontSizePx_defaultsToMd` | EDIT-24 |
| `speechBubbleAppearance.test.ts` | `parseSpeechBubbleColor_acceptsHexAndRejectsOther` | EDIT-24 |
| `speechBubbleAppearance.test.ts` | `speechBubbleChromeStyle_setsFillAndTextColorWhenPresent` | EDIT-24 |
| `speechBubbleBorderWidth.test.ts` | `speechBubbleBorderPx_thinStandardThickAtScale1` | EDIT-24 |
| `speechBubbleBorderWidth.test.ts` | `speechBubbleBorderPx_thinAndThickScaleWithUiScale` | EDIT-24 |
| `bubbleGraph.test.ts` | `bubbleRetargetWouldCycle_trueForSelfAndDescendant` | EDIT-24 |
| `bubbleGraph.test.ts` | `findBubbleTargetCycles_detectsTwoBubbleLoop` | EDIT-24 |
| `bubbleGraph.test.ts` | `collectDescendantBubbleIds_includesNestedChildren` | EDIT-24 |
| `bubbleLinkTarget.test.ts` | `predecessorLinkExistsInDocument_trueWhenListed` | EDIT-24 |
| `bubbleLinkTarget.test.ts` | `connectionLinkExistsInDocument_matchesEitherOrder` | EDIT-24 |
| `bubbleLinkTarget.test.ts` | `connectionBubbleTargetIdsOrdered_nullWhenSameId` | EDIT-24 |
| `bubbleLinkTarget.test.ts` | `speechBubbleLineTargetPairKey_distinguishesPredecessorAndConnection` | EDIT-24 |
| `speechBubbleScreen.test.ts` | `resolveSpeechBubbleRowKind_mapsTaskAndMissing` | EDIT-24 |
| `speechBubbleScreen.test.ts` | `orders bubbles by visible rows then array order` | EDIT-24 |
| `speechBubbleScreen.test.ts` | `stops at the ends when stepping selection` | EDIT-24 |
| `bubbleScheduleDiff.test.ts` | `appendBubbleScheduleDiff` の追加・変更・削除 | FILE-07 |
| `fileSaveFlow.dom.test.tsx` | `adding a bubble marks dirty and shows the collapsed diff handle` | FILE-07, EDIT-24 |
| `diffNavigation.test.ts` | `reveals the earlier task for connection diff rows` | FILE-07 |
| `dependencies.test.ts` | `includes connection partner reachable through dependencies` | FILTER-08 |
| 同上 | `approaches from the left when the gap is shorter than the arrow` | VIEW-08 |
| 同上 | `routes around a bar that starts before the predecessor ends` | VIEW-08 |
| `chartLinkMode.test.ts` | `no-ops when idle without a selected task` | EDIT-12, EDIT-23 |
| 同上 | `enters predecessor mode from idle` | EDIT-12 |
| 同上 | `exits when the same kind is already active` | EDIT-12, EDIT-23 |
| 同上 | `switches kind and keeps the source` | EDIT-12, EDIT-23 |
| 同上 | `enters connection mode from idle` | EDIT-23 |
| `chartConnectionFromChart.test.ts` | `rejects an existing pair before opening the dialog` | EDIT-23 |
| 同上 | `adds one pair and exits connection mode after confirm` | EDIT-23 |
| 同上 | `cancels without changing connections` | EDIT-23 |
| `connections.test.ts` | `accepts sample schedule without connections` | VIEW-15 |
| 同上 | `accepts connections example schedule` | VIEW-15 |
| 同上 | `rejects duplicate pairs regardless of order` | VIEW-15 |
| 同上 | `routes above an obstacle bar between rows` | VIEW-15 |
| 同上 | `keeps default position when nothing overlaps` | VIEW-15 |
| 同上 | `shifts up when default overlaps` | VIEW-15 |
| 同上 | `shifts left when default and up overlap` | VIEW-15 |
| 同上 | `shifts right when other candidates overlap` | VIEW-15 |
| 同上 | `keeps default when all four candidates overlap` | VIEW-15 |
| 同上 | `skips up candidate above chart body top` | VIEW-15 |
| 同上 | `later labels avoid earlier connection labels` | VIEW-15 |
| 同上 | `hits the segment, the elbow, and the endpoint` | EDIT-12 |
| 同上 | `picks the closer line and ignores points outside the threshold` | EDIT-12 |
| 同上 | `appends the predecessor in one list` | EDIT-12 |
| 同上 | `rejects a duplicate with the same message as a repeated predecessor id` | EDIT-12 |
| 同上 | `rejects a cycle with the edit dialog message` | EDIT-12, EDIT-05 |
| 同上 | `removes only that predecessor id` | EDIT-12 |
| 同上 | `links outline tasks when both ends are visible` | EXPORT-02 |
| 同上 | `omits links when a task is not visible` | EXPORT-02 |
| `monthHeader.test.ts` | `formats year and month in Japanese` | NAV-02 |
| 同上 | `shows distant month labels` | NAV-02 |
| 同上 | `hides a month label that overlaps a fixed label` | NAV-02 |
| 同上 | `shows a month label that clears the fixed label with gap` | NAV-02 |
| 同上 | `does not treat a skipped month as obstruction for the next month` | NAV-02 |
| 同上 | `scales the gap with display size` | NAV-02 |
| 同上 | `estimates width from each label font size` | NAV-02 |
| 同上 | `hides the next label when the previous label uses a larger font size` | NAV-02 |
| `excelTimeColumns.ts`（`exportExcel.test.ts` 経由） | `builds day columns for each day in the span` | EXPORT-05 |
| `excelBar.test.ts` | `scales bar width with date column width` | EXPORT-05 |
| 同上 | `centers bar vertically from body row height only` | EXPORT-05 |
| 同上 | `uses solid fill for committed tasks` | EXPORT-05 |
| 同上 | `uses hatch foreground for tentative tasks` | EXPORT-05 |
| 同上 | `uses light hatch foreground for not-started, done, and overdue tentative tasks` | EXPORT-05 |
| 同上 | `changes fill with status, overdue, and color scheme` | EXPORT-05 |
| 同上 | `does not change fill when only dates change` | EXPORT-05 |
| `excelConnector.test.ts` | `uses straight connector on the same row` | EXPORT-05 |
| 同上 | `picks stroke color from broken flag only` | EXPORT-05 |
| 同上 | `places bent elbow 12px from the predecessor when the gap is wide enough` | EXPORT-05 |
| 同上 | `places bent elbow at the midpoint when the gap is narrower than 12px` | EXPORT-05 |
| 同上 | `descriptor uses straight geometry on the same row` | EXPORT-05 |
| 同上 | `descriptor uses bent geometry across rows` | EXPORT-05 |
| `excelConnectionCurve.test.ts` | `includes a visible connection curve` | EXPORT-05 |
| 同上 | `omits a connection when one task is hidden` | EXPORT-05 |
| 同上 | `uses light arc color when the app is dark` | EXPORT-05 |
| 同上 | `includes the connection label` | EXPORT-05 |
| 同上 | `uses light label color when the app is dark` | EXPORT-05 |
| `excelLightning.test.ts` | `returns null when the lightning line is off` | EXPORT-05 |
| 同上 | `returns null when today is outside the timeline` | EXPORT-05 |
| 同上 | `returns null when there are no body rows` | EXPORT-05 |
| 同上 | `places today line on the today column with lightning color` | EXPORT-05 |
| 同上 | `scales height with body row count and row height only` | EXPORT-05 |
| `excelLayout.test.ts` | `uses 28px header when date columns are 96px or wider` | EXPORT-05 |
| 同上 | `uses 22px header when date columns are narrower than 96px` | EXPORT-05 |
| `src/features/milestone/model/excelMilestone.test.ts` | `puts group name and diamond column`、`uses hollow prefix for tentative milestones`、`joins mixed confidence on the same day` | EXPORT-05 |
| 同上 | `joins same-day milestones in one cell` | EXPORT-05 |
| 同上 | `keeps same-day milestone names in document order` | EXPORT-05 |
| `excelDateColumnBorder.test.ts` | `uses one light border color for all tiers` | EXPORT-05 |
| `excelSummaryBar.test.ts` | `splits covered spans and adds gap lines between them` | EXPORT-05 |
| `exportExcel.test.ts` | `spans a task bar across start and end day columns in day view` | EXPORT-05 |
| 同上 | `puts visible task rows and shapes into the payload` | EXPORT-02, EXPORT-05 |
| 同上 | `uses 28px header and 22px body rows for month export columns` | EXPORT-05 |
| 同上 | `offsets bars within equal-width month columns` | EXPORT-05 |
| 同上 | `puts dependency connectors and today line into the payload` | EXPORT-05 |
| 同上 | `assigns name indent and summary decorations by row kind` | EXPORT-05 |
| 同上 | `uses black task names and group-row gray for holidays` | EXPORT-05 |
| 同上 | `includes row fill rgb for colored tasks` | VIEW-14, EXPORT-05 |
| 同上 | `uses light group and overdue name colors on a white sheet` | EXPORT-05 |
| 同上 | `uses milestone group name on milestone rows` | EXPORT-05 |
| 同上 | `keeps task indent 0 for task-only visible rows` | EXPORT-05 |
| 同上 | `indents two-level hierarchy like top heading and task` | EXPORT-05 |
| 同上 | `indents five-level hierarchy through depth 4 on tasks` | EXPORT-05 |
| 同上 | `matches legacy category group task indents for three-level outline headings` | EXPORT-05 |
| 同上 | `puts connection curves into the payload` | EXPORT-05 |
| 同上 | `leaves dependency connectors unchanged when a connection is present` | EXPORT-05 |
| 同上 | `counts connection labels toward the drawing limit` | EXPORT-05 |
| `excelExportColumns.test.ts` | `uses default columns when storage is empty` | EXPORT-01, EXPORT-05 |
| 同上 | `parses stored preferences` | EXPORT-01, EXPORT-05 |
| 同上 | `defaults field columns to off`、`inserts enabled field columns before note`、`disambiguates duplicate names only among enabled field columns` | EXPORT-01, EXPORT-05 |
| `exportExcel.test.ts` | `leaves field columns off by default`、`formats enabled field columns before note` | EXPORT-05 |
| `exportExcel.test.ts` | `lists date column indices and keeps iso values for excel date cells` | EXPORT-05 |
| `exportExcel.test.ts` | `refuses export when visible rows exceed 10000` | TC-EXPORT-03 |
| `exportExcel.test.ts` | `puts the smoke task name, start date, and Japanese text in the excel payload` | RG-F5-2 |
| `exportHtml.test.ts` | `refuses export when visible rows exceed 10000` | TC-EXPORT-03 |
| 同上 | `puts full assignee text in one column for tasks and leaves headings empty` | EXPORT-05 |
| 同上 | `does not add assignee cells on milestone rows when the column is on` | EXPORT-05 |
| `baselineDiffs.test.ts` | `classifies same key with number on screen and string on file as 異なる`、`keeps unchanged field values when merging a file-only field change` | SYNC-01, FILE-07 |
| `baselineMergeReview.test.ts` | `orders extension fields by definition in change blocks`、`orders extension fields by definition under conflict headlines` | SYNC-01, FILE-07 |
| `exportHtml.test.ts` | `puts the active filter into HTML and SVG`、`omits fieldValues from HTML and SVG export` | EXPORT-01, EXPORT-02 |
| `exportHtml.test.ts` | `buildScheduleHtml_drawsSpeechBubblesFromAllFivePlaces`（dx=0・dy=0 基準との差と保存 width が HTML の left・top・width に載る。レイアウトヘルパに依らない）、`buildScheduleSvg_drawsSpeechBubblesFromAllFivePlaces`（同様に SVG の x・y・width）、`buildScheduleHtml_drawsBubbleTextFillAndLeader`、`buildScheduleSvg_drawsTheSameBubble`、`buildScheduleHtml_omitsBubbleWhenRowIsNotVisible`、`buildScheduleHtml_omitsSpeechBubblesWhenHidden`、`buildScheduleSvg_omitsSpeechBubblesWhenHidden`、`buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader`、`buildScheduleHtml_sidebarCollapsedBubbleIsPlusWithoutLeader`、`buildScheduleHtml_barCollapsedBubbleIsPlusWithoutLeader`、`buildScheduleHtml_milestoneCollapsedBubbleIsPlusWithoutLeader`、`buildScheduleHtml_predecessorCollapsedBubbleIsPlusWithoutLeader`、`buildScheduleHtml_connectionCollapsedBubbleIsPlusWithoutLeader`、`buildScheduleSvg_collapsedBubblesFromAllFivePlacesArePlusWithoutLeader`、`buildScheduleHtml_sidebarOmitsHandleAndResizeChrome`、`buildScheduleSvg_omitsHandleAndResizeChromeAtFivePlaces`、`buildScheduleHtml_bubbleFontIgnoresLabelScale`、`buildScheduleHtml_bubbleLeaderStartsAtAttachRatio` | EXPORT-01, EDIT-24 |
| `exportExcel.test.ts` | `buildExcelExportPayload_omitsSpeechBubblesWhenHidden`、`buildExcelExportPayload_bubbleIsRoundedRectAtSavedOffset`、`buildExcelExportPayload_exportsBubbleWithNegativeDy`、`buildExcelExportPayload_chartBarBubbleUsesExcelDateColumnPixels`、`buildExcelExportPayload_chartBarBubbleChildKeepsDxAfterRemap`、`buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces`、`buildExcelExportPayload_collapsedBubblesFromAllFivePlacesArePlusWithoutLeader`、`buildExcelExportPayload_omitsHandleAndResizeChromeAtFivePlaces`、`buildExcelExportPayload_secondMilestoneBubbleYExceedsBodyRowAndKeepsLeaderX`、`buildExcelExportPayload_weekAndMonthChartBubblesUseExcelDateColumnPixels`、`buildExcelExportPayload_sidebarLeaderGoesUpRightFromDateAreaLeft`、`buildExcelExportPayload_chartLeadersKeepUpRightOrderAfterRemap`、`buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder`、`buildExcelExportPayload_darkSchemeThemeDefaultBubbleUsesLightFillAndText`、`buildExcelExportPayload_darkSchemeKeepsStoredBubbleFillAndText`、`buildExcelExportPayload_leftClippedBubblesKeepNegativeXAtFivePlaces`、`buildExcelExportPayload_negativeYAndFarRightOffsetsStayFiniteAtFivePlaces`、`buildExcelExportPayload_collapsedLeftClippedBubbleWithoutLeaderKeepsIntegerX`、`buildExcelExportPayload_nonFiniteBubbleOffsetsBecomeZero` | EXPORT-01, EDIT-24 |
| `exportSpeechBubble.test.ts` | `finiteExcelPx_nonFiniteBecomesZero` | EXPORT-01, EDIT-24 |
| `errors.test.ts` | `errorMessage_returnsStringInvokeRejection`、`errorMessage_unknownObjectUsesFallback` | EXPORT-01 |
| `excelBar.test.ts` | `mapChartDateXToExcelDateAreaX_dayViewScalesByDateColumnWidth`、`mapChartDateXToExcelDateAreaX_weekViewMatchesDateAreaLeftPx`、`mapChartDateXToExcelDateAreaX_monthViewMatchesDateAreaLeftPx` | EXPORT-01, EDIT-24 |
| `excel_speech_bubble.rs` | `speech_bubble_drawing_is_round_rect_and_plain_line`、`speech_bubble_160px_box_and_leader_span_date_columns`、`speech_bubble_wide_shapes_span_columns_with_srgb_text`、`speech_bubble_line_widths_are_12700_and_14288`、`speech_bubble_positive_y_overflow_advances_body_rows`、`speech_bubble_predecessor_connection_and_second_milestone_y_span_rows`、`speech_bubble_month_header_height_used_when_crossing_header`、`speech_bubble_negative_x_box_and_leader_clamp_to_date_origin`、`speech_bubble_negative_x_diagonal_leader_clamps_then_bbox_and_flip`、`speech_bubble_negative_x_clamps_for_all_five_places`、`speech_bubble_out_of_bounds_right_and_bottom_still_builds_valid_anchors`、`speech_bubble_negative_y_still_walks_to_previous_row`、`speech_bubble_leader_bbox_and_flip_all_quadrants_and_axes`、`speech_bubble_cross_row_up_right_leader_bbox_and_flip_v`、`speech_bubble_header_row_height_used_for_cross_row_up_right_leader` | EXPORT-01, EDIT-24 |
| 同上 | `escapes font-family in SVG attributes but not in HTML CSS` | EXPORT-01 |
| 同上 | `omits overlapping month header labels in month export but keeps grid lines` | NAV-02, EXPORT-02 |
| 同上 | `hatches tentative bars and labels them, and leaves committed bars solid` | VIEW-12, EXPORT-01 |
| 同上 | `uses the same hatch stroke for compact and comfortable export sizes` | VIEW-12, EXPORT-01 |
| 同上 | `uses dark hatch stroke in HTML and SVG when colorScheme is dark` | VIEW-12, EXPORT-01 |
| 同上 | `renders a hollow tentative milestone and a solid committed one` | VIEW-04, VIEW-12, EXPORT-01 |
| 同上 | `draws guide lines only for milestones in milestoneGuideLineIds` | VIEW-04, EXPORT-02 |
| 同上 | `fills hierarchy chart rows like the sidebar` | EXPORT-02, VIEW-01 |
| `exportView.test.ts` | `keeps milestones inside the visible span and referenced ones outside it` | EXPORT-02 |
| 同上 | `keeps only the selected milestone` | EXPORT-02 |
| 同上 | `drops milestones when the filter is none` | EXPORT-02 |
| 同上 | `spans the visible tasks and exported milestones, not hidden dates` | EXPORT-02 |
| 同上 | `returns empty text when every filter is the default` | EXPORT-02 |
| 同上 | `lists only the filters that are on` | EXPORT-02 |
| `hatch.test.ts` | `returns hatch stripe colors for builtin status fills in light and dark` | VIEW-12 |
| 同上 | `keeps hatch fallback colors when the fill is not hex` | VIEW-12 |
| 同上 | `pattern markup uses the light in-progress hatch stroke` | VIEW-12, EXPORT-01 |
| `history.test.ts` | `does not push identical content` | EDIT-10 |
| 同上 | `undo and redo include bubbles on the snapshot` | EDIT-10 |
| 同上 | `treats a whitespace-only note as the same content` | EDIT-10 |
| 同上 | `drops the oldest entry after 100 steps` | EDIT-10 |
| 同上 | `undo and redo restore the document` | EDIT-10 |
| 同上 | `clears the redo stack after a new edit` | EDIT-10 |
| `statusesMigrate.test.ts` | `maps built-in ids before closed` | SET-08 |
| 同上 | `maps other ids from closed` | SET-08 |
| 同上 | `migrates schemaVersion 1 documents` | SET-08 |
| 同上 | `accepts v1 and returns v2 roles` | SET-08 |
| 同上 | `rejects v2 with closed` | SET-08 |
| `statusCatalog.test.ts` | `keeps the ids and roles of the old three values` | SET-08, VIEW-02 |
| 同上 | `validates as a statuses document` | SET-08 |
| 同上 | `shows the id of an unknown status and treats it as neutral` | SET-08, VIEW-02 |
| 同上 | `reads done from the item role` | VIEW-05 |
| 同上 | `picks not-started as the default, else the first non-done item` | SET-08 |
| 同上 | `picks the label color with the higher contrast` | VIEW-02 |
| 同上 | `marks only not-started and started overdue after end` | VIEW-05 |
| 同上 | `does not mark a task ending today overdue` | VIEW-05 |
| 同上 | `keeps the status fill when overdue and only reddens the border` | VIEW-05 |
| 同上 | `chooses a readable label color from the fill` | VIEW-02 |
| 同上 | `folds by role and period` | VIEW-07 |
| 同上 | `keeps unknown ids at today in every period` | VIEW-07 |
| 同上 | `ignores progress` | VIEW-07 |
| 同上 | `folds started tasks with a future start to the start date` | VIEW-07 |
| 同上 | `does not place lightning past end when end is today` | VIEW-07 |
| 同上 | `drops only done items for not-done` | FILTER-04 |
| 同上 | `matches one id exactly, including ids added to the list` | FILTER-04 |
| 同上 | `relaxes a status filter that hides a new task` | FILTER-04 |
| 同上 | `computes visible rows with the catalog` | FILTER-04 |
| 同上 | `rejects a duplicate id` | SET-08 |
| 同上 | `rejects a color that is not a 6 digit hex value` | SET-08 |
| 同上 | `rejects an empty list and a missing description` | SET-08 |
| `statusEdit.test.ts` | `adds an item whose id does not collide` | SET-08 |
| 同上 | `updates one item and keeps the other color scheme` | SET-08 |
| 同上 | `moves an item and ignores moves past either end` | SET-08 |
| 同上 | `never removes the last item` | SET-08 |
| 同上 | `picks a free catalog id` | SET-08 |
| 同上 | `writes JSON that validates` | SET-08 |
| 同上 | `reports a blank name and a duplicate id` | SET-08 |
| `statusCatalogEditHistory.test.ts` | `undoes one character at a time` | SET-08 |
| 同上 | `coalesces identical snapshots` | SET-08 |
| 同上 | `undoes a role change in one step` | SET-08 |
| 同上 | `clears redo after a new edit` | SET-08 |
| 同上 | `drops the oldest entry past the max` | SET-08 |
| 同上 | `restores selection when undoing a delete` | SET-08 |
| 同上 | `redoes after undo` | SET-08 |
| `statusCatalogEditSession.test.ts` | `closes when the open catalog is removed` | SET-08 |
| 同上 | `reloads when another window overwrites the open catalog` | SET-08 |
| 同上 | `ignores self save reload` | SET-08 |
| 同上 | `skips reload when saved and loaded items match` | SET-08 |
| 同上 | `reloads when an item name changed` | SET-08 |
| `screenContext.test.ts` | `puts the catalog first, once, with status bar colors` | MCP-01 |
| 同上 | `names the status filter from the catalog` | MCP-01 |
| 同上 | `starts the filtered tasks payload with the catalog` | MCP-01 |
| `mcpScreenBridgeSnap.test.ts` | `maps bridge viewport fields to McpViewportForReadTools names` | MCP-01 |
| 同上 | `picks view fields required for read tools` | MCP-01 |
| 同上 | `uses live chart anchors when provided for overlay build` | MCP-01 |
| 同上 | `includes collapsed viewport and overlay build in read payload fields` | MCP-01 |
| `memberAppData.test.ts` | `drops a leading BOM and leaves other text unchanged` | SET-02 |
| 同上 | `stores imported JSON without a BOM and reads it back` | SET-02 |
| 同上 | `imports the sample only once when two seeds overlap` | SET-02 |
| 同上 | `turns a storage failure into a user-facing error` | SET-02 |
| 同上 | `does not restore a sample catalog after it was removed` | SET-02 |
| 同上 | `returns null when browser storage holds an empty body` | SET-02 |
| `catalogAppDataLoader.test.ts` | `exposes C0-pinned catalog import error strings` | SET-02, SET-08, SET-09 |
| 同上 | `defaults catalog id from filename` | SET-02 |
| 同上 | `treats empty browser catalog body as missing` | SET-02, SET-08, SET-09 |
| `catalogEditorCopy.test.ts` | `builds member applied notes for app modes` | SET-02 |
| 同上 | `adds dirty and in-use lines to remove confirm` | SET-08 |
| 同上 | `uses status workspace subtitle with file label` | SET-08 |
| 同上 | `formats save messages` | SET-02, SET-08, SET-09 |
| 同上 | `pins color radio group name` | SET-09 |
| `catalogEditorUi.test.ts` | `allows workspace edit only for __workspace__ id` | SET-02, SET-08, SET-09 |
| 同上 | `routes overlay keys through confirm, undo, close, and tab` | SET-02, SET-08, SET-09 |
| 同上 | `computes scroll reveal delta` | SET-02, SET-08, SET-09 |
| 同上 | `tracks member session-new rows` | SET-02 |
| 同上 | `disables delete for keep-last policy` | SET-08, SET-09 |
| 同上 | `suggests export names` | SET-02, SET-08, SET-09 |
| 同上 | `shrinks selection index when list shortens` | SET-02, SET-08, SET-09 |
| `catalogEditorOverlay.ui.test.ts` | `keeps shared overlay shell classes and dialog roles` | SET-02, SET-08, SET-09 |
| 同上 | `pins member-specific copy via catalogEditorCopy` | SET-02 |
| 同上 | `pins status-specific copy` | SET-08 |
| 同上 | `pins color-specific copy` | SET-09 |
| 同上 | `keeps thin member overlay wrapper wiring` | SET-02 |
| 同上 | `exposes shared footer button labels` | SET-02, SET-08, SET-09 |
| 同上 | `keeps member panel list hint in member panel source` | SET-02 |
| `catalogEditorOverlay.dom.test.tsx` | `shows member catalog title and picker actions` | SET-02 |
| 同上 | `shows status catalog title and picker actions` | SET-08 |
| 同上 | `shows color catalog title and picker actions` | SET-09 |
| 同上 | `shows member-specific applied note when chart uses this catalog` | SET-02 |
| 同上 | `shows status remove-in-use warning in confirm dialog` | SET-08 |
| 同上 | `shows copy confirm body for color catalog` | SET-09 |
| 同上 | `marks the main panel inert while discard confirm is open` | SET-02, SET-08, SET-09 |
| 同上 | `focuses discard confirm on open` | SET-02, SET-08, SET-09 |
| 同上 | `Escape on discard confirm calls cancel handler` | SET-02, SET-08, SET-09 |
| 同上 | `Tab wraps focus from panel end to start` | SET-02, SET-08, SET-09 |
| `settingsCatalogSectionCopy.test.ts` | `pins member overwrite confirm after the catalog list` | SET-02 |
| 同上 | `pins color and status overwrite confirm before the catalog list` | SET-08, SET-09 |
| 同上 | `uses distinct empty-list and failure strings per kind` | SET-02, SET-08, SET-09 |
| 同上 | `pins status confirm copy to match color placement and labels` | SET-08, SET-09 |
| `settingsCatalogIo.dom.test.tsx` | `TC-SET-02: import shows catalog name, resolves assignee id, and leaves schedule JSON unchanged` | SET-02 |
| 同上 | `TC-SET-02: import accepts description on members` | SET-02 |
| 同上 | `TC-SET-02: import rejects blank member name` | SET-02 |
| `settingsCatalogSection.dom.test.tsx` | `renders color note actions and catalog row labels` | SET-09 |
| 同上 | `shows color overwrite dialog before list with aria-label` | SET-09 |
| 同上 | `shows member overwrite dialog after clear selection and list` | SET-02 |
| 同上 | `shows status overwrite dialog before list like color` | SET-08 |
| 同上 | `hides member clear selection when nothing is selected` | SET-02 |
| 同上 | `disables color clear selection when no catalog is selected` | SET-09 |
| 同上 | `wires member section to member copy and note` | SET-02 |
| 同上 | `wires color section to color note with colorId` | SET-09 |
| 同上 | `wires status section to built-in fallback label` | SET-08 |
| `settingsHierarchyDiff.dom.test.tsx` | `shows assignee, status, color name, and extension memo from the selected catalogs` | SET-02, SET-08, SET-09, EDIT-04 |
| `AppMenu.recent.dom.test.tsx` | `lists schedule and workspace recent files, shows the path on hover, and clears history` | MX-O-75, MX-O-86 |
| 同上 | `keeps a disabled recent-files row when the list is empty` | MX-O-75 |
| 同上 | `registers macOS file save on the same action as the app menu` | MX-O-4 |
| 同上 | `opens the first recent schedule when chosen from the submenu` | MX-O-4 |
| 同上 | `keeps the member editor open and shows the saved display name on the rows` | SET-02 |
| 同上 | `keeps the status editor open and shows the saved status name` | SET-08 |
| 同上 | `keeps the row fill bound to the renamed color` | SET-09 |
| 同上 | `closes catalog editors on external reload and leaves the draft out of storage` | SET-02, SET-08, SET-09, SYNC-01 |
| 同上 | `hides the member editor when workspace members cannot be read` | SET-02 |
| 同上 | `TC-EDIT-04u: shows workspace-only assignee in the sidebar and detail` | EDIT-04, FILE-10 |
| 同上 | `rejects a blank task name and leaves the task unchanged` | EDIT-04 |
| 同上 | `shows unregistered field values as read-only without a catalog` | EDIT-04 |
| 同上 | `hides delete until a task is selected` | EDIT-09 |
| 同上 | `shows the browser skill note, the eight skill names, and a disabled install button` | SET-05 |
| 同上 | `shows the package version and omits the updates section in the browser` | SET-07 |
| 同上 | `stores the display scale and applies it as --s` | SET-01 |
| 同上 | `stores dark and clears the key when returning to the system scheme` | SET-04 |
| 同上 | `shows the level names above an aligned outline` | VIEW-03 |
| 同上 | `shows the mismatch message and hides add-heading when the outline does not match` | VIEW-03 |
| 同上 | `adds an outline heading from the context menu` | EDIT-18 |
| 同上 | `refuses apply when a meaning is empty and drops a name that was not applied` | EDIT-21 |
| 同上 | `keeps an applied instruction when the hierarchy dialog is opened again` | EDIT-21 |
| 同上 | `drops a blank instruction when the hierarchy dialog is applied` | EDIT-21 |
| 同上 | `shows the old and new end dates in the diff column` | FILE-07 |
| 同上 | `closes the empty diff column with the close button` | FILE-07 |
| 同上 | `copies diff text to the clipboard` | FILE-07 |
| `settingsDesktopChrome.dom.test.tsx` | `shows the version line on display, members, and updates` | SET-07 |
| 同上 | `disables install and remove when every skill target is unchecked` | SET-05 |
| 同上 | `shows the overwrite confirmation when install reports existing paths` | SET-05 |
| 同上 | `copies the mcp json to the clipboard and does not invoke tauri again on copy` | MCP-01 |
| 同上 | `shows the copilot read-screen path and the executable after placing` | MCP-02 |
| 同上 | `shows only the removed read-screen path after confirming uninstall` | MCP-02 |
| 同上 | `disables place and remove when every read-screen target is unchecked` | MCP-02 |
| `contextMenuItems.test.ts` | `lists edit, duplicate, note shortcut, and delete for one task` | EDIT-11, EDIT-06, EDIT-14, EDIT-23 |
| `bubbleLayout.test.ts` | `bubbleAnchorFraction_e_isRightEdgeCenter` | EDIT-24 |
| `bubbleLayout.test.ts` | `pointerDeltaToUnscaled_dividesByScale` | EDIT-24 |
| `bubbleLayout.test.ts` | `sidebarBubbleCollapsedMarkerBox_placesLeftEdgeOnEastAnchor` | EDIT-24, VIEW-16 |
| `bubbleLayout.test.ts` | `bubbleRowViewportPlacement_usesStickyTopInsteadOfScrollOffset` | EDIT-24 |
| `bubbleLayout.test.ts` | `bubbleRowViewportPlacement_returnsNullWhenRowIsOutsideCullWindow` | EDIT-24 |
| `bubbleLayout.test.ts` | `bubbleRowViewportPlacement_keepsExactCullBoundariesVisible` | EDIT-24 |
| `bubbleLayout.test.ts` | `layoutSidebarBubblePaint_rowAttachMatchesLegacyAnchor` | EDIT-24 |
| `bubbleLayout.test.ts` | `layoutSidebarBubblePaint_usesRatioAlongRightSide` | EDIT-24 |
| 同上 | `layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale1` | EDIT-24 |
| 同上 | `layoutSidebarBubblePaint_defaultBubbleLeftGapFromChart_atScale2` | EDIT-24 |
| 同上 | `layoutSidebarBubblePaint_scrollYMovesTopWithRow_notScrollX` | EDIT-24 |
| 同上 | `layoutSidebarBubblePaint_returnsNullWhenRowCulled` | EDIT-24 |
| `bubbleLayout.test.ts` | `estimateSidebarBubbleMeasuredHeight_wrapsUsingToggleReservePad` | EDIT-24 |
| `speechBubbleGesture.test.ts` | `resizeBubbleWidth clamps at 72 and adjusts dx on left edge` | EDIT-24 |
| 同上 | `hitTest treats edge and corner hits with widthEdge or body` | EDIT-24 |
| 同上 | `speechBubbleEdgeHitInlineStyle uses scale1 offsets` | EDIT-24 |
| `speechBubbleClick.test.ts` | `speechBubbleClickDecision_doubleClickOnTailSelectsLikeClick` | EDIT-24 |
| 同上 | `speechBubbleClickDecision_doubleClickOutsideSelectsLikeClick` | EDIT-24 |
| 同上 | `speechBubbleClickDecision_fourthClickOnTailStartsEdit` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `creates, edits, drags, undoes, deletes, and hides culled bubbles` | EDIT-24 |
| 同上 | `collapseMarker_replacesBubbleBodyUntilKeyboardExpands` | EDIT-24, NAV-08 |
| 同上 | `collapseToggleButton_collapsesThenPlusExpands` | EDIT-24 |
| 同上 | `deletes only the selected bubble with Delete and restores task delete after deselect` | EDIT-24 |
| 同上 | `reselects restored middle bubble after undo so Delete removes it only` | EDIT-24 |
| 同上 | `clears bubble selection when clicking a row outside the bubble` | EDIT-24 |
| 同上 | `does not auto-select bubbles on load and Delete removes nothing` | EDIT-24 |
| `regression/Sidebar.bubbles.dom.test.tsx` | `does not auto-select a preloaded bubble after pending window startup when rows appear` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `add then Enter commits; Shift+Enter keeps edit mode open` | EDIT-24 |
| 同上 | `Escape restores edit text; composing Enter does not commit` | EDIT-24 |
| 同上 | `hover alone does not edit; Delete while editing does not delete bubble` | EDIT-24 |
| 同上 | `does not auto-select or open text editor after MCP addBubble` | MCP-01 |
| `regression/Sidebar.bubbles.dom.test.tsx` | `reselects bubble after undo when replace_schedule added it with row order change` | MCP-01 |
| 同上 | `reselects bubble after undo when two MCP addBubble ops ran at once` | MCP-01 |
| 同上 | `reselects bubble after undo when MCP addBubble and deleteBubble run together` | MCP-01 |
| 同上 | `reselects bubble after undo when replace_schedule document adds a new bubble` | MCP-01 |
| `contextMenuItems.test.ts` | `switches confidence and lineage labels for a tentative task on mac` | EDIT-11, VIEW-12, FILTER-08 |
| 同上 | `lists only delete when several tasks are selected` | EDIT-11, EDIT-09 |
| 同上 | `lists only add-milestone on an empty chart` | EDIT-11, EDIT-07 |
| 同上 | `offers show-only when another milestone mark is visible` | EDIT-11, FILTER-13 |
| 同上 | `hides show-only when the milestone is the only visible mark` | EDIT-11, FILTER-13 |
| 同上 | `lists only unlink for a connection` | EDIT-11, EDIT-23 |
| 同上 | `lists only unlink for a predecessor` | EDIT-11, EDIT-12 |
| 同上 | `lists category adds and hides delete while the category has tasks` | EDIT-11, EDIT-18, EDIT-19 |
| 同上 | `shows delete for an empty category when another category exists` | EDIT-11, EDIT-19 |
| 同上 | `hides delete for the only category even when it has no tasks` | EDIT-11, EDIT-19 |
| 同上 | `shows delete for an empty group that is not the only one` | EDIT-11, EDIT-19 |
| 同上 | `lists group add and hides delete while it is the only group` | EDIT-11, EDIT-18, EDIT-19 |
| 同上 | `lists milestone-group show-only only when another band has a mark` | EDIT-11, FILTER-11 |
| 同上 | `lists outline adds without delete, and returns nothing when the outline is not aligned` | EDIT-11, EDIT-18 |
| 同上 | `shows delete for an outline branch that can be removed` | EDIT-11, EDIT-19 |
| `operationLabelLink.test.ts` | `maps shared operation IDs to OPERATION_FORMAL` | EDIT-11 |
| 同上 | `keeps fixed context-menu labels from operation-entries` | EDIT-11 |
| 同上 | `keeps dynamic labels` | EDIT-11 |
| 同上 | `labels every operation id` | EDIT-11, EDIT-19 |
| 同上 | `aligns command palette IDs with OPERATION_ID values` | NAV-07 |
| `headlessScheduleSession.test.ts` | `shifts two tasks, keeps the file until save, then clears the diff` | EDIT-02, FILE-02, FILE-07 |
| 同上 | `undo and redo restore the exact saved schedule` | EDIT-10, FILE-02 |
| 同上 | `adds a task, moves it to the empty group, and saves` | EDIT-08, EDIT-15, FILE-02 |
| 同上 | `adds and deletes a milestone, then undo restores it` | EDIT-07, EDIT-10 |
| 同上 | `deletes an empty category and an empty group, then undo restores both` | EDIT-19, EDIT-10 |
| 同上 | `rejects a backwards period, a busy drag, and a filled category without writing` | EDIT-03, EDIT-19, MCP-01 |
| 同上 | `stays the same after save, reload, and save again` | FILE-02, FILE-01 |
| 同上 | `keeps both explanation filter and overlay after two date changes` | VIEW-16, EDIT-02 |
| `headlessScheduleSession.regression.test.ts` | `restores 調査 note and 設計 predecessor after delete undo and redo` | EDIT-10, EDIT-19 |
| 同上 | `restores empty group 後半 after removeGroup and one undo` | EDIT-19, EDIT-10 |
| 同上 | `undoes assignee add clear and reorder on 調査` | EDIT-04 |
| 同上 | `replaces both assignee lists and one undo restores 調査 and 設計` | EDIT-04, EDIT-01 |
| 同上 | `rejects insert when end is before start` | EDIT-08 |
| 同上 | `toggles 設計 confidence without moving dates and one undo restores it` | EDIT-04, EDIT-10 |
| 同上 | `adds and removes a tag with undo redo and leaves the file dirty until save` | EDIT-04, EDIT-10, FILTER-12 |
| 同上 | `clears milestone filter when 承認 is missing from reopened document` | SYNC-03 |
| 同上 | `clears 調査 milestoneId when 承認 is deleted and undo restores both` | EDIT-07, EDIT-10 |
| 同上 | `undo restores 計画 name and keeps category id` | EDIT-13, EDIT-10 |
| 同上 | `undo removes a category added under 計画 and its default グループ` | EDIT-18, EDIT-10 |
| 同上 | `adds unassigned tentative task and relaxes the done filter` | EDIT-08 |
| 同上 | `adds one predecessor and undo leaves link mode data unchanged` | EDIT-05 |
| 同上 | `keeps group id when renaming 前半 and undo restores the name` | EDIT-13, EDIT-10 |
| 同上 | `appends category and default group at document end then undo removes both` | EDIT-18, EDIT-10 |
| 同上 | `appends a group under the chosen category and one undo removes it` | EDIT-18, EDIT-10 |
| 同上 | `duplicates 調査 on full.schedule with unchanged pointed tasks` | EDIT-14, EDIT-10 |
| 同上 | `round-trips assigneeIds through parse and save for unassigned tasks`（未割当は保存 JSON で `assigneeId: null`。`assigneeIds` キーは書かない。再読み込み後はメモリ上で空配列） | FILE-02 |
| 同上 | `changes title only when trimmed text changes and undo restores 回帰確認` | EDIT-20, EDIT-10 |
| 同上 | `formatScheduleDiff includes hidden filtered task date change` | FILE-07, FILTER-01 |
| 同上 | `applyMilestoneEdit group move appears in diff as groupId` | EDIT-07, FILE-07 |
| 同上 | `rejects edit_plan while the detail panel is editing` | MCP-01 |
| 同上 | `adopts one explanation pattern through MCP dispatch` | VIEW-17, MCP-01 |
| 同上 | `rejects apply_explanation_pattern without overlay or with unknown id` | VIEW-17, MCP-01 |
| `headlessScheduleSession.connections.regression.test.ts` | `adds one connection pair and rejects blank labels` | EDIT-23 |
| 同上 | `removeConnectionByPair undo restores and diffText has exactly one 削除 繋がり` | EDIT-23, FILE-07 |
| 同上 | `keeps connections across duplicate and bulk edit` | EDIT-23, EDIT-14 |
| 同上 | `TC-EDIT-23c: relation broken hides connection-only task rows on connections schedule` | EDIT-23, VIEW-02 |
| `headlessScheduleSession.fields.regression.test.ts` | `parseTaskFieldInput and setTaskFieldValueOnCategories per field defs` | EDIT-04, FILE-02 |
| `headlessScheduleSession.hierarchy.regression.test.ts` | `appendOutlineHeadingAtLevel on levels-2.schedule.json commits, saves, and parses` | EDIT-18, FILE-02 |
| 同上 | `appendOutlineHeadingAtLevel on levels-3.schedule.json commits, saves, and parses` | EDIT-18, FILE-02 |
| 同上 | `appendOutlineHeadingAtLevel on levels-4.schedule.json commits, saves, and parses` | EDIT-18, FILE-02 |
| 同上 | `appendOutlineHeadingAtLevel on levels-5.schedule.json commits, saves, and parses` | EDIT-18, FILE-02 |
| 同上 | `TC-HIER-06: levels-2 empty heading children still validates after save` | EDIT-18 |
| 同上 | `insertOutlineSiblingAfter commits and undo removes the sibling` | EDIT-18, EDIT-10 |
| 同上 | `MX-O-97: appendOutlineChildBranch and undo` | EDIT-18, EDIT-10 |
| 同上 | `MX-O-95: renameOutlineBranch and undo` | EDIT-18, EDIT-10 |
| `headlessScheduleSession.levels.regression.test.ts` | `assessHierarchySave rejects level count mismatch` | EDIT-18, FILE-02 |
| 同上 | `applyLevelEditorCommit keeps 回帰の指示 in saved file but not in example source` | EDIT-18, FILE-02 |
| 同上 | `isLevelDraftComplete rejects empty meaning` | EDIT-21 |
| `headlessScheduleSession.explain.regression.test.ts` | `explain_overlay hide clears overlay state` | VIEW-17 |
| 同上 | `explain_view apply and clear` | VIEW-17, MCP-01 |
| 同上 | `pattern rejects with exact messages` | VIEW-17, MCP-01 |
| `mcpCatalogAction.test.ts` | `accepts minimal fields catalog JSON` | MCP-425 |
| 同上 | `rejects members JSON that fails validator semantics` | MCP-425 |
| 同上 | `rejects statuses JSON that fails validator semantics` | MCP-425 |
| `FirstRunHintCard.dom.test.tsx` | `shows the sample heading, three items, and two prepare buttons` | NAV-09 |
| 同上 | `switches the heading when a file is open instead of the sample` | NAV-09 |
| 同上 | `keeps the card and disables only the finished guide action` | NAV-09 |
| 同上 | `keeps open-json enabled after prepare is checked until a file is opened` | NAV-09 |
| 同上 | `disables open-json when a file is already open or the opener is blocked` | NAV-09 |
| 同上 | `dismisses from the close button` | NAV-09 |
| 同上 | `dismisses when Escape is pressed` | NAV-09 |
| 同上 | `shows the try-llm prompt after mcp is checked` | NAV-09 |
| `StatusBar.dom.test.tsx` | `shows the mac and windows save hint text` | NAV-09 |
| 同上 | `omits the hint when saveHint is absent` | NAV-09 |
| `browserDesktopChrome.dom.test.tsx` | `hides the first-run card after dismiss across a remount` | NAV-09 |
| 同上 | `shows the save hint while the document is dirty and clears it after save` | NAV-09 |
| 同上 | `keeps the card when only the prepare item is checked` | NAV-09 |
| 同上 | `omits the first-run card and save hint in the browser runtime` | NAV-09 |
| 同上 | `shows the first-run card in the screenshot runtime without Tauri` | NAV-09 |
| 同上 | `shows a disabled recent-files row and the empty hint on the desktop menu` | NAV-09, FILE-09 |
| 同上 | `omits recent files and clear history from the browser menu and palette` | FILE-09 |
| 同上 | `opens settings in the browser without the screen-state button and shows that button when tauri is on` | MCP-01 |
| 同上 | `omits the screen-state settings section in the browser` | NAV-09 |
| 同上 | `prevents the browser from navigating when a file is dropped` | FILE-08 |
| 同上 | `does not subscribe to schedule drops outside Tauri` | FILE-08 |
| 同上 | `does not poll an external file or write filters in the browser` | SYNC-03, SYNC-01 |
| `GuideDialog.dom.test.tsx` | `shows the four headings while open` | NAV-08 |
| 同上 | `renders nothing while closed` | NAV-08 |
| 同上 | `dismisses from the close button and Escape` | NAV-08 |
| 同上 | `shows the llm example only when the desktop runtime is on` | NAV-08, NAV-09 |
| `Toolbar.link.dom.test.tsx` | `requests predecessor from the main button and connection from the menu` | EDIT-12, EDIT-23 |
| `AddConnectionDialog.test.tsx` | `focuses the label field and shows the prefilled other task` | EDIT-23 |
| 同上 | `starts without a selected other task when initialOtherTaskId is omitted` | EDIT-23 |
| `searchErrorKeys.dom.test.tsx` | `keeps only tasks whose name contains the query` | FILTER-01 |
| 同上 | `keeps lineage when every filter chip is cleared` | FILTER-01, FILTER-08 |
| 同上 | `focuses the search field and selects its text on ctrl+f` | FILTER-01 |
| 同上 | `filters assignees from the panel and clears one chip` | FILTER-03 |
| 同上 | `filters notes from the note search field` | FILTER-02 |
| 同上 | `keeps only overdue tasks from the due menu` | FILTER-05 |
| 同上 | `keeps broken-link endpoints from the relation menu` | FILTER-06 |
| `MilestoneFilter.dom.test.tsx` | `filters by milestone and keeps selection only for the same row` | FILTER-07 |
| 同上 | `shows all and none only for an empty milestone query` | FILTER-07 |
| 同上 | `caps milestone candidates and keeps the overflow note outside the list` | FILTER-07 |
| 同上 | `replaces a closed milestone label when typing again` | FILTER-07 |
| `searchErrorKeys.dom.test.tsx` | `toggles lineage from the toolbar and the task menu` | FILTER-08 |
| 同上 | `hides a finished group and still offers it when adding` | FILTER-04, FILTER-09 |
| 同上 | `filters confidence and clears the selection` | FILTER-10 |
| 同上 | `filters tags and clears one chip without clearing lineage` | FILTER-12 |
| 同上 | `drops tag selection when the file is opened again` | FILTER-12 |
| 同上 | `keeps only tagged tasks when every file tag is selected` | FILTER-12 |
| 同上 | `keeps tasks with no tag when none are selected` | FILTER-12 |
| 同上 | `scrolls only the tag list and restores hidden checks` | FILTER-12 |
| 同上 | `shows that there are no tags and hides the clear button` | FILTER-12 |
| 同上 | `clears only the tag selection from the tag button` | FILTER-12 |
| 同上 | `drops a deleted tag from the selection` | FILTER-12 |
| 同上 | `scrolls field-filter rows inside the panel` | FILTER-13 |
| `MilestoneBandFilter.dom.test.tsx` | `hides milestone bands and marks from the panel and the menu` | FILTER-11, FILTER-13 |
| `searchErrorKeys.dom.test.tsx` | `leaves task selection still while the diff list is focused` | FILE-07 |
| 同上 | `focuses the diff list from the keyboard and the chart from a click` | FILE-07 |
| 同上 | `copies the diff text without opening the column` | FILE-07, NAV-07 |
| 同上 | `moves the menu with arrows home and end and closes it with escape` | FILE-01 |
| 同上 | `opens and closes the command palette without the guide` | NAV-07 |
| 同上 | `scrolls the chart with ctrl+arrow and leaves a bare arrow to the field` | NAV-01 |
| 同上 | `changes the sidebar width with arrows and scrolls with ctrl+arrow` | NAV-06 |
| 同上 | `opens the shortcut list from keys and the menu but not from search` | NAV-02 |
| 同上 | `opens the guide and moves to the shortcut list` | NAV-08 |
| 同上 | `moves selection along tasks and reveals only off-screen rows` | EDIT-01, NAV-01 |
| 同上 | `focuses the detail name on enter unless search is focused` | EDIT-04 |
| 同上 | `keeps a duplicate unsaved while composing and closes it with escape` | EDIT-04, EDIT-14 |
| 同上 | `opens the note with ctrl+n and shows the shortcut` | EDIT-06 |
| `MilestoneDeleteKey.dom.test.tsx` | `does not delete a milestone from the delete key` | EDIT-07 |
| `searchErrorKeys.dom.test.tsx` | `opens add dialogs from shortcuts and skips them while typing or linking` | EDIT-07, EDIT-08, EDIT-14, EDIT-15, NAV-07 |
| 同上 | `opens delete confirmation unless search is focused` | EDIT-09 |
| 同上 | `undoes and redoes a move unless search is focused` | EDIT-10 |
| 同上 | `cuts copies pastes and selects all in the name field` | EDIT-04 |
| 同上 | `does not commit name note or hierarchy fields while composing` | EDIT-04, EDIT-21 |
| 同上 | `clears the selection when the name query changes` | FILTER-01 |
| 同上 | `keeps the open schedule when a broken file is rejected` | FILE-01 |
| 同上 | `shows unknown assignees and leaves unassigned tasks` | VIEW-13 |
| 同上 | `drives field, tag, and mark keyboards and the remaining toolbar actions` | FILTER-07, FILTER-12, FILTER-13, EDIT-08 |
| 同上 | `walks save on the edit dialogs` | EDIT-04, EDIT-06, EDIT-07, EDIT-08, EDIT-09, EDIT-21 |
| 同上 | `shows the calendar error and keeps the schedule` | SET-03 |
| `memberCatalogEditSession.test.ts` | `closes when the open catalog is removed` | SET-02, SET-08 |
| 同上 | `reloads when another window overwrites the open catalog` | SET-02, SET-08 |
| 同上 | `ignores self save reload` | SET-02, SET-08 |
| 同上 | `ignores unrelated catalogs` | SET-02, SET-08 |
| 同上 | `ignores when no catalog is open` | SET-02, SET-08 |
| 同上 | `skips reload when saved and loaded items match` | SET-02, SET-08 |
| 同上 | `reloads when an item name changed` | SET-02, SET-08 |
| `memberCatalogEditHistory.test.ts` | `undoes one character at a time` | SET-02, SET-08 |
| 同上 | `coalesces identical snapshots` | SET-08 |
| 同上 | `restores selection when undoing a delete` | SET-08 |
| 同上 | `redoes after undo` | SET-08 |
| `catalogEditDraftMessages.test.ts` | `TC-SET-02m: memberDraftError reports blank name` | SET-02 |
| 同上 | `TC-SET-02m: memberDraftError reports blank id` | SET-02 |
| 同上 | `TC-SET-02m: memberDraftError reports duplicate id` | SET-02 |
| 同上 | `TC-SET-02m: memberDescriptionErrorAt reports blank description` | SET-02 |
| 同上 | `TC-SET-08e: statusDraftError reports blank name and duplicate id` | SET-08 |
| 同上 | `TC-SET-08e: statusDescriptionErrorAt reports blank description` | SET-08 |
| 同上 | `TC-SET-09h: colorDraftError reports blank name and duplicate id` | SET-09 |
| `catalogEditImportMessages.test.ts` | `rejects empty catalog id with trailing period (members)` | SET-02 |
| 同上 | `rejects duplicate catalog id (members)` | SET-02b |
| 同上 | `rejects invalid members JSON on read after import` | SET-02 |
| 同上 | `rejects invalid status JSON on read after import` | SET-08 |
| 同上 | `rejects invalid colors JSON on read after import` | SET-09 |
| 同上 | `returns null for empty stored body on read (status)` | SET-08 |
| 同上 | `returns null for empty stored body on read (colors)` | SET-09 |
| 同上 | `rejects browser storage failure with fixed message` | SET-02, SET-08, SET-09 |
| `colorCatalogEditSession.test.ts` | `ignores unrelated catalogs` | SET-09 |
| `src/features/milestone/model/milestones.test.ts` | `rejects a blank name and an empty or impossible date` | EDIT-07 |
| 同上 | `accepts a name that is only padded with spaces` | EDIT-07 |
| 同上 | `appends a milestone without sorting or rejecting duplicates` | EDIT-07 |
| 同上 | `removes the milestone and clears only matching milestoneId` | EDIT-07 |
| 同上 | `skips ids already used by a category, group, task, or milestone` | EDIT-07, EDIT-08 |
| 同上 | `resets the milestone filter only when it is the deleted id` | EDIT-07 |
| 同上 | `reports whether any task points at the milestone` | EDIT-07 |
| 同上 | `updates groupId and keeps array order and id` | EDIT-07 |
| 同上 | `keeps the original name when the patch name is only spaces` | EDIT-07 |
| 同上 | `keeps the original groupId when the patch groupId is unknown` | EDIT-07 |
| 同上 | `uses the preferred group when it exists` | EDIT-07 |
| 同上 | `falls back to the first group when the preferred id is missing` | EDIT-07 |
| `src/features/milestone/model/milestoneDragDeltaDays.test.ts` | `matches Math.round(deltaPx / pxPerDay) for half-day horizontal drags at 100 and 200 percent` | EDIT-07 |
| `src/features/milestone/model/milestoneBandLayout.test.ts` | `stacks diamonds on the same day and reuses a lane after they end` | VIEW-04, EDIT-07 |
| 同上 | `keeps a long name on one lane when the diamonds do not overlap` | VIEW-04 |
| 同上 | `splits a lane when diamonds overlap` | VIEW-04 |
| 同上 | `adds an export lane only when the full name runs past the next diamond` | VIEW-04 |
| 同上 | `returns the group for a y inside a block and null outside` | EDIT-07 |
| 同上 | `truncates a lone screen label at the 24 full-width character cap` | VIEW-04 |
| 同上 | `truncates the first screen label to ellipsis when one day apart at fixture pxPerDay` | VIEW-04 |
| 同上 | `cuts a screen label before the next diamond on the same lane` | VIEW-04 |
| 同上 | `skips empty groups and hidden groups` | VIEW-04, FILTER-11 |
| 同上 | `skips milestones hidden by FILTER-13` | FILTER-13 |
| 同上 | `underlines from diamond left through label gap to visible name width`、`extends band vertical line to the band bottom`、`keeps underline below the diamond vertex and above the lane bottom`、`does not extend underline past truncated display name`、`uses diamond width only when the display name is empty` | VIEW-04 |
| 同上 | `turns on every id in the group when none are on`、`turns off every id in the group when any are on`、`turns off every id in the group when all are on`、`returns the same set when the group has no milestones` | VIEW-04 |
| `timelineRightPadding.test.ts` | `adds days when a visible milestone name extends past the base right edge` | VIEW-04 |
| 同上 | `does not extend for milestones in hidden groups` | VIEW-04, FILTER-11 |
| 同上 | `uses full export names for export mode padding` | VIEW-04, EXPORT-02 |
| 同上 | `covers truncated screen labels with bold width padding` | VIEW-04 |
| 同上 | `adds fewer days for narrow half-width names than full-width names` | VIEW-04 |
| 同上 | `does not extend when labels already fit the base range` | VIEW-04 |
| 同上 | `extends for month header labels past the base right edge` | VIEW-04 |
| `src/features/milestone/model/milestoneBandY.test.ts` | `converts group-local y to band stage y for first and later groups` | VIEW-04 |
| 同上 | `converts band stage y back to group-local y for first and later groups` | VIEW-04 |
| 同上 | `returns diamond top in band stage y for each group and lane` | VIEW-04 |
| `src/features/milestone/model/milestoneHoverLabel.test.ts` | `places labelX on chart viewport x after subtracting scrollX` | VIEW-04 |
| 同上 | `wraps within the chart width and shifts left when needed` | VIEW-04 |
| 同上 | `aligns the block top with the label top` | VIEW-04 |
| 同上 | `truncates with an ellipsis when the text exceeds max height` | VIEW-04 |
| `src/features/milestone/components/MilestoneHoverOverlay.test.tsx` | `renders hover overlay at layout left, top, and band hover z-index from chart space` | VIEW-04 |
| 同上 | `does not keep bandTopPx in milestone hover or timeline sources` | VIEW-04 |
| 同上 | `does not set z-index on the milestone hover overlay css rule` | VIEW-04 |
| `src/features/milestone/model/milestoneDateChip.test.ts` | `shows date chip for short, empty, and truncated names` | VIEW-04, TC-VIEW-04d |
| 同上 | `anchors y to diamond top for first and later groups and lanes` | VIEW-04, EDIT-07 |
| 同上 | `uses viewport x after scroll, not content x` | VIEW-04 |
| 同上 | `returns null when the milestone is not on the visible band layout` | VIEW-04 |
| 同上 | `shows commit-preview date for half-day drags at pxPerDay 17 and 40 with uiScale 1 and 2` | EDIT-07, TC-EDIT-07i |
| 同上 | `anchors drag chip y to diamond top for first and later groups and lanes` | EDIT-07 |
| 同上 | `anchors drag chip x to current viewport x, not the original date x` | EDIT-07 |
| 同上 | `matches dragDateChipSize for already-scaled typography inputs` | EDIT-07 |
| `src/features/milestone/components/MilestoneDateChipOverlay.test.tsx` | `renders date chip above-center at layout left, top, size, and band hover z-index` | VIEW-04, EDIT-07 |
| 同上 | `allows header overflow so a first-lane chip top may be less than headerHeight` | VIEW-04, EDIT-07 |
| 同上 | `clamps chip left to the chart left edge` | VIEW-04, EDIT-07 |
| 同上 | `clamps chip left to the chart right edge` | VIEW-04, EDIT-07 |
| 同上 | `does not double chip size at uiScale 2 when typography is already scaled` | EDIT-07 |
| 同上 | `does not set z-index on the milestone date chip css rule` | VIEW-04 |
| 同上 | `renders nothing when chip is null` | VIEW-04, EDIT-07 |
| `src/features/milestone/feature-tests/MilestoneDateChip.dom.test.tsx` | `hides hover date chip and full-name overlay when link mode starts` | TC-VIEW-04d |
| 同上 | `hides truncated hover and hover date chip when date drag starts` | EDIT-07, TC-EDIT-07i |
| 同上 | `does not show drag chip on zero-day drag or double-click` | TC-EDIT-07i |
| 同上 | `still shows hover date chip in explanation mode` | VIEW-04, TC-VIEW-04d |
| 同上 | `does not show date chip for milestones filtered off the band` | VIEW-04, TC-VIEW-04d |
| 同上 | `does not show date chip on explanation trial milestone stars` | VIEW-04, TC-VIEW-04d |
| 同上 | `undoes a milestone date drag in one step` | TC-EDIT-07i |
| `src/features/milestone/hooks/useTimelineMilestoneHover.test.ts` | `keeps date chip for short names while full-name hover stays null` | VIEW-04 |
| 同上 | `clears hover id when the milestone leaves the band layout` | VIEW-04 |
| `src/features/milestone/model/milestoneField.test.ts` | `joins name and date` | FILTER-13 |
| 同上 | `returns all in array order when query is empty or whitespace` | FILTER-13 |
| 同上 | `matches name or date with trim, case-sensitive` | FILTER-13 |
| `nonWorkingDay.test.ts` | `defaults to Sat/Sun when calendar is null` | VIEW-09 |
| 同上 | `respects workingDays override on weekends` | VIEW-09, SET-03 |
| 同上 | `treats an empty weekends list as no weekday holidays` | VIEW-09 |
| 同上 | `does not paint days past the schedule end` | VIEW-09 |
| 同上 | `respects nonWorkingDays on weekdays` | VIEW-09 |
| `stickyRows.test.ts` | `sticks nothing at the top of the list` | NAV-01 |
| 同上 | `sticks the open category and its first group after a short scroll` | NAV-01 |
| 同上 | `keeps those headers when the next task meets the band` | NAV-01 |
| 同上 | `slides the next group into the group slot` | NAV-01 |
| 同上 | `releases the finished group and keeps the next one` | NAV-01 |
| 同上 | `keeps the current headers before the next category arrives` | NAV-01 |
| 同上 | `swaps categories while the group stays in its slot` | NAV-01 |
| 同上 | `switches to the next category and group together` | NAV-01 |
| 同上 | `places the later task just below the sticky band` | NAV-01 |
| 同上 | `sticks nothing when the viewport is taller than the content` | NAV-01 |
| 同上 | `skips a collapsed group` | NAV-01 |
| 同上 | `skips a collapsed category` | NAV-01 |
| 同上 | `sticks only the category when every group is collapsed` | NAV-01 |
| 同上 | `returns no draws for an empty list` | NAV-01 |
| 同上 | `sticks all ancestor headers when scrolled into a deep task` | NAV-01 |
| 同上 | `sticks a single heading level when outline has one header row` | NAV-01 |
| 同上 | `slides the next sibling into its level slot` | NAV-01 |
| 同上 | `skips a collapsed hierarchy header` | NAV-01 |
| 同上 | `places a task just below the full sticky band` | NAV-01, EDIT-01, EDIT-14 |
| 同上 | `scrolls a task to just under the sticky headers` | NAV-01, EDIT-01, EDIT-14 |
| 同上 | `returns the task offset when the list fits` | NAV-01, EDIT-01, EDIT-14 |
| `rows.test.ts` | `relaxes filters that would hide a newly added task` | EDIT-08, EDIT-14 |
| 同上 | `keeps a search when only surrounding spaces differ` | EDIT-08, FILTER-01 |
| 同上 | `keeps filters that still show a newly added task` | EDIT-08 |
| 同上 | `keeps filters that match the duplicated task` | EDIT-14, FILTER-10 |
| 同上 | `matches note substring independently of name` | FILTER-02, FILTER-09 |
| 同上 | `keeps only the selected confidence` | FILTER-10 |
| 同上 | `keeps tasks with no tag when none are selected` | FILTER-12 |
| 同上 | `keeps only tasks that have any selected tag` | FILTER-12 |
| 同上 | `filters by the literal tag name all` | FILTER-12 |
| 同上 | `hides untagged tasks when every file tag is selected` | FILTER-12 |
| 同上 | `keeps tag filter when the duplicated task has that tag` | FILTER-12, EDIT-14 |
| 同上 | `keeps all selected tags when duplicated task matches one of them` | FILTER-12, EDIT-14 |
| `exportView.test.ts` | `lists selected tags in document order` | FILTER-12 |
| `filterChips.test.ts` | `drops ids whose milestones are gone` | SYNC-01 |
| `filterChips.test.ts` | `shows a tag chip per selected tag in document order` | FILTER-12 |
| 同上 | `counts tag filter once regardless of how many tags are selected` | FILTER-12 |
| `fieldFilters.test.ts` | 四型の一致、値が無いの残すと除く、札、件数、定義なし、記録の1件だけ型不一致、下書き行の保持、`relaxFieldFiltersForNewTask`、`activeConditions` の並び、`filtered_tasks` の outline | FILTER-13 |
| `scheduleFilterPersistence.test.ts` | `version` 2 の `fieldFilters`、`version` 1 は追加項目が空、ほかの条件は戻る、`fieldFilters` 全体が壊れたときは初期値 | FILTER-13, SYNC-03 |
| `src/features/milestone/model/milestoneField.test.ts` | `prepends none and keeps array order without date sort` | EDIT-04, EDIT-14 |
| 同上 | `caps milestones at 50 and none does not count` | EDIT-04, EDIT-14 |
| 同上 | `returns -1 when current is beyond first 50 with empty query` | EDIT-04, EDIT-14 |
| 同上 | `returns -1 when current id is not in the milestone list with empty query` | EDIT-04 |
| 同上 | `prepends all and none when query is empty` | FILTER-07 |
| 同上 | `omits all and none when query is non-empty` | FILTER-07 |
| 同上 | `caps milestones at 50 and all or none do not count` | FILTER-07 |
| 同上 | `highlights all or none when query empty` | FILTER-07 |
| 同上 | `highlights current milestone when in shown list` | FILTER-07 |
| `taskTags.test.ts` | `matches substrings case-sensitively after trim` | FILTER-12 |
| 同上 | `keeps only tags that still exist, in document order` | FILTER-12 |
| `serialize.test.ts` | `writes tags after milestoneId and before note` | FILE-02 |
| `serialize.test.ts` | `does not write fields on the schedule document` | FILE-02 |
| `serialize.test.ts` | `orders task fieldValues after tags and before note in fields key order` | FILE-02 |
| `serialize.test.ts` | `omits fields when definitions are absent` | FILE-02 |
| `taskFields.test.ts` | 定義なし・五型・拒否・1キー更新・複製・`normalizeScheduleFieldsForValidation` | EDIT-04, FILE-02 |
| 同上 | `defaultFieldValuesForNewTask includes only keys with defaults` | SET-10, EDIT-04 |
| `fieldDefinitionEdit.test.ts` | キー採番・削除で値落下・候補の揃えと型変更・閉じる検証 | SET-10, FILE-02 |
| `fieldExtensionMerge.test.ts` | 合成キーと拡張同士の衝突 | SET-10 |
| `fieldExtensionEdit.test.ts` | 新規拡張の検証通過・プラグイン ID 拒否・項目 ID の反映 | SET-10 |
| `scheduleSemantics.test.ts` | `fieldValues on outline-only tasks` | EDIT-04, FILE-02 |
| `taskTodos.test.ts` | `floors fractional progress` など | EDIT-22 |
| `taskTodos.test.ts` | `canonicalizes progress from todo count on load` | EDIT-22, FILE-01 |
| `taskTodos.test.ts` | `canonicalizes progress from todo count for outline-only tasks` | EDIT-22, FILE-01 |
| `taskTags.test.ts` | `bumps schemaVersion from 6 to 7` | FILE-01 |
| 同上 | `quotes each tag for display` | FILE-07 |
| 同上 | `rejects whitespace-only, padded, and duplicate tags` | FILE-01 |
| 同上 | `accepts tags that differ only by case` | FILE-01 |
| `tasks.test.ts` | `does not copy predecessors or progress when patch starts fresh` | EDIT-14 |
| 同上 | `copies fields and predecessors without changing successors` | EDIT-14, FILTER-12 |
| 同上 | `excludes tasks without note when noteSearch is set` | FILTER-02 |
| 同上 | `matches task linked to selected milestone id` | FILTER-07 |
| 同上 | `keeps only tasks without milestone when filter is none` | FILTER-07 |
| 同上 | `shows empty groups and categories when filters and lineage are clear` | VIEW-01, VIEW-03, FILTER-09 |
| 同上 | `hides empty groups when a filter is set` | FILTER-09 |
| 同上 | `hides empty groups when lineage is set` | FILTER-09 |
| 同上 | `includes filtered-out tasks in category and group rollup` | VIEW-03 |
| 同上 | `includes collapsed tasks in rollup` | VIEW-03 |
| 同上 | `includes lineage-hidden tasks in rollup` | VIEW-03 |
| 同上 | `keeps parent bar summary on visible tasks only` | VIEW-03 |
| 同上 | `sets rollupPercent null on empty hierarchy rows` | VIEW-03 |
| `progressRollup.test.ts` | `does not weight by schedule duration` | VIEW-03 |
| 同上 | `counts done as 100 without changing stored progress` | VIEW-03 |
| 同上 | `uses not-started progress as-is` | VIEW-03 |
| 同上 | `uses in-progress progress from the field` | VIEW-03 |
| 同上 | `rounds to an integer and keeps zero` | VIEW-03 |
| 同上 | `averages tasks not group percents` | VIEW-03 |
| 同上 | `includes tasks in groups that would not appear as rows` | VIEW-03 |
| `screenContext.test.ts` | `keeps broken-link endpoints only when relation is broken` | MCP-01 |
| 同上 | `keeps unassigned and unknown assignee when assignee filter is unassigned` | MCP-01, FILTER-03 |
| 同上 | `respects lineage and still returns selected task outside filter` | MCP-01, FILTER-08, EDIT-01 |
| 同上 | `returns null when selection is not exactly one task` | MCP-01, EDIT-01 |
| 同上 | `returns empty array when nothing is selected`（`buildSelectedTasksPayload`） | MCP-01, EDIT-01 |
| 同上 | `matches single-task payload for one selection` | MCP-01, EDIT-01 |
| 同上 | `orders by document order not selection order` | MCP-01, EDIT-01 |
| 同上 | `includes tasks outside any filter because it does not use filters` | MCP-01, EDIT-01 |
| 同上 | `omits ids that are not tasks in the document` | MCP-01, EDIT-01 |
| `screenContext.test.ts` | `returns an empty array when nothing is selected` | MCP-01 |
| `screenContext.test.ts` | `selectedBubbles_reportsTargetAndAttach` | MCP-01, EDIT-24 |
| `screenContext.test.ts` | `current_schedule_writesAttachOmitsAnchor` | MCP-01, FILE-01, EDIT-24 |
| 同上 | `selectedBubbles_reportsTargetAndAttach` | MCP-01 |
| 同上 | `resolves category and group names` | MCP-01 |
| 同上 | `resolves heading name in outline storage` | MCP-01 |
| 同上 | `keeps a hidden target row with visible false` | MCP-01 |
| 同上 | `omits deleted bubble ids and rows without omitting as error` | MCP-01 |
| 同上 | `lists collapsed category id and name while filtered_tasks keeps its tasks` | MCP-01 |
| 同上 | `lists collapsed group id and name` | MCP-01 |
| 同上 | `lists collapsed outline heading as heading kind` | MCP-01 |
| 同上 | `uses an empty collapsed array when nothing is folded` | MCP-01 |
| 同上 | `omits collapsed ids that are not in the document` | MCP-01 |
| 同上 | `puts effective scale when preference is auto and it is not a fixed step` | MCP-01 |
| 同上 | `matches effective scale to a fixed preference step` | MCP-01 |
| 同上 | `sets row density to compact` | MCP-01 |
| 同上 | `sets lightning to false when the line is off` | MCP-01 |
| 同上 | `keeps all five column keys and only status on` | MCP-01 |
| 同上 | `resolves color scheme to dark when preference is system` | MCP-01 |
| 同上 | `keeps light for both preference and effective when light is chosen` | MCP-01 |
| 同上 | `uses default weekends and empty dated arrays when calendar is unset` | MCP-01 |
| 同上 | `loads calendar weekends and named non-working days without path or schemaVersion` | MCP-01 |
| 同上 | `includes view on the three read payloads but not on schedule diff` | MCP-01 |
| 同上 | `does not put scroll, zoom, or dialog flags on view` | MCP-01 |
| `mcpVisible.test.ts` | `includes the left edge day and excludes the day at an exact right boundary`、`marks explanation trial task rows with trial true` | MCP-01 |
| 同上 | `returns null when chart width is zero` | MCP-01 |
| 同上 | `does not extend dates past the timeline when the chart is wider than content` | MCP-01 |
| 同上 | `lists rows that intersect the vertical viewport` | MCP-01 |
| 同上 | `includes sticky header rows that stay pinned above the viewport` | MCP-01 |
| 同上 | `marks a task visible when its row intersects the viewport` | MCP-01 |
| 同上 | `prefers collapsed when ancestors are folded` | MCP-01 |
| 同上 | `prefers collapsed for a folded outline heading even when the task row is in the viewport` | MCP-01 |
| 同上 | `marks scrolledOut when the row exists but is outside the viewport` | MCP-01 |
| 同上 | `omits visibility when the task has no visible row and is not collapsed` | MCP-01 |
| `screenContext.test.ts` | `adds view.visible and collapsed visibility when viewport is supplied` | MCP-01 |
| 同上 | `does not add visibility on selected_task when the task has no visible row` | MCP-01 |
| 同上 | `adds screenCapture message when screenshot failed` | MCP-01 |
| 同上 | `returns text only with too-large message when image makes body exceed limit` | MCP-01 |
| `screen_cli.rs` | `extract_tool_output_writes_image_to_temp_path` | MCP-02 |
| 同上 | `screen_tool_rejects_window_on_set_view` | MCP-02 |
| 同上 | `screen_tool_rejects_window_on_explain_view` | MCP-02 |
| 同上 | `screen_tool_rejects_window_on_explain_overlay` | MCP-02 |
| `mcpEditPlan.test.ts` | `rejects self as predecessor` | MCP-01 |
| 同上 | `moveTask uses outline when levels argument is undefined` | MCP-01 |
| 同上 | `rejects outline moveTask when insert index is out of range` | MCP-01 |
| 同上 | `setTaskDates updates outline task when levels argument is undefined` | MCP-01 |
| 同上 | `leaves document unchanged when insert index is invalid` | MCP-01 |
| 同上 | `stops on first failure` | MCP-01 |
| 同上 | `deleteTask strips bubbles on the deleted row` | MCP-01 |
| 同上 | `deleteTask removes playground outline task when categories are empty` | MCP-01 |
| 同上 | `scheduleDocumentForMcpEditPlan clears categories on outline playground` | MCP-01 |
| 同上 | `deleteTask on playground review task after e2e-like preamble uses normalized document` | MCP-01 |
| 同上 | `moveTask on playground review task after e2e-like preamble uses normalized document` | MCP-01 |
| 同上 | `addBubble uses defaults and appends` | MCP-01 |
| 同上 | `parseMcpEditPlan_updateBubbleSetsAttach` | MCP-01, EDIT-24 |
| 同上 | `parseMcpEditPlan_rejectsRatioOutOfRange` | MCP-01, EDIT-24 |
| 同上 | `parseMcpEditPlan_cycleRejectsWholeCall` | MCP-01, EDIT-24 |
| 同上 | `parseMcpEditPlan_addBubbleAcceptsBubbleTarget` | MCP-01, EDIT-24 |
| 同上 | `parseMcpEditPlan_updateBubblePreservesOmittedDxDyOnBubbleTarget` | MCP-01, EDIT-24 |
| 同上 | `parseMcpEditPlan_updateBubbleSelfTargetRejectsWholeCall` | MCP-01, EDIT-24 |
| 同上 | `deleteBubble_withChildren_deletesWithoutAttached` | MCP-01, EDIT-24 |
| 同上 | `deleteBubble_deleteRemovesDescendants` | EDIT-10, MCP-01, EDIT-24 |
| 同上 | `deleteBubble_rejectsAttachedKeep` | EDIT-10, MCP-01, EDIT-24 |
| 同上 | `parse addBubble applies omitted geometry defaults` | MCP-01 |
| 同上 | `rejects addBubble errors` | MCP-01 |
| 同上 | `updateBubble text-only keeps array order` | MCP-01 |
| 同上 | `updateBubble geometry moves bubble to end` | MCP-01 |
| 同上 | `add then update in one call is one undo step` | MCP-01 |
| 同上 | `no-op update does not push history` | MCP-01 |
| 同上 | `mixes setTaskDates with bubble ops atomically` | MCP-01 |
| `mcpOperationGate.test.ts` | `blocks when speech bubble text is editing` | MCP-01 |
| 同上 | `blocks when speech bubble is dragging` | MCP-01 |
| `SidebarBubbles.discard.test.tsx` | `drops a text draft like Escape` | MCP-01 |
| `pendingScheduleOpen.test.ts` | `applies only on the window that matches payload label` | WIN-01 |
| 同上 | `does not apply twice on the same window` | WIN-01 |
| `pendingScheduleStartupFlow.dom.test.tsx` | `marks startup content ready after a successful pending open (WIN-01)` | WIN-01 |
| `mcpSetView.test.ts` | `leaves collapse unchanged when patch has no collapsed fields` | MCP-01 |
| 同上 | `parseMcpSetViewPatch_acceptsCollapsedBubbleIds` | MCP-01, EDIT-24 |
| 同上 | `parseMcpSetViewPatch_acceptsBubblesHidden` | MCP-01, EDIT-24 |
| `scheduleFilterPersistence.test.ts` | `collapsedBubbleIds persistence` ブロック | SYNC-03, EDIT-24 |
| `manualScreenshotMenuShim.test.ts` | `exports CheckMenuItem so browser regression can boot manual-screenshot mode` | TC-FILE-07 |
| `useScheduleFilterPersistence.test.ts` | `restores bubblesHidden and keeps collapsed ids` | SYNC-03, EDIT-24 |
| `useScheduleFilters.bubblesHidden.test.ts` | `hideSpeechBubbles_keepsCollapsedIds` | EDIT-24 |
| 同上 | `hideSpeechBubbles_clearsSelection` | EDIT-24 |
| 同上 | `hideSpeechBubbles_leavesDocumentUnchanged` | EDIT-10, EDIT-24 |
| `speechBubbleVisibility.test.ts` | `visibleSpeechBubbleCount_isZeroWhenHidden` | EDIT-24 |
| 同上 | `speechBubblesForExport_returnsEmptyWhenHidden` | EXPORT-01, EDIT-24 |
| 同上 | `speechBubblesForExport_omitsChildHiddenWithParent` | EXPORT-01, EDIT-24 |
| `explainOverlayLayout.test.ts` | `buildExplanationOverlayGeometry_omitsChildMarkWhenParentCollapsed` | VIEW-16, EDIT-24 |
| `commandPalette.test.ts` | `toggleBubblesHidden_labelShowsCurrentState` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `toolbarToggle_hidesSpeechBubblesAndClearsExplanation` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_defaultOmitsFileKeyAndKeepsStart` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_undoRedoAndUnsavedMark` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_saveAndReopenKeepsCenter` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_collapsedPlusUnchanged` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_centerStaysDuringExplanation` | EDIT-24 |
| 同上 | `sidebarBubbleTextAlign_centerBodyAlignUnchangedAtDisplayScale2` | EDIT-24, SET-01 |
| 同上 | `sidebarBubbleTextAlign_editPlanSetsCenterOnBody` | EDIT-24, MCP-01 |
| 同上 | `sidebarCollapsedPlus_keepsSelectionAndShowsNoTail` | EDIT-24 |
| 同上 | `sidebarBubble_escapeDuringMoveRestoresDxDyAndSelection` | EDIT-24 |
| 同上 | `sidebarBubble_escapeDuringMoveWithFirstRunCardRestoresDxDy` | EDIT-24 |
| 同上 | `sidebarBubble_escapeDuringRetargetRestoresTargetAndSelection` | EDIT-24 |
| 同上 | `sidebarBubble_escapeDuringWidthResizeRestoresWidth` | EDIT-24 |
| 同上 | `sidebarBubble_escapeDuringWidthResizeBefore3pxRestoresWidth` | EDIT-24 |
| 同上 | `sidebarBubble_escapeBefore3pxOnBodyStillSelects` | EDIT-24 |
| 同上 | `sidebarBubble_escapeOnSelectedTailAtZeroPxRestoresTarget` | EDIT-24 |
| 同上 | `sidebarBubble_dragBlocksOtherBubbleHoverAndPress` | EDIT-24 |
| 同上 | `sidebarBubble_retargetCandidateActivatesWhileOtherBubbleDoesNot` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_escapeDuringMoveRestoresDxDyAndSelection` | EDIT-24 |
| 同上 | `chartBarBubble_escapeDuringRetargetRestoresTarget` | EDIT-24 |
| 同上 | `chartBarBubble_escapeDuringWidthResizeRestoresWidth` | EDIT-24 |
| 同上 | `chartBarBubble_dragBlocksOtherBubbleHoverAndPress` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_escapeDuringMoveRestoresDxDyAndSelection` | EDIT-24 |
| 同上 | `chartMilestoneBubble_escapeDuringRetargetRestoresTarget` | EDIT-24 |
| 同上 | `chartMilestoneBubble_escapeDuringWidthResizeRestoresWidth` | EDIT-24 |
| 同上 | `chartMilestoneBubble_dragBlocksRowHoverAndPress` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_escapeDuringMoveRestoresDxDyAndSelection` | EDIT-24 |
| 同上 | `chartPredecessorBubble_escapeDuringRetargetRestoresTarget` | EDIT-24 |
| 同上 | `chartPredecessorBubble_escapeDuringWidthResizeRestoresWidth` | EDIT-24 |
| 同上 | `chartPredecessorBubble_dragBlocksRowHoverAndPress` | EDIT-24 |
| 同上 | `chartConnectionBubble_escapeDuringMoveRestoresDxDyAndSelection` | EDIT-24 |
| 同上 | `chartConnectionBubble_escapeDuringRetargetRestoresTarget` | EDIT-24 |
| 同上 | `chartConnectionBubble_escapeDuringWidthResizeRestoresWidth` | EDIT-24 |
| 同上 | `chartConnectionBubble_dragBlocksRowHoverAndPress` | EDIT-24 |
| `speechBubbleGesture.test.ts` | `speechBubbleDragIsActive separates move, width, retarget, and press` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_editEdgeDragDoesNotMove`、`sidebarBubble_editEdgeContextMenuDoesNotOpen`、`sidebarBubble_editEnterCommitsChangedText`、`sidebarBubble_editCtrlEnterCommitsChangedText`、`sidebarBubble_editMetaEnterCommitsChangedText`、`sidebarBubble_editEscapeRestoresOriginalText`、`sidebarBubble_editImeEnterKeepsEditing`、`sidebarBubble_editHidesHandleAndDoesNotMoveFocus`、`sidebarBubble_editOtherToggleKeepsEditingAndCollapses`、`sidebarBubble_editShiftEdgePressCommitsSingleSelection`、`sidebarBubble_editCtrlEdgePressCommitsSingleSelection`、`sidebarBubble_editMetaEdgePressCommitsSingleSelection`、`sidebarBubble_editReeditTextareaContextMenuNotPrevented` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_editEdgeDragDoesNotMove`、`chartBarBubble_editEdgeContextMenuDoesNotOpen`、`chartBarBubble_editHidesHandleAndDoesNotMoveFocus` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_editEdgeDragDoesNotMove`、`chartMilestoneBubble_editEdgeContextMenuDoesNotOpen`、`chartMilestoneBubble_editHidesHandleAndDoesNotMoveFocus` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_editEdgeDragDoesNotMove`、`chartPredecessorBubble_editEdgeContextMenuDoesNotOpen`、`chartPredecessorBubble_editHidesHandleAndDoesNotMoveFocus`、`chartConnectionBubble_editEdgeDragDoesNotMove`、`chartConnectionBubble_editEdgeContextMenuDoesNotOpen`、`chartConnectionBubble_editHidesHandleAndDoesNotMoveFocus` | EDIT-24 |
| `SpeechBubbleEditChartHit.dom.test.tsx` | `chartMilestoneBubble_editDiamondPressCommitsAndKeepsSelection`、`chartPredecessorBubble_editLinePressCommitsAndKeepsSelection`、`chartConnectionBubble_editArcPressCommitsAndKeepsSelection` | EDIT-24 |
| `SpeechBubbleEditPress.dom.test.tsx` | `editPress_bar_blankTextNotSaved`、`editPress_bar_bottomEdgePressCommitsAndKeepsSelection`、`editPress_bar_cornerPressCommitsAndKeepsSelection`、`editPress_bar_diffStripHandleClickRuns`、`editPress_bar_edgePressCommitsAndKeepsSelection`、`editPress_bar_emptyPressCommitsAndKeepsSelection`、`editPress_bar_otherBarPressCommitsAndKeepsSelection`、`editPress_bar_otherBubblePressCommitsAndKeepsSelection`、`editPress_bar_otherBubbleTextPressCommitsAndKeepsSelection`、`editPress_bar_otherRowPressCommitsAndKeepsSelection`、`editPress_bar_secondRowClickSelectsRow`、`editPress_bar_shellPressCommitsAndKeepsSelection`、`editPress_bar_tailPressCommitsAndKeepsSelection`、`editPress_bar_textareaContextMenuKeepsEditing`、`editPress_bar_textareaPointerDownKeepsEditing`、`editPress_bar_todayClickRuns`、`editPress_bar_topEdgePressCommitsAndKeepsSelection`、`editPress_bar_unchangedTextLeavesUndoDisabled`、`editPress_bar_undoClickRuns`、`editPress_connection_blankTextNotSaved`、`editPress_connection_bottomEdgePressCommitsAndKeepsSelection`、`editPress_connection_cornerPressCommitsAndKeepsSelection`、`editPress_connection_diffStripHandleClickRuns`、`editPress_connection_edgePressCommitsAndKeepsSelection`、`editPress_connection_emptyPressCommitsAndKeepsSelection`、`editPress_connection_otherBarPressCommitsAndKeepsSelection`、`editPress_connection_otherBubblePressCommitsAndKeepsSelection`、`editPress_connection_otherBubbleTextPressCommitsAndKeepsSelection`、`editPress_connection_otherRowPressCommitsAndKeepsSelection`、`editPress_connection_secondRowClickSelectsRow`、`editPress_connection_shellPressCommitsAndKeepsSelection`、`editPress_connection_tailPressCommitsAndKeepsSelection`、`editPress_connection_textareaContextMenuKeepsEditing`、`editPress_connection_textareaPointerDownKeepsEditing`、`editPress_connection_todayClickRuns`、`editPress_connection_topEdgePressCommitsAndKeepsSelection`、`editPress_connection_unchangedTextLeavesUndoDisabled`、`editPress_connection_undoClickRuns`、`editPress_milestone_blankTextNotSaved`、`editPress_milestone_bottomEdgePressCommitsAndKeepsSelection`、`editPress_milestone_cornerPressCommitsAndKeepsSelection`、`editPress_milestone_diffStripHandleClickRuns`、`editPress_milestone_edgePressCommitsAndKeepsSelection`、`editPress_milestone_emptyPressCommitsAndKeepsSelection`、`editPress_milestone_otherBarPressCommitsAndKeepsSelection`、`editPress_milestone_otherBubblePressCommitsAndKeepsSelection`、`editPress_milestone_otherBubbleTextPressCommitsAndKeepsSelection`、`editPress_milestone_otherRowPressCommitsAndKeepsSelection`、`editPress_milestone_secondRowClickSelectsRow`、`editPress_milestone_shellPressCommitsAndKeepsSelection`、`editPress_milestone_tailPressCommitsAndKeepsSelection`、`editPress_milestone_textareaContextMenuKeepsEditing`、`editPress_milestone_textareaPointerDownKeepsEditing`、`editPress_milestone_todayClickRuns`、`editPress_milestone_topEdgePressCommitsAndKeepsSelection`、`editPress_milestone_unchangedTextLeavesUndoDisabled`、`editPress_milestone_undoClickRuns`、`editPress_predecessor_blankTextNotSaved`、`editPress_predecessor_bottomEdgePressCommitsAndKeepsSelection`、`editPress_predecessor_cornerPressCommitsAndKeepsSelection`、`editPress_predecessor_diffStripHandleClickRuns`、`editPress_predecessor_edgePressCommitsAndKeepsSelection`、`editPress_predecessor_emptyPressCommitsAndKeepsSelection`、`editPress_predecessor_otherBarPressCommitsAndKeepsSelection`、`editPress_predecessor_otherBubblePressCommitsAndKeepsSelection`、`editPress_predecessor_otherBubbleTextPressCommitsAndKeepsSelection`、`editPress_predecessor_otherRowPressCommitsAndKeepsSelection`、`editPress_predecessor_secondRowClickSelectsRow`、`editPress_predecessor_shellPressCommitsAndKeepsSelection`、`editPress_predecessor_tailPressCommitsAndKeepsSelection`、`editPress_predecessor_textareaContextMenuKeepsEditing`、`editPress_predecessor_textareaPointerDownKeepsEditing`、`editPress_predecessor_todayClickRuns`、`editPress_predecessor_topEdgePressCommitsAndKeepsSelection`、`editPress_predecessor_unchangedTextLeavesUndoDisabled`、`editPress_predecessor_undoClickRuns`、`editPress_sidebar_blankTextNotSaved`、`editPress_sidebar_bottomEdgePressCommitsAndKeepsSelection`、`editPress_sidebar_cornerPressCommitsAndKeepsSelection`、`editPress_sidebar_diffStripHandleClickRuns`、`editPress_sidebar_edgePressCommitsAndKeepsSelection`、`editPress_sidebar_emptyPressCommitsAndKeepsSelection`、`editPress_sidebar_otherBarPressCommitsAndKeepsSelection`、`editPress_sidebar_otherBubblePressCommitsAndKeepsSelection`、`editPress_sidebar_otherBubbleTextPressCommitsAndKeepsSelection`、`editPress_sidebar_otherRowPressCommitsAndKeepsSelection`、`editPress_sidebar_secondRowClickSelectsRow`、`editPress_sidebar_shellPressCommitsAndKeepsSelection`、`editPress_sidebar_tailPressCommitsAndKeepsSelection`、`editPress_sidebar_textareaContextMenuKeepsEditing`、`editPress_sidebar_textareaPointerDownKeepsEditing`、`editPress_sidebar_todayClickRuns`、`editPress_sidebar_topEdgePressCommitsAndKeepsSelection`、`editPress_sidebar_unchangedTextLeavesUndoDisabled`、`editPress_sidebar_undoClickRuns` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_releaseOnBodySelectsUnselected`、`sidebarBubble_pointerDownOnBodyDoesNotSelect`、`sidebarBubble_textReleaseSelectsUnselected`、`sidebarBubble_shellReleaseSelectsUnselected`、`sidebarBubble_resizeHandleReleaseSelectsWithoutWidthCommit`、`sidebarBubble_resizeHandleReturnUnder3pxDoesNotCommitWidth`、`sidebarBubble_dragAt2pxStaysUnselectedUntilUp`、`sidebarBubble_dragAt3pxSelectsOnMove`、`sidebarBubble_nonLeftPointerDoesNotSelect`、`sidebarBubble_unselectedTailHitMatchesDrawnLine`、`sidebarBubble_unselectedTailReleaseSelects`、`sidebarBubble_unselectedTailReleaseClearsPendingRetarget`、`sidebarBubble_unselectedTailDragAt3pxSelectsAndStays`、`sidebarBubble_outsidePointerUpClearsOnRelease`、`sidebarBubble_outsidePointerUpOnTailClassKeepsSelection`、`sidebarBubble_dragReleaseOutsideKeepsSelection`、`sidebarUnselectedTail_staysDuringExplanationAndSelectDoesNotClearBand`、`sidebarUnselectedTail_hiddenWhenRowFiltered`、`sidebarUnselectedTail_hiddenWhenRowCollapsed`、`sidebarUnselectedTail_absentWhileCollapsed`、`sidebarUnselectedTail_absentWhenBubblesHidden`、`sidebarUnselectedTail_omittedFromExportHtml`、`sidebarUnselectedTail_strokeStays1_5AtScale2`、`sidebarUnselectedTail_excludedFromMcpPng` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_releaseOnBodySelectsUnselected`、`chartBarBubble_pointerDownOnBodyDoesNotSelect`、`chartBarBubble_dragAt3pxSelectsOnMove`、`chartBarBubble_nonLeftPointerDoesNotSelect`、`chartBarBubble_unselectedTailHitStrokeIsDrawnWidth`、`chartBarBubble_unselectedTailReleaseSelects`、`chartBarBubble_linkModePointerUpDoesNotSelect` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_releaseOnBodySelectsUnselected`、`chartMilestoneBubble_pointerDownOnBodyDoesNotSelect`、`chartMilestoneBubble_dragAt3pxSelectsOnMove`、`chartMilestoneBubble_nonLeftPointerDoesNotSelect`、`chartMilestoneBubble_unselectedTailHitStrokeIsDrawnWidth`、`chartMilestoneBubble_unselectedTailReleaseSelects`、`chartMilestoneUnselectedTail_staysWhenTaskRowCollapsed` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartConnectionBubble_releaseOnBodySelectsUnselected`、`chartPredecessorBubble_releaseOnBodySelectsUnselected`、`chartConnectionBubble_pointerDownOnBodyDoesNotSelect`、`chartPredecessorBubble_pointerDownOnBodyDoesNotSelect`、`chartConnectionBubble_dragAt3pxSelectsOnMove`、`chartPredecessorBubble_dragAt3pxSelectsOnMove`、`chartConnectionBubble_nonLeftPointerDoesNotSelect`、`chartPredecessorBubble_nonLeftPointerDoesNotSelect`、`chartConnectionBubble_unselectedTailHitStrokeIsDrawnWidth`、`chartPredecessorBubble_unselectedTailHitStrokeIsDrawnWidth`、`chartConnectionBubble_unselectedTailReleaseSelects`、`chartPredecessorBubble_unselectedTailReleaseSelects` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_bodyDragAt3pxMovesBox`、`chartMilestoneBubble_bodyDragAt2pxDoesNotMove`、`chartMilestoneBubble_textDragPast3pxMovesBox`、`chartMilestoneBubble_shellDragPast3pxDoesNotMoveBox`、`chartMilestoneBubble_nonLeftDragDoesNotMove`、`chartMilestoneBubble_bodyDragCommitClearsExplanationAndUndoRestores` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_bodyDragAt2pxDoesNotMove`、`chartPredecessorBubble_bodyDragAt3pxMovesBox`、`chartPredecessorBubble_textDragPast3pxMovesBox`、`chartPredecessorBubble_shellDragPast3pxDoesNotMoveBox`、`chartPredecessorBubble_nonLeftDragDoesNotMove`、`chartPredecessorBubble_bodyDragCommitClearsExplanationAndUndoRestores`、`chartConnectionBubble_bodyDragAt2pxDoesNotMove`、`chartConnectionBubble_bodyDragAt3pxMovesBox`、`chartConnectionBubble_textDragPast3pxMovesBox`、`chartConnectionBubble_shellDragPast3pxDoesNotMoveBox`、`chartConnectionBubble_nonLeftDragDoesNotMove`、`chartConnectionBubble_bodyDragCommitClearsExplanationAndUndoRestores` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarAndSidebar_movePast3pxUnchanged` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`、`sidebarBubbleEdge_hiddenWhenRowFiltered`、`sidebarBubbleEdge_hiddenWhenRowCollapsed`、`sidebarBubbleEdge_absentWhileCollapsed`、`sidebarBubbleEdge_absentWhenBubblesHidden`、`sidebarBubbleEdge_omittedFromExportHtml`、`sidebarBubbleEdge_excludedFromMcpPng`、`sidebarBubbleEdge_hitIs12pxAndCorner20pxAtScale2` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`、`chartBarBubbleEdge_absentWhenTaskFiltered`、`chartBarBubbleEdge_absentWhenTaskRowCollapsed`、`chartBarBubbleEdge_absentWhileCollapsed`、`chartBarBubbleEdge_absentWhenBubblesHidden`、`chartBarBubbleEdge_excludedFromMcpPng`、`chartBarBubble_edgeHitIs12pxAtScale2` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`、`chartMilestoneBubbleEdge_staysWhenTaskRowCollapsed`、`chartMilestoneBubbleEdge_absentWhileCollapsed`、`chartMilestoneBubbleEdge_absentWhenBubblesHidden`、`chartMilestoneBubbleEdge_excludedFromMcpPng`、`chartMilestoneBubble_edgeHitIs12pxAtScale2` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`、`chartConnectionBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`、`chartPredecessorBubbleEdge_absentWhenEndpointFiltered`、`chartPredecessorBubbleEdge_absentWhileCollapsed`、`chartPredecessorBubbleEdge_excludedFromMcpPng`、`chartPredecessorBubble_edgeHitIs12pxAtScale2`、`chartConnectionBubbleEdge_absentWhenEndpointFiltered`、`chartConnectionBubbleEdge_absentWhileCollapsed`、`chartConnectionBubbleEdge_excludedFromMcpPng`、`chartConnectionBubble_edgeHitIs12pxAtScale2` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartConnectionBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_edgeAndCornerHitsAtScale1` | EDIT-24 |
| 同上 | `chartBarBubble_selectedRightEdgeDragWidensWidth` | EDIT-24 |
| 同上 | `chartBarBubble_selectedLeftEdgeDragKeepsRightEdge` | EDIT-24 |
| 同上 | `chartBarBubble_selectedTopEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartBarBubble_selectedBottomEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartBarBubble_selectedTopRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartBarBubble_selectedBottomRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartBarBubble_selectedTopLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartBarBubble_selectedBottomLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartBarBubble_nonLeftEdgeDragDoesNotResize` | EDIT-24 |
| 同上 | `chartBarBubble_selectedLeftEdgeDragStopsAtWidth72` | EDIT-24 |
| 同上 | `chartBarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_edgeAndCornerHitsAtScale1` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedRightEdgeDragWidensWidth` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedLeftEdgeDragKeepsRightEdge` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedTopEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedBottomEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedTopRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedBottomRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedTopLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedBottomLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartPredecessorBubble_nonLeftEdgeDragDoesNotResize` | EDIT-24 |
| 同上 | `chartPredecessorBubble_selectedLeftEdgeDragStopsAtWidth72` | EDIT-24 |
| 同上 | `chartPredecessorBubble_unselectedRightEdgeDragAt3pxMovesNotWidth` | EDIT-24 |
| 同上 | `chartConnectionBubble_edgeAndCornerHitsAtScale1` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedRightEdgeDragWidensWidth` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedLeftEdgeDragKeepsRightEdge` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedTopEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedBottomEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedTopRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedBottomRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedTopLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedBottomLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartConnectionBubble_nonLeftEdgeDragDoesNotResize` | EDIT-24 |
| 同上 | `chartConnectionBubble_selectedLeftEdgeDragStopsAtWidth72` | EDIT-24 |
| 同上 | `chartConnectionBubble_unselectedRightEdgeDragAt3pxMovesNotWidth` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_edgeAndCornerHitsAtScale1` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedRightEdgeDragWidensWidth` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedLeftEdgeDragKeepsRightEdge` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedTopEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedBottomEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedTopRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedBottomRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedTopLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedBottomLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `chartMilestoneBubble_nonLeftEdgeDragDoesNotResize` | EDIT-24 |
| 同上 | `chartMilestoneBubble_selectedLeftEdgeDragStopsAtWidth72` | EDIT-24 |
| 同上 | `chartMilestoneBubble_unselectedRightEdgeDragAt3pxMovesNotWidth` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_edgeAndCornerHitsAtScale1` | EDIT-24 |
| 同上 | `sidebarBubble_selectedRightEdgeDragWidensWidth` | EDIT-24 |
| 同上 | `sidebarBubble_selectedLeftEdgeDragKeepsRightEdge` | EDIT-24 |
| 同上 | `sidebarBubble_selectedTopEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `sidebarBubble_selectedBottomEdgeDragMovesLikeBody` | EDIT-24 |
| 同上 | `sidebarBubble_selectedTopRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `sidebarBubble_selectedBottomRightCornerIgnoresVertical` | EDIT-24 |
| 同上 | `sidebarBubble_selectedTopLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `sidebarBubble_selectedBottomLeftCornerIgnoresVertical` | EDIT-24 |
| 同上 | `sidebarBubble_nonLeftEdgeDragDoesNotResize` | EDIT-24 |
| 同上 | `sidebarBubble_selectedLeftEdgeDragStopsAtWidth72` | EDIT-24 |
| 同上 | `sidebarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth` | EDIT-24 |
| `SpeechBubbleInteraction.dom.test.tsx` | `interaction_sidebar_pointerDownMove` | EDIT-24 |
| 同上 | `interaction_sidebar_pointerDownResize` | EDIT-24 |
| 同上 | `interaction_sidebar_pointerDownCapture` | EDIT-24 |
| 同上 | `interaction_bar_pointerDownMove` | EDIT-24 |
| 同上 | `interaction_bar_pointerDownResize` | EDIT-24 |
| 同上 | `interaction_bar_pointerDownCapture` | EDIT-24 |
| 同上 | `interaction_milestone_pointerDownMove` | EDIT-24 |
| 同上 | `interaction_milestone_pointerDownResize` | EDIT-24 |
| 同上 | `interaction_milestone_pointerDownCapture` | EDIT-24 |
| 同上 | `interaction_predecessor_pointerDownMove` | EDIT-24 |
| 同上 | `interaction_predecessor_pointerDownResize` | EDIT-24 |
| 同上 | `interaction_predecessor_pointerDownCapture` | EDIT-24 |
| 同上 | `interaction_connection_pointerDownMove` | EDIT-24 |
| 同上 | `interaction_connection_pointerDownResize` | EDIT-24 |
| 同上 | `interaction_connection_pointerDownCapture` | EDIT-24 |
| 同上 | `interaction_sidebar_childFollowsParentLiveDrag` | EDIT-24 |
| 同上 | `interaction_bar_childFollowsParentLiveDrag` | EDIT-24 |
| 同上 | `interaction_milestone_childFollowsParentLiveDrag` | EDIT-24 |
| 同上 | `interaction_predecessor_childFollowsParentLiveDrag` | EDIT-24 |
| 同上 | `interaction_connection_childFollowsParentLiveDrag` | EDIT-24 |
| 同上 | `interaction_sidebar_clickSelects` | EDIT-24 |
| 同上 | `interaction_sidebar_linkModeClickDoesNothing` | EDIT-24 |
| 同上 | `interaction_bar_clickSelects` | EDIT-24 |
| 同上 | `interaction_bar_linkModeClickDoesNothing` | EDIT-24 |
| 同上 | `interaction_milestone_clickSelects` | EDIT-24 |
| 同上 | `interaction_milestone_linkModeClickDoesNothing` | EDIT-24 |
| 同上 | `interaction_predecessor_clickSelects` | EDIT-24 |
| 同上 | `interaction_predecessor_linkModeClickDoesNothing` | EDIT-24 |
| 同上 | `interaction_connection_clickSelects` | EDIT-24 |
| 同上 | `interaction_connection_linkModeClickDoesNothing` | EDIT-24 |
| 同上 | `interaction_sidebar_toggleClickCollapses` | EDIT-24 |
| 同上 | `interaction_bar_toggleClickCollapses` | EDIT-24 |
| 同上 | `interaction_milestone_toggleClickCollapses` | EDIT-24 |
| 同上 | `interaction_predecessor_toggleClickCollapses` | EDIT-24 |
| 同上 | `interaction_connection_toggleClickCollapses` | EDIT-24 |
| `regression/SpeechBubbleInteraction.dom.test.tsx` | `interaction_sidebar_explanationToggleDblclickTogglesTwice` | EDIT-24 |
| `SpeechBubbleInteraction.dom.test.tsx` | `interaction_sidebar_toggleDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_bar_toggleDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_milestone_toggleDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_predecessor_toggleDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_connection_toggleDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsedMarkerDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_bar_collapsedMarkerDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_milestone_collapsedMarkerDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsedMarkerDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_connection_collapsedMarkerDblclickDoesNothing` | EDIT-24 |
| 同上 | `interaction_sidebar_toggleDragDoesNotToggle` | EDIT-24 |
| 同上 | `interaction_bar_toggleDragDoesNotToggle` | EDIT-24 |
| 同上 | `interaction_milestone_toggleDragDoesNotToggle` | EDIT-24 |
| 同上 | `interaction_predecessor_toggleDragDoesNotToggle` | EDIT-24 |
| 同上 | `interaction_connection_toggleDragDoesNotToggle` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsedMarkerMatchesSidebar` | EDIT-24 |
| 同上 | `interaction_bar_collapsedMarkerMatchesSidebar` | EDIT-24 |
| 同上 | `interaction_milestone_collapsedMarkerMatchesSidebar` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsedMarkerMatchesSidebar` | EDIT-24 |
| 同上 | `interaction_connection_collapsedMarkerMatchesSidebar` | EDIT-24 |
| 同上 | `interaction_sidebar_edgeDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_bar_edgeDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_milestone_edgeDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_predecessor_edgeDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_connection_edgeDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_sidebar_tailDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_bar_tailDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_milestone_tailDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_predecessor_tailDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_connection_tailDblclickSelectsOnly` | EDIT-24 |
| 同上 | `interaction_sidebar_outsideDblclickDoesNotStartEdit` | EDIT-24 |
| 同上 | `interaction_bar_outsideDblclickDoesNotStartEdit` | EDIT-24 |
| 同上 | `interaction_sidebar_editDoubleClickKeepsNative` | EDIT-24 |
| 同上 | `interaction_bar_editDoubleClickKeepsNative` | EDIT-24 |
| 同上 | `interaction_milestone_editDoubleClickKeepsNative` | EDIT-24 |
| 同上 | `interaction_predecessor_editDoubleClickKeepsNative` | EDIT-24 |
| 同上 | `interaction_connection_editDoubleClickKeepsNative` | EDIT-24 |
| 同上 | `interaction_sidebar_tripleClickSelectsAll` | EDIT-24 |
| 同上 | `interaction_bar_tripleClickSelectsAll` | EDIT-24 |
| 同上 | `interaction_milestone_tripleClickSelectsAll` | EDIT-24 |
| 同上 | `interaction_predecessor_tripleClickSelectsAll` | EDIT-24 |
| 同上 | `interaction_connection_tripleClickSelectsAll` | EDIT-24 |
| 同上 | `interaction_sidebar_contextMenuOpensBubbleMenu` | EDIT-24 |
| 同上 | `interaction_bar_contextMenuOpensBubbleMenu` | EDIT-24 |
| 同上 | `interaction_milestone_contextMenuOpensBubbleMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_contextMenuOpensBubbleMenu` | EDIT-24 |
| 同上 | `interaction_connection_contextMenuOpensBubbleMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_expanded_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_expanded_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_expanded_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_expanded_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsed_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsed_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsed_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_sidebar_collapsed_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_expanded_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_expanded_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_expanded_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_expanded_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_collapsed_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_collapsed_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_collapsed_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_bar_collapsed_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_expanded_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_expanded_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_expanded_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_expanded_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_collapsed_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_collapsed_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_collapsed_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_milestone_collapsed_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_expanded_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_expanded_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_expanded_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_expanded_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsed_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsed_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsed_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_predecessor_collapsed_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_expanded_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_expanded_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_expanded_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_expanded_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_collapsed_unselected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_collapsed_unselected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_collapsed_selected_collapseToggleContextMenu` | EDIT-24 |
| 同上 | `interaction_connection_collapsed_selected_linkMode_collapseToggleContextMenu` | EDIT-24 |
| `SpeechBubbleHostConsolidate.dom.test.tsx` | `hostConsolidate_sidebar_pointerDownOnBodyDoesNotSelect` | EDIT-24 |
| 同上 | `hostConsolidate_bar_pointerDownOnBodyDoesNotSelect` | EDIT-24 |
| 同上 | `hostConsolidate_milestone_pointerDownOnBodyDoesNotSelect` | EDIT-24 |
| 同上 | `hostConsolidate_predecessor_pointerDownOnBodyDoesNotSelect` | EDIT-24 |
| 同上 | `hostConsolidate_connection_pointerDownOnBodyDoesNotSelect` | EDIT-24 |
| 同上 | `hostConsolidate_sidebar_selectedBodyDragAt3pxMoves` | EDIT-24 |
| 同上 | `hostConsolidate_bar_selectedBodyDragAt3pxMoves` | EDIT-24 |
| 同上 | `hostConsolidate_milestone_selectedBodyDragAt3pxMoves` | EDIT-24 |
| 同上 | `hostConsolidate_predecessor_selectedBodyDragAt3pxMoves` | EDIT-24 |
| 同上 | `hostConsolidate_connection_selectedBodyDragAt3pxMoves` | EDIT-24 |
| 同上 | `hostConsolidate_sidebar_bodyDoubleClickStartsEdit` | EDIT-24 |
| 同上 | `hostConsolidate_bar_bodyDoubleClickStartsEdit` | EDIT-24 |
| 同上 | `hostConsolidate_milestone_bodyDoubleClickStartsEdit` | EDIT-24 |
| 同上 | `hostConsolidate_predecessor_bodyDoubleClickStartsEdit` | EDIT-24 |
| 同上 | `hostConsolidate_connection_bodyDoubleClickStartsEdit` | EDIT-24 |
| 同上 | `hostConsolidate_linkModeChartOverlaysAriaHidden` | EDIT-24 |
| `regression/SpeechBubbleHostConsolidate.dom.test.tsx` | `hostConsolidate_sidebar_buttons0MoveCancelsRetarget` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `interaction_sidebar_editOtherCollapseToggleContextMenuCommitsNoMenu` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `interaction_sidebar_editOtherCollapseToggleButton0StillToggles` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `interaction_bar_editOtherCollapseToggleContextMenuCommitsNoMenu` | EDIT-24 |
| `SpeechBubbleInteraction.dom.test.tsx` | `sidebarBubbleMenu_collapseItemCollapses` | EDIT-24 |
| 同上 | `sidebarBubbleMenu_expandItemExpands` | EDIT-24 |
| 同上 | `chartBarBubbleMenu_collapseItemCollapses` | EDIT-24 |
| 同上 | `sidebarBubbleMenu_collapseItemClearsExplanation` | EDIT-24, VIEW-16 |
| 同上 | `interaction_sidebar_collapseClearsExplanation`、`interaction_bar_collapseClearsExplanation`、`interaction_milestone_collapseClearsExplanation`、`interaction_predecessor_collapseClearsExplanation`、`interaction_connection_collapseClearsExplanation` | EDIT-24, VIEW-16 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_widthFloorKeepsFullText` | EDIT-24 |
| `SpeechBubbleMultiSelect.dom.test.tsx` | `multiSelect_shiftAddsThenRemoves` | EDIT-24 |
| 同上 | `multiSelect_macCtrlDoesNotToggle` | EDIT-24 |
| 同上 | `multiSelect_plainClickClearsTheOtherKind` | EDIT-24 |
| 同上 | `multiSelect_bubbleAndTaskStayTogether` | EDIT-24 |
| 同上 | `multiSelect_blocksMoveResizeRetarget` | EDIT-24 |
| 同上 | `multiSelect_blocksEnterF2AndKeyCollapse` | EDIT-24 |
| 同上 | `multiSelect_clickAfterUpDoesNotChangeSelection` | EDIT-24 |
| 同上 | `multiSelect_collapsedLinkModeAndEditingDoNotAdd` | EDIT-24 |
| 同上 | `multiSelect_taskOnlyMultiSelectStillMoves` | EDIT-24 |
| 同上 | `multiSelect_hoverEnterAndKeyCollapseWhenNothingSelected` | EDIT-24 |
| 同上 | `multiSelect_enterUsesSharedHoverBeforeSelection` | EDIT-24 |
| 同上 | `multiSelect_f2UsesSoleSelectionNotHover` | EDIT-24 |
| 同上 | `multiSelect_outsideUpClearsAllBubbles` | EDIT-24 |
| 同上 | `multiSelect_escRestoresPressSelection` | EDIT-24 |
| 同上 | `multiSelect_unselectedBubbleDragStartsWhileTaskSelected` | EDIT-24 |
| 同上 | `multiSelect_unselectedTaskBarDragAfterBubbleSelected` | EDIT-24 |
| 同上 | `multiSelect_shiftClickEndsDoesNotSelectMiddle` | EDIT-24 |
| 同上 | `editCommit_sidebarAddClearsTaskSoDragAndRetargetStart` | EDIT-24 |
| 同上 | `editCommit_chartBarEditClearsTaskSoDragAndRetargetStart` | EDIT-24 |
| `SpeechBubbleFill.dom.test.tsx` | `speechBubbleFill_shellHasFillAndBodyIsClearAtFivePlaces` | EDIT-24 |
| `ftMatrixCases.test.ts` | `ftMatrixCases_defaultKeepsSidebarAndBarOnly` | EDIT-24 |
| 同上 | `ftMatrixCases_fullEnvReturnsAllFivePlaces` | EDIT-24 |
| 同上 | `ftMatrixCases_compoundTableKeepsAllNonPlaceAxesOnSidebarAndBar` | EDIT-24 |
| 同上 | `ftMatrixCases_tableWithoutPlacesReturnsAllRows` | EDIT-24 |
| 同上 | `ftMatrixCases_objectRowsUsePlaceField` | EDIT-24 |
| `speechBubbleFill.guard.test.ts` | `speechBubbleFill_guardRejectsFillOnBody` | EDIT-24 |
| `SpeechBubbleBorderContrast.dom.test.tsx` | `speechBubbleBorderContrast_darkBorderAndTailMeetContrastAtFivePlaces` | EDIT-24 |
| 同上 | `speechBubbleBorderContrast_darkCollapsedSelectedEditingAndFillKeepStrokeAtFivePlaces` | EDIT-24 |
| 同上 | `speechBubbleBorderContrast_lightBorderAndTailUnchangedAtFivePlaces` | EDIT-24 |
| 同上 | `speechBubbleBorderContrast_oldDarkBorderWouldFailContrast` | EDIT-24 |
| `SpeechBubbleCollapseClearance.dom.test.tsx` | `speechBubbleCollapseClearance_bodyAndTextareaReserveToggleAtFivePlaces` | EDIT-24 |
| 同上 | `speechBubbleCollapseClearance_paddingScalesAtUiScale2` | EDIT-24 |
| `speechBubbleCollapseClearance.guard.test.ts` | `speechBubbleCollapseClearance_cssRightPadClearsToggle` | EDIT-24 |
| `speechBubbleSelection.test.ts` | `speechBubblePointerModifiers_mapsEachKey` | EDIT-24 |
| 同上 | `speechBubbleSelectionAction_moveAt3pxWithCtrlOrMeta_selectSingle` | EDIT-24 |
| `speechBubbleSelection.test.ts` | `speechBubbleSelectionAction_upUnder3pxShiftOnUnselected_adds` | EDIT-24 |
| 同上 | `speechBubbleSelectionAction_upUnder3pxShiftOnSelected_removes` | EDIT-24 |
| 同上 | `speechBubbleSelectionAction_upUnder3pxMetaOnMac_toggles` | EDIT-24 |
| 同上 | `speechBubbleSelectionAction_upUnder3pxCtrlOnMac_selectSingleWithoutClearOther` | EDIT-24 |
| 同上 | `speechBubbleSelectionAction_upUnder3pxCtrlOffMac_toggles` | EDIT-24 |
| 同上 | `singleBubbleActionAllowed_falseWhenAnyTaskSelected` | EDIT-24 |
| 同上 | `singleBubbleActionAllowed_trueForOneBubbleAndNoTasks` | EDIT-24 |
| `speechBubbleContextMenu.test.tsx` | `speechBubbleMenu_hidesCollapseItemWhileTextEditing` | EDIT-24 |
| `speechBubbleContextMenu.test.ts` | `speechBubbleContextMenuDecision_editingOtherToggleDoesNotSelect` | EDIT-24 |
| `speechBubbleContextMenu.test.ts` | `speechBubbleContextMenuDecision_linkModeExpandedToggleDoesNotSelect` | EDIT-24 |
| `speechBubbleContextMenu.test.ts` | `speechBubbleContextMenuDecision_edgeBodyTextTailSelect` | EDIT-24 |
| `speechBubbleContextMenu.test.ts` | `speechBubbleContextMenuDecision_collapseToggleCollapsedMarkerDoesNotSelect` | EDIT-24 |
| `speechBubbleContextMenu.test.ts` | `speechBubbleContextMenuDecision_collapseToggleDoesNotSelect` | EDIT-24 |
| `speechBubbleEditPress.test.ts` | `speechBubbleEditPressDecision_collapseToggleButton2PointerDownCommits` | EDIT-24 |
| `speechBubbleEditPress.test.ts` | `speechBubbleEditPressDecision_collapseToggleButton0PointerDownIgnores` | EDIT-24 |
| `speechBubbleEditPress.test.ts` | `speechBubbleEditPressDecision_collapseToggleContextMenuCommits` | EDIT-24 |
| `speechBubbleContextMenu.test.tsx` | `speechBubbleMenu_showsExpandLabelWhenCollapsed` | EDIT-24 |
| `speechBubbleContextMenu.test.tsx` | `speechBubbleMenu_showsCollapseLabelWhenExpanded` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `sidebarBubble_textPointerDoesNotSelect`、`sidebarBubble_edgePointerDoesNotSelect`、`sidebarBubble_tailPointerDoesNotSelect`、`sidebarBubble_editorKeepsTextSelection`、`sidebarBubble_textDragStartDoesNotOpenDropError`、`searchInput_keepsTextSelection`、`searchInput_copyAndPasteKeepSelection`、`rowNameDialog_keepsNameSelection`、`explanationBanner_pointerDoesNotSelectText` | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarBubble_textPointerDoesNotSelect`、`chartBarBubble_edgePointerDoesNotSelect`、`chartBarBubble_tailPointerDoesNotSelect` | EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneBubble_textPointerDoesNotSelect`、`chartMilestoneBubble_edgePointerDoesNotSelect`、`chartMilestoneBubble_tailPointerDoesNotSelect` | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorBubble_textPointerDoesNotSelect`、`chartPredecessorBubble_edgePointerDoesNotSelect`、`chartPredecessorBubble_tailPointerDoesNotSelect`、`chartConnectionBubble_textPointerDoesNotSelect`、`chartConnectionBubble_edgePointerDoesNotSelect`、`chartConnectionBubble_tailPointerDoesNotSelect` | EDIT-24 |
| `settingsDesktopChrome.dom.test.tsx` | `settingsVersionLine_userSelectIsNone` | SET-07 |
| `exportHtml.test.ts` | `exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged` | EDIT-24, EXPORT-01 |
| `screenContext.test.ts` | `view_reportsBubblesHidden` | MCP-01, EDIT-24 |
| `SidebarBubbles.chrome.test.tsx` | `sidebarBubbleChrome_drawsNothingWhenBubblesHidden` | EDIT-24, MCP-01 |
| 同上 | `speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain` | EDIT-24 |
| 同上 | `speechBubbleChrome_showsRetargetHandleWhenSelected` | EDIT-24 |
| 同上 | `speechBubbleChrome_hidesHandleWhenBubblesHidden` | EDIT-24 |
| 同上 | `speechBubbleChrome_handleScalesWithUiScale` | EDIT-24, SET-01 |
| 同上 | `speechBubbleChrome_showsRetargetHandleOnCollapsedMarker` | EDIT-24 |
| 同上 | `sidebarBubbleChrome_retargetChromeOmittedFromMcpPng` | EDIT-24, MCP-01 |
| `regression/SidebarBubbles.chrome.test.tsx` | `speechBubbleChrome_retargetDrag_omitsCandidateForFilteredRow` | EDIT-24, FILTER |
| 同上 | `speechBubbleChrome_retargetDrag_omitsCandidateForCollapsedRow` | EDIT-24, NAV-04 |
| 同上 | `speechBubbleChrome_retargetDrag_omitsCandidateForStickyHiddenRow` | EDIT-24 |
| `SidebarBubbles.chrome.test.tsx` | `speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` | EDIT-24 |
| 同上 | `speechBubbleChrome_retargetScalesHandleCandidateAndSnapRadiusAtUiScale2` | EDIT-24, SET-01 |
| 同上 | `speechBubbleChrome_retargetHitIs24AtScale1And48AtScale2`（当たり24×24・取っ手10×10・線当たり `stroke-width` 12。倍率2は48×48・20×20・24。プレビュー `x1` `y1` 4・4） | EDIT-24, SET-01 |
| 同上 | `speechBubbleChrome_retargetDragClearsWindowSelection`（取っ手の pointerdown から pointerup 後、`window.getSelection().toString()` が ``・`rangeCount` が 0） | EDIT-24 |
| 同上 | `speechBubbleChrome_editorKeepsTextSelection`（本文欄で先頭2文字を選択し、`selectionStart` が 0・`selectionEnd` が 2・選択スライスが `色付`） | EDIT-24 |
| 同上 | `speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag` | EDIT-24, MCP-01 |
| 同上 | `speechBubbleChrome_collapsedRetargetHandleAlignsWithAttachPoint` | EDIT-24 |
| 同上 | `speechBubbleChrome_hidesRetargetHandleWhileEditingText` | EDIT-24 |
| 同上 | `speechBubbleChrome_hidesRetargetHandleInLinkMode` | EDIT-24 |
| 同上 | `speechBubbleChrome_showsFourMidpointsWhileNearBubble` | EDIT-24 |
| 同上 | `speechBubbleChrome_bubbleMidpointCandidatesAtEdgeCenters` | EDIT-24 |
| 同上 | `sidebarBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf`（別吹き出し上辺中点へ離すと `target.kind` が `bubble`・`attach` が `{ side: top, ratio: 0.5 }`。離したあとも動かした箱の `style.left` と `style.top` は付け替え開始前と同じ） | EDIT-24 |
| 同上 | `sidebarBubbleChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`（プレビュー `x1` `y1` が client 4,4 で 4・4、行候補中心から 6px ずれた client へ動かしたあと、追従だけなら中心と異なるプレビュー座標になるが吸着後は候補の `left`/`top`/`width`/`height` から求めた整数の `x1`/`y1`） | EDIT-24 |
| 同上 | `sidebarBubbleChrome_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `speechBubbleChrome_childHiddenWhenBubblesHidden` | EDIT-24 |
| 同上 | `speechBubbleChrome_childHiddenWhenParentRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `speechBubbleChrome_childHiddenWhenParentRowFilteredOut` | EDIT-24, FILTER |
| 同上 | `speechBubbleChrome_childBoxMatchesLayoutAtUiScale2` | EDIT-24, SET-01 |
| 同上 | `speechBubbleChrome_childBubbleBodyIncludedForMcpPng` | EDIT-24, MCP-01 |
| 同上 | `speechBubbleChrome_appliesFillAndTextColor`（箱の地色・文字色・**VIEW-16** の `bubbleId` 説明印が `outline-color` で枠のみ付く） | EDIT-24, VIEW-16 |
| 同上 | `speechBubbleChrome_editTextareaKeepsFillAndTextColor`（二重クリック後、本文欄の `color` が箱と同じ・欄の `backgroundColor` が空・箱の地色は維持） | EDIT-24 |
| 同上 | `speechBubbleChrome_collapsedMarkerUsesFillAndTextColor`（畳み「+」の `backgroundColor` と `color` が保存色） | EDIT-24 |
| 同上 | `speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting`（畳み「+」の右クリックで `onBubbleContextMenu` のみ・選択は変えない） | EDIT-24 |
| 同上 | `speechBubbleChrome_appliesBoldAndFontSize`（展開本文の `fontWeight` 700・`fontSize` `calc(16px)`） | EDIT-24 |
| 同上 | `sidebarBubbleChrome_appliesBoldAndFontSizeDuringExplanation`（**VIEW-16** 説明印ありでも展開本文の太字・`calc(16px)` が維持） | EDIT-24, VIEW-16 |
| 同上 | `speechBubbleChrome_scalesFontSizeWithUiScale`（`uiScale` 2 で `fontSize` が `calc(32px)`） | EDIT-24, SET-01 |
| 同上 | `speechBubbleChrome_editTextareaKeepsBoldAndFontSize`（編集欄の `fontWeight` 700・`fontSize` `calc(10px)`） | EDIT-24 |
| 同上 | `speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize`（畳み「+」に太字・拡大サイズを掛けない） | EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarChrome_hiddenWhenTaskFilteredOut` | EDIT-24, FILTER |
| 同上 | `chartBarChrome_hiddenWhenTaskRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartBarChrome_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartBarChrome_childExpandRestoresOffset` | EDIT-24, NAV-04 |
| 同上 | `chartBarChrome_childExpandKeepsDraggedOffset` | EDIT-24, NAV-04 |
| 同上 | `chartBarChrome_hiddenWhenBubblesHidden` | EDIT-24 |
| 同上 | `chartBarChrome_boxAtLiteralPixelsWhenUiScale2` | EDIT-24, SET-01 |
| 同上 | `chartBarChrome_scrollXShiftsBoxLeftWithBar` | EDIT-24, NAV-01 |
| 同上 | `chartBarChrome_pngIncludesBoxExcludesHandle` | EDIT-24, MCP-01 |
| 同上 | `chartBarChrome_showsRetargetHandleWhenSelected` | EDIT-24 |
| 同上 | `chartBarRetarget_stageRectsPresentBeforeRetargetStart`（非ゼロの帯・本体原点で付け替えを始め、client 44,84 へ動かしたあとプレビュー `x1` `y1` が 4・4） | EDIT-24 |
| 同上 | `chartBarChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`（プレビュー `x1` `y1` が client 4,4 で 4・4、設計行候補中心から 6px ずれた client へ動かしたあと、追従だけなら中心と異なるプレビュー座標になるが吸着後は候補の整数 `x1`/`y1`。本文「バー吹き出し」・`bubbles` 1件・箱 `left` 364・`top` 50） | EDIT-24 |
| 同上 | `chartBarBubble_retargetDropOnBubbleMidpointCommitsRatioHalf`（別吹き出し上辺中点へ離すと `target.kind` が `bubble`・`attach` が `{ side: top, ratio: 0.5 }`。離したあとも動かした箱の `style.left` と `style.top` は付け替え開始前と同じ） | EDIT-24 |
| 同上 | `chartBarBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartBarChrome_childRetargetDrag_showsFourBarCandidates` | EDIT-24 |
| 同上 | `chartBarChrome_retargetDragClearsWindowSelection`（`.chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle` の取っ手ドラッグ後、`window.getSelection().toString()` が ``・`rangeCount` が 0） | EDIT-24 |
| 同上 | `chartBarRetarget_showsRowCandidateAndMissKeepsExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartBarRetarget_dropOnRowEastMidpointCommitsRow` | EDIT-24, EDIT-10, VIEW-16 |
| 同上 | `chartBarChrome_deleteTaskRemovesBubbleUndoRestores` | EDIT-24, EDIT-10 |
| `regression/ChartBarBubbles.chrome.test.tsx` | `chartBarChrome_minusCollapsesClearsExplanation`（`.chart-bar-bubbles-overlay` の「吹き出しを畳む」1件・文字−。押下後0件・「吹き出しを展開」1件。`bubbles` 1件・本文「バー吹き出し」・取り消し無効。説明帯は押下前あり押下後なし） | EDIT-24, VIEW-16 |
| `ChartBarBubbles.chrome.test.tsx` | `chartBarCollapsedPlus_keepsSelectionAndShowsNoTail` | EDIT-24 |
| `exportHtml.test.ts` | `buildScheduleHtml_chartBarIncludesVisibleChild` | EDIT-24, EXPORT-01 |
| 同上 | `buildScheduleHtml_chartBarOmitsHiddenChildAndHandle` | EDIT-24, EXPORT-01 |
| `exportExcel.test.ts` | `buildExcelExportPayload_chartBarOmitsHiddenChild` | EDIT-24, EXPORT-01 |
| `mcpEditPlan.test.ts` | `parseMcpEditPlan_updateBubbleSetsBarAttach` | EDIT-24, MCP-01 |
| 同上 | `parseMcpEditPlan_rejectsUnknownBubbleTargetKind` | EDIT-24, MCP-01 |
| `screenContext.test.ts` | `selectedBubbles_reportsBarTarget` | EDIT-24, MCP-01 |
| 同上 | `current_schedule_writesBarAttach` | EDIT-24, MCP-01 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneChrome_hiddenWhenMilestoneDisplayOff` | EDIT-24, VIEW-04 |
| 同上 | `chartMilestoneChrome_staysWhenTaskRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartMilestoneChrome_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartMilestoneChrome_hiddenWhenBubblesHidden` | EDIT-24 |
| 同上 | `chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond` | EDIT-24, NAV-01 |
| 同上 | `chartMilestoneChrome_boxAtLiteralPixelsWhenUiScale2` | EDIT-24, SET-01 |
| 同上 | `chartMilestoneChrome_pngIncludesBoxExcludesHandle` | EDIT-24, MCP-01 |
| 同上 | `chartMilestoneChrome_showsRetargetHandleWhenSelected` | EDIT-24 |
| 同上 | `chartMilestoneRetarget_rowCandidateAddsBodyOffset` | EDIT-24, VIEW-16 |
| 同上 | `chartMilestoneRetarget_stageRectsPresentBeforeRetargetStart`（非ゼロの帯・本体原点で付け替えを始め、client 4,104 へ動かしたあとプレビュー `x1` `y1` が 4・4、行候補 `CHART_MS_TASK` の `top` が 152） | EDIT-24, VIEW-16 |
| `regression/ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneChrome_minusCollapsesClearsExplanation`（`.chart-milestone-bubbles-overlay` の「吹き出しを畳む」1件・文字−。押下後0件・「吹き出しを展開」1件。`bubbles` 1件・本文「マイルストン吹き出し」・取り消し無効。説明帯は押下前あり押下後なし） | EDIT-24, VIEW-16 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `chartMilestoneCollapsedPlus_keepsSelectionAndShowsNoTail` | EDIT-24 |
| 同上 | `chartMilestoneChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`（プレビュー `x1` `y1` が client 4,4 で 4・4、行候補中心から 6px ずれた client へ動かしたあと、追従だけなら中心と異なるプレビュー座標になるが吸着後は候補の整数 `x1`/`y1`） | EDIT-24 |
| 同上 | `chartMilestoneRetarget_missKeepsExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartMilestoneBubble_retargetDropOnBubbleMidpointCommitsRatioHalf`（別吹き出し上辺中点へ離すと `target.kind` が `bubble`・`attach` が `{ side: top, ratio: 0.5 }`。離したあとも動かした箱の `style.left` と `style.top` は付け替え開始前と同じ） | EDIT-24 |
| 同上 | `chartMilestoneBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | EDIT-24, VIEW-16 |
| `exportHtml.test.ts` | `buildScheduleHtml_chartMilestoneIncludesVisibleChild` | EDIT-24, EXPORT-01 |
| 同上 | `buildScheduleHtml_chartMilestoneOmitsHiddenChildAndHandle` | EDIT-24, EXPORT-01 |
| `exportExcel.test.ts` | `buildExcelExportPayload_chartMilestoneOmitsHiddenChild` | EDIT-24, EXPORT-01 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorChrome_hiddenWhenEndpointFilteredOut` | EDIT-24 |
| 同上 | `chartPredecessorChrome_hiddenWhenEndpointRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartPredecessorChrome_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartPredecessorChrome_hiddenWhenBubblesHidden` | EDIT-24 |
| 同上 | `chartPredecessorChrome_scrollXShiftsBoxLeftWithLink` | EDIT-24, NAV-01 |
| 同上 | `chartPredecessorChrome_boxAtLiteralPixelsWhenUiScale2` | EDIT-24, SET-01 |
| `regression/ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorChrome_minusCollapsesClearsExplanation`（`.chart-link-bubbles-overlay` の「吹き出しを畳む」1件・文字−。押下後0件・「吹き出しを展開」1件。`bubbles` 1件・本文「前後線吹き出し」・取り消し無効。説明帯は押下前あり押下後なし） | EDIT-24, VIEW-16 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartPredecessorChrome_pngIncludesBoxExcludesHandle` | EDIT-24, MCP-01 |
| 同上 | `chartConnectionChrome_hiddenWhenEndpointFilteredOut` | EDIT-24 |
| 同上 | `chartConnectionChrome_hiddenWhenEndpointRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartConnectionChrome_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `chartConnectionCollapsedPlus_keepsSelectionAndShowsNoTail` | EDIT-24 |
| 同上 | `chartPredecessorCollapsedPlus_keepsSelectionAndShowsNoTail` | EDIT-24 |
| 同上 | `chartConnectionChrome_hiddenWhenBubblesHidden` | EDIT-24 |
| 同上 | `chartConnectionChrome_scrollXShiftsBoxLeftWithArc` | EDIT-24, NAV-01 |
| 同上 | `chartConnectionChrome_boxAtLiteralPixelsWhenUiScale2` | EDIT-24, SET-01 |
| 同上 | `chartConnectionChrome_pngIncludesBoxExcludesHandle` | EDIT-24, MCP-01 |
| 同上 | `chartConnectionChrome_showsRetargetHandleAtLiteralPixels` | EDIT-24 |
| `regression/ChartLinkBubbles.chrome.test.tsx` | `chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels`（ドラッグ中の `.sidebar-bubble-retarget-candidate` が27件（棒12・線10に、見えている行5件の東辺中央を足した数）。円弧 `ratio` 0.5 の候補は `left` 183・`top` 97・幅8・高さ8） | EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `chartConnectionChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`（プレビュー `x1` `y1` が client 4,4 で 4・4、193,101 で 187・101。箱 `left` 199・`top` 71。半径外離しで文書1件「繋がり吹き出し」） | EDIT-24 |
| 同上 | `chartConnectionChrome_retargetPreview_dropOutsideKeepsExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartConnectionChrome_retargetPreview_omittedFromMcpPng` | EDIT-24, MCP-01 |
| 同上 | `chartConnectionChrome_retargetScalesHandleAtUiScale2` | EDIT-24, SET-01 |
| 同上 | `chartConnectionChrome_deleteEndpointRemovesBubbleOneUndo` | EDIT-24, EDIT-10 |
| 同上 | `chartPredecessorChrome_showsRetargetHandleWhenSelected` | EDIT-24 |
| 同上 | `chartPredecessorRetarget_stageRectsPresentBeforeRetargetStart`（非ゼロの帯・本体原点で付け替えを始め、client 44,84 へ動かしたあとプレビュー `x1` `y1` が 4・4） | EDIT-24 |
| 同上 | `chartConnectionRetarget_stageRectsPresentBeforeRetargetStart`（非ゼロの帯・本体原点で付け替えを始め、client 44,84 へ動かしたあとプレビュー `x1` `y1` が 4・4） | EDIT-24 |
| 同上 | `chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow` | EDIT-24 |
| 同上 | `chartConnectionRetarget_dropOnRowEastMidpointCommitsRow` | EDIT-24 |
| 同上 | `chartPredecessorChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`（プレビュー `x1` `y1` が client 4,4 で 4・4、行候補中心から 6px ずれた client へ動かしたあと、追従だけなら中心と異なるプレビュー座標になるが吸着後は候補の整数 `x1`/`y1`） | EDIT-24 |
| 同上 | `chartPredecessorRetarget_missKeepsExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartPredecessorBubble_retargetDropOnBubbleMidpointCommitsRatioHalf`（別吹き出し上辺中点へ離すと `target.kind` が `bubble`・`attach` が `{ side: top, ratio: 0.5 }`。離したあとも動かした箱の `style.left` と `style.top` は付け替え開始前と同じ） | EDIT-24 |
| 同上 | `chartConnectionBubble_retargetDropOnBubbleMidpointCommitsRatioHalf`（別吹き出し上辺中点へ離すと `target.kind` が `bubble`・`attach` が `{ side: top, ratio: 0.5 }`。離したあとも動かした箱の `style.left` と `style.top` は付け替え開始前と同じ） | EDIT-24 |
| 同上 | `chartPredecessorBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartConnectionBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | EDIT-24, VIEW-16 |
| 同上 | `chartPredecessorChrome_editPlanClearPredecessorsRemovesBubbleUndoRestores` | EDIT-24, EDIT-10, MCP-01 |
| `regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` | `addSpeechBubble_sidebarRow_scrolledSetsLiteralAttach`、`addSpeechBubble_chartBar_scrolledSetsLiteralAttach`、`addSpeechBubble_milestone_scrolledSetsLiteralAttach`、`addSpeechBubble_predecessor_scrolledSetsLiteralAttach`、`addSpeechBubble_brokenPredecessor_scrolledSetsLiteralAttach`、`addSpeechBubble_connection_scrolledSetsLiteralAttach`、`addSpeechBubble_expandedBubble_scrolledSetsLiteralAttach`、`addSpeechBubble_collapsedBubble_scrolledSetsLiteralAttach`、`addSpeechBubble_sidebarRow_scrolledPaintsTailOnTarget`、`addSpeechBubble_chartBar_scrolledPaintsTailOnTarget`、`addSpeechBubble_milestone_scrolledPaintsTailOnTarget`、`addSpeechBubble_predecessor_scrolledPaintsTailOnTarget`、`addSpeechBubble_brokenPredecessor_scrolledPaintsTailOnTarget`、`addSpeechBubble_connection_scrolledPaintsTailOnTarget`、`addSpeechBubble_expandedBubble_scrolledPaintsTailOnTarget`、`addSpeechBubble_collapsedBubble_scrolledPaintsTailOnTarget` | EDIT-24 |
| `AddSpeechBubbleTargets.dom.test.tsx` | `addSpeechBubble_sidebarRow_setsTargetAndOneUndo`、`addSpeechBubble_chartBar_setsTargetAndOneUndo`、`addSpeechBubble_milestone_setsTargetAndOneUndo`、`addSpeechBubble_predecessor_setsTargetAndOneUndo`、`addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo`、`addSpeechBubble_connection_setsTargetAndOneUndo`、`addSpeechBubble_expandedBubble_setsTargetAndOneUndo`、`addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` | EDIT-24 |
| `regression/AddSpeechBubbleTargets.dom.test.tsx` | `brokenPredecessorRetarget_showsSnapCandidatesAtLiteralPixels` | EDIT-24 |
| `chartBubbleRetarget.test.ts` | `chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels`（候補22件。棒12・線10） | EDIT-24 |
| 同上 | `chartRetargetCommit_movedBubbleBox_usesNewBoxForDxDy` | EDIT-24 |
| 同上 | `chartRetargetCommit_missingBubbleBox_returnsNull` | EDIT-24 |
| 同上 | `chartRetargetCommit_chartRow_addsBandOffsetWithoutRowArray` | EDIT-24 |
| 同上 | `chartRetargetCommit_sidebarRowGone_returnsNull` | EDIT-24 |
| 同上 | `chartRetargetHighlight_exactTie_prefersBubbleOverBarAndRowOverLink` | EDIT-24 |
| `bubbleSnapAnchor.test.ts` | `snapAnchorDistance_addsOffsetWithoutReadingTargetKind` | EDIT-24 |
| `bubbleSnapAnchor.test.ts` | `nearestSnapAnchor_picksClosestWithinRadius` | EDIT-24 |
| `bubbleSnapAnchor.test.ts` | `nearestSnapAnchor_returnsNullOutsideRadius` | EDIT-24 |
| `bubbleSnapAnchor.test.ts` | `isBubbleSnapAnchorUncommittable_trueForSelfAndCycle` | EDIT-24 |
| `chartBubbleViewport.test.ts` | `chartBubbleViewportX_viewportReturnsX` | EDIT-24 |
| `chartBubbleViewport.test.ts` | `chartBubbleViewportX_contentSubtractsScrollXOnce` | EDIT-24 |
| `chartBubbleViewport.test.ts` | `chartBubbleViewportX_distinguishesContentXFromViewportXAtConcreteScroll` | EDIT-24 |
| `chartBarBubbleLayout.test.ts` | `chartBarViewportRectForTask_contentVersusViewportBarXAtSameDisplayLeft` | EDIT-24 |
| `chartMilestoneBubbleLayout.test.ts` | `chartMilestoneDiamondRectInBand_centerXDistinguishesContentXFromViewportX` | EDIT-24 |
| `chartBubbleViewport.test.ts` | `chartBubbleSpanVisibleInViewport_trueWhenOverlapping` | EDIT-24 |
| `chartBubbleViewport.test.ts` | `chartBubbleSpanVisibleInViewport_falseWhenFullyOutside` | EDIT-24 |
| `dependencies.test.ts` | `returns polyline midpoint at ratio half` | EDIT-24 |
| `exportHtml.test.ts` | `buildScheduleHtml_chartPredecessorIncludesVisibleChild` | EDIT-24, EXPORT-01 |
| 同上 | `buildScheduleHtml_chartPredecessorOmitsHiddenChildAndHandle` | EDIT-24, EXPORT-01 |
| 同上 | `buildScheduleHtml_chartConnectionIncludesVisibleChild` | EDIT-24, EXPORT-01 |
| 同上 | `buildScheduleHtml_chartConnectionOmitsHiddenChildAndHandle` | EDIT-24, EXPORT-01 |
| `exportExcel.test.ts` | `buildExcelExportPayload_chartPredecessorOmitsHiddenChild` | EDIT-24, EXPORT-01 |
| 同上 | `buildExcelExportPayload_chartConnectionOmitsHiddenChild` | EDIT-24, EXPORT-01 |
| `mcpEditPlan.test.ts` | `parseMcpEditPlan_updateBubbleSetsConnectionPair` | EDIT-24, MCP-01 |
| 同上 | `parseMcpEditPlan_updateBubbleSetsPredecessorPeer` | EDIT-24, MCP-01 |
| 同上 | `parseMcpEditPlan_rejectsPredecessorWithoutPeer` | EDIT-24, MCP-01 |
| `screenContext.test.ts` | `selectedBubbles_reportsPredecessorPeer` | EDIT-24, MCP-01 |
| 同上 | `current_schedule_writesPredecessorPeer` | EDIT-24, MCP-01 |
| `mcpEditPlan.test.ts` | `parseMcpEditPlan_addBubbleAcceptsMilestoneTarget` | EDIT-24, MCP-01 |
| 同上 | `parseMcpEditPlan_updateBubbleSetsMilestoneAttach` | EDIT-24, MCP-01 |
| `screenContext.test.ts` | `selectedBubbles_reportsMilestoneTarget` | EDIT-24, MCP-01 |
| `speechBubbleValidate.test.ts` | `accepts milestone target when milestone exists` | EDIT-24 |
| 同上 | `rejects milestone target when milestone id is missing` | EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `retargetBubble_dropOnRowKeepsScreenPosition` | EDIT-24 |
| 同上 | `retargetBubble_dropElsewhereLeavesDocumentUnchanged` | EDIT-24 |
| 同上 | `retargetBubble_isOneUndoStep` | EDIT-10, EDIT-24 |
| 同上 | `retargetBubble_clearsExplanationWhenCommitSucceeds` | VIEW-16, EDIT-24 |
| 同上 | `retargetBubble_keepsExplanationBandDuringDrag` | VIEW-16, EDIT-24 |
| 同上 | `retargetBubble_dropOutsideRadiusKeepsExplanationBand` | VIEW-16, EDIT-24 |
| 同上 | `sidebarChildRetarget_showsFourBarCandidates` | EDIT-24 |
| 同上 | `sidebarChildRetarget_dropOnRightMidpointCommitsBar` | EDIT-10, EDIT-24 |
| 同上 | `sidebarRowRetarget_showsFourBarCandidates` | EDIT-24 |
| 同上 | `bubbleOnBubble_dropOnSelfReverts` | EDIT-24 |
| 同上 | `bubbleOnBubble_collapseParent_hidesChildDom_keepsTwoBubblesInDocument` | EDIT-24, NAV-04 |
| 同上 | `bubbleOnBubble_expandRestoresChildOffset` | EDIT-24, NAV-04 |
| 同上 | `bubbleOnBubble_expandKeepsDraggedChildOffset` | EDIT-24, NAV-04 |
| 同上 | `deleteBubble_withChildren_removesDescendantsWithoutDialog` | EDIT-10, EDIT-24 |
| 同上 | `deleteBubble_withChildren_undoRestoresAllInOneStep` | EDIT-10, EDIT-24 |
| `bubbleLayout.test.ts` | `bubbleOnBubble_childFollowsParent` | EDIT-24 |
| 同上 | `bubbleOnBubble_childHiddenWhenParentCollapsed` | EDIT-24, NAV-04 |
| 同上 | `bubbleOnBubble_childHiddenWhenParentRowFilteredOut` | EDIT-24, FILTER |
| 同上 | `bubbleOnBubble_childHiddenWhenParentRowCollapsed` | EDIT-24, NAV-04 |
| 同上 | `bubbleOnBubble_childDxDyFromParentAttachUnscaled` | EDIT-24, SET-01 |
| 同上 | `bubbleOnBubble_bubblesHiddenOmitsChildPaint` | EDIT-24 |
| `exportHtml.test.ts` | `buildScheduleHtml_bubbleOnBubbleChildVisibleInExport` | EXPORT-01, EDIT-24 |
| 同上 | `buildScheduleHtml_omitsChildBubbleWhenParentCollapsed` | EXPORT-01, EDIT-24 |
| 同上 | `buildScheduleHtml_darkBubbleBorderUsesSpeechBubbleBorder` | EXPORT-01, EDIT-24 |
| 同上 | `buildScheduleSvg_darkBubbleBorderUsesSpeechBubbleBorder` | EXPORT-01, EDIT-24 |
| `exportExcel.test.ts` | `buildExcelExportPayload_bubbleOnBubbleChildVisibleInExport` | EXPORT-01, EDIT-24 |
| 同上 | `buildExcelExportPayload_omitsChildBubbleWhenParentCollapsed` | EXPORT-01, EDIT-24 |
| 同上 | `buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder` | EXPORT-01, EDIT-24 |
| 同上 | `buildExcelExportPayload_darkSchemeThemeDefaultBubbleUsesLightFillAndText` | EXPORT-01, EDIT-24 |
| 同上 | `buildExcelExportPayload_darkSchemeKeepsStoredBubbleFillAndText` | EXPORT-01, EDIT-24 |
| `screenContext.test.ts` | `selectedBubbles_childBubbleTargetReportsBubbleKind` | MCP-01, EDIT-24 |
| 同上 | `visibleRowRetargetCandidates_omitsRowsHiddenByStickyIndexes` | EDIT-24 |
| 同上 | `visibleRowRetargetCandidates_omitsRowsOutsideViewport` | EDIT-24 |
| `explainOverlayLayout.test.ts` | `buildExplanationOverlayGeometry_omitsBubbleMarkWhenBubblesHidden` | VIEW-16, EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `shows the new bubble when addBubble arrives while bubbles are hidden` | EDIT-24 |
| `shortcuts.test.ts` | `does not step speech bubbles when visible count is zero including hidden bubbles` | EDIT-24, NAV-08 |
| `screenContext.test.ts` | `view_collapsedBubbles_listsCollapsedSpeechBubblesInDocumentOrder` | MCP-01, EDIT-24 |
| 同上 | `includes view.explanation.baseCollapsedBubbles when bubble override is active` | VIEW-16, MCP-01, EDIT-24 |
| `explainView.test.ts` | `parseExplainView_acceptsCollapsedBubbleIds` | VIEW-16, MCP-01 |
| 同上 | `parseExplainView_rejectsUnknownCollapsedBubbleId` | VIEW-16, MCP-01 |
| 同上 | `parseExplainView_omittedCollapsedBubbleIds_doesNotCarryOverride` | VIEW-16, MCP-01 |
| `headlessScheduleSession.explain.regression.test.ts` | `explain_view_collapsedBubbleIds_clearRemovesOverride` | VIEW-16, MCP-01 |
| 同上 | `explain_view_rejectsUnknownCollapsedBubbleId_withoutChangingState` | VIEW-16, MCP-01 |
| `hooks/appKeyboard.test.ts` | `toggleSpeechBubbleCollapse_usesCtrlAltLeft` | NAV-08, EDIT-24 |
| `explainOverlayLayout.test.ts` | `buildExplanationOverlayGeometry_bubbleMarkUsesCollapsedMarkerBox` | VIEW-16, EDIT-24 |
| 同上 | `keeps vertical scroll unchanged` | MCP-01 |
| 同上 | `accepts lineage with taskId and default includesConnections false` | MCP-01, FILTER-08 |
| 同上 | `omits includesConnections false when lineage has only taskId` | MCP-01, FILTER-08 |
| 同上 | `accepts lineage clear with taskId null` | MCP-01, FILTER-08 |
| 同上 | `rejects includesConnections true without a starting task` | MCP-01, FILTER-08 |
| 同上 | `rejects includesConnections true when clearing lineage` | MCP-01, FILTER-08 |
| 同上 | `rejects malformed lineage object` | MCP-01, FILTER-08 |
| 同上 | `rejects hiddenMilestoneIds when an entry is not a string` | MCP-01, FILTER-13 |
| 同上 | `accepts hiddenMilestoneIds as an empty array` | MCP-01, FILTER-13 |
| 同上 | `rejects unknown lineage task without mutating apply path` | MCP-01, FILTER-08 |
| 同上 | `accepts lineage clear without a document task` | MCP-01, FILTER-08 |
| `useScheduleFilters.explainBubbleCollapse.test.ts` | `duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet` | VIEW-16, EDIT-24 |
| 同上 | `duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet` | VIEW-16, EDIT-24 |
| 同上 | `keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet` | VIEW-16, EDIT-24, NAV-08 |
| 同上 | `withoutExplanation_togglePersonCollapsedSetOnly` | EDIT-24 |
| `useMcpActionExecutor.setView.test.ts` | `applySetView clears explanation for lineage but not for hiddenMilestoneIds` | MCP-01, VIEW-16, FILTER-08 |
| 同上 | `applySetView collapsedBubbleIds clears explanation then replaces person set` | MCP-01, VIEW-16, EDIT-24 |
| 同上 | `applySetView bubblesHidden clears explanation then sets flag` | MCP-01, VIEW-16, EDIT-24 |
| 同上 | `applySetView without collapsedBubbleIds during explanation does not clear` | MCP-01, VIEW-16 |
| 同上 | `applySetView rejects unknown lineage task without touching filters` | MCP-01, FILTER-08 |
| 同上 | `executeMcpActionTool_set_view passes parsed lineage with connections` | MCP-01, FILTER-08 |
| `useMcpScreenBridge.dom.test.tsx` | `listen の解決前に unmount すると、解決したときに受け口を外し、準備完了を知らせない`、`マウント中に listen が解決すると、準備完了を 1 回だけ知らせ、unmount で受け口を外す` | MCP-01 |
| `tauriCommandPermissions.test.ts` | `フロントが invoke する命令は、すべて src-tauri/permissions の commands.allow にある` | MCP-01 |
| `screenContext.test.ts` | `adds includesConnections to activeConditions only when connection lineage is on` | MCP-01, FILTER-08 |
| `mcpSetView.dom.test.tsx` | `set_view lineage through executor shows lineage chip and clears explanation` | MCP-01, FILTER-08, VIEW-16 |
| 同上 | `set_view lineage with includesConnections shows connection chip label` | MCP-01, FILTER-08 |
| 同上 | `set_view hiddenMilestoneIds shows mark hidden chip without clearing explanation` | MCP-01, FILTER-13 |
| 同上 | `set_view rejects unknown lineage task without changing status filter chip` | MCP-01, FILTER-08 |
| 同上 | `set_view hiddenMilestoneIds prunes unknown ids and keeps known hidden mark chip` | MCP-01, FILTER-13 |
| `reactKonvaDomMock.dom.test.tsx` | `forwards mouse enter click and double click handlers to the DOM` | — |
| 同上 | `does not forward pointer handlers when listening is false` | — |
| 同上 | `does not forward pointer handlers when an ancestor layer is not listening` | — |
| 同上 | `forwards drag start move and end from pointer events on a draggable node` | — |
| `scripts/capture-issue-475-set-view-ui-evidence.mjs` | UI evidence PNGs under `docs/evidence/issue-475/` (1440×900, `--s` 1.15, light/dark; toolbar/chips + chart-context with matched timeline header; baseline vs UI-equivalent after; not MCP) | MCP-01, FILTER-08, VIEW-16 |
| `excelExportColumns.test.ts` | `rejects excelColumns on html export` | MCP-01, EXPORT-05 |
| 同上 | `rejects string array excelColumns as invalid shape` | MCP-01, EXPORT-05 |
| 同上 | `merges sparse excelColumns patch onto saved preferences for one export` | MCP-01, EXPORT-05 |
| 同上 | `rejects unknown excelFieldColumns key before export` | MCP-01, EXPORT-05 |
| 同上 | `uses saved preferences when column options are omitted` | MCP-01, EXPORT-05 |
| 同上 | `resolveFileActionExportColumns does not write export overrides to localStorage` | MCP-01, EXPORT-05 |
| `mcpActionExecutor.file.test.ts` | `file_action export passes resolved boolean excelColumns to runExport` | MCP-01, EXPORT-05 |
| 同上 | `file_action html export rejects excelColumns without calling runExport` | MCP-01, EXPORT-05 |
| `explainView.test.ts` | `parseExplainView_acceptsTaskIdsAndCollapse`、`parseExplainView_rejectsEmptyTaskIds`、`parseExplainView_rejectsUnknownTaskId`、`parseExplainView_rejectsUnknownCollapseId`、`parseExplainView_rejectsTagsAndColorId`、`parseExplainView_rejectsClearWithOtherFields`、`parseExplainView_rejectsEmptyRequest`、`parseExplainView_clearWhenInactive`、`applyExplainView_clearsSelectionWhenTaskIdsChange`、`applyExplainView_keepsSelectionForCollapseOnly`、`composeDisplayedCollapse_usesOverrideOrUserSet`、`composeDisplayedRows_replaceKeepsTaskOutsideUserFilter`、`explanationRead_includesTaskIdsAndBaseCollapsed` | VIEW-16, MCP-01 |
| `screenContext.test.ts` | `includes view.explanation when explanation view is active`、`omits view.explanation when explanation is inactive`、`includes view.explanation milestoneGroupIds and milestoneIds` | VIEW-16, MCP-01 |
| `screenContext.test.ts` | `lists only milestones whose vertical guide line is on`、`uses an empty milestoneGuideLines array when every line is off`、`omits guide line ids that are not in the document`、`sets drawn false when the milestone is on but not in the band`、`puts milestoneGuideLines on the three read payloads and not on schedule diff` | MCP-01 |
| `mcpScreenBridgeSnap.test.ts` | `picks view fields required for read tools`（`milestoneGuideLineIds` と `milestoneGuideCenterYById`） | MCP-01 |
| `explainView.test.ts` | `parseExplainView_acceptsMilestoneGroupIds`、`parseExplainView_rejectsHiddenMilestoneGroup`、`parseExplainView_rejectsMilestoneNotInGroupFilter`、`parseExplainView_rejectsMilestoneOutsideFilteredGroup`、`resolveExplanationMilestoneBand_hidesEmptyGroupsWhenStarOnly` | VIEW-16, MCP-01 |
| `explainOverlayLayout.test.ts` | `buildExplanationOverlayGeometry_clipsTaskBarToDate`、`buildExplanationOverlayGeometry_keepsHoleRectWithCustomColor`、`buildExplanationOverlayGeometry_coloredHoleMatchesRenderer`（pxPerDay 8/40、rowHeight 26/32）、`layoutExplanationBalloon_headerStaysWithinHeaderTop`、`buildExplanationOverlayGeometry_placesMilestoneMarkBalloonInBand`、`milestoneMarkBalloon_staysInVisibleOverlayAndPointsFromBelow`、`milestoneMarkBalloon_visibleInMultiRowBand`、`layoutExplanationBalloon_prefersAboveWhenClear`、`layoutExplanationBalloon_avoidsUpperBarLabel`、`planExplanationOverlayScroll_dateOnlyAdjustsHorizontal`、`planExplanationOverlayScroll_firstMarkUsesTaskDate`、`explanationMarkVisibleInViewport_trueWhenScrolledIntoView`、`buildExplanationOverlayGeometry_bubbleMarkUsesDomFrameNotBodyHole`、`buildExplanationOverlayGeometry_bubbleMarkMatchesLayoutSidebarBubblePaint_atScale2` | VIEW-16, MCP-01 |
| `explainOverlay.test.ts` | `parseExplainOverlay_acceptsMarkColorHex`、`parseExplainOverlay_rejectsInvalidMarkColor`、`parseExplainOverlay_omitsColorWhenNotSet`、`buildMcpExplanationOverlay_returnsColorWhenSet`、`buildMcpExplanationOverlay_omitsColorWhenNotSet`、`parseExplainOverlay_acceptsBubbleIdMark`、`parseExplainOverlay_rejectsBubbleIdWithTaskId`、`parseExplainOverlay_rejectsUnknownBubbleId`、`parseExplainOverlay_rejectsHiddenBubbleRow`（ほか VIEW-16 関連） | VIEW-16, MCP-01 |
| `explainOverlayPatterns.test.ts` | `parseExplanationPatterns_acceptsValidPattern`、`parseExplanationPatterns_rejectsUnknownKey`、`parseExplanationPatterns_rejectsDocumentTaskId`、`parseExplanationPatterns_rejectsCrossPatternPredecessor`、`parseExplainOverlay_rejectsPatternsWhenHiding`、`parseExplainOverlay_rejectsInvalidPatternWithoutChangingState`、`buildMcpExplanationPatterns_marksTrialTasks`、`buildDisplayVisibleRowsWithExplanationTrials_insertsTrialRowAfterAnchorAndShiftsY`、`reorderPointerContentYForDocumentRows_subtractsTrialRowsAbovePointer`、`buildExplanationTrialBarLayouts_matchesTaskBarRectInBody`（pxPerDay 8/40、rowHeight 26/32）、`buildExplanationTrialBarLayouts_ignoresLiveAnchorsForDateChange`、`buildExplanationTrialBarLayouts_rendersSameTaskChangePerPattern`、`buildExplanationTrialBarLayouts_mergesUnanimousTaskChangeAcrossPatterns`、`trialMarkBarRect_matchesTaskBarRectInBody`、`parseExplainOverlay_hideRemovesPatternsFromNextShow`、`serializeScheduleDocument_omitsPatternsAndTrialTasks`、`buildExplanationTrialPredecessorArcs_drawsWhenBothAnchorsResolve`、`buildExplanationTrialPredecessorArcs_skipsWhenAnchorMissing`、`applyExplanationPatternToDocument_insertsTrialAfterAnchorAndAppliesChanges`、`applyExplanationPatternToDocument_appliesTaskAndMilestoneChangesTogether`、`applyExplanationPatternToDocument_rejectsUnknownMilestoneId`、`buildExplanationTrialMilestoneLayouts_matchesMilestoneDiamondRectInBand`、`buildExplanationTrialMilestoneLayouts_mergesUnanimousChangeAcrossPatterns`、`applyExplanationPatternToDocument_insertsTrialAfterAnchorInOutline`、`applyExplanationPatternToDocument_rejectsTrialIdCollision`、`applyExplanationPatternToDocument_rejectsMissingAfterTaskId`、`parseApplyExplanationPatternRequest_requiresPatternId` | VIEW-16, MCP-01 |
| `mcpActionExecutor.test.ts` | `executeMcpActionTool_applyExplanationPattern_rejectsWithoutOverlay`、`executeMcpActionTool_applyExplanationPattern_rejectsUnknownPatternId` | VIEW-16, MCP-01 |
| `mcpActionExecutor.file.test.ts` | `TC-MCP-425h: file_action save without a path returns 保存先がありません。` | MCP-01 |
| 同上 | `TC-MCP-425i: file_action save without overwrite or saveAs returns DISK_HASH_MISMATCH` | MCP-01 |
| 同上 | `TC-MCP-425e: catalog_action without save leaves the members file bytes` | MCP-01 |
| 同上 | `set_preferences on writes the auto update key and does not call check` | MCP-01, SET-06 |
| `explanationMarkColor.test.ts` | `parseExplanationMarkColor_normalizesRgbAndRrggbb`、`parseExplanationMarkColor_rejectsLeadingOrTrailingWhitespace`、`parseExplanationMarkColor_rejectsNonHex`、`explanationMarkRingDashStyle_askStaysDashedWithCustomColor`、`explanationMarkHaloStroke_picksContrastingHalo` | VIEW-16, MCP-01 |
| `mcpOperationGate.test.ts` | `rejects file busy even with discardInProgress` | MCP-01 |
| `mcpRegistration.test.ts` | `writes a Windows path as the mcp.json command` | MCP-01 |
| 同上 | `keeps spaces and quotes inside the JSON command string` | MCP-01 |
| 同上 | `keeps a macOS path with spaces as the command string` | MCP-01 |
| `diffStripVisibility.test.ts` | `treats no open file message as empty` | FILE-07 |
| 同上 | `shows close for empty results` | FILE-07 |
| 同上 | `shows body only`（`resolveStripAfterAutoLoad`） | FILE-07 |
| 同上 | `keeps strip when explicit empty is pinned` | FILE-07 |
| 同上 | `defers only body to body while focused` | FILE-07 |
| `scheduleDiff.test.ts` | `says there is no difference when the documents match` | FILE-07 |
| `scheduleDiff.test.ts` | `formatScheduleDiff fieldValues` の `shows changed field values in definition order when lexicographic order differs` | FILE-07 |
| 同上 | `omits unchanged field value keys from the change block` | FILE-07 |
| 同上 | `shows unknown keys after defined keys on change` | FILE-07 |
| 同上 | `shows field values on added task only when values exist` | FILE-07 |
| 同上 | `says no difference when only field values match` | FILE-07 |
| 同上 | `shows field value changes for outline tasks` | FILE-07 |
| `fieldValuesDiff.test.ts` | `orders changed keys by definition order, not lexicographic` | FILE-07 |
| 同上 | `omits unchanged keys from change lines` | FILE-07 |
| 同上 | `places unknown keys after defined keys in lexicographic order` | FILE-07 |
| 同上 | `uses missing label and JSON values` | FILE-07 |
| 同上 | `snapshot lines skip empty keys` | FILE-07 |
| 同上 | `treats matching fieldValues as equal` | FILE-07 |
| `screenContext.test.ts` | `field catalog in MCP payloads` | MCP-01 |
| 同上 | `color catalog in MCP payloads` | MCP-01 |
| 同上 | `maps catalog entries with light and dark bg only` | MCP-01 |
| 同上 | `returns empty colors on all three read payloads when unset` | MCP-01 |
| 同上 | `includes colorId on tasks when set in categories` | MCP-01 |
| 同上 | `includes colorId on outline tasks when set` | MCP-01 |
| 同上 | `includes unknown colorId on task when not in catalog` | MCP-01 |
| 同上 | `includes fields and fieldValues on selected_task` | MCP-01 |
| 同上 | `includes fields and fieldValues on selected_tasks` | MCP-01 |
| 同上 | `omits empty choices and empty default from field entries` | MCP-01 |
| 同上 | `current_schedule JSON shape` の `has no top-level fields property` | MCP-01 |
| `scheduleDiff.test.ts` | `shows todo list changes with markers` | EDIT-22, FILE-07 |
| `scheduleDiff.test.ts` | `formatScheduleDiff outline storage`（`shows todo list changes for outline tasks`、`omits todos when outline task todos match`、`shows full todos on added outline task`、`shows hierarchy definition changes`） | EDIT-22, FILE-07 |
| 同上 | `shows tag changes and distinguishes comma inside a tag from separate tags` | FILE-07 |
| 同上 | `shows calendar-day shifts for start and end` | FILE-07 |
| 同上 | `lists every field of an added task and skips sibling order` | FILE-07 |
| 同上 | `reports a deleted task and the predecessor dropped from the task that remains` | FILE-07 |
| 同上 | `treats the same name with a different id as a delete and an add` | FILE-07 |
| 同上 | `shows file-only edits as the difference from the current file to the screen` | FILE-07 |
| 同上 | `writes an order line only when the remaining ids are reordered` | FILE-07 |
| 同上 | `shows a task place change when it moves to another group` | FILE-07 |
| 同上 | `treats a group that moves to another category as a place change` | FILE-07 |
| 同上 | `treats a group rename as a name change and leaves tasks in place` | FILE-07 |
| 同上 | `treats a category rename as a name change` | FILE-07 |
| 同上 | `treats the same category name with a different id as a delete and an add` | FILE-07 |
| 同上 | `ignores predecessor order when the set is unchanged` | FILE-07 |
| 同上 | `shows a milestone date shift and a title change` | FILE-07 |
| 同上 | `shows a milestone confidence change after the date` | FILE-07 |
| 同上 | `writes milestone order and category order when the remaining items swap` | FILE-07 |
| 同上 | `writes a group order line when groups in a category swap` | FILE-07 |
| 同上 | `shows a cleared milestone link and the deleted milestone without an order line` | FILE-07 |
| 同上 | `does not write a milestone order line when a milestone is appended` | FILE-07 |
| 同上 | `writes a missing note as （なし）` | FILE-07 |
| 同上 | `shows task order when a new task is inserted before the end` | FILE-07 |
| 同上 | `omits task order for trailing append when existing order is unchanged` | FILE-07 |
| 同上 | `excludes trailing new tasks from the order line when reorder and append happen together` | FILE-07 |
| `baselineDiffs.test.ts` | `reports no changes when baseline, screen, and file match` | MCP-01 |
| 同上 | `classifies screen-only name change` | MCP-01 |
| 同上 | `classifies file-only fieldValues change` | MCP-01 |
| 同上 | `classifies conflicting fieldValues as 異なる` | MCP-01 |
| 同上 | `classifies file-only end date change` | MCP-01 |
| 同上 | `classifies screen name and file end on the same task as one 異なる line` | MCP-01 |
| 同上 | `classifies predecessor set differences as 異なる on the task` | MCP-01 |
| 同上 | `classifies screen delete and file change on the same id as 削除と変更` | MCP-01 |
| 同上 | `classifies trailing append in classification when diff body omits order` | MCP-01 |
| `baselineMerge.test.ts` | `merges screen name and file end on different tasks` | SYNC-01 |
| 同上 | `blocks same task with screen name and file end` | SYNC-01 |
| 同上 | `blocks different trailing appends on both sides` | SYNC-01 |
| 同上 | `merges screen-only task reorder` | SYNC-01 |
| 同上 | `returns sameOnly when both sides made the same end date change` | SYNC-01 |
| 同上 | `blocks screen delete and file change on the same id` | SYNC-01 |
| `baselineMergeDeferred.test.ts` | `restores the banner only when undo lands on the pre-merge document` | SYNC-01 |
| 同上 | `clears the banner only when redo lands on the post-merge document` | SYNC-01 |
| `baselineMergeReview.test.ts` | `puts screen name and file end in separate sections` | SYNC-01 |
| 同上 | `matches file-only name change by task id` | SYNC-01 |
| 同上 | `wraps add blocks in detail lines` | SYNC-01 |
| 同上 | `deduplicates plain location subheadings within a section` | SYNC-01 |
| 同上 | `lists same changes without field lines` | SYNC-01 |
| 同上 | `shows order preview when diff has order body` | SYNC-01 |
| 同上 | `strips uuid from visible text and localizes assignee and status` | SYNC-01 |
| `taskOrder.test.ts` | `stays pending until movement passes the threshold` | EDIT-15 |
| 同上 | `reorders when either axis passes the threshold` | EDIT-15, EDIT-16, EDIT-17 |
| 同上 | `ignores movement when reorder is not allowed` | EDIT-15 |
| 同上 | `moves a task within its group` | EDIT-15 |
| 同上 | `returns the same array when the index is unchanged` | EDIT-15 |
| 同上 | `places a task at the insert index from the original row positions` | EDIT-15 |
| 同上 | `returns rows when every sibling is visible` | EDIT-15 |
| 同上 | `returns null when a sibling is filtered out` | EDIT-15 |
| 同上 | `inserts before the first row` | EDIT-15 |
| 同上 | `inserts after the last row` | EDIT-15 |
| 同上 | `inserts between rows` | EDIT-15 |
| 同上 | `covers the full task row span` | EDIT-15 |
| 同上 | `places the marker at the preview gap` | EDIT-15 |
| 同上 | `finds the task index` | EDIT-15 |
| 同上 | `places a downward move at the index after the dragged task is removed` | EDIT-15 |
| 同上 | `inserts at the start of another group` | EDIT-15 |
| 同上 | `does not drop into a collapsed group` | EDIT-15 |
| `groupOrder.test.ts` | `moves a group and keeps its tasks` | EDIT-17 |
| 同上 | `returns the same array when the index is unchanged` | EDIT-17 |
| 同上 | `places a group at the insert index from the original spans` | EDIT-17 |
| 同上 | `returns spans when every sibling group is visible` | EDIT-17 |
| 同上 | `returns spans when a group is collapsed` | EDIT-17 |
| 同上 | `returns null when a sibling group is filtered out` | EDIT-17 |
| 同上 | `returns spans when a sibling group has no tasks` | EDIT-17 |
| 同上 | `returns null when the parent category is collapsed` | EDIT-17 |
| 同上 | `inserts before the first group` | EDIT-17 |
| 同上 | `inserts after the last group` | EDIT-17 |
| 同上 | `inserts between groups` | EDIT-17 |
| 同上 | `covers the groups in one category` | EDIT-17 |
| 同上 | `places the marker at the group boundary` | EDIT-17 |
| 同上 | `finds the group index in its category` | EDIT-17 |
| 同上 | `accepts another category when the name is free and a group remains` | EDIT-17 |
| 同上 | `rejects a category that already has the same group name` | EDIT-17 |
| 同上 | `rejects moving the last group out of its category` | EDIT-17 |
| `guideContent.test.ts` | `uses the four section titles in order` | NAV-08 |
| 同上 | `matches the first-run checklist order in the opening section` | NAV-08 |
| 同上 | `includes open, save, and diff in 開く・保存` | NAV-08 |
| 同上 | `keeps legacy detail under もう少し知りたいとき` | NAV-08 |
| 同上 | `hides desktop-only items on web` | NAV-08 |
| 同上 | `shows desktop-only items on desktop` | NAV-08 |
| 同上 | `avoids unexplained jargon and defines MCP` | NAV-08 |
| 同上 | `introduces the menu with 画面左上 only on first hamburger mention` | NAV-08 |
| `devFreshStart.test.ts` | `clears when Tauri reports fresh start even if Vite env is off` | NAV-09 |
| `firstRunLlmSteps.test.ts` | `uses the write-schedule skill name in the example prompt` | NAV-09 |
| `firstRunGuidance.test.ts` | `starts with hint not dismissed and save hint not completed` | NAV-09 |
| 同上 | `keeps the screenshot shim on the desktop path and the browser off it` | NAV-09 |
| 同上 | `hides the card, save hint, and empty-history note outside the desktop runtime` | NAV-09 |
| 同上 | `migrates legacy openFile flag to prepareSchedule` | NAV-09 |
| 同上 | `persists checklist items and dismisses when all complete` | NAV-09 |
| `anchorSample.test.ts` | `preserves one ahead and one behind lightning on varied open days` | NAV-09 |
| 同上 | `keeps template progress on the reference day` | NAV-09 |
| 同上 | `shifts milestones with tasks by the same offset` | NAV-09 |
| `categoryOrder.test.ts` | `moves a category and keeps its groups` | EDIT-16 |
| 同上 | `returns the same array when the index is unchanged` | EDIT-16 |
| 同上 | `places a category at the insert index from the original spans` | EDIT-16 |
| 同上 | `returns spans when every category is visible` | EDIT-16 |
| 同上 | `returns spans when a category is collapsed` | EDIT-16 |
| 同上 | `returns null when a category is filtered out` | EDIT-16 |
| 同上 | `returns spans when a category has only empty groups` | EDIT-16 |
| 同上 | `inserts before the first category` | EDIT-16 |
| 同上 | `inserts after the last category` | EDIT-16 |
| 同上 | `inserts between categories` | EDIT-16 |
| 同上 | `covers the full category stack` | EDIT-16 |
| 同上 | `places the marker at the category boundary` | EDIT-16 |
| 同上 | `finds the category index` | EDIT-16 |
| `droppedSchedulePaths.test.ts` | `accepts a single json path` | FILE-08, WIN-04 |
| 同上 | `accepts json extension case-insensitively` | FILE-08, WIN-04 |
| 同上 | `rejects two json files` | FILE-08, WIN-04 |
| 同上 | `rejects a non-json file` | FILE-08, WIN-04 |
| 同上 | `rejects json with an extra path` | FILE-08, WIN-04 |
| 同上 | `rejects a folder path only` | FILE-08, WIN-04 |
| 同上 | `noFiles when paths are empty or only blank strings` | FILE-08 |
| `droppedScheduleExternalDispatch.test.ts` | `returns busy before invalid selection` | FILE-08, WIN-04 |
| 同上 | `returns invalid for a folder path only` | FILE-08, WIN-04 |
| 同上 | `returns ignore when paths are empty` | FILE-08 |
| `scheduleWindowDrop.dom.test.tsx` | `scheduleDrop_textHasNoError` | FILE-08 |
| 同上 | `scheduleDrop_linkHasNoError` | FILE-08 |
| 同上 | `scheduleDrop_elementHasNoError` | FILE-08 |
| 同上 | `scheduleDrop_oneJsonStillOpens` | FILE-08 |
| 同上 | `scheduleDrop_twoFilesStillErrors` | FILE-08 |
| `droppedScheduleOpenRoute.test.ts` | `focuses the newest window that already has the same path` | WIN-04 |
| 同上 | `opens in the only pathless window` | WIN-04 |
| 同上 | `opens a new window when every window already has a path` | WIN-04 |
| 同上 | `opens in the sole pathless window among several` | WIN-04 |
| `droppedScheduleOpenGate.test.ts` | `returns busy when reordering` | FILE-08, WIN-04 |
| 同上 | `returns null when ready` | FILE-08, WIN-04 |
| `scheduleExternalReload.test.ts` | `returns invalid for broken JSON` | SYNC-01 |
| 同上 | `returns noop when canonical matches baseline` | SYNC-01, FILE-04 |
| 同上 | `returns confirm when dirty and content differs` | SYNC-01 |
| 同上 | `returns confirm when an edit dialog is open` | SYNC-01 |
| 同上 | `returns apply when clean and content differs` | SYNC-01 |
| `scheduleMigrate.test.ts` | `rejects v1 after date migration because v2 is no longer supported` | FILE-01 |
| 同上 | `rejects v2 documents` | FILE-01 |
| 同上 | `accepts assigneeId and confidence` | FILE-01 |
| 同上 | `reads a v3 task without confidence as committed and canonicalizes to v9` | FILE-01, FILE-04 |
| 同上 | `reads a milestone without confidence as committed and keeps one already set` | FILE-01, FILE-04 |
| 同上 | `rejects a milestone confidence that is not tentative or committed` | FILE-01 |
| 同上 | `keeps confidence already present on a v3 task` | FILE-01 |
| 同上 | `rejects a v4 task without confidence` | FILE-01 |
| 同上 | `assigns the same hierarchy ids each time a v4 document is opened` | FILE-01, FILE-04 |
| 同上 | `picks another hierarchy id when the name-derived id is already used` | FILE-01 |
| 同上 | `rejects a category id that duplicates a milestone id` | FILE-01 |
| 同上 | `rejects a group id that duplicates its category id` | FILE-01 |
| 同上 | `rejects a category id that duplicates a task id` | FILE-01 |
| `uuidV5.test.ts` | `matches the RFC 4122 DNS example` | FILE-01 |
| `scheduleTitleEdit.test.ts` | `treats blank-only input as blank` | EDIT-20 |
| 同上 | `treats trim-equal title as unchanged` | EDIT-20 |
| 同上 | `keeps internal spaces and reports changed title` | EDIT-20 |
| `ScheduleToolbarTitle.test.ts` | `keeps 階層編集 visible while title edit swaps label slot` | EDIT-20, EDIT-21 |
| `appChrome.test.ts` | `uses toolbar-fg for pencil on Raycast toolbar` | EDIT-20 |
| `commandPaletteCss.test.ts` | `maps input and item padding and gaps to --space-sm and --space-md` / `does not keep scaled 8px/10px literals on palette input and items` / `keeps frame chrome on design tokens and unmatched scaled padding` | — |
| `filterDiffStripCss.test.ts` | `maps filter panel grid and field gaps to space tokens` / `maps diff strip header, actions, and list spacing to space tokens` / `uses radius-pill on filter chips without retokenizing bar spacing` / `keeps detail panel left-facing shadow unchanged` / `matches design token literals from uiTokens.ts` | — |
| `DateInput.test.tsx` | `leaves the text input without ui-field when inputClassName is omitted` / `applies inputClassName to the text input only` / `still commits a typed ISO date on blur` | — |
| `detailPanelUiField.dom.test.tsx` | `puts ui-field on detail text fields and keeps the progress range without ui-field` / `uses ui-field on todo text but not on progress range or status checkbox when todos are active` / `persists a status edit from the detail panel` / `enables bulk apply after a status change` | — |
| `explanationTrialTokens.test.ts` | `keeps trial dash at 6,4 and stroke width 2 aligned with CSS focus width` / `requires connectionArcHaloColor on ExplanationTrialBarsLayer (no f8fafc default)` / `passes chart.connectionArcHalo from TimelineChartBodyStage into body layers` | VIEW-16, MCP-01 |
| `HierarchyLevelsDialog.test.ts` | `commits draft via footer 適用, not a second 閉じる` | EDIT-21 |
| `DialogCloseButton.test.ts` | `exposes dismiss label and Esc tooltip` | NAV-07 |
| `history.test.ts` | `undo restores a title change in one step` | EDIT-10, EDIT-20 |
| `recentFiles.test.ts` | `appendRecentFile` など、スケジュールと設定ファイルの二系統 | FILE-09 |
| `recentFilesMenu.test.ts` | 見出し付きの二グループとコマンドパレットの接頭辞 | FILE-09 |
| `workspaceLoad.test.ts` | 設定ファイル束縛の表示ラベル | FILE-10, SET-02 |
| `workspacePath.test.ts` | 相対パスの受理と拒否 | FILE-10 |
| `workspaceJson.test.ts` | 開き分けと検証、末尾区切りの拒否 | FILE-10 |
| `workspace::export_tests`（Rust） | 空でないフォルダの拒否、シンボリックリンク、部分書き出し後の文言、拡張ファイル名の重複回避 | FILE-11 |
| `workspacePath.test.ts` | `relativePathBetweenFiles stays in the same folder` | FILE-12 |
| 同上 | `relativePathBetweenFiles uses parent segments` | FILE-12 |
| 同上 | `relativePathBetweenFiles returns null across Windows drives` | FILE-12 |
| 同上 | `relativePathBetweenFiles returns null across UNC shares` | FILE-12 |
| 同上 | `relativePathBetweenFiles ignores drive-letter case` | FILE-12 |
| 同上 | `relativePathBetweenFiles keeps case on a case-sensitive path` | FILE-12 |
| 同上 | `relativePathBetweenFiles round-trips through resolveWorkspaceRelativePath` | FILE-12 |
| 同上 | `workspaceSaveDefaultSuggestedName falls back when not bound` | FILE-12 |
| 同上 | `workspaceSaveDefaultSuggestedName reuses the bound workspace file name` | FILE-12 |
| 同上 | `workspaceSaveDefaultDirectory prefers the bound workspace parent` | FILE-12 |
| 同上 | `workspaceSaveDefaultDirectory uses the open schedule parent when unbound` | FILE-12 |
| `collectWorkspaceSaveSlots.test.ts` | `returns omit slots in the browser without a workspace binding` | FILE-12 |
| 同上 | `maps a bound window to on-disk catalog paths` | FILE-12 |
| 同上 | `marks unreadable catalogs when the binding failed to load` | FILE-12 |
| 同上 | `reads app-data catalogs in Tauri without a binding` | FILE-12 |
| `workspaceSaveAppData.test.ts` | `forwards the save dialog arguments to Tauri` | FILE-12 |
| 同上 | `writes the workspace document and catalog copies through Tauri` | FILE-12 |
| `workspaceSave.test.ts` | `omits unset catalogs and keeps schema key order` | FILE-12 |
| 同上 | `writes workspace JSON keys in schema order` | FILE-12 |
| 同上 | `copies app-data catalogs to fixed sibling names` | FILE-12 |
| 同上 | `points at files the bound window already uses and does not copy` | FILE-12 |
| 同上 | `refuses a sample schedule before any file list is built` | FILE-12 |
| 同上 | `refuses a dirty schedule before any file list is built` | FILE-12 |
| 同上 | `refuses a catalog draft before any file list is built` | FILE-12 |
| 同上 | `names catalog roles on drive mismatch` | FILE-12 |
| 同上 | `lists fixed sibling catalog file names` | FILE-12 |
| 同上 | `siblingAbsolutePathForWorkspace places copies beside the workspace file` | FILE-12 |
| 同上 | `refuses an unreadable catalog before planning copies` | FILE-12 |
| 同上 | `refuses a members file on another drive` | FILE-12 |
| 同上 | `refuses a different drive and names the role` | FILE-12 |
| 同上 | `refuses a schedule target` | FILE-12 |
| 同上 | `refuses a sibling whose bytes differ and names the file` | FILE-12 |
| 同上 | `reuses a sibling whose bytes match` | FILE-12 |
| 同上 | `refuses when the workspace name collides with a sibling copy` | FILE-12 |
| 同上 | `refuses when a field-extension copy name matches the workspace file` | FILE-12 |
| 同上 | `refuses when a catalog copy targets the open schedule path` | FILE-12 |
| 同上 | `refuses when the workspace target cannot be read` | FILE-12 |
| 同上 | `refuses when a sibling cannot be read` | FILE-12 |
| `browserDesktopChrome.dom.test.tsx` | `omits 設定ファイルを保存 from the browser menu and palette` | FILE-12 |
| 同上 | `shows 設定ファイルを保存 after 別名保存 on the desktop menu` | FILE-12 |
| 同上 | `disables 設定ファイルを保存 while file actions are locked` | FILE-12 |
| `mcpActionExecutor.file.test.ts` | `TC-MCP-425j: file_action saveWorkspace without a path writes nothing` | MCP-01, FILE-12 |
| 同上 | `TC-MCP-425k: file_action saveWorkspace while the schedule is dirty writes nothing` | MCP-01, FILE-12 |
| 同上 | `TC-MCP-425l: file_action saveWorkspace with a relative path writes nothing` | MCP-01, FILE-12 |
| `file_dialog_filters.rs` | `workspace_save_filters_are_json_only` | FILE-12 |
| `workspace.rs` | `save_workspace_at_path_refuses_the_open_schedule_path` | FILE-12 |
| 同上 | `save_workspace_at_path_refuses_a_schedule_json_target` | FILE-12 |
| 同上 | `save_workspace_at_path_refuses_a_symlink_parent` | FILE-12 |
| 同上 | `save_workspace_at_path_refuses_copy_on_schedule_path` | FILE-12 |
| 同上 | `save_workspace_at_path_preflight_symlink_skips_all_writes` | FILE-12 |
| 同上 | `save_workspace_at_path_leaves_a_broken_symlink_in_place` | FILE-12 |
| 同上 | `save_workspace_at_path_keeps_written_copies_when_a_later_write_fails` | FILE-12 |
| `droppedScheduleOpenRoute.test.ts` | `routeExternalWorkspaceDrop` | FILE-10, WIN-04 |
| `commandPalette.test.ts` | `inserts recent files after open on desktop` など | FILE-09, NAV-07 |
| `recent_files.rs` | `writes_only_when_expected_matches` など | FILE-09 |
| `commandPalette.test.ts` | `includes edit title command` | NAV-07, EDIT-20 |
| `hierarchyRename.test.ts` | `trims the name and keeps the id` | EDIT-13 |
| 同上 | `keeps the original name when the input is blank` | EDIT-13 |
| 同上 | `rejects a duplicate category name` | EDIT-13 |
| 同上 | `rejects a duplicate name in the same category` | EDIT-13 |
| 同上 | `allows the same group name in another category` | EDIT-13 |
| 同上 | `keeps the original name when the input is blank` | EDIT-13 |
| `baselineDiffsOutline.test.ts` | `classifies file-only task end on outline storage`、`merges file-only task change into outline document`、`blocks when screen adds a level and file changes a task`、`classifies same key with number on screen and string on file as 異なる` | SYNC-01, EDIT-21 |
| 同上 | `classifies screen-only todos with diff body`、`classifies conflicting todos as 異なる and blocks merge`、`classifies matching todo changes as 同じ` | EDIT-22, FILE-07, SYNC-01, MCP-01 |
| `baselineMergeReview.test.ts` | `buildBaselineMergeReview outline storage`（`shows todo fields for screen-only outline change`、`shows conflicting todo values in screen and file sections`） | EDIT-22, SYNC-01 |
| `hierarchyLevelEdit.test.ts` | `keepsLegacyShapeWhenDefinitionUnchanged`、`acceptsAlignedIncomingWhenLevelCountDiffers`、`rejectsLegacyIncomingWhenScreenIsNotThreeLevels`、`rejectsMisalignedIncomingWhenLevelCountDiffers` | EDIT-21, FILE-02, MCP-01 |
| 同上 | `renamesWithoutMovingRows` | EDIT-21 |
| 同上 | `refusesSaveWhenCountMismatches` | EDIT-21, FILE-02 |
| 同上 | `prefixesLevelsOnce` | MCP-01 |
| 同上 | `rejectsReplaceWhenDepthDiffers` | MCP-01 |
| `hierarchy.test.ts` | `keeps keys unchanged when saving without levels` など | FILE-04, VIEW-03 |
| 同上 | `writes outline when levels are omitted` | FILE-04, MCP-01 |
| 同上 | `rejects levels with categories storage`、`addTopLevelMenuLabel` | EDIT-18 |
| `hierarchyCrud.test.ts` | `appendLegacyHeadingFromToolbar` | EDIT-18 |
| `outlineCrud.test.ts` | `appendOutlineHeadingAtLevel three and four levels` | EDIT-18 |
| `hierarchyGuide.test.ts` | 5段タスクの線の本数、折りたたみ、絞り込み後の親線、ドラッグ塊の深さ0 | VIEW-01 |
| 同上 | `validates the five-level sample schedule file` | FILE-04 |
| `hierarchyCrud.test.ts` | `inserts a category with an empty default group` | EDIT-18 |
| 同上 | `rejects a blank category name` | EDIT-18 |
| 同上 | `rejects duplicate category names on add` | EDIT-18 |
| 同上 | `deletes only when allowed` | EDIT-19 |
| 同上 | `moves a task to another group by id` | EDIT-15 |
| 同上 | `moves a group to another category when names do not clash` | EDIT-17 |
| 同上 | `returns the same array when the target category has the same group name` | EDIT-17 |
| 同上 | `shows a cross-category group move as a location change in diff` | FILE-07, EDIT-17 |
| 同上 | `refuses to empty the source category of groups` | EDIT-17 |
| 同上 | `shows cross-group task move as location change in diff` | FILE-07, EDIT-15 |
| 同上 | `rejects a duplicate group name` | EDIT-18 |
| 同上 | `appends at category end` | EDIT-18 |
| `scheduleRecovery.test.ts` | `accepts a valid draft` | SYNC-03 |
| 同上 | `rejects invalid document JSON` | SYNC-03 |
| 同上 | `returns the parent and skips a bare filename` | SYNC-03 |
| 同上 | `returns none when nothing was open` | SYNC-03 |
| 同上 | `opens the saved file when there is no draft` | SYNC-03 |
| 同上 | `opens a saved file when only formatting differs` | SYNC-03, FILE-04 |
| 同上 | `restores when disk matches baseline` | SYNC-03 |
| 同上 | `returns conflict when disk differs from baseline` | SYNC-03 |
| 同上 | `returns invalidDraft for broken draft wrapper` | SYNC-03 |
| 同上 | `returns missingWithEdits when the file is gone and a draft exists` | SYNC-03 |
| 同上 | `returns missingNotice when the saved file is gone` | SYNC-03 |
| 同上 | `uses the draft path when no last path was stored` | SYNC-03 |
| 同上 | `ignores a draft for a different path and opens the remembered file` | SYNC-03 |
| 同上 | `restores when disk formatting differs but canonical matches` | SYNC-03, FILE-04 |
| 同上 | `returns invalidDisk when the file fails validation` | SYNC-03 |
| `scheduleFilterPersistence.test.ts` | `accepts a valid file` など | SYNC-03 |
| `serialize.test.ts` | `omits empty note` | EDIT-06 |
| 同上 | `writes confidence after progress` | FILE-02 |
| 同上 | `writes milestone confidence after date` | FILE-02 |
| 同上 | `includes trimmed note` | EDIT-06 |
| `appKeyboard.test.ts` | `clears link mode on Escape and leaves a menu to close itself` | EDIT-12, EDIT-23 |
| 同上 | `starts connection link mode from Ctrl+Alt+L` | EDIT-23 |
| 同上 | `opens add, milestone, duplicate, and reorders within a group` | EDIT-07, EDIT-08, EDIT-14, EDIT-15 |
| 同上 | `suppresses workflow shortcuts during a dialog or link mode outside fields` | EDIT-07, EDIT-08, EDIT-14, EDIT-15 |
| 同上 | `edits a selected bubble with F2 and Enter instead of the task` | EDIT-24 |
| 同上 | `edits a hovered-only bubble with Enter instead of focusing the task name` | EDIT-24 |
| 同上 | `steps speech bubbles with Ctrl+Alt+arrow keys` | EDIT-24 |
| `shortcuts.test.ts` | `matches add, milestone, duplicate, and reorder keys` | EDIT-07, EDIT-08, EDIT-14, EDIT-15 |
| 同上 | `maps Ctrl+Alt+L for chart connection link unless a field or dialog has focus` | EDIT-23 |
| 同上 | `renames with F2 for a single selection without a bubble selected` | EDIT-24 |
| 同上 | `steps speech bubbles with Ctrl+Alt+Up and Down` | EDIT-24 |
| 同上 | `lists speech bubble edit and step shortcuts under 編集` | EDIT-24 |
| `commandPalette.test.ts` | `includes add connection command with shortcut hint via shortcuts module` | EDIT-23, NAV-07 |
| 同上 | `disables add and duplicate commands in link mode without selection` | NAV-07 |
| 同上 | `deletes the hovered link before the selected task` | EDIT-09, EDIT-12 |
| 同上 | `drops file shortcuts while a file operation is busy and keeps find` | FILE-02, NAV-05 |
| 同上 | `ignores undo and redo in a dialog or text field` | EDIT-10 |
| 同上 | `opens the note for the selected task and swallows a no-op` | EDIT-06 |
| 同上 | `steps display scale from a dialog, a field, or a repeat` | SET-01 |
| 同上 | `enables speech bubble commands from task row and bubble selection` | EDIT-24 |
| 同上 | `disables speech bubble add in link mode and enables edit when a bubble is selected` | EDIT-24 |
| `saveFlight.test.ts` | `rejects a second save until the first releases the flight` | FILE-02, SYNC-02 |
| 同上 | `does not start a save while the file operation is busy` | FILE-02 |
| `recoveryApply.test.ts` | `accepts before checking the generation again and skips the screen update` | SYNC-03 |
| 同上 | `does not accept once the generation has already moved on` | SYNC-03 |
| `pollGate.test.ts` | `does not read or apply while a file operation is busy or paused` | SYNC-01 |
| 同上 | `prompts for a missing file on the fifth consecutive read failure` | SYNC-01 |
| `App.dom.test.tsx` | `TC-HIER-06c: hierarchy draft blocks immediate reload and stays out of the document` | HIER-06, SYNC-01, EDIT-21 |
| `App.dom.test.tsx` | `TC-HIER-06c: external change while the hierarchy dialog is open still asks after close` | HIER-06, SYNC-01, EDIT-21 |
| `scheduleExternalReload.test.ts` | `keeps a confirmation after an edit dialog saw the change` / `applies when no edit dialog saw the change and no confirmation is open` | SYNC-01, EDIT-21 |
| `App.dom.test.tsx` | `TC-SET-08m: hides 項目を編集 when workspace statuses are absent` / `…cannot be read` | SET-08, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-10l: shows the pinned extension and 編集用の拡張を作る without 項目を編集` | SET-10, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-02d: workspace member rename changes the row label and leaves the app catalog` | SET-02, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-09c: 色の一覧を作る opens the editor after the workspace reload` | SET-09, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-10m: create editable extension updates the settings buttons and leaves app catalogs unchanged` | SET-10, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-10n: refuses a pinned plugin id and writes only the editable path` | SET-10, FILE-10 |
| `App.dom.test.tsx` | `TC-SET-10o: cancel keeps the editable extension and confirm removes it from settings` | SET-10, FILE-10 |
| `App.flows.dom.test.tsx` | `TC-SET-11: bubble border width offers 細い 標準 太い and 標準 is selected` | SET-01 |
| `App.flows.dom.test.tsx` | `TC-SET-11h: bubble border width thick survives reopen from open-windows state` | SET-01, EDIT-24 |
| `App.flows.dom.test.tsx` | `TC-SET-11i: standard border stays 1px and 1.5 at display scale 2 and thick becomes 5px` | SET-01, EDIT-24 |
| `Sidebar.bubbles.dom.test.tsx` | `TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5` | SET-01, EDIT-24 |
| `regression/Sidebar.bubbles.dom.test.tsx` | `TC-SET-11g: collapsed plus and retarget candidate dots keep 1px borders when the bubble border is thick` | SET-01, EDIT-24 |
| `ChartBarBubbles.chrome.test.tsx` | `TC-SET-11c: bar bubble thick border matches the tail and the default stays 1px and 1.5` | SET-01, EDIT-24 |
| `ChartMilestoneBubbles.chrome.test.tsx` | `TC-SET-11d: milestone bubble thick border matches the tail and the default stays 1px and 1.5` | SET-01, EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `TC-SET-11e: connection bubble thick border matches the tail and the default stays 1px and 1.5` | SET-01, EDIT-24 |
| `ChartLinkBubbles.chrome.test.tsx` | `TC-SET-11f: predecessor bubble thick border matches the tail and the default stays 1px and 1.5` | SET-01, EDIT-24 |
| `App.dom.test.tsx` | `TC-FILE-07: copy from the diff strip writes the diff text` / `TC-FILE-07g: keep local then 未保存 opens the diff against the file` / `TC-FILE-07g: explicit 未保存 shows the fresh diff while the list is focused` / `TC-FILE-07g: auto diff keeps the prior body while focused and applies after blur` / `TC-FILE-07g: explicit 未保存 replaces a queued auto diff while focused and keeps it after blur` / `TC-FILE-07g: explicit reload with the same body clears a queued auto diff on blur` | FILE-07, SYNC-01 |
| `diffStripVisibility.test.ts` | `defers auto body to body while focused` / `does not defer explicit body update while focused` | FILE-07 |
| `App.flows.dom.test.tsx` | `runs 保存 from the command palette after an edit` / `opens JSON, shortcuts, and guide from the command palette` / `cancels タスク追加 without changing the row count` / `deletes a task after confirm and restores it with undo` / `shows bulk edit then one selection discards the bulk panel` / `stores compact row density and applies 26px task row height` / `opens the shortcuts dialog from the status bar` / `keeps the schedule date while redo is pressed with settings open` / `applies hierarchy rename and saves serialized outline keys` / `writes a tag edit into saved JSON from the detail panel` / `shows no-update UI when the updater returns null` / `opens the diff column from the command palette after an edit` / `toggles the filter panel from the toolbar` / `undoes an edit from the command palette` / `shows lineage for the selected task` / `switches the timeline tier from the toolbar` / `adds a milestone from the split add menu` / `duplicates the selected task from the command palette` / `increases display scale from settings` / `opens the HTML export dialog from the menu` / `opens JSON from the file menu` / `focuses the detail name field from the edit palette command` / `steps display scale in from the keyboard shortcut` / `adds a TODO line and persists it on save` / `opens the task note from the command palette` / `enters link mode from the command palette` / `steps display scale out from the keyboard shortcut` / `runs redo from the command palette after an edit` / `opens the add-connection dialog from the detail panel` / `filters tasks by a tag from the filter panel` / `stores dark color scheme from settings` / `opens the hierarchy dialog from the toolbar` / `warns in the toast when export workspace skips unselected catalogs` | FILE-02, FILE-06, EDIT-06, EDIT-09, EDIT-10, EDIT-21, EDIT-23, FILTER-01, HIER-01, NAV-02, SET-01, SET-06, VIEW-03, EXPORT-01, CMD-01, VIEW-04 |
| `appUpdateUi.test.ts` | `strips a leading v from unknown version labels` / `is true while checking or offering an update` | VIEW-04 |
| `assigneeDisplay.test.ts` | `is true when any id is missing from the catalog` | EDIT-04 |
| `externalReloadFlow.dom.test.tsx` | `TC-SYNC-01: applies a clean disk change after one poll interval` | SYNC-01 |
| 同上 | `TC-SYNC-01b: opens confirm when the screen is dirty and disk differs` / `TC-SYNC-01b: keep local edits and show the deferred reload banner` | SYNC-01 |
| 同上 | `TC-SYNC-01e: lists screen and file sections in the merge review` / `TC-SYNC-01e2: merges screen and file edits and becomes dirty` | SYNC-01 |
| 同上 | `TC-SYNC-01f: blocks merge when the same task conflicts` / `TC-SYNC-01g: restoring the deferred banner on undo after merge` / `TC-SYNC-01h: does not restore the deferred banner after another edit and undo` / `TC-SYNC-01i: clears the deferred banner on redo after undo` / `TC-SYNC-01j: does not restore the deferred banner after save and undo` | SYNC-01 |
| 同上 | `TC-SYNC-01d: prompts to open a missing file after five failed polls` | SYNC-01 |
| 同上 | `TC-SET-02e: closes the member catalog editor on reload without writing the draft` | SET-02, SYNC-01 |
| 同上 | `TC-SET-09d: closes the color catalog editor on reload without writing the draft` | SET-09, SYNC-01 |
| 同上 | `TC-SET-10f: closes the field extension editor on reload without saving` | SET-10, SYNC-01 |
| `fileSaveFlow.dom.test.tsx` | `saves the open path without a dialog and the design end becomes 2026-04-10` / `canceling save leaves the baseline and writes nothing` / `save as then save writes the second change to the new path` / `the save shortcut handler calls save(false) and a dialog blocks it` / `TC-FILE-02c: the save shortcut saves through useAppKeyboard when no dialog is open` | FILE-02, FILE-03 |
| 同上 | `discard on close deletes the recovery file` / `dirty path window close prompts; cancel keeps the window and its draft` / `dirty path discard on close deletes only this label draft` / `quit with dirty path writes recovery without a discard prompt` / `update install with dirty path writes recovery without a discard prompt` / `clean path window closes without a discard prompt` / `quit cancel keeps the sample path and does not clear the other window hook` | FILE-05 |
| `scheduleWindowCloseIntent.test.ts` | `isQuitEquivalentWindowClose` / `shouldPromptDiscardBeforeWindowClose` | FILE-05 |
| `window_session.rs` | `sweep_keeps_draft_for_labels_still_in_open_windows`（孤児控えは行を足して残す） / `legacy_flat_draft_without_a_row_is_reattached` / `unreadable_label_draft_without_a_row_is_left_on_disk` / `orphan_draft_whose_label_is_another_paths_row_is_renamed` / `deliberate_destroy_keeps_the_row_when_a_draft_exists` / `next_label_skips_a_label_that_still_has_a_draft_file` / `quit_equivalent_close_matches_quitting_and_update_paths` | FILE-05, SYNC-03 |
| 同上 | `pending quit close writes recovery without a discard prompt` / `after quit is cancelled a dirty path close prompts again` | FILE-05 |
| 同上 | `a filter change leaves saveStatusLabel off 未保存` / `setTaskEnd makes saveStatusLabel 未保存` / `schemaVersion 6 opens clean and save writes schemaVersion 9 without tags` | FILE-01, FILE-04 |
| 同上 | `JsonDialog shows the edited task name and save is not invoked` | FILE-06 |
| 同上 | `applyOpenedFile bumps the timeline path epoch and zeros scroll only when the path changes` / `useTimelineView path carry` | FILE-01 |
| 同上 | `a level count mismatch reports 保存できません through performSave` / `the saved file contains 回帰の指示 and the example file does not` / `an unapplied name 回帰の下書き is absent from the file` | EDIT-21, FILE-02 |
| 同上 | `opening a file makes resolveStripAfterAutoLoad hide the empty strip` / `the status bar opens the diff from the real file bytes` / `a broken file on disk yields the read error and no diff rows` | FILE-07 |
| 同上 | `opening another file clears undo` | EDIT-10 |
| 同上 | `workspace open and direct parse show the same level names from levels-3` | VIEW-03, FILE-01 |
| 同上 | `a missing recent path keeps the screen and the history order` / `cancel during unsaved does not move the recent entry` / `clear history leaves the open schedule and the recovery file` / `a corrupt recent file yields an empty list and no notice` / `opening from history resets filters and fit` | FILE-09 |
| `startupRecoveryFlow.dom.test.tsx` | `TC-SYNC-03d: opens the saved file when there is no draft` / `TC-SYNC-03: restores unsaved start date for RG-S4-6` / `TC-SYNC-03: restores unsaved edits when the disk matches baseline for RG-S4-5` | SYNC-03 |
| 同上 | `TC-SYNC-03b: asks whether to open disk or restore when disk differs` / `TC-SYNC-03b: opens the latest file without a dialog when choosing disk` | SYNC-03 |
| 同上 | `TC-SYNC-03e: shows a missing notice without a draft and keeps the sample` / `TC-SYNC-03c: restores edits when the file is missing` | SYNC-03 |
| 同上 | `TC-SYNC-03f: blocks date moves until startup recovery settles` / `TC-SYNC-03g: applies an external update after startup and then allows moves` / `TC-SYNC-03h: restores saved filters on startup` | SYNC-03 |
| `useAppAutoUpdate.flow.test.tsx` | `TC-SET-06d: does not check for updates until the backend asks` / `TC-SET-06e: shows an offer after startup when a same-major update exists` / `TC-SET-06k: ignores a newer major on automatic check` | SET-06 |
| 同上 | `TC-SET-06m: manual check with no update shows the latest message` / `TC-SET-06m2: manual check with an update shows the same offer as startup` / `TC-SET-06m3: manual check shows a failure message when check throws` | SET-06 |
| 同上 | `TC-SET-06m4: manual check treats missing platform as latest on non-Windows` / `TC-SET-06t: manual check redirects Windows stable users to the Store message` | SET-06 |
| 同上 | `TC-SET-06n: hides the corner notice in settings until the updates section is open` / `TC-SET-06c: syncs update UI from other windows through application-update-ui-sync` | SET-06 |
| 同上 | `TC-SET-07: shows the version on display, members, and updates in settings` | SET-07 |
| `scheduleViewPrune.test.ts` | `prunes selection when task is gone` / `keeps selection and lineage when task remains` / `clears invalid lineage and signals connection flag reset` | — |
| `scheduleLineageToggle.test.ts` | `turns off connection-inclusive lineage first` / `clears lineage when active without connections` / `starts lineage from primary selection when inactive` | — |
| `scheduleExplainSession.test.ts` | `clears when explanation view is active` / `clears when translucent overlay is active` / `does not clear when overlay is inactive` | — |
| `scheduleFilterViewApply.test.ts` | `applies persisted category and group collapse keys` / `keeps hierarchy collapse keys from previous set` | — |
| `shortcuts.test.ts` | `maps save, save as, open, and find` | FILE-01, FILE-02, FILE-03, NAV-05 |
| 同上 | `keeps file shortcuts while typing and drops them in a dialog` | FILE-02 |
| 同上 | `maps Enter and Delete only when edit keys are free` | EDIT-04, EDIT-09 |
| 同上 | `maps command L for drawing a link unless a field or dialog has focus` | EDIT-12 |
| 同上 | `maps command N for the selected task note unless a field or dialog has focus` | EDIT-06 |
| 同上 | `uses the command key for the note hint` | EDIT-06 |
| 同上 | `uses the command key on mac and ctrl elsewhere` | EDIT-12 |
| 同上 | `blocks fields but not buttons` | EDIT-12 |
| 同上 | `ignores undo, zoom-like modifiers, and alt combinations` | EDIT-10 |
| 同上 | `scrolls one row with ctrl or meta and an arrow` | NAV-01 |
| 同上 | `scrolls while an edit key target is focused` | NAV-01 |
| 同上 | `does not scroll for a bare arrow, shift, alt, or a dialog` | NAV-01 |
| 同上 | `scrolls when both ctrl and meta are held` | NAV-01 |
| 同上 | `maps plus, equals, and minus with ctrl or meta` | SET-01 |
| 同上 | `ignores underscore, alt, a bare key, and zero` | SET-01 |
| 同上 | `marks save, open, find, and note so the browser action can be cancelled` | FILE-02, NAV-05, EDIT-06 |
| 同上 | `blocks text fields, buttons, and links` | EDIT-04 |
| 同上 | `uses the command key on Apple platforms` | EDIT-12 |
| `sidebarWidth.test.ts` | `uses 190 when nothing is stored` | NAV-06 |
| 同上 | `rejects values that are not numbers` | NAV-06 |
| 同上 | `clamps stored widths below 140` | NAV-06 |
| 同上 | `rounds to the nearest pixel` | NAV-06 |
| 同上 | `keeps the preferred width when the chart still fits` | NAV-06 |
| 同上 | `shrinks only the applied width when the window is tight` | NAV-06 |
| 同上 | `returns the preferred width before the main area is measured` | NAV-06 |
| 同上 | `stays inside the minimum and the chart floor` | NAV-06 |
| 同上 | `does not replace the preferred width when the minimum cannot fit` | NAV-06 |
| 同上 | `shrinks from the requested width` | NAV-06 |
| 同上 | `keeps the preferred width when a drag cannot move the edge` | NAV-06 |
| 同上 | `shrinks from the visible width` | NAV-06 |
| 同上 | `grows from the visible width when the chart has room` | NAV-06 |
| 同上 | `keeps the preferred width when a key cannot move the edge` | NAV-06 |
| 同上 | `stores a custom width and clears the key at the default` | NAV-06 |
| 同上 | `ignores localStorage failures` | NAV-06 |
| `summary.test.ts` | `merges spans that start the day after the previous end` | VIEW-03 |
| 同上 | `keeps a single day as one span` | VIEW-03 |
| 同上 | `merges overlapping spans` | VIEW-03 |
| 同上 | `leaves a one-day gap between spans` | VIEW-03 |
| 同上 | `draws a single-day summary through the exclusive end` | VIEW-03 |
| `tasks.test.ts` | `inserts the copy immediately after the source` | EDIT-14 |
| 同上 | `does not copy predecessors or progress when patch starts fresh` | EDIT-14 |
| 同上 | `copies fields and predecessors without changing successors` | EDIT-14 |
| 同上 | `rejects a cycle created by a successor link` | EDIT-14, EDIT-05 |
| 同上 | `reports a missing source` | EDIT-14 |
| `taskEditCycles.test.ts` | `detects indirect cycles` | EDIT-05 |
| 同上 | `detects a direct cycle` | EDIT-05 |
| 同上 | `clears a cycle once the closing predecessor is removed` | EDIT-05 |
| 同上 | `accepts acyclic edits` | EDIT-05 |
| `taskNote.test.ts` | `rejects a whitespace-only note` | FILE-01, EDIT-06 |
| 同上 | `accepts a note with text` | FILE-01, EDIT-06 |
| 同上 | `trims and drops blank` | EDIT-06, VIEW-11 |
| 同上 | `reflects normalized content` | VIEW-11 |
| 同上 | `sets or removes note` | EDIT-06 |
| `uiScale.test.ts` | `uses 1 at or below the design baseline` | SET-01 |
| 同上 | `scales up for larger viewports up to 2` | SET-01 |
| 同上 | `accepts auto and fixed ratios` | SET-01 |
| 同上 | `falls back to auto for invalid stored values` | SET-01 |
| 同上 | `round-trips every display scale option` | SET-01 |
| 同上 | `uses viewport scaling when preference is auto` | SET-01 |
| 同上 | `uses fixed preference regardless of viewport` | SET-01 |
| 同上 | `stores fixed ratios and persists auto` | SET-01 |
| `wheelScroll.test.ts` | `scrolls vertically from deltaY alone` | NAV-01 |
| 同上 | `scrolls horizontally from deltaX alone` | NAV-01 |
| 同上 | `scrolls both axes on diagonal gesture` | NAV-01 |
| 同上 | `maps shift+vertical wheel to horizontal scroll` | NAV-01 |
| 同上 | `uses swapped horizontal delta once when only deltaX is set` | NAV-01 |
| 同上 | `does not double-count equal deltas under shift` | NAV-01 |
| 同上 | `ignores deltaX under shift when deltas differ` | NAV-01 |
| 同上 | `maps vertical wheel to horizontal scroll` (header) | NAV-01 |
| 同上 | `maps horizontal delta to horizontal scroll` (header) | NAV-01 |
| 同上 | `adds both axes when they differ` (header) | NAV-01 |
| 同上 | `counts shift swap once` (header) | NAV-01 |
| 同上 | `adds both axes under shift when they differ` (header) | NAV-01 |
| 同上 | `zooms in from negative deltaY with ctrl` | NAV-01, NAV-02 |
| 同上 | `zooms out from positive deltaY with meta` | NAV-01, NAV-02 |
| 同上 | `ignores deltaX for zoom and scroll` | NAV-01, NAV-02 |
| `chartScroll.test.ts` | `returns null when the chart has no width` | EDIT-01 |
| `chartScroll.test.ts` | `returns null when the bar is entirely off screen` | EDIT-01 |
| `chartScroll.test.ts` | `returns the intersection when the bar overlaps the viewport` | EDIT-01 |
| `chartScroll.test.ts` | `uses the viewport left and bar right when the left end was off-screen` | EDIT-01 |
| `chartScroll.test.ts` | `uses the bar left and viewport right when the right end was off-screen` | EDIT-01 |
| `chartScroll.test.ts` | `does not scroll when the narrowed chart is wider than the visible span` | EDIT-01 |
| `chartScroll.test.ts` | `scrolls the minimum amount when the span would be clipped on the right` | EDIT-01 |
| `chartScroll.test.ts` | `keeps scroll when both ends were off-screen and the bar filled the chart` | EDIT-01 |
| `chartScroll.test.ts` | `does not scroll when the left end was off and the span does not fit the narrowed chart` | EDIT-01 |
| `chartScroll.test.ts` | `scrolls right when the left end was off and the span fits the narrowed chart` | EDIT-01 |
| `chartScroll.test.ts` | `does not scroll when the right end was off and the span does not fit the narrowed chart` | EDIT-01 |
| `chartScroll.test.ts` | `scrolls minimally when the right end was off and the span fits the narrowed chart` | EDIT-01 |
| `chartScroll.test.ts` | `does not scroll when the bar was fully visible but wider than the narrowed chart` | EDIT-01 |
| `chartScroll.test.ts` | `leaves scroll unchanged when the narrowed chart has no width` | EDIT-01 |
| `chartScroll.test.ts` | `keeps the left end one pixel inside when the span does not fit and would otherwise leave the chart` | EDIT-01 |
| `chartScroll.test.ts` | `keeps scrollX when the task bar is already visible` | NAV-01, EDIT-01 |
| `anchoredMenu.test.ts` | `shifts left when the menu would extend past the right edge` | EDIT-11 |
| `anchoredMenu.test.ts` | `matches menuViewportShift for the same box` | EDIT-11 |
| `anchoredMenu.test.ts` | `does not change when the box already fits` | EDIT-11 |
| `anchoredMenu.test.ts` | `shifts left when the menu would overlap a right-side panel inside the viewport` | EDIT-11 |
| `anchoredMenu.test.ts` | `matches menuShiftForRect when no obstacle blocks horizontal placement` | EDIT-11 |
| `timeline.test.ts` | `uses outline task dates when categories are empty` | VIEW-04 |
| 同上 | `keeps the origin when a later start would scroll past the left edge` | EDIT-02, NAV-01 |
| 同上 | `fitViewAfterOpen` の `returns null when viewport width is zero or negative` | —（`fitViewAfterOpen` 純関数の算術のみ。開く／「全体」では未使用） |
| 同上 | `fits with zero prefix days and resets scroll positions` | —（同上） |
| 同上 | `does not include prefix days unlike fit with a positive prefix` | —（同上） |
| 同上 | `adopts a later start when the scroll can keep the same day in place` | EDIT-02, NAV-01 |
| 同上 | `adopts an earlier start and increases scroll` | EDIT-02, NAV-01 |
| 同上 | `includes extra days when fitting to the viewport width` | NAV-01, VIEW-04 |
| 同上 | `includes prefix days before the data range when fitting` | NAV-01, VIEW-04 |
| `contrast.test.ts` | `meets text contrast for bar labels` | VIEW-02 |
| 同上 | `meets contrast for connection arcs` | VIEW-15 |
| 同上 | `meets non-text contrast for speech bubble borders` | EDIT-24 |
| 同上 | `steps a fixed ratio and stays put at the ends` | SET-01 |
| 同上 | `leaves auto for the neighboring fixed step` | SET-01 |
| 同上 | `compares auto scale at two decimal places` | SET-01 |
| `chartHitTest.test.ts` | `extends the selected bar by the resize handle` | EDIT-02, EDIT-03, EDIT-12 |
| 同上 | `keeps a clickable middle when the bar is longer than the resize edges` | EDIT-01, EDIT-03 |
| 同上 | `classifies the full resize-only zone from pointer position` | EDIT-01, EDIT-03, EDIT-04, EDIT-11 |
| 同上 | `finds a resize-only edge only within the bar height` | EDIT-03 |
| 同上 | `does not extend the handle while drawing a link` | EDIT-12 |
| 同上 | `prefers a task or milestone over a link` | EDIT-11, EDIT-12 |
| 同上 | `misses tasks and links in the sticky band` | NAV-01 |
| 同上 | `hits a link only when the pointer misses bars and diamonds` | EDIT-12 |
| 同上 | `places the link preview at the sidebar, bar start, or pointer` | EDIT-12 |
| 同上 | `hits a milestone diamond inside the slop and misses outside it` | VIEW-04, EDIT-11 |
| 同上 | `hits the milestone name and the gap, and misses past the name and lane padding` | EDIT-07, EDIT-11 |
| 同上 | `extends the name hit to the text height when that is taller than the circle` | EDIT-07 |
| 同上 | `uses 3px on empty and 8px on task bars for primary drags in link mode` | EDIT-12 |
| 同上 | `resolves link mode drags to scroll, link click, or none` | EDIT-12 |
| 同上 | `compares hover and preview ends for pointer updates` | EDIT-12, NAV-01 |
| 同上 | `maps client coordinates into chart rects` | EDIT-12, NAV-01 |
| 同上 | `allows pointerup detail zero and single click detail one` | EDIT-12 |
| 同上 | `compares hover including link identity` | EDIT-12 |
| `mcpInProgressInvalidation.test.ts` | `treats a captured generation as stale after MCP progress bumps` | MCP-01, EDIT-03 |
| 同上 | `does not mark stale when generation matches` | MCP-01 |
| `timelineDragCommit.test.ts` | `allows commit when MCP generation is unchanged` | EDIT-03, MCP-01 |
| 同上 | `rejects commit after MCP generation advanced` | EDIT-03, MCP-01 |
| 同上 | `rejects when caller already cancelled commit` | EDIT-03 |
| `timelineLinkPointerClick.test.ts` | `rejects browser double-click detail` | EDIT-12 |
| 同上 | `rejects a second fire on the same task inside the window` | EDIT-12 |
| 同上 | `allows fire after the window or on a different task` | EDIT-12 |
| `timelineVisibleBarObstacles.test.ts` | `skips rows outside the viewport and skipped task ids` | EDIT-03, EDIT-11 |
| 同上 | `includes visible task bars and summary bars with layout coordinates` | EDIT-03 |
| `timelineHeaderScrollAnchor.test.ts` | `clamps to day range and floors scroll offset` | NAV-01 |
| 同上 | `avoids division by zero when pxPerDay is zero` | NAV-01 |
| `timelineHeaderGrid.test.ts` | `builds month-tier vertical grid lines` | NAV-01, NAV-02 |
| 同上 | `includes header border and year-month label keys` | NAV-01, NAV-02 |
| `summaryBarLayout.test.ts` | `keeps a minimum height and scales with bar height` | VIEW-04 |
| `timelineTaskBars.test.ts` | `exports Konva bar components and shared resize helpers` | VIEW-04, EDIT-02 |
| `timelinePointerLayers.test.ts` | `exports drag-date and link Konva components` | EDIT-02, EDIT-12 |
| `timelineLiveAnchors.test.ts` | `adds linkRight at least six px past the bar left` | EDIT-02, EDIT-03 |
| `timelineDragDatePreviews.test.ts` | `builds a primary preview for a single selected task move` | EDIT-02 |
| `timelineLinkPolylines.test.ts` | `marks predecessor links broken when drag overrides break dependency dates` | EDIT-03, EDIT-12 |
| `timelineLinkPreviewPoints.test.ts` | `builds polyline points from linkRight to preview` | EDIT-12 |
| `timelinePreparedConnectionArcs.test.ts` | `returns empty when there are no connections` | EDIT-12 |
| `timelineExplanationTrialIds.test.ts` | `collects unique milestone ids from trial layouts` | MCP-01 |
| `timelineExplanationBandProps.test.ts` | `clears band explanation props when overlay is inactive` | MCP-01 |
| `timelineExplanationLayers.test.ts` | `exports explanation Konva and balloon wrappers` | MCP-01 |
| `timelineExplainLiveAnchorsRef.test.ts` | `replaces the ref map with live anchors` | MCP-01 |
| `timelineLightningPolyline.test.ts` | `starts and ends on today x at top and body bottom` | VIEW-04 |
| `timelineDragDateChipMetrics.test.ts` | `scales chip typography with header height` | EDIT-02 |
| 同上 | `scales chip typography when header height is twice the layout header` | EDIT-02 |
| `src/features/milestone/model/timelineBodyGuideMilestones.test.ts` | `keeps milestones with guide lines and band layout` | VIEW-04 |
| `baselineDiffsClassification.test.ts` | `treats conflicting labels as conflicts` | MCP-01 |
| `documentSnapshot.test.ts` | `cloneSnapshot preserves documentToJson equality` | FILE-02 |
| `explainOverlayTrialVisible.test.ts` | `detects explanation trial task rows` | MCP-01 |
| `outlineTaskMap.test.ts` | `maps all tasks in outline` | EDIT-02 |
| `fieldFiltersTypes.test.ts` | `allows an empty field filter record` | FILTER-11 |
| `resolvedColorScheme.test.ts` | `accepts light and dark` | SET-04 |
| `taskRef.test.ts` | `describes a task with category and group` | EDIT-02 |
| `taskTraversal.test.ts` | `visits each task in category group order` | EDIT-02 |
| 同上 | `exports T5 hooks and pure helpers` | VIEW-04, NAV-01 |
| `connectionArcLabelFontSize.test.ts` | `scales with bar height and keeps a readable minimum` | VIEW-04 |
| `colorScheme.test.ts` | `accepts light and dark` | SET-04 |
| `autoUpdate.test.ts` | `treats on as enabled`、localStorage の読み書き、更新確認の失敗を出さない条件、`classifyUpdateCheckError` | SET-06 |
| `storeDistribution.test.ts` | `readStoreDistribution` が Tauri で `is_store_distribution` を呼ぶ | SET-06 |
| `betaRelease.test.ts` | `updater-X` の除外、一覧から最新 Pre-release（アルファ・ベータ）を選ぶ、入っている版より新しいときだけ保存対象、OS に合うファイル名 | SET-06 |
| 同上 | `stores fixed schemes and clears key for system` | SET-04 |
| 同上 | `falls back to system for missing or invalid values` | SET-04 |
| 同上 | `uses OS preference when set to system` | SET-04 |
| 同上 | `ignores OS when light or dark is chosen` | SET-04 |
| `exportHtml.test.ts` | `uses dark palette when colorScheme is dark` | SET-04, EXPORT-01 |
| 同上 | `uses a 40px header scale of 1 when header height is 40` | EXPORT-01 |
| `validateCalendar.test.ts` | `rejects the same date in nonWorkingDays and workingDays` | SET-03 |
| 同上 | `rejects a duplicate date inside nonWorkingDays` | SET-03 |
| 同上 | `rejects duplicate weekends` | SET-03 |
| `validateMembers.test.ts` | `allows duplicate display names` | SET-02 |
| 同上 | `rejects a duplicate id` | SET-02 |
| 同上 | `rejects a blank name` | SET-02 |
| 同上 | `rejects a blank description` | SET-02 |
| 同上 | `rejects empty member id` | SET-02 |
| `memberEdit.test.ts` | `assigns member-N ids`、`assigns custom catalog ids`、`omits empty description on save json`、`allows empty members array`、`rejects whitespace-only description in draft`、`allows empty string description in draft` | SET-02 |
| `screenContext.test.ts` | `omits empty member description and orders members after colors in payload`、`does not put member description on task entries`、`orders members after colors on selected_tasks and filtered_tasks` | MCP-01 |
| 同上 | `mcpMembersForReadTools`（設定ファイル読込成功、パス無し、読込失敗、未選択、通常ウィンドウ） | MCP-01 |

`dates.test.ts` の夏時間のケースは、特定の機能ではなく、日付計算の基礎を確かめるものである。

| `releaseVersion.test.ts` | `accepts stable versions`、先頭 `0` の拒否 | — |
| 同上 | `bumps major, minor, patch on stable only`（Pre-release では失敗） | — |
| 同上 | `bumps beta from stable and from beta`、`strips beta suffix` | — |
| 同上 | `rejects beta on main`、`rejects stable on release branch` | — |
| 同上 | `rejects unsupported release branch name`、`rejects release branch base mismatch` | — |
| 同上 | `rejects tag on different commit`、`allows retry when tag points at same commit` | — |

### Rust

| テスト | 確認すること | 機能 ID |
| --- | --- | --- |
| `skips_mcp_launch` | `--mcp` だけの起動ではパスを開かない | WIN-04 |
| `skips_screen_launch` | `--screen` だけの起動ではパスを開かない | WIN-04 |
| `collects_absolute_paths_from_launch` | 起動引数からパスだけを集める | WIN-04 |
| `skips_executable_in_single_instance_args` | 2つ目のプロセスの先頭の実行ファイルを数えない | WIN-04 |
| `dedupes_identical_batches_in_queue` | キューに残っている同じパス束の重複を捨てる | WIN-04 |
| `accepts_same_batch_after_pop` | 処理したあと同じパス束をもう一度入れられる | WIN-04 |
| `sanitize_export_filename_removes_path_separators` | パス区切りを除く | EXPORT-04 |
| `sanitize_export_filename_uses_default_for_empty` | 空なら `schedule.html` | EXPORT-04 |
| `sanitize_export_filename_adds_extension` | 拡張子を足す | EXPORT-04, FILE-02 |
| `schedule_open_filters_default_to_json_then_schedule_suffix` | 開くダイアログの種類が JSON 先 | FILE-03 |
| `schedule_save_as_filters_default_to_schedule_suffix_then_json` | 別名保存の種類がスケジュール先 | FILE-03 |
| `macos_schedule_open_keeps_a_single_json_filter` | macOS の開くは JSON のみ | FILE-03 |
| `macos_schedule_save_as_keeps_a_single_json_filter` | macOS の別名保存も種類は JSON のみ | FILE-03 |
| `sanitize_schedule_save_as_filename_appends_schedule_suffix` | 別名保存の提案名に `.schedule.json` | FILE-03 |
| `sanitize_schedule_save_as_filename_replaces_plain_json_suffix` | `plan.json` → `plan.schedule.json` | FILE-03 |
| `sanitize_schedule_save_as_filename_keeps_existing_schedule_suffix` | 二重の `.schedule.json` を付けない | FILE-03 |
| `sanitize_schedule_save_as_filename_uses_default_for_empty` | 空の提案名は `schedule.schedule.json` | FILE-03 |
| `sanitize_catalog_id_rejects_empty_without_period` | 空のカタログ名（句点なし） | SET-02, SET-08, SET-09 |
| `sanitize_catalog_id_rejects_path_separators` | `/` `\` を含むカタログ名 | SET-02, SET-08, SET-09 |
| `export_xlsx::write_excel_bytes_produces_xlsx` | xlsx の先頭が ZIP である | EXPORT-05 |
| 同上 | `excel_start_end_and_field_dates_are_numeric_cells` / `excel_date_boundary_1900_03_01_is_numeric_0228_is_text` / `excel_pre_1900_and_unparseable_dates_stay_as_text` / `excel_empty_date_cells_stay_empty` / `excel_trimmed_iso_date_becomes_numeric_cell` / `excel_non_date_field_columns_stay_string_next_to_date_cells` / `excel_date_column_indices_shift_when_assignee_column_hidden` | 左の開始・終了・日付型追加項目が Excel の日付セル（`yyyy-mm-dd`）。`1900-03-01` より前は文字列。読み取れない値は元の文字列 | EXPORT-05, RG-F5-2 |
| 同上 | `screen_gridlines_are_off` | シートの `showGridLines` が 0 である | EXPORT-05 |
| 同上 | `shape_pixel_dimensions_clamps_thin_lines` | EXPORT-05 |
| 同上 | `thin_shape_in_xlsx_is_not_default_textbox_size` | 実ブックのバー図形が 5×40px の EMU で、192×120 既定にならない | EXPORT-05 |
| 同上 | `bar_anchor_matches_payload_pixels` | バーの `twoCellAnchor` と幅・高さの EMU が payload の図形と一致する | EXPORT-05 |
| 同上 | `bar_tentative_pattern_in_xlsx` | 未確定バーに `pct20` と前景色がある | EXPORT-05 |
| 同上 | `connector_snaps_straight_between_two_bars` | 直線コネクタの接続点と bounds が実ブックのバー辺の中央と一致する | EXPORT-05 |
| 同上 | `connector_snaps_bent_between_two_rows` | カギ線コネクタの bounds と `flipH` / `flipV` がバーアンカーから求めた値と一致する | EXPORT-05 |
| 同上 | `connector_omitted_when_bar_anchor_is_missing` | スナップできないときコネクタが付かない | EXPORT-05 |
| 同上 | `today_line_matches_payload` | `prst="line"` の列・色・高さが payload の `todayLine` と一致する | EXPORT-05 |
| 同上 | `today_line_absent_when_payload_has_none` | `todayLine` が無いとき `line` 図形が無い | EXPORT-05 |
| 同上 | `milestone_group_merge_and_diamond_column` | マイルストン行の左結合にグループ名があり、日付列のセルに ◆ と名前がある | EXPORT-05 |
| 同上 | `column_width_change_moves_bar_width_only` | 列幅だけ違う二つのブックでバー幅だけが変わる | EXPORT-05 |
| 同上 | `row_height_change_moves_vertical_offsets_only` | 行高だけ違う二つのブックで縦位置と今日の線の高さだけが変わる | EXPORT-05 |
| 同上 | `stroke_color_change_updates_connector_rgb_only` | 色だけ違う二つのブックでコネクタの `srgbClr` だけが変わる | EXPORT-05 |
| 同上 | `summary_gap_line_spans_date_columns` | 親バーの点線が列をまたぎ、角が `rtTriangle` で、追加図形の id がバーと重ならない | EXPORT-05 |
| 同上 | `write_excel_bytes_includes_speech_bubbles_without_other_drawings` | 吹き出しだけの payload でも drawing に吹き出しが載る | EXPORT-01, EDIT-24 |
| 同上 | `write_excel_bytes_clamps_negative_x_speech_bubble_and_succeeds` | 横オフセットが負の吹き出しでもブックが書ける | EXPORT-01, EDIT-24 |
| 同上 | `excel_speech_bubble_payload_deserializes_negative_x_offsets` | 負の横オフセット付き吹き出し payload がデシリアライズできる | EXPORT-01, EDIT-24 |
| `excel_drawing_patch` | `connector_anchors_use_edge_centers_same_row` など | 辺の中央へのスナップと `flipH` / `flipV` | EXPORT-05 |
| 同上 | `patch_excel_drawings_speech_bubble_only_workbook_has_leader_bbox_and_flip` | 吹き出しだけのブックでも drawing をパッチし、引出し線に外接矩形と反転がある | EXPORT-01, EDIT-24 |
| 同上 | `connection_curve_uses_top_sites_and_default_curve` | 上端の接続点 0、`curvedConnector3`、矢印なし、ライトの色 | EXPORT-05 |
| 同上 | `connection_curve_label_is_a_separate_textbox` | 8pt、言葉の文字列、ライトの文字色、曲線とは別の文字図形 | EXPORT-05 |
| 同上 | `horizontal_span_end_advances_columns_by_width` | 日付列幅で終端列と列内オフセットを進める | EXPORT-05 |
| `require_active_save_path_accepts_matching_path` | 開いているパスと一致すれば上書きできる | FILE-02 |
| `require_active_save_path_rejects_mismatch_and_missing` | パスの不一致と、ファイルを開いていない状態は拒否する | FILE-02 |
| `should_close_default_main_when_main_not_recorded` | 記録に `main` が無いときだけ、起動時に空の `main` を閉じる | SYNC-03, WIN-01 |
| `should_remove_label_after_destroy_when_another_window_remains` | 終了中以外で別ウィンドウが残る破棄では一覧から外す | SYNC-03, WIN-01 |
| `resolve_mcp_label_prefers_recorded_then_os_then_focus_order` | MCP の送り先は記録の前面、OS の前面、直近の前面順の順で決める | MCP-01, WIN-01 |
| `reply_from_other_window_keeps_pending` | 送り先と違うウィンドウの応答は pending を外さない | MCP-01, WIN-01 |
| `listener_ready_*` と `forgotten_listener_is_not_ready`（`mcp_bridge.rs`） | 受け口の準備待ちは、登録済みなら即座に返り、別ラベルの登録では起きずに期限で false、別スレッドの登録で起き、Destroyed で外したラベルは準備なしに戻る | MCP-01, WIN-01 |
| `startup_focus_hold_*` と `no_startup_focus_hold_never_blocks`（`window_session.rs`） | 起動時の前面の保留は、保留の対象以外のラベルだけを 30 秒未満のあいだ止める。対象が `main` 以外でも同じ。保留が無ければ止めない | MCP-01, WIN-01 |
| `dedupe_keeps_focused_path` | 同じパスが複数あるとき、前面のウィンドウの未保存を残す | SYNC-03, WIN-01 |
| `pending_open_roundtrips_workspace_path`（`window_session.rs`） | 新しいウィンドウ用の pending が設定ファイルのパスを往復する | WIN-01, FILE-10 |
| `workspace_path_for_schedule_record_*` と `upsert_schedule_record_preserves_workspace_path_in_file`（`window_session.rs`） | 同じスケジュールパスの記録し直しで `workspacePath` を残し、直接開きと別パスでは外す | FILE-10, SYNC-03 |
| `recovery_owner_is_latest_focused_window_for_path` | 同じパスでは、最後に前面だったウィンドウのラベルを、絞り込みの再調整などで使う | SYNC-03, WIN-01 |
| `recovery_owner_falls_back_to_first_window` | 前面の記録が無いときは、一覧の最初のウィンドウのラベルを使う | SYNC-03 |
| `quit_writes_each_dirty_window_on_the_same_path` | 同じパスが複数ある終了と更新の前では、未保存のウィンドウはそれぞれ自分のラベルのファイルへ書き、保存済みは自分のラベルだけ消す | FILE-05, SYNC-03 |
| `clean_window_deletes_only_its_own_draft` | 1枚のラベルの控えを消しても、同じパスの別ラベルのファイルは残る | FILE-05, SYNC-03 |
| `read_window_startup_returns_the_label_draft` | 起動読み取りはラベルごとに別の控えを返す | SYNC-03 |
| `migrate_path_file_attaches_to_the_focused_label_only` | 旧1ファイルの控えは、複数窓では前面のラベルへ一度だけ移す | SYNC-03 |
| `non_quit_close_drops_that_label_and_leaves_the_sibling` | 終了以外で1枚閉じるとき（破棄確認のあと含む）はそのラベルの控えだけ消し、残ったウィンドウの控えは残る。最後の1枚でも未保存なら控えは書かない | FILE-05, SYNC-03 |
| `migrate_moves_legacy_files_and_removes_them` | 古い記録を新しい控えとウィンドウ一覧へ移し、移し終えたら消す | SYNC-03 |
| `migrate_keeps_unreadable_legacy_recovery` | 読めない古い控えは消さず、ウィンドウ一覧も作らない | SYNC-03 |
| `path_recovery_key_is_stable` | パスから控えファイル名のハッシュが安定する | SYNC-03 |
| `filter_path_uses_same_hash_as_recovery` | 絞り込みのファイル名のハッシュは控えと同じ | SYNC-03 |
| `choose_open_directory_uses_parent_or_home` | 初期フォルダは親があればそこ、無ければホーム | SYNC-03 |
| `validate_project_folder_rejects_relative_and_symlink` | 相対パスと、シンボリックリンクのプロジェクトフォルダを拒否する | SET-05 |
| `skill_destinations_stay_under_allowed_bases` | 書き先はユーザー全体か指定フォルダの8スキルに限る | SET-05 |
| `skill_destinations_copilot_user_and_project` | Copilot はユーザー全体で `~/.copilot/skills/`、指定フォルダで `.github/skills/` の8スキルだけ | SET-05 |
| `skill_destinations_all_tools_user_scope` | 3ツール同時のユーザー全体は24パス。並びは Cursor、Claude Code、GitHub Copilot の順で、各8つは `JSON_SKILL_NAMES` の順 | SET-05 |
| `bundled_skill_lists_match_json_skill_names_in_tauri_and_msix` | `JSON_SKILL_NAMES` の各名前が `tauri.conf.json` の `json-skills/<name>/` と MSIX の `json-skills\<name>\SKILL.md` にある。`how-to` は `manual/` の6ファイルも MSIX 必須一覧にある。`read-screen/` と `read-screen\SKILL.md` もある | SET-05 |
| `parse_tool_selection_requires_at_least_one` | ツール未選択は「ツールを1つ以上選んでください。」 | SET-05, MCP-02 |
| `claude_user_shadows_only_when_claude_project_scope` | Copilot だけの指定フォルダでは Claude の個人用優先警告を出さない | SET-05 |
| `install_creates_copilot_parent_directories` | 無い `~/.copilot/skills` を実ディレクトリとして作る | SET-05 |
| `install_does_not_write_through_github_symlink` | `.github` がシンボリックリンクなら Copilot の指定フォルダへ置かない | SET-05 |
| `install_and_uninstall_skip_when_user_copilot_dir_is_symlink` | ユーザー全体の `.copilot` がシンボリックリンクなら Copilot へ置かず、外さない | SET-05 |
| `uninstall_does_not_remove_through_github_symlink` | 指定フォルダの `.github` がシンボリックリンクなら Copilot を外さない | SET-05 |
| `install_and_uninstall_skip_when_user_copilot_skills_is_symlink` | ユーザー全体の `.copilot/skills` がシンボリックリンクなら Copilot へ置かず、外さない | SET-05 |
| `install_and_uninstall_skip_when_project_github_skills_is_symlink` | 指定フォルダの `.github/skills` がシンボリックリンクなら Copilot へ置かず、外さない | SET-05 |
| `install_without_replace_leaves_existing` | 置き換えを確認するまでは既存を残し、何も書かない | SET-05 |
| `install_creates_real_parent_directories` | 無い `.cursor/skills` を実ディレクトリとして作る | SET-05 |
| `install_without_replace_treats_symlink_as_existing` | 壊れたシンボリックリンクも既存として、確認前は書かない | SET-05 |
| `install_replaces_symlink_destination` | 宛先のシンボリックリンクはリンクだけ外し、リンク先は残す | SET-05 |
| `install_does_not_write_through_tool_dir_symlink` | `.cursor` がシンボリックリンクなら置かない | SET-05 |
| `place_staged_skill_restores_original_when_copy_fails` | 入れ替えのコピーに失敗したら元のフォルダを残す | SET-05 |
| `install_keeps_earlier_skill_when_a_later_copy_fails` | 後続のコピーに失敗しても、先に置けたスキルは残る | SET-05 |
| `install_copies_how_to_manual_nested_and_uninstall_preserves_neighbors` | `how-to` の `manual/` 6 ファイルをネストごと置き、`canonicalize` がスキルフォルダ内にあること。外すと隣の別名スキルは残る | SET-05 |
| `uninstall_removes_only_bundled_skill_folders` | 外すのは8スキルだけで、別名のスキルは残す | SET-05 |
| `uninstall_does_not_remove_through_tool_dir_symlink` | `.cursor` がシンボリックリンクなら外さない | SET-05 |
| `uninstall_removes_broken_symlink_at_destination` | 宛先の壊れたシンボリックリンクはリンクだけ外す | SET-05 |
| `uninstall_does_not_follow_symlink_inside_skill` | スキル内のシンボリックリンクの先は消さない | SET-05 |
| `screen_tool_requires_exactly_two_args`（`screen_cli.rs`） | `--screen` はツール名とセットで 2 引数だけ | MCP-02 |
| `screen_tool_rejects_unknown_name`（`screen_cli.rs`） | 未知のツール名は待ち受けへ繋がない | MCP-02 |
| `screen_tool_accepts_replace_schedule`（`screen_cli.rs`） | `--screen replace_schedule` を受け付ける | MCP-02 |
| `replace_schedule_stdin_rejects_over_max_bytes`（`screen_cli.rs`） | 標準入力が 10MB を1バイト超えると拒否する | MCP-02 |
| `replace_schedule_stdin_rejects_empty`（`screen_cli.rs`） | 空の標準入力は拒否する | MCP-02 |
| `replace_schedule_stdin_rejects_invalid_json`（`screen_cli.rs`） | 壊れた JSON は拒否する | MCP-02 |
| `replace_schedule_stdin_accepts_json_object`（`screen_cli.rs`） | オブジェクト JSON を受け付ける | MCP-02 |
| `replace_schedule_stdin_strips_bom_before_parse`（`screen_cli.rs`） | UTF-8 BOM を外してから解釈する | MCP-02 |
| `extract_tool_output_splits_success_and_error`（`screen_cli.rs`） | ツール結果の `isError` で標準出力と標準エラーを分ける | MCP-02 |
| `render_replaces_executable_placeholder`（`read_screen_skill.rs`） | テンプレートの実行ファイル置き換え | MCP-02 |
| `render_uses_localappdata_command_when_path_is_under_it`（`read_screen_skill.rs`） | Local AppData 配下は `"$LOCALAPPDATA/"` と `--screen` の1行にし、`AppData` を残さない | MCP-02 |
| `render_keeps_absolute_path_on_separate_lines_outside_localappdata`（`read_screen_skill.rs`） | Local AppData 配下でない絶対パスは、引用せず引数と別の行に書く | MCP-02 |
| `render_fails_when_executable_path_is_empty`（`read_screen_skill.rs`） | 実行ファイルのパスが空なら置かない | MCP-02 |
| `render_fails_when_placeholder_remains_after_replace`（`read_screen_skill.rs`） | 置換後にプレースホルダが残るなら置かない | MCP-02 |
| `destinations_are_user_skill_dirs_only`（`read_screen_skill.rs`） | read-screen の置き先はユーザー全体の `.cursor`、`.claude`、`.copilot` だけ。`.github` と指定フォルダは含まない | MCP-02 |
| `install_without_replace_leaves_existing`（`read_screen_skill.rs`） | 置き換えを確認するまでは既存を残し、何も書かない | MCP-02 |
| `install_writes_copilot_skill_with_same_invocation_rules` | Copilot へ置く read-screen も、Local AppData 配下でないときは実行ファイルの行と `--screen` の行に分ける | MCP-02 |
| `install_writes_copilot_skill_with_localappdata_one_line` | Copilot へ置く read-screen も、Local AppData 配下は `"$LOCALAPPDATA/"` と `--screen` の1行にし、`AppData` を残さない | MCP-02 |
| `parse_tool_selection_requires_at_least_one_for_read_screen` | ツール未選択は「ツールを1つ以上選んでください。」で失敗 | MCP-02 |
| `install_and_uninstall_skip_copilot_when_dot_copilot_is_symlink`（`read_screen_skill.rs`） | read-screen は `.copilot` がシンボリックリンクなら置かず、外さない | MCP-02 |
| `install_and_uninstall_skip_copilot_when_skills_under_copilot_is_symlink`（`read_screen_skill.rs`） | read-screen は `.copilot/skills` がシンボリックリンクなら置かず、外さない | MCP-02 |
| `uninstall_with_symlink_copilot_does_not_remove_cursor_read_screen`（`read_screen_skill.rs`） | Copilot の親がシンボリックリンクで外すのが失敗したとき、先に置いた Cursor の read-screen は残る | MCP-02 |
| `uninstall_copilot_removes_only_read_screen_and_leaves_other_skills`（`read_screen_skill.rs`） | Copilot の read-screen だけを外し、別名スキルと Cursor の read-screen は残す | MCP-02 |
| `initialize_echoes_id_and_returns_protocol_version_server_name_and_tools_capability`（`mcp_stdio_client.rs`） | `initialize` が protocolVersion・serverInfo・tools capability を返す | MCP-01 |
| `tools_list_returns_twenty_one_tools_with_each_input_schema`（`mcp_stdio_client.rs`） | `tools/list` が 22 ツールと各 `inputSchema` を返す | MCP-01 |
| `invalid_json_returns_parse_error_then_initialize_still_succeeds`（`mcp_stdio_client.rs`） | 壊れた JSON のあとも次の要求が通る | MCP-01 |
| `unknown_method_returns_method_not_found_and_echoes_id`（`mcp_stdio_client.rs`） | 未知のメソッドが -32601 で id を返す | MCP-01 |
| `tools_call_missing_name_returns_invalid_params_and_not_the_no_window_message`（`mcp_stdio_client.rs`） | 名前のない `tools/call` が -32602 で、ウィンドウ無し文を出さない | MCP-01 |
| `notification_writes_no_line_and_ping_returns_empty_object`（`mcp_stdio_client.rs`） | 通知は応答を書かず、続く `ping` だけが返る | MCP-01 |
| `blank_line_produces_no_response_and_ping_echoes_id`（`mcp_stdio_client.rs`） | 空行のあとの `ping` だけが返る | MCP-01 |
| `mcp_exits_0_when_stdin_closes_without_a_request`（`mcp_stdio_client.rs`） | 要求なしで標準入力を閉じると終了コード 0 | MCP-01 |
| `front_only_tools_with_window_exit_1_with_empty_stdout_and_the_rejection_on_stderr`（`mcp_stdio_client.rs`） | 前面限定 12 ツールが `--window` を標準エラーで拒む | MCP-02 |
| `unknown_screen_tool_exits_1_and_writes_usage_to_stderr`（`mcp_stdio_client.rs`） | 未知の `--screen` ツールが使い方の文を出す | MCP-02 |
| `screen_flag_without_tool_exits_1_and_writes_usage_to_stderr`（`mcp_stdio_client.rs`） | `--screen` だけが使い方の文を出す | MCP-02 |
| `screen_with_extra_arg_exits_1_and_writes_usage_to_stderr`（`mcp_stdio_client.rs`） | 余分な引数が使い方の文を出す | MCP-02 |
| `replace_schedule_over_ten_megabytes_exits_1_and_writes_too_large_to_stderr`（`mcp_stdio_client.rs`） | 10MB 超の標準入力が拒否される | MCP-02 |
| `replace_schedule_invalid_json_exits_1_and_writes_unreadable_to_stderr`（`mcp_stdio_client.rs`） | 壊れたスケジュール JSON が拒否される | MCP-02 |
| `stdin_action_tools_reject_invalid_json_with_exit_1_and_the_action_message`（`mcp_stdio_client.rs`） | 操作 JSON 10 ツールが壊れた入力を拒否する | MCP-02 |
| `schedule_diff_without_gui_exits_1_and_writes_no_window_to_stderr`（`mcp_stdio_client.rs`） | GUI 無しの `schedule_diff` がウィンドウ無し文で失敗する | MCP-02 |
| `tools_call_schedule_diff_without_gui_returns_no_window_text_is_error_and_not_json_rpc_error`（`mcp_stdio_client.rs`） | GUI 無しの `tools/call schedule_diff` が `isError` とウィンドウ無し文を返し、JSON-RPC エラーにならない | MCP-01 |
| `running_app_current_schedule_returns_the_seeded_task_id_and_the_process_is_killed_on_drop`（`mcp_running_app.rs`） | 起動直後のハーネスで `current_schedule` がシード済みタスクを返し、ハーネス破棄で GUI を止める | MCP-01 |
| `screen_seven_reads_and_replace_schedule_exit_0_and_write_the_tool_text_to_stdout`（`mcp_running_app.rs`） | 起動中の読み取り 8 ツールの本文が同状態の `tools/call` と一致し、`--screen replace_schedule` が終了コード 0。`filtered_tasks` の PNG 行は先頭が PNG マジック | MCP-01, MCP-02 |
| `open_windows_lists_main_and_schedule_2_with_file_and_folder_and_only_main_front`（`mcp_running_app.rs`） | `open_windows` が 2 件で `main` と `schedule-2` の相対 `file`・`folder` と前面 1 件を返す | MCP-01, WIN-01 |
| `replace_schedule_changes_screen_keeps_file_bytes_and_identical_second_call_returns_diff_text`（`mcp_running_app.rs`） | `replace_schedule` が画面だけ変え、同一 JSON の 2 回目も差分テキストを返す | MCP-01, SYNC-01 |
| `filtered_and_selected_payloads_order_members_after_colors_and_omit_blank_descriptions`（`mcp_running_app.rs`） | `filtered_tasks` と `selected_tasks` のキー順とメンバー `description` の有無 | MCP-01, SET-02 |
| `schedule_diff_after_open_is_no_difference_text`（`mcp_running_app.rs`） | 未編集の `schedule_diff` が差無し文を返し、ファイルの更新時刻は変わらない | MCP-01, FILE-07 |
| `baseline_diffs_after_screen_edit_and_file_edit_has_screen_file_and_class_lines`（`mcp_running_app.rs`） | `baseline_diffs` が `画面:`・`ファイル:`・`分類:` の順で画面だけ・ファイルだけの id を出す | MCP-01, FILE-07 |
| `selected_task_with_no_selection_returns_null_and_unknown_window_is_specified_missing`（`mcp_running_app.rs`） | 選択 0 件で null、無い `window` で指定ウィンドウ無し文。種ファイルは不変 | MCP-01 |
| `selected_tasks_with_no_selection_returns_empty_array_and_catalog_keys`（`mcp_running_app.rs`） | 選択 0 件で空配列、カタログキー順 | MCP-01 |
| `filtered_tasks_after_set_view_status_lists_only_the_matching_task_names`（`mcp_running_app.rs`） | ステータス絞り込み後のタスク名と `visibility: collapsed` | MCP-01 |
| `current_schedule_returns_the_seeded_document_without_a_members_key`（`mcp_running_app.rs`） | ルートにシードタスクがあり、先頭に `members` が無い | MCP-01 |
| `focus_window_sets_schedule_2_front_and_leaves_both_file_bytes`（`mcp_running_app.rs`） | `open_windows` の `front` が `schedule-2` だけ。両ファイルのバイト列は不変 | MCP-01, WIN-01 |
| `open_new_window_adds_the_third_file_and_keeps_the_first_two_file_and_folder`（`mcp_running_app.rs`） | MCP `open_new_window` 1 回で 3 枚目のラベルだけ増え、返却ラベルの `open_windows.file` が要求パスと一致し、元 2 枚の file・folder が不変 | MCP-01, WIN-01 |
| `set_view_filter_leaves_schedule_diff_no_difference_and_file_mtime`（`mcp_running_app.rs`） | 絞り込み後も `schedule_diff` は差無し、更新時刻不変 | MCP-01 |
| `edit_plan_changes_one_date_keeps_mtime_undo_restores_and_save_writes_that_date`（`mcp_running_app.rs`） | 日付変更、保存前は更新時刻不変、undo で戻り、save でディスク一致 | MCP-01, FILE-07 |
| `edit_plan_with_end_before_start_returns_the_date_sentence_and_leaves_file_bytes`（`mcp_running_app.rs`） | 終了日エラー文で画面とファイルは種のまま | MCP-01 |
| `explain_view_limits_filtered_tasks_and_clear_removes_view_explanation`（`mcp_running_app.rs`） | `view.explanation.taskIds` と clear で説明が消える | MCP-01 |
| `explain_overlay_summary_is_on_filtered_tasks_and_hide_removes_it`（`mcp_running_app.rs`） | `explanationOverlay.summary` と非半透明でキーが無い | MCP-01 |
| `apply_explanation_pattern_without_overlay_returns_the_missing_plan_sentence`（`mcp_running_app.rs`） | 半透明無しで「試しの計画がありません。」 | MCP-01 |
| `file_action_export_after_filter_writes_only_the_visible_task_names`（`mcp_running_app.rs`） | 書き出しに見えているタスク名だけ含む | MCP-01, FILE-07 |
| `catalog_action_members_without_save_leaves_the_members_file_bytes`（`mcp_running_app.rs`） | `save` 無しの `catalog_action` でメンバーファイル不変 | MCP-01 |
| `set_preferences_auto_update_false_is_read_back_and_true_restores_it`（`mcp_running_app.rs`） | `autoUpdate` false と true の読み戻し | MCP-01 |
| `history_undo_then_redo_restores_the_edited_date_and_not_the_filter`（`mcp_running_app.rs`） | undo/redo で日付が戻り、絞り込みは残る | MCP-01 |
| `close_window_with_unknown_label_keeps_the_open_windows_list`（`mcp_running_app.rs`） | 無い `close_window` で窓一覧不変 | MCP-01 |
| `minimize_window_with_unknown_label_keeps_the_open_windows_list`（`mcp_running_app.rs`） | 無い `minimize_window` で窓一覧不変 | MCP-01 |
| `two_windows_external_date_appears_and_restart_restores_unsaved_date`（`mcp_running_app.rs`） | 2 窓でディスクの開始日の外部反映と未保存の再起動を見る。`#[ignore]`（ディスクの開始日変更が 10 秒以内に `current_schedule` に載らない。別報告 PR #570） | WIN-01, FILE-10, SYNC-01, SYNC-03, MCP-01 |
| `six_reads_leave_open_windows_front_on_main`（`mcp_running_app.rs`） | 読み取り 7 ツールのあいだも `front` が `main` の 1 件だけ | MCP-01 |
| `focus_window_and_same_path_second_process_both_set_front_to_main`（`mcp_running_app.rs`） | `focus_window` のあと同パス第 2 プロセスで前面が `main` だけ（前面順の新しい方） | MCP-01, WIN-01 |
| `foreign_schedule_viewer_process_fails_without_sending_tools`（`mcp_running_app.rs`） | `sleep` を `schedule-viewer` の名前で起動して検出したあと `assert_no_foreign_schedule_viewer_processes` が panic する（GTK・D-Bus・MCP へ届かない） | MCP-01 |
| `filtered_tasks_follows_the_front_window_status_filter`（`mcp_running_app.rs`） | 同パス 2 窓で前面の絞り込みだけが `filtered_tasks` に効く | MCP-01 |
| `screen_replace_schedule_with_window_exits_1_writes_front_only_sentence_and_leaves_current_schedule`（`mcp_running_app.rs`） | `--screen replace_schedule --window` が終了 1 と前面のみ文。画面は不変 | MCP-01, MCP-02 |
| `open_new_window_keeps_process_alive_and_both_windows_return_current_schedule`（`mcp_running_app.rs`） | 3 枚目追加後もプロセスが生き、元 2 枚と 3 枚目が `current_schedule` を返す | WIN-01, MCP-01 |
| `open_new_window_while_main_is_dirty_keeps_the_edited_date_and_adds_a_window`（`mcp_running_app.rs`） | 未保存のまま 3 枚目が 1 枚だけ増え、`main` の日付は残る | WIN-01, MCP-01 |
| `open_new_window_same_path_twice_adds_two_distinct_labels`（`mcp_running_app.rs`） | 同じパスで MCP `open_new_window` を 2 回呼ぶと、返るラベルと生きている窓が 2 枚増える | WIN-01, MCP-01 |
| `open_new_window_workspace_persists_workspace_path_and_restart`（`mcp_running_app.rs`） | MCP `open_new_window` で設定ファイル付きの窓を開いたあと、ディスクの `open-windows.json` に `workspacePath` が残り、再起動後も同じラベル行に残る。`recent-files.json` の `workspaces` にだけ設定ファイルが載り、開いたスケジュールパスは `schedules` に載らない | WIN-01, FILE-10, MCP-01 |
| `open_new_window_with_bad_workspace_keeps_sample_row_without_attached_file`（`mcp_running_app.rs`） | 存在しない `workspacePath` で開いた窓は、アプリデータの `pending-startup-stages.jsonl` に `pending-workspace-failed` が記録されたあと、オブジェクト形式の `current_schedule`（プローブ行なし）になる。`open_windows` とディスク行はサンプルのまま、`workspacePath` も付かない | WIN-01, FILE-10, MCP-01 |
| `concurrent_reserve_next_schedule_window_open_yields_distinct_labels`（`window_session.rs`） | 2 スレッドが同じ予約 helper を競合させてもラベルと pending が重ならない | WIN-01, SYNC-03 |
| `display_scale_is_per_label`（`window_session.rs`） | `main` に `2`、`schedule-2` に `1` を書き、再読込しても各ラベルが自分の表示サイズのまま | SET-01, WIN-01 |
| `migrate_display_once`（`window_session.rs`） | `displayMigrated` が無い間だけスナップショットを写す。二度目は後から書いた `1` を `2` で上書きしない。フラグ後の空シェルは既定のまま | SET-01, WIN-01 |
| `new_window_copies_display_onto_a_different_path`（`window_session.rs`） | 別パスでも表示サイズ・幅・Excel 列を写し、パスが違うとき `view` は空のまま | SET-01, WIN-01 |
| `path_change_keeps_display_fields`（`window_session.rs`） | `upsert_window_path` でパスを変えても表示設定は残し、スクロールだけ消す | SET-01, NAV-06, FILE-03 |
| `close_window_on_main_then_restart_opens_only_schedule_2`（`mcp_running_app.rs`） | `main` を閉じて再起動すると `schedule-2` だけ | WIN-01, SYNC-03, MCP-01 |
| `startup_without_main_in_open_windows_opens_only_schedule_2`（`mcp_running_app.rs`） | 記録に `main` が無いとき起動で `schedule-2` だけ | WIN-01, SYNC-03, MCP-01 |
| `close_window_schedule_2_leaves_only_main_still_answering_current_schedule`（`mcp_running_app.rs`） | `schedule-2` を閉じたあと `main` だけが応答する | WIN-01, MCP-01 |
| `restart_restores_the_front_status_filter_for_the_shared_path`（`mcp_running_app.rs`） | 同パス 2 窓で、各ウィンドウの絞り込みが再起動後にそれぞれの `open-windows.json` の `view` から戻る想定（旧実装は前面だけ）。`#[ignore]`（xvfb で `open-windows.json` の `view` 永続化待ちが 60 秒以内に終わらない。別報告 PR #570） | SYNC-03, MCP-01 |
| `second_process_same_path_focuses_newer_window_and_keeps_unsaved_date_and_file_bytes`（`mcp_running_app.rs`） | 同パス第 2 プロセスで新しい窓が前面になり未保存とファイルは不変 | WIN-04, MCP-01 |
| `second_process_other_json_adds_a_window_and_keeps_main_edited_date`（`mcp_running_app.rs`） | 別 JSON の第 2 プロセスで窓が 1 枚増え、`main` の未保存は残る。`#[ignore]`（xvfb で 45 秒以内に窓が増えない。別報告 PR #570） | WIN-04, MCP-01 |
| `second_process_folder_does_not_add_a_window_or_change_current_schedule`（`mcp_running_app.rs`） | フォルダ引数の第 2 プロセスで窓数とタイトルは不変 | WIN-04, MCP-01 |
| `workspace_window_catalogs_differ_from_the_plain_window`（`mcp_running_app.rs`） | 設定ファイル窓だけ作業用カタログが `filtered_tasks` に載る | FILE-10, MCP-01 |
| `focus_rereads_members_statuses_and_calendar_and_leaves_field_names`（`mcp_running_app.rs`） | 前面化でメンバー・ステータス・カレンダーだけ読み直し、拡張名の集合は不変。`#[ignore]`（xvfb でディスク差分の再読込待ちが不安定。別報告 PR #570） | FILE-10, MCP-01 |
| `save_then_restart_keeps_workspace_path_and_field_name`（`mcp_running_app.rs`） | 保存して再起動しても設定ファイル束縛と拡張名が残る。`#[ignore]`（同上） | FILE-10, MCP-01 |
| `catalog_action_save_changes_workspace_member_name_and_leaves_app_members_dir`（`mcp_running_app.rs`） | 設定ファイルのメンバー保存で作業用 JSON だけ変わり、アプリデータの `members/` は不変。`#[ignore]`（xvfb 上で `catalog_action` の `save: true` が「一覧を保存できませんでした。」で失敗するため。別報告 PR #570） | SET-02, FILE-10, MCP-01 |
| `catalog_action_save_changes_workspace_status_color_and_leaves_app_statuses_dir`（`mcp_running_app.rs`） | 設定ファイルのステータス保存で作業用 JSON だけ変わり、アプリデータの `statuses/` は不変。同上 `#[ignore]` | SET-08, FILE-10, MCP-01 |
| `catalog_action_save_on_app_catalog_updates_member_name_on_both_plain_windows`（`mcp_running_app.rs`） | 設定ファイル無し 2 窓で片方のカタログ保存が両方の読み取りに揃う。同上 `#[ignore]` | SET-02, MCP-01 |
| `jsonSkills.test.ts` | `defaultJsonSkillToolSelection` and `hasJsonSkillToolSelection` | SET-05, MCP-02 |
| `install_does_not_write_through_tool_dir_symlink`（`read_screen_skill.rs`） | `.cursor` がシンボリックリンクなら置かない | MCP-02 |
| `mcp_stdio_mode_requires_only_flag` | 引数が `--mcp` だけのとき MCP 起動になる | MCP-01 |
| `tools_list_exposes_screen_tools` | `tools/list` が `open_windows`、読み取り 7 ツール（省略できる `window`）、`selected_bubbles`、`current_schedule`、`replace_schedule` を返し、`screen_context` が無い。`selected_tasks` は1件でも配列で、選択数が不明なときはこちらを使うと説明し、`selected_task` は不明なとき `selected_tasks` を使うと説明する。読み取り 8 ツール（`open_windows` を含む）の説明末尾に「判断の手順は schedule-talk スキルにある。」がある。`replace_schedule` の説明にはその一文が無い。`edit_plan` と `replace_schedule` の説明に、タスクが2件以上変わった成功のあと LLM が `explain_view` と `explain_overlay` の両方で示しチャットでも説明する旨がある。`consultation-flow.md` に「計画を変えたあとの説明」があり、2件以上のとき `explain_overlay`（`summary` と `marks` の `kind: change` など）を必須とする旨、パス無しの差分と削除 id を `explain_view` に渡さない旨がある。`read-screen` スキルに手順の重複が無い。`point-by-appearance.md` に見た目で指す条件の連続した文があり、それらの文は MCP の説明と `read-screen` スキルに無い。「色を選ぶ材料は description」は `screen-judgment.md` にあり `read-screen` に無い（MCP の `selected_task` 等の説明には従来どおりある）。読み取り 3 ツールの説明に `view`、`view.milestoneGuideLines`、折りたたみでタスクを減らさない旨、自動表示サイズの effective、システム配色の effective、ステータス色を id の材料にしない旨がある。`set_view` の説明に `milestoneGuideLines` が無い。`point-by-appearance.md` に縦点線の読み方がある。`replace_schedule` の説明に繋がりの規則（`predecessors とは別`、`繋がりの話でない更新では`、`残ったタスク同士はつなぎ直さない` など）がある。`current_schedule` の説明に `connections` と、タスク読み取りには載らない旨がある | MCP-01 |
| `build_mcp_open_windows_orders_live_and_sets_front`（`window_session.rs`） | 生きているラベルだけを記録順に並べ、`file`・`folder`・`front` を付け、絶対パスを含めない | MCP-01 |
| `build_mcp_open_windows_omits_home_path_segments`（`window_session.rs`） | ホーム配下のパスでも `file`・`folder` は末尾と親だけ。JSON に `/Users` などを含めない | MCP-01 |
| `resolve_mcp_label_with_override_absent_matches_front_resolution`（`window_session.rs`） | `window` 省略時の送り先は `resolve_mcp_screen_window_label` と同じ | MCP-01 |
| `resolve_mcp_label_with_override_ignores_front`（`window_session.rs`） | `window` 指定時は前面でなくそのラベル。無いラベルは前面へ倒さない | MCP-01 |
| `screen_tool_parses_window_on_open_windows_for_rejection`（`screen_cli.rs`） | `open_windows` に `--window` を解析し、失敗文を返す | MCP-02 |
| `screen_tool_parses_window_on_replace_schedule_for_rejection`（`screen_cli.rs`） | `replace_schedule` に `--window` を解析し、失敗文を返す | MCP-02 |
| `screen_tool_accepts_read_window_flag`（`screen_cli.rs`） | `--screen <読み取り> --window <label>` を受け付ける | MCP-02 |
| `screen_tool_rejects_window_on_open_windows`（`screen_cli.rs`） | `open_windows` に `--window` は付けない | MCP-02 |
| `screen_tool_rejects_window_on_replace_schedule`（`screen_cli.rs`） | `replace_schedule` に `--window` は付けない | MCP-02 |
| `mcp_socket_lives_in_app_data` | Unix のソケットはアプリデータ直下 | MCP-01 |
| `mcp_pipe_name_includes_identifier_and_sid` | Windows のパイプ名に identifier と SID が入る | MCP-01 |
| `pipe_roundtrips_length_prefixed_frame` | Windows の名前付きパイプで長さ付き JSON が往復する | MCP-01 |
| `skips_new_listener_when_pipe_is_alive` | 接続できるパイプは取り替えない | MCP-01 |
| `open_pipe_client_with_retry_waits_for_busy_pipe` | 使用中の名前付きパイプは接続を試し直し、解放後に繋がる | MCP-01 |

## 自動テストが無いところ

次のモジュールには、専用のテストが無い。一部は他のテストから間接的に使われる。

| モジュール | 状態 |
| --- | --- |
| `dependencies.ts` | 破綻の境界と系統は未テスト。線の追加、除去、当たり、見えている行のリンク（`outline` のタスク含む）はテストしている。循環の検出は、`taskEditCycles.test.ts` が `scheduleSemantics.ts` 側でもテストしている |
| `timeline.ts` | ズーム段階は未テスト。期限超過とイナズマ線は `statusCatalog.test.ts` から `isOverdue` と `lightningDate` を間接的にテストしている |
| `src/features/milestone/model/milestones.ts` | マイルストン超過は未テスト。追加・編集・削除とグループ生成はテストしている |
| `rows.ts` | ノート、マイルストン、確度以外の絞り込み、`computeVisibleRows`、折りたたみは未テスト。追加と複製で外す絞り込みはテストしている |
| `exportFilename.ts` | 未テスト。Rust 側が似たファイル名処理をテストしている |
| `scheduleFile.ts` | Tauri とブラウザの I/O は未テスト |
| `tasks.ts` | 末尾への追加と削除は未テスト。複製の直後挿入と先行の写しはテストしている |
| `validationMessages.ts` | 文言の組み立ては未テスト |
| `errors.ts` | `errors.test.ts` が `errorMessage` をテストする |
| `timelineVisibleDays.ts` | 未テスト |
| `layoutSizes.ts` | `layoutSizes.test.ts` がヘッダー高さ（40px 基準と `scaledChartHeaderHeight` との一致）とマイルストンバンドの画面外カリング余白（40）をテストしている |
| `src/components/`、`src/hooks/`、`App.tsx` | 検索、絞り込み、エラー表示、メニュー、パレット、ショートカットの DOM は `searchErrorKeys.dom.test.tsx` がテストしている。設定、階層、差分列の DOM は `settingsHierarchyDiff.dom.test.tsx` と `settingsDesktopChrome.dom.test.tsx` がテストしている。Issue #548 の `App.dom.test.tsx` は `App.tsx` 配線上で workspace 操作と外部反映を mock の Tauri・ディスクで見る。`App.flows.dom.test.tsx` は同じ条件でパレット、保存、取り消し、設定、書き出しなどの配線を追加で見る。`settingsHierarchyDiff.dom.test.tsx` はハーネス上の部品を見ており、`App.tsx` への配線までは見ない。Konva の描画、Tauri のダイアログ、ファイルの監視は手で確かめる。キーの判断、チャートの当たり、保存の直列化、起動の世代、監視の停止は純粋関数としてもテストしている |

足すなら、手間のわりに効果が大きい次の順がよい。

1. `dependencies.ts`。破綻の境界（同じ日は破綻でない）と系統
2. `timeline.ts`。ズーム段階（期限超過とイナズマ線は `statusCatalog.test.ts` で一部あり）
3. `rows.ts`。担当、ステータス、期限、破綻の組み合わせ
4. `tasks.ts`。追加時に外す絞り込みと、削除時の先行の除去

## テスト環境とデータ

| 環境 | 用途 |
| --- | --- |
| デスクトップ版（Ubuntu、Windows。macOS はローカルビルド） | ダイアログ、監視、控え、閉じる確認、インストーラ |
| ブラウザ版（`npm run dev`） | ファイル選択、ダウンロード、localStorage |
| 配布物 | Release の deb と NSIS。CSP は本番ビルドで意味を持つ |

| データ | 内容 | 自動で見るか |
| --- | --- | --- |
| `src/sample/schedule.ts` | タイトル「AI活用PoC推進プロジェクト」。マイルストン 3、カテゴリ 5、グループ 11、タスク 16。割り当てなし 3、ノート 1。前後関係に循環は無い | `npm run check:schedule` |
| `src/sample/members.ts` | メンバー 4人 | 専用の check は無い。初回の起動時に、カタログとして一度だけ入れる |
| `examples/playground.schedule.json` | サンプルと同じタスク構成（ノート無し）。マイルストン帯は3グループ・長い名前・同日重なり用。`tsx scripts/write-playground-schedule.ts` で再生成 | 引数なしの `check:schedule` では見ない |
| `e2e/browser-regression/fixtures/chart-space-milestone-matrix.schedule.json` | 画面行列のマイルストン試験だけが開く。`examples/playground.schedule.json` と同構成で、契約締結は `2026-09-24`、データ連携試験完了・UAT開始宣言・ステークホルダー合意形成は `2026-10-17`、他マイルストン日付は playground と同じ。期待の横位置の `scrollX` は `.timeline-body` の `data-timeline-scroll-x` から読む | 引数なしの check では見ない |
| `examples/playground.members.json` | サンプルと同じ4人 | `npm run check:members` |
| `examples/jp-2026.calendar.json` | 土日と、非稼働日 18件。振替出勤は空 | `npm run check:calendar` |
| `examples/lightning/workspace.json` | 四つの扱いと一覧に無い `id` の折れと赤。開始前・期間中・終了後は今日が 2026-10-23 から 2026-11-01 のあいだ。終了が今日の行は 2026-10-25 | 引数なしの check では見ない |
| `examples/hierarchy/levels-2.schedule.json` | 2段の `levels` と `outline` | `npm run check:schedule -- examples/hierarchy/levels-2.schedule.json` |
| `examples/hierarchy/levels-3.schedule.json` | 3段の `levels` と `outline` | `npm run check:schedule -- examples/hierarchy/levels-3.schedule.json` |
| `examples/hierarchy/levels-4.schedule.json` | 4段の `levels` と `outline` | `npm run check:schedule -- examples/hierarchy/levels-4.schedule.json` |
| `examples/hierarchy/levels-5.schedule.json` | 5段の `levels` と `outline` | `npm run check:schedule -- examples/hierarchy/levels-5.schedule.json` |
| `examples/fields.schedule.json` | 合成キー `sample_*` の値。タスク 2 件（値あり・値なし） | `npm run check:schedule -- examples/fields.schedule.json` |
| `examples/fields/sample.fields.json` | プラグイン ID `sample` の定義 5 件 | `npm run check:schedule -- examples/fields/sample.fields.json` |
| `examples/fields/workspace.json` | 上記スケジュールと拡張を束ねる設定ファイル | 手動（FILE-10） |
| `examples/connections/schedule.json` | VIEW-15 用。重なる組、離れる組、斜め、あいだの棒、一つから複数、塗った行、端が塗ってある組 | `npm run check:schedule -- examples/connections/schedule.json` |
| `examples/connections/workspace.json` | 上記スケジュールと色の一覧を束ねる設定ファイル | 手動（FILE-10、VIEW-15） |

壊れた JSON は、必須項目を消すか、schemaVersion を 2 にして作る。外部からの書き換えは、開いたファイルを別のエディタで保存して作る。

## 画面なしの操作列

`src/test/headlessScheduleSession` は、起動中の窓を使わない。見本を一時ファイルへ書き、`edit_plan` と履歴は MCP と同じ実行関数を呼ぶ。保存はダイアログを通さず、アプリが書くのと同じ JSON をそのファイルへ置く。タスク、カテゴリ、グループ、マイルストンの追加は、画面が呼ぶ関数のあと、同じ履歴の確定を使う。`run` では `deleteTask`、`commitDocument`（画面と同じ確定。`pushDocumentHistory` で履歴へ積む。選択の整理と説明セッションの消去は画面の `useScheduleDocumentCommit` が行い、この実行器は行わない）、`insertValidatedTask`、`removeGroup`、`apply_explanation_pattern`、`setTitle`、`setDetailPanelEditing` なども呼べる。

この自動テストで見るのは、次である。

- 日付を2件ずらすと未保存の差分が出て、保存するとファイルが変わり、差分が消える
- 保存したあとの変更を、取り消しとやり直しで、保存済みの JSON に戻せる
- タスクを足して別のグループへ移し、保存したファイルに残る
- マイルストンを足して消し、取り消しで戻して保存する。削除で他タスクの `milestoneId` が外れ、取り消しで戻る
- 空のカテゴリと、空で唯一ではないグループを消し、取り消しで戻る
- 終了が開始より前の期間、ドラッグ中の更新、タスクのあるカテゴリの削除は拒否され、ファイルは変わらない
- 保存して読み直し、もう一度保存しても中身は同じ
- 2件の日付変更のあと、説明用の絞り込みと半透明が両方ある
- 繋がりの追加・ラベル変更・組の削除、複製と一括編集で繋がりが増えないこと、破綻系統で接続だけの行が出ないこと
- 拡張項目の入力とカテゴリへの反映、見本外の階層保存、`levels` の段数だけ変える保存の拒否
- 複製で写る項目と元タスクの先行、説明オーバーレイの消去、絞り込みで隠したタスクの日付変更が差分テキストに残ること
- 未割当タスクの保存ファイルは `assigneeId: null` であり、メモリ上の `assigneeIds` は空配列のまま往復する

まだ手で見るのは、バーのドラッグ、削除の確認ダイアログ、IME、描画のずれ、本物の LLM の文、起動直後の実ドラッグ、右クリック直後のポインタである。

## 手動テストケース

手動の通しは [regression.md](regression.md) にまとめた。既存ケースの全文は [regression-tc.md](regression-tc.md) にある。ここには同じ表を重ねて置かない。新しい手動ケースは regression-tc.md と `docs/regression-tc-ids.txt` に足し、`npm run check:regression-coverage` が通ることを見る。

人が必ず行う範囲は [regression.md](regression.md) の「実施範囲の索引」と「結果の記録」を正とする。旧い短い通し（RG-S2 から RG-S4 を一括で回す定義、目安 約 22 分・手順 72）は必須範囲の定義ではない。代表手順 62 と全体目安 約 2 時間 10 分は [regression.md](regression.md) の見積と同じで、実測ではない。Windows と macOS の所要時間は未測定である。自動化予定、保留、未検証、対象外が残るあいだは、この通しを終えても全機能を確認し終えたことにはしない。自動は、その前に regression.md の「自動を先に流す」を実行する。前提に書いていないときはデスクトップ版のサンプルから始める。TC-MCP-01、TC-MCP-01b、TC-MCP-01c は macOS だけ実機確認済みで、Ubuntu と Windows は未確認である。TC-MCP-01k から TC-MCP-01o は本物のチャットで判定し、未提供の値の補完や色だけの id 選択は失敗である。ブラウザ版では TC-SYNC-01c を加え、TC-SYNC-03 は対象外である。

## リリース前確認

各 OS の配布物で、次を上から実行する。番号の手順と期待は [regression-tc.md](regression-tc.md) のその ID である。macOS（Apple Silicon）は GitHub Releases の dmg で同じ項目を見る。Intel Mac や開発中は、確認に使う Mac の上でビルドしたアプリでも同じ項目を見る。ブラウザ版では TC-SYNC-01c を加え、TC-SYNC-03 は対象外にする。

1. TC-FILE-01 でサンプル以外を開く
2. TC-EDIT-02 で移動し、TC-EDIT-10 で戻す
3. TC-FILE-02 で保存する
4. TC-FILTER-01 と TC-FILTER-08 で絞る
5. TC-EXPORT-01 で SVG を保存し、そのファイルを開いて行が描かれていることを見る
6. TC-SET-02 でメンバー名が出ることを見る。TC-SET-08 でステータス一覧が効くことを見る
7. TC-SET-03 で非稼働日が塗られることを見る
8. TC-SYNC-01 で、別のエディタで保存した内容が画面に反映されることを見る
9. TC-SYNC-03 と TC-SYNC-03r で未保存の復元を、TC-SYNC-03d で保存済みの開き直しを見る。TC-WIN-01 で別ウィンドウ、TC-WIN-02 で他ウィンドウの知らせ（隅に「確認待ち」が短く出てすぐ消え、押しても確認を出したウィンドウは前面にならない）、TC-WIN-03 で配色と更新確認だけが揃い、使用中の一覧・稼働日と表示サイズ・密度・イナズマ線・左一覧の列と幅がウィンドウごとに残ることを見る（TC-WIN-03c で閉じた窓の表示設定が捨てられること）。TC-WIN-03b で同じファイルの絞り込みが揃わないことを見る。TC-EXPORT-05c で Excel の列チェックが窓ごとに残ることを見る。TC-FILE-08 と TC-WIN-04 は手元の OS で `npm run tauri dev` を使って見る
10. TC-VIEW-05 と TC-VIEW-07 で赤とイナズマ線を見る
11. Ubuntu では deb のインストールと起動を見る。Apple Silicon の Mac では dmg のインストールと起動を見る（TC-SET-06u）。`SHA256SUMS` と dmg の SHA-256 を照合するときは、ダウンロード先を `$TMPDIR` などターミナルが書き込めるフォルダへコピーしてから `shasum -a 256` する。`Downloads` だけで `Operation not permitted` が出たときは、macOS がターミナルへそのフォルダへのアクセスを拒否している可能性がある（**未確認**）。コピーして再試行し、その拒否だけを製品の否と記録しない。安定版の Release 後、Windows では Store の更新、実行エイリアス、更新欄、MCP のエイリアスを見る。Pre-release では NSIS が署名されていること（ジョブログ）、`schedule-viewer-codesign.cer` があること、証明書を二つのストアへ入れた PC で発行元が `schedule-viewer` になること、入れていない PC で SmartScreen の確認が出ることを見る。Pre-release では、項目 16 の `updater-X` / Latest の確認は対象外である
12. その Release の `SHA256SUMS` を、Release ページのファイル一覧からダウンロードしてテキストとして開く。ブラウザでダウンロード URL を開いてもページは表示されず、添付として保存される。`curl -fsSL` で取るときは `$TMPDIR` など書き込める場所へ保存する。本文に deb、dmg、`latest.json`、Windows 向けの `latest-windows-x86_64.json`（または同等の名前）の行があること、および dmg などのハッシュが手元のコピーと一致することを見る。安定版では、その Release に添付した `latest.json` に `linux-x86_64` と `darwin-aarch64` があることも見る。Pre-release では `windows-x86_64` も `latest.json` に含まれる
13. 安定版の Release 本文にダウンロード手順とその版の CHANGELOG 節の本体（版見出しは無い）があり、番号がある項目の `(#番号)` がリンクになっていることを見る。番号が無い項目は本文のまま載る。CHANGELOG にその版の節が無いときは本文ジョブが失敗し、本文はダウンロード手順のまま残る。`[Unreleased]` と前の版の節は載らない。Pre-release の本文は確認用の短い文だけで、CHANGELOG 節は無い
14. TC-SET-06b から TC-SET-06q で自動更新、手動確認、Pre-release 保存、設定の変更履歴を見る（新しい Release が無いときは TC-SET-06e は Release 公開後に見る）
15. この仕組みを初めて使う Pre-release では、Windows に Pre-release を入れたあと、安定版は Microsoft Store から入れ直すことを確認する
16. **安定版のみ**。Release 後、`checksums` が、その版のメジャー用 `updater-1` または `updater-2` など（文書上の `updater-X` は `X` をメジャー番号に読み替える）の `latest.json` を更新していることを見る。URL に文字どおり `updater-X` を入れてはいけない。存在しないタグへの要求は 404 となり、非公開資産の拒否と同じ応答に見える。**Pre-release ではこの項目は対象外**である。`updater-1` が指す 1.x 安定版や、GitHub の Latest が 1.x のままであることは、2.0 Pre-release の失敗ではない。`updater-2` は 2.0 安定版を出したときに作られる。より大きいメジャーの安定版が無いときだけ、その版が Latest になる
