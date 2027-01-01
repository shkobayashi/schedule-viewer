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

クライアント座標と Stage の変換正本は [model/chartClientMap.ts](model/chartClientMap.ts)（`clientOffsetInRect` / `clientToStage` / `stageToClient`）。呼び出しはこの正本を直接 import する。

縦の内容 y と表示 y、Stage y は [model/chartVerticalMap.ts](model/chartVerticalMap.ts)。行の高さ定数（`LAYOUT_ROW_HEIGHT` など）は chart-space では触っていない。縦スクロール `scrollY` は `chartVerticalMap` と `createChartSpace` で扱う。

UTC 暦日の葉は [src/shared/date/utcDays.ts](../date/utcDays.ts) である。chart-space の多くの本番は utcDays と chartDateScale だけを読む。[model/chartScroll.ts](model/chartScroll.ts) と [model/taskBarLayout.ts](model/taskBarLayout.ts) は横スクロールと日付列の都合で [src/shared/date/dates.ts](../date/dates.ts) の `parseDate` と `clamp` も読む。

横の日付変換は `pxPerDay` と `scrollX` だけを見る。`uiScale` は見ない。日・週・月の 40/22/8 は `timeline.ts` に残る。

横方向だけ動かす Konva ドラッグでは、`dragBoundFunc` が返す y は Stage 左上からの絶対座標である。親 Group の相対 y をそのまま返すと、2つ目以降のグループ内のマークが縦に跳ぶ。[components/lockKonvaDragAxis.ts](components/lockKonvaDragAxis.ts) がノードの `getAbsolutePosition().y` で y を固定する。マイルストン帯の横ドラッグはこれを使う。

## DOM 重ね

重ね位置の計算は [model/chartOverlayLayout.ts](model/chartOverlayLayout.ts) の `layoutChartDomOverlay` である。[components/ChartSpaceProvider.tsx](components/ChartSpaceProvider.tsx) がいまの `ChartSpace` を子へ渡し、重ね部品は [components/useChartSpace.ts](components/useChartSpace.ts) の `useChartSpace` で読む。[components/ChartDomOverlay.tsx](components/ChartDomOverlay.tsx) が計算結果で DOM を重ねる。箱の寸法は呼び出し側が倍率済み px で渡す。ヘッダーへのはみ出しは既定で許さない。置き方 `top-left` は、アンカーの x を左端、Stage y を `stageYToTimelineY` した値を上端にし、幅の半分も gap も引かない。本番の `Timeline.tsx` は既存の props から `createChartSpace` し、`.timeline` を `ChartSpaceProvider` で包む。新しい state も ResizeObserver も足さない。`useTimelinePointer` が配置時とポインタ評価時に `stageRects.band` と `stageRects.body` を書く。マイルストン名ホバーは `ChartDomOverlay` に載せた。吹き出しと説明の重ねは移していない。

## レイヤーの重なり順

下から上へ、日付ヘッダー（Konva）、マイルストン帯（Konva）、チャート本体（Konva）、チャート吹き出し（DOM）、マイルストン名ホバー（DOM）、説明吹き出し（DOM）の順である。定数は [model/chartLayers.ts](model/chartLayers.ts) にある。

## 寸法

寸法の正本は JavaScript である。ヘッダー高さの基準は 40px（100% 表示倍率）である。`scaledChartHeaderHeight` で表示倍率を掛けて丸めた値を、アプリ起動時の `App.tsx` が CSS 変数 `--chart-header-height` に書く。サイドバーとタイムラインのヘッダー DOM は `var(--chart-header-height)` を読む。`src/features/settings/model/layoutSizes.ts` の `scaledLayoutSizes` も同じ関数から `headerHeight` を返し、Konva・書き出しと揃える。トークンは [model/chartLayoutTokens.ts](model/chartLayoutTokens.ts) にある。

## 画面矩形とブラウザ回帰

