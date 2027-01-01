# アプリ更新機能（`src/features/app-update/`）

自動更新のオンオフと更新確認の判定、更新の画面の流れ、アプリ更新と Pre-release インストーラ保存の Tauri 呼び出し、版番号の読み取り、外部 URL を開く呼び出しはこのディレクトリに置く。知らせの部品は `src/app/layout/` にある。画面の組み立てホストは外に残る（`App.tsx`、`src/app/layout/SettingsDialog.tsx`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は `src/model/` を読んでよい。`hooks/` は本機能の `model/` と `io/`、および `src/model/` を読んでよい。`io/` は `@tauri-apps/api/core` の `invoke`、`@tauri-apps/api/app` の版番号、`@tauri-apps/plugin-opener` の外部 URL を読む。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。更新の判定、画面の流れ、コマンドの呼び出し先を変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が更新の流れのフック、自動更新のオンオフ、Pre-release のタグ一覧とインストーラ保存を呼ぶ。更新の流れへは窓の前面ラベル、いずれかの窓が前面か、開いている窓の一覧、起動完了の報告を関数で渡す
- **設定** — `src/app/layout/SettingsDialog.tsx` が更新の知らせを出す
- **ファイルの控え** — `useScheduleFile.ts` が更新前の控えの完了と取りやめを呼ぶ
- **MCP** — 操作のフックが自動更新のオンオフの書き込みを呼ぶ
- **共有設定** — `src/features/settings/hooks/useSharedSettingsRevision.ts` が自動更新の保存キーを読む
- **知らせの部品** — 更新の知らせは `src/app/layout/UpdateOfferNotice.tsx` にある

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/app-update/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは `App.tsx` が読む。`io/` は `App.tsx`、本機能のフック、`src/app/useScheduleFile.ts`、設定ダイアログ、変更履歴が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`io/applicationUpdate.ts`、`io/appVersion.ts`、`io/openExternalUrl.ts` は専用の単体試験を置かない。更新の流れの試験は `hooks/useAppAutoUpdate.flow.test.tsx` にある。設定の版表示を見る混合 DOM 試験は `src/hooks/useAppAutoUpdate.settingsVersion.dom.test.tsx` に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useAppAutoUpdate.ts](hooks/useAppAutoUpdate.ts) | アプリ更新の確認、知らせ、入れ直しの画面の流れを扱う。 |
| [io/applicationUpdate.ts](io/applicationUpdate.ts) | アプリ更新と Pre-release インストーラ保存の Tauri 呼び出しを扱う。 |
| [io/appVersion.ts](io/appVersion.ts) | デスクトップ版のアプリ版番号を Tauri から読む。 |
| [io/openExternalUrl.ts](io/openExternalUrl.ts) | 外部 URL を Tauri で開く。 |
| [io/storeDistribution.ts](io/storeDistribution.ts) | Microsoft Store 配布かどうかを Tauri から読む。 |
| [model/appUpdateUi.ts](model/appUpdateUi.ts) | 更新知らせの画面状態を返す。 |
| [model/autoUpdate.ts](model/autoUpdate.ts) | 自動更新のオンオフと、更新確認の受け入れと失敗の分け方を判定する。 |
| [model/betaRelease.ts](model/betaRelease.ts) | Pre-release の表示と保存可否を返す。 |
| [model/releaseNotes.ts](model/releaseNotes.ts) | 変更履歴から Release 本文を組み立てる。 |
| [model/releaseVersion.ts](model/releaseVersion.ts) | 版番号の解析、比較、更新先 URL を返す。 |
<!-- feature-file-index:end -->
