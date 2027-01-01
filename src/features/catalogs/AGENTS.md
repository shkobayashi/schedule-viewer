# カタログ機能（`src/features/catalogs/`）

メンバー、ステータス、色、カレンダー、拡張項目の編集と表示に触れる純粋関数、カタログの読み書き、カタログのフック、編集画面、設定のカタログ節、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、設定ダイアログ）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。`io/` は本機能の `model/` と core を読んでよい。`hooks/` は本機能の `model/` と `io/` を読んでよい。カタログのフックと拡張項目の編集覆いと、拡張項目の選択切り替えは、共有設定の改訂を進める関数を画面の組み立てから受け取る。編集覆いのフックは、前面のウィンドウへ移す関数を画面の組み立てから受け取る。`components/` は本機能の `model/`・`io/`・`hooks/` を読んでよい。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。カタログの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が本機能の hooks と編集覆いを載せ、前面のウィンドウへ移す関数と、共有設定の改訂を進める関数を渡す。設定ダイアログは外に残り、本機能の設定のカタログ節を載せる
- **文書確定** — `useSchedule.ts` が追加項目の初期値を呼ぶ
- **他機能** — sidebar、bar、filter、export、explain、mcp、dependency-line が公開 model を呼ぶ
- **作業領域** — `src/features/workspace/model/workspaceJson.ts`、`workspaceSave.ts` と `src/features/workspace/io/workspaceLoad.ts` が BOM 除去の公開 model を呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/catalogs/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。hooks、編集画面、設定のカタログ節、読み書きは `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`calendarEdit.ts`、`fieldDefinitionEditHistory.ts`、`settingsCalendarSectionCopy.ts`、`calendarCatalogId.ts`、`fieldExtensionCatalogText.ts`、`io/colorAppData.ts`、`io/statusAppData.ts`、`io/fieldExtensionAppData.ts` は専用の単体試験を置かない。`memberAppData.adopt.test.ts` はメンバー採用の Tauri 呼び出しの試験で、対応する本番は `io/memberAppData.ts` である。`useAppCalendar.clearedNotice.test.ts`、`useColorCatalog.clearedNotice.test.ts`、`useStatusCatalog.clearedNotice.test.ts` は使用中カタログが消えたときの状態バー文言の試験で、対応する本番は各 hook である。`catalogEditorOverlay.dom.test.tsx` は共通覆いの DOM 試験で、対応する本番は `components/CatalogEditorOverlay.tsx` である。混合の文言試験は `model/catalogEditDraftMessages.test.ts` と `io/catalogEditImportMessages.test.ts` にある。複数の編集画面を読む UI 試験は `components/catalogEditorOverlay.ui.test.ts` と `components/settingsCatalogSection.dom.test.tsx` にある。カタログ取り込みの混合 DOM 試験は `settingsCatalogIo.dom.test.tsx` にある。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/CatalogEditorOverlay.tsx](components/CatalogEditorOverlay.tsx) | カタログ編集覆いの共通枠と破棄確認を描く。 |
| [components/CatalogEditorPanelFooter.tsx](components/CatalogEditorPanelFooter.tsx) | カタログ編集パネルの追加・保存・書き出し操作を描く。 |
| [components/ColorCatalogEditorOverlay.tsx](components/ColorCatalogEditorOverlay.tsx) | 色一覧編集覆いを組み立てる。 |
| [components/ColorCatalogEditorPanel.tsx](components/ColorCatalogEditorPanel.tsx) | 色一覧の項目編集パネルを描く。 |
| [components/FieldDefinitionEditorPanel.tsx](components/FieldDefinitionEditorPanel.tsx) | 追加項目定義の編集パネルを描く。 |
| [components/FieldExtensionEditorOverlay.tsx](components/FieldExtensionEditorOverlay.tsx) | 拡張項目編集覆いを組み立てる。 |
| [components/MemberCatalogEditorOverlay.tsx](components/MemberCatalogEditorOverlay.tsx) | メンバー一覧編集覆いを組み立てる。 |
| [components/MemberCatalogEditorPanel.tsx](components/MemberCatalogEditorPanel.tsx) | メンバー一覧の項目編集パネルを描く。 |
| [components/SettingsCalendarSection.tsx](components/SettingsCalendarSection.tsx) | 設定のカレンダー欄を描く。 |
| [components/SettingsCatalogSection.tsx](components/SettingsCatalogSection.tsx) | 設定のカタログ節の共通枠を描く。 |
| [components/SettingsColorsSection.tsx](components/SettingsColorsSection.tsx) | 設定の色の欄を描く。 |
| [components/SettingsMembersSection.tsx](components/SettingsMembersSection.tsx) | 設定のメンバー欄を描く。 |
| [components/SettingsStatusesSection.tsx](components/SettingsStatusesSection.tsx) | 設定のステータス欄を描く。 |
| [components/StatusCatalogEditorOverlay.tsx](components/StatusCatalogEditorOverlay.tsx) | ステータス一覧編集覆いを組み立てる。 |
| [components/StatusCatalogEditorPanel.tsx](components/StatusCatalogEditorPanel.tsx) | ステータス一覧の項目編集パネルを描く。 |
| [hooks/useAppCalendar.ts](hooks/useAppCalendar.ts) | 稼働日カレンダーの読み込みと選択状態を保持する。 |
| [hooks/useCatalogEditorOverlayCore.ts](hooks/useCatalogEditorOverlayCore.ts) | カタログ編集覆いの開閉、同時編集、外部同期を扱う。 |
| [hooks/useColorCatalog.ts](hooks/useColorCatalog.ts) | 色一覧の読み込みと選択状態を保持する。 |
| [hooks/useColorCatalogEditorOverlay.ts](hooks/useColorCatalogEditorOverlay.ts) | 色一覧編集覆いの保存と切り替えを扱う。 |
| [hooks/useFieldExtensionCatalog.ts](hooks/useFieldExtensionCatalog.ts) | 拡張項目カタログの読み込みと選択状態を保持する。 |
| [hooks/useFieldExtensionEditorOverlay.ts](hooks/useFieldExtensionEditorOverlay.ts) | 拡張項目編集覆いの保存と切り替えを扱う。 |
| [hooks/useMemberCatalog.ts](hooks/useMemberCatalog.ts) | メンバー一覧の読み込みと選択状態を保持する。 |
| [hooks/useMemberCatalogEditorOverlay.ts](hooks/useMemberCatalogEditorOverlay.ts) | メンバー一覧編集覆いの保存と切り替えを扱う。 |
| [hooks/useStatusCatalog.ts](hooks/useStatusCatalog.ts) | ステータス一覧の読み込みと選択状態を保持する。 |
| [hooks/useStatusCatalogEditorOverlay.ts](hooks/useStatusCatalogEditorOverlay.ts) | ステータス一覧編集覆いの保存と切り替えを扱う。 |
| [io/calendarAppData.ts](io/calendarAppData.ts) | カレンダー一覧のアプリデータ読み書きとブラウザ移行を扱う。 |
| [io/catalogAppDataLoader.ts](io/catalogAppDataLoader.ts) | カタログ一覧のブラウザ保存と Tauri 読み書きを共通化する。 |
| [io/colorAppData.ts](io/colorAppData.ts) | 色一覧のアプリデータ読み書きと Tauri 呼び出しを扱う。 |
| [io/fieldExtensionAppData.ts](io/fieldExtensionAppData.ts) | 拡張項目カタログのアプリデータ読み書きと Tauri 呼び出しを扱う。 |
| [io/memberAppData.ts](io/memberAppData.ts) | メンバー一覧のアプリデータ読み書きと Tauri 呼び出しを扱う。 |
| [io/statusAppData.ts](io/statusAppData.ts) | ステータス一覧のアプリデータ読み書きと Tauri 呼び出しを扱う。 |
| [model/assigneeDisplay.ts](model/assigneeDisplay.ts) | 担当の表示名と札の文言を返す。 |
| [model/calendarCatalogId.ts](model/calendarCatalogId.ts) | カレンダー取り込みファイル名から一覧 ID を返す。 |
| [model/calendarEdit.ts](model/calendarEdit.ts) | カレンダー一覧 ID と週末の初期文書を返す。 |
| [model/catalogEditorCopy.ts](model/catalogEditorCopy.ts) | カタログ覆いの利用者向け文言を返す。 |
| [model/catalogEditorUi.ts](model/catalogEditorUi.ts) | カタログ覆いの編集可否と書き出し名を決める。 |
| [model/catalogMismatch.ts](model/catalogMismatch.ts) | 文書とカタログの不一致を判定する。 |
| [model/catalogSelectionCleared.ts](model/catalogSelectionCleared.ts) | 使用中カタログが消えたときの状態バー文言を返す。 |
| [model/chartCatalogDisplay.ts](model/chartCatalogDisplay.ts) | チャートに出すメンバーとカレンダーを選ぶ。 |
| [model/colorCatalogEditHistory.ts](model/colorCatalogEditHistory.ts) | 色一覧編集の取り消し履歴を保持する。 |
| [model/colorCatalogEditSession.ts](model/colorCatalogEditSession.ts) | 色一覧の外部変更に対する覆いの反応を決める。 |
| [model/colorEdit.ts](model/colorEdit.ts) | 色一覧の項目編集と JSON 化を扱う。 |
| [model/fieldDefinitionEdit.ts](model/fieldDefinitionEdit.ts) | 追加項目定義の下書きと文書への反映を扱う。 |
| [model/fieldDefinitionEditHistory.ts](model/fieldDefinitionEditHistory.ts) | 追加項目定義の編集履歴を保持する。 |
| [model/fieldExtensionCatalogText.ts](model/fieldExtensionCatalogText.ts) | 拡張項目カタログの JSON 本文を検証して文書にする。 |
| [model/fieldExtensionEdit.ts](model/fieldExtensionEdit.ts) | 拡張項目カタログの下書きと保存前判定を扱う。 |
| [model/memberCatalogEditHistory.ts](model/memberCatalogEditHistory.ts) | メンバー一覧編集の取り消し履歴を保持する。 |
| [model/memberCatalogEditSession.ts](model/memberCatalogEditSession.ts) | メンバー一覧の外部変更に対する覆いの反応を決める。 |
| [model/memberEdit.ts](model/memberEdit.ts) | メンバー一覧の項目編集と JSON 化を扱う。 |
| [model/settingsCalendarSectionCopy.ts](model/settingsCalendarSectionCopy.ts) | 設定のカレンダー節の文言を返す。 |
| [model/settingsCatalogSectionCopy.ts](model/settingsCatalogSectionCopy.ts) | 設定のカタログ節の文言を返す。 |
| [model/statusCatalogEditHistory.ts](model/statusCatalogEditHistory.ts) | ステータス一覧編集の取り消し履歴を保持する。 |
| [model/statusCatalogEditSession.ts](model/statusCatalogEditSession.ts) | ステータス一覧の外部変更に対する覆いの反応を決める。 |
| [model/statusDisplay.ts](model/statusDisplay.ts) | 左一覧のステータス表示を返す。 |
| [model/statusEdit.ts](model/statusEdit.ts) | ステータス一覧の項目編集と JSON 化を扱う。 |
| [model/stripUtf8Bom.ts](model/stripUtf8Bom.ts) | 先頭の UTF-8 BOM を除いた文字列を返す。 |
<!-- feature-file-index:end -->
