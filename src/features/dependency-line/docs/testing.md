# 前後（VIEW-08）と繋がり（VIEW-15）の依存線機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/excelConnector.ts` と `model/excelConnector.test.ts`）。1 対 1 があるのは、前後側の `dependencyGraph`、`dependencyLineGeometry`、`htmlDependencyLine`、`timelineLinkPolylines`、`timelineLinkPreviewPoints`、`timelineLinkPointerClick`、`excelConnector`、`TimelinePredecessorLinks` に加え、繋がり側の `chartLinkMode`、`connectionGraph`、`connectionArcGeometry`、`connectionArcLabelLayout`、`timelinePreparedConnectionArcs`、`excelConnectionCurve`、`connectionScheduleDiff`、`baselineDiffsConnections`、`AddConnectionDialog`、`TimelineConnectionArcs` です。`useTimelineLinkGesture` の専用試験は、まだありません。前後関係と繋がりの確定は `hooks/useDependencyLineMutations.test.ts` にあります。

`dependencyGraph.test.ts` は、先行の追加・重複・循環、見えているリンク、先行の削除を見ます。後続の開始が先行の終了と同じ日の組は破綻にせず、破綻なら両端の id を集めることも見ます。`dependencyLineGeometry.test.ts` は、折れ線の肘、当たり、経路上の中点を見ます。`timelineLinkPolylines.test.ts` は、行 y 16 と 40、anchors の y 28 と 52 での折れ線座標と、ドラッグ中の日付上書きで前後リンクが broken になること、同じ日のドラッグ上書きでは broken にならないことを見ます。`timelineLinkPreviewPoints.test.ts` は、ソースや終点が無いとき null になることと、`linkRight` からプレビュー終点への座標を見ます。`timelineLinkPointerClick.test.ts` は、ブラウザの二重クリック detail、同じタスクへの連続発火、窓の外や別タスクでの再発火を見ます。`excelConnector.test.ts` は、同じ行の直線、broken による色、折れ位置、descriptor の直線と折れを見ます。`htmlDependencyLine.test.ts` は、行ごとに違う y と bodyTop での折れ線、broken の太さと marker、短い棒の右端、marker の頭の長さ 7 を見ます。`TimelinePredecessorLinks.dom.test.tsx` は、通常色と太さ 1.25、破綻色と太さ 1.75、hover で 1.5 太くなること、connection 種別は描かないこと、プレビューが null なら消えることを DOM で見ます。

`chartLinkMode.test.ts` は、前後モードと繋がりモードの入退と種別の切替を見ます。`connectionGraph.test.ts` は、重複組の拒否、追加・言葉更新・削除、タスク削除時の枝刈りを見ます。`connectionArcGeometry.test.ts` は、障害の有無を問わず、円弧点列の始点・中点・終点と言葉基準位置（labelX・labelY）を具体ピクセルで見ます。既存の試験では上方向のふくらみも見ます。`connectionArcLabelLayout.test.ts` は、棒高さからの fontSize と、重なり回避後の配置 x・y・offsetX を具体値で見ます。`timelinePreparedConnectionArcs.test.ts` は、接続が無いとき空になることなど画面用円弧の準備を見ます。`excelConnectionCurve.test.ts` は、Excel 向け繋がり曲線とラベル、行の非表示、ダーク時の色を見ます。`connectionScheduleDiff.test.ts` と `baselineDiffsConnections.test.ts` は、差分とベースラインの繋がり行を見ます。`AddConnectionDialog.test.tsx` は、ラベル欄フォーカスと相手タスクの事前表示を DOM で見ます。`TimelineConnectionArcs.dom.test.tsx` は、ライトの縁を `#ffffff`、太さ 4.75、円弧を `#0369A1`、太さ 2.25、言葉の色を `#075985`、hover で 1.5 太くなること、同じ円弧を出したあと空にすると消えることを DOM で見ます。

`test/` 配下の共有ハーネスは、まだ前後の依存線機能にはありません。

## 機能外に残す試験

前後の依存線だけ、または繋がりだけを深く試すわけではないが、依存線を含む経路を確認する試験は、引き続きホスト側や書き出し側に置きます。

- `src/features/dependency-line/model/connections.test.ts` — スケジュール JSON の `connections` 検証と永続化、系統以外のホスト向け枝刈り（詳細な繋がり幾何は機能配下へ移した）
- `src/features/filter/model/dependencies.test.ts` — 系統 FILTER-08
- `src/features/dependency-line/model/chartConnectionFromChart.test.ts` — チャートから繋がりを1組足す混合試験
- `src/features/dependency-line/chartLinkSelectionDrift.dom.test.tsx` — 線を引くモードと選択のずれ
- `src/app/layout/timeline/timelinePointerLayers.test.ts` — `TimelinePredecessorLinks` と `TimelineLinkPreviewArrow` の export
- `src/features/export/model/exportHtml.test.ts` — HTML と SVG の前後の折れ線（表示と、片方の行を外したあとの非表示も見る）
- `src/features/export/model/exportExcel.test.ts` — Excel 書き出しの前後コネクタ
- `src/features/bar/model/chartHitTest` 関連の試験 — 系統モードの当たり
- ブラウザ回帰（`e2e/browser-regression/`）— チャート上の前後の依存線と繋がり円弧

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/dependency-line/feature-tests/` 直下にはありません。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/dependency-line/docs/spec-units.json`、84 単位）です。主 FT がある単位は 84 です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（前後（VIEW-08）と繋がり（VIEW-15）の依存線を含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 16 ファイルです。`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は無い（回帰試験 0 本）です。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/dependency-line/` 配下の Node 試験（`*.test.ts`）も同じく一覧へ載せません。