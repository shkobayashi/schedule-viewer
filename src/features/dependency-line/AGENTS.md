# 前後（VIEW-08）と繋がり（VIEW-15）の依存線機能（`src/features/dependency-line/`）

前後（VIEW-08）と繋がり（VIEW-15）の両方を扱う本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`Timeline.tsx`、`TimelineChartBodyStage.tsx`）。書き出しのオーケストレータも外に残る（`exportHtml.ts`、`exportExcel.ts`）。HTML / SVG の前後の折れ線組み立ては `model/htmlDependencyLine.ts` にある。系統（FILTER-08）は `src/features/filter/model/dependencies.ts` にある。`listTasks` は `src/core/schedule/listTasks.ts` にある。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。確定は `src/core/schedule/documentCommit.ts` の型で受け取り、`document` の hooks は読まない。`components/` は本機能の `model/` と core、shared を読んでよい。`operations/` は前後関係と繋がりの線の右クリック項目を組み立てる。`io/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。依存線の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `Timeline.tsx` が座標列と系統ジェスチャを扱い、`TimelineChartBodyStage.tsx` が `TimelinePredecessorLinks` と `TimelineConnectionArcs` を載せる
- **文書確定** — `useSchedule.ts` が前後関係と繋がりの確定フックを呼び、core の確定型と文書の控えを渡す
- **HTML 書き出し入口** — `src/features/export/model/exportHtml.ts` が `htmlDependencyLine` を呼び、前後の折れ線と矢印 marker を載せる
- **Excel 書き出し入口** — `src/features/export/model/exportExcel.ts` が `excelConnectorDescriptor` と `excelConnectionCurve` を呼ぶ
- **当たり判定とライブ端点** — `src/features/bar/model/chartHitTest.ts`、`src/features/bar/model/timelineLiveAnchors.ts`
- **系統** — `src/features/filter/model/dependencies.ts`
- **listTasks** — `src/core/schedule/listTasks.ts`
- **混合試験** — `src/features/dependency-line/model/chartConnectionFromChart.test.ts`、`src/features/dependency-line/chartLinkSelectionDrift.dom.test.tsx`、`src/features/dependency-line/model/connections.test.ts`
- **吹き出し** — `speech-bubble` は本機能の公開 `model/` のみ import してよい（eslint の一覧に従う）
- **設定と MCP** — 表示設定の入れ物は横断なので、このディレクトリへ移さない

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/dependency-line/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

主 FT は `src/features/dependency-line/feature-tests/` 直下には無い。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/dependency-line/docs/spec-units.json`、84 単位）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 16 ファイルである。`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`。これらの `// spec:` も対応の正本に含む。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/AddConnectionDialog.tsx](components/AddConnectionDialog.tsx) | 繋がり追加用のモーダルダイアログを表示する。 |
| [components/TaskConnectionSection.tsx](components/TaskConnectionSection.tsx) | タスク詳細の繋がり一覧と編集 UI を表示する。 |
| [components/TimelineConnectionArcs.tsx](components/TimelineConnectionArcs.tsx) | タイムライン上の繋がり円弧とラベルを描画する。 |
| [components/TimelinePredecessorLinks.tsx](components/TimelinePredecessorLinks.tsx) | チャート上の前後関係の矢印と系統プレビュー矢印を Konva で描く。 |
| [hooks/useDependencyLineMutations.ts](hooks/useDependencyLineMutations.ts) | 前後関係と繋がりの追加、更新、削除を文書へ反映する。 |
| [hooks/useTimelineLinkGesture.ts](hooks/useTimelineLinkGesture.ts) | 系統モードの押下、スクロール、対象クリックを扱う。 |
| [model/baselineDiffsConnections.ts](model/baselineDiffsConnections.ts) | ベースライン差分の繋がりを突き合わせる。 |
| [model/chartLinkMode.ts](model/chartLinkMode.ts) | チャート上の線を引くモードの状態遷移を決める。 |
| [model/connectionArcGeometry.ts](model/connectionArcGeometry.ts) | タスク間繋がり円弧の点列とラベル基準位置の幾何を求める。 |
| [model/connectionArcLabelLayout.ts](model/connectionArcLabelLayout.ts) | 繋がり円弧の短い言葉の fontSize と重なり回避配置を決める。 |
| [model/connectionGraph.ts](model/connectionGraph.ts) | タスク間繋がりの組・検証・一覧・追加・更新・削除を扱う。 |
| [model/connectionScheduleDiff.ts](model/connectionScheduleDiff.ts) | スケジュール差分の繋がり行を追加する。 |
| [model/dependencyGraph.ts](model/dependencyGraph.ts) | 前後の依存の破綻、見えているリンク、本数、先行の追加と削除を扱う。 |
| [model/dependencyLineGeometry.ts](model/dependencyLineGeometry.ts) | 前後の依存線の折れ線座標、当たり、経路上の点を計算する。 |
| [model/excelConnectionCurve.ts](model/excelConnectionCurve.ts) | Excel 出力向けに繋がり曲線の記述を組み立てる。 |
| [model/excelConnector.ts](model/excelConnector.ts) | Excel 書き出しの前後コネクタの種類と色と折れ位置を決める。 |
| [model/htmlDependencyLine.ts](model/htmlDependencyLine.ts) | HTML と SVG の書き出し用に前後の依存線と矢印 marker を組み立てる。 |
| [model/timelineLinkPointerClick.ts](model/timelineLinkPointerClick.ts) | 線を引くモードの pointerup をリンク先クリックとして扱えるか判定する。 |
| [model/timelineLinkPolylines.ts](model/timelineLinkPolylines.ts) | 見えている前後の依存と繋がりの折れ線座標を組み立てる。 |
| [model/timelineLinkPreviewPoints.ts](model/timelineLinkPreviewPoints.ts) | 系統モード中のプレビュー矢印用の折れ線座標を組み立てる。 |
| [model/timelinePreparedConnectionArcs.ts](model/timelinePreparedConnectionArcs.ts) | タイムライン表示用に繋がり円弧の幾何を準備する。 |
| [operations/dependencyLineContextMenu.ts](operations/dependencyLineContextMenu.ts) | 前後関係と繋がりの線の右クリック項目を組み立てる。 |
<!-- feature-file-index:end -->