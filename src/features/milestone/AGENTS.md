# マイルストン機能（`src/features/milestone/`）

マイルストンに触れる本番コード、右クリック項目、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Timeline.tsx`、`src/features/sidebar/components/Sidebar.tsx`、`src/features/filter/components/FilterPanel.tsx`、各種詳細パネル）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。確定は `src/core/schedule/documentCommit.ts` の型で受け取り、`document` の hooks は読まない。`components/` は本機能の `model/` と core、shared を読んでよい。`operations/` はマイルストン、帯の空き、グループ行の右クリック項目を組み立てる。`io/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。マイルストンの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウントとポインタホスト** — タイムラインへの帯の載せ方、全体ジェスチャ、コンテキストメニューからダイアログを開く配線
- **文書確定** — `useSchedule.ts` が編集対象のフックと追加・編集・削除・日付移動のフックを呼び、core の確定型と文書の控えを渡す
- **スケジュール型・検証・マイグレーション** — `milestones` / `milestoneGroups` フィールドと文書全体の検証
- **チャート横断の菱形幾何** — `src/shared/chart-space/model/taskBarLayout.ts` の菱形サイズ・位置。帯上の当たりは `src/features/bar/model/chartHitTest.ts`（例: `milestoneMarkHit`）
- **HTML・Excel 書き出しのオーケストレーション** — 期間や帯の有無を決めてから、本機能の `model/excelMilestone.ts` などを呼ぶ側
- **絞り込みチップと行の絞り込み** — FILTER-07 の条件 UI とタスク行への適用（帯の線・印 FILTER-11 / FILTER-13 とは別）
- **説明オーバーレイ** — 帯の説明吹き出しは説明機能にあり、帯のベールは差し込みで受け取る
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
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。

主 FT は `src/features/milestone/feature-tests/` 直下に置く。`searchErrorKeys.dom.test.tsx` から切り出した DOM 主 FT が 6 本ある。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/milestone/docs/spec-units.json`）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 6 ファイルである。`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`。これらの `// spec:` も対応の正本に含む。

アプリ横断の DOM 試験でマイルストン文脈を含むが主 FT ではないもの（`src/components/searchErrorKeys.dom.test.tsx` のキーボード・追加・保存 walk、`App.flows.dom.test.tsx` のマイルストン追加、MCP の `hiddenMilestoneIds`、`ChartMilestoneBubbles` など）は機能外のままである。`feature-tests/regression/` は空でよい（回帰試験 0 本）。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/DeleteMilestoneDialog.tsx](components/DeleteMilestoneDialog.tsx) | マイルストン削除の確認ダイアログを出す。 |
| [components/ExplanationTrialMilestonesLayer.tsx](components/ExplanationTrialMilestonesLayer.tsx) | 説明の試し計画にあるマイルストンのひし形を帯へ描く。 |
| [components/MilestoneAddDialog.tsx](components/MilestoneAddDialog.tsx) | マイルストン追加ダイアログの入力と保存を扱う。 |
| [components/MilestoneBand.tsx](components/MilestoneBand.tsx) | マイルストン帯のひし形、名前、点線、試しの星を描く。 |
| [components/MilestoneDateChipOverlay.tsx](components/MilestoneDateChipOverlay.tsx) | マイルストン帯の日付チップを、帯上のアンカーに合わせて DOM で重ねる。 |
| [components/MilestoneEditDialog.tsx](components/MilestoneEditDialog.tsx) | マイルストン編集ダイアログの入力と保存を扱う。 |
| [components/MilestoneField.tsx](components/MilestoneField.tsx) | 詳細と複製の対応マイルストン欄で候補を選ばせる。 |
| [components/MilestoneHoverOverlay.tsx](components/MilestoneHoverOverlay.tsx) | 切り詰めたマイルストン名のホバー全文を帯の上に重ねる。 |
| [hooks/useMilestoneEditDialogs.ts](hooks/useMilestoneEditDialogs.ts) | マイルストン編集の対象を保持し、開閉と文書差し替え時の整理を扱う。 |
| [hooks/useMilestoneMutations.ts](hooks/useMilestoneMutations.ts) | マイルストンの追加、編集、削除、日付移動、確度の確定を文書へ反映する。 |
| [hooks/useTimelineMilestoneHover.ts](hooks/useTimelineMilestoneHover.ts) | マイルストン帯のホバー対象を保持し、表示用の解決結果を返す。 |
| [model/excelMilestone.ts](model/excelMilestone.ts) | Excel 書き出し用にマイルストン行と日付セルの印を組み立てる。 |
| [model/milestoneBandLayout.ts](model/milestoneBandLayout.ts) | マイルストン帯の段、名前の幅、切り詰め、点線の幾何を扱う。 |
| [model/milestoneBandY.ts](model/milestoneBandY.ts) | マイルストン帯のグループ内 y と帯 Stage y の相互変換と、ひし形中心から上端 y への変換を行う。 |
| [model/milestoneDateChip.ts](model/milestoneDateChip.ts) | マイルストン帯の日付チップの文言と、アンカー位置（帯 Stage・viewport x）を純粋に解決する。 |
| [model/milestoneDragDeltaDays.ts](model/milestoneDragDeltaDays.ts) | マイルストン横ドラッグの開始・終了表示 x から UTC 暦日の移動量を求める。 |
| [model/milestoneField.ts](model/milestoneField.ts) | 対応マイルストン欄と帯の印候補の表示用の文言と絞り込みを扱う。 |
| [model/milestoneHoverLabel.ts](model/milestoneHoverLabel.ts) | 切り詰めたマイルストン名のホバー全文の配置を計算する。 |
| [model/milestones.ts](model/milestones.ts) | マイルストンの検証、追加、編集、削除、超過判定、グループ生成を扱う。 |
| [model/timelineBodyGuideMilestones.ts](model/timelineBodyGuideMilestones.ts) | チャート本体に縦ガイドを描くマイルストンを選ぶ。 |
| [model/timelineRightPadding.ts](model/timelineRightPadding.ts) | マイルストン名が右端を越えるときに足す日数を返す。 |
| [operations/milestoneContextMenu.tsx](operations/milestoneContextMenu.tsx) | マイルストン、帯の空き、グループ行の右クリック項目を組み立てる。 |
<!-- feature-file-index:end -->