# テスト仕様

何を自動で確かめ、何を手で確かめるかを定める。機能 ID は [外部仕様](external-spec.md#機能) のものである。`npm test` の node:test（`scripts/*.test.mjs`）と Vitest（`src/**/*.test.ts` および `src/**/*.test.tsx`）の試験は、[自動テスト一覧](#自動テスト一覧) には書かず、試験の直前に置いた `// feature: <機能ID>` で識別する。Rust の単体試験と統合試験（`src-tauri` の `#[test]`）は、下の [Rust 表](#rust) に試験名と確認内容を書き、かつ直前に `// feature: <機能ID>` を置く。統合試験は `src-tauri/tests/mcp_stdio_client.rs` と `src-tauri/tests/mcp_running_app.rs` を含む。

自動で試験を足すときは、次のとおりである。

すべての自動試験の直前に `// feature: <機能ID>` を置く（複数 ID はカンマ区切り。例: `// feature: VIEW-16, MCP-01`）。Vitest では `it` / `test` / `it.each` / `test.each` の直前、Rust では `#[test]` など属性の塊の直前。`// spec:` とは別行にし、同じ行に混ぜない。機能 ID は [外部仕様](external-spec.md#機能) の ID に合わせる。node:test と Vitest の試験名は一覧に載せない。Rust の `#[test]` は [Rust 表](#rust) に、関数と同名の試験名列で足す。

## 方針

自動テストの対象は、共有 `src/model/` と各 `src/features/<feature>/model/` の純粋関数（マイルストーンを含む）、Rust 側のパス検査、および `src/**/*.test.tsx`（jsdom）で描くコンポーネントの DOM 特性である。吹き出しの機能シナリオ試験は `src/features/speech-bubble/feature-tests/` と回帰ピン用の `src/features/speech-bubble/feature-tests/regression/`、マイルストンの主 FT は `src/features/milestone/feature-tests/`、行の主 FT は `src/features/row/feature-tests/`、CSS の構造ガード試験は `src/features/speech-bubble/guards/` に置く。TypeScript の構造ガードは ESLint が見る。Konva の描画、Tauri のダイアログ、ファイルの監視、配布物は、手で確かめる。

どの機能 ID も、自動テストか下の手動テストケースの少なくとも一方に対応づける。

## テストの種類と実行方法

リポジトリ直下で実行する。Node.js 24 が必要である。Rust のテストには 1.98.1 と、[開発ガイド](development.md#ubuntu) のシステムパッケージも要る。

| 種類 | コマンド | 見ているもの |
| --- | --- | --- |
| node:test | `npm test` の中の `node --test scripts/*.test.mjs` | `scripts/*.test.mjs`。操作マニュアルサイトは、同じページ内の `#見出し` をその HTML の見出し id と照合する |
| Vitest（Node） | `npm test` | `src/**/*.test.ts`。環境は Node。先に検証器を生成する |
| Vitest（jsdom） | `npm test` | `src/**/*.test.tsx`。jsdom と Testing Library。React コンポーネントの DOM 特性（Issue #490、C3 のあと） |
| Rust | pull request の CI では `cargo test --locked --lib --test mcp_stdio_client`（`src-tauri`。Linux は xvfb 不要）。`tests/mcp_running_app.rs` の通過が期待できる試験は Release ワークフローで `cargo test --test mcp_running_app`（Issue #672）。`#[ignore]` 8 本は夜間の Browser regression ワークフローで `--ignored` を付けて回す。手元の Linux で当該ファイルを回すときは `xvfb-run -a` | `lib.rs`、`json_skills.rs`、MCP 関連のパスとフレーム検査、`tests/mcp_stdio_client.rs` の標準入出力と `--screen` CLI（GUI 不要）、`tests/mcp_running_app.rs` の起動中 GUI 向け MCP 統合試験（Linux は試験用 Vite がポート 1420 で応答することと `DISPLAY` を要する。Windows の Release・夜間ジョブは `npm run build` のあと dev プロファイルで `cargo test --test mcp_running_app --features tauri/custom-protocol` とし、埋め込み `dist/` を読む。起動待ちは、前面の `current_schedule` にシードタスクが載り、開いている全窓が起動復旧を終える（`startupSettled=true`）まで） |
| ESLint | `npm run lint` | `src` と `scripts` の TypeScript。`dist`、`src-tauri`、`mockup`、`.cursor` は対象外。共有 `src/model/**` は hooks / components / operations を import しない。共有 `src/hooks/**` は components を import しない。共有 `src/operations/**` は hooks / components を import しない（機能の hooks / components を含む）。`src/features/<feature>/model/**` は機能と共有の hooks / components / operations を import しない。`src/features/<feature>/hooks/**` は機能・共有の components を import しない。`src/features/<feature>/operations/**` は hooks / components を import しない。各 `src/features/<feature>/` の外からは当該機能の公開モジュールだけ import できる（正本は [eslint.config.js](../eslint.config.js)）。機能間では他機能の公開 `model/` のみ import でき、`hooks/` と `components/` のクロス機能 import は禁止である。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。`src/features/row/` と `src/features/sidebar/` の本番ファイルには `chart-space/no-scroll-y-math-outside-helper` だけが掛かる。試験ファイルは対象外である。正本は [eslint.config.js](../eslint.config.js)。警告の上限を超えると失敗する。上限は [package.json](../package.json) の `lint`（`--max-warnings`） |
| MCP ツール名 | `npm run check:mcp-tool-names` | `mcpToolNames.ts` と `mcp_tool_names.rs` の集合が一致すること |
| 操作の入口表（段階2） | `npm run check:operation-entries` | `operation-entries.md` 主表の各列とソースカタログ（`operationEntryCatalog.ts`）の機械照合。操作 ID のすべてに右クリック用ラベルがあること（P-CI-06） |
| エージェント向け文書 | `npm run check:agent-docs` | 根の `AGENTS.md`、`docs/agents-*.md`、`docs/architecture-principles.md`、`docs/feature-notes/*.md`、`.cursor/rules/*.mdc`、各スキルの `SKILL.md` とスキル直下の `reference.md` と `references/*.md`、`src/features/*/AGENTS.md`、`src/features/*/docs/*.md`、`src/shared/AGENTS.md`、`src/shared/chart-space/AGENTS.md` の相対リンク（ファイルまたは既存ディレクトリ。`#` アンカーは見ない）。コードフェンス内とインラインの `` `...` `` 内は無視。`[text][ref]` 形式と HTML の `href` は見ない。`SKILL.md` の frontmatter に空でない `name` と `description`。スリム化した `implement-change`（入口 `SKILL.md` に `## 着手前` と `## 完了条件`、四つの `references/*.md` に各見出しが1回、入口から四ファイルへリンク）と `review-pr`（`SKILL.md` と `reference.md`。`review-implementation` ディレクトリは無いこと）の骨格。自動検査が無い普遍規則の文言（`keyCode` 229、blur、4.5:1、`:root`、表示モードとの交点、P-AG-04、ゾーンを主語、状態機械、REVIEW.md の指摘、足さない判断だけを書いて完了にしない など）が implement-change か `docs/feature-notes/` に残っていること。`review-pr/reference.md` は「表示モードとの交点」で意図した「対象外」「未記載」以外の空マスを見ること。builder と review-pr は索引の領域メモから feature-notes を読むこと。各 `src/features/<feature>/` と `src/shared/chart-space/` の索引対象ファイルは先頭に `// 責務:` 行が要り、当該 `src/features/<feature>/AGENTS.md` または `src/shared/chart-space/AGENTS.md` のマーカー囲み「ファイル索引」がそれと一致すること。`alwaysApply` ルールと根の `AGENTS.md` のバイト数を標準出力へ出す。ファイル名が `AGENTS.md` のものだけを対象に、根は 12,000 バイト、各 `src/features/*/AGENTS.md` と `src/shared/AGENTS.md` と `src/shared/chart-space/AGENTS.md` は 16,000 バイトまで（生成物の `ft-map.md` や how-to の manual 写しは対象外）。同じ `AGENTS.md` だけを対象に、`PR` と数字の組（`#` や全角 `＃` が間にあっても落ちる）・`フェーズ分け`・`全4本の PR` が無いこと（`Issue #490` は対象外） |
| 回帰の対応 | `npm run check:regression-coverage` | 全機能の見出し、操作名、MCP ツール名、既存の手動ケースが [regression-matrix.md](regression-matrix.md) と [regression-tc.md](regression-tc.md) の項目と一致すること。対応表と付録の行は `|` で閉じ、閉じたあとに引用を続けないこと。注記の一部分では通さない。自動済みのテスト名と、番号付き手順の操作と期待が実在すること。付録 ID の追加と削除は、検査スクリプトの承認済みハッシュを変える。一部自動は計算だけが既存のテストで、残りは自動化予定か手動のままである。自動化予定と手動のままは合格にしない。振る舞いの正しさは保証しない |
| 吹き出し FT 対応表 | `npm run check:speech-bubble-ft-map` | 仕様単位カタログの正本は [spec-units.json](../src/features/speech-bubble/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下と、機能外の主 FT 9 ファイル（`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`）の `// spec:` 注釈。カタログの検証（`fivePlaces` は `required` か `n/a` のみ。`representative` は不可）、未知の仕様単位 ID、カタログ各行の主 FT または `noMainFtReason`、`fivePlaces=required` の5か所カバレッジ（主 FT の試験名トークンで sidebar／bar／milestone／predecessor／connection が揃うか、試験本体の `for…of` が解決した配列に実際に5か所（`sidebar/row` は sidebar とみなす）を含みループ変数を本文で参照する場合、同ファイルの参照ヘルパー本文の AST 上の文字列リテラル・識別子で5か所が揃うこと。コメントは場所トークンに数えない。試験名の `FivePlaces` などの部分一致では飛ばさない）、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) との一致（`npm run generate:speech-bubble-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 68 / 64 / 11 / 36 / 37 の5行）。上記 9 ファイルが `docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| マイルストン FT 対応表 | `npm run check:feature-ft-map`（マイルストン分） | 仕様単位カタログの正本は [spec-units.json](../src/features/milestone/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `src/features/milestone/feature-tests/` 直下と、`feature-tests/` 外の主 FT 6 ファイル（`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/milestone/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 37 / 29 / 0 / 0 の4行）。上記 6 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 行 FT 対応表 | `npm run check:feature-ft-map`（行分） | 仕様単位カタログの正本は [spec-units.json](../src/features/row/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `src/features/row/feature-tests/` 直下と、`feature-tests/` 外の主 FT 9 ファイル（`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/row/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 25 / 21 / 0 / 0 の4行）。上記 9 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| タスク棒 FT 対応表 | `npm run check:feature-ft-map`（タスク棒分） | 仕様単位カタログの正本は [spec-units.json](../src/features/bar/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 13 ファイル（`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/bar/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 32 / 30 / 0 / 0 の4行）。上記 13 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 左一覧 FT 対応表 | `npm run check:feature-ft-map`（左一覧分） | 仕様単位カタログの正本は [spec-units.json](../src/features/sidebar/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 6 ファイル（`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/sidebar/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 18 / 18 / 0 / 0 の4行）。上記 6 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 親バー FT 対応表 | `npm run check:feature-ft-map`（親バー分） | 仕様単位カタログの正本は [spec-units.json](../src/features/summary-bar/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 4 ファイル（`src/features/summary-bar/model/summary.test.ts`、`src/features/summary-bar/model/htmlSummaryBar.test.ts`、`src/features/summary-bar/model/excelSummaryBar.test.ts`、`src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/summary-bar/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 15 / 15 / 0 / 0 の4行）。上記 4 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| イナズマ線 FT 対応表 | `npm run check:feature-ft-map`（イナズマ線分） | 仕様単位カタログの正本は [spec-units.json](../src/features/lightning-line/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 5 ファイル（`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/lightning-line/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 22 / 22 / 0 / 0 の4行）。上記 5 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 前後（VIEW-08）と繋がり（VIEW-15）の依存線 FT 対応表 | `npm run check:feature-ft-map`（前後（VIEW-08）と繋がり（VIEW-15）の依存線分） | 仕様単位カタログの正本は [spec-units.json](../src/features/dependency-line/docs/spec-units.json)。主 FT と仕様単位の対応の正本は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 16 ファイル（`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`）の `// spec:` 注釈。カタログの検証、未知の仕様単位 ID（全機能カタログ ID の和集合）、カタログ各行の主 FT または `noMainFtReason`、`regression/` と `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` 先頭列の読取、生成 [ft-map.md](../src/features/dependency-line/docs/ft-map.md) との一致（`npm run generate:feature-ft-map` で再生成すべき鮮度）。定量表の件数と実数の一致（いま 84 / 84 / 0 / 0 の4行）。上記 16 ファイルが機能 `AGENTS.md`、`docs/testing.md`、`docs/architecture-principles.md`、`docs/development.md`、本表、`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない |
| 機能 FT 対応表（汎用コマンド） | `npm run check:feature-ft-map` | `src/features/<feature>/docs/spec-units.json` がある機能を順に検査する。吹き出し向けの詳細は上の吹き出し FT 対応表の行、マイルストン向けはマイルストン FT 対応表の行、行向けは行 FT 対応表の行、タスク棒向けはタスク棒 FT 対応表の行、左一覧向けは左一覧 FT 対応表の行、親バー向けは親バー FT 対応表の行、イナズマ線向けはイナズマ線 FT 対応表の行、前後（VIEW-08）と繋がり（VIEW-15）の依存線向けは前後（VIEW-08）と繋がり（VIEW-15）の依存線 FT 対応表の行が正本である。`// spec:` の未知 ID は全カタログ ID の和集合で判定する。`check:speech-bubble-ft-map` は吹き出しのカタログだけを未知 ID の判定に使う。振る舞いの正しさは保証しない |
| 仕様 ID の持ち主 | `npm run check:spec-id-owners` | [external-spec.md](external-spec.md) の行頭 `###` 機能 ID のうち、いずれの `src/features/*/docs/spec-units.json` の `featureId` にも載っていない ID と、同じ ID の見出しが 2 回以上ある重複を標準出力へ出す。未掲載や重複があっても終了コードは 0 である。最終段階では持ち主の無い ID を 0 件にすることが目標だが、現時点では失敗条件にしない。FILTER-13 の重複見出しは一覧に出すだけで、見出し自体を直すのは段階 3 で filter を移すときである |
| 循環 import | `npm run check:madge-circular-baseline` | madge とベースライン JSON の一致。**CI frontend で失敗扱い** |
| 重複（警告） | `npm run check:architecture-warn` | jscpd のみ。重複率の上限を超えても CI では失敗にしない。上限は [scripts/check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold` |
| カバレッジ | `npm run test:coverage` | Vitest coverage。閾値を下回ると CI で失敗する。数値は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds`。上げ方と緩和時の記載は [開発ガイド](development.md) |
| 型検査 | `npm run typecheck`（`tsc --noEmit`）。`npm run build` は本番ビルドを含む | `src` |
| Clippy | `cd src-tauri && cargo clippy -- -D warnings` | Rust。警告をエラーにする |
| スケジュール検証 | `npm run check:schedule` | 引数なしなら `src/sample/schedule.ts` |
| カレンダー検証 | `npm run check:calendar` | 引数なしなら `examples/jp-2026.calendar.json` |
| メンバー検証 | `npm run check:members` | 引数なしなら `examples/playground.members.json` |
| 機能 ID の仕様表示 | `npm run spec:show -- <機能ID>` | [external-spec.md](external-spec.md) の該当 `###` 節、仕様単位、主 FT、当該 ID の `// feature:` 注釈付き試験（機能 ID の試験（// feature:））、関連ファイルを出す。関連ファイルには、これまでの関連文書に加え、その ID の `// feature:` がある試験ファイルも含める。同じ ID の見出しが複数あるときは全部。MCP-01 は分割せずその節をそのまま出す。未知の ID は終了コード 1 |
| 機能 ID の `// feature:` 注釈 | `npm test` の中の `node --test scripts/*.test.mjs`（`scripts/check-feature-annotations.test.mjs`） | 合否の正本はソース（`src`・`scripts`・`src-tauri`）の試験名と `// feature:` 注釈。[external-spec.md](external-spec.md) の各機能 ID が `// feature:`、いずれかの `spec-units.json` の `featureId`、または [regression-tc.md](regression-tc.md) のいずれかに現れること。各 `// feature:` の ID が external-spec の ID か、検査スクリプトの明示例外であること。`// feature:` 行の直後に試験（`it` / `test` / `it.each` / `test.each` / Rust の `fn`）があること。 |
| バージョン | `npm run version:check` | 5ファイルのバージョン番号と `X.Y.Z` / `X.Y.Z-alpha.N` / `X.Y.Z-beta.N` の形、`tauri.conf.json` の `plugins.updater.endpoints` がそのメジャー用 `updater-X` を指すこと |
| スキル同梱物 | `node --test scripts/how-to-citations.test.mjs` のあと `npm run build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、CI と同じパスで `git diff --exit-code` | 生成前の鮮度と引用、スキーマコピー、検証 bundle、`how-to/manual/` の6ファイルの差分 |

Playwright は手動スクリーンショット用に devDependencies にある。画面コンポーネントの単体 DOM テストには jsdom と `@testing-library/react` を使う（`src/**/*.test.tsx`）。ブラウザ回帰の E2E は `npm run test:browser-regression` で実行する（[development.md](development.md)）。

## ブラウザ回帰

`npm run test:browser-regression` で Playwright が `e2e/browser-regression/specs/*.spec.ts` を実行する（`konva-probe.spec.ts` と `manual-screenshot-only.spec.ts` は別プロジェクト）。機能 ID と `test` 名の対応は `e2e/browser-regression/feature-ids.json` を正本とし、下表はその写しである。DOM 回帰の `AppMenu.recent.dom.test.tsx` も Vitest（jsdom）の試験であり、直前の `// feature: <機能ID>` で識別する。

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

node:test と Vitest の試験名の表は置かない（識別はソースの `// feature:` 注釈）。Rust の `#[test]` だけを次の表に書く。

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
| `dependencies.ts` | 系統は未テスト。破綻の境界、線の追加、除去、当たり、見えている行のリンクは `src/features/dependency-line/` の試験が見る。循環の検出は、`taskEditCycles.test.ts` が `scheduleSemantics.ts` 側でもテストしている |
| `timeline.ts` | ズーム段階は未テスト。期限超過は `statusCatalog.test.ts` から `isOverdue` を間接的にテストしている。イナズマ線の折れ位置は `src/features/lightning-line/model/lightningDate.test.ts` が見る |
| `src/features/milestone/model/milestones.ts` | マイルストン超過は未テスト。追加・編集・削除とグループ生成はテストしている |
| `src/model/taskFilters.ts` | 担当、ステータス、期限、破綻の組み合わせは未テスト。ノート、マイルストン、確度、タグと、追加と複製で外す絞り込みはテストしている |
| `exportFilename.ts` | 未テスト。Rust 側が似たファイル名処理をテストしている |
| `scheduleFile.ts` | Tauri とブラウザの I/O は未テスト |
| `tasks.ts` | 末尾への追加と削除は未テスト。複製の直後挿入と先行の写しはテストしている |
| `validationMessages.ts` | 文言の組み立ては未テスト |
| `errors.ts` | `errors.test.ts` が `errorMessage` をテストする |
| `timelineVisibleDays.ts` | 未テスト |
| `layoutSizes.ts` | `layoutSizes.test.ts` がヘッダー高さ（40px 基準と `scaledChartHeaderHeight` との一致）とマイルストンバンドの画面外カリング余白（40）をテストしている |
| `src/components/`、`src/hooks/`、`App.tsx` | 検索、絞り込み、エラー表示、メニュー、パレット、ショートカットの DOM は `searchErrorKeys.dom.test.tsx` がテストしている。設定、階層、差分列の DOM は `settingsHierarchyDiff.dom.test.tsx` と `settingsDesktopChrome.dom.test.tsx` がテストしている。Issue #548 の `App.dom.test.tsx` は `App.tsx` 配線上で workspace 操作と外部反映を mock の Tauri・ディスクで見る。`App.flows.dom.test.tsx` は同じ条件でパレット、保存、取り消し、設定、書き出しなどの配線を追加で見る。`settingsHierarchyDiff.dom.test.tsx` はハーネス上の部品を見ており、`App.tsx` への配線までは見ない。Konva の描画、Tauri のダイアログ、ファイルの監視は手で確かめる。キーの判断、チャートの当たり、保存の直列化、起動の世代、監視の停止は純粋関数としてもテストしている |

足すなら、手間のわりに効果が大きい次の順がよい。

1. `dependencies.ts`。系統
2. `timeline.ts`。ズーム段階（期限超過は `statusCatalog.test.ts` で一部あり。イナズマ線の折れ位置は `lightningDate.test.ts`）
3. `src/model/taskFilters.ts`。担当、ステータス、期限、破綻の組み合わせ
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
