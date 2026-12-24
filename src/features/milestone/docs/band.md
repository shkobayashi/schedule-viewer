# マイルストン帯（VIEW-04）

帯の見え方・点線・グループ行・ホバーなどの製品仕様は [external-spec.md](../../../../docs/external-spec.md) の **VIEW-04 マイルストン帯** を正とします。ここではコードの置き場だけをまとめます。

## レイアウト

帯上の菱形・名前・点線・試し計画の星など、スケジュールと表示状態から帯用の幾何を組み立てるのは `model/milestoneBandLayout.ts` です。左のグループ名行の高さとの対応もこの model が扱います。

チャート全体で菱形のサイズや座標系を揃える計算は `src/model/taskBarLayout.ts` にあり、帯コンポーネントはそこから値を受け取ります。帯上マークの当たりは `src/model/chartHitTest.ts`（例: `milestoneMarkHit`）です。

## ホバー

切り詰めた名前の全文表示位置は `model/milestoneHoverLabel.ts` が計算します。ホバー日付の書式（タスクバーと同じ M/D）とチップの配置は `model/milestoneDateChip.ts` です。ポインタ下のマイルストンを保持し、解決結果を渡すのは `hooks/useTimelineMilestoneHover.ts` です。帯の Konva の外に、全文は `components/MilestoneHoverOverlay.tsx`、日付チップは `components/MilestoneDateChip.tsx` が DOM で重ねます。

## 描画

`components/MilestoneBand.tsx` が帯の Konva 描画（菱形、名前、点線、試しの星など）を受け持ちます。説明の試し計画だけの菱形は `components/ExplanationTrialMilestonesLayer.tsx` が別レイヤとして描きます。

## 縦ガイド（チャート本体）

帯とは別に、チャート本体へ縦ガイドを出す対象の選定は `model/timelineBodyGuideMilestones.ts` です。オンにした点線（VIEW-04）と連動する配線はタイムラインホスト側にあります。