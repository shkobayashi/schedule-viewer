# 差分機能（`src/features/diff/`）

画面とファイルの差分、起点・画面・ファイルの分類、差分列の寄せと表示、外部更新の合成判定、開いているファイルを比べられるかの判定と読み取りに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`src/features/schedule-file/components/ExternalReloadDialog.tsx`）。ファイル読みは、画面の組み立てから渡された関数を呼ぶ。解析は `src/features/schedule-file/model/parseScheduleText.ts` を呼ぶ。

## 層と依存

model・io・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。読み込みの model は本機能の `io/` を呼ぶ。`hooks/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。差分の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が差分列の開閉と寄せを持ち、本機能の `components/DiffStrip.tsx` が列を描く
- **外部更新の確認** — `src/features/schedule-file/components/ExternalReloadDialog.tsx` と `src/features/schedule-file/hooks/useScheduleExternalReload.ts` が合成判定を呼ぶ
- **ファイル読み** — 画面の組み立てが渡す関数。比べられるかの判定と、手順書撮影時の読み取りは本機能の `io/`
- **吹き出しの差分追記** — `src/features/speech-bubble/model/bubbleScheduleDiff.ts` と `baselineDiffsBubbles.ts`
- **依存線の差分追記** — `src/features/dependency-line/model/connectionScheduleDiff.ts` と `baselineDiffsConnections.ts`
- **左一覧の印** — `src/features/sidebar/components/Sidebar.tsx`
- **MCP** — `useMcpActionExecutor.ts` と `useMcpScreenBridge.ts` が読み込みを呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/diff/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`scheduleDiffLoad.ts` は専用の単体試験を置かない。`baselineDiffsLoad.ts` は隣の `baselineDiffsLoad.test.ts` で読み込み結果を確かめる。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/DiffStrip.tsx](components/DiffStrip.tsx) | 差分列の取っ手と一覧と空の結果を描く。 |
| [io/scheduleDiffFileRead.ts](io/scheduleDiffFileRead.ts) | 差分比較ができる実行環境の判定と、開いているファイルの読み取りを扱う。 |
| [model/baselineDiffs.ts](model/baselineDiffs.ts) | 起点・画面・ファイルの分類と非衝突の合成を行う。 |
| [model/baselineDiffsClassification.ts](model/baselineDiffsClassification.ts) | ベースライン差分の分類の型と衝突ラベルの判定を置く。 |
| [model/baselineDiffsLoad.ts](model/baselineDiffsLoad.ts) | 開いているファイルを読み、起点・画面・ファイルの分類を返す。 |
| [model/baselineDiffsOutline.ts](model/baselineDiffsOutline.ts) | アウトライン階層のベースライン差分と合成を行う。 |
| [model/baselineMerge.ts](model/baselineMerge.ts) | 未保存と外部更新の衝突を判定し、非衝突なら合成する。 |
| [model/baselineMergeDeferred.ts](model/baselineMergeDeferred.ts) | 外部更新の保留ディスク内容を戻すか消すかを判定する。 |
| [model/baselineMergeReview.ts](model/baselineMergeReview.ts) | 外部更新の確認に出す画面とファイルの差分を組み立てる。 |
| [model/diffNavigation.ts](model/diffNavigation.ts) | 差分の行を押したときの寄せ先と印を決める。 |
| [model/diffStripVisibility.ts](model/diffStripVisibility.ts) | 差分列の表示と本文の差し替え保留を決める。 |
| [model/fieldValuesDiff.ts](model/fieldValuesDiff.ts) | 拡張項目の差分行と分類の上書きを扱う。 |
| [model/scheduleDiff.ts](model/scheduleDiff.ts) | 画面と開いているファイルの差分本文と一覧を作る。 |
| [model/scheduleDiffEntry.ts](model/scheduleDiffEntry.ts) | 差分ブロックの札と名前と場所と寄せ先を組み立てる。 |
| [model/scheduleDiffLoad.ts](model/scheduleDiffLoad.ts) | 開いているファイルを読み、画面との差分を返す。 |
<!-- feature-file-index:end -->
