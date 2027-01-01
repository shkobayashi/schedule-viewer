# イナズマ線機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/lightningDate.ts` と `model/lightningDate.test.ts`、コンポーネントは `TimelineLightningLine.tsx` と `TimelineLightningLine.dom.test.tsx`）。いま 1 対 1 があるのは `lightningDate`、`lightningPolyline`、`htmlLightning`、`excelLightning`、`TimelineLightningLine` です。

`lightningDate.test.ts` は、扱いと期間による折れ位置、一覧に無い id、進捗を見ないこと、未来開始の着手済み、終了日が今日の行を見ます。`lightningPolyline.test.ts` は、座標列が今日の x で始まり本体下端で終わること、未着手の期間中は開始日の x へ折れること、見出し行は今日の x のままであること、scrollY 8・行 y 20・rowHeight 24 のとき画面の y が 24 であること、画面は試し行を飛ばすことを見ます。`htmlLightning.test.ts` は、contentHeight が正でないとき空であること、bodyTop 40・行 y 20・rowHeight 24 のとき y が 72 であること、未着手の期間中は開始日の x へ折れること、太さ 1.5 と不透明度 0.55 を見ること、試し行を飛ばさないことを見ます。`excelLightning.test.ts` は、オフ・期間外・行なしで null になること、今日の列への置き方、行数と行高だけで高さが変わることを見ます。`TimelineLightningLine.dom.test.tsx` は、橙色・太さ 1.5・不透明度 0.55・座標列と、同じ座標列で出したあと非表示にすると線が無いことを見ます。

`test/` 配下の共有ハーネスは、まだイナズマ線機能にはありません。

## 機能外に残す試験

イナズマ線だけを深く試すわけではないが、イナズマ線を含む経路を確認する試験は、引き続きホスト側や書き出し側に置きます。

- `src/app/layout/timeline/timelineT5Modules.test.ts` — `buildTimelineLightningPolyline` の export
- `src/features/export/model/exportHtml.test.ts` — HTML 書き出しのイナズマ線（表示と非表示も見る）
- `src/features/export/model/exportExcel.test.ts` — Excel 書き出しの今日の縦線
- `src/sample/anchorSample.test.ts` — サンプル日の折れ位置
- ブラウザ回帰（`e2e/browser-regression/`）— チャート上のイナズマ線表示

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/lightning-line/feature-tests/` 直下にはありません。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/lightning-line/docs/spec-units.json`、22 単位）です。主 FT がある単位は 22 です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（イナズマ線を含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 5 ファイルです。`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は無い（回帰試験 0 本）です。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/lightning-line/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。