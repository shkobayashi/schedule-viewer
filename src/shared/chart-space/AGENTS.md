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

日付と横 x の変換正本は [model/chartDateScale.ts](model/chartDateScale.ts)（`dateToContentX` / `dateToViewportX` / `viewportXToDate` / `createChartSpace`）。

内容 x と表示 x、日インデックスは [model/chartScrollMap.ts](model/chartScrollMap.ts)。

UTC 暦日の葉は [src/shared/date/utcDays.ts](../date/utcDays.ts) である。chart-space はこれを読み、`src/model/dates.ts` は読まない。

横の日付変換は `pxPerDay` と `scrollX` だけを見る。`uiScale` は見ない。日・週・月の 40/22/8 は `timeline.ts` に残る。

縦の `scrollY` と `ROW_HEIGHT` は PR 2 では扱わない。

横方向だけ動かす Konva ドラッグでは、`dragBoundFunc` が返す y は Stage 左上からの絶対座標である。親 Group の相対 y をそのまま返すと、2つ目以降のグループ内のマークが縦に跳ぶ。[components/lockKonvaDragAxis.ts](components/lockKonvaDragAxis.ts) がノードの `getAbsolutePosition().y` で y を固定する。マイルストン帯の横ドラッグはこれを使う。

## レイヤーの重なり順

下から上へ、日付ヘッダー（Konva）、マイルストン帯（Konva）、チャート本体（Konva）、チャート吹き出し（DOM）、マイルストン名ホバー（DOM）、説明吹き出し（DOM）の順である。定数は [model/chartLayers.ts](model/chartLayers.ts) にある。

## 寸法

寸法の正本は JavaScript である。ヘッダー高さの基準は 40px（100% 表示倍率）である。`scaledChartHeaderHeight` で表示倍率を掛けて丸めた値を、アプリ起動時の `App.tsx` が CSS 変数 `--chart-header-height` に書く。サイドバーとタイムラインのヘッダー DOM は `var(--chart-header-height)` を読む。`layoutSizes.ts` の `scaledLayoutSizes` も同じ関数から `headerHeight` を返し、Konva・書き出しと揃える。トークンは [model/chartLayoutTokens.ts](model/chartLayoutTokens.ts) にある。

## フェーズ分け（全4本の PR）

| PR | 内容 |
| --- | --- |
| PR 1 | 骨格、寸法の一本化、ヘッダー 40px（画面と書き出し）、`lockKonvaDragAxis` とマイルストン横ドラッグの跳び修正 |
| PR 2 | 日付と座標の変換を chart-space に寄せ、未移行の `dateToX` などは薄い皮にした |
| PR 3 | DOM 重ね部品と、画面矩形の E2E ヘルパー、「先頭段・後段・2つ目以降のグループ × 100%・200%」の表駆動試験の型 |
| PR 4 | マイルストン帯をすべて chart-space 経由にし、`src/shared/chart-space/` と `src/features/milestone/` に ESLint ガードを掛ける |

## 既存機能との関係

既存機能の chart-space への書き換えは、各機能を `src/features/` へ切り出すときに徐々に行う。吹き出し・説明モード・タスクバーなどは、上記4本の PR には含めない。

ESLint ガードは移行済みのフォルダにだけ掛け、機能切り出しのたびに範囲を広げる。PR 1 ではまだ掛けない。

土台（5種類の座標変換、DOM 重ね部品、画面矩形の試験道具）はこの一連の PR でそろえ切る。二重定義を残さない。

## 層と依存

`model/` は純粋な型・定数・計算のみを置く。機能の `hooks/`・`components/`・`operations/` は import しない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。