# 書き出し機能（`src/features/export/`）

HTML と SVG と Excel の書き出し組み立て、提案ファイル名、Excel の左の列の選び、保存と列の読み書き、形式のダイアログに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`）。

## 層と依存

model・io・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`hooks/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。書き出しの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が書き出しと形式のダイアログを呼ぶ
- **JSON の提案名** — `src/features/schedule-file/model/scheduleFileName.ts` が `exportFilename` を呼ぶ
- **MCP** — `useMcpActionExecutor.ts` が列の判定を呼び、列の読みは画面の組み立てが渡す
- **Excel の図形** — bar、summary-bar、milestone、lightning-line、dependency-line、speech-bubble の公開 model を本機能が呼ぶ
- **表示の控え** — 列の読み書きは `src/features/window/model/windowDisplayDesktopBridge.ts` を呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/export/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`exportFilename.ts`、`excelExportDate.ts`、`excelExportTypes.ts`、`excelTimeColumns.ts`、`excelSheetColors.ts`、`io/scheduleExportFile.ts`、`io/excelExportColumnsStore.ts`、`components/ExportFormatDialog.tsx` は専用の単体試験を置かない。`excelExportColumns.desktop.test.ts` はデスクトップの列保存の試験で、対応する本番は `io/excelExportColumnsStore.ts` である。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/ExportFormatDialog.tsx](components/ExportFormatDialog.tsx) | 書き出しの形式と Excel の左の列を選ぶ。 |
| [io/excelExportColumnsStore.ts](io/excelExportColumnsStore.ts) | Excel の左の列の選びを読み書きする。 |
| [io/scheduleExportFile.ts](io/scheduleExportFile.ts) | HTML と SVG と Excel の書き出しを保存する。 |
| [model/excelDateColumnBorder.ts](model/excelDateColumnBorder.ts) | Excel の日付列に付ける縦罫線の色を返す。 |
| [model/excelExportColumns.ts](model/excelExportColumns.ts) | Excel の左の列の選び方を扱う。 |
| [model/excelExportDate.ts](model/excelExportDate.ts) | Excel の左の日付列の幅を置く。 |
| [model/excelExportTypes.ts](model/excelExportTypes.ts) | Excel の図形と吹き出しの型を置く。 |
| [model/excelLayout.ts](model/excelLayout.ts) | Excel の本文行と見出し行の高さを返す。 |
| [model/excelSheetColors.ts](model/excelSheetColors.ts) | Excel シートの休日色と罫線色とタスク名の色を置く。 |
| [model/excelTimeColumns.ts](model/excelTimeColumns.ts) | Excel の日付列を表示単位ごとに組み立てる。 |
| [model/exportExcel.ts](model/exportExcel.ts) | Excel の書き出しペイロードを組み立てる。 |
| [model/exportFilename.ts](model/exportFilename.ts) | 書き出しと JSON の提案ファイル名を作る。 |
| [model/exportHtml.ts](model/exportHtml.ts) | HTML と SVG の書き出しを組み立てる。 |
| [model/exportView.ts](model/exportView.ts) | 書き出しに載せるマイルストンと期間と絞り込みの文言を決める。 |
<!-- feature-file-index:end -->
