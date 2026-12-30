# 親バー機能（`src/features/summary-bar/`）

親バー（カテゴリ・グループ・見出し行の要約棒）に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`Timeline.tsx`、`TimelineChartBodyStage.tsx`）。書き出しのオーケストレータも外に残る（`exportHtml.ts`、`exportExcel.ts`）。

## 層と依存

model・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/` を import しない。`hooks/` と `operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。親バーの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `Timeline.tsx` と `TimelineChartBodyStage.tsx` が `TimelineSummaryBar` を載せ、日付→横座標とパレットを渡す
- **可視行の summary 組み立て** — `src/features/row/model/rows.ts` が子の期間から親行の表示データを作る
- **共有の可視行型** — `src/model/types.ts` の `VisibleRow` など
- **日付チップ避けの障害矩形** — `src/features/bar/model/timelineVisibleBarObstacles.ts` が親棒矩形も集める
- **HTML 書き出し入口** — `src/model/exportHtml.ts` が `htmlSummaryBar` を呼び、親バーの HTML / SVG を payload に載せる
- **Excel 書き出し入口** — `src/model/exportExcel.ts` が `excelSummaryBar` を呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/summary-bar/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT の置き場と機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

仕様単位カタログ（`docs/spec-units.json`）と `docs/ft-map.md` は、いまはまだ無い。足すときは別の変更で揃える。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/TimelineSummaryBar.tsx](components/TimelineSummaryBar.tsx) | カテゴリ・グループ・見出し行の親バーを Konva で描く。 |
| [model/excelSummaryBar.ts](model/excelSummaryBar.ts) | Excel 書き出し用に親バーの区間、点線、角を組み立てる。 |
| [model/htmlSummaryBar.ts](model/htmlSummaryBar.ts) | HTML と SVG の書き出し用に親バーの塗り、点線、角を組み立てる。 |
| [model/summary.ts](model/summary.ts) | 子の期間をつなぎ、親バーの開始・終了・塗り区間と、画面と HTML で使う配置寸法を返す。 |
<!-- feature-file-index:end -->