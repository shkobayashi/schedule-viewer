# 設定機能（`src/features/settings/`）

配色の好みと、ファイルに結びつく見方の引き継ぎに触れる純粋関数と、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`SettingsDialog.tsx`）。表示サイズ、行の密度、一覧の幅、JSON スキル、設定変更の通知は、いまは `src/model/` に残る。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`hooks/`・`components/`・`io/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。設定の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` と `main.tsx` が配色の読み書きと適用を呼ぶ。設定ダイアログは外に残る
- **ファイルを開く** — `useScheduleFile.ts` と `applyOpenedFileOptions.ts` が見方の引き継ぎ計画を呼ぶ
- **他機能** — mcp が配色の型を呼び、speech-bubble の試験が配色の適用を呼ぶ
- **設定変更の通知** — `useSharedSettingsRevision.ts` が配色の保存キーを読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/settings/index.ts` のようなバレルも作らない。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [model/colorScheme.ts](model/colorScheme.ts) | 配色の好みの読み書きと、画面への適用を扱う。 |
| [model/fileBoundViewCarryOver.ts](model/fileBoundViewCarryOver.ts) | ファイルに結びつく見方を、同じパスのときだけ引き継ぐ計画を返す。 |
<!-- feature-file-index:end -->
