# イナズマ線部品の置き場所

イナズマ線機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/` と `operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/lightningDate.ts`、`model/lightningPolyline.ts`、`model/htmlLightning.ts`、`model/excelLightning.ts` | 扱いと日付からの折れ位置（`lightningDate.ts`）、画面用の座標列（`lightningPolyline.ts`）、HTML / SVG 書き出し用の polyline（`htmlLightning.ts`）、Excel 書き出しでイナズマ線がオンのときの今日の縦線（`excelLightning.ts`） |
| components | `components/TimelineLightningLine.tsx` | チャート上のイナズマ線を Konva で描く |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 座標

画面の横位置は、ホストが渡す `dateToX` をそのまま使います。画面の縦位置は、`contentYToViewportY(row.y, scrollY) + rowHeight / 2` です。HTML は縦スクロールが無いので、`bodyTop + row.y + rowHeight / 2` です。`src/features/lightning-line/` には、親バー機能と同様に chart-space のフォルダ全体ガードを掛けます（[eslint.config.js](../../../../eslint.config.js)）。

## 共有に残すもの

次は `src/features/lightning-line/` の外に残り、本機能から export されるモジュールをホストや書き出しが呼びます。

- **タイムライン組み立て** — `Timeline.tsx` と `TimelineChartBodyStage.tsx` が座標列と `TimelineLightningLine` を載せる
- **書き出し** — `src/features/export/model/exportHtml.ts`、`src/features/export/model/exportExcel.ts`
- **折れ位置の参照** — `src/sample/anchorSample.test.ts`、`e2e/browser-regression/helpers/konvaUi.ts`
- **設定と MCP** — `showLightningLine`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。