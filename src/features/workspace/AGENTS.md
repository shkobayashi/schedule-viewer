# 作業領域機能（`src/features/workspace/`）

設定ファイルの解析、相対パス、保存計画、表示名、拡張項目の書き出し、前面時の読み直し判定、フォルダ書き出しと保存の Tauri 呼び出し、束縛のフックはこのディレクトリに置く。設定ファイルの読み込みと、他機能が呼ぶ Tauri 呼び出しは、段階 5 まで `src/model/workspaceLoad.ts` に残る。保存スロットの収集は、MCP が呼ぶので段階 5 まで `src/model/collectWorkspaceSaveSlots.ts` に残る。画面の組み立てホストは外に残る（`App.tsx`、`useScheduleFile.ts`、`SettingsDialog.tsx`）。前面読み直しの混合 DOM 試験は機能外に残る。型と検証は `src/core/catalog/` にある。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、他機能の公開 model、および段階 5 まで残る `src/model/scheduleFile.ts` を読んでよい。`hooks/` は本機能の `model/` と、段階 5 まで残る `src/model/workspaceLoad.ts` を読んでよい。`io/` は本機能の `model/` と、段階 5 まで残る `src/model/scheduleFile.ts` を読んでよい。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。設定ファイルの解析、保存計画、表示名を変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が束縛のフック、保存計画、保存と書き出しの Tauri 呼び出しを呼ぶ
- **ファイル操作** — `useScheduleFile.ts` が開き分けと前面読み直しの判定を呼ぶ。読み込みの Tauri は `src/model/workspaceLoad.ts` に残る
- **設定** — `SettingsDialog.tsx` が表示名を呼ぶ。束縛の要約とエラー文は `src/model/workspaceLoad.ts` に残る
- **他機能** — mcp が保存計画を呼ぶ。catalogs の表示は `src/model/workspaceLoad.ts` の表示用関数を呼ぶ。schedule-file の起動復旧は `src/model/workspaceLoad.ts` の Tauri 呼び出しを呼ぶ
- **残る Tauri** — 設定ファイルの読み込みと受理は `src/model/workspaceLoad.ts` に残る。保存スロットの収集は `src/model/collectWorkspaceSaveSlots.ts` に残る
- **残る試験** — 読み込みの試験は `src/model/workspaceLoad.test.ts` に残る。保存スロットの試験は `src/model/collectWorkspaceSaveSlots.test.ts` に残る。前面読み直しの混合 DOM 試験は `src/hooks/scheduleFile/` に残る

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/workspace/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックと io は `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/workspaceDisplay.ts`、`io/workspaceExport.ts`、`hooks/useWorkspaceBinding.ts` は専用の単体試験を置かない。読み込みと保存スロットの試験は機能外に残る。前面読み直しの混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useWorkspaceBinding.ts](hooks/useWorkspaceBinding.ts) | いまのウィンドウの設定ファイル束縛を持つ。 |
| [io/workspaceExport.ts](io/workspaceExport.ts) | 設定ファイル一式のフォルダ書き出しの Tauri 呼び出しを扱う。 |
| [io/workspaceSaveAppData.ts](io/workspaceSaveAppData.ts) | 設定ファイル保存の Tauri 呼び出しを扱う。 |
| [model/workspaceDisplay.ts](model/workspaceDisplay.ts) | 設定ファイルの表示用の名前を組み立てる。 |
| [model/workspaceFieldExtensionExport.ts](model/workspaceFieldExtensionExport.ts) | 拡張項目の書き出しファイル名と本文を整える。 |
| [model/workspaceJson.ts](model/workspaceJson.ts) | 設定ファイルの文字列を解析し、開き分けとパス解決を行う。 |
| [model/workspacePath.ts](model/workspacePath.ts) | 設定ファイルの相対パスと保存先の既定を扱う。 |
| [model/workspaceReloadOnWindowFocus.ts](model/workspaceReloadOnWindowFocus.ts) | 前面になったとき設定ファイルを読み直すかを決める。 |
| [model/workspaceSave.ts](model/workspaceSave.ts) | 設定ファイル保存の可否と計画を返す。 |
<!-- feature-file-index:end -->
