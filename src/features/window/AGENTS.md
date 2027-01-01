# ウィンドウ機能（`src/features/window/`）

ウィンドウ見出し、ファイルを開いたときのスクロールと選択の戻し方、ウィンドウごとの表示状態の型と控え、表示状態の読み書き、見出しと表示状態のフック、ウィンドウ生成・起動・閉じる・終了の Tauri 呼び出し、見方の読み書き、MCP の閉じる待ちはこのディレクトリに置く。閉じる待ちは公開 model にあり、登録解除と破棄は io にある。閉じるときの登録解除は、組み立て側が本機能の io から渡す。前面になったときの作業領域の読み直しは、作業領域機能の `src/features/workspace/model/workspaceReloadOnWindowFocus.ts` にある。画面の組み立てホストは外に残る（`App.tsx`）。Excel 列と表示の控えを一緒に見る試験は機能外に残る。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と `io/`、および `src/shared/ui/errorMessage.ts` を読んでよい。`io/` は本機能の `model/` を読んでよい。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。見出し、表示状態、開き直しの戻し方を変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が見出しと表示状態のフック、表示の控え、開き直しの戻し方を呼ぶ
- **他機能** — settings と export の読み書きが表示の控えと型を呼ぶ。schedule-file の起動復旧フックが開き直しの文脈の型と、起動・ドロップの型を呼ぶ。schedule-file のフックは窓操作と見方の読み書きを、画面の組み立てから関数で受け取る
- **窓の呼び出し** — `App.tsx` と `src/app/useScheduleFile.ts` と `src/app/useSchedulePeerNotice.ts` が本機能の `io/` を読む。MCP と catalogs の編集覆いと、アプリ更新の流れと、commands のキーボードと macOS メニューは、画面の組み立てから窓の関数を受け取る
- **閉じる待ち** — MCP と `src/app/useScheduleFile.ts` が本機能の公開 model を読む。登録解除と破棄は `src/app/useScheduleFile.ts` が本機能の io を呼ぶ。登録解除の関数は `src/app/useScheduleFile.ts` が本機能の io から渡す
- **残る試験** — Excel 列と表示の控えの混合試験は `src/features/export/model/windowDisplayExcelPerWindow.test.ts` にある

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/window/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは `App.tsx` が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/windowDisplayTypes.ts`、`model/windowDisplayDesktopBridge.ts`、`model/windowDisplayState.ts`、`model/windowSessionTypes.ts`、`model/windowUiStateTypes.ts`、`io/windowCloseIo.ts`、`io/windowDisplayIo.ts`、`io/windowSessionIo.ts`、`io/windowUiStateIo.ts`、`hooks/useWindowTitle.ts` は専用の単体試験を置かない。表示状態の読み書きの試験は `hooks/useWindowDisplayPersistence.test.ts` にある。閉じる待ちの早期終了の試験は `model/windowCloseCoordination.test.ts` にある。Excel 列と表示の控えの混合試験は `src/features/export/model/windowDisplayExcelPerWindow.test.ts` にある。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useWindowDisplayPersistence.ts](hooks/useWindowDisplayPersistence.ts) | ウィンドウの表示状態を読み、変更を保存する。 |
| [hooks/useWindowTitle.ts](hooks/useWindowTitle.ts) | ウィンドウ見出しを文書名と未保存に合わせて更新する。 |
| [io/windowCloseIo.ts](io/windowCloseIo.ts) | 閉じるときの登録解除と、登録解除後のウィンドウ破棄を行う。 |
| [io/windowDisplayIo.ts](io/windowDisplayIo.ts) | 表示状態の Tauri 呼び出しとブラウザ保存の読み取りを扱う。 |
| [io/windowSessionIo.ts](io/windowSessionIo.ts) | ウィンドウの起動、閉じる、終了、ドロップ、前面の Tauri 呼び出しを扱う。 |
| [io/windowUiStateIo.ts](io/windowUiStateIo.ts) | ウィンドウの見方の読み書きを Tauri で行う。 |
| [model/windowCloseCoordination.ts](model/windowCloseCoordination.ts) | MCP の閉じる待ちと、閉じる処理へ渡す登録解除・破棄の関数を保持する。 |
| [model/windowDisplayDesktopBridge.ts](model/windowDisplayDesktopBridge.ts) | デスクトップ版の表示状態の控えを持つ。 |
| [model/windowDisplayState.ts](model/windowDisplayState.ts) | 表示状態と保存用の形を相互に変換する。 |
| [model/windowDisplayTypes.ts](model/windowDisplayTypes.ts) | ウィンドウごとの表示状態の型と既定値を持つ。 |
| [model/windowSessionTypes.ts](model/windowSessionTypes.ts) | ウィンドウの起動、一覧、控えの扱い、前面通知の型を持つ。 |
| [model/windowTitle.ts](model/windowTitle.ts) | ウィンドウ見出しの文字列を組み立てる。 |
| [model/windowUiStateApply.ts](model/windowUiStateApply.ts) | ファイルを開いたときのスクロールと選択の戻し方を決める。 |
| [model/windowUiStateTypes.ts](model/windowUiStateTypes.ts) | ウィンドウの見方の読み書きの型を持つ。 |
<!-- feature-file-index:end -->
