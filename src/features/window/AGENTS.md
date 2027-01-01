# ウィンドウ機能（`src/features/window/`）

ウィンドウ見出し、ファイルを開いたときのスクロールと選択の戻し方、ウィンドウごとの表示状態の型と控え、表示状態の読み書き、見出しと表示状態のフックはこのディレクトリに置く。ウィンドウ生成、起動、閉じる、終了などの Tauri 呼び出しは、他機能が呼ぶので段階 5 まで `src/model/windowSession.ts` に残る。ウィンドウの見方の読み書きも、スケジュールファイルのフックが呼ぶので段階 5 まで `src/model/windowUiState.ts` に残る。閉じる操作のフックは、MCP が読むので段階 5／6 まで `src/hooks/useWindowSession.ts` に残る。前面になったときの作業領域の読み直しは、作業領域機能の `src/features/workspace/model/workspaceReloadOnWindowFocus.ts` にある。画面の組み立てホストは外に残る（`App.tsx`）。Excel 列と表示の控えを一緒に見る試験は機能外に残る。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と `io/`、および段階 5 まで残る `src/model/scheduleFile.ts` の `isTauri` と `src/model/errors.ts` を読んでよい。`io/` は本機能の `model/` を読んでよい。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。見出し、表示状態、開き直しの戻し方を変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が見出しと表示状態のフック、表示の控え、開き直しの戻し方を呼ぶ
- **他機能** — settings と export の読み書きが表示の控えと型を呼ぶ。schedule-file の起動復旧フックが開き直しの文脈の型を呼ぶ
- **残る Tauri** — ウィンドウ生成、起動、閉じる、終了、見方の読み書きは `src/model/windowSession.ts` と `src/model/windowUiState.ts` に残る
- **残るフック** — 閉じる操作は `src/hooks/useWindowSession.ts` に残る。MCP と `useScheduleFile.ts` が読む
- **残る試験** — Excel 列と表示の控えの混合試験は `src/model/windowDisplayExcelPerWindow.test.ts` に残る

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/window/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは `App.tsx` が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/windowDisplayTypes.ts`、`model/windowDisplayDesktopBridge.ts`、`model/windowDisplayState.ts`、`io/windowDisplayIo.ts`、`hooks/useWindowTitle.ts` は専用の単体試験を置かない。表示状態の読み書きの試験は `hooks/useWindowDisplayPersistence.test.ts` にある。Excel 列と表示の控えの混合試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useWindowDisplayPersistence.ts](hooks/useWindowDisplayPersistence.ts) | ウィンドウの表示状態を読み、変更を保存する。 |
| [hooks/useWindowTitle.ts](hooks/useWindowTitle.ts) | ウィンドウ見出しを文書名と未保存に合わせて更新する。 |
| [io/windowDisplayIo.ts](io/windowDisplayIo.ts) | 表示状態の Tauri 呼び出しとブラウザ保存の読み取りを扱う。 |
| [model/windowDisplayDesktopBridge.ts](model/windowDisplayDesktopBridge.ts) | デスクトップ版の表示状態の控えを持つ。 |
| [model/windowDisplayState.ts](model/windowDisplayState.ts) | 表示状態と保存用の形を相互に変換する。 |
| [model/windowDisplayTypes.ts](model/windowDisplayTypes.ts) | ウィンドウごとの表示状態の型と既定値を持つ。 |
| [model/windowTitle.ts](model/windowTitle.ts) | ウィンドウ見出しの文字列を組み立てる。 |
| [model/windowUiStateApply.ts](model/windowUiStateApply.ts) | ファイルを開いたときのスクロールと選択の戻し方を決める。 |
<!-- feature-file-index:end -->
