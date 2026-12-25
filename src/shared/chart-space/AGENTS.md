# チャート横断共通レイヤー（`src/shared/chart-space/`）

置き場所は `src/shared/chart-space/` である。`src/features/` の機能単位とは別の、横断的関心ごとの共通レイヤーである。

## 座標系

チャート周りでは次の5種類の座標空間を区別する。

| 名前 | 型 | 意味 |
| --- | --- | --- |
| 内容座標 | `ChartContentPoint` | timelineStart 原点、スクロール前 |
| 表示座標 | `ChartViewportPoint` | scrollX / scrollY を引いたあと。`dateToX` の戻りと同じ空間 |
| Stage 相対 | `ChartStagePoint` | Konva Stage 相対。ヘッダー・帯・本体で原点が違う |
| Konva 絶対座標 | `KonvaAbsolutePoint` | Konva Stage 左上からの絶対座標。`dragBoundFunc` が受け取る空間 |
| クライアント座標 | `ClientPoint` | ブラウザの client 座標。`getBoundingClientRect` と同じ |

型は [model/chartCoordinates.ts](model/chartCoordinates.ts) にある。

日付と横 x の変換正本は [model/chartDateScale.ts](model/chartDateScale.ts)（`dateToContentX` / `dateToViewportX` / `viewportXToDate` / `createChartSpace`）。`createChartSpace` は任意の `scrollY` / `uiScale` / `milestoneBandHeight` / `stageRects` を受け、ヘッダー高さは `scaledChartHeaderHeight` を使う。日付の x に `uiScale` は掛けない。

内容 x と表示 x、日インデックスは [model/chartScrollMap.ts](model/chartScrollMap.ts)。

クライアント座標と Stage の変換正本は [model/chartClientMap.ts](model/chartClientMap.ts)（`clientOffsetInRect` / `clientToStage` / `stageToClient`）。[src/model/chartHitTest.ts](../../model/chartHitTest.ts) は薄い皮として `clientOffsetInRect` などを再 export する。

縦の内容 y と表示 y、Stage y は [model/chartVerticalMap.ts](model/chartVerticalMap.ts)。行の高さ定数（`ROW_HEIGHT` など）は chart-space では触っていない。縦スクロール `scrollY` は `chartVerticalMap` と `createChartSpace` で扱う。

UTC 暦日の葉は [src/shared/date/utcDays.ts](../date/utcDays.ts) である。chart-space はこれを読み、`src/model/dates.ts` は読まない。

横の日付変換は `pxPerDay` と `scrollX` だけを見る。`uiScale` は見ない。日・週・月の 40/22/8 は `timeline.ts` に残る。

横方向だけ動かす Konva ドラッグでは、`dragBoundFunc` が返す y は Stage 左上からの絶対座標である。親 Group の相対 y をそのまま返すと、2つ目以降のグループ内のマークが縦に跳ぶ。[components/lockKonvaDragAxis.ts](components/lockKonvaDragAxis.ts) がノードの `getAbsolutePosition().y` で y を固定する。マイルストン帯の横ドラッグはこれを使う。

## DOM 重ね

重ね位置の計算は [model/chartOverlayLayout.ts](model/chartOverlayLayout.ts) の `layoutChartDomOverlay` である。[components/ChartSpaceProvider.tsx](components/ChartSpaceProvider.tsx) がいまの `ChartSpace` を子へ渡し、重ね部品は [components/useChartSpace.ts](components/useChartSpace.ts) の `useChartSpace` で読む。[components/ChartDomOverlay.tsx](components/ChartDomOverlay.tsx) が計算結果で DOM を重ねる。箱の寸法は呼び出し側が倍率済み px で渡す。ヘッダーへのはみ出しは既定で許さない。置き方 `top-left` は、アンカーの x を左端、Stage y を `stageYToTimelineY` した値を上端にし、幅の半分も gap も引かない。本番の `Timeline.tsx` は既存の props から `createChartSpace` し、`.timeline` を `ChartSpaceProvider` で包む。新しい state も ResizeObserver も足さない。帯の Stage 矩形は既存の取得箇所から `stageRects.band` として渡す。マイルストン名ホバーは `ChartDomOverlay` に載せた。吹き出しと説明の重ねは移していない。

## レイヤーの重なり順

下から上へ、日付ヘッダー（Konva）、マイルストン帯（Konva）、チャート本体（Konva）、チャート吹き出し（DOM）、マイルストン名ホバー（DOM）、説明吹き出し（DOM）の順である。定数は [model/chartLayers.ts](model/chartLayers.ts) にある。

