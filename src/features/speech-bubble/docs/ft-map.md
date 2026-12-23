# 仕様単位と機能試験（FT）の対応

この文書は自動生成である。手で編集しない。再生成は `npm run generate:speech-bubble-ft-map`、検査は `npm run check:speech-bubble-ft-map` である。SSOT は試験内の `// spec:` コメントと [spec-units.json](spec-units.json) である。外部仕様は [docs/external-spec.md](../../../../docs/external-spec.md)、手順は [testing.md](testing.md) である。

## 定量の数え方

次の数は catalog と走査した試験から揃える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 68 |
| 主 FT がある件数 | 63 |
| 回帰ピン候補の件数 | 11 |
| `feature-tests/regression/` の試験本数 | 36 |
| 5か所要否が `required` の件数 | 14 |

---

## 単位 ID と主 FT の照会

| 単位 ID | 主 FT |
| --- | --- |
| EDIT-24-ADD-ROW | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_sidebarRow_setsTargetAndOneUndo` |
| EDIT-24-ADD-BAR | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_chartBar_setsTargetAndOneUndo` |
| EDIT-24-ADD-MILESTONE | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_milestone_setsTargetAndOneUndo` |
| EDIT-24-ADD-PREDECESSOR | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_predecessor_setsTargetAndOneUndo` |
| EDIT-24-ADD-PREDECESSOR-BROKEN | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo` |
| EDIT-24-ADD-CONNECTION | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_connection_setsTargetAndOneUndo` |
| EDIT-24-ADD-BUBBLE-EXPANDED | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_expandedBubble_setsTargetAndOneUndo` |
| EDIT-24-ADD-BUBBLE-COLLAPSED | `AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` |
| EDIT-24-ADD-DEFAULTS | `AddSpeechBubbleTargets.dom.test.tsx` の試験 8 件 |
| EDIT-24-ADD-NO-MENU-WHILE-EDIT | `speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesAddItemWhileTextEditing` |
| EDIT-24-VIS-HIDE-ALL | `Sidebar.bubbles.dom.test.tsx` の `toolbarToggle_hidesSpeechBubblesAndClearsExplanation` |
| EDIT-24-VIS-HIDDEN-NO-DRAW | `ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_hiddenWhenBubblesHidden`；`SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_drawsNothingWhenBubblesHidden` |
| EDIT-24-VIS-SHOW-RESTORES-COLLAPSE | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain` |
| EDIT-24-SEL-3PX-THRESHOLD | `ChartBarBubbles.chrome.test.tsx` の試験 3 件；`SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-SEL-KEEP-ON-INNER-UP | `SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_clickAfterUpDoesNotChangeSelection` |
| EDIT-24-SEL-OUTSIDE-CLEAR | `SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_outsideUpClearsAllBubbles` |
| EDIT-24-SEL-MULTI-MODIFIER | `SpeechBubbleMultiSelect.dom.test.tsx` の試験 2 件 |
| EDIT-24-SEL-NON-LEFT-NO-DRAG | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_nonLeftPointerDoesNotSelect`；`SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-COL-TOGGLE-UI | `SpeechBubbleInteraction.dom.test.tsx` の試験 8 件 |
| EDIT-24-COL-MARKER-ALIGN | `SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-COL-TOGGLE-NO-DRAG | `SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-COL-EXPLAIN-SYNC | `SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_collapseItemClearsExplanation` |
| EDIT-24-COL-COLLAPSED-NO-TAIL | `ChartBarBubbles.chrome.test.tsx` の `chartBarCollapsedPlus_keepsSelectionAndShowsNoTail`；`ChartLinkBubbles.chrome.test.tsx` の `chartLinkCollapsedPlus_keepsSelectionAndShowsNoTail` |
| EDIT-24-COL-ENTER-F2 | `src/hooks/appKeyboard.test.ts` の試験 2 件 |
| EDIT-24-EDIT-START-DBLCLICK | `SpeechBubbleHostConsolidate.dom.test.tsx` の試験 5 件；`SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-EDIT-PRESS-OUTSIDE | `SpeechBubbleEditPress.dom.test.tsx` の試験 50 件 |
| EDIT-24-EDIT-HIDE-HANDLE | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editHidesHandleAndDoesNotMoveFocus`；`SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_hidesRetargetHandleWhileEditingText` |
| EDIT-24-EDIT-EMPTY-NO-SAVE | `SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_blankTextNotSaved` |
| EDIT-24-MOVE-BODY-3PX | `ChartBarBubbles.chrome.test.tsx` の `chartBarAndSidebar_movePast3pxUnchanged`；`SpeechBubbleHostConsolidate.dom.test.tsx` の試験 5 件；`SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-RESIZE-WIDTH-EDGE | `ChartBarBubbles.chrome.test.tsx` の試験 7 件；`SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-MOVE-UNDO-EXPLAIN | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth` |
| EDIT-24-DRAG-ESC-REVERT | `ChartBarBubbles.chrome.test.tsx` の試験 3 件 |
| EDIT-24-DRAG-BLOCK-OTHERS | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_dragBlocksOtherBubbleHoverAndPress`；`Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_dragBlocksOtherBubbleHoverAndPress` |
| EDIT-24-RET-HANDLE-PREVIEW | `ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_retargetPreview_followsPointerAtClient4` |
| EDIT-24-RET-ROW-EAST | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` |
| EDIT-24-RET-BUBBLE-TARGET | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf` |
| EDIT-24-RET-CHART-TARGETS | `ChartBarBubbles.chrome.test.tsx` の試験 2 件；`ChartLinkBubbles.chrome.test.tsx` の試験 2 件；`ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneRetarget_rowCandidateAddsBodyOffset` |
| EDIT-24-RET-MISS | `ChartBarBubbles.chrome.test.tsx` の `chartBarRetarget_showsRowCandidateAndMissKeepsExplanation`；`src/features/speech-bubble/model/chartBubbleRetarget.test.ts` の `chartRetargetCommit_sidebarRowGone_returnsNull` |
| EDIT-24-RET-HIDDEN-ROW | — |
| EDIT-24-RET-BROKEN-PRED | — |
| EDIT-24-RET-PNG-OMIT | `ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_pngIncludesBoxExcludesHandle`；`SidebarBubbles.chrome.test.tsx` の試験 2 件 |
| EDIT-24-MENU-STYLE | `speechBubbleContextMenu.test.tsx` の試験 2 件 |
| EDIT-24-MENU-TOGGLE-NO-SELECT | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting`；`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts` の `speechBubbleContextMenuDecision_collapseToggleDoesNotSelect` |
| EDIT-24-MENU-LINK-MODE | `SpeechBubbleInteraction.dom.test.tsx` の試験 5 件 |
| EDIT-24-STYLE-CHROME | `SidebarBubbles.chrome.test.tsx` の試験 2 件 |
| EDIT-24-DEL-WITH-DESCENDANTS | `Sidebar.bubbles.dom.test.tsx` の試験 2 件 |
| EDIT-24-CHILD-HIDE-WITH-PARENT | `SidebarBubbles.chrome.test.tsx` の試験 3 件 |
| EDIT-24-CHILD-FOLLOW-LIVE | — |
| EDIT-24-LEADER-LINE | `ChartBarBubbles.chrome.test.tsx` の試験 2 件 |
| EDIT-24-Z-ORDER | — |
| VIEW-02-BAR-BUBBLE-FOLLOW | `ChartBarBubbles.chrome.test.tsx` の試験 2 件 |
| VIEW-04-MS-BUBBLE-FOLLOW | `ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond`；`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts` の `layoutChartMilestoneBubblePaint_returnsNullWhenMilestoneNotInBand` |
| VIEW-08-PRED-BUBBLE-FOLLOW | `ChartLinkBubbles.chrome.test.tsx` の試験 2 件 |
| VIEW-15-CONN-BUBBLE-FOLLOW | `ChartLinkBubbles.chrome.test.tsx` の試験 2 件 |
| VIEW-02-BAR-RETARGET-SPEC | `ChartBarBubbles.chrome.test.tsx` の試験 2 件；`ChartLinkBubbles.chrome.test.tsx` の試験 2 件；`ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneRetarget_rowCandidateAddsBodyOffset` |
| VIEW-16-COLLAPSE-OVERRIDE | `SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_collapseItemClearsExplanation`；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts` の試験 4 件 |
| VIEW-16-OVERLAY-BUBBLE-MARK | `src/model/explainOverlayLayout.test.ts` の試験 3 件 |
| VIEW-16-STYLE-DURING-EXPLAIN | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation` |
| SET-01-BORDER-BOX-LEADER | `ChartBarBubbles.chrome.test.tsx` の `TC-SET-11c: bar bubble thick border matches the tail and the default stays 1px and 1.5`；`ChartLinkBubbles.chrome.test.tsx` の試験 2 件；`ChartMilestoneBubbles.chrome.test.tsx` の `TC-SET-11d: milestone bubble thick border matches the tail and the default stays 1px and 1.5`；`Sidebar.bubbles.dom.test.tsx` の `TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5` |
| SET-01-BORDER-NO-EXTRA | — |
| SET-01-BORDER-CONTRAST | `SpeechBubbleBorderContrast.dom.test.tsx` の試験 3 件 |
| EXPORT-01-DRAW-VISIBLE | `src/model/exportExcel.test.ts` の `buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces`；`src/model/exportHtml.test.ts` の試験 2 件 |
| EXPORT-01-HIDDEN-OMIT | `src/features/speech-bubble/model/speechBubbleVisibility.test.ts` の `speechBubblesForExport_returnsEmptyWhenHidden`；`src/model/exportExcel.test.ts` の `buildExcelExportPayload_omitsSpeechBubblesWhenHidden`；`src/model/exportHtml.test.ts` の試験 2 件 |
| EXPORT-01-COLLAPSED-PLUS | `src/model/exportHtml.test.ts` の `buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader` |
| EXPORT-01-NO-CHROME | `src/model/exportHtml.test.ts` の試験 4 件 |
| EXPORT-01-EXCEL-DARK-BORDER | `src/model/exportExcel.test.ts` の `buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder` |
| EXPORT-01-EXCEL-CLIP | `src/model/exportExcel.test.ts` の試験 2 件 |
| EXPORT-01-TEXT-ALIGN-OMIT | `src/model/exportHtml.test.ts` の `exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged` |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| EDIT-24-RET-HIDDEN-ROW | 回帰ピンへ移した。 |
| EDIT-24-RET-BROKEN-PRED | 回帰ピンへ移した。 |
| EDIT-24-CHILD-FOLLOW-LIVE | feature-tests に親のライブ位置へ子吹き出しが追従することを断言する試験が無い。 |
| EDIT-24-Z-ORDER | 重なり順と VIEW-16 との前後を画面で固定する試験が feature-tests に無い。 |
| SET-01-BORDER-NO-EXTRA | 回帰ピンへ移した。 |

