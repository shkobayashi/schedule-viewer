# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 32 |
| 主 FT がある件数 | 30 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-02-BAR-X | 開始 2026-04-02 の未選択棒のグループ x は 10 である。 | `src/features/bar/components/TimelineTaskBar.dom#places the unselected bar group at x 10 for a task starting 2026-04-02` |
| VIEW-02-BAR-WIDTH | 開始 2026-04-02、終了 2026-04-04 の本体幅は 30 である。 | `src/features/bar/components/TimelineTaskBar.dom#sets the body rect width to 30 for 2026-04-02 through 2026-04-04` |
| VIEW-02-PROGRESS-WIDTH | 進捗 40 のとき、幅 30 の棒の進捗塗り幅は 12 である。 | `src/features/bar/components/TimelineTaskBar.dom#fills progress 40 as width 12 on a 30px bar` |
| VIEW-02-LABEL-SHORT | 日表示の棒は、Text を 1 つ、x 34 に出す。 | `src/features/bar/components/TimelineTaskBar.dom#draws one outside label Text at x 34 when the day-tier bar is 30px wide` |
| VIEW-02-LABEL-LONG | dragWidth 80 のとき、Text を 2 つ出し、1 つ目は x 6、2 つ目は x 84 である。 | `src/features/bar/components/TimelineTaskBar.dom#draws an inside label Text at x 6 and an outside assignee Text at x 84 when dragWidth is 80` |
| VIEW-02-OVERLAY-RECT | 取っ手が 2 つある選択オーバーレイは、開始 2026-04-02 でグループ x 10、最初の Rect の幅 30 である。 | `src/features/bar/components/TimelineResizeHandles.dom#places the overlay group at x 10 and the hidden background at width 30 after two handles are present` |
| VIEW-02-CLIP-TO-DATE | 幅 15 の棒を 2026-04-02 で切ると x 10・幅 5、幅 25 の棒を 2026-04-03 で切ると x 20・幅 5 になり、y と高さは残る。 | `taskBarLayout.test.ts#clips a 15px bar to the remainder of 2026-04-02 starting at x 10`；`taskBarLayout.test.ts#clips a 25px bar to the remainder of 2026-04-03 starting at x 20` |
| VIEW-08-PREVIEW-TOUCHED | 先行 a を start 2026-09-06 / end 2026-09-10 にすると false、start 2026-09-07 / end 2026-09-11 にすると true。触っていない c のプレビューでは、元が broken true の線は true のまま。元が broken false の線でプレビューが null なら false。 | `dragDates.test.ts#recolors only the link touched by the dragged task` |
| VIEW-08-PREVIEW-SUCCESSOR | 後続 b を start 2026-09-05 / end 2026-09-07 にすると false、start 2026-09-04 / end 2026-09-06 にすると true。 | `dragDates.test.ts#uses the successor start when that task is dragged` |
| VIEW-08-PREVIEW-OVERRIDE | 上書き地図に a と b が入っているとき、元が broken false の線を true と判定する。 | `dragDates.test.ts#recolors when either endpoint is in the override map` |
| VIEW-02-STATUS-COLORS | 行「進行中（青）」の棒は進行中の地色と進捗塗りがあり、進捗塗りは進行中の塗り色である。行「完了（緑）」の地色は完了の地色、行「未着手（灰）」の地色は未着手の地色である。 | — |
| EDIT-02-MOVE-THRESHOLD | 選択中の棒で、clientX 100 の押下のあと clientX 108 へ動かすと kind は move、barLeft は 0 である。続けて離したあと再度押し、clientX 107 へ動かすと onDragGeometry は呼ばれず、そのあと clientX 120 で離しても onMoveTask は呼ばれない。clientX 108 のあと clientX 120 へ動かすと kind は move、barLeft は 20、barWidth は 30 である。 | `src/features/bar/hooks/useTimelineTaskBarMove.test.ts#does not start a move after a 7px pointer travel`；`src/features/bar/hooks/useTimelineTaskBarMove.test.ts#starts a move at 8px and reports barLeft 20 width 30 at clientX 120` |
| EDIT-02-MOVE-COMMIT | 選択中の棒で、clientX 100 から 108、116 へ動かすと barLeft は 16 になり、離すと onMoveTask を 1 回、(2, [TASK_A]) で呼び、グループ x は 20 になる。clientX 108 のあと 120 で離すと、onMoveTask を 1 回、(2, [TASK_A]) で呼び、グループ x は 20 になる。 | `src/features/bar/hooks/useTimelineTaskBarMove.test.ts#commits a 16px move as 2 days and snaps group x to 20`；`src/features/bar/hooks/useTimelineTaskBarMove.test.ts#commits onMoveTask 2 days once on release` |
| EDIT-02-MOVE-MULTI | 押下時点の選択が TASK_A と TASK_B で、途中で選択を TASK_A だけに変えても、離したときの onMoveTask は 1 回、(2, [TASK_A, TASK_B]) である。 | `src/features/bar/hooks/useTimelineTaskBarMove.test.ts#passes multi-select ids captured at pointerdown` |
| EDIT-02-MOVE-BUBBLE | 選択吹き出しが空のとき、clientX 108 への移動は kind move を返す。同じタスクを選んだまま吹き出し BUBBLE_ID を足すと、clientX 108 への移動と離しでは onDragGeometry も onMoveTask も呼ばれない。 | `src/features/bar/hooks/useTimelineTaskBarMove.test.ts#does not start a move when a callout is selected with the task` |
| EDIT-02-MOVE-CANCEL-MCP | 選択中の移動で barLeft 20 のあと、登録した取り消しを呼ぶと onMoveTask は呼ばれず、グループ x は 0 になる。MCP 世代が 2 の押下から barLeft 20 まで動かし、離す前に世代を 3 にすると、onMoveTask は呼ばれず、グループ x は 0 になる。 | `src/features/bar/hooks/useTimelineTaskBarMove.test.ts#rejects move commit after MCP generation advances`；`src/features/bar/hooks/useTimelineTaskBarMove.test.ts#cancel restores x 0 and does not commit` |
| EDIT-02-DELTA-DATES | dragMoveDeltaDays(0, 16, 10) は 2、dragMoveDeltaDays(0, 15, 10) は 2 である。開始 2026-09-14、終了 2026-09-19 を 2 日動かすと 2026-09-16 と 2026-09-21 になり、kind move・barLeft 20・barWidth 50・originX 0 のプレビューも同じ日付になる。 | `dragDates.test.ts#rounds a 16px move at 10 px per day to 2 days`；`dragDates.test.ts#rounds a 15px move at 10 px per day to 2 days`；`dragDates.test.ts#moves start and end by the same rounded day count` |
| EDIT-02-DATE-CHIPS | 幅 160 の棒では、開始と終了のチップは互いに離れ、棒からも離れ、画面内にあり、開始チップの中心 x は棒の x に近く、終了チップの中心 x は棒の右端に近く、各チップの下端と gap 4 の和は棒の y 以下である。幅 8 の棒と幅 80 のチップでは、チップ同士と棒から離れ、画面内にある。viewport 幅 200、棒 x 150 幅 40 のとき、チップは互いに離れ、棒からも離れ、画面内にある。棒の y が 2 のとき、チップは離れ、画面内にあり、開始チップの下端は棒の y より大きい。障害があるとき、チップは棒と障害から離れ、開始チップの右端と gap 4 の和は棒の x 以下、終了チップの x は棒の右端以上である。 | `dragDates.test.ts#places both dates above the ends when the bar is long enough`；`dragDates.test.ts#separates the chips when the bar is shorter than the labels`；`dragDates.test.ts#shifts a chip inward when the end is at the screen edge`；`dragDates.test.ts#moves dates off the bar when the row is at the top of the chart`；`dragDates.test.ts#avoids another bar when a clear slot exists` |
| EDIT-02-CHIP-DRAW | ヘッダー高さ LAYOUT_HEADER_HEIGHT では dateFontSize 11、dateGap 4。その 2 倍では 22 と 8。移動プレビューでは Text が 2 つ、Rect が 2 つ以上。開始 2026-04-01 の最初のチップ Rect の幅は 32。グループが 2 つのとき、1 つ目の Rect の x は 64、2 つ目は 224。 | `src/features/bar/components/TimelineDragDateLabels.dom#draws two date chips for a move preview`；`src/features/bar/components/TimelineDragDateLabels.dom#sizes the start chip to width 32 for the short date 4/1`；`src/features/bar/components/TimelineDragDateLabels.dom#places the start chip at x 64 and the end chip at x 224`；`timelineDragDateChipMetrics.test.ts#scales chip typography with header height`；`timelineDragDateChipMetrics.test.ts#scales chip typography when header height is twice the layout header` |
| EDIT-02-PREVIEW-HOOK | 選択 TASK_A、barLeft 30、originX 10 の移動では、プレビューは 1 件、start 2026-04-03、end 2026-04-05、barLeft 30。プレビューがある状態で Escape を押すと、登録した取り消しが 1 回呼ばれ、プレビューは null。altKey 付き Escape ではプレビューは 1 件のまま、start は 2026-04-03。プレビューがあるあいだ onBarDragActiveChange は true、幾何を null にすると false。 | `src/features/bar/hooks/useTimelineDragDates.test.ts#builds a move preview from barLeft 30 (originX 10) as dates 2026-04-03 to 2026-04-05`；`src/features/bar/hooks/useTimelineDragDates.test.ts#clears drag previews on Escape after a preview is showing`；`src/features/bar/hooks/useTimelineDragDates.test.ts#keeps drag previews when Escape is pressed with altKey`；`src/features/bar/hooks/useTimelineDragDates.test.ts#reports drag active true while a preview exists and false after geometry is cleared` |
| EDIT-02-MULTI-PREVIEW | 選択 a と b、barLeft 120、originX 100 の移動では、プレビューは 2 件、開始は 2026-09-03 と 2026-09-12、1 件目の barLeft は 120。scrollY 8 ではプレビューは 2 件、1 件目の barTop は 18。 | `dragDates.test.ts#returns a preview per selected visible task`；`dragDates.test.ts#places multi-select preview barTop at 18 when scrollY is 8` |
| EDIT-02-UNDO | 設計を 2 日動かして離すと、詳細の開始は 2026-04-06、終了は 2026-04-10 になり、取り消しを 1 回押すと開始は 2026-04-04、終了は 2026-04-08 になる。設計を選んで日付を読み、2 日動かして cancelTaskBarDrag したあとでは、日付は動かす前と同じである。 | — |
| EDIT-03-HANDLES | 未選択かつ linkMode false の棒では、draggable は 2。同じ棒を selected false から true にすると 2 から 0。linkMode false から true にすると 2 から 0。選択 id が 2 件のとき、selected false かつ allowResizeEdges true の棒は 2、selected true かつ allowResizeEdges false の棒は 0。共有取っ手部品では draggable は 2。選択オーバーレイでは draggable は 2。 | `src/features/bar/components/TimelineBarResizeHandlePair.dom#draws two draggable resize handles`；`src/features/bar/components/TimelineResizeHandles.dom#draws two visible resize handles for the selected overlay`；`src/features/bar/components/TimelineTaskBar.dom#draws two resize handles when the bar is unselected`；`src/features/bar/components/TimelineTaskBar.dom#hides resize handles after the same bar becomes selected`；`src/features/bar/components/TimelineTaskBar.dom#hides resize handles in link mode after they were present`；`src/features/bar/components/TimelineTaskBar.dom#keeps two handles on the unselected bar and none on the multi-selected bar` |
| EDIT-03-EDGE-CLICK | 未選択の棒で、ポインタ位置 x 22 のクリックは onSelect を呼ばない。2 つ目の draggable を clientX 100 で押し、110 へ動かして離したあと、同じ x 22 のクリックは onSelect を呼ぶ。 | `src/features/bar/components/TimelineTaskBar.dom#treats right-edge clicks using live bar width during resize` |
| EDIT-03-RESIZE-GEOMETRY | resizeWidthFromRightHandle(36, 10) は 40。resizeFromLeftHandle(0, 30, -14, 10) は newLeft -10、newW 40。resizeWidthFromRightHandle(2, 10) は 10。leftResizeMaxHandleX(100, 30, 10) は 116。rightResizeMinHandleX(100, 10) は 106。applyMcpCommitGuard true で右取っ手を x 36 へ動かすと getLiveBarWidth は 40、離すと onResizeEnd は 1 回、(0, 40)。左取っ手を x -14 へ動かして離すと onResizeStart は 1 回、-10。 | `src/features/bar/hooks/useTimelineBarResize.test.ts#commits right resize to width 40 from handle x 36`；`src/features/bar/hooks/useTimelineBarResize.test.ts#commits left resize to group x -10 from handle x -14`；`timelineBarResize.test.ts#widens the bar when the right handle moves to x 36`；`timelineBarResize.test.ts#moves the left edge to -10 and width to 40 when the left handle is at x -14`；`timelineBarResize.test.ts#keeps at least one day when the right handle is dragged inward to x 2`；`timelineBarResize.test.ts#caps the left handle so the bar stays at least one day wide`；`timelineBarResize.test.ts#stops the right handle at one day of width` |
| EDIT-03-MIN-DAY-DATES | timelineStart 2026-09-01、1 日 10px で、resizeEndIso の x 0 幅 30 は 2026-09-03。開始 2026-09-14 終了 2026-09-19 を x 130 幅 40 で終了側から変えると開始は 2026-09-14、終了は 2026-09-17。開始 2026-09-10 を x 0 幅 10 で終了側から変えると開始も終了も 2026-09-10。終了 2026-09-03 を x 50 で開始側から変えると開始も終了も 2026-09-06。 | `dragDates.test.ts#snaps a resized end to the inclusive day and stops at the start`；`dragDates.test.ts#stops a resized start from passing the end` |
| EDIT-03-HIT | 左の当たりは rect(-8, -2.5, 23, 16) を 1 回呼ぶ。右は rect(-7, -2.5, 23, 16) を 1 回呼ぶ。cancelBubble false のあと swallowResizeClick すると true。 | `src/features/bar/components/timelineBarResizeHit.test.ts#draws the left exclusive hit rect at x -8 width 23`；`src/features/bar/components/timelineBarResizeHit.test.ts#draws the right exclusive hit rect at x -7 width 23`；`src/features/bar/components/timelineBarResizeHit.test.ts#sets cancelBubble true after swallowResizeClick` |
| EDIT-03-RESIZE-COMMIT | applyMcpCommitGuard true、右取っ手 x 36 で離すと onResizeEnd は 1 回、(0, 40)。取り消しでは onResizeEnd は呼ばれず、幅は 30。applyMcpCommitGuard true、世代 2 から動かし、離す前に 3 にすると onResizeEnd は呼ばれず、幅は 30。applyMcpCommitGuard false では、同じ世代の進みのあと onResizeEnd は 1 回、(0, 40)。 | `src/features/bar/hooks/useTimelineBarResize.test.ts#commits right resize to width 40 from handle x 36`；`src/features/bar/hooks/useTimelineBarResize.test.ts#rejects unselected resize commit after MCP generation advances`；`src/features/bar/hooks/useTimelineBarResize.test.ts#still commits selected resize after MCP generation advances`；`src/features/bar/hooks/useTimelineBarResize.test.ts#cancel restores width 30 and does not commit` |
| EDIT-03-PROGRESS-SYNC | 進捗 50 のオーバーレイで、Rect が 2 つ以上あり、2 つ目の幅は 15。2 つ目の draggable を clientX 200 で押し 210 へ動かすと幅は 20。登録した取り消しのあと幅は 15。 | `src/features/bar/components/TimelineResizeHandles.dom#syncs overlay progress fill width on right-handle drag and cancel` |
| EDIT-03-CHIP-AVOID | 棒 x 120 y 0 幅 80、avoid x 116 幅 88 のとき、開始と終了のチップは avoid から離れ、互いに離れ、画面内にある。 | `dragDates.test.ts#keeps chips off the handle padding` |
| EDIT-03-OBSTACLES | scrollY 0、bodyHeight 200 で、y 500 のタスクと、skip した y 20 のタスクは障害 0 件。見えるタスクと summary のあるグループは障害 2 件で、1 件目は x 0 y 14 width 30 height 16、2 件目は x 0 y 48 width 50 height 8。scrollY 24 でタスク y 40 の障害 y は 20。フックでは scrollY 24 の移動プレビュー中、障害は 1 件、その y は 20。 | `src/features/bar/hooks/useTimelineDragDates.test.ts#skips the dragged task and places the other bar at y 20 when scrollY is 24`；`timelineVisibleBarObstacles.test.ts#skips rows outside the viewport and skipped task ids`；`timelineVisibleBarObstacles.test.ts#includes visible task bars and summary bars with layout coordinates`；`timelineVisibleBarObstacles.test.ts#subtracts scrollY 24 so a visible task bar sits at viewport y 20` |
| EDIT-03-OVERLAY-MENU | オーバーレイの draggable が 2 つある状態で、相対位置 x 12 y 8、clientX 40 clientY 50 の contextMenu は、onTaskContextMenu を 1 回、(40, 50) で呼ぶ。 | `src/features/bar/components/TimelineResizeHandles.dom#opens the overlay context menu at the pointer after handles are present` |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| VIEW-02-STATUS-COLORS | 主 FT なし。e2e/browser-regression/specs/view-appearance.spec.ts#fills in-progress bars with a darker progress segment, done in green, and not-started in gray が、行「進行中（青）」の地色と進捗塗りの有無と進捗塗りの色、行「完了（緑）」の地色、行「未着手（灰）」の地色を見る。棒の DOM 試験は地色を見ていない。 |
| EDIT-02-UNDO | 主 FT なし。e2e/browser-regression/specs/smoke-view-nav.spec.ts#moves 設計 to 2026-04-06 through 2026-04-10 on release and adds one undo (EDIT-02) が、設計を 2 日動かして離したあと詳細の開始 2026-04-06・終了 2026-04-10、取り消し 1 回のあと開始 2026-04-04・終了 2026-04-08 を見る。e2e/browser-regression/specs/smoke-view-nav.spec.ts#leaves 設計 unchanged when escape is pressed before release (EDIT-02) が、設計を選んで日付を読み、2 日動かして cancelTaskBarDrag したあと日付が動かす前と同じことを見る。棒のフック試験は取り消し履歴を見ていない。 |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。

