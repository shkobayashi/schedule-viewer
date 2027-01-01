# 設定機能（`src/features/settings/`）

配色の好み、ファイルに結びつく見方の引き継ぎ、行の密度、吹き出しの枠、イナズマ線、左一覧の列、表示サイズ、一覧の幅、共有設定の改訂キーと通知、デスクトップの Tauri 実行判定に触れる純粋関数と読み書き、改訂の購読フック、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`src/app/layout/SettingsDialog.tsx`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。`hooks/` は本機能の `model/`、および他機能の公開 model を読んでよい。`io/` は本機能の `model/`、`src/core/`・`src/shared/`、および他機能の公開 model を読んでよい。`components/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。設定の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が配色と表示の好みの読み書きと適用と、改訂の購読フックを呼び、共有設定の改訂の書き込みを catalogs のフックと編集覆いへ渡す。設定ダイアログは外に残る
- **キーボード** — 画面の組み立てが表示サイズの書き込みを、commands のキーボード購読へ渡す
- **ファイルを開く** — `useScheduleFile.ts` と `src/features/schedule-file/hooks/applyOpenedFileOptions.ts` が見方の引き継ぎ計画を呼ぶ
- **他機能** — mcp、sidebar、speech-bubble が表示の好みの型と定数を呼び、mcp が配色と表示サイズの型を呼び、sidebar が一覧の幅の定数を呼び、speech-bubble の試験が配色の適用と表示サイズの保存キーを呼ぶ。本機能の読み書きは `src/features/window/model/` の表示の控えと型を呼ぶ
- **設定変更の通知** — 本機能の `hooks/useSharedSettingsRevision.ts` が改訂キーと配色の保存キーを読む。改訂の書き込みは本機能の `io/` にある

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/settings/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは `App.tsx` が読む。`io/` は `App.tsx` と設定ダイアログが読み書きのために読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`io/viewPreferences.ts`、`io/tauriRuntime.ts`、`model/sharedSettingsRevision.ts` は専用の単体試験を置かない。`io/uiScale.desktop.test.ts` はデスクトップ版の表示サイズ保存の試験で、対応する本番は `io/uiScale.ts` である。`io/sidebarWidth.test.ts` は一覧の幅の保存の試験で、対応する本番は `io/sidebarWidth.ts` である。`io/sharedSettingsRevision.test.ts` は改訂の書き込みの試験で、対応する本番は `io/sharedSettingsRevision.ts` である。`hooks/useSharedSettingsRevision.test.ts` は改訂の購読の試験で、対応する本番は `hooks/useSharedSettingsRevision.ts` である。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useSharedSettingsRevision.ts](hooks/useSharedSettingsRevision.ts) | 他ウィンドウの共有設定の変更を受けて読み直す。 |
| [io/sharedSettingsRevision.ts](io/sharedSettingsRevision.ts) | 共有設定の改訂を localStorage に書き、他ウィンドウへ知らせる。 |
| [io/sidebarWidth.ts](io/sidebarWidth.ts) | 左一覧の希望幅の読み書きを扱う。 |
| [io/tauriRuntime.ts](io/tauriRuntime.ts) | デスクトップの Tauri 実行かどうかを返す。 |
| [io/uiScale.ts](io/uiScale.ts) | 表示サイズの読み書きを扱う。 |
| [io/viewPreferences.ts](io/viewPreferences.ts) | 行の密度、吹き出しの枠、イナズマ線、左一覧の列の読み書きを扱う。 |
| [model/colorScheme.ts](model/colorScheme.ts) | 配色の好みの読み書きと、画面への適用を扱う。 |
| [model/fileBoundViewCarryOver.ts](model/fileBoundViewCarryOver.ts) | ファイルに結びつく見方を、同じパスのときだけ引き継ぐ計画を返す。 |
| [model/layoutSizes.ts](model/layoutSizes.ts) | 表示倍率と行の密度から、画面が使う行・バー・ヘッダー・マイルストン段の高さを返す。 |
| [model/sharedSettingsRevision.ts](model/sharedSettingsRevision.ts) | 共有設定の改訂キーと、他ウィンドウへ渡す通知の形を持つ。 |
| [model/sidebarWidth.ts](model/sidebarWidth.ts) | 左一覧の希望幅の定数、保存値の読み取り、表示幅の計算を扱う。 |
| [model/uiScale.ts](model/uiScale.ts) | 表示サイズの型、保存値の読み取り、倍率の計算を扱う。 |
| [model/viewPreferences.ts](model/viewPreferences.ts) | 行の密度、吹き出しの枠、イナズマ線、左一覧の列の型と保存値の読み取りを扱う。 |
<!-- feature-file-index:end -->
