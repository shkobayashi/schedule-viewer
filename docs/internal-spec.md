# 内部仕様

開発者が構成と処理の流れを追うための文書である。正本はソースコードで、この文書と食い違ったときはコードに合わせる。画面の挙動は [外部仕様](external-spec.md)、ファイルの形は [データ仕様](data-format.md)、仕様を足すときの影響は [機能チェックリスト](feature-checklist.md) にある。

## 全体構成

画面は React で、時間軸は react-konva で描く。ファイルの読み書きは Tauri の Rust 側が行う。Rust は JSON の意味を解釈しない。行の計算は `src/features/row/model/` にあり、書き出すファイルの生成は `src/features/export/model/` にある。カタログの型と検証は `src/core/catalog/` にある。スケジュール文書の型、拡張項目の定義の型、UUID v5、スケジュールのマイグレーション、階層とフィールド正規化、直列化、取り消し履歴、確定と取り消しの型、カテゴリの複製、意味規則は `src/core/schedule/` にある。スキーマから作る検証コードは `src/core/validation/generated/` にある。検証の文言組み立ては `src/core/validation/validationMessages.ts` にある。スケジュール検証も同じ組み立てを直接呼ぶ。

```mermaid
flowchart TD
  components[components と App]
  hooks[hooks]
  model[model の純粋関数]
  ipc[model の I/O ラッパ]
  rust[src-tauri のコマンド]
  components --> hooks
  components --> model
  hooks --> model
  hooks --> ipc
  ipc --> rust
```

| 場所 | 責務 |
| --- | --- |
| `src/app/main.tsx` | React のマウント |
| `src/app/App.tsx` | 画面の組み立て、ダイアログの接続。右クリックメニュー、コマンドパレット、☰、ショートカットの判定、キーボードの購読、macOS メニューは `src/features/commands/` |
| `src/app/useSchedule.ts` | フックの呼び出しと渡し、可視行、またがる配線。文書の状態、選択、確定、取り消し、スケジュール名の確定は `src/features/document/` にある |
| `src/app/useToday.ts` | 今日の日付 |
| `src/app/useScheduleFile.ts` | ファイル操作の組み立て。閉じる待ちは `src/features/window/model/windowCloseCoordination.ts` を読み、登録解除と破棄と残った窓の Tauri 呼び出しは window の io を呼ぶ。登録解除は組み立て側が window の io から渡す |
| `src/app/useSchedulePeerNotice.ts` | 他ウィンドウの知らせ。前面と通知の購読は window の io を呼ぶ |
| `src/app/layout/` | 画面の枠。タイムライン、ツールバー、絞り込みの帯、状態バー、初回案内、更新の知らせ、トースト、画面の上下の組み立て、左一覧、詳細パネル、一括の詳細パネル、差分の帯、画面の中央の組み立て、カタログ編集の覆い、右クリックメニューから末尾までのダイアログの組み立て、タイムラインの表示、パン、ポインタ、スペースキーのパン待ち、編集ダイアログ、設定ダイアログ、変更履歴、デスクトップ向けの設定ボタン |
| `src/app/App.css` | 画面全体のスタイル。1 ファイルのまま `src/app` に置く |
| `src/components/` | 各ダイアログ。左一覧は `src/features/sidebar/`。設定の混合 DOM 試験はここに残る |
| `src/hooks/` | ファイル操作と MCP の混合試験。本番のファイル組み立ては `src/app/useScheduleFile.ts` にある |
| `src/model/` | 表示用の型、検証、座標、カタログの履歴。I/O を持つのは一部だけ。残る Tauri 呼び出しは段階 5 まで残る |
| `src/core/catalog/` | メンバー、カレンダー、ステータス、色、拡張項目、設定ファイルのカタログ型と検証、ステータス・色の参照、稼働日の判定 |
| `src/core/schedule/` | スケジュール文書の型、拡張項目の定義の型、UUID v5、スケジュールのマイグレーション、階層とフィールド正規化、直列化、取り消し履歴、確定と取り消しの型、カテゴリの複製、意味規則 |
| `src/core/validation/` | スキーマから作る単体の検証コードと、検証エラーの文言組み立て |
| `src/shared/chart-space/` | チャートの座標系、レイヤー、寸法トークン。機能フォルダとは別の横断共通レイヤー |
| `src/shared/date/` | 暦日の検証・整形、`clamp`、`roundToDay`、UTC 暦日の差分・加算・ISO 整形。React / Konva / chart-space / model に依存しない葉 |
| `src/shared/design/` | 配色、字体、コントラスト、UI トークン、アプリシェル用 CSS |
| `src/shared/operations/` | 複数箇所が読む操作 ID とラベル。入口定義（いつ出すか、何を呼ぶか）は置かない |
| `src/shared/ui/` | ボタン、ダイアログ枠、閉じるボタン、背景の inert、プリミティブ CSS、メニューの位置とフォーカス、知らせの帯、日付欄とカレンダー、ステータスの選択肢、入力欄の判定と文字選択の止め |
| `src/sample/` | 起動時のサンプル。同梱テンプレートの日付を `SAMPLE_REFERENCE_TODAY` から開いた日までの暦日差だけずらす（`anchorSampleSchedule`）。`App.tsx` は起動時の `todayIso()` で一度だけ載せ、`useToday` が日付変更で更新してもサンプル JSON は作り直さない |
| `src-tauri/src/lib.rs` | ダイアログ、一時ファイルを使った安全な置き換え、アプリデータ、内容ハッシュ、MCP 待ち受け |
| `src-tauri/src/mcp_stdio.rs` | `--mcp` 起動の標準入出力 JSON-RPC（`initialize`、`tools/list`、`tools/call`） |
| `src-tauri/src/mcp_bridge.rs` | アプリデータのローカルソケットと、送り先 webview への `mcp-screen-request`。`open_windows` は Rust だけで一覧を返す。`focus_window` と `minimize_window` も Rust だけで前面操作する |
| `src-tauri/src/mcp_tool_names.rs` | MCP と `--screen` で共通のツール名と、`--window` 拒否文 |
| `src-tauri/src/mcp_app_data.rs` | Tauri を起動せずにアプリデータディレクトリと `mcp.sock` のパスを決める。Windows の名前付きパイプ名も組み立てる |
| `src-tauri/src/mcp_bridge_windows.rs` | Windows の名前付きパイプ待ち受けと `--mcp` からの接続 |
| `scripts/` | 検証器の生成、サンプル検査、バージョン同期、操作マニュアルの GitHub Pages 用サイトビルド |
| `docs/*.schema.json` | JSON Schema の正本 |
| `.cursor/skills/` | LLM 用のスキル。`implement-change` はこのリポジトリの実装手順、`review-project` は全体レビュー、`review-pr` は builder ステップ照合とプルリクエストレビューの手順。`update-schedule-schema` はスケジュール JSON の形を変えるとき。`write-schedule`、`write-members`、`write-calendar`、`write-workspace`、`write-fields` は他のリポジトリへコピーして使う |

依存は上の図の向きだけである。コンポーネントは、モデルの純粋関数を直接呼ぶことがある。`model` はコンポーネントを参照しない。`hooks` は `components` を import しない（Issue #490 PR 1 で ESLint が検査する）。

### 段 8 の自動検査（Issue #490 PR 1）

