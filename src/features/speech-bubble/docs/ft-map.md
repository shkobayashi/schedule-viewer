# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:speech-bubble-ft-map`、検査 `npm run check:speech-bubble-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 68 |
| 主 FT がある件数 | 63 |
| 回帰ピン候補の件数 | 11 |
| `feature-tests/regression/` の試験本数 | 36 |
| 5か所要否が `required` の件数 | 37 |

## 単位 ID と主 FT の照会

| 単位 ID | 主 FT |
| --- | --- |
| EDIT-24-ADD-ROW | `AddSpeechBubbleTargets.dom#addSpeechBubble_sidebarRow_setsTargetAndOneUndo` |
| EDIT-24-ADD-BAR | `AddSpeechBubbleTargets.dom#addSpeechBubble_chartBar_setsTargetAndOneUndo` |
| EDIT-24-ADD-MILESTONE | `AddSpeechBubbleTargets.dom#addSpeechBubble_milestone_setsTargetAndOneUndo` |
| EDIT-24-ADD-PREDECESSOR | `AddSpeechBubbleTargets.dom#addSpeechBubble_predecessor_setsTargetAndOneUndo` |
| EDIT-24-ADD-PREDECESSOR-BROKEN | `AddSpeechBubbleTargets.dom#addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo` |
| EDIT-24-ADD-CONNECTION | `AddSpeechBubbleTargets.dom#addSpeechBubble_connection_setsTargetAndOneUndo` |
| EDIT-24-ADD-BUBBLE-EXPANDED | `AddSpeechBubbleTargets.dom#addSpeechBubble_expandedBubble_setsTargetAndOneUndo` |
| EDIT-24-ADD-BUBBLE-COLLAPSED | `AddSpeechBubbleTargets.dom#addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` |
| EDIT-24-ADD-DEFAULTS | `AddSpeechBubbleTargets.dom#addSpeechBubble_sidebarRow_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_chartBar_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_milestone_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_predecessor_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_connection_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_expandedBubble_setsTargetAndOneUndo`；`AddSpeechBubbleTargets.dom#addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` |
| EDIT-24-ADD-NO-MENU-WHILE-EDIT | `speechBubbleContextMenu.test.ts#speechBubbleMenu_hidesAddItemWhileTextEditing` |
| EDIT-24-VIS-HIDE-ALL | `Sidebar.bubbles.dom#toolbarToggle_hidesSpeechBubblesAndClearsExplanation` |
| EDIT-24-VIS-HIDDEN-NO-DRAW | `ChartBarBubbles.chrome#chartBarChrome_hiddenWhenBubblesHidden`；`SidebarBubbles.chrome#speechBubbleChrome_drawsNothingWhenBubblesHidden` |
| EDIT-24-VIS-SHOW-RESTORES-COLLAPSE | `SidebarBubbles.chrome#speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain` |
| EDIT-24-SEL-3PX-THRESHOLD | `ChartBarBubbles.chrome#chartBarBubble_releaseOnBodySelectsUnselected`；`ChartBarBubbles.chrome#chartBarBubble_pointerDownOnBodyDoesNotSelect`；`ChartBarBubbles.chrome#chartBarBubble_dragAt3pxSelectsOnMove`；`SpeechBubbleInteraction.dom#interaction_sidebar_clickSelects`；`SpeechBubbleInteraction.dom#interaction_bar_clickSelects`；`SpeechBubbleInteraction.dom#interaction_milestone_clickSelects`；`SpeechBubbleInteraction.dom#interaction_predecessor_clickSelects`；`SpeechBubbleInteraction.dom#interaction_connection_clickSelects` |
| EDIT-24-SEL-KEEP-ON-INNER-UP | `SpeechBubbleMultiSelect.dom#multiSelect_clickAfterUpDoesNotChangeSelection` |
| EDIT-24-SEL-OUTSIDE-CLEAR | `SpeechBubbleMultiSelect.dom#multiSelect_outsideUpClearsAllBubbles` |
| EDIT-24-SEL-MULTI-MODIFIER | `SpeechBubbleMultiSelect.dom#multiSelect_shiftAddsThenRemoves`；`SpeechBubbleMultiSelect.dom#multiSelect_blocksMoveResizeRetarget` |
| EDIT-24-SEL-NON-LEFT-NO-DRAG | `ChartBarBubbles.chrome#chartBarBubble_nonLeftPointerDoesNotSelect`；`SpeechBubbleInteraction.dom#interaction_sidebar_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_bar_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_milestone_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_predecessor_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_connection_pointerDownMove` |
| EDIT-24-COL-TOGGLE-UI | `SpeechBubbleInteraction.dom#interaction_sidebar_toggleClickCollapses`；`SpeechBubbleInteraction.dom#interaction_bar_toggleClickCollapses`；`SpeechBubbleInteraction.dom#interaction_milestone_toggleClickCollapses`；`SpeechBubbleInteraction.dom#interaction_predecessor_toggleClickCollapses`；`SpeechBubbleInteraction.dom#interaction_connection_toggleClickCollapses`；`SpeechBubbleInteraction.dom#sidebarBubbleMenu_collapseItemCollapses`；`SpeechBubbleInteraction.dom#sidebarBubbleMenu_expandItemExpands`；`SpeechBubbleInteraction.dom#chartBarBubbleMenu_collapseItemCollapses` |
| EDIT-24-COL-MARKER-ALIGN | `SpeechBubbleInteraction.dom#interaction_sidebar_collapsedMarkerMatchesSidebar`；`SpeechBubbleInteraction.dom#interaction_bar_collapsedMarkerMatchesSidebar`；`SpeechBubbleInteraction.dom#interaction_milestone_collapsedMarkerMatchesSidebar`；`SpeechBubbleInteraction.dom#interaction_predecessor_collapsedMarkerMatchesSidebar`；`SpeechBubbleInteraction.dom#interaction_connection_collapsedMarkerMatchesSidebar` |
| EDIT-24-COL-TOGGLE-NO-DRAG | `SpeechBubbleInteraction.dom#interaction_sidebar_toggleDragDoesNotToggle`；`SpeechBubbleInteraction.dom#interaction_bar_toggleDragDoesNotToggle`；`SpeechBubbleInteraction.dom#interaction_milestone_toggleDragDoesNotToggle`；`SpeechBubbleInteraction.dom#interaction_predecessor_toggleDragDoesNotToggle`；`SpeechBubbleInteraction.dom#interaction_connection_toggleDragDoesNotToggle` |
| EDIT-24-COL-EXPLAIN-SYNC | `SpeechBubbleInteraction.dom#sidebarBubbleMenu_collapseItemClearsExplanation` |
| EDIT-24-COL-COLLAPSED-NO-TAIL | `ChartBarBubbles.chrome#chartBarCollapsedPlus_keepsSelectionAndShowsNoTail`；`ChartLinkBubbles.chrome#chartLinkCollapsedPlus_keepsSelectionAndShowsNoTail` |
| EDIT-24-COL-ENTER-F2 | `hooks/appKeyboard.test.ts#expandSpeechBubble_onF2WhenCollapsed`；`hooks/appKeyboard.test.ts#expandSpeechBubble_onEnterWhenCollapsed` |
| EDIT-24-EDIT-START-DBLCLICK | `SpeechBubbleHostConsolidate.dom#hostConsolidate_sidebar_bodyDoubleClickStartsEdit`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_bar_bodyDoubleClickStartsEdit`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_milestone_bodyDoubleClickStartsEdit`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_predecessor_bodyDoubleClickStartsEdit`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_connection_bodyDoubleClickStartsEdit`；`SpeechBubbleInteraction.dom#interaction_sidebar_edgeDblclickSelectsOnly`；`SpeechBubbleInteraction.dom#interaction_bar_edgeDblclickSelectsOnly`；`SpeechBubbleInteraction.dom#interaction_milestone_edgeDblclickSelectsOnly`；`SpeechBubbleInteraction.dom#interaction_predecessor_edgeDblclickSelectsOnly`；`SpeechBubbleInteraction.dom#interaction_connection_edgeDblclickSelectsOnly` |
| EDIT-24-EDIT-PRESS-OUTSIDE | `SpeechBubbleEditPress.dom#editPress_sidebar_edgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_edgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_edgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_edgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_edgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_topEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_topEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_topEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_topEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_topEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_bottomEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_bottomEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_bottomEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_bottomEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_bottomEdgePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_cornerPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_cornerPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_cornerPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_cornerPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_cornerPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_shellPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_shellPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_shellPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_shellPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_shellPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_tailPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_tailPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_tailPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_tailPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_tailPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_otherBubblePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_otherBubblePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_otherBubblePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_otherBubblePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_otherBubblePressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_otherBubbleTextPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_otherBubbleTextPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_otherBubbleTextPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_otherBubbleTextPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_otherBubbleTextPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_otherRowPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_otherRowPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_otherRowPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_otherRowPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_otherRowPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_sidebar_emptyPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_bar_emptyPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_milestone_emptyPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_predecessor_emptyPressCommitsAndKeepsSelection`；`SpeechBubbleEditPress.dom#editPress_connection_emptyPressCommitsAndKeepsSelection` |
| EDIT-24-EDIT-HIDE-HANDLE | `ChartBarBubbles.chrome#chartBarBubble_editHidesHandleAndDoesNotMoveFocus`；`SidebarBubbles.chrome#speechBubbleChrome_hidesRetargetHandleWhileEditingText` |
| EDIT-24-EDIT-EMPTY-NO-SAVE | `SpeechBubbleEditPress.dom#editPress_sidebar_blankTextNotSaved`；`SpeechBubbleEditPress.dom#editPress_bar_blankTextNotSaved`；`SpeechBubbleEditPress.dom#editPress_milestone_blankTextNotSaved`；`SpeechBubbleEditPress.dom#editPress_predecessor_blankTextNotSaved`；`SpeechBubbleEditPress.dom#editPress_connection_blankTextNotSaved` |
| EDIT-24-MOVE-BODY-3PX | `ChartBarBubbles.chrome#chartBarAndSidebar_movePast3pxUnchanged`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_sidebar_selectedBodyDragAt3pxMoves`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_bar_selectedBodyDragAt3pxMoves`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_milestone_selectedBodyDragAt3pxMoves`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_predecessor_selectedBodyDragAt3pxMoves`；`SpeechBubbleHostConsolidate.dom#hostConsolidate_connection_selectedBodyDragAt3pxMoves`；`SpeechBubbleInteraction.dom#interaction_sidebar_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_bar_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_milestone_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_predecessor_pointerDownMove`；`SpeechBubbleInteraction.dom#interaction_connection_pointerDownMove` |
| EDIT-24-RESIZE-WIDTH-EDGE | `ChartBarBubbles.chrome#chartBarBubble_selectedRightEdgeDragWidensWidth`；`ChartBarBubbles.chrome#chartBarBubble_selectedLeftEdgeDragKeepsRightEdge`；`ChartBarBubbles.chrome#chartBarBubble_selectedTopRightCornerIgnoresVertical`；`ChartBarBubbles.chrome#chartBarBubble_selectedBottomRightCornerIgnoresVertical`；`ChartBarBubbles.chrome#chartBarBubble_selectedTopLeftCornerIgnoresVertical`；`ChartBarBubbles.chrome#chartBarBubble_selectedBottomLeftCornerIgnoresVertical`；`ChartBarBubbles.chrome#chartBarBubble_selectedLeftEdgeDragStopsAtWidth72`；`SpeechBubbleInteraction.dom#interaction_sidebar_pointerDownResize`；`SpeechBubbleInteraction.dom#interaction_bar_pointerDownResize`；`SpeechBubbleInteraction.dom#interaction_milestone_pointerDownResize`；`SpeechBubbleInteraction.dom#interaction_predecessor_pointerDownResize`；`SpeechBubbleInteraction.dom#interaction_connection_pointerDownResize` |
| EDIT-24-MOVE-UNDO-EXPLAIN | `ChartBarBubbles.chrome#chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth` |
| EDIT-24-DRAG-ESC-REVERT | `ChartBarBubbles.chrome#chartBarBubble_escapeDuringMoveRestoresDxDyAndSelection`；`ChartBarBubbles.chrome#chartBarBubble_escapeDuringRetargetRestoresTarget`；`ChartBarBubbles.chrome#chartBarBubble_escapeDuringWidthResizeRestoresWidth` |
| EDIT-24-DRAG-BLOCK-OTHERS | `ChartBarBubbles.chrome#chartBarBubble_dragBlocksOtherBubbleHoverAndPress`；`Sidebar.bubbles.dom#sidebarBubble_dragBlocksOtherBubbleHoverAndPress` |
| EDIT-24-RET-HANDLE-PREVIEW | `ChartBarBubbles.chrome#chartBarChrome_retargetPreview_followsPointerAtClient4` |
| EDIT-24-RET-ROW-EAST | `SidebarBubbles.chrome#speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` |
| EDIT-24-RET-BUBBLE-TARGET | `SidebarBubbles.chrome#speechBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf` |
| EDIT-24-RET-CHART-TARGETS | `ChartBarBubbles.chrome#chartBarChrome_childRetargetDrag_showsFourBarCandidates`；`ChartBarBubbles.chrome#chartBarRetarget_dropOnRowEastMidpointCommitsRow`；`ChartLinkBubbles.chrome#chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow`；`ChartLinkBubbles.chrome#chartConnectionRetarget_dropOnRowEastMidpointCommitsRow`；`ChartMilestoneBubbles.chrome#chartMilestoneRetarget_rowCandidateAddsBodyOffset` |
| EDIT-24-RET-MISS | `ChartBarBubbles.chrome#chartBarRetarget_showsRowCandidateAndMissKeepsExplanation`；`chartBubbleRetarget.test.ts#chartRetargetCommit_sidebarRowGone_returnsNull` |
| EDIT-24-RET-HIDDEN-ROW | — |
| EDIT-24-RET-BROKEN-PRED | — |
| EDIT-24-RET-PNG-OMIT | `ChartBarBubbles.chrome#chartBarChrome_pngIncludesBoxExcludesHandle`；`SidebarBubbles.chrome#speechBubbleChrome_retargetChromeOmittedFromMcpPng`；`SidebarBubbles.chrome#speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag` |
| EDIT-24-MENU-STYLE | `speechBubbleContextMenu.test.ts#speechBubbleMenu_offersFillAndTextColorInputs`；`speechBubbleContextMenu.test.ts#speechBubbleMenu_hidesBoldAndSizeWhileTextEditing` |
| EDIT-24-MENU-TOGGLE-NO-SELECT | `SidebarBubbles.chrome#speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting`；`speechBubbleContextMenu.test.ts#speechBubbleContextMenuDecision_collapseToggleDoesNotSelect` |
| EDIT-24-MENU-LINK-MODE | `SpeechBubbleInteraction.dom#interaction_sidebar_linkModeClickDoesNothing`；`SpeechBubbleInteraction.dom#interaction_bar_linkModeClickDoesNothing`；`SpeechBubbleInteraction.dom#interaction_milestone_linkModeClickDoesNothing`；`SpeechBubbleInteraction.dom#interaction_predecessor_linkModeClickDoesNothing`；`SpeechBubbleInteraction.dom#interaction_connection_linkModeClickDoesNothing` |
| EDIT-24-STYLE-CHROME | `SidebarBubbles.chrome#speechBubbleChrome_appliesFillAndTextColor`；`SidebarBubbles.chrome#speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize` |
| EDIT-24-DEL-WITH-DESCENDANTS | `Sidebar.bubbles.dom#deleteBubble_withChildren_removesDescendantsWithoutDialog`；`Sidebar.bubbles.dom#deleteBubble_withChildren_undoRestoresAllInOneStep` |
| EDIT-24-CHILD-HIDE-WITH-PARENT | `SidebarBubbles.chrome#speechBubbleChrome_childHiddenWhenParentCollapsed`；`SidebarBubbles.chrome#speechBubbleChrome_childHiddenWhenBubblesHidden`；`SidebarBubbles.chrome#speechBubbleChrome_childHiddenWhenParentRowFilteredOut` |
| EDIT-24-CHILD-FOLLOW-LIVE | — |
| EDIT-24-LEADER-LINE | `ChartBarBubbles.chrome#chartBarBubble_unselectedTailHitStrokeIsDrawnWidth`；`ChartBarBubbles.chrome#chartBarBubble_unselectedTailReleaseSelects` |
| EDIT-24-Z-ORDER | — |
| VIEW-02-BAR-BUBBLE-FOLLOW | `ChartBarBubbles.chrome#chartBarChrome_hiddenWhenTaskRowCollapsed`；`ChartBarBubbles.chrome#chartBarChrome_scrollXShiftsBoxLeftWithBar` |
| VIEW-04-MS-BUBBLE-FOLLOW | `ChartMilestoneBubbles.chrome#chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond`；`chartMilestoneBubbleLayout.test.ts#layoutChartMilestoneBubblePaint_returnsNullWhenMilestoneNotInBand` |
| VIEW-08-PRED-BUBBLE-FOLLOW | `ChartLinkBubbles.chrome#chartPredecessorChrome_hiddenWhenEndpointRowCollapsed`；`ChartLinkBubbles.chrome#chartPredecessorChrome_scrollXShiftsBoxLeftWithLink` |
| VIEW-15-CONN-BUBBLE-FOLLOW | `ChartLinkBubbles.chrome#chartConnectionChrome_hiddenWhenEndpointRowCollapsed`；`ChartLinkBubbles.chrome#chartConnectionChrome_scrollXShiftsBoxLeftWithArc` |
| VIEW-02-BAR-RETARGET-SPEC | `ChartBarBubbles.chrome#chartBarChrome_childRetargetDrag_showsFourBarCandidates`；`ChartBarBubbles.chrome#chartBarRetarget_dropOnRowEastMidpointCommitsRow`；`ChartLinkBubbles.chrome#chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow`；`ChartLinkBubbles.chrome#chartConnectionRetarget_dropOnRowEastMidpointCommitsRow`；`ChartMilestoneBubbles.chrome#chartMilestoneRetarget_rowCandidateAddsBodyOffset` |
| VIEW-16-COLLAPSE-OVERRIDE | `SpeechBubbleInteraction.dom#sidebarBubbleMenu_collapseItemClearsExplanation`；`hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet`；`hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet`；`hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts#keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet`；`hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts#withoutExplanation_togglePersonCollapsedSetOnly` |
| VIEW-16-OVERLAY-BUBBLE-MARK | `model/explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_bubbleMarkUsesDomFrameNotBodyHole`；`model/explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_bubbleMarkMatchesLayoutSidebarBubblePaint_atScale2`；`model/explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_bubbleMarkUsesCollapsedMarkerBox` |
| VIEW-16-STYLE-DURING-EXPLAIN | `SidebarBubbles.chrome#speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation` |
| SET-01-BORDER-BOX-LEADER | `ChartBarBubbles.chrome#TC-SET-11c: bar bubble thick border matches the tail and the default stays 1px and 1.5`；`ChartLinkBubbles.chrome#TC-SET-11e: connection bubble thick border matches the tail and the default stays 1px and 1.5`；`ChartLinkBubbles.chrome#TC-SET-11f: predecessor bubble thick border matches the tail and the default stays 1px and 1.5`；`ChartMilestoneBubbles.chrome#TC-SET-11d: milestone bubble thick border matches the tail and the default stays 1px and 1.5`；`Sidebar.bubbles.dom#TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5` |
| SET-01-BORDER-NO-EXTRA | — |
| SET-01-BORDER-CONTRAST | `SpeechBubbleBorderContrast.dom#speechBubbleBorderContrast_darkBorderAndTailMeetContrastAtFivePlaces`；`SpeechBubbleBorderContrast.dom#speechBubbleBorderContrast_darkCollapsedSelectedEditingAndFillKeepStrokeAtFivePlaces`；`SpeechBubbleBorderContrast.dom#speechBubbleBorderContrast_lightBorderAndTailUnchangedAtFivePlaces` |
| EXPORT-01-DRAW-VISIBLE | `model/exportExcel.test.ts#buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces`；`model/exportHtml.test.ts#buildScheduleHtml_drawsBubbleTextFillAndLeader`；`model/exportHtml.test.ts#buildScheduleSvg_drawsTheSameBubble` |
| EXPORT-01-HIDDEN-OMIT | `speechBubbleVisibility.test.ts#speechBubblesForExport_returnsEmptyWhenHidden`；`model/exportExcel.test.ts#buildExcelExportPayload_omitsSpeechBubblesWhenHidden`；`model/exportHtml.test.ts#buildScheduleHtml_omitsSpeechBubblesWhenHidden`；`model/exportHtml.test.ts#buildScheduleSvg_omitsSpeechBubblesWhenHidden` |
| EXPORT-01-COLLAPSED-PLUS | `model/exportHtml.test.ts#buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader` |
| EXPORT-01-NO-CHROME | `model/exportHtml.test.ts#buildScheduleHtml_chartMilestoneOmitsHiddenChildAndHandle`；`model/exportHtml.test.ts#buildScheduleHtml_chartBarOmitsHiddenChildAndHandle`；`model/exportHtml.test.ts#buildScheduleHtml_chartPredecessorOmitsHiddenChildAndHandle`；`model/exportHtml.test.ts#buildScheduleHtml_chartConnectionOmitsHiddenChildAndHandle` |
| EXPORT-01-EXCEL-DARK-BORDER | `model/exportExcel.test.ts#buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder` |
| EXPORT-01-EXCEL-CLIP | `model/exportExcel.test.ts#buildExcelExportPayload_exportsBubbleWithNegativeDy`；`model/exportExcel.test.ts#buildExcelExportPayload_leftClippedBubblesKeepNegativeXAtFivePlaces` |
| EXPORT-01-TEXT-ALIGN-OMIT | `model/exportHtml.test.ts#exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged` |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| EDIT-24-RET-HIDDEN-ROW | 回帰ピンへ移した。 |
| EDIT-24-RET-BROKEN-PRED | 回帰ピンへ移した。 |
| EDIT-24-CHILD-FOLLOW-LIVE | feature-tests に親のライブ位置へ子吹き出しが追従することを断言する試験が無い。 |
| EDIT-24-Z-ORDER | 重なり順と VIEW-16 との前後を画面で固定する試験が feature-tests に無い。 |
| SET-01-BORDER-NO-EXTRA | 回帰ピンへ移した。 |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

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

合計 36 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。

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
