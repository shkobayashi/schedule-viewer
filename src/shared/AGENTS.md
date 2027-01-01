# 横断の仕組み（`src/shared/`）

使う側は、やりたいことからこの表を引き、入口の名前だけを見る。内部の計算は書かない。チャート座標の詳しい説明は [chart-space/AGENTS.md](chart-space/AGENTS.md) を見る。

`src/shared/` のファイルは `src/shared/` の中だけを読む。`src/app` は読まない。パッケージは読んでよい。層と import の向きの正本は [eslint.config.js](../../eslint.config.js) と [internal-spec.md](../../docs/internal-spec.md) の「コードの境界」である。

新しい横断の仕組みを `src/shared/` に足すときは、この表に 1 行足す。

| やりたいこと | 何のためか | 入口 | 置き場所 |
| --- | --- | --- | --- |
| UTC 暦日の差・加算・ISO 整形 | UTC の暦日どうしの差と加算、ISO 日付文字列への整形を一か所で行う。 | `daysBetween`、`addDays`、`isoDate`、`DAY_MS` | `src/shared/date/utcDays.ts` |
| 暦日の検証と整形 | 日付文字列の検証、本日、月の開始、短い表示、範囲の clamp、日への丸めを一か所で行う。 | `isIsoDateString`、`parseDate`、`todayIso`、`utcMonthStart`、`addUtcMonths`、`fmtShort`、`fmtMonthDay`、`fmtWeekday`、`clamp`、`roundToDay` | `src/shared/date/dates.ts` |
| UI トークン | 半径・余白・タイポ・影・モーションと、説明の試し行の Konva 定数を返す。 | `uiTokensFor`、`uiTokenCssProperties`、`EXPLANATION_TRIAL_STROKE_WIDTH`、`EXPLANATION_TRIAL_KONVA_DASH` | `src/shared/design/uiTokens.ts` |
| 配色 | ライトとダークの色と、画面の CSS 変数への適用を一か所で持つ。 | `paletteFor`、`applyCssPalette`、`ResolvedColorScheme` | `src/shared/design/palette.ts`、`src/shared/design/resolvedColorScheme.ts` |
| 字体 | DOM、Konva、書き出しで同じフォント指定を使う。 | `APP_FONT_STACK`、`KONVA_FONT_FAMILY`、`CSS_FONT_FAMILY` | `src/shared/design/fontStack.ts` |
| コントラスト | 前景と背景のコントラスト比を計算する。 | `contrastRatio`、`relativeLuminance` | `src/shared/design/contrast.ts` |
| ダイアログの枠 | 見出し、閉じる、最初のフォーカス、背景の操作止めを一か所で持つ。 | `ModalDialog`、`UiDialog` | `src/shared/ui/ModalDialog.tsx`、`src/shared/ui/UiDialog.tsx` |
| 閉じるボタン | ダイアログとコマンドパレットの × を同じ読み上げ名と Esc 表示にする。 | `DialogCloseButton` | `src/shared/ui/DialogCloseButton.tsx` |
| ボタン | ダイアログのボタンの見た目を揃える。 | `UiButton` | `src/shared/ui/UiButton.tsx` |
| 背景の操作止め | ダイアログやパレットが開いているあいだ `#root` を inert にする。 | `acquireBackgroundInert` | `src/shared/ui/backgroundInert.ts` |
| メニューの位置 | メニューをアンカーの下へ置き、画面の端や右側のパネルと重ならないようずらす。 | `anchorBelowRect`、`menuShiftForRect`、`menuViewportShift`、`menuShiftForRectWithObstacles`、`collectContextMenuObstacles` | `src/shared/ui/anchoredMenu.ts` |
| メニューのフォーカス | メニュー項目を端へ移し、↑↓ と Home/End で動かす。 | `menuItems`、`focusMenuEdge`、`moveMenuFocus` | `src/shared/ui/menuFocus.ts` |
| 知らせの帯 | 短い知らせを画面の帯として出す。押せる帯にもできる。 | `AppToast` | `src/shared/ui/AppToast.tsx` |
| 失敗メッセージ | 握りつぶした例外や文字列から、画面に出す文言を返す。 | `errorMessage` | `src/shared/ui/errorMessage.ts` |
| 日付欄 | ISO 日付の入力とカレンダーからの選択を一か所で持つ。 | `DateInput` | `src/shared/ui/DateInput.tsx` |
| ステータスの選択肢 | 渡されたステータス一覧と、一覧に無い現在値の表示名から option を並べる。 | `StatusOptions` | `src/shared/ui/StatusOptions.tsx` |
| 日付カレンダーの位置 | 月のマスを作り、欄の下か上へカレンダーを置き、画面内へずらす。 | `monthCells`、`datePopoverAnchorTop`、`placeDatePopover`、`isDatePopoverTarget` | `src/shared/ui/datePopover.ts` |
| 入力欄の判定 | 文字を入力する欄かどうかを、要素の種類と input の type から決める。 | `isTextEntryElement` | `src/shared/ui/textSelectionLock.ts` |
| 文字選択の止め | 入力欄の外では文字の反転とドラッグ開始を止め、押したときに選択範囲を消す。 | `useTextSelectionLock` | `src/shared/ui/useTextSelectionLock.ts` |
| 操作 ID とラベル | 複数箇所が読む操作 ID と正式名・右クリックラベルを一か所で持つ。入口定義は置かない。 | `OPERATION_ID`、`OPERATION_FORMAL`、`contextMenuLabel` | `src/shared/operations/operationIds.ts`、`src/shared/operations/operationLabels.ts`、`src/shared/operations/operationLabelLink.ts` |
| チャートの座標の型 | 内容座標、表示座標、Stage 相対、Konva 絶対座標、クライアント座標を型で区別する。 | `ChartContentPoint`、`ChartViewportPoint`、`ChartStagePoint`、`KonvaAbsolutePoint`、`ClientPoint` | `src/shared/chart-space/model/chartCoordinates.ts` |
| 日付と横位置 | 暦日とチャートの横位置、一日幅と px の換算を行う。 | `dateToContentX`、`dateToViewportX`、`viewportXToDate`、`chartPxToDays`、`chartDaysToPx` | `src/shared/chart-space/model/chartDateScale.ts` |
| チャート空間をまとめて使う | いまの原点・一日幅・スクロール・倍率から、日付と座標の変換をまとめて持つ。 | `createChartSpace`、`ChartSpace`、`ChartStageRects` | `src/shared/chart-space/model/chartDateScale.ts` |
| 横スクロール | 内容 x と表示 x、表示位置からの暦日と日インデックスを求める。 | `contentXToViewportX`、`viewportXToContentX`、`chartDayIndexAtViewportX`、`isoDateAtChartX`、`timelineHeaderScrollAnchorDay`、`visibleDayIndexRange` | `src/shared/chart-space/model/chartScrollMap.ts` |
| 横スクロール行為 | 今日位置、見える棒の区間、選択タスクへの横スクロール位置を求める。 | `scrollXForToday`、`visibleBarSpanInChart`、`scrollXToPreserveVisibleBarSpan`、`scrollXToRevealTask` | `src/shared/chart-space/model/chartScroll.ts` |
| 月見出し | 月ラベルの文字と、重ならない月だけを返す。 | `formatYearMonth`、`monthHeaderLabelWidth`、`visibleMonthHeaderLabels` | `src/shared/chart-space/model/monthHeader.ts` |
| 日付チップ寸法 | 日付チップの幅と高さを、表示用の文字サイズから求める。 | `dragDateChipSize` | `src/shared/chart-space/model/dragDateChipSize.ts` |
| ホイール | ホイール操作を、チャートの拡大縮小か縦横スクロールへ振り分ける。 | `resolveWheelScroll`、`isShiftAxisSwap` | `src/shared/chart-space/model/wheelScroll.ts` |
| 日付列と菱形矩形 | 日付列とマイルストン菱形の矩形を、チャート座標で求める。 | `dateColumnRectInHeader`、`milestoneMarkGroupX`、`milestoneDiamondRectInBand` | `src/shared/chart-space/model/taskBarLayout.ts` |
| 縦位置 | 内容 y と表示 y、Stage 上の y をチャート柱の中の位置へ写す。 | `contentYToViewportY`、`viewportYToContentY`、`stageYToTimelineY`、`ChartStageKind` | `src/shared/chart-space/model/chartVerticalMap.ts` |
| クライアント座標 | クライアント座標と Stage 相対、矩形内外の判定を行う。 | `clientOffsetInRect`、`clientPointInRect`、`clientToStage`、`stageToClient` | `src/shared/chart-space/model/chartClientMap.ts` |
| ヘッダー高さ | 表示倍率を掛けて丸めたチャートのヘッダー高さと CSS 変数名を返す。 | `CHART_HEADER_HEIGHT`、`CHART_HEADER_HEIGHT_CSS_VAR`、`scaledChartHeaderHeight` | `src/shared/chart-space/model/chartLayoutTokens.ts` |
| レイヤー | チャートに重ねるレイヤーの名前と、下から上への重なり順を持つ。 | `CHART_LAYER_HEADER`、`CHART_LAYER_BAND`、`CHART_LAYER_BODY`、`CHART_LAYER_CHART_BUBBLES`、`CHART_LAYER_BAND_HOVER`、`CHART_LAYER_EXPLAIN_BALLOONS`、`CHART_LAYER_ORDER` | `src/shared/chart-space/model/chartLayers.ts` |
| DOM 重ね | チャート座標とレイヤーと寄せ方から、重ねる DOM の位置へ載せる。 | `layoutChartDomOverlay`、`ChartDomOverlay`、`ChartSpaceProvider`、`useChartSpace` | `src/shared/chart-space/model/chartOverlayLayout.ts`、`src/shared/chart-space/components/` |
| Konva 横ドラッグ | Konva の横ドラッグで y を Stage 絶対座標に固定し、ノードの Stage 絶対座標を読む。 | `lockKonvaDragAxis`、`readKonvaAbsolutePosition` | `src/shared/chart-space/components/lockKonvaDragAxis.ts` |