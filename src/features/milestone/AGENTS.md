# マイルストン機能（`src/features/milestone/`）

マイルストンに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Timeline.tsx`、`Sidebar.tsx`、`FilterPanel.tsx`、各種詳細パネル）。

## 層と依存

model・hooks・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/` を import しない。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。マイルストンの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウントとポインタホスト** — タイムラインへの帯の載せ方、全体ジェスチャ、コンテキストメニューからダイアログを開く配線
- **スケジュール型・検証・マイグレーション** — `milestones` / `milestoneGroups` フィールドと文書全体の検証
- **チャート横断の菱形幾何** — `src/model/taskBarLayout.ts` の菱形サイズ・位置。帯上の当たりは `src/model/chartHitTest.ts`（例: `milestoneMarkHit`）
- **HTML・Excel 書き出しのオーケストレーション** — 期間や帯の有無を決めてから、本機能の `model/excelMilestone.ts` などを呼ぶ側
- **絞り込みチップと行の絞り込み** — FILTER-07 の条件 UI とタスク行への適用（帯の線・印 FILTER-11 / FILTER-13 とは別）
- **説明オーバーレイ** — `TimelineMilestoneExplanationBalloons.tsx` は本機能の外に残る
- **吹き出しホスト** — `ChartMilestoneBubbles` と `chartMilestoneBubbleLayout` は [speech-bubble](../speech-bubble/) にあり、本機能の公開 `model/` のみ import してよい（eslint の一覧に従う）

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/milestone/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/band.md](docs/band.md) | VIEW-04 マイルストン帯、ホバー、ガイド線 |
| [docs/edit.md](docs/edit.md) | EDIT-07 追加・編集・削除・日付ドラッグ |
| [docs/filter.md](docs/filter.md) | FILTER-07 / FILTER-11 / FILTER-13 と対応マイルストン欄 |
| [docs/testing.md](docs/testing.md) | 単体試験の置き場（本 PR では FT / ft-map は未整備） |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。アプリ横断の DOM 試験でマイルストンだけを混在させているもの（例: `src/components/searchErrorKeys.dom.test.tsx`）は、本 PR では機能外のまま移さない。

`feature-tests/`、`docs/spec-units.json`、`docs/ft-map.md` はマイルストン機能ではまだ無い。将来の FT 用 PR で足す予定であり、いま存在するとは書かない。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/DeleteMilestoneDialog.tsx](components/DeleteMilestoneDialog.tsx) | マイルストン削除の確認ダイアログを出す。 |
| [components/ExplanationTrialMilestonesLayer.tsx](components/ExplanationTrialMilestonesLayer.tsx) | 説明の試し計画にあるマイルストンのひし形を帯へ描く。 |
| [components/MilestoneAddDialog.tsx](components/MilestoneAddDialog.tsx) | マイルストン追加ダイアログの入力と保存を扱う。 |
| [components/MilestoneBand.tsx](components/MilestoneBand.tsx) | マイルストン帯のひし形、名前、点線、試しの星を描く。 |
| [components/MilestoneEditDialog.tsx](components/MilestoneEditDialog.tsx) | マイルストン編集ダイアログの入力と保存を扱う。 |
| [components/MilestoneField.tsx](components/MilestoneField.tsx) | 詳細と複製の対応マイルストン欄で候補を選ばせる。 |
| [components/MilestoneHoverOverlay.tsx](components/MilestoneHoverOverlay.tsx) | 切り詰めたマイルストン名のホバー全文を帯の上に重ねる。 |
| [hooks/useTimelineMilestoneHover.ts](hooks/useTimelineMilestoneHover.ts) | マイルストン帯のホバー対象を保持し、表示用の解決結果を返す。 |
| [model/excelMilestone.ts](model/excelMilestone.ts) | Excel 書き出し用にマイルストン行と日付セルの印を組み立てる。 |
| [model/milestoneBandLayout.ts](model/milestoneBandLayout.ts) | マイルストン帯の段、名前の幅、切り詰め、点線の幾何を扱う。 |
| [model/milestoneField.ts](model/milestoneField.ts) | 対応マイルストン欄と帯の印候補の表示用の文言と絞り込みを扱う。 |
| [model/milestoneHoverLabel.ts](model/milestoneHoverLabel.ts) | 切り詰めたマイルストン名のホバー全文の配置を計算する。 |
| [model/milestones.ts](model/milestones.ts) | マイルストンの検証、追加、編集、削除、超過判定、グループ生成を扱う。 |
| [model/timelineBodyGuideMilestones.ts](model/timelineBodyGuideMilestones.ts) | チャート本体に縦ガイドを描くマイルストンを選ぶ。 |
<!-- feature-file-index:end -->