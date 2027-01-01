# アプリ更新機能（`src/features/app-update/`）

アプリ更新と Pre-release インストーラ保存の Tauri 呼び出しはこのディレクトリに置く。更新の判定、画面の流れ、知らせの部品は、いまは `src/model/`、`src/hooks/`、`src/components/` に残る。自動更新のオンオフの読み書きは、MCP が呼ぶので段階 5 まで `src/model/autoUpdate.ts` に残る。画面の組み立てホストは外に残る（`App.tsx`、`SettingsDialog.tsx`）。

## 層と依存

本機能の `io/` は `@tauri-apps/api/core` の `invoke` だけを読む。`model/`・`hooks/`・`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。更新コマンドの呼び出し先を変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が Pre-release のタグ一覧とインストーラ保存を呼ぶ
- **更新の流れ** — `useAppAutoUpdate.ts` が更新の開始、受け入れ、取りやめ、UI 同期、背面通知を呼ぶ
- **ファイルの控え** — `useScheduleFile.ts` が更新前の控えの完了と取りやめを呼ぶ
- **窓のセッション** — 起動完了、前面ラベル、開いている窓の一覧は `src/features/window/io/windowSessionIo.ts` を `useAppAutoUpdate.ts` が読む。終了時の控えの書き終わりは、画面の組み立てが schedule-file のフックへ渡す

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/app-update/index.ts` のようなバレルも作らない。他機能は本機能の `io/` を読まない。`io/` は `App.tsx`、`useAppAutoUpdate.ts`、`useScheduleFile.ts` が更新コマンドのために読む。

## 試験の置き場

`io/applicationUpdate.ts` は専用の単体試験を置かない。更新の流れの試験は `src/hooks/useAppAutoUpdate.flow.test.tsx` に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [io/applicationUpdate.ts](io/applicationUpdate.ts) | アプリ更新と Pre-release インストーラ保存の Tauri 呼び出しを扱う。 |
<!-- feature-file-index:end -->