## 寸法

寸法の正本は JavaScript である。ヘッダー高さの基準は 40px（100% 表示倍率）である。`scaledChartHeaderHeight` で表示倍率を掛けて丸めた値を、アプリ起動時の `App.tsx` が CSS 変数 `--chart-header-height` に書く。サイドバーとタイムラインのヘッダー DOM は `var(--chart-header-height)` を読む。`layoutSizes.ts` の `scaledLayoutSizes` も同じ関数から `headerHeight` を返し、Konva・書き出しと揃える。トークンは [model/chartLayoutTokens.ts](model/chartLayoutTokens.ts) にある。

## 画面矩形とブラウザ回帰

画面矩形ヘルパーは [e2e/browser-regression/helpers/chartScreenRect.ts](../../../e2e/browser-regression/helpers/chartScreenRect.ts) と [chartSpaceMatrix.ts](../../../e2e/browser-regression/helpers/chartSpaceMatrix.ts) と [chartSpaceMilestoneMatrix.ts](../../../e2e/browser-regression/helpers/chartSpaceMilestoneMatrix.ts) である。マイルストン帯のひし形は Konva の `getClientRect` で外接矩形を読む。矩形ヘルパー単体の spec は [chart-space-screen-rect.spec.ts](../../../e2e/browser-regression/specs/chart-space-screen-rect.spec.ts) である。行列の spec は [chart-space-overlay-matrix.spec.ts](../../../e2e/browser-regression/specs/chart-space-overlay-matrix.spec.ts)（先頭段・後段・2つ目以降のグループ × 100%・200% の表駆動）である。マイルストン行列は [e2e/browser-regression/fixtures/chart-space-milestone-matrix.schedule.json](../../../e2e/browser-regression/fixtures/chart-space-milestone-matrix.schedule.json) を開き、先頭段・後段・2つ目以降のグループ × 100%・200% × 横スクロール前後で、ホバー重ねの四辺とドラッグ中のひし形の縦位置を照合する。ホバーと帯ラベルの期待の横位置は、マイルストンの日付と、画面の列間隔から読んだ `pxPerDay` と、`.timeline-body` の `data-timeline-scroll-x` から読んだ `scrollX` と、`outline` を含めた `timelineStart` から求める。日付ラベルの横位置から `scrollX` を逆算しない。ひし形の画面矩形も同じ期待と Konva 実測で照合する。

## フェーズ分け（全4本の PR）

| PR | 内容 |
| --- | --- |
| PR 1 | 骨格、寸法の一本化、ヘッダー 40px（画面と書き出し）、`lockKonvaDragAxis` とマイルストン横ドラッグの跳び修正 |
| PR 2 | 日付と座標の変換を chart-space に寄せ、未移行の `dateToX` などは薄い皮にした |
| PR 3 | DOM 重ね部品（`layoutChartDomOverlay`、`ChartSpaceProvider`、`ChartDomOverlay`）、クライアント・縦の変換、画面矩形の E2E ヘルパー、`chart-space-overlay-matrix.spec.ts` |
| PR 4 | マイルストン帯をすべて chart-space 経由にし、`src/shared/chart-space/` と `src/features/milestone/` に ESLint ガードを掛ける |

## 既存機能との関係

既存機能の chart-space への書き換えは、各機能を `src/features/` へ切り出すときに徐々に行う。吹き出しの横座標と縦座標の入口は chart-space に寄っており、配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。説明モードとタスクバーは、上記4本の PR にはまだ含めない。

ESLint ガードは移行済みのフォルダにだけ掛け、機能切り出しのたびに範囲を広げる。`src/shared/chart-space/` と `src/features/milestone/` にはフォルダ全体のガードを掛ける。PR 4 でその範囲を入れた。`Timeline.tsx` と `useTimelinePointer.ts` は対象外である。一日幅（`pxPerDay` / `dayWidth`）、`scrollX`、`offsetY` については、識別子名だけでなく代入した別名でも直接の算術を止める。`getBoundingClientRect` と `getAbsolutePosition` は名前そのもの、数値リテラル 40 と 48 は値そのものを禁止する。

`chartPxToDays` など変換モジュール（`chartDateScale.ts` ほか）での割り算は対象外である。

土台（5種類の座標変換、DOM 重ね部品、画面矩形の試験道具）はこの一連の PR でそろえ切る。二重定義を残さない。

## 層と依存

`model/` は純粋な型・定数・計算のみを置く。機能の `hooks/`・`components/`・`operations/` は import しない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。