# イナズマ線機能（`src/features/lightning-line/`）

イナズマ線に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`Timeline.tsx`、`TimelineChartBodyStage.tsx`）。書き出しのオーケストレータも外に残る（`exportHtml.ts`、`exportExcel.ts`）。HTML / SVG のイナズマ線組み立ては `model/htmlLightning.ts` にある。

## 層と依存

model・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/` を import しない。`hooks/` と `operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。イナズマ線の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `Timeline.tsx` が座標列を作り、`TimelineChartBodyStage.tsx` が `TimelineLightningLine` を載せる
- **HTML 書き出し入口** — `src/features/export/model/exportHtml.ts` が `htmlLightning` を呼び、イナズマ線の HTML / SVG を payload に載せる
- **Excel 書き出し入口** — `src/features/export/model/exportExcel.ts` が `excelTodayLineDescriptor` を呼ぶ
- **設定と MCP** — `showLightningLine` の入れ物は横断なので、このディレクトリへ移さない

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/lightning-line/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

主 FT は `src/features/lightning-line/feature-tests/` 直下には無い。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/lightning-line/docs/spec-units.json`、22 単位）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 5 ファイルである。`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`。これらの `// spec:` も対応の正本に含む。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/TimelineLightningLine.tsx](components/TimelineLightningLine.tsx) | チャート上のイナズマ線を Konva で描く。 |
| [model/excelLightning.ts](model/excelLightning.ts) | Excel 書き出しで、イナズマ線がオンのときの今日の縦線を組み立てる。 |
| [model/htmlLightning.ts](model/htmlLightning.ts) | HTML と SVG の書き出し用にイナズマ線の polyline を組み立てる。 |
| [model/lightningDate.ts](model/lightningDate.ts) | 扱いと日付からイナズマ線の折れ位置を返す。 |
| [model/lightningPolyline.ts](model/lightningPolyline.ts) | 画面と HTML で使うイナズマ線の座標列を組み立てる。 |
<!-- feature-file-index:end -->