| コマンド | 内容 | CI |
| --- | --- | --- |
| `npm run check:mcp-tool-names` | `src/features/mcp/model/mcpToolNames.ts` と `src-tauri/src/mcp_tool_names.rs` のツール名集合 | 失敗で止める |
| `npm run check:madge-circular-baseline` | madge 循環と [scripts/madge-circular-baseline.json](../scripts/madge-circular-baseline.json) の一致（`cycles: []` 可）。**CI frontend で必須。循環が 1 件でも増えたら失敗**。意図的に解消・再計測した PR では JSON を同じ変更で更新する | 失敗で止める |
| `npm run lint` | `src/shared/**` は `src/shared/` 以外のアプリのモジュールを import しない（パッケージは対象外）。`src/core/**` は `src/core/` と `src/shared/` 以外のアプリのモジュールを import しない（パッケージは対象外。試験を含む）。chart-space の既存制限（hooks / components / operations、components は `src/model` も）はそのまま残す。共有 `src/model/**` は hooks / components / operations を import しない（各 `src/features/*/hooks`・`components`・`operations` を含む）。共有 `src/hooks/**` は components を import しない（各 `src/features/*/components` を含む）。共有 `src/operations/**` は hooks / components を import しない（各機能の hooks / components を含む）。`src/shared/operations/**` は操作 ID とラベルだけを持ち、`src/shared/` 以外を import しない。`src/features/*/model/**` は機能と共有の hooks / components / operations を import しない。5a で触った機能の `model/` は `@tauri-apps` を import しない。`src/features/*/hooks/**` は機能・共有の components を import しない。5b で触った機能（document、task-edit、hierarchy-edit、row、milestone、dependency-line、speech-bubble、filter）の `hooks/` は、他機能の `hooks/`・`io/`・`components/` を import しない（document の hooks を含む。例外は置かない）。`commands` の `hooks/`・`components/`・`model/`・`io/`・`operations/` は、他機能の `hooks/`・`io/`・`components/` を import しない（例外は置かない）。`src/features/**` は `src/app` を import しない（試験を含む。例外は置かない）。`src/core/**` と `src/shared/**` も、それぞれの既存制限により `src/app` を import しない。段階 6 まで残る `src/hooks/` と `src/components/` は組み立て側として、機能の hooks を読んでよい。`src/features/*/operations/**` は hooks / components を import しない。各 `src/features/<feature>/` の外からは、その機能の公開モジュールだけを import できる（一覧の正は [eslint.config.js](../eslint.config.js)）。機能どうしは、相手の公開 `model/` のみ import 可（`hooks/`・`components/`・`io/` は不可）。`commands` の組み立ては、各機能の公開 `operations/` も読んでよい。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。`src/features/row/` と `src/features/sidebar/` の本番ファイルには `chart-space/no-scroll-y-math-outside-helper` だけが掛かる。試験ファイルは対象外である。バレル `index.ts` は置かない | 失敗で止める |
| `npm run check:architecture-warn` | jscpd の重複 clone。重複率の上限は [scripts/check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold`（循環 import は `check:madge-circular-baseline`） | 警告のみ。上限を超えてもジョブは失敗しない |
| `npm run test:coverage` | Vitest の coverage。閾値は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds`。上げ方と緩和時の記載は [development.md](development.md) | 失敗で止める |

## コードの境界（#436 ステップ 8）

Issue #490 の PR 0–7 と、その後の **カタログ共通化 → `Timeline.tsx` 分割 → `model` 循環解消** は完了済みの履歴である。**この節が層・import・自動検査の正本**である。[AGENTS.md](../AGENTS.md) は 8 原則のみ（分析・作業記録は [agents-d0-inventory.md](agents-d0-inventory.md) §分析）。要約は [agents-agent-index.md](agents-agent-index.md)。リファクタ PR では挙動を変えない（不具合・audit・性能は Issue #491 など別 Issue）。各塊は特性テストを先に足して小 PR に分ける。

| 層 | 置くもの | import してよい先 |
| --- | --- | --- |
| `src/operations/` | いまは空。パレット／☰／macOS ファイルメニューの dispatch は `src/features/commands/model/dispatchPaletteCommand.ts`。操作 ID とラベルは `src/shared/operations/` | hooks / components は import しない |
| `src/app/`、`src/app/layout/`、`src/components/` | 画面の組み立てと枠。操作の**実行**は hooks のコールバック。`src/app` は機能の hooks と components を読める | `operations`（定義）、`hooks`、`model`、機能、`src/core/catalog`、`src/core/schedule`、`src/shared/chart-space/model`、`src/shared/chart-space/components`、`src/shared/date`、`src/shared/design`、`src/shared/operations`、`src/shared/ui` |
| `src/hooks/` | 状態、副作用、ファイル | `model`、`src/core/catalog`、`src/core/schedule`、`src/shared/chart-space/model`、`src/shared/date`、`src/shared/operations`、`operations`（入口定義の参照のみ可）。`components` は import しない |
| `src/model/` | 純粋関数、表示用の型、検証、座標 | 同層の model、`src/core/catalog`、`src/core/schedule`、`src/core/validation`、`src/shared/chart-space/model`、`src/shared/date`、`src/shared/design`、`src/shared/operations`、各 `src/features/<feature>/model/` の公開モジュール（一覧の正は [eslint.config.js](../eslint.config.js)）。`hooks` / `components` / `operations` は import しない。機能の hooks / components / operations は import しない |
| `src/core/catalog/` | カタログの型と検証、ステータス・色の参照、稼働日の判定 | 同層、`src/core/schedule`、`src/core/validation`、`src/shared/date`、`src/shared/design`。`hooks` / `components` / `operations` と機能は import しない |
| `src/core/schedule/` | スケジュール文書の型、拡張項目の定義の型、UUID v5、スケジュールのマイグレーション、階層とフィールド正規化、直列化、取り消し履歴、確定と取り消しの型、カテゴリの複製、意味規則 | 同層、`src/core/catalog`、`src/shared/date`。`hooks` / `components` / `operations` と機能は import しない |
| `src/core/validation/` | スキーマから作る単体の検証コードと、検証エラーの文言組み立て | 生成コードはパッケージのみ。文言組み立ては同層のみ。アプリの他モジュールは import しない |
| `src/shared/date/` | 暦日の検証・整形、`clamp`、`roundToDay`、UTC 暦日の純粋計算 | なし（同層のみ） |
| `src/shared/design/` | 配色、字体、コントラスト、UI トークン、アプリシェル用 CSS | 同層のみ |
| `src/shared/operations/` | 操作 ID とラベル | 同層のみ |
| `src/shared/ui/` | ボタン、ダイアログ枠、閉じるボタン、背景の inert、プリミティブ CSS、メニューの位置とフォーカス、知らせの帯、日付欄とカレンダー、ステータスの選択肢、入力欄の判定と文字選択の止め | 同層、`src/shared/date`、React、react-dom、lucide-react。`model` / `hooks` / `components` / 機能は import しない |
| `src/shared/chart-space/model/` | チャート座標の型、レイヤー定数、寸法トークン、日付と横座標の変換、クライアント変換、縦変換、重ね配置計算 | `src/shared/date/`、同層と、必要なときだけ Konva の型。`src/model` は読まない。機能の hooks / components は import しない |
| `src/shared/chart-space/components/` | Konva の絶対座標ヘルパ（横ドラッグの y 固定）、DOM 重ね部品と Provider | chart-space の model、Konva の型。React を使ってよい |
| `src/features/<feature>/model/` | 機能の純粋関数、型、検証、座標、書き出しの部品（例: 吹き出しは `src/features/speech-bubble/model/`） | 共有 `src/model/`、`src/core/catalog`、`src/core/schedule`、`src/shared/chart-space/model`、`src/shared/date`、`src/shared/design`、他機能の公開 `model/` のみ。同一機能内の hooks / components / operations は import しない。`commands` の model は、他機能の hooks・io・components を import しない |
| `src/features/<feature>/hooks/` | 機能のポインタ、編集、選択ジェスチャなど（例: 吹き出しは `src/features/speech-bubble/hooks/`） | 共有 `model`、`src/core/catalog`、機能 `model`、他機能の公開 `model/`、`src/shared/date`、`operations`（入口定義の参照のみ可）。`components` は import しない。5b で触った機能の hooks は、他機能の hooks・io・components も import しない。`commands` の hooks も、他機能の hooks・io・components を import しない |
| `src/features/<feature>/components/` | 機能の DOM とオーバーレイ（例: 吹き出しは `src/features/speech-bubble/components/`） | `operations`（定義）、機能 `hooks`、共有 `model`、`src/core/catalog`、機能 `model`、機能 `io`、他機能の公開 `model/`、`src/shared/date`、`src/shared/design`、`src/shared/ui`。`commands` の components は、他機能の hooks・io・components を import しない |
| `src/features/<feature>/operations/` | 機能固有の入口定義（例: 吹き出しの右クリックは `src/features/speech-bubble/operations/`、タスク行の右クリックは `src/features/task-edit/operations/`）。右クリック項目の振り分けは `src/features/commands/operations/` | 共有 `model`、`src/core/catalog`、`src/core/schedule`、機能 `model`、他機能の公開 `model/`、`src/shared/operations`（操作 ID とラベル）、`src/features/commands/model/contextMenuTypes`。hooks / components は import しない。`commands` の組み立ては各機能の公開 `operations/` を読んでよい。`commands` の operations は、他機能の hooks・io・components を import しない |

`src/shared/` のファイルは、同じ `src/shared/` の中だけを読む。React や Konva の型などパッケージは読んでよい。chart-space には、これに加えて hooks / components / operations を読まない制限が残る。`src/app` は読まない。

`src/core/` のファイルは、`src/core/` と `src/shared/` の中だけを読む。試験も同じである。パッケージは読んでよい。`src/app` は読まない。

`src/features/` のファイルは `src/app` を import しない。試験も同じである。例外の設定は置かない。

操作の入口を増やす・変えるときは、同じ変更で [operation-entries.md](operation-entries.md) と [feature-checklist.md](feature-checklist.md) の「操作の入口」を更新する。機械検査: `check:mcp-tool-names`、`check:operation-entries`（P-CI-06、段階2。`operationEntryCatalog.ts` と `operationEntryCoverage.mjs` で主表の列とソース由来カタログを照合）、import 境界（`lint`）、循環（`check:madge-circular-baseline`）。

段 8 の実装順序（**C0–C4**、**T0–T5**、**M0–M3b**、Toolbar/FilterPanel、hooks 循環解消）は **完了済み**（Issue #490 段 8 コード整理）。手順の履歴と madge 解消の記録は [model-circular-import-plan.md](model-circular-import-plan.md)。エージェント向け文書の **D0（#525）・D1（#526）・D2（#527）** も完了済み（[agents-d0-inventory.md](agents-d0-inventory.md) §4）。**Issue #553** では、相談モード本文の遅延読み込み（PR #586）、エージェント向け文書の相対リンク・`SKILL.md` の frontmatter・`alwaysApply` と `AGENTS.md` のバイト数ガード（項目7）、品質ゲート数値の正本参照（項目2）、implement-change の再発防止（検査優先、項目8）、段階ログ用実行記録の整形（項目5、PR #588）、読むだけレビュー役（項目4）、implement-change の入口＋references 分割（項目3、PR #592）、項目6（`beforeShellExecution`、PR #591）、implement-change 条項マッピング表（PR #594）が **feature-436 上で** マージ済みである。#553 全体の完了とは書かない。**残り**は段階ログの実践と、P-CI-06 段階2の未照合セル解消である（`check:operation-entries` は **PR #595** でマージ済み。未照合セルはチェッカーが列挙し続け、全列の機械照合が終わるまでは #553 も P-CI-06 も完了にしない）。

**以前の目安順序（履歴）:** カタログ共通化 → `Timeline.tsx` 分割 → `model` 循環 0 件。詳細な PR 分解表は git 履歴上の internal-spec または Issue #490 を参照。

## モジュール一覧

手書きのファイル一覧は置かない。置き場の責務は次の表、層と import の向きは本書「[コードの境界](#コードの境界436-ステップ-8)」を正とする。React から Tauri までの流れと、`src-tauri`・`scripts` のファイル単位の説明は「[全体構成](#全体構成)」の表を見る。

| 場所 | 責務 |
| --- | --- |
| `src/app/main.tsx` | React のマウント |
| `src/app/App.tsx` | 画面の組み立て、ダイアログの接続。右クリックメニュー、コマンドパレット、☰、ショートカットの判定、キーボードの購読、macOS メニューは `src/features/commands/` |
| `src/app/useSchedule.ts` | フックの呼び出しと渡し、可視行、またがる配線。文書の状態、選択、確定、取り消し、スケジュール名の確定は `src/features/document/` にある |
| `src/app/useToday.ts` | 今日の日付 |
| `src/app/useScheduleFile.ts` | ファイル操作の組み立て。閉じる待ちは `src/features/window/model/windowCloseCoordination.ts` を読み、登録解除と破棄と残った窓の Tauri 呼び出しは window の io を呼ぶ。登録解除は組み立て側が window の io から渡す |
| `src/app/useSchedulePeerNotice.ts` | 他ウィンドウの知らせ。前面と通知の購読は window の io を呼ぶ |
| `src/app/layout/` | 画面の枠。タイムライン、ツールバー、絞り込みの帯、状態バー、初回案内、更新の知らせ、トースト、画面の上下の組み立て、左一覧、詳細パネル、一括の詳細パネル、差分の帯、画面の中央の組み立て、カタログ編集の覆い、右クリックメニューから末尾までのダイアログの組み立て、タイムラインの表示、パン、ポインタ、スペースキーのパン待ち、編集ダイアログ、設定ダイアログ、変更履歴、デスクトップ向けの設定ボタン |
| `src/app/App.css` | 画面全体のスタイル。1 ファイルのまま `src/app` に置く |
| `src/components/` | 各ダイアログなど、機能フォルダへ未移行の UI。設定の混合 DOM 試験はここに残る |
| `src/hooks/` | ファイル操作と MCP の混合試験。本番のファイル組み立ては `src/app/useScheduleFile.ts` にある |
| `src/model/` | 表示用の型、検証、座標、カタログの履歴など、未移行の純粋関数と一部 I/O。残る Tauri 呼び出しは段階 5 までここに残る |
| `src/core/catalog/` | メンバー、カレンダー、ステータス、色、拡張項目、設定ファイルのカタログ型と検証、ステータス・色の参照、稼働日の判定 |
| `src/core/schedule/` | スケジュール文書の型、拡張項目の定義の型、UUID v5、スケジュールのマイグレーション、階層とフィールド正規化、直列化、取り消し履歴、確定と取り消しの型、カテゴリの複製、意味規則 |
| `src/core/validation/` | スキーマから作る単体の検証コードと、検証エラーの文言組み立て |
| `src/operations/` | いまは空。パレット・☰・macOS ファイルメニューの dispatch は `src/features/commands/`。操作 ID とラベルは `src/shared/operations/` |
| `src/features/` | 段 8 以降に切り出した機能ごとの `model`・`hooks`・`components`・`operations`。絞り込みのパネルと状態は `src/features/filter/`、Tauri 呼び出しは `src/features/filter/io/`。差分の model は `src/features/diff/model/`、開いているファイルの比較判定と読み取りは `src/features/diff/io/`、列は `src/features/diff/components/`。書き出しの model は `src/features/export/model/`、保存と列の読み書きは `src/features/export/io/`、形式のダイアログは `src/features/export/components/`。説明の model は `src/features/explain/model/`、部品と状態は `src/features/explain/`。MCP の読み取りと編集と操作と JSON 作成スキルの道具の選択判定の model は `src/features/mcp/model/`、画面橋と操作のフックは `src/features/mcp/hooks/`、登録とスキル配置は `src/features/mcp/io/`。タスク編集の model、日付・内容・タグ・TODO・追加項目・確度・ノート・一括編集の確定フック、追加・複製・削除のフック、編集・複製・ノートのダイアログ開閉フック、追加・ノート・削除などの部品、タスク行の右クリック項目は `src/features/task-edit/`。階層編集の model、改名・追加・削除と段定義の確定フック、ダイアログ、カテゴリ・グループ・見出し行の右クリック項目は `src/features/hierarchy-edit/`。行の並べ替えのプレビューと確定のフックは `src/features/row/`。マイルストンの編集対象と追加・編集・削除・日付移動のフック、マイルストンと帯の空きとグループ行の右クリック項目は `src/features/milestone/`。前後関係と繋がりの確定フック、前後関係と繋がりの線の右クリック項目は `src/features/dependency-line/`。吹き出しの編集要求と作成・本文・移動・付け替え・幅・見た目・削除のフック、吹き出しの右クリック項目は `src/features/speech-bubble/`。カタログの model、読み書き、フック、編集画面、設定のカタログ節は `src/features/catalogs/`。設定の model と読み書きと、共有設定の改訂キーと通知と購読フックと、デスクトップの Tauri 実行判定は `src/features/settings/`。アプリ更新の判定と画面の流れと Tauri 呼び出しと、版番号の読み取りと外部 URL を開く呼び出しは `src/features/app-update/`。初回案内の model、フック、画面は `src/features/onboarding/`。スケジュールの読み込み前検証、文字列の解析、直列化、ファイル名、ハッシュ、読み込み上限、パス鍵、監視と保存の待ち時間、ブラウザ保存の橋、ドロップ判定、最近開いたファイルの純粋関数と Tauri 呼び出しとフック、ブラウザのドロップ購読、起動復旧と外部更新の純粋関数、ファイルが見つからないときとディスクのハッシュが違うときのエラーコード、ファイルの開く・保存・監視・控えの書き込み、ファイル操作のフックとダイアログは `src/features/schedule-file/`。ウィンドウ見出し、表示状態、開き直しの戻し方、窓操作と見方の読み書き、閉じる待ちと閉じるときの登録解除・破棄は `src/features/window/`。設定ファイルの解析、保存計画、表示名、束縛の表示用の値と要約、読み込みと受理と開き分け、保存スロットの収集、フォルダ書き出しと保存の Tauri 呼び出しは `src/features/workspace/`。文書の状態、控え、選択、確定、置き換え、取り消し、スケジュール名の確定、吹き出し選択の送り、文書差し替え時の選択と吹き出し選択の整理と、文書から控えを作る処理は `src/features/document/`。文書差し替え時の系統の整理は `src/features/filter/` の系統のフックが行う。右クリックメニューの描画と項目の組み立て、コマンドパレットの描画と候補組み立て、☰ の描画、ショートカットの判定、パレットと ☰ の dispatch、キーボードの購読、macOS メニューは `src/features/commands/` |
| `src/shared/chart-space/` | チャートの座標系、レイヤー、寸法トークン、日付と横座標の変換。機能フォルダとは別の横断共通レイヤー |
| `src/shared/date/` | 暦日の検証・整形、`clamp`、`roundToDay`、UTC 暦日の差分・加算・ISO 整形。React / Konva / chart-space / model に依存しない葉 |
| `src/shared/design/` | 配色、字体、コントラスト、UI トークン、アプリシェル用 CSS |
| `src/shared/operations/` | 操作 ID とラベル |
| `src/shared/ui/` | ボタン、ダイアログ枠、閉じるボタン、背景の inert、プリミティブ CSS、メニューの位置とフォーカス、知らせの帯、日付欄とカレンダー、ステータスの選択肢、入力欄の判定と文字選択の止め |
| `src/sample/` | 起動時のサンプル。同梱テンプレートの日付を開いた日までの暦日差だけずらす |
| `src-tauri/` | ダイアログ、一時ファイルを使った安全な置き換え、アプリデータ、内容ハッシュ、MCP 待ち受けなどデスクトップの Rust 側 |
| `scripts/` | 検証器の生成、サンプル検査、バージョン同期、操作マニュアルの GitHub Pages 用サイトビルドなど |

`src/components/`・`src/hooks/`・`src/model/` に残る個々のファイルの役割一覧は、ここでは作らない。ファイルを `src/features/` へ移すときに、その機能の AGENTS.md に生成される「ファイル索引」へ載せる。

移行済みの機能は、各機能の AGENTS.md に生成される「ファイル索引」を見る。

- [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md)
- [src/features/milestone/AGENTS.md](../src/features/milestone/AGENTS.md)
- [src/features/row/AGENTS.md](../src/features/row/AGENTS.md)
- [src/features/bar/AGENTS.md](../src/features/bar/AGENTS.md)
- [src/features/summary-bar/AGENTS.md](../src/features/summary-bar/AGENTS.md)
- [src/features/lightning-line/AGENTS.md](../src/features/lightning-line/AGENTS.md)
- [src/features/dependency-line/AGENTS.md](../src/features/dependency-line/AGENTS.md)
- [src/features/sidebar/AGENTS.md](../src/features/sidebar/AGENTS.md)
- [src/features/filter/AGENTS.md](../src/features/filter/AGENTS.md)
- [src/features/diff/AGENTS.md](../src/features/diff/AGENTS.md)
- [src/features/export/AGENTS.md](../src/features/export/AGENTS.md)
- [src/features/explain/AGENTS.md](../src/features/explain/AGENTS.md)
- [src/features/mcp/AGENTS.md](../src/features/mcp/AGENTS.md)
- [src/features/task-edit/AGENTS.md](../src/features/task-edit/AGENTS.md)
- [src/features/hierarchy-edit/AGENTS.md](../src/features/hierarchy-edit/AGENTS.md)
- [src/features/catalogs/AGENTS.md](../src/features/catalogs/AGENTS.md)
- [src/features/settings/AGENTS.md](../src/features/settings/AGENTS.md)
- [src/features/app-update/AGENTS.md](../src/features/app-update/AGENTS.md)
- [src/features/onboarding/AGENTS.md](../src/features/onboarding/AGENTS.md)
- [src/features/schedule-file/AGENTS.md](../src/features/schedule-file/AGENTS.md)
- [src/features/window/AGENTS.md](../src/features/window/AGENTS.md)
- [src/features/workspace/AGENTS.md](../src/features/workspace/AGENTS.md)
- [src/features/commands/AGENTS.md](../src/features/commands/AGENTS.md)

系統（FILTER-08）は `src/features/filter/model/dependencies.ts` にある。`listTasks` は `src/core/schedule/listTasks.ts` にある。前後（VIEW-08）と繋がり（VIEW-15）の描画は `src/features/dependency-line/` にある。

`src/shared/chart-space/` の生成索引は [src/shared/chart-space/AGENTS.md](../src/shared/chart-space/AGENTS.md) を見る。`src/shared/` 横断の入口は [src/shared/AGENTS.md](../src/shared/AGENTS.md) を見てよい。

パスだけの生成一覧は作らない。

## 状態

状態は3種類に分かれる。

| 種類 | 中身 | 置く場所 | 残るか |
| --- | --- | --- | --- |
| 文書（`ScheduleDocument`） | タイトル、カテゴリ、マイルストングループ、マイルストン、任意の `levels` と `outline` | `src/features/document/` | ファイルと控えだけ。取り消しはメモリ |
| 表示 | 絞り込み、帯の線の表示、選択、折りたたみ、吹き出しの畳み、系統、線を引くモード、説明のための見え方（`explanationView`）と半透明（`explanationOverlay`）、ズーム、スクロール | タスク選択と吹き出し選択は `src/features/document/`。系統は `src/features/filter/`。残りの組み立ては `useSchedule`、`useTimelineView` | 絞り込み、帯の線、折りたたみ、吹き出しの畳み（`collapsedBubbleIds`）はデスクトップ版でウィンドウラベルごとに `open-windows.json` の `view`（従来の `schedule-filters/` は初回移行で写す）。畳みは文書に書かず、取り消しにも載らない。説明のための見え方と半透明はメモリだけで、次回起動には残さない。新しいウィンドウは前面の `view` を写す。同じファイルを開き直したときは、絞り込み、検索の対象、折りたたみ、吹き出しの畳み、帯の線と印、系統、選択をウィンドウに覚えた状態へ戻す。別のファイルを開いたとき、および別名保存でパスが変わったときは、それらを初期状態に戻す。スクロールも、そのときだけ先頭へ戻す。日・週・月（`pxPerDay`）は、開き直し、別ファイル、新しいウィンドウを含め変えない |
| 表示の設定（サイズ・密度・線・列・幅・Excel 列） | `displayScale`、`rowDensity`、`bubbleBorderWidth`、`showLightning`、左一覧の列、希望の `sidebarWidth`、Excel 書き出しの列 | アプリ root の state、表示倍率・列幅・Excel 列の解決 | デスクトップ版はウィンドウラベルごとに `open-windows.json` の各エントリ（`migrate_window_display` / `read_window_display_state` / `write_window_display_state` と、変更ごとの書き戻し）。`useWindowUiPersistence` はパス付きの見方だけに使い、表示設定は載せない。閉じたウィンドウの行は捨て、閉じずに終了したときだけ次回起動で戻す。新しいウィンドウは前面の表示設定を常に写す。別ファイルを開く・別名保存・外部反映では、表示設定は残し、ファイルに紐づく見方だけ初期化する。ブラウザ版は従来どおり localStorage。配色と自動更新だけはアプリ全体の localStorage で、表示設定の変更は `settings-revision` を進めない |
| ファイル | パス、未保存判定の基準にする JSON、ディスクのハッシュ | `useScheduleFile` と Rust の `ScheduleFileStates`（ウィンドウラベルごと） | ウィンドウ一覧は `open-windows.json`（各エントリにカタログの使用中と `view`）。未保存の控えはウィンドウラベルごとに `schedule-recovery/<ハッシュ>/` |

取り消しのスナップショットに入るのは `title`、`categories`、`milestoneGroups`、`milestones`、`levels`、`outline` である。絞り込みなどの表示状態は履歴に入らない。取り消しは、内容が同じ変更を積まず、最大 100 件で古いものから捨てる。比較は保存形式の文字列で行い、現在の文書のキーを覚えているので、次の文書だけを文字列化する。文書を変える操作は、確定したときに 1 ステップだけ積む。失敗した変更は積まない。マイルストンを消して絞り込みを「すべて」に戻すことは表示状態で、その戻りは履歴に入らない。編集で別のマイルストングループへ移し、移した先の帯の線がオフだったときにそのグループだけオンに戻すことも表示状態で、履歴に入らない。線を引くモードの起点と種別（`ChartLinkKind`: 前後の `predecessor` と繋がりの `connection`）は表示状態で、選択が起点と違う値になったときモードは終わる。切り替えは `requestChartLink` にまとめる。

表示の状態のうち、配色と自動更新のオンオフは localStorage に残る。キーの一覧は [データ仕様](data-format.md#アプリデータ) にある。デスクトップ版では、同じオリジンの `storage` イベントと、メンバー・カレンダー変更時の revision イベントで、他のウィンドウが**アプリ全体**の設定（配色、一覧本文の再読込など）を読み直す。表示サイズ、行の密度、イナズマ線、一覧の列、左一覧の希望幅、Excel 書き出しの列は、デスクトップ版では `open-windows.json` のラベルごとに残り、`storage` では他ウィンドウへ伝わらない。起動時に `migrate_window_display` が、初回だけ webview の localStorage スナップショットを各エントリへ写し、`displayMigrated` を立てる。画面に反映する解決済みの配色（ライトかダーク）は React の状態で持ち、システム追従のときは `prefers-color-scheme` の変化を監視する。左一覧の幅は、希望の基準幅と、チャートが 200px を下回らないよう縮めた表示幅を分ける。ウィンドウを狭めたときは表示だけ縮め、希望幅は残す。終了時は、各ウィンドウの表示設定を `write_window_display_state` でフラッシュしてからプロセスを終える。ウィンドウを閉じただけのときはフラッシュしない。

## 主な処理の流れ

### 開く

```mermaid
flowchart TD
  openCmd[開く]
  dirty{未保存か}
  discard[破棄の確認]
  read[ダイアログで読む]
  validate[validateSchedule]
  accept[accept_opened_schedule]
  replace[文書を置き換え履歴を空にする]
  openCmd --> dirty
  dirty -->|yes| discard
  dirty -->|no| read
  discard -->|破棄| read
  read --> validate
  validate -->|失敗| errorDlg[エラー。保存先は変えない]
  validate -->|成功| accept
  accept --> replace
```

開く成功のあと、デスクトップ版だけ `record_recent_files` で `recent-files.json` を更新する。スケジュールと設定ファイルは別配列である。起動時に前回のウィンドウを載せるとき、前面化だけのとき、`replace_schedule` では足さない。履歴から開くときも `runOpenFromPath` と `applyOpenedFile` の既存経路を使う。設定ファイルは `classifyOpenedJson` で開き分け、`accept_opened_workspace` で `open-windows.json` に `workspacePath` を書き、`loadWorkspaceBinding` が相対パス先を読む。`fieldExtensions` はピン留め、`editableFieldExtension` は編集用として別に読む。表示は `useWorkspaceBinding` と `App.tsx` の `displayMembers` / `displayStatuses` / `displayCalendar` / `displayColors` が束縛を優先する。`export_workspace_bundle` がフォルダ書き出しを行う。拡張項目はフロントが `read_field_extension_catalog` で読んだ本文の配列を渡し、Rust が `fieldExtensions` に相対パスを書く。各拡張は 2MB 上限である。FILE-12 の保存成功後は `accept_opened_workspace` と `loadWorkspaceBinding` の組み合わせだけで束縛を載せ、`applyOpenedFile` は呼ばない。

ブラウザ版はダイアログの代わりにファイル選択を使い、`accept_opened_schedule` は呼ばない。

FILE-08 はデスクトップ版だけが Tauri の `DragDrop` を受け、`useScheduleDropOpen` が `classifyDroppedSchedulePaths` と `scheduleDropBlockedReason` で仕分けと門を見る。パスが空の Drop と、ファイルを含まない DOM の drop は noFiles とし、拒否文も開く処理も呼びません。門はファイル操作の確認ダイアログと、その時点で開いている `role="dialog"` も見る。1件の `.json` は `read_dropped_schedule_file` で読み、検証後に `accept_opened_schedule` と `replaceDocument` の既存経路で開く。WIN-04 は `schedule_drop.rs` が起動引数、macOS の `RunEvent::Opened`、`tauri-plugin-single-instance` の引数を `ExternalDropQueue` に載せる。`Opened` は macOS の `cfg` の中だけで参照する。2つ目のプロセスの引数は先頭の実行ファイルを除き、フォルダは件数に残す。キュー内の同じ束だけ重複を捨てる。全ウィンドウの起動復旧が `report_startup_settled` で揃い、復旧の確認ダイアログを閉じたあと `report_external_schedule_drop_ready` で揃ったときだけ `schedule-external-drop` を前面ウィンドウへ送る。待ちのあいだは拒否文を出さず、キューも進めない。ルートは `routeExternalScheduleDrop` が決め、同じ正規化パスなら `focus_schedule_window`、パス無し1枚ならそのウィンドウで開く、それ以外は `create_schedule_window` または `forward_schedule_external_drop` である。`ack_external_schedule_drop` は配りを受けたウィンドウだけが送る。ブラウザ版は `main.tsx` が `dragover` と `drop` で `preventDefault` するだけである。

### 保存

`save_schedule_file` は、上書きのとき開いているパスと要求パスが一致することを見る。パスが無いときは、フロントが別名保存として保存ダイアログを開く。別名保存ダイアログの種類は `file_dialog_filters.rs` の `schedule_save_as_filters`（開くは `schedule_open_filters`）。Windows と Linux では別名保存だけ「スケジュール」を JSON より先に並べ、提案名は `sanitize_schedule_save_as_filename` で `.schedule.json` にそろえる。macOS は種類は JSON のみのまま提案名だけ `.schedule.json` にする。`skip_disk_hash_check` が無いときは、記憶している SHA-256 とディスクを比べ、違えば `DISK_HASH_MISMATCH` を返す。フロントはこのとき SYNC-02 の確認を出す。確認の待ち時間にも保存は一つだけである。この直列化は `useScheduleSave` が持つ。保存の前に `hierarchyLevelEdit.ts` の `assessHierarchySave` が、`levels` があるとき入れ子の深さと段数を見る。一致しないときはファイルを書かず、外部仕様の文言で知らせる。書き込みは一時ファイルへ書いてから置き換える。

### 外部更新

```mermaid
flowchart TD
  poll[1.5秒ごとに poll_schedule_file_update]
  decide[decideExternalReload]
  poll --> decide
  decide -->|invalid| keep[反映しない]
  decide -->|noop| ack[ハッシュだけ更新]
  decide -->|apply| apply[未保存でなく編集中でもなければ反映]
  decide -->|confirm| ask[読み直すか画面の編集を残すか]
```

判断は `scheduleExternalReload.ts` の純粋関数である。自分の保存のあとは `acknowledge_schedule_file_contents` でハッシュを更新し、直後の監視を外部更新とみなさない。監視の開始、停止、5回連続の読み取り失敗は `useScheduleExternalReload` が持つ。ファイル操作中と保存の確認中は、読んだ内容を反映しない。監視は、ロック中にパスと期待ハッシュだけを取り、ファイルの読み込みとハッシュ計算はロックの外で行う。読み終わったときにパスが違っていたら、その結果は使わずにもう一度読む。未保存の確認では `assessBaselineMerge` で分類し、衝突が無いときは `useSchedule` の `applyMergedDocument` が履歴付きで画面へ置く。編集中の判定には、階層の編集ダイアログ（`hierarchyLevelsOpen`）と「繋がりを足す」ダイアログ（`connectionAddDialogOpen`）も含める。読み直しと「両方を画面へ反映」の前に、これらは確定せず閉じる。編集ダイアログを開いているあいだは、そのあいだに見た差を覚えておく。ダイアログを閉じたあとの監視が即時反映と返しても、`shouldKeepExternalReloadConfirmation` が確認のままにする。確認が開いているあいだの次の監視も即時反映にしない。同じ中身がもう一度見えても、「ファイルがもう一度更新されました」は出さない。確認のダイアログは、開いている編集ダイアログより前面（z-index 80）に出す。取り消しで反映の直前の文書に戻ったときだけ、`baselineMergeDeferred.ts` の判定で保留のディスク内容を状態バーへ戻す。やり直しで反映の直後の文書に進んだときだけ帯を消す。起点が変わったあとは、覚えていたディスク内容を捨てる。

### 差分

差分の計算は `src/features/diff/model/` にあり、列は `src/features/diff/components/DiffStrip.tsx` が描く。「差分を表示」は、画面の保存形式と、`read_open_schedule_file` で読んだ開いているファイルを `formatScheduleDiff` に渡す。未保存かどうかの基準 JSON（`useScheduleFile` の `currentJson`）も保存形式と同じく `connections` と `bubbles` を含む。`useScheduleFile` は `getCanonicalJson` 以外に、吹き出しだけが変わったときも `currentJson` を作り直すため `bubbles` を依存に載せる。右端の差分列の自動読み直しは、この JSON が変わったときに走る。カテゴリ、グループ、タスク、マイルストンは id で対応づける。グループは、別のカテゴリへ移っていても同じ id なら変更である。`collectScheduleDiffEntries` は同じブロックに移動先を付け、一覧の行を押したときの寄せ先は `diffNavigation.ts` が決める。結果はチャート右の差分列の一覧に出す。コピー用の全文は `formatScheduleDiff` の文字列のままである。未保存で差があるあいだは、列は畳み、右端の取っ手だけ出す。☰ の「差分を表示」と状態バーの「未保存」は列を開く。列の開閉は `App` の `diffPanelExpanded` で持ち、ファイルには書かない。列が消えたら開閉も忘れる。開いたあとの自動読み直しは開いたまま、畳んだあとは畳んだまま、一覧だけ更新する。差分列の一覧にフォーカスがあるあいだの本文の差し替えは、`diffStripVisibility.ts` の `shouldDeferBodyUpdate` が、自動の読み直しだけ後回しにする。☰ の「差分を表示」と状態バーの「未保存」は明示の読み直しなので、フォーカス中でも新しい結果をすぐ出す。明示で本文を確定したとき、および明示の読み直しで本文が変わらず早期 return したときは、`App` の `pendingDiffBodyRef` と `pendingDiffEntriesRef` を空にし、古い自動の保留がフォーカス外れで戻らないようにする。フォーカスが外れたとき、保留していた自動の結果だけを反映する。一覧にフォーカスがあるあいだは、`appKeyboard.ts` の `decideAppKey` がガント向けのキーを止める。一覧の札と名前と場所は `collectScheduleDiffEntries` がブロックごとに付ける。縦の寄せは `scrollYToShowSelectedTask` を使い、見えている行では `scrollY` を変えない。マイルストンの印は `diffNavigationMark.chartMilestoneId` を `MilestoneBand` が、帯の行の印は `diffNavigationMark.milestoneGroupId` を `Sidebar` が描く。寄せた行の印は `App` の `diffNavigationMark` で持ち、タスクの選択とは別である。パスが無い、またはブラウザ版のときはファイルを読まず、「比べるファイルがありません」と列に出す。検証に失敗したときは列に書かず、☰、「未保存」、コピーキーでは読み込みエラーを出す。⌘ または Ctrl+Shift+D は列を開かず全文を写す。自動の読み直しで失敗したときはエラーダイアログを出さない。読んだ内容は保存しない。`content_hash` は変えない。

タスクの担当は、メモリ上は `assigneeIds`（空配列が未割当）で持ち、JSON では `assigneeId` に `null`、1人の文字列、2人以上の配列として書く。読み込みは `src/core/schedule/assigneeIds.ts` で正規化する。差分と衝突の比較は `assigneeIdsEqual` で順番まで見る。差分の1行は `assigneeId` の前後で、空は `null`、複数 id は「, 」区切りである。画面とファイルの id を和集合にしない。外部更新の非衝突合成のあと `documentToJson` 経由で検証するときは、メモリ上の空の `assigneeIds` を未割当として通し、JSON の `assigneeId` の空配列だけを拒む。

### 前回のファイルと控え

開く成功と保存の成功で、ウィンドウ一覧とそのウィンドウのパスを `open-windows.json` に書く。設定ファイルで開いたウィンドウは、同じスケジュールパスを記録し直すとき（起動復旧の `accept_opened_schedule` と上書き保存）に `workspacePath` を残す。スケジュール JSON を直接開いたとき、別名保存で保存先が変わったときは外す。前面のウィンドウのラベルも更新する。未保存でパスがあるとき、そのウィンドウは、変更から約1秒後に自分のラベルの `write_schedule_recovery` を呼ぶ。保存済みになったウィンドウは、そのラベルの控えだけを消す。控えは `schedule-recovery/<ハッシュ>/<ラベル>.json` に `path`、`baselineJson`、`documentJson` を書く。1ファイルあたり 10MB である。終了と更新の入れ直しの前は、開いているウィンドウそれぞれが、未保存なら自分のラベルのファイルへ書き、保存済みなら自分のラベルのファイルを消す。同じパスを別ウィンドウで開いているとき、他のウィンドウのファイルには触れない。ウィンドウを1枚閉じるとき（終了・更新の入れ直しを除く。Win/Linux で最後の1枚を × や Alt+F4 から閉じる含む）は、未保存なら `scheduleWindowCloseIntent.ts` と同じく意図的な1枚閉じとして `useScheduleFile` の閉じる確認を出し、破棄したときだけ `recovery_close_persist` は常に Delete としてそのラベルの控えを消して行を外す（控えは書かない）。保存済みでもそのラベルの控えを消して行を外す。`session_quit_equivalent_close` が true なのは、終了依頼中（`quit_active`）、終了処理中（`quitting`）、更新依頼中（`update_active`）、更新の控え書き込み中（`updating`）である。フロントの `onCloseRequested` は `window_close_quit_equivalent` で同じ判定を読む。1回あたり400msを上限に最大3回試し、それでも返らなければ確認なしでウィンドウを破棄する。閉じる処理が終わったとき（破棄を選んだときと、保存済みで閉じたとき）は、そのラベルの控えを消して行を外す。閉じる判断が読めず強制破棄になったとき、`WindowEvent::Destroyed` と `unregister_window_session` は、そのラベルに控えファイルが残っていれば `open-windows.json` の行を外さない。控えは削除しない。次の起動は通常の終了復元と同じく、行とラベルごとの控えからそのウィンドウを開き、見方・スクロール・一覧・設定ファイルの束縛を戻す。閉じ時に即時フラッシュはしないので、最後の約1秒デバウンスより新しい編集は含まれない。起動時の `migrate_recovery_to_per_label_layout` は、読める控えを消さず、行の無い旧い1ファイル控えはラベルへ移して行を足し、行の無いラベルファイルはパスへ行を足す（衝突時は別ラベルへ移す）。読めないファイルは残す。旧い `schedule-recovery/<ハッシュ>.json` は、記録にパスがあるときは従来どおりそのウィンドウのラベルへ一度だけ移す。

絞り込みは `useScheduleFilterPersistence` が、呼び出し元のウィンドウから約1秒後に `write_schedule_filter` を呼ぶ（`recovery_live_action` は使わない）。初期値なら `delete_schedule_filter` する。閉じるときと終了・更新前は待たずに書く。起動で文書を載せたあと、`read_schedule_filter` で読み、`scheduleFilterPersistence.ts` で検証して `useSchedule` の表示状態へ入れる。戻すときに無くなった参照を外すのは、いま載せた文書のカテゴリ、グループ、マイルストン、マイルストングループを使う。React の state がまだ前の文書のとき、画面の `pruneContext` だけに頼らない。絞り込みを変えたあと画面の `pruneContext` で整理するときも、いまの文書の追加項目の定義を含める。含めないと、効いている追加項目の条件は定義が無いものとして外される。メンバー一覧の初回読み込みが終わるまで、戻す処理では担当者を外さない。編集中にカテゴリやグループを消したあとも、折りたたみの id は画面の集合からは外さない。吹き出しの畳み（`collapsedBubbleIds`）も同様に、編集中の削除では集合から外さず、起動時と文書載せ後の `pruneScheduleFilterViewState` だけ文書に無い id を外す。次回起動の戻しだけ、文書に無い折りたたみ id を外す。書き込みを止めているあいだに戻した組は、その組をそのまま書く。`replaceDocument` が初期値に戻した直後の `getFilterViewState` で消さない。メンバー一覧の初回読み込みが終わるまで、担当者の参照を外す effect は動かない。パスを替えたときは、ウィンドウ行の `view` とスクロール・選択を `upsert_window_path` で初期化する。

起動時の判断と画面への反映は `useScheduleStartupRecovery`、控えの書き込みと削除は `useScheduleRecoveryDraft` が行う。起動時は `read_window_startup` が、ウィンドウごとのパス、控え、サンプルかを返す。追加ウィンドウは、その前に `take_pending_schedule_window_open` の内容を載せる。古い `last-schedule.json` と `schedule-recovery.json` は `window_session.rs` が初回に移す。読めなかった古い控えは残し、`open-windows.json` はまだ作らない。`decideRecoveryStartup` が、保存済みで開く、未保存の復元、競合、ファイル無し、不正を返す。ファイルが無く未保存があるときは、先にその内容を画面へ載せてから警告する。この起動でファイル無しを知らせたあとは、そのパスが再び読めるまで監視のファイルダイアログを出さない。`read_schedule_file_at_path` は、控えがあるパスと一致するファイルだけを読む。起動復旧が終わるまでだけ、文書の変更、取り消し、やり直しは受け付けない。終わったあとは受け付ける。開き終わる前にディスクが変わっていれば、開いたあと通常の外部更新として読む。ファイルの書き込みは止めない。画面へ載せる前に、パスも未保存も無いかを見てから記録用コマンドを呼ぶ。起動復旧でスケジュールだけを載せるときは `accept_opened_schedule` とし、`preserveWorkspaceBinding` を true にして同じスケジュールパスなら既存の `workspacePath` を残す。スケジュール JSON を直接開くときは false にする。追加ウィンドウの pending に `workspacePath` があるときは、束縛を戻したあと `accept_opened_workspace` で `workspacePath` を初めて書き、履歴は設定ファイルだけを足す。束縛を戻せないときは記録用コマンドを呼ばず pending だけ確定する。pending に `workspacePath` が無いときだけ `accept_opened_schedule`（`preserveWorkspaceBinding` false）とスケジュール履歴を使う。そのあと起動の世代が変わっていたら、文書は置き換えない。

### 別ウィンドウ

デスクトップ版の自動更新は `tauri-plugin-updater` と `tauri-plugin-process` が担う。エンドポイントと公開鍵は [src-tauri/tauri.conf.json](../src-tauri/tauri.conf.json) の `plugins.updater` に置く。確認先は入っている版のメジャー `X` 用の `updater-X` Release が載せる `latest.json` 1 件である。`npm run version:bump` は [scripts/project-version-files.ts](../scripts/project-version-files.ts) が同じ URL を書く。起動時にオンだったかは `readAutoUpdateEnabled`（`src/features/app-update/model/autoUpdate.ts`）が起動直後に一度だけ読む。`useAppUpdateFlow`（`src/features/app-update/hooks/useAppAutoUpdate.ts`）が、起動復旧のあと `report_startup_settled` で各ウィンドウの起動時のオンオフを渡し、開いているウィンドウがすべて揃ったときだけ一度だけ `check` する。ウィンドウが閉じて揃いが変わったときも同じ判断をもう一度行う。受け取ったウィンドウだけが `check` で新しい版を調べ、`Update` オブジェクトはそのウィンドウの JS に残る。`shouldAcceptAutoUpdate` が、同じメジャーのより新しい安定版だけを入れ直し対象にする。外れるときは `Update.close` して終わり、知らせは出さない。起動時の失敗表示は `shouldIgnoreUpdateCheckError` が、更新なしと同様の失敗を出さない。手動確認の文言分けは `classifyUpdateCheckError` が担う。入れ直す版があるときは `sync_application_update_ui` と `application-update-ui-sync` で全ウィンドウの UI 状態を揃え、前面ウィンドウの隅または設定の「更新」欄に知らせを出す。ユーザーが「入れ直す」を選んだあとだけ `request_application_update` が全ウィンドウへ `application-update-requested` を送る。サンプルの未保存は破棄確認を出し、確定かキャンセルを待ってから `accept_application_update` する。すべて揃ったあと、終了と同じく、全ウィンドウへ `application-update-write-recovery` を送り、各ウィンドウが自分のラベルの控えを書く。書き終えたあと、`check` したウィンドウラベルへ `application-update-proceed` を送り、そのウィンドウだけが `downloadAndInstall` して `relaunch` する。持つウィンドウを閉じたあとに「入れ直す」を押したときは、残ったウィンドウがもう一度 `check` する。再起動で閉じるときは破棄確認を出さない。`downloadAndInstall` が処理を戻して失敗したときは、失敗の知らせだけを出す。背面のときの OS 通知は `show_application_update_background_notification` が、既存の peer 通知と同じ経路で1回出す。ベータのインストーラ保存は、フロントの `pickSaveableBetaVersion`（`src/features/app-update/model/betaRelease.ts`）が GitHub API で取ったタグから版を選び、`fetch_beta_release_tags` と `save_beta_installer`（`src-tauri/src/beta_installer.rs`）が一覧取得、保存ダイアログ、ダウンロードを行う。アップデータの `check` も `downloadAndInstall` も使わない。安定版の Release 用の署名付き `latest.json` は CI が各 Release に添付する。同じメジャー用の `updater-X` は Pre-release で、`latest.json` だけを載せる。[scripts/prepare-stable-github-release.ts](../scripts/prepare-stable-github-release.ts) が安定版の GitHub Release をビルド前に作る。タグの対象は `GITHUB_SHA` である。より大きいメジャーの安定版があるときは Latest を外す。[scripts/publish-updater-channel.ts](../scripts/publish-updater-channel.ts) が `shouldUpdateUpdaterChannel` で `updater-X` を上書きする。既存の `updater-X` で `latest.json` の `version` が読めないときは失敗する。[scripts/finalize-stable-github-release-latest.ts](../scripts/finalize-stable-github-release-latest.ts) が、資産と `updater-X` の更新のあと、`shouldMarkGitHubReleaseLatest` が true のときだけ Latest を付ける。設定の「更新」は [src/app/layout/SettingsChangelogHistory.tsx](../src/app/layout/SettingsChangelogHistory.tsx) が、同梱の `CHANGELOG.md` を `parseBundledChangelogVersions` で読んで欄内に出す。起動時には出さない。

設定ダイアログの下に出す今の版は、デスクトップ版では `@tauri-apps/api/app` の `getVersion`（権限 `core:app:allow-version`）を `src/features/app-update/io/appVersion.ts` 経由で、ブラウザ版では `package.json` の `version` を、設定を初めて開いたときに 1 回だけ読む。整形した 1 行は [src/app/layout/SettingsDialog.tsx](../src/app/layout/SettingsDialog.tsx) のモジュール内に残し、閉じたあとも取り直さない。新しい Tauri 命令は足さない。

`create_schedule_window` は async コマンドで、ウィンドウセッションの Mutex を一度だけ取り、`reserve_next_schedule_window_open` でラベル選定と pending 予約を同じ臨界区間で行ったあと `run_on_main_thread` で WebView を作り、成功したあとだけ `open-windows.json` に足す。呼び出し元がメインスレッドのときは、作成の待ちを別スレッドで行う。作れなかったときは pending だけ戻す。起動時の追加分は `spawn_startup_windows` が同じビルダーで作る。記録に `main` が無く他のラベルだけがあるときは、設定で作った空の `main` を起動直後に閉じる。複数ウィンドウのうち1枚を閉じ終わったあと、別のウィンドウが残るときは、通常 `unregister_window_session` と `should_remove_open_window_label_after_destroy` で一覧からそのラベルを外す。強制破棄でそのラベルの控えが残っているときは行を残す。前面ラベルはウィンドウの `Focused` と `register_window_focus` で更新し、起動時にフロントが無条件で前面を書くことはしない。`spawn_startup_windows` は `setup` の中で動き、作った窓はイベントループが回り始めてから表示や WebView の初期化で OS のフォーカスを取る。このため、記録の前面以外の窓は `focused(false)` で作り、`WindowSessionState.startup_focus_hold` に記録の前面を置く。保留のあいだは、記録の前面以外のラベルへの `Focused` と `register_window_focus` では前面ラベルを書かない（判定は `startup_focus_hold_blocks`）。保留は、`report_startup_settled` で全窓が揃ったとき（その窓へ `set_focus` し直し、前面ラベルを書く）、`create_schedule_window` か `focus_schedule_window` で明示に前面を変えたとき、保留の対象の窓が Destroyed になったとき、30 秒（`STARTUP_FOCUS_HOLD_LIMIT`）を過ぎたとき、のいずれかで外れる。新しいウィンドウは起動復旧より先に `take_pending_schedule_window_open` で内容を受け取る。本番のフロントは `schedule-pending-open` を listen せず、マウント時の `useScheduleStartupRecovery` が peek で取り、自ラベルと一致するときだけ pending を適用する（Rust が `schedule-pending-open` を送る経路は残っていても、本番 UI はそれに依存しない）。pending に設定ファイルのパスがあるときは、通常起動と同じく束縛を戻してからスケジュールを載せる。束縛を戻せないときはスケジュールは載せず、起動時と同じ設定エラーを出す。設定ファイルで開いたときは履歴に設定ファイルだけを足す。`emit_schedule_peer_notice` が他ウィンドウへ `schedule-peer-notice` を送る。どのウィンドウも前面に無いときは、同じ内容の OS 通知を1回出す。Linux では通知のクリックで対象ウィンドウを前面にする。`useSchedulePeerNotice` が隅の知らせを出し、「反映した」は数秒で消す。`focus_schedule_window` で前面化する。終了は `request_application_quit` が全ウィンドウへ確認を送り、すべてが受け入れてから閉じる。キャンセルしたときは閉じない。`session_quit_equivalent_close` のあいだ（終了と更新の入れ直しを含む）だけは、`open-windows.json` からその行を外さない。意図的な1枚閉じで終わったときは、通常どおりそのラベルの行を外す（強制破棄で控えが残っているときは外さない）。2つ目のプロセスは `tauri-plugin-single-instance` で既存のアプリを前面に出し、スケジュール用のパス引数があれば `ExternalDropQueue` に載せる。引数が `--mcp` だけ、または `--screen` とツール名だけの起動は `main` で分岐し、この処理には含めない。macOS の `RunEvent::Opened` も同じキューへ入れ、同一バッチの重複は捨てる。

起動時の `setup` は、`mcp_app_data::migrate_legacy_app_data_if_needed` で旧 identifier のアプリデータを移してから `app_data_dir` を使う。Microsoft Store の MSIX かどうかは [src-tauri/src/store_distribution.rs](../src-tauri/src/store_distribution.rs) の `is_store_distribution`（Tauri 命令 `is_store_distribution`）で見る。Store 版では起動時の自動更新確認を Rust 側で始めない。

MCP の `--mcp` プロセスは標準入出力だけを話し、`tools/call` をローカル待ち受けへ送る。Unix はアプリデータの `mcp.sock`（所有者のみ）。接続ごとに処理を分け、1 件の応答を待つあいだも次の接続を受け付ける。Windows は `\\.\pipe\io.github.shkobayashi.schedule-viewer-<SID>` の名前付きパイプで、アプリデータにファイルは置かない。パイプのセキュリティ記述子は待ち受けスレッドの中で作る。応答を書いたあと、クライアントが接続を閉じるまで待ってからパイプを切る。使用中の接続があるときは、クライアントは 5 秒（`MCP_PIPE_CONNECT_TIMEOUT`）まで接続を試し直す。待ち受けが次のパイプを作るあいだに名前が消えても、その秒数まではウィンドウが無い旨にしない。待ち受けの 1 回の失敗ではスレッドを終えず、短い待ちのあと次のパイプを作る。GUI は `setup` で待ち受けを始める。`open_windows` は `window_session::build_mcp_open_windows_list` で生きている webview の一覧だけを返し、webview へ回さない。それ以外の読み取りは、`window` 引数が無いとき記録の前面、OS の前面、直近の前面順の順でラベルを決め、あるときはそのラベルの生きている webview へ `mcp-screen-request` を送る。Unix では待ち受けがワーカースレッドなので、`mcp-screen-request` の emit は `run_on_main_thread` でメインスレッドに載せる。読み取り 7 つだけ、webview へ渡す直前に `window` を引数から外す。`replace_schedule` の引数に `window` キーがあるときは webview へ送らず失敗する。各ウィンドウは自ラベルのイベントだけを受ける。`useMcpScreenBridge` は `mcp-screen-request` の listen が解決したあとに `mcp_screen_listener_ready` を呼び、待ち受けはそのラベルを受け口ありとして覚える（Destroyed で外す）。待ち受けは emit の前に、送り先の受け口ができるまで `RESPONSE_TIMEOUT`（15 秒）まで待つ。間に合わなければ応答が無いときと同じ扱いにする。起動直後に listen の登録より先に emit して要求を落とさないためである。listen の解決前にクリーンアップが走ったときは、解決した時点で外す（StrictMode の再マウントで受け口が 2 つ残り、1 つの要求を 2 回処理しないため）。応答は `mcp_reply` で返し、`mcp_reply` の待ちも `RESPONSE_TIMEOUT` までとする。送り先と違うウィンドウの応答は pending を外さず捨てる。応答待ちを過ぎた相関 id は pending から外し、遅れた `mcp_reply` は捨てる。ウィンドウごとの世代番号でも遅れた応答を捨てる。読み取り 7 ツールはフロントの `taskMatchesFilter`、`formatScheduleDiff` など既存の純粋関数だけで組み立て、`current_schedule` は確定済み文書の canonical JSON（`getCanonicalJson`、なければ `scheduleCurrentJson`）を返し、画面とファイルは変えない。`edit_plan` は同じ canonical JSON を `parseScheduleText` で読み直した文書に対して適用し、outline 保存のときは categories を空にしてから削除や移動を行う。`replace_schedule` は `replaceSchedule.ts` と `useSchedule.replaceScheduleDocument` で前面の文書だけを変え、ファイルには書かない。`tools/list` の `current_schedule` と `replace_schedule` の説明には、ルート `connections` の読み書き規則を載せ、`write-schedule` と `read-screen` と同じ文言に揃える。`--screen` は `screen_cli.rs` が `--screen <tool>` または読み取り 7 つに `--window <label>` を解析する。`--screen replace_schedule` は標準入力の JSON を読み、10MB を超えたら待ち受けへ送らない。Store 版の `get_executable_path` と read-screen スキルは `schedule-viewer.exe` の実行エイリアスを書き、WindowsApps 配下の絶対パスは書かない。

保存は、外部更新の確認を待つあいだも一つの処理だけが進む。確認を出して戻ったあとに、上書きや別名保存を続ける。

### 書き出し

書き出しの組み立ては `src/features/export/model/` にある。`exportView.ts` が見える行からマイルストンと期間を決める。画面の前後の線と Excel の先行列の名前は、`src/core/schedule/hierarchy.ts` の `collectTasksFromDocument` で文書（`categories` または `outline`）から集めたタスクを使い、`src/features/dependency-line/model/dependencyGraph.ts` の `visibleLinksFromTasks` が見えている行のリンクを決める。HTML と SVG は `exportHtml.ts` が組み立て、前後の折れ線だけを SVG に載せ、前後ではない繋がりは載せない。書き出し HTML のヘッダー高さと帯・本体の縦は、`createChartSpace`（`scrollX` は 0）から取る。組み立てのあと、デスクトップ版は `src/features/export/io/scheduleExportFile.ts` が `save_html_file` を呼び、ブラウザ版は同じ io がダウンロードする。Excel は `excelExportColumns.ts` が左の列の選び方を判定し、`io/excelExportColumnsStore.ts` がデスクトップ版では `open-windows.json` のそのウィンドウ、ブラウザ版では localStorage で持ち、`exportExcel.ts` がペイロードを組み立て、保存は `scheduleExportFile.ts` が行う。色の一覧で塗るタスク行の地は `excelRowFillForColorId` で常に `light.bg` にする。日付列は `excelTimeColumns.ts`、シートの休日色と罫線色は `excelSheetColors.ts`、日付列の縦罫線の色は `excelDateColumnBorder.ts`、タスクバーの位置と色は `src/features/bar/model/excelBar.ts`、親バーの区間・点線・角は `src/features/summary-bar/model/excelSummaryBar.ts`、前後の種類と色と折れ位置は `src/features/dependency-line/model/excelConnector.ts`、見えている前後ではない繋がりの棒図形の番号、色、言葉は `src/features/dependency-line/model/excelConnectionCurve.ts` が決める（線の色は常にライトの `connectionArc`、言葉の色はライトの `connectionArcLabel`）。イナズマ線は `src/features/lightning-line/model/excelLightning.ts`、マイルストンの日付セルの文字列とグループ名は `src/features/milestone/model/excelMilestone.ts` が決める。行ごとの名前の字下げ・太さ・文字色と、一番上の見出し行の左列だけの塗りは payload の `rows` に載せる。`exportExcel.ts` は見出しを進めながら、直後のタスクの字下げをその見出しの字下げより 1 深くする。1段だけのときは見出しが無く、タスクの字下げは 0 である。`exportHtml.ts` の `exportHierarchyHeadingIndent` と `exportHierarchyHeadingKind` が階層見出しの字下げと Excel の行種別を決め、`exportChartRowFill` が HTML と SVG のチャート側の行の地を左一覧と揃える。本文の行高と日付列の幅は payload の `bodyRowHeightPx` と `dateColumnWidthPx` に載せ、見出し行の高さは `headerRowHeightPx` に載せる（日付列が 96px 以上なら 28、未満なら 22。本文の `bodyRowHeightPx` とは別である）。週・月のバーと線は等幅の列のうち期間に対する割合で置く。前後は payload の `connectors` に載せ、先行バー図形の右中央（接続点 3）から後続バー図形の左中央（接続点 1）へ、カギ線または直線の矢印コネクタでつなぐ。前後ではない繋がりは payload の `connectionCurves` に載せ、両方の棒の上端の中央（接続点 0）同士を、調整のない `curvedConnector3` でつなぐ。矢印は付けない。言葉は各曲線の直後に、二つの上端の中央の中点へ 8pt の文字図形を足す。イナズマ線は payload の `todayLine` で、本文の上端から下端までの縦線 1 本を線の幅で描く。`export_xlsx.rs` が `rust_xlsxwriter` でブックとタスクバーなどのテキストボックスを作り、列幅と先頭文・マイルストン行の結合（罫線なし）、見出しと本文の左の表の罫線と日付列の縦罫線、日表示の休日の日付セルの塗り、カテゴリ行の左列だけの塗りを書く。マイルストン行の高さは本文と同じ `bodyRowHeightPx` にする（先頭文の row 0 は 36pt、見出し行は `headerRowHeightPx` のまま）。画面の格子は出さない。図形の幅と高さは、5px 未満の辺を 5px に繰り上げてから渡す。それ未満を渡すとライブラリは既定の 192×120 になる。吹き出しの箱と引出し線の XML と装飾の既定値は `excel_speech_bubble.rs` にあり、`excel_drawing_patch.rs` が `xl/drawings/drawing1.xml` に挿入する。引出し線は論理上の始点と終点の外接矩形を `twoCellAnchor` の from（左上）と to（右下）に載せ、前後コネクタと同じ規則で `flipH` と `flipV` を付け、図形は矢印の無い `prst="line"` である。`src/features/speech-bubble/model/exportSpeechBubble.ts` の Excel 用ペイロードは、画面がダークでも枠と引出し線とテーマ既定の地・文字にライト配色を使い、JSON の任意色だけその `#rrggbb` のまま載せる。`excel_drawing_patch.rs` の `payload_has_extra_drawings` は吹き出しの箱と引出し線も数え、バーやコネクタが無く吹き出しだけのペイロードでも drawing パッチを走らせる。箱と引出し線の縦位置は、列と同様に行高を超えたオフセットを次の Excel 行へ進め、見出し行（`1 + milestone_rows.len()`）だけ `headerRowHeightPx`、それ以外のデータ行とマイルストン行は `bodyRowHeightPx` で行をまたぐ。横オフセットが 0 未満のとき、描画は日付列領域の左端（`anchor_col` と colOff 0）へ抑え、左の一覧列へは進めない。箱の `to` は抑えた始点と幅から求める。`src/features/speech-bubble/model/exportSpeechBubble.ts` が Excel 用の吹き出し payload の部品を組み立て、横・縦オフセットは符号付き整数の画素で載せ、`finiteExcelPx` が丸めて非有限を 0 にする。Rust の `x_offset_px` と引出し線の横オフセットは `i32` として受け取る。チャート根の吹き出し（棒・マイルストン・前後・繋がり）の横位置は `pxPerDay` 空間から Excel の日付列ピクセルへ写し、行と左一覧の吹き出しは CSS ピクセルのままとする。コネクタ、繋がりの曲線コネクタ、今日の縦線、親バーの点線と角も `excel_drawing_patch.rs` が同じ `xl/drawings/drawing1.xml` に足す。曲線コネクタは前後のカギ線のあと、各曲線の言葉の文字図形のあとに今日の縦線を足し、追加図形 id はカギ線の続きから振る。親バーの点線と角の `twoCellAnchor` は、日付列の幅 `dateColumnWidthPx` で列を進めて終端を決める。追加図形の `cNvPr` の id は、ライブラリが書いた図形の id の次（`shapes.len() + 2` から）を使う。スナップの縦の通算は payload の `bodyRowHeightPx` を使う。コネクタの `twoCellAnchor` は、先行の右辺の中央と後続の左辺の中央を対角にした箱で、後続の位置に合わせて `flipH` と `flipV` を付ける。図形数の上限にはバー、コネクタ、繋がりの曲線コネクタとその言葉の文字図形、今日の縦線、親バーの点線と角を合わせて数える。デスクトップ版だけ `save_excel_export` で保存する。書き出しの XML 契約は Rust のテストが実ブックを読んで確かめる。月表示の月ラベルの出し分けは `monthHeader.ts` と画面で共有する。

## 検証の流れ

配布ビルドの CSP には `unsafe-eval` が無い。Ajv でスキーマを実行時にコンパイルできないので、`scripts/compile-validators.mjs` がスキーマから、単体で動く検証コード（Ajv の standalone 出力）を `src/core/validation/generated/` に作る。`dev`、`build`、`test` は先にこれを実行する。

スケジュールは次の順で見る。

1. schemaVersion 1 なら、終了日を1日戻して schemaVersion 2 にする
2. schemaVersion 2 は拒否する
3. schemaVersion 3 なら、確度が無いタスクに `committed` を足して schemaVersion 4 にする。既にある `confidence` はそのまま残す
4. schemaVersion 4 なら、カテゴリとグループへ名前から決まる UUID を付けて schemaVersion 5 にする。同じ内容なら ID は毎回同じである。タスクやマイルストンの ID とぶつかったときだけ別の ID にする
5. schemaVersion 5 のマイルストンに確度が無いときは `committed` を足す。既にある `confidence` はそのまま残す
6. schemaVersion 5 なら、マイルストンが1件以上あるときは名前「マイルストン」の `milestoneGroups` を1つ足し、全部のマイルストンに `groupId` を付けて schemaVersion 6 にする。その ID は名前から決まり、カテゴリ、グループ、タスク、マイルストンの ID とぶつかったときだけ別にする。マイルストンが0件なら `milestoneGroups` は空のままである
7. schemaVersion 6 なら schemaVersion 7 にする。タグは付けない
8. schemaVersion 7 なら schemaVersion 8 にする。`status` の値は変えない
9. schemaVersion 8 なら schemaVersion 9 にする。中身は変えない
10. JSON Schema（schemaVersion 9）
11. 意味規則（ID の重複、先行の実在、循環など、スキーマでは表せない規則）。ID はカテゴリ、グループ、タスク、マイルストン、マイルストングループを通して重複できない

メンバー、ステータス一覧、カレンダーも、JSON Schema のあとに意味規則を見る。ステータス一覧は `src/core/catalog/validateStatuses.ts` が見る。`src/core/validation/validationMessages.ts` は、エラーの場所を示す JSON Pointer をカテゴリやタスクの名前に置き換えて、エラー文言を作る。スケジュール検証も `src/core/validation/validationMessages.ts` の同じ組み立てを使う。

`write-schedule`、`write-calendar`、`write-members` に同梱する検証スクリプトは、`scripts/build-validate-skill.mjs` が同じ検証を1ファイルにまとめて作る。このスクリプトは、スキーマもスキルのフォルダへコピーする。CI は、その結果がコミット済みと一致するかを見る。手順は [開発ガイド](development.md#スキーマを変えるとき) にある。

## Tauri コマンド

実装は `src-tauri/src/lib.rs`、許可は `src-tauri/capabilities/default.json` と `src-tauri/permissions/` にある。

| コマンド | 引数と戻り値 | 失敗と上限 | permission | TS |
| --- | --- | --- | --- | --- |
| `open_schedule_file` | ダイアログ。任意の初期ディレクトリ。パスと本文、または取り消し | 10MB、UTF-8 | `open-schedule-file.toml` | `src/features/schedule-file/io/scheduleFileIo.ts` |
| `accept_opened_schedule` | パスと本文。任意の `preserveWorkspaceBinding`（既定 false）。状態を記録 | 10MB | 同上 | 同上 |
| `check_schedule_file_changed` | ディスクのハッシュが記憶と違うか | ファイルを開いていない | `check-schedule-file-changed.toml` | 同上 |
| `poll_schedule_file_update` | 変化したときだけ本文 | 同上 | `poll-schedule-file-update.toml` | 同上 |
| `read_open_schedule_file` | 引数なし。開いているパスの本文 | ファイルを開いていない、10MB、UTF-8 以外 | `read-open-schedule-file.toml` | 同上 |
| `acknowledge_schedule_file_contents` | 本文。ハッシュを更新 | ファイルを開いていない | `poll-schedule-file-update.toml` | 同上 |
| `save_schedule_file` | 本文、別名か、提案名、期待パス、ハッシュ確認を飛ばすか。保存したパス | 10MB、`DISK_HASH_MISMATCH`、パス不一致、拡張子 | `save-schedule-file.toml` | 同上 |
| `save_html_file` | 本文、提案名、拡張子 | 10MB | `save-html-file.toml` | `src/features/export/io/scheduleExportFile.ts` |
| `save_excel_export` | 書き出し用 JSON、提案名。保存したパス | 10MB | `save-excel-export.toml` | `src/features/export/io/scheduleExportFile.ts` |
| `export_workspace_bundle` | スケジュールと任意のメンバー、カレンダー、ステータス、色の一覧、拡張項目（ファイル名と本文の配列）を空フォルダへ書き、`workspace.json` を作る | スケジュール 10MB、その他 2MB | `open-schedule-file.toml` | `src/features/workspace/io/workspaceExport.ts` |
| `pick_workspace_save_path` | 提案名と任意の初期ディレクトリ。保存パネル。JSON のみ。キャンセルは `null` | 拡張子 | `open-schedule-file.toml` | `src/features/workspace/io/workspaceSaveAppData.ts` |
| `save_workspace_at_path` | 設定ファイルの絶対パス、本文、開いているスケジュールのパス、コピー配列、`was_bound`。上書き拒否とシンボリックリンク拒否のあと、コピーと本文を書く | 設定ファイル 64KB、その他 2MB | 同上 | 同上 |
| `get_members_settings` | カタログ一覧と選択中 ID | — | `members-app-data.toml` | `memberAppData.ts` |
| `read_member_catalog` | カタログ ID。本文 | 2MB | 同上 | 同上 |
| `import_member_catalog` | ID、本文、上書きするか | 2MB、重複 | 同上 | 同上 |
| `delete_member_catalog` | ID | — | 同上 | 同上 |
| `set_selected_member_catalog` | ID または無し | — | 同上 | 同上 |
| `claim_member_catalog_edit` | カタログ ID または設定ファイルの `members` の絶対パス。取得できたか、他ウィンドウのラベル | — | `member-catalog-edit.toml` | `member_catalog_edit.rs` |
| `release_member_catalog_edit` | カタログ ID または無し（無しはこのウィンドウのすべて） | — | 同上 | 同上 |
| `save_members_json` | 本文、提案名。保存したパス（覆いの「JSON を書き出す」。アプリデータには書かない） | 2MB | `members-app-data.toml` | `memberAppData.ts` の `exportMembersJson` |
| `write_members_at_path` | 絶対パス、本文、設定ファイルのパス。呼び出し元ウィンドウの設定ファイルと一致し、設定ファイルの `members` の実パスだけを上書き。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、JSON のみ、パス不一致 | `write-members-at-path.toml` | `memberAppData.ts` の `writeMembersAtPath` |
| `get_statuses_settings` | 一覧の一覧と選択中 ID | — | `statuses-app-data.toml` | `statusAppData.ts` |
| `read_status_catalog` | 一覧 ID。本文 | 2MB | 同上 | 同上 |
| `import_status_catalog` | ID、本文、上書きするか | 2MB、重複 | 同上 | 同上 |
| `delete_status_catalog` | ID | — | 同上 | 同上 |
| `set_selected_status_catalog` | ID または無し | — | 同上 | 同上 |
| `claim_status_catalog_edit` | 一覧 ID または設定ファイルの `statuses` の絶対パス。取得できたか、他ウィンドウのラベル | — | `status-catalog-edit.toml` | `statusAppData.ts` |
| `release_status_catalog_edit` | 一覧 ID または無し（無しはこのウィンドウのすべて） | — | 同上 | 同上 |
| `save_statuses_json` | 本文、提案名。保存したパス | 2MB | 同上 | `statusAppData.ts` の `exportStatusesJson` |
| `write_statuses_at_path` | 絶対パス、本文、設定ファイルのパス。呼び出し元ウィンドウの設定ファイルと一致し、設定ファイルの `statuses` の実パスだけを上書き。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、JSON のみ、パス不一致 | `write-statuses-at-path.toml` | `statusAppData.ts` の `writeStatusesAtPath` |
| `get_colors_settings` | 一覧の一覧と選択中 ID | — | `colors-app-data.toml` | `colorAppData.ts` |
| `read_color_catalog` | 一覧 ID。本文 | 2MB | 同上 | 同上 |
| `import_color_catalog` | ID、本文、上書きするか | 2MB、重複 | 同上 | 同上 |
| `delete_color_catalog` | ID | — | 同上 | 同上 |
| `set_selected_color_catalog` | ID または無し | — | 同上 | 同上 |
| `claim_color_catalog_edit` | 一覧 ID または設定ファイルの `colors` の絶対パス。取得できたか、他ウィンドウのラベル | — | `color-catalog-edit.toml` | `colorAppData.ts` |
| `release_color_catalog_edit` | 一覧 ID または無し（無しはこのウィンドウのすべて） | — | 同上 | 同上 |
| `save_colors_json` | 本文、提案名。保存したパス | 2MB | 同上 | `colorAppData.ts` の `exportColorsJson` |
| `write_colors_at_path` | 絶対パス、本文、設定ファイルのパス。呼び出し元ウィンドウの設定ファイルと一致し、設定ファイルの `colors` の実パスだけを上書き。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、JSON のみ、パス不一致 | `write-colors-at-path.toml` | `colorAppData.ts` の `writeColorsAtPath` |
| `create_workspace_colors_catalog` | 設定ファイルのパス、相対ファイル名、本文。`colors` を書く。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、既に `colors` がある、ファイル名不正 | `workspace-colors-catalog.toml` | `colorAppData.ts` の `createWorkspaceColorsCatalog` |
| `write_field_extension_at_path` | 絶対パス、本文、設定ファイルのパス。呼び出し元ウィンドウの設定ファイルと一致し、設定ファイルの `editableFieldExtension` の実パスだけを上書き。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、JSON のみ、パス不一致、編集用が無い | `field-extensions-app-data.toml` | `fieldExtensionAppData.ts` の `writeFieldExtensionAtPath` |
| `create_workspace_editable_field_extension` | 設定ファイルのパス、相対ファイル名、本文。既存ファイルは上書きしない。`editableFieldExtension` を書く。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 2MB、既に編集用がある、ファイル名不正、重複 | `workspace-editable-field-extension.toml` | `fieldExtensionAppData.ts` の `createWorkspaceEditableFieldExtension` |
| `delete_workspace_editable_field_extension` | 設定ファイルのパス。`editableFieldExtension` を外してからファイルを消す。同じ設定ファイルの他ウィンドウへ `workspace-reload` | 編集用が無い、設定ファイルの更新失敗時はファイルを残す | 同上 | `fieldExtensionAppData.ts` の `deleteWorkspaceEditableFieldExtension` |
| `get_calendars_settings` | 一覧の一覧と選択中 ID | — | `calendar-app-data.toml` | `calendarAppData.ts` |
| `read_calendar_catalog` | 一覧 ID。本文 | 2MB | 同上 | 同上 |
| `import_calendar_catalog` | ID、本文、上書きするか | 2MB、重複 | 同上 | 同上 |
| `delete_calendar_catalog` | ID | — | 同上 | 同上 |
| `set_selected_calendar_catalog` | ID または無し | — | 同上 | 同上 |
| `save_calendar_json` | 本文、提案名。保存したパス | 2MB | 同上 | `calendarAppData.ts` の `exportCalendarJson` |
| `write_calendar_at_path` | 絶対パス、本文 | 2MB | 同上 | `calendarAppData.ts` の `writeCalendarAtPath` |
| `read_schedule_recovery` | 任意のパス。無ければ呼び出し元ウィンドウのパスの、そのラベルの控え | 10MB | `schedule-recovery.toml` | 呼び出し無し |
| `write_schedule_recovery` | 本文（`path` を含む）。呼び出し元ラベルのファイルだけ | 10MB | 同上 | `src/features/schedule-file/io/scheduleFileIo.ts` |
| `delete_schedule_recovery` | パス。呼び出し元ラベルのファイルだけ | — | 同上 | 同上 |
| `read_schedule_filter` | 任意のパス。無ければ呼び出し元ウィンドウのパスの絞り込み | 64KB | `schedule-filter.toml` | `src/features/filter/io/scheduleFilterFile.ts` |
| `write_schedule_filter` | 本文（`path` を含む） | 64KB | 同上 | 同上 |
| `delete_schedule_filter` | パス | — | 同上 | 同上 |
| `read_schedule_file_at_path` | パス。控えがあるときだけ本文 | `SCHEDULE_FILE_NOT_FOUND` | 同上 | 呼び出し無し |
| `read_recent_files` | 引数なし。`recent-files.json` の配列 | 壊れているときは空 | `recent-files.toml` | `src/features/schedule-file/io/recentFilesAppData.ts` |
| `record_recent_files` | 期待する配列と次の配列。一致したときだけ書く | 64KB、不正なパス | 同上 | 同上 |
| `clear_recent_files` | 引数なし。空の配列を書く | — | 同上 | 同上 |
| `read_last_schedule_file` | 互換用。覚えたパスと本文 | 記録の形式 | 同上 | `src/features/schedule-file/io/scheduleFileIo.ts` |
| `clear_last_schedule_path` | なし | — | 同上 | 同上 |
| `read_window_startup` | ウィンドウラベル。起動用のパスと控え | — | 同上 | `src/features/window/io/windowSessionIo.ts` |
| `migrate_window_display` | webview 由来の表示設定スナップショット。`displayMigrated` が無い間だけ各エントリへ写す | — | 同上 | `App.tsx`（起動 1 回） |
| `read_window_display_state` | 呼び出し元ウィンドウの表示設定 | — | 同上 | `App.tsx` |
| `write_window_display_state` | 呼び出し元ウィンドウの表示設定のみ上書き（短いデバウンス後と終了直前のフラッシュ） | — | 同上 | `App.tsx` |
| `read_dropped_schedule_file` | パス。本文 | 10MB、UTF-8 | `dropped-schedule.toml` | `src/features/window/io/windowSessionIo.ts` |
| `read_open_windows_snapshot` | 開いているウィンドウのラベル、パス、サンプルか、前面順 | — | 同上 | 同上 |
| `ack_external_schedule_drop` | 外部ドロップのキューを1件進める | — | 同上 | 同上 |
| `forward_schedule_external_drop` | 対象ラベルとパス一覧。`schedule-external-drop-target` を送る | ウィンドウ無し | 同上 | 同上 |
| `create_schedule_window` | パスと本文 | 10MB | 同上 | 同上 |
| `take_pending_schedule_window_open` | ウィンドウラベル。pending のパスと本文 | — | 同上 | 同上 |
| `register_window_focus` | なし | — | 同上 | 同上 |
| `unregister_window_session` | 閉じる前のウィンドウ一覧更新 | — | 同上 | 同上 |
| `emit_schedule_peer_notice` | 対象ラベル、ファイル名、状態 | — | 同上 | 同上 |
| `show_schedule_peer_notification` | タイトル、本文、対象ラベル | — | 同上 | 同上 |
| `focus_schedule_window` | ラベル | — | 同上 | 同上 |
| `list_open_window_labels` | ラベル一覧 | — | 同上 | 同上 |
| `request_application_quit` | 全ウィンドウへ終了の確認を送る | — | `window-session.toml` | 同上 |
| `accept_application_quit` | このウィンドウは終了してよい | — | 同上 | 同上 |
| `cancel_application_quit` | 終了を取りやめる | — | 同上 | 同上 |
| `report_startup_settled` | 起動復旧完了と起動時の自動更新オンオフを記録し、全ウィンドウが揃ったか返す | — | 同上 | `src/features/window/io/windowSessionIo.ts` |
| `report_external_schedule_drop_ready` | 復旧の確認ダイアログを閉じ、外部ドロップを受け付けられる状態を記録し、揃ったらキューを配る | — | 同上 | `src/features/window/io/windowSessionIo.ts` |
| `request_application_update` | 全ウィンドウへ更新前確認を送る。入れ直しを始めるウィンドウは呼び出し元 | — | 同上 | `applicationUpdate.ts` |
| `begin_application_update_install` | 指定したウィンドウを入れ直しの開始窓にして、全ウィンドウへ更新前確認を送る | 指定ラベルのウィンドウが無い | 同上 | 同上 |
| `accept_application_update` | このウィンドウは更新してよい | — | 同上 | 同上 |
| `complete_application_update_recovery` | 更新前の控えの書き込みが終わった | — | 同上 | 同上 |
| `cancel_application_update` | 更新を取りやめる | — | 同上 | 同上 |
| `sync_application_update_ui` | 更新 UI の状態 JSON を記録し、全ウィンドウへ同期イベントを送る | — | 同上 | `applicationUpdate.ts` |
| `read_focused_window_label` | `open-windows.json` の前面ラベル | — | 同上 | `src/features/window/io/windowSessionIo.ts` |
| `is_any_schedule_window_focused` | いずれかのウィンドウが前面か | — | 同上 | 同上 |
| `show_application_update_background_notification` | アプリが背面のとき、更新知らせ用の OS 通知を1回出す | — | 同上 | `applicationUpdate.ts` |
| `fetch_beta_release_tags` | 公開 GitHub Releases から Pre-release（`-alpha.N` / `-beta.N`）タグ一覧 | API 失敗 | 同上 | 同上 |
| `save_beta_installer` | 版を指定してインストーラを別名保存。キャンセルは `null` | ダウンロード失敗 | 同上 | 同上 |
| `recovery_live_action` | 前面なら書き込みか削除 | — | 同上 | `src/features/window/io/windowSessionIo.ts` |
| `recovery_close_action` | 閉じるときと終了時の控えの扱い | — | 同上 | 同上 |
| `release_schedule_recovery` | 別ファイルを開いたあとの、元パスの控え | — | 同上 | 同上 |
| `json_skill_home_dirs` | 引数なし。`~/.cursor`、`~/.claude`、`~/.copilot` がディレクトリか | — | `json-skills.toml` | `src/features/mcp/io/jsonSkills.ts` |
| `pick_json_skill_folder` | フォルダダイアログ。選んだ絶対パスまたは取り消し | — | 同上 | 同上 |
| `install_json_skills` | Cursor、Claude Code、GitHub Copilot の各真偽値、範囲、プロジェクトフォルダ、置き換え。置いたパス、既存パス、Claude の優先警告 | 同梱スキル欠落、パス不正、ツール未選択 | 同上 | 同上 |
| `uninstall_json_skills` | 上と同じツールの真偽値、範囲、プロジェクトフォルダ。外したパスと無かったパス | パス不正、ツール未選択 | 同上 | 同上 |
| `get_executable_path` | 引数なし。実行ファイルの絶対パス | — | `mcp.toml` | `src/features/mcp/io/mcpRegistration.ts` |
| `mcp_reply` | 相関 id、世代、MCP ツール結果の JSON | — | 同上 | `src/features/mcp/hooks/useMcpScreenBridge.ts` |
| `mcp_screen_listener_ready` | 引数なし。呼び出したウィンドウが `mcp-screen-request` の受け口を用意し終えた | — | 同上 | 同上 |
| `mcp_harness_gui_trace` | ラベル、段階、詳細。標準エラーへ `[mcp-harness]` の診断行を 1 行書く（実機テストの切り分け用） | — | 同上 | 同上 |
| `install_read_screen_skill` | Cursor、Claude Code、GitHub Copilot の各真偽値、置き換え。置いたパス、既存パス、検出した実行ファイルのパス | 同梱テンプレート欠落、パス不正、ツール未選択 | `read-screen-skill.toml` | `src/features/mcp/io/readScreenSkill.ts` |
| `uninstall_read_screen_skill` | 上と同じツールの真偽値。外したパスと無かったパス | パス不正、ツール未選択 | 同上 | 同上 |
| `dev_fresh_start_active` | 引数なし。開発ビルドかつ `SCHEDULE_VIEWER_FRESH_START` が `1` または `true` のとき true。それ以外は false | — | `dev-fresh-start.toml` | `src/app/devFreshStart.ts` |

ダイアログで選んだだけでは `ScheduleFileState` は更新されない。検証に通したあと `accept_opened_schedule` を呼ぶ。

## 永続化

`ScheduleFileStates` はプロセス内の Mutex で、ウィンドウラベルごとに開いているパスと本文の SHA-256 を持つ。フロントの未保存判定（基準 JSON との文字列比較）とは別である。開いていたウィンドウは `open-windows.json` に残る。最近開いたファイルは `recent-files.json` に残る。更新は Rust 側の Mutex で読み書きを直列化する。

`write_utf8_atomic` は、同じディレクトリの一時ファイルへ書き、flush と sync のあと `persist` で置き換える。

アプリデータと localStorage の中身は [データ仕様](data-format.md#アプリデータ) のとおりである。上限は `MAX_SCHEDULE_BYTES`、`MAX_HTML_BYTES` が 10MB、`MAX_MEMBERS_BYTES` と `MAX_CALENDAR_BYTES` が 2MB である。

## セキュリティ

CSP は `default-src 'self'` で、インラインのスタイルと、Tauri の IPC 接続だけを追加で許す。Windows の IPC のため `connect-src` に `ipc:` と `http://ipc.localhost`、`https://ipc.localhost` がある。更新の取得は `tauri-plugin-updater` の Rust 側が行い、フロントの CSP は広げない。スクリプトの eval は許さない。

capability はメインウィンドウと `schedule-*` ウィンドウに、`core:default`、`core:menu:default`、ウィンドウの close、destroy、set-title、set-focus、上のコマンドだけを与える。close、destroy、set-title は、未保存の確認のあとフロントからウィンドウを閉じるために必要である。

上書きは、開いているパスとフロントが渡したパスが一致するときだけ行う。任意のパスを読めるコマンドは無く、`read_last_schedule_file` は覚えたパス（無ければ控えのパス）だけを読む。`read_schedule_file_at_path` は控えに書いたパスだけを読む。`read_open_schedule_file` は呼び出し元からパスを受け取らず、`ScheduleFileState` が覚えている開いているパスだけを読む。保存するファイル名は、区切り文字、制御文字、Windows の予約名を除く。カタログ ID も、パスに使えない文字を拒否する。

JSON 作成スキルの配置は `install_json_skills` だけが行う。外すのは `uninstall_json_skills` だけである。書けるのは、ログイン中のユーザーのホーム配下の `~/.cursor/skills/<name>/`、`~/.claude/skills/<name>/`、`~/.copilot/skills/<name>/`、または利用者がフォルダダイアログで選んだ絶対パス配下の `.cursor/skills/<name>/`、`.claude/skills/<name>/`、`.github/skills/<name>/` だけである。外すのも同じ `<name>` の8つだけである。`<name>` は `write-schedule`、`write-members`、`write-calendar`、`write-workspace`、`write-fields`、`write-colors`、`schedule-talk`、`how-to` の8つだけ。`how-to` には画像を除いたマニュアル 6 ファイルが `manual/` として同梱され、置くときにフォルダごとコピーされる。ツールの真偽値は少なくとも1つが真である。プロジェクトフォルダはシンボリックリンクを拒否する。宛先がシンボリックリンクのときはリンクだけ外し、リンク先は消さない。`.cursor` と `.claude` と `.copilot` と `.github` と、それぞれの中の `skills` がシンボリックリンクのときは置かず、外さない。入れ替えに失敗したときは、そのスキルフォルダの元の中身を残す。中身はバンドル内 `json-skills/` からコピーする。外すときは skills フォルダや別名のスキルは残す。スキルフォルダの中にあるシンボリックリンクの先は消さない。

画面の状態を読む `read-screen` は `install_read_screen_skill` だけが置き、`uninstall_read_screen_skill` だけが外す。テンプレートはバンドル内 `read-screen/SKILL.md` から読み、実行ファイルの呼び方を置き換えて、ユーザー全体の `~/.cursor/skills/read-screen/`、`~/.claude/skills/read-screen/`、`~/.copilot/skills/read-screen/` だけへ書く。スキル本文は MCP と同じ `--screen` の呼び方と読み取り応答の形だけを書く。ウィンドウの当て方、未保存の置き換え、見た目で指す手順は、SET-05 で置く `schedule-talk` スキル（バンドル内 `json-skills/schedule-talk/`）にある。Windows で実行ファイルが Local AppData 配下のときは、`$LOCALAPPDATA` から続く1行のコマンド例に置き換える。それ以外は絶対パスを、引数と別の行に書く。指定したプロジェクトフォルダへは書かない。ツールの真偽値は少なくとも1つが真である。`.cursor` と `.claude` と `.copilot` と、その中の `skills` がシンボリックリンクのときは置かず、外さない。入れ替えに失敗したときは、そのスキルフォルダの元の中身を残す。外すのは `read-screen` だけである。skills フォルダや別名のスキルは残す。

MCP のローカル待ち受けは、Tauri の `app_data_dir` と `dirs::data_dir` が同じときだけ GUI が始める。Unix のソケットは所有者のみが読み書きできる。接続元の UID を確認し、本人以外は拒否する。Windows の名前付きパイプは現在のユーザーの SID を名前に含め、セキュリティ記述子でそのユーザーだけに許可し、リモート接続は拒否する。`--mcp` プロセスはファイルを直接読まず、webview の読み取りと `open_windows` の一覧だけを使う。応答は送り先 1 ウィンドウ分（一覧は絶対パスを含めない）で、スケジュール読み込み上限 10MB を超えたらエラーにする。待ち受け TCP ポートは持たない。

`recent-files.json` は MCP からは読めない。ローカルのアプリデータにだけ置く。

同じ OS ユーザーの別プロセスは、`window` を省略した前面ウィンドウと、`window` で指定した背面ウィンドウの絞り込み結果、絞り込み条件、選択、FILE-07 の差分テキストを読める。`open_windows` でファイル名と親フォルダ名だけの一覧を読める。未保存の内容も、差分に入っていれば読める。`replace_schedule` で前面のスケジュール JSON を置き換えられる。ディスクのファイルは変えない。差分見出しの `ファイル:` はパス区切りを含まない末尾だけである。タスク名やノートに利用者が書いたパスは、本文としてそのまま返る。接続元を MCP の子プロセスだけに限るトークンや PID の照合、本文中のパスらしき文字列の伏字、接続数の制限、監査ログ、ソケット通信の暗号化は入れない。

## 描画

タイムラインは日付ヘッダー、本体、前後の線、親バー、タスクバー、イナズマ線を Konva で描く。同じタイムラインは既存の props から `createChartSpace` し、`.timeline` を `ChartSpaceProvider` で包む。月表示の日付ヘッダーは、左端の固定ラベルと各月1日のラベルを描き、横に重なる月の文字だけを `visibleMonthHeaderLabels` で省く。月の縦線は残す。未確定のタスクバーの地は、斜線パターンである。斜線色は地の色へ 0.22 混ぜる。ライトは黒へ、ダークは白へ寄せる。確定はベタ塗りである。進捗の濃い帯は斜線の上にベタで描く。HTML と SVG の書き出しも同じ `hatchStripeColor` を使う。Excel はライトの地とライトの斜線色を使い、模様は点描 `pct20` のまま、前景色だけを同じ関数から取る。マイルストン帯は、`milestoneGroups` の順にグループごとに積む。段は `layoutMilestoneBand` が決める。未確定のひし形は中を空け、確定は塗りつぶす。単クリックで切り替える点線のオンオフはアプリ root の state に持ち、帯とタイムライン本体に描く。読み取り 3 ツールの `view.milestoneGuideLines` は、このオン集合と `milestoneBandLayout.centerYById` を `useMcpScreenBridge` 経由で返す。チャート本体がまだマウントされていない間は橋渡しが空の center マップを渡し、そのときは `drawn` は false になる。左のグループ名行の単クリックは左一覧が受け、`toggleMilestoneGuideLinesForGroup` でそのグループだけをまとめて切り替える。幾何は `milestoneMarkGuideGeometry` である。左の名前と追加列は DOM の左一覧で、縦位置だけをチャートと揃える。追加列の月日は `fmtMonthDay` で `09/19` にする。担当列の文字数は `assigneeColumnChars` で、見えているタスクのラベルから決める。ステータス列の文字数は `statusColumnChars` で、行に出ているタスクの表示名または `id` から決める。超過の有無で列は動かさない。一覧に無いステータスと担当の判定は `catalogMismatchKind` が、文書の全タスクと、画面に渡しているステータス一覧とメンバー Map から行う。帯の文は `catalogMismatchBannerText` である。帯の地と文字は `--unknown-bg` と `--unknown-text` である。支援技術向けの読み上げは、画面に出さない `aria-live` 領域を常時置き、不一致の種類が変わったときだけ文を差し替える。帯はアプリ root の `.chart-top-banners` にまとめ、`.timeline-slot` の先頭に置く。不一致の帯は線を引く `.link-banner` より上である。その実高さを `ResizeObserver` で測り、左一覧の見出しの上に同じ高さの空きを置き、チャート本体の高さと最大縦スクロールからも引く。帯が無いときは空きも 0 である。ステータス列の幅は文字数に札の左右余白を足し、札は列の内側で省略する。左の一覧の行の上のホイールは、`useTimelineView` の `handleWheel` をチャート本体と同じく呼ぶ。縦横の量の分け方は `resolveWheelScroll` である。ズームの基準はチャートの左端である。左一覧は `passive: false` で受け、既定のスクロールは止める。縦スクロールで残すカテゴリとグループは `layoutStickyHeaders` が決める。左は、その行をスクロール層から外し、ビューポート上端のオーバーレイに同じ行として描く。右は、スクロールする本体を `clipTop` より下だけ描き、固定層には同じ地、非稼働日、縦格子、下端の線、親バーを、その行のクリップ矩形の中だけ描く。親バーの x は `dateToX` のままである。ポインタの y が `clipTop` 未満のときは、`resolveChartHover` がタスクと線に当てない。書き出しは行の y も並びも変えない。一覧の幅は `--sidebar-w` に、希望の基準幅をチャート余白で縮めた値を入れ、表示倍率を掛けて描く。右端の境界をドラッグすると希望の基準幅が変わる。表示が動かないドラッグでは希望幅を変えない。境界にフォーカスがあるとき、修飾キーの無い左右キーは幅を変える。⌘ または Ctrl がある左右は幅を変えず、チャートの横スクロールになる。そこに Shift または Alt も一緒のときは、幅もスクロールも変えない。

マイルストンの日付横ドラッグでは、Konva の `dragBoundFunc` は `lockKonvaDragAxis` で Stage の絶対 y を返す。

前後の線は `linkPoints` である。間隔があるときは先行の右端から 12px 右で折れ、後続の左端へ入る。右へ出る余地が頭の長さより狭いときは、先行バーの外側を回ってから左端の手前で右を向く。最後の区間は右向きで、頭（`LINK_POINTER_LENGTH`）が後続バーの外に残る。画面の Arrow と書き出しの marker はその長さを共有する。線はバーより先に描く。

前後ではない繋がりは `connectionArcGeometry` である。ルートの `connections` を `DocumentSnapshot` に載せ、保存と置き換えで落とさない。見えている2行だけ `visibleConnectionsFromTasks` で描く。端は棒上端の中央、二次ベジェで上へふくらむ。短い言葉は `layoutConnectionArcLabelsInOrder` が、`connections` 配列の順に、棒の文字の矩形と先に置いた言葉を見て、既定位置と上・左・右の3か所だけから選ぶ。棒の中と右の文字列は `taskBarChartLabelStrings`、占有矩形は `collectTaskBarLabelObstacles` が `liveAnchors` から作る。色は `connectionArc` と `connectionArcLabel`、棒の端用の縁は `connectionArcHalo`（チャート地と同じ）である。同じ点列を、先に `CONNECTION_HALO_STROKE_WIDTH`（4.75）、その上に `CONNECTION_STROKE_WIDTH`（2.25）で描く。タスクバーの Layer のあとに描く。当たりは円弧の点列を `linkPolylines` に載せ、`nearestLinkHit` で前後の線と同じ 8px しきい値で取る。矢印は `linkPolylines` の `kind` が前後の線のものだけに描き、円弧の点列は当たりにだけ使う。付け外しは `tryAddConnection` などと、詳細の「繋がりを足す」ダイアログ、またはチャートの繋がりのモードから開く同じ「繋がりを足す」ダイアログ（`initialOtherTaskId`）から行う。クリック前の既存組の判定は `connectionPairRejection` である。タスク削除は `removeConnectionsForDeletedTasks` でその id を含む要素だけ外す。

線を引くモードで種別が `predecessor` のときだけ、起点バーの右端からポインタまで、確定した矢印と同じ `linkPoints` の折れ線を通常色で描く。タスクバーの上ではそのバーの左端まで、左の一覧の上ではチャートの左端まで、それ以外はポインタの位置で終わる。スクロールで起点が動くと始点も動く。モードが終わると消える。`connection` のときは追随する折れ線は描かない。どちらの種別でも、相手になりうるタスクバーだけ、選択や状態色とは別の `linkTargetStroke` で囲む。繋がりのモードで左一覧のタスク行本体を押したときは `onChartLinkTargetClick` だけを呼び、選択は変えない。モード中のドラッグは `resolveLinkModeGesture` で分ける。空きと親バーは `CHART_PAN_THRESHOLD_PX`（3px）、タスクバーの主ボタンは `TASK_DRAG_THRESHOLD_PX`（8px）を超えたら `commitLinkScrollPan` でスクロールする。押した位置を原点に、しきい値までの移動を一度だけビューへ入れ、パン自身の 3px は重ねない。8px 未満で同じバーの上で離したときだけ `onLinkTargetClick` する。ダブルクリックの 2 回目と `pointercancel` では足さない。スペースと中ボタンは 3px でスクロールする。空きの押下は `onBodyMouseDown`、タスクバーは `linkBarPointerDown` が監視する。タスクバーの `pointerdown` が始めた監視を、本体の `mousedown` が置き換えない。モード中は期間端の幾何当たりで空きのパンを止めない。パン中は `.panning` で閉じた手になる。待機中は `.linking` の矢印のままである。パン中は `useTimelinePointer` の `panTrackActive` で、チャートの外でも追随の終点を残す。

見えている線の当たりは、描画とは別の座標計算である。チャート当たり判定がタスクバー、マイルストン、線の順で一つに決める。バー本体の移動と端の期間変更は `TASK_DRAG_THRESHOLD_PX`（8px）を超えてから始まる。本体の移動は Konva のドラッグではなく、ステージのキャンバスでポインタを取り、`pointerup` で日数を一度だけ確定する。`pointercancel` と Escape は離す前の位置へ戻し、履歴に積まない。期間の端は Konva のハンドルのドラッグのままである。端の当たりは `taskBarResizeEdgeAt` と `hitTaskResizeEdge` でポインタ位置から判定し、選択前のバーにも付く。見えるハンドルは選択中だけである。期間ドラッグ専用の Konva 当たりは、見た目より広い。バーの外へ 12px、中へは最大 16px、上下はバーの高さである。短いバーは中央に 8px のクリック幅を残す。クリック、ダブルクリック、タップ、右クリック、バー移動、パンを止める判定は、イベント対象のノード名を使わず、同じポインタ位置の判定を使う。この当たりは期間のドラッグだけを受ける。カーソルはチャートの `grab` のままにし、端で切り替えない。マイルストンの当たりは `milestoneMarkHit` で、ひし形の円（見た目の半径に 2px）と、名前の矩形と、そのあいだの隙間である。名前の幅は画面上に出している切り詰め後の文字列から `milestoneLabelWidth` で求め、左端は描画と同じくひし形の半径に 5px を足した位置、上下は円の直径と文字の高さのうち広い方である。名前幅が 0 のときは円だけである。帯の y はレイアウトの `centerYById` を使う。帯のクリック、ドラッグ、右クリックはマイルストン帯が、同じ形の Konva の当たりで受ける。線は `nearestLinkHit` が閾値 8px 以内で一番近い 1 本を返す。選択中バーは端のハンドルの幅だけ当たりを広げる。線を引くモードでは広げない。右クリックの線も同じタスクの当たりを使う。線のレイヤはクリックを受けない。タスクバーとマイルストンが先である。日付ヘッダー、マイルストン帯の空き、チャート本体の空き（親バーと、固定段より上を含む）の右クリックは「マイルストンを追加」だけを出す。新しい当たり図形は足さない。日付は `isoDateAtChartX` で、ポインタの横位置が含まれる暦日である。日の左端を含み、次の日の左端は含まない。表示期間の外は出さない。印とタスクバーは先に受け、空きの項目は出さない。線を引くモードでは出さない。

⌘ または Ctrl と矢印の判定は `matchChartScroll` と `chartScrollOffset` である。`useAppKeyboard` が `scrollBy` を呼ぶ。移動量は表示倍率を掛けた行の高さで、押し続けは keydown のリピートである。Shift または Alt が一緒のときと、ダイアログが開いているときは呼ばない。右クリックメニューはこのキーで閉じる。端で位置が変わらなくても閉じる。

タスクの追加、マイルストンの追加、複製、同じグループでの並べ替えは `matchAddTaskShortcut`、`matchAddMilestoneShortcut`、`matchDuplicateTaskShortcut`、`matchReorderTaskShortcut` である。`decideAppKey` が押下を決め、ダイアログが開いているあいだと線を引くモードのあいだは実行しない。検索欄、入力欄、選択欄、編集できる領域では操作しない。ボタンでは操作し、実行しないときも入力欄以外では `preventDefault` する。右クリックメニューと ☰ と追加の種類のメニューを閉じる。実行するときはフックがアプリ root の開く処理と `useSchedule` の `commitTaskReorder` を呼ぶ。

タスクのクリック選択と Shift+クリック、⌘ または Ctrl+クリック、↑↓、Shift+↑↓ は `taskSelection` の純関数と `useSchedule` が受け、見えている行の id だけを対象にする。Mac では Ctrl+クリックはトグルに使わない。2件以上選ぶと線を引くモードは終わる。MCP の `selected_task` は `selectedTaskId` が非 null のときだけ組み立てる。MCP の `selected_tasks` は `taskSelection.ids` を文書順に並べたタスクの配列で組み立てる。

キーを押したときの編集、削除、ファイル操作、取り消しは `decideAppKey` が決める。浮動メニューを閉じるときは `schedule-viewer:close-menus` を `Toolbar` と `AppMenu` が受け取る。`menuFocus` は、フォーカスがあるメニューの直下の項目だけを ↑↓ で動かす。修飾キー付きの矢印は項目移動に使わない。☰ で「最近開いたファイル」の行にフォーカスがあるとき、修飾の無い → でサブメニューを開き、サブメニュー内では ← で閉じて行へ戻る。履歴が空で行が無効のときは、↑↓ の移動先に含めず、→ でも開かない。Escape はサブメニューが開いていればそれだけを閉じ、閉じていれば ☰ を閉じる。↑↓ のタスク選択は `adjacentVisibleTaskId` と `navigateTaskSelection` である。絞り込みパネルが開いているあいだも ↑↓ のタスク選択は動かさない（アプリ root の `filterPanelOpen` を `decideAppKey` に渡す）。ダイアログや絞り込み・線を引く・詳細パネル・設定の項目編集覆いなど、モード内の Esc／Enter／Tab／矢印の説明は `modeKeyboardReference` とショートカット一覧ダイアログの「編集中・モード内」節に揃える。移動後の `activeId` に対してアプリ root の `revealTaskRow` を呼び、行が縦に画面外なら入るところまでスクロールする。Alt+←→ は選択件数が1以上のとき `useSchedule` の `moveSelectedTasksByDays` で選択中のすべてを同じ日数だけ動かす。Shift+Alt+←→ は1件のときだけ終了日をずらす。Delete と Backspace、コマンドパレットの削除は選択件数が1以上のとき有効である。`useAppKeyboard` の effect の依存に `selectedTaskIds`、`navigateTaskSelection`、`moveSelectedTasksByDays` を含める。⌘/Ctrl+Shift+D は `copyScheduleDiff` で差分全文をコピーする。ショートカット一覧は `matchOpenShortcutsHelp` が ? と F1 で開き、ダイアログ、検索欄、入力欄、選択欄、ボタンでは開かない。コマンドパレットは `matchOpenCommandPalette` が ⌘/Ctrl+K で開き、ほかのダイアログが開いているあいだは開かない。候補は `commandPalette` が絞る。実行はコマンドパレットからアプリ root の既存操作を呼ぶ。開く、保存、別名保存、書き出し、差分を表示、差分をコピー、JSON を表示の前に、開いているタイトル入力を `flushTitleEdit` で確定する。⌘/Ctrl+S、⌘/Ctrl+Shift+S、⌘/Ctrl+O、⌘/Ctrl+Shift+O も同じ。macOS のデスクトップ版だけ `useMacOSAppMenu` が画面上部のメニューを置く。ファイルメニューの開く、新しいウィンドウで開く、保存、別名保存、書き出し、JSON を表示も、先に同じ確定を呼ぶ。保存の提案ファイル名は `getDocumentTitle` から作る。⌘ または Ctrl と L は `matchAppShortcut` の `link` で、線を引くモードの開始と終了である。修飾キーの無い L では始まらない。ダイアログ、検索欄、入力欄、選択欄では効かない。ボタンにフォーカスがあっても効く。⌘ または Ctrl と N は `note` で、選択中のタスクのノートダイアログを開く。効く場所は L と同じである。選択が無いときと線を引くモードでは開かない。キーのリピートでは開かない。右クリックメニューは閉じる。Shift も Alt も無い ⌘/Ctrl+N は `blocksBrowserShortcut` が真で、開かないときもブラウザに渡さない。Shift 付きは渡す。⌘ または Ctrl と +、=、− は `matchDisplayScale` で、`stepDisplayScale` が表示サイズを一段進める。押し続けは keydown のリピートである。ダイアログ、検索欄、入力欄、選択欄、ボタンでも `preventDefault` してページズームを止め、右クリックメニューを閉じる。線を引くモードは終わらせない。固定の端で段が変わらないときは保存値を変えない。自動は解決済みの倍率を小数第2位で段と比べ、固定の段にして保存する。自動で 200% の拡大は 200% を保存する。

座標の基準は `pxPerDay` である。日付と横 x の変換の正本は `chartDateScale` と `chartScrollMap` にある。縦の内容 y・表示 y・Stage y は `chartVerticalMap`、DOM 重ねの位置は `layoutChartDomOverlay` である。日付から x を計算し、ズームのたびに描き直す。CSS の拡大は使わない。表示期間の基準は、`categories` と `outline` の全タスクと全マイルストンのうち、最も早い日付の6日前から最も遅い日付の7日後までである（`computeTimelineRange`）。`useTimelineView` は、その日数に `extraTimelineDaysForRightEdge` で足した日数を加える。帯に出ているマイルストン名（画面は全角24文字まで）と、月表示の右端の年月ラベルが内容の右端に収まるまで延ばす。FILTER-11 で隠したグループの名前と、FILTER-13 で隠したマイルストンの名前では延ばさない。`fitPxPerDayToViewport` は「全体」表示で、延ばした日数を含めて幅に収まる `pxPerDay` を求める。`useTimelineView` はファイルを開いて path epoch が進んだときだけ描画原点を新しい期間に合わせ、横位置と一覧の縦位置を 0 にする。`pxPerDay` は変えない。開くときに `fitViewAfterOpen` は呼ばない。「全体」は `fitToWidth` で `fitPxPerDayToViewport` を使い、縦位置は変えない。チャート幅が 0 以下のときは「全体」の適用を待ち、幅が付いてから同じ計算をやり直す。最も早い日が後ろへ動いて、左端のスクロールでは同じ日を保てないときは、`resolveTimelineOrigin` が描画の原点を据え置く。他のバーは動かない。ディスクからの読み直しと MCP の `replace_schedule` は開く世代を進めず、ズームとスクロールは残す。書き出しは、見えている行から同じ余白で決め直し、右は書き出すマイルストン名の全文と年月ラベルまで延ばす。

バーの移動と端のドラッグのあいだ、開始日と終了日は `layoutDragDateChips` で置き、ドラッグ中日付ラベルが Konva の文字で描く。文字の大きさは `headerHeight / 40`（表示倍率）に従い、`pxPerDay` には従わない。文書は離すまで変えない。触っているタスクが端の線だけ、`previewLinkBroken` の日付で色を決め、そのバーの見た目の位置へアンカーを移す。他の線は確定した位置と色のままである。日付は書き出しには入らない。

`uiScale` は文字と行の倍率で、行 32px、バー 20px、マイルストン段 26px には layout の基準値を掛ける。ヘッダー高さの正本は chart-space ヘッダー高さトークン 40px であり、layout モジュールは `scaledChartHeaderHeight` を呼ぶ薄い皮である。アプリ root は丸めた `headerHeight` を CSS 変数 `--chart-header-height` に書き、サイドバーとタイムラインのヘッダー DOM はそれを読む。自動は幅 1100px、高さ 780px を基準にし、1 未満にはしない。固定は 0.5 から 2 である。

マイルストンの段は、グループごとに、日付順に見て、同じ1日幅でひし形が重なるときだけ段を増やす。名前の長さでは段を増やさない。画面の名前は、次のひし形の手前と、全角24文字分の幅上限のうち狭い方で `truncateMilestoneLabel` する。見積もりは `monthHeaderLabelWidth` と同じ太字余裕である。切り詰めた名前のホバー全文はマイルストンホバーが `ChartDomOverlay` で帯の外に重ね、`milestoneHoverLabel` で折り返しと高さの切り詰めを決める。帯から渡す id だけの型は `MilestoneHoverState` である（T5 で hooks 境界のため model に置く）。保存日付とドラッグ中の確定予定日の月/日チップは `MilestoneDateChipOverlay` が、`resolveMilestoneDateChipHover` と `resolveMilestoneDateChipDrag` の結果を同じ `ChartDomOverlay` に載せる。書き出しで段を増やす境界は、ひし形の右端から名前までの空きを描画と揃えて測る。書き出しは同じグループ内で、全文が次のひし形を越えるときだけ段を増やす。横位置の原点は固定なので、スクロールしても段は変わらない。FILTER-11 で隠したグループは帯にも書き出しの線にも出さない。その日付は期間の端に使わない。超過の枠は残す。

## 主なアルゴリズム

| 処理 | 内容 |
| --- | --- |
| 行の絞り込み | `taskMatchesFilter` と `showEmptyHierarchyRows` が系統、担当、ステータス、確度、期限、破綻、マイルストン、タグ、名前、ノート、追加項目（`taskMatchesFieldFilters`）をすべて満たすタスクだけを残す。タグは選んだもののどれかを持つときだけ残す（OR）。ほかの条件とは同時に満たす。タグを一つも選んでいないときはタグでは絞らない。`fields` が無いときは追加項目では絞らない。絞り込みも系統も無いときはタスク0件のグループとカテゴリも行に出す。それ以外は0件のグループとカテゴリは行にしない。折りたたみの鍵はカテゴリとグループの `id` である |
| 見出し行の固定 | `layoutStickyHeaders`、`scrollYToRevealTask`、`scrollYToShowSelectedTask` が見えている行のうち、展開して配下が残っているカテゴリとグループを、上端へ最大2行残す。`levels` と `outline` では見ている枝の祖先を段の数だけ残す（最大4行）。画面に収まるときと折りたたんだ行は残さない。追加と複製では `scrollYToRevealTask` で固定段の下へ寄せる。選択では `scrollYToShowSelectedTask` が、見えている行は縦位置を変えず、画面外だけ入るところまで動かす |
| ホイールのスクロール | `resolveWheelScroll` がチャート本体と左一覧は縦と横の量で上下左右。Shift は縦の量を左右に使い、軸の入れ替えでは一度だけ。日付ヘッダーとマイルストン帯は縦と横を左右に足す。Shift で軸の入れ替えのときは一度だけ足す。Ctrl または ⌘ は `deltaY` だけで拡大縮小する |
| 系統 | `lineageTaskIdsFromTasks` と `lineageTaskIdsFromTasksWithConnections` が起点から先行と後続を辿る。起点を通らない枝は入れない。`lineageIncludesConnections` が真のときは繋がりの相手とその前後を届くところまで足す |
| 線を足す | `tryAddPredecessorLink` が後続の `predecessors` に起点を足した候補を、循環と先行参照と先行 ID の重複で見る。通ったときだけ保存する |
| 前後の線 | `linkPoints` が先行の右端から後続の左端へ。最後は右向きで、頭がバーの外に残る。間隔が足りないときは先行バーの外側を回る |
| 線の当たり | `nearestLinkHit` がポインタから折れ線までの距離が 8px 以内の、一番近い 1 本 |
| チャートの当たり | `resolveChartHover` と `milestoneMarkHit` がタスク、マイルストン、線の順。マイルストンは円と名前と隙間。選択中バーはハンドル分広げる。固定段より上はタスクと線に当てない。線モードの終点は一覧、バーの左端、ポインタ。空きの右クリックは当たりを足さず、「マイルストンを追加」になる。日付は `isoDateAtChartX` |
| 循環 | `validateDependencyCycles` が先行を深さ優先でたどり、たどっている途中のタスクへ戻ったら循環とみなす。編集の保存時と、チャートで線を足すときにも見る |
| 破綻 | `isBrokenLink` が後続の開始が先行の終了より前。同じ日は破綻でない |
| ドラッグ中の日付 | `layoutDragDateChips` と `previewDatesForDrag` が開始と終了を月/日で、棒と互いの地と他の棒を避けて置く。離したときに入る日に数字を合わせる |
| ドラッグ中の線の色 | `previewLinkBroken` が触っているタスクが端の線だけ、preview の日付で破綻を見る |
| 親バー | `summarizeSpans` と親バー描画が開始順に並べ、次が前の終了の翌日以前ならつなぐ。1日空くと分ける。見えているタスクだけを渡す。カテゴリ、グループ、`levels` の見出し行のいずれも、`summary` があるとき親バーを描く |
| 左の行の進捗 | `categoryRollupPercent` と `groupRollupPercent` が配下タスクを同じ重さで平均し四捨五入。`status` が `done` のタスクは 100。それ以外は進捗欄の数字。絞り込み・折りたたみ・系統で隠れたタスクも含む。親バーとは別 |
| タスクの項目と進捗 | `normalizeScheduleDocument`、`progressFromTodoItems`、`normalizeTaskWithTodos` が読み込みと保存で `todos` があるタスクの `progress` を件数で上書き。左のタスク行の `3/6` は `taskTodoCountLabel`。詳細は EDIT-22 |
| イナズマ線 | `lightningDate`、`buildTimelineLightningPolyline`、イナズマ線描画が項目の `role` と開始・終了・今日。一覧に無い `id` はどの期間でも今日。行の中央で折れる |
| 期限超過 | `isOverdue` が未着手と着手済みで終了が今日より前。完了、管理外、一覧に無い `id` は超過にしない |
| ステータスの編集 | `statusEdit`、`statusCatalogEditHistory` と `useStatusCatalogEditorOverlay` が項目の追加、更新、並べ替え、削除（最後の1件は外さない）、一覧 ID の採番、保存前の検証。覆いの `StatusCatalogEditorPanel` が下書きを持つ。覆いを開いてから閉じるまでの取り消しは `statusCatalogEditHistory` が項目の配列と選んでいる `id` を最大 100 段で持つ。色の連続変更は離すまで 1 段にまとめる。保存と「新しい一覧」「コピーして作る」は `saveCatalog` でアプリデータへ書く。「外す」は `removeCatalog` でアプリデータから消す。覆いからの外しでは覆いを閉じず、残った一覧の先頭を開く。設定の外しと他ウィンドウの外しでは、編集中の一覧が消えたときに覆いを閉じる。使用中の切り替えは変えない。設定ファイルモードは `writeStatusesAtPath`。覆いの開閉・claim・外部同期は `useCatalogEditorOverlayCore` |
| メンバーの編集 | `memberEdit`、`memberCatalogEditHistory`、`memberCatalogEditSession` と `useMemberCatalogEditorOverlay` が人の追加、更新、並べ替え、削除、`id` の採番（`member-N`）、任意の説明、保存前の検証。空の `members` 配列も保存できる。覆いの `MemberCatalogEditorPanel` が下書きを持つ。取り消しは `memberCatalogEditHistory`。保存と「新しいカタログ」「コピーして作る」は `saveCatalog` でアプリデータへ書く。「外す」は `removeCatalog`。同時編集は `claim_member_catalog_edit` / `release_member_catalog_edit`（`member_catalog_edit`）。設定ファイルモードは `writeMembersAtPath`。書き出しだけは `save_members_json`。覆いの開閉・claim・外部同期は `useCatalogEditorOverlayCore` |
| 拡張項目の定義 | `fieldDefinitionEdit`、`fieldExtensionEdit`、`FieldExtensionEditorOverlay`、`useFieldExtensionEditorOverlay` が下書きのキー採番、保存前の検証、拡張 JSON の保存と合成キー衝突の拒否。プラグイン ID の変更は `useFieldExtensionCatalog` の `saveCatalog` が新 ID で取り込みしてから古いカタログを消す。「新しい拡張」と「コピーして作る」のあとはアプリ root から渡した `refreshCatalogs` でこのウィンドウの一覧を読み直してからラジオを描く。利用者が覆いを閉じたときは `onClosedByUser` で設定の「拡張項目」を開き直す。外部読み直しは `forceClose` で設定を開かない。`defaultFieldValuesForNewTask` は `useSchedule` の `addTask` が選んでいる拡張の定義だけを使う。`hasOpenEditDialog` に覆いを含め、即時反映と外部更新の読み直し前に覆いを閉じる。覆い中は ⌘/Ctrl+Z をスケジュールへ渡さない。設定ファイルモードでは `fieldExtensions` はピン留めとして読み、`editableFieldExtension` だけを覆いで直す。作成と削除は `create_workspace_editable_field_extension` と `delete_workspace_editable_field_extension`。保存は `write_field_extension_at_path` が編集用のパスだけを許可する |
| ステータスの色 | `statusColorFor` と `barColors` が一覧の項目の色。無い `id` は中立色。期限超過は枠だけ赤。文字色は `labelColorOn` が地の明るさで決める |
| マイルストン超過 | `milestonesExceededBy` が終了日が対応マイルストンの日付より後 |
| マイルストンの編集 | `applyMilestoneEdit` が名前、日付、確度、`groupId` を1件だけ書く。配列の位置と `id` は残す。未知の `groupId` は元のまま |
| 帯の縦位置のグループ | `milestoneGroupIdAtBandY` が見えている帯ブロックの `offsetY` と `height` で、右クリック追加の初期グループを決める |
| マイルストン追加のグループ | `ensureMilestoneGroupForAdd` が希望の `groupId` があればそれを使う。無ければ先頭。グループ0件なら「マイルストン」を作る |
| 外部更新の判断 | `scheduleExternalReload` が不正、同じ内容、確認、即時反映 |
| 起動時の前回ファイル | `scheduleRecovery` が保存済みなら開く。一致なら未保存を復元、違いなら競合。ファイル無しと不正は別の結果 |
| 書き出しの期間 | `exportView` が見えている行と、選んだマイルストン。画面全体の期間は使わない |

## ビルドとツール

Vite は、ブラウザ版の `npm run dev` ではポート 5173、`tauri dev` ではポート 1420 を使い、`src-tauri` の変更では再起動しない。開発時の依存関係の事前バンドルは `optimizeDeps.noDiscovery` と `optimizeDeps.include` で固定し、セッション中に再バンドルしない。Vitest は `src/**/*.test.ts` を Node、`src/**/*.test.tsx` を jsdom の 2 プロジェクトで実行する。TypeScript は `strict` で、`npm run build` の `tsc` が型を見る。ESLint は `dist`、`src-tauri`、`mockup`、`.cursor` を見ない。チャート座標の自前計算を禁ずる ESLint ガードの対象と規則の正本は `eslint.config.js` である。フォルダ全体の複数ルールは、`src/shared/chart-space/` と、同ファイルがフォルダ全体を対象にした `src/features/<feature>/` に掛ける。`src/features/row/` と `src/features/sidebar/` には `chart-space/no-scroll-y-math-outside-helper` だけを掛ける。

チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には、chart-space の `no-scroll-x-math-outside-helper`、`no-scroll-y-math-outside-helper`、`no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`uiScale` 禁止と数値リテラル 40・48 禁止は掛けない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。

Rust は 1.98.1 で、CI は `cargo clippy -- -D warnings` と `cargo test --locked` を実行する。バージョン番号は `package.json`、`package-lock.json`、`tauri.conf.json`、`Cargo.toml`、`Cargo.lock` を `scripts/check-version-sync.ts` で揃える。同じ検査で `plugins.updater.endpoints` がその版のメジャー用 `updater-X` を指すことも見る。形式は `X.Y.Z`、`X.Y.Z-alpha.N`、または `X.Y.Z-beta.N` である。各数字と `N` は 1 桁なら `0` を許し、2 桁以上の先頭 `0` は付けない。`postinstall` は、その OS 向けの Tauri CLI があることを確認する。

安定版の Release 本文は CHANGELOG から組み立てる。Pre-release の本文は [scripts/prerelease-release-body-path.ts](../scripts/prerelease-release-body-path.ts) で選ぶ。アルファは [scripts/release-body-alpha.md](../scripts/release-body-alpha.md)、ベータは [scripts/release-body-beta.md](../scripts/release-body-beta.md) の短い文だけである。安定版の組み立ては [src/features/app-update/model/releaseNotes.ts](../src/features/app-update/model/releaseNotes.ts) と [scripts/build-release-notes.ts](../scripts/build-release-notes.ts) が担う。版の節が無いときだけ本文生成は失敗する。番号が無い項目は本文に残し、番号がある項目だけ GitHub のリンクにする。版とブランチとタグの検査は [src/features/app-update/model/releaseVersion.ts](../src/features/app-update/model/releaseVersion.ts) と [scripts/check-release-push.ts](../scripts/check-release-push.ts) が担う。検査ジョブはタグを取得してから判定する。安定版ではビルド前に GitHub Release を作る。Ubuntu は `release-deb`、Apple Silicon の Mac は `release-dmg`、Windows は `release-windows-store` が MSIX を Store へ提出する。Pre-release の Windows は `release-windows-nsis` である。安定版の `checksums` は `latest-linux-x86_64.json` と `latest-darwin-aarch64.json` を `latest.json` にまとめる。Pre-release は `latest-windows-x86_64.json` も含める。Pre-release では GitHub の Latest を付けず、`updater-X` も更新しない。安定版の `checksums` だけが [scripts/publish-updater-channel.ts](../scripts/publish-updater-channel.ts) で `updater-X` を更新し、より大きいメジャーが無いときだけ [scripts/finalize-stable-github-release-latest.ts](../scripts/finalize-stable-github-release-latest.ts) で Latest を付ける。`checksums` は `release-deb` と `release-dmg` の成功を待ち、`release-windows-store` の成否では止まらない。

npm スクリプトと CI の分岐は [開発ガイド](development.md#npm-スクリプト) にある。

## 注意点

- `computeVisibleRows` の既定の行高は `layoutSizes.ts` の `LAYOUT_ROW_HEIGHT`（32）である。画面が使うのは、`App.tsx` が `scaledLayoutSizes` から渡す高さである
- 書き出しは、表示中の Konva を撮るのではなく、モデルから SVG を組み立て直す。見た目は近づけるが、別の実装である
- `mockup/schedule-viewer-mockup.html` は初期の検証用で、アプリからは参照しない。ESLint の対象外である
- schemaVersion 1 の移行関数はあるが、移行結果の 2 は必ず拒否する。schemaVersion 3 は確度が無いタスクを `committed` にしてから、schemaVersion 4 と同じくカテゴリとグループへ名前から決まる ID を付ける。schemaVersion 5 のマイルストンに確度が無いときは `committed` を足し、続けて schemaVersion 7 に上げる。schemaVersion 6 はタグなしのまま 7 に上げる。schemaVersion 7 は `status` の値を変えずに 8 に上げる。schemaVersion 8 は中身を変えずに 9 に上げる。未保存の比較は、その schemaVersion 9 の保存形式である。実際に開けるのは 3〜9 である
- 取り消しはドラッグの途中では積まない。離したときの確定が1ステップである
- タスクの並べ替えと別グループへの移動は `tasks.ts` の `reorderTaskInGroup` と `moveTaskToGroup`、`src/features/row/model/taskOrder.ts` の `resolveTaskDropTarget` が挿入位置と兄弟の可視性を決める。左一覧の握りドラッグは `reorderBaseRows`（文書行）と比べ、ポインタの内容 Y は `reorderPointerContentYForDocumentRows` でそのより上の試し行の高さを引いてから渡す。同じグループの挿入位置は、動かしているタスクを除いたあとである。折りたたんだグループ行は候補にしない。グループの並べ替えと別カテゴリへの移動は `tasks.ts` の `moveGroupToCategory` と `src/features/row/model/groupOrder.ts` の `resolveGroupDropTarget` が挿入位置と、同じカテゴリのグループが全部行に出ているかを決める。名前が重なる位置と、元のカテゴリのグループが無くなる位置は候補にしない。カテゴリとグループの追加と削除は `tasks.ts` の純粋関数と `src/features/hierarchy-edit/hooks/useHierarchyEditMutations.ts` が確定する。カテゴリの並べ替えは `tasks.ts` の `reorderCategories` と `src/features/row/model/categoryOrder.ts` が挿入位置と、行に出ているカテゴリが全部かを決める。ドラッグ中は `src/features/row/hooks/useRowReorderPreview.ts` が `reorderPreview` を持ち、`src/features/row/hooks/useScheduleRowReorder.ts` が行だけを仮表示し、離したときに `commitCategories` で1件積む。並べ替えを始めるのは各行の左端の握りだけで、`src/features/row/model/taskOrder.ts` の `classifyHandleDrag` が 3px を超えたかを見る。方向は問わない。3px 以内で離した握りは何もせず、選択を変えない。握りの右クリックも `RowGrip` が止める。並べ替え中は、`src/features/row/model/reorderDragBlock.ts` の `reorderDragBlockRows` が、いま見えている行の並びから半透明の塊を決め、`src/features/sidebar/components/Sidebar.tsx` がその塊をポインタの縦位置に描く。タスクは1行、グループは見えている配下のタスク行まで、カテゴリは見えている配下のグループ行とタスク行まで含める。左の一覧の仮の位置では、塊に入った行の中身は出さない。
