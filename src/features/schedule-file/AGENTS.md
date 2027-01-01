# スケジュールファイル機能（`src/features/schedule-file/`）

スケジュール JSON の読み込み前検証、検証エラーの日本語整形、文字列の解析、直列化、ファイル名、ハッシュ、読み込み上限、パス鍵、監視と保存の待ち時間、ブラウザでは監視を始めない判定、ドロップ判定、最近開いたファイルの純粋関数、起動復旧と外部更新の純粋関数、ファイルが見つからないときとディスクのハッシュが違うときのエラーコード、ファイルの開く・保存・監視・控えの書き込み、最近開いたファイルの Tauri 呼び出し、ブラウザのドロップ購読、ファイル操作のフック、最近開いたファイルのフック、ファイル操作のダイアログはこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`src/app/useScheduleFile.ts`）。画面の混合 DOM 試験も機能外に残る。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と `io/`、および他機能の公開 model を読んでよい。`io/` は本機能の `model/` を読んでよい。`components/` は共有 UI と、他機能の公開 model を読んでよい。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。読み込み前検証、解析、直列化、ファイル操作の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **ファイル読み込みと保存** — `useScheduleFile.ts` が本機能のフックと `io/` を呼び、解析結果を受け取り、直列化を呼ぶ。差分と MCP のファイル読みと保存は、画面の組み立てが `io/` の関数を渡す。窓操作と見方の読み書きと、設定ファイルの読み込みも、`useScheduleFile.ts` が本機能のフックへ渡す
- **画面マウント** — `App.tsx` が本機能のダイアログを載せる
- **文書確定** — `src/features/document/hooks/useScheduleDocumentCommit.ts` が直列化を呼ぶ
- **検証スクリプト** — `scripts/check-schedule.ts` と `scripts/validate-schedule-cli.ts` が読み込み前検証を呼ぶ
- **持ち出しスキル** — write-schedule の検証バンドルが同じ検証を含む
- **他機能** — task-edit、hierarchy-edit、dependency-line、diff が検証エラーの日本語整形を呼ぶ。diff と mcp は解析も呼ぶ。mcp はディスクのハッシュ不一致のエラーコードも呼ぶ。explain と mcp の試験は直列化を呼ぶ。workspace、diff、mcp はファイル名と上限を呼ぶ。filter の保存フックはブラウザ保存の橋と定数を読む
- **最近開いたファイル** — `App.tsx`、☰、macOS のファイルメニュー、コマンドパレット、`useScheduleFile.ts` が本機能の最近ファイルの model とフックと Tauri 呼び出しを読む
- **ブラウザのドロップ購読** — `main.tsx` が本機能の `io/browserFileDropGuard.ts` を呼ぶ
- **残る試験** — 読み込み前検証の試験は `model/assigneeIds.test.ts`、`model/scheduleSemantics.test.ts`、`model/scheduleMigrate.test.ts`（parse と validate の移行）、`model/taskTodos.test.ts`、`model/serialize.test.ts` にある。ほかは `src/model/` と他機能の試験に残る。ファイル操作の混合 DOM 試験は `src/hooks/scheduleFile/` に残る

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/schedule-file/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フック、ダイアログ、`io/` は `App.tsx`、`main.tsx`、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/validateSchedule.ts` と `model/serializeScheduleDocument.ts` は専用の単体試験を置かない。読み込み前検証の試験は `model/assigneeIds.test.ts`、`model/scheduleSemantics.test.ts`、`model/scheduleMigrate.test.ts`（parse と validate の移行）、`model/taskTodos.test.ts`、`model/serialize.test.ts` にある。ほかは `src/model/` と他機能の試験に残る。`model/playgroundParse.test.ts` は playground の解析試験で、対応する本番は `model/parseScheduleText.ts` である。`model/browserFileBridge.ts` の試験は `model/browserFileBridge.dom.test.tsx` である。`applyOpenedFileOptions.ts` と各フック、各ダイアログ、`io/scheduleFileIo.ts`、`io/recentFilesAppData.ts`、`io/browserFileDropGuard.ts` は専用の単体試験を置かない。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/DiscardChangesDialog.tsx](components/DiscardChangesDialog.tsx) | 未保存の変更を破棄してよいかを確認する。 |
| [components/ExternalChangeDialog.tsx](components/ExternalChangeDialog.tsx) | 保存時にファイルが外部で更新されていたとき、上書きか別名保存かを選ばせる。 |
| [components/ExternalReloadDialog.tsx](components/ExternalReloadDialog.tsx) | 外部更新の確認と、画面とファイルの合成結果を出す。 |
| [components/JsonDialog.tsx](components/JsonDialog.tsx) | いまのスケジュール JSON を読み取り専用で出す。 |
| [components/MissingScheduleFileDialog.tsx](components/MissingScheduleFileDialog.tsx) | 前回のファイルが見つからないことを知らせる。 |
| [components/RecoveryConflictDialog.tsx](components/RecoveryConflictDialog.tsx) | 未保存の控えとディスクの内容が違うとき、どちらを開くか選ばせる。 |
| [components/RecoveryInvalidDialog.tsx](components/RecoveryInvalidDialog.tsx) | 復旧用の控えが読めないことを知らせ、破棄させる。 |
| [components/ScheduleErrorDialog.tsx](components/ScheduleErrorDialog.tsx) | スケジュールを読み込めない理由をダイアログで出す。 |
| [hooks/applyOpenedFileOptions.ts](hooks/applyOpenedFileOptions.ts) | スケジュールを開いたあとの後処理オプションの型を持つ。 |
| [hooks/pollGate.ts](hooks/pollGate.ts) | 外部更新の監視を止める条件と、読み取り失敗の回数を判定する。 |
| [hooks/recoveryApply.ts](hooks/recoveryApply.ts) | 復旧の受け入れ後に、途中で進んだ操作が無いかを見て画面へ載せる。 |
| [hooks/saveFlight.ts](hooks/saveFlight.ts) | 保存処理が同時に一つだけ走るよう、実行中かどうかを持つ。 |
| [hooks/scheduleOpenDiscardScope.ts](hooks/scheduleOpenDiscardScope.ts) | 開く前とサンプルを閉じる前に、未保存の破棄確認が要るかを返す。 |
| [hooks/scheduleWindowCloseIntent.ts](hooks/scheduleWindowCloseIntent.ts) | ウィンドウを閉じるとき、終了相当かと破棄確認が要るかを判定する。 |
| [hooks/useRecentFiles.ts](hooks/useRecentFiles.ts) | 最近開いたファイルの一覧を読み、消す。 |
| [hooks/useScheduleDropOpen.ts](hooks/useScheduleDropOpen.ts) | スケジュールと作業領域のドロップを受け、開く先を決める。 |
| [hooks/useScheduleExternalReload.ts](hooks/useScheduleExternalReload.ts) | 開いているファイルの外部更新を監視し、読み直しと確認を進める。 |
| [hooks/useScheduleRecoveryDraft.ts](hooks/useScheduleRecoveryDraft.ts) | 未保存の編集を復旧用の控えへ書き、終了時に揃える。 |
| [hooks/useScheduleSave.ts](hooks/useScheduleSave.ts) | スケジュールの保存と別名保存を進め、失敗を知らせる。 |
| [hooks/useScheduleStartupRecovery.ts](hooks/useScheduleStartupRecovery.ts) | 起動時に控えと前回のファイルを読み、画面へ戻す。 |
| [hooks/useWindowUiPersistence.ts](hooks/useWindowUiPersistence.ts) | ウィンドウごとの表示状態を保存し、起動時に戻す。 |
| [io/browserFileDropGuard.ts](io/browserFileDropGuard.ts) | ブラウザがドロップしたファイルへページを移さないようにする。 |
| [io/recentFilesAppData.ts](io/recentFilesAppData.ts) | 最近開いたファイルの読み書きと記録を Tauri で行う。 |
| [io/scheduleFileIo.ts](io/scheduleFileIo.ts) | スケジュールの開く、保存、監視、控えの書き込みを Tauri とブラウザで行う。 |
| [model/browserFileBridge.ts](model/browserFileBridge.ts) | ブラウザではファイルの監視もドロップの購読も始めない。 |
| [model/constants.ts](model/constants.ts) | 外部更新の監視、知らせ、控え書き込み、読み取り失敗の待ち時間を持つ。 |
| [model/droppedScheduleExternalDispatch.ts](model/droppedScheduleExternalDispatch.ts) | 外部ドロップを、拒否・無視・開くのいずれかに決める。 |
| [model/droppedScheduleMessages.ts](model/droppedScheduleMessages.ts) | ドロップを受けられないときの画面文言を持つ。 |
| [model/droppedScheduleOpenGate.ts](model/droppedScheduleOpenGate.ts) | 画面の操作が途中のとき、ドロップを受けられるかを判定する。 |
| [model/droppedScheduleOpenRoute.ts](model/droppedScheduleOpenRoute.ts) | ドロップしたパスを、どのウィンドウで開くか決める。 |
| [model/droppedSchedulePaths.ts](model/droppedSchedulePaths.ts) | OS から渡されたパス一覧を、開く候補かどうかに仕分ける。 |
| [model/hashTextSha256.ts](model/hashTextSha256.ts) | 文字列の SHA-256 を十六進で返す。 |
| [model/parseScheduleText.ts](model/parseScheduleText.ts) | スケジュール JSON の文字列を解析し、検証済み文書と正規化 JSON を返す。 |
| [model/recentFiles.ts](model/recentFiles.ts) | 最近開いたパスの読み書きと、一覧の並べ方を扱う。 |
| [model/recentFilesMenu.ts](model/recentFilesMenu.ts) | 最近開いたファイルのメニュー見出しと項目を組み立てる。 |
| [model/scheduleExternalReload.ts](model/scheduleExternalReload.ts) | ディスクの本文と未保存の有無から、外部更新を反映するか確認するかを決める。 |
| [model/scheduleFileErrors.ts](model/scheduleFileErrors.ts) | スケジュールファイルが見つからないときと、ディスクのハッシュが違うときのエラーコードを持つ。 |
| [model/scheduleFileLimits.ts](model/scheduleFileLimits.ts) | スケジュール JSON の読み込み上限バイト数を持つ。 |
| [model/scheduleFileName.ts](model/scheduleFileName.ts) | スケジュールのパスからファイル名と親ディレクトリを取り、保存の提案名を作る。 |
| [model/schedulePathKey.ts](model/schedulePathKey.ts) | 同じファイルを別表記で開いているウィンドウを突き合わせる鍵を作る。 |
| [model/scheduleRecovery.ts](model/scheduleRecovery.ts) | 起動時の控えとディスク内容から、開く・復元・競合・欠落を決める。 |
| [model/serializeScheduleDocument.ts](model/serializeScheduleDocument.ts) | スケジュール文書の各部を、保存用の JSON 文字列へ直列化する。 |
| [model/validateSchedule.ts](model/validateSchedule.ts) | スケジュール JSON の読み込み前検証と、検証エラーの日本語整形を扱う。 |
<!-- feature-file-index:end -->
