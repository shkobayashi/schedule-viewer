# 操作機能（`src/features/commands/`）

右クリックメニュー、コマンドパレット、☰ の描画と候補組み立て、右クリック項目の振り分け、ショートカットの判定、パレットと ☰ の dispatch、キーボードの購読、macOS メニューはこのディレクトリに置く。各機能の右クリック項目の定義は、その機能の `operations/` に残る。画面の組み立てホストは外に残る（`App.tsx`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は `src/core/`・`src/shared/`、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と `io/`、`src/core/`・`src/shared/`、および他機能の公開 model を読んでよい。`components/` は本機能の `model/` と共有 UI、および schedule-file の公開 model を読んでよい。`operations/` は右クリック項目を各機能の公開 `operations/` から組み立てる。`io/` は本機能の `model/` と、他機能の公開 model を読んでよい。`hooks/`・`components/`・`model/`・`io/`・`operations/` は、他機能の `hooks/`・`io/`・`components/` を読まない。例外は置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。右クリック、パレット、☰、ショートカットの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が右クリックメニュー、コマンドパレット、キーボードの購読、macOS メニューを載せ、項目の組み立てと実行先を渡す。`Toolbar.tsx` が ☰ を載せる
- **各機能の右クリック項目** — タスク編集、マイルストン、階層編集、吹き出し、依存線の `operations/` が本機能の項目の型を読む
- **ショートカット一覧** — 初回案内のショートカット一覧が本機能のキー文言を読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/commands/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。画面の部品とフックは `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`ContextMenu.tsx`、`CommandPalette.tsx`、`AppMenu.tsx`、`contextMenuTypes.ts`、`appMenuStructure.ts`、`useAppKeyboard.ts`、`useMacOSAppMenu.ts`、`commandsDesktopIo.ts`、`macOSAppMenuIo.ts` は専用の単体試験を置かない。右クリック項目の組み立ての試験は `operations/contextMenuItems.test.ts` にある。☰ の履歴の DOM 試験は `components/AppMenu.recent.dom.test.tsx` にある。画面の混合 DOM 試験は機能外に残る。吹き出しの主 FT として走査するキー判定の試験は `model/appKeyboard.test.ts` にある。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/AppMenu.tsx](components/AppMenu.tsx) | ☰ メニューを描き、ファイル行と末尾行の実行を扱う。 |
| [components/CommandPalette.tsx](components/CommandPalette.tsx) | コマンドパレットを描き、候補の絞り込みと実行を扱う。 |
| [components/ContextMenu.tsx](components/ContextMenu.tsx) | 右クリックメニューを描き、項目の選択と閉じる操作を扱う。 |
| [hooks/useAppKeyboard.ts](hooks/useAppKeyboard.ts) | キー押下を購読し、判定結果に応じて画面の操作を呼ぶ。 |
| [hooks/useMacOSAppMenu.ts](hooks/useMacOSAppMenu.ts) | macOS のアプリメニューを載せ、最新の実行先を渡す。 |
| [io/commandsDesktopIo.ts](io/commandsDesktopIo.ts) | デスクトップ実行かどうかと、現在のウィンドウを閉じる操作を扱う。 |
| [io/macOSAppMenuIo.ts](io/macOSAppMenuIo.ts) | macOS のアプリメニューを Tauri で組み立てて載せる。 |
| [model/appKeyboard.ts](model/appKeyboard.ts) | キー押下から、アプリが実行する操作を決める。 |
| [model/appMenuStructure.ts](model/appMenuStructure.ts) | ☰ と macOS メニューで共有する項目の並びとショートカット文言を持つ。 |
| [model/commandPalette.ts](model/commandPalette.ts) | コマンドパレットの候補と、実行先と、絞り込みを組み立てる。 |
| [model/commandPaletteShortcuts.ts](model/commandPaletteShortcuts.ts) | コマンドパレットの行に出すショートカット文言を返す。 |
| [model/contextMenuTypes.ts](model/contextMenuTypes.ts) | 右クリックメニューの項目と対象の型を持つ。 |
| [model/dispatchPaletteCommand.ts](model/dispatchPaletteCommand.ts) | パレット、☰、macOS ファイルメニューの操作 ID を実行先へ振り分ける。 |
| [model/shortcuts.ts](model/shortcuts.ts) | ショートカットの判定と、画面に出すキー文言を返す。 |
| [operations/contextMenuItems.tsx](operations/contextMenuItems.tsx) | 右クリック対象ごとに、各機能の項目を組み立てて返す。 |
<!-- feature-file-index:end -->