## 回帰試験（feature-tests/regression/）

`feature-tests/regression/` に置く試験。本数はファイルごとに数え、個々の試験名は載せない。

| ファイル | 試験本数 |
| --- | ---: |
| src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargets.dom.test.tsx | 1 |
| src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx | 16 |
| src/features/speech-bubble/feature-tests/regression/ChartBarBubbles.chrome.test.tsx | 1 |
| src/features/speech-bubble/feature-tests/regression/ChartLinkBubbles.chrome.test.tsx | 2 |
| src/features/speech-bubble/feature-tests/regression/ChartMilestoneBubbles.chrome.test.tsx | 1 |
| src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx | 6 |
| src/features/speech-bubble/feature-tests/regression/SidebarBubbles.chrome.test.tsx | 3 |
| src/features/speech-bubble/feature-tests/regression/SpeechBubbleDragGate.dom.test.tsx | 4 |
| src/features/speech-bubble/feature-tests/regression/SpeechBubbleHostConsolidate.dom.test.tsx | 1 |
| src/features/speech-bubble/feature-tests/regression/SpeechBubbleInteraction.dom.test.tsx | 1 |

**合計** 36 本

## 回帰ピン候補の一覧

次の単位 ID は回帰ピン候補である（件数は定量表の回帰ピン候補の件数と一致する。試験本数とは別である）。

- `EDIT-24-ADD-PREDECESSOR-BROKEN` — 破綻線と通常線の見た目差
- `EDIT-24-COL-EXPLAIN-SYNC` — 説明と人の畳みの同期
- `EDIT-24-RET-CHART-TARGETS` — 候補数・優先順
- `EDIT-24-RET-HIDDEN-ROW` — 固定行・絞り込みと候補
- `EDIT-24-RET-BROKEN-PRED` — 破綻のみフィルタと赤線
- `EDIT-24-CHILD-FOLLOW-LIVE` — 親子連鎖と追従
- `VIEW-16-COLLAPSE-OVERRIDE` — 一時畳みと人の畳み
- `VIEW-16-OVERLAY-BUBBLE-MARK` — 説明印と保存吹き出し
- `SET-01-BORDER-NO-EXTRA` — 太い設定と候補点
- `EXPORT-01-EXCEL-DARK-BORDER` — ダーク UI と Excel 色
- `EXPORT-01-EXCEL-CLIP` — 5か所・負オフセット
