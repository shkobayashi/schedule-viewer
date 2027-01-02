# マイルストン帯（VIEW-04）

帯の見え方・点線・グループ行・ホバーなどの製品仕様は [external-spec.md](../../../../docs/external-spec.md) の **VIEW-04 マイルストン帯** を正とします。ここではコードの置き場だけをまとめます。

## レイアウト

帯上の菱形・名前・点線・試し計画の星など、スケジュールと表示状態から帯用の幾何を組み立てるのは `model/milestoneBandLayout.ts` です。左のグループ名行の高さとの対応もこの model が扱います。

チャート全体で菱形のサイズや座標系を揃える計算は `src/shared/chart-space/model/taskBarLayout.ts` にあり、帯コンポーネントはそこから値を受け取ります。帯上マークの当たりは `src/features/bar/model/chartHitTest.ts`（例: `milestoneMarkHit`）です。

画面の名前は `truncateMilestoneLabel` が切ります。入る幅に「…」も収まらないときは空文字にします。空文字のとき、`milestoneMarkHit` の当たりはひし形の円だけです。`resolveMilestoneHover` は、表示が空でも全文を返します。

帯レイアウトの相対 x は `dateToContentX` の差で求めます。画面のひし形と名前の横位置は `useChartSpace` の `dateToViewportX` を使います。

グループの中の段の y は、ブロックに対する相対座標です。帯 Stage の y にするのは `model/milestoneBandY.ts` の変換だけです。chart-space は帯 Stage の y だけを受け取ります。

## ホバー

切り詰めた名前と、表示が空の名前の全文表示位置は `model/milestoneHoverLabel.ts` が計算します。ポインタ下のマイルストンを保持し、解決結果を渡すのは `hooks/useTimelineMilestoneHover.ts` です。帯の上に全文を重ねるのは `components/MilestoneHoverOverlay.tsx` で、`ChartDomOverlay` の置き方 `top-left`、Stage `band`、レイヤー `CHART_LAYER_BAND_HOVER` を使います。折り返しは `milestoneHoverLabel` に残します。重ねの z は `layoutChartDomOverlay` が返す値です。

保存日付の月/日チップは、名前の長さに関係なく `model/milestoneDateChip.ts` の `resolveMilestoneDateChipHover` で決め、`components/MilestoneDateChipOverlay.tsx` が同じ `ChartDomOverlay` の重ねに載せます。日付チップは、自分のひし形の真上に中央揃えで置きます。左右の端では横だけチャート幅に寄せます。先頭段ではヘッダーへはみ出してよいです。2段目以降では上段の名前に重なってよいです。候補の位置は探しません。全文と重なったときは、日付チップを全文より手前に出します。同じ重ねの層では、`Timeline.tsx` が全文のあとに日付チップを DOM へ置きます。

## 描画

`components/MilestoneBand.tsx` が帯の Konva 描画（菱形、名前、点線、試しの星など）を受け持ちます。空きの右クリックは、`stageRects.band` があるとき `clientToStage` で帯 Stage 座標にします。説明の試し計画だけの菱形は `components/ExplanationTrialMilestonesLayer.tsx` が別レイヤとして描きます。

## 縦ガイド（チャート本体）

帯とは別に、チャート本体へ縦ガイドを出す対象の選定は `model/timelineBodyGuideMilestones.ts` です。オンにした点線（VIEW-04）と連動する配線はタイムラインホスト側にあります。