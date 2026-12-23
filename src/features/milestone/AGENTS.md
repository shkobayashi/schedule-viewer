# マイルストン機能（`src/features/milestone/`）

マイルストン帯・ひし形・絞り込み・書き出し用の model をこのディレクトリに置く。画面の組み立ては `src/components/` と `src/hooks/` に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` である。試験ファイルと `docs/` は含めない。各本番ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。更新は `npm run generate:feature-file-index`。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [model/excelMilestone.ts](model/excelMilestone.ts) | Excel 書き出し用にマイルストン行と日付セルの印を組み立てる。 |
| [model/milestoneField.ts](model/milestoneField.ts) | 対応マイルストン欄と絞り込み候補の表示用の文言と絞り込みを扱う。 |
| [model/milestoneHoverLabel.ts](model/milestoneHoverLabel.ts) | 切り詰めたマイルストン名のホバー全文の配置を計算する。 |
| [model/milestoneMarkFilter.ts](model/milestoneMarkFilter.ts) | 帯の印の候補を名前と日付で絞り、表示用の文言を返す。 |
| [model/milestones.ts](model/milestones.ts) | マイルストンの検証、追加、削除、帯レイアウト、点線の幾何を扱う。 |
| [model/timelineBodyGuideMilestones.ts](model/timelineBodyGuideMilestones.ts) | チャート本体に縦ガイドを描くマイルストンを選ぶ。 |
<!-- feature-file-index:end -->