画面矩形ヘルパーは [e2e/browser-regression/helpers/chartScreenRect.ts](../../../e2e/browser-regression/helpers/chartScreenRect.ts) と [chartSpaceMatrix.ts](../../../e2e/browser-regression/helpers/chartSpaceMatrix.ts) と [chartSpaceMilestoneMatrix.ts](../../../e2e/browser-regression/helpers/chartSpaceMilestoneMatrix.ts) である。マイルストン帯のひし形は Konva の `getClientRect` で外接矩形を読む。矩形ヘルパー単体の spec は [chart-space-screen-rect.spec.ts](../../../e2e/browser-regression/specs/chart-space-screen-rect.spec.ts) である。行列の spec は [chart-space-overlay-matrix.spec.ts](../../../e2e/browser-regression/specs/chart-space-overlay-matrix.spec.ts)（先頭段・後段・2つ目以降のグループ × 100%・200% の表駆動）である。マイルストン行列は [e2e/browser-regression/fixtures/chart-space-milestone-matrix.schedule.json](../../../e2e/browser-regression/fixtures/chart-space-milestone-matrix.schedule.json) を開く。期待値の求め方は [docs/feature-notes/timeline-chart.md](../../../docs/feature-notes/timeline-chart.md#ブラウザ回帰の画面矩形の期待値) の「ブラウザ回帰の画面矩形の期待値」を見る。

## 既存機能との関係

既存機能の chart-space への書き換えは、各機能を `src/features/` へ切り出すときに徐々に行う。吹き出しの横座標と縦座標の入口は chart-space に寄っており、配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。説明モードはまだ chart-space へ移していない。タスクバー（`src/features/bar/`）は、一日幅の割り算を `chartPxToDays`、日数から px を `chartDaysToPx`、行の内容 y から表示 y を `contentYToViewportY`、Konva の絶対座標を `readKonvaAbsolutePosition` で読む。

ESLint ガードは移行済みのフォルダにだけ掛け、機能切り出しのたびに範囲を広げる。対象と規則の正本は [eslint.config.js](../../../eslint.config.js) である。`src/features/row/` と `src/features/sidebar/` の本番ファイルには `chart-space/no-scroll-y-math-outside-helper` だけを掛ける。試験ファイルは対象外である。フォルダ全体のガードは、`src/shared/chart-space/` と、同ファイルがフォルダ全体を対象にした `src/features/<feature>/` に掛ける。後ろの機能フォルダには、マイルストンと同じ規則に `chart-space/no-scroll-y-math-outside-helper` を足す。`Timeline.tsx` と `useTimelinePointer.ts` は対象外である。一日幅（`pxPerDay` / `dayWidth`）、`scrollX`、`offsetY` については、識別子名だけでなく代入した別名でも直接の算術を止める。`getBoundingClientRect` と `getAbsolutePosition` は名前そのもの、数値リテラル 40 と 48 は値そのものを禁止する。

`chartPxToDays` など変換モジュール（`chartDateScale.ts`・`chartScroll.ts` ほか）での割り算と、`chartDaysToPx` の掛け算は対象外である。横スクロール位置の計算そのものも `chartScroll.ts` が担う。

土台（5種類の座標変換、DOM 重ね部品、画面矩形の試験道具）はそろっている。二重定義を残さない。

## 層と依存

`model/` は純粋な型・定数・計算のみを置く。機能の `hooks/`・`components/`・`operations/` は import しない。`src/shared/` の外のアプリのモジュールも import しない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` である。試験ファイルと `AGENTS.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [chartSpaceFixture.ts](chartSpaceFixture.ts) | chart-space の座標変換試験で共有する入力値を、互いに異なる具体数として export する。 |
| [components/ChartDomOverlay.tsx](components/ChartDomOverlay.tsx) | チャート座標とレイヤーと寄せ方を受け、計算した位置へ DOM を重ねる。 |
| [components/ChartSpaceProvider.tsx](components/ChartSpaceProvider.tsx) | 重ね部品へ、いまのチャート空間を渡す。 |
| [components/lockKonvaDragAxis.ts](components/lockKonvaDragAxis.ts) | Konva の横ドラッグで y を Stage 絶対座標に固定し、ノードの Stage 絶対座標を読み取る。 |
| [components/useChartSpace.ts](components/useChartSpace.ts) | ChartSpaceProvider 配下で、いまのチャート空間を読む。 |
| [model/chartClientMap.ts](model/chartClientMap.ts) | クライアント座標と Stage 相対座標、矩形内外の判定の変換を行う。 |
| [model/chartCoordinates.ts](model/chartCoordinates.ts) | チャートの5種類の座標の型だけを定義する。 |
| [model/chartDateScale.ts](model/chartDateScale.ts) | timelineStart 原点での暦日とチャート横・縦の内容座標と表示座標、Stage 矩形の変換正本を提供する。 |
| [model/chartLayers.ts](model/chartLayers.ts) | チャートに重ねるレイヤーの名前と、下から上への重なり順を定数で持つ。 |
| [model/chartLayoutTokens.ts](model/chartLayoutTokens.ts) | 表示倍率を掛けて丸めたチャートのヘッダー高さと、CSS 変数名を返す。 |
| [model/chartOverlayLayout.ts](model/chartOverlayLayout.ts) | チャート座標とレイヤーと寄せ方から、重ねる DOM の位置と z 順を計算する。 |
| [model/chartScroll.ts](model/chartScroll.ts) | 今日位置、見える棒の区間、選択タスクへの横スクロール位置を求める。 |
| [model/chartScrollMap.ts](model/chartScrollMap.ts) | チャート横方向の内容 x と表示 x の対応と、表示位置からの暦日・日インデックスを求める。 |
| [model/chartVerticalMap.ts](model/chartVerticalMap.ts) | 内容 y と表示 y、Stage 上の y をチャート柱の中の位置へ写す。 |
| [model/dragDateChipSize.ts](model/dragDateChipSize.ts) | 日付チップの幅と高さを、表示用の文字サイズから求める。 |
| [model/monthHeader.ts](model/monthHeader.ts) | 月見出しの文字と、重ならない月ラベルだけを返す。 |
| [model/taskBarLayout.ts](model/taskBarLayout.ts) | 日付列とマイルストン菱形の矩形を、チャート座標で求める。 |
| [model/wheelScroll.ts](model/wheelScroll.ts) | ホイール操作を、チャートの拡大縮小か縦横スクロールへ振り分ける。 |
<!-- feature-file-index:end -->