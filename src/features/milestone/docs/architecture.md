# マイルストン部品の置き場所

マイルストン機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/milestones.ts`、`model/milestoneBandLayout.ts` ほか `model/*.ts` | 検証、追加・編集・削除、帯レイアウト、点線の幾何、絞り込み用の文言、Excel 用の行組み立て、本体ガイド対象の選定 |
| hooks | `hooks/useTimelineMilestoneHover.ts` | 帯上のホバー対象の保持と、表示用ラベル解決の配線 |
| components | `components/MilestoneBand.tsx` ほかダイアログ・フィールド・日付チップ | 帯の描画、ホバー全文と日付チップの DOM 重ね、ドラッグ日付プレビュー、追加・編集・削除 UI、詳細の対応マイルストン欄 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` を import しません。React や Konva も入れません。

## 共有に残すもの

次は `src/features/milestone/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **タイムライン組み立て** — `Timeline.tsx` が帯コンポーネントとホバー・ドラッグ日付の DOM オーバーレイを載せ、ドラッグやメニューはホストがポインタを渡す
- **菱形のチャート横断幾何** — `src/model/taskBarLayout.ts`。帯の当たり判定は `src/model/chartHitTest.ts`
- **スケジュール文書** — 型・検証・マイグレーションはアプリ共通の model 側
- **書き出しの入口** — HTML / Excel のオーケストレータが期間と可視性を決めたあと、`model/excelMilestone.ts` などを呼ぶ
- **絞り込み UI** — チップとタスク行 FILTER-07 はフィルタパネルと schedule フック側。帯の線・印（FILTER-11 / FILTER-13）は表示フラグと連動するが、本機能の `model/milestoneField.ts` などが文言と候補を支える
- **説明試行の菱形** — `ExplanationTrialMilestonesLayer.tsx` は説明オーバーレイ用に帯へ載せる部品
- **説明バルーン** — `TimelineMilestoneExplanationBalloons.tsx` は milestone 機能の外
- **吹き出し** — `speech-bubble` の `ChartMilestoneBubbles` / `chartMilestoneBubbleLayout` は、公開 `model/` のみ参照可能

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。