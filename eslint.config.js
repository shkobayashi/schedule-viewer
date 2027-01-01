import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import speechBubble from "./scripts/eslint-rules/speech-bubble/index.js";
import chartSpace from "./scripts/eslint-rules/chart-space/index.js";

/** 機能外から import してよい speech-bubble モジュール（拡張子なし・パスは features/speech-bubble/ 以降） */
const speechBubblePublicImportPath =
  "(?:model/bubbles|model/bubbleLayout|model/bubbleLinkTarget|model/bubbleSnapAnchor|model/bubbleScheduleDiff|model/baselineDiffsBubbles|model/chartBarBubbleLayout|model/chartMilestoneBubbleLayout|model/chartLinkBubbleLayout|model/chartBubbleRetarget|model/exportSpeechBubble|model/speechBubbleSelection|model/speechBubbleVisibility|components/SidebarBubbles|components/ChartBarBubbles|components/ChartMilestoneBubbles|components/ChartLinkBubbles|components/SidebarChartBarRetargetOverlay|components/SpeechBubblePointerTraceSettings|hooks/useSpeechBubblePointerTrace|hooks/useSpeechBubbleDragInteractionLock|hooks/useSpeechBubbleEditRequests|hooks/useSpeechBubbleMutations|operations/speechBubbleAddMenu|operations/speechBubbleContextMenu|test/expectExpandedBubbleBorderWidths)";

/** 機能外から import してよい milestone モジュール（拡張子なし・パスは features/milestone/ 以降） */
const milestonePublicImportPath =
  "(?:model/milestones|model/milestoneBandLayout|model/milestoneBandY|model/milestoneField|model/milestoneHoverLabel|model/milestoneDateChip|model/excelMilestone|model/timelineBodyGuideMilestones|model/timelineRightPadding|components/MilestoneBand|components/MilestoneHoverOverlay|components/MilestoneDateChipOverlay|components/MilestoneAddDialog|components/MilestoneEditDialog|components/DeleteMilestoneDialog|components/MilestoneField|hooks/useTimelineMilestoneHover|hooks/useMilestoneEditDialogs|hooks/useMilestoneMutations|operations/milestoneContextMenu)";

/** 他機能から import してよい speech-bubble の公開 model のみ */
const speechBubblePublicModelImportPath =
  "(?:model/bubbles|model/bubbleLayout|model/bubbleLinkTarget|model/bubbleSnapAnchor|model/bubbleScheduleDiff|model/baselineDiffsBubbles|model/chartBarBubbleLayout|model/chartMilestoneBubbleLayout|model/chartLinkBubbleLayout|model/chartBubbleRetarget|model/exportSpeechBubble|model/speechBubbleSelection|model/speechBubbleVisibility)";

/** 他機能から import してよい milestone の公開 model のみ */
const milestonePublicModelImportPath =
  "(?:model/milestones|model/milestoneBandLayout|model/milestoneBandY|model/milestoneField|model/milestoneHoverLabel|model/milestoneDateChip|model/excelMilestone|model/timelineBodyGuideMilestones|model/timelineRightPadding)";

/** 機能外から import してよい row モジュール（拡張子なし・パスは features/row/ 以降） */
const rowPublicImportPath =
  "(?:model/rows|model/stickyRows|model/taskOrder|model/groupOrder|model/categoryOrder|model/outlineTaskOrder|model/reorderDragBlock|model/visibleRow|components/TimelineStickyParentRows|hooks/useStickyRowLayout|hooks/useSidebarRowReorder|hooks/useRowReorderPreview|hooks/useScheduleRowReorder)";

/** 他機能から import してよい row の公開 model のみ */
const rowPublicModelImportPath =
  "(?:model/rows|model/stickyRows|model/taskOrder|model/groupOrder|model/categoryOrder|model/outlineTaskOrder|model/reorderDragBlock|model/visibleRow)";

/** 機能外から import してよい bar モジュール（拡張子なし・パスは features/bar/ 以降） */
const barPublicImportPath =
  "(?:model/chartHitTest|model/chartTextMetrics|model/timelineLiveAnchors|model/hatch|model/dragDates|model/timelineDragCommit|model/timelineDragDatePreviews|model/timelineDragDateChipMetrics|model/timelineVisibleBarObstacles|model/excelBar|model/taskBarLayout|hooks/useTimelineDragDates|components/TimelineTaskBar|components/TimelineResizeHandles|components/TimelineDragDateLabels|components/timelineBarResizeHit)";

/** 他機能から import してよい bar の公開 model のみ */
const barPublicModelImportPath =
  "(?:model/chartHitTest|model/chartTextMetrics|model/timelineLiveAnchors|model/hatch|model/dragDates|model/timelineDragCommit|model/timelineDragDatePreviews|model/timelineDragDateChipMetrics|model/timelineVisibleBarObstacles|model/excelBar|model/taskBarLayout)";

/** 機能外から features/<feature>/ へ import するときの no-restricted-imports パターン */
function featureExternalImportPattern(featureSlug, publicImportPath, message) {
  return {
    regex: `features/${featureSlug}/(?!(?:${publicImportPath})(?:\\.tsx?)?$).+`,
    message,
  };
}

/**
 * クロス機能 import の no-restricted-imports パターン。
 * 相対 `../../<feature>/...` と `features/<feature>/...` のどちらもパスセグメント `<feature>/` で検出する。
 */
function featureCrossFeatureImportPattern(
  featureSlug,
  publicModelImportPath,
  message,
) {
  return {
    regex: `(?:^|/)(?:features/)?${featureSlug}/(?!(?:${publicModelImportPath})(?:\\.tsx?)?$).+`,
    message,
  };
}

/**
 * commands の組み立てが他機能から読んでよい範囲。
 * 相対 `../../<feature>/...` にも効く。公開 model と公開 operations だけ。
 */
function commandsAssemblyCrossFeatureImportPattern(
  featureSlug,
  publicModelImportPath,
  publicOperationsImportPath,
  message,
) {
  const modelAlternatives = publicModelImportPath
    .replace(/^\(\?:/, "")
    .replace(/\)$/, "");
  return featureCrossFeatureImportPattern(
    featureSlug,
    `(?:${modelAlternatives}|${publicOperationsImportPath})`,
    message,
  );
}

const speechBubbleExternalImportPattern = featureExternalImportPattern(
  "speech-bubble",
  speechBubblePublicImportPath,
  "features/speech-bubble の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const milestoneExternalImportPattern = featureExternalImportPattern(
  "milestone",
  milestonePublicImportPath,
  "features/milestone の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const milestoneCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "milestone",
  milestonePublicModelImportPath,
  "他機能から milestone/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const speechBubbleCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "speech-bubble",
  speechBubblePublicModelImportPath,
  "他機能から speech-bubble/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const rowExternalImportPattern = featureExternalImportPattern(
  "row",
  rowPublicImportPath,
  "features/row の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const rowCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "row",
  rowPublicModelImportPath,
  "他機能から row/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const barExternalImportPattern = featureExternalImportPattern(
  "bar",
  barPublicImportPath,
  "features/bar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const barCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "bar",
  barPublicModelImportPath,
  "他機能から bar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい sidebar モジュール（拡張子なし・パスは features/sidebar/ 以降） */
const sidebarPublicImportPath = "(?:model/hierarchyGuide|components/Sidebar)";

/** 他機能から import してよい sidebar の公開 model のみ */
const sidebarPublicModelImportPath = "(?:model/hierarchyGuide)";

const sidebarExternalImportPattern = featureExternalImportPattern(
  "sidebar",
  sidebarPublicImportPath,
  "features/sidebar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const sidebarCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "sidebar",
  sidebarPublicModelImportPath,
  "他機能から sidebar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい summary-bar モジュール（拡張子なし・パスは features/summary-bar/ 以降） */
const summaryBarPublicImportPath =
  "(?:model/summary|model/excelSummaryBar|model/htmlSummaryBar|components/TimelineSummaryBar)";

/** 他機能から import してよい summary-bar の公開 model のみ */
const summaryBarPublicModelImportPath =
  "(?:model/summary|model/excelSummaryBar|model/htmlSummaryBar)";

const summaryBarExternalImportPattern = featureExternalImportPattern(
  "summary-bar",
  summaryBarPublicImportPath,
  "features/summary-bar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const summaryBarCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "summary-bar",
  summaryBarPublicModelImportPath,
  "他機能から summary-bar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい lightning-line モジュール（拡張子なし・パスは features/lightning-line/ 以降） */
const lightningLinePublicImportPath =
  "(?:model/lightningDate|model/lightningPolyline|model/excelLightning|model/htmlLightning|components/TimelineLightningLine)";

/** 他機能から import してよい lightning-line の公開 model のみ */
const lightningLinePublicModelImportPath =
  "(?:model/lightningDate|model/lightningPolyline|model/excelLightning|model/htmlLightning)";

const lightningLineExternalImportPattern = featureExternalImportPattern(
  "lightning-line",
  lightningLinePublicImportPath,
  "features/lightning-line の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const lightningLineCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "lightning-line",
  lightningLinePublicModelImportPath,
  "他機能から lightning-line/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい dependency-line モジュール（拡張子なし・パスは features/dependency-line/ 以降） */
const dependencyLinePublicImportPath =
  "(?:model/connectionGraph|model/connectionArcGeometry|model/connectionArcLabelLayout|model/dependencyGraph|model/dependencyLineGeometry|model/htmlDependencyLine|model/timelineLinkPolylines|model/timelineLinkPreviewPoints|model/timelineLinkPointerClick|model/excelConnector|model/timelinePreparedConnectionArcs|model/excelConnectionCurve|model/connectionScheduleDiff|model/baselineDiffsConnections|model/chartLinkMode|components/TimelinePredecessorLinks|components/TimelineConnectionArcs|components/AddConnectionDialog|components/TaskConnectionSection|hooks/useTimelineLinkGesture|hooks/useDependencyLineMutations|operations/dependencyLineContextMenu)";

/** 他機能から import してよい dependency-line の公開 model のみ */
const dependencyLinePublicModelImportPath =
  "(?:model/connectionGraph|model/connectionArcGeometry|model/connectionArcLabelLayout|model/dependencyGraph|model/dependencyLineGeometry|model/htmlDependencyLine|model/timelineLinkPolylines|model/timelineLinkPreviewPoints|model/timelineLinkPointerClick|model/excelConnector|model/timelinePreparedConnectionArcs|model/excelConnectionCurve|model/connectionScheduleDiff|model/baselineDiffsConnections|model/chartLinkMode)";

const dependencyLineExternalImportPattern = featureExternalImportPattern(
  "dependency-line",
  dependencyLinePublicImportPath,
  "features/dependency-line の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const dependencyLineCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "dependency-line",
  dependencyLinePublicModelImportPath,
  "他機能から dependency-line/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい filter モジュール（拡張子なし・パスは features/filter/ 以降） */
const filterPublicImportPath =
  "(?:model/taskFilters|model/fieldFilters|model/fieldFiltersTypes|model/filterChips|model/scheduleFilterPersistence|model/dependencies|model/scheduleFilters|io/scheduleFilterFile|components/FilterPanel|components/ActiveFilterBar|components/assigneeFilterOption|hooks/useScheduleFilters|hooks/useScheduleLineage|hooks/useScheduleFilterPersistence)";

/** 他機能から import してよい filter の公開 model のみ */
const filterPublicModelImportPath =
  "(?:model/taskFilters|model/fieldFilters|model/fieldFiltersTypes|model/filterChips|model/scheduleFilterPersistence|model/dependencies|model/scheduleFilters)";

const filterExternalImportPattern = featureExternalImportPattern(
  "filter",
  filterPublicImportPath,
  "features/filter の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const filterCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "filter",
  filterPublicModelImportPath,
  "他機能から filter/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい diff モジュール（拡張子なし・パスは features/diff/ 以降） */
const diffPublicImportPath =
  "(?:model/scheduleDiff|model/scheduleDiffEntry|model/scheduleDiffLoad|model/baselineDiffs|model/baselineDiffsLoad|model/baselineDiffsClassification|model/baselineMerge|model/baselineMergeDeferred|model/baselineMergeReview|model/diffNavigation|model/diffStripVisibility|components/DiffStrip)";

/** 他機能から import してよい diff の公開 model のみ */
const diffPublicModelImportPath =
  "(?:model/scheduleDiff|model/scheduleDiffEntry|model/scheduleDiffLoad|model/baselineDiffs|model/baselineDiffsLoad|model/baselineDiffsClassification|model/baselineMerge|model/baselineMergeDeferred|model/baselineMergeReview|model/diffNavigation|model/diffStripVisibility)";

const diffExternalImportPattern = featureExternalImportPattern(
  "diff",
  diffPublicImportPath,
  "features/diff の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const diffCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "diff",
  diffPublicModelImportPath,
  "他機能から diff/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい export モジュール（拡張子なし・パスは features/export/ 以降） */
const exportPublicImportPath =
  "(?:model/exportHtml|model/exportExcel|model/exportView|model/exportFilename|model/excelExportColumns|model/excelTimeColumns|model/excelExportTypes|io/scheduleExportFile|io/excelExportColumnsStore|components/ExportFormatDialog)";

/** 他機能から import してよい export の公開 model のみ */
const exportPublicModelImportPath =
  "(?:model/exportHtml|model/exportExcel|model/exportView|model/exportFilename|model/excelExportColumns|model/excelTimeColumns|model/excelExportTypes)";

const exportExternalImportPattern = featureExternalImportPattern(
  "export",
  exportPublicImportPath,
  "features/export の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const exportCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "export",
  exportPublicModelImportPath,
  "他機能から export/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい explain モジュール（拡張子なし・パスは features/explain/ 以降） */
const explainPublicImportPath =
  "(?:model/explainOverlay|model/explainView|model/explainOverlayLayout|model/explainOverlayPatterns|model/explainOverlayTrialVisible|model/explanationMarkColor|model/explanationKonvaCapture|model/timelineExplainLiveAnchorsRef|model/timelineExplanationBandProps|model/timelineExplanationTrialIds|hooks/useScheduleExplain|hooks/useTimelineExplanationLayers|components/ExplanationKonvaVeil|components/TimelineExplanationBalloons|components/TimelineBodyExplanationLayers|components/TimelineMilestoneExplanationBalloons)";

/** 他機能から import してよい explain の公開 model のみ */
const explainPublicModelImportPath =
  "(?:model/explainOverlay|model/explainView|model/explainOverlayLayout|model/explainOverlayPatterns|model/explainOverlayTrialVisible|model/explanationMarkColor|model/explanationKonvaCapture|model/timelineExplainLiveAnchorsRef|model/timelineExplanationBandProps|model/timelineExplanationTrialIds)";

const explainExternalImportPattern = featureExternalImportPattern(
  "explain",
  explainPublicImportPath,
  "features/explain の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const explainCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "explain",
  explainPublicModelImportPath,
  "他機能から explain/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい mcp モジュール（拡張子なし・パスは features/mcp/ 以降） */
const mcpPublicImportPath =
  "(?:model/screenContext|model/mcpVisible|model/mcpScreenBridgeSnap|model/captureMainForMcp|model/mcpEditPlan|model/mcpSetView|model/replaceSchedule|model/mcpOperationGate|model/mcpCalendarAction|model/mcpCatalogAction|model/mcpActionExecutor|model/jsonSkillToolSelection|model/mcpToolNames|model/mcpInProgressInvalidation|hooks/useMcpScreenBridge|hooks/useMcpActionExecutor|io/mcpRegistration|io/readScreenSkill|io/jsonSkills|io/mcpOpenNewWindowDiagnostic)";

/** 他機能から import してよい mcp の公開 model のみ */
const mcpPublicModelImportPath =
  "(?:model/screenContext|model/mcpVisible|model/mcpScreenBridgeSnap|model/captureMainForMcp|model/mcpEditPlan|model/mcpSetView|model/replaceSchedule|model/mcpOperationGate|model/mcpCalendarAction|model/mcpCatalogAction|model/mcpActionExecutor|model/jsonSkillToolSelection|model/mcpToolNames|model/mcpInProgressInvalidation)";

const mcpExternalImportPattern = featureExternalImportPattern(
  "mcp",
  mcpPublicImportPath,
  "features/mcp の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const mcpCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "mcp",
  mcpPublicModelImportPath,
  "他機能から mcp/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい task-edit モジュール（拡張子なし・パスは features/task-edit/ 以降） */
const taskEditPublicImportPath =
  "(?:model/bulkTaskEdit|model/scheduleTitleEdit|model/taskRelationLabel|model/taskSelection|model/tasks|hooks/useTaskEditCommit|hooks/useTaskEditDialogs|hooks/useTaskEditMutations|components/AssigneeListField|components/ColorOptions|components/ColorSelectField|components/DeleteTaskDialog|components/ScheduleToolbarTitle|components/TaskAddDialog|components/TaskNoteDialog|operations/taskContextMenu)";

/** 他機能から import してよい task-edit の公開 model のみ */
const taskEditPublicModelImportPath =
  "(?:model/bulkTaskEdit|model/scheduleTitleEdit|model/taskRelationLabel|model/taskSelection|model/tasks)";

/** 機能外から import してよい hierarchy-edit モジュール（拡張子なし・パスは features/hierarchy-edit/ 以降） */
const hierarchyEditPublicImportPath =
  "(?:model/hierarchyLevelEdit|model/hierarchyRowKind|model/outlineCrud|model/outlineTasks|hooks/useHierarchyEditDialogs|hooks/useHierarchyEditMutations|components/DeleteHierarchyDialog|components/HierarchyLevelsDialog|components/HierarchyNameDialog|components/OutlineHeadingAddDialog|operations/hierarchyContextMenu)";

/** 他機能から import してよい hierarchy-edit の公開 model のみ */
const hierarchyEditPublicModelImportPath =
  "(?:model/hierarchyLevelEdit|model/hierarchyRowKind|model/outlineCrud|model/outlineTasks)";

/** 機能外から import してよい catalogs モジュール（拡張子なし・パスは features/catalogs/ 以降） */
const catalogsPublicImportPath =
  "(?:model/assigneeDisplay|model/calendarCatalogId|model/calendarEdit|model/catalogEditorCopy|model/catalogMismatch|model/catalogSelectionCleared|model/chartCatalogDisplay|model/colorEdit|model/fieldDefinitionEdit|model/fieldExtensionCatalogText|model/fieldExtensionEdit|model/memberEdit|model/settingsCalendarSectionCopy|model/settingsCatalogSectionCopy|model/statusDisplay|model/statusEdit|model/stripUtf8Bom|io/calendarAppData|io/catalogAppDataLoader|io/colorAppData|io/fieldExtensionAppData|io/memberAppData|io/statusAppData|hooks/useAppCalendar|hooks/useColorCatalog|hooks/useColorCatalogEditorOverlay|hooks/useFieldExtensionCatalog|hooks/useFieldExtensionEditorOverlay|hooks/useMemberCatalog|hooks/useMemberCatalogEditorOverlay|hooks/useStatusCatalog|hooks/useStatusCatalogEditorOverlay|components/ColorCatalogEditorOverlay|components/ColorCatalogEditorPanel|components/FieldExtensionEditorOverlay|components/MemberCatalogEditorOverlay|components/MemberCatalogEditorPanel|components/StatusCatalogEditorOverlay|components/StatusCatalogEditorPanel|components/SettingsCatalogSection|components/SettingsMembersSection|components/SettingsColorsSection|components/SettingsStatusesSection|components/SettingsCalendarSection)";

/** 他機能から import してよい catalogs の公開 model のみ */
const catalogsPublicModelImportPath =
  "(?:model/assigneeDisplay|model/calendarCatalogId|model/calendarEdit|model/catalogEditorCopy|model/catalogMismatch|model/catalogSelectionCleared|model/chartCatalogDisplay|model/colorEdit|model/fieldDefinitionEdit|model/fieldExtensionCatalogText|model/fieldExtensionEdit|model/memberEdit|model/settingsCalendarSectionCopy|model/settingsCatalogSectionCopy|model/statusDisplay|model/statusEdit|model/stripUtf8Bom)";

/** 機能外から import してよい settings モジュール（拡張子なし・パスは features/settings/ 以降） */
const settingsPublicImportPath =
  "(?:model/colorScheme|model/fileBoundViewCarryOver|model/sharedSettingsRevision|model/sidebarWidth|model/uiScale|model/viewPreferences|model/layoutSizes|hooks/useSharedSettingsRevision|io/sharedSettingsRevision|io/sidebarWidth|io/uiScale|io/viewPreferences|io/tauriRuntime)";

/** 他機能から import してよい settings の公開 model のみ */
const settingsPublicModelImportPath =
  "(?:model/colorScheme|model/fileBoundViewCarryOver|model/sharedSettingsRevision|model/sidebarWidth|model/uiScale|model/viewPreferences|model/layoutSizes)";

/** 機能外から import してよい app-update モジュール（拡張子なし・パスは features/app-update/ 以降） */
const appUpdatePublicImportPath =
  "(?:model/autoUpdate|model/releaseVersion|model/releaseNotes|model/betaRelease|model/appUpdateUi|hooks/useAppAutoUpdate|io/applicationUpdate|io/appVersion|io/openExternalUrl|io/storeDistribution)";

/** 他機能から import してよい app-update の公開 model のみ */
const appUpdatePublicModelImportPath =
  "(?:model/autoUpdate|model/releaseVersion|model/releaseNotes|model/betaRelease|model/appUpdateUi)";

/** 機能外から import してよい onboarding モジュール（拡張子なし・パスは features/onboarding/ 以降） */
const onboardingPublicImportPath =
  "(?:model/firstRunGuidance|model/firstRunLlmSteps|model/guideContent|hooks/useDesktopFirstRunSession|components/FirstRunHintCard|components/GuideDialog|components/ShortcutsDialog)";

/** 他機能から import してよい onboarding の公開 model のみ */
const onboardingPublicModelImportPath =
  "(?:model/firstRunGuidance|model/firstRunLlmSteps|model/guideContent)";

const taskEditExternalImportPattern = featureExternalImportPattern("task-edit", taskEditPublicImportPath, "features/task-edit の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const taskEditCrossFeatureImportPattern = featureCrossFeatureImportPattern("task-edit", taskEditPublicModelImportPath, "他機能から task-edit/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const hierarchyEditExternalImportPattern = featureExternalImportPattern("hierarchy-edit", hierarchyEditPublicImportPath, "features/hierarchy-edit の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const hierarchyEditCrossFeatureImportPattern = featureCrossFeatureImportPattern("hierarchy-edit", hierarchyEditPublicModelImportPath, "他機能から hierarchy-edit/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const catalogsExternalImportPattern = featureExternalImportPattern("catalogs", catalogsPublicImportPath, "features/catalogs の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const catalogsCrossFeatureImportPattern = featureCrossFeatureImportPattern("catalogs", catalogsPublicModelImportPath, "他機能から catalogs/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const settingsExternalImportPattern = featureExternalImportPattern("settings", settingsPublicImportPath, "features/settings の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const settingsCrossFeatureImportPattern = featureCrossFeatureImportPattern("settings", settingsPublicModelImportPath, "他機能から settings/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const appUpdateExternalImportPattern = featureExternalImportPattern("app-update", appUpdatePublicImportPath, "features/app-update の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const appUpdateCrossFeatureImportPattern = featureCrossFeatureImportPattern("app-update", appUpdatePublicModelImportPath, "他機能から app-update/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const onboardingExternalImportPattern = featureExternalImportPattern("onboarding", onboardingPublicImportPath, "features/onboarding の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const onboardingCrossFeatureImportPattern = featureCrossFeatureImportPattern("onboarding", onboardingPublicModelImportPath, "他機能から onboarding/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");

/** 組み立て側が読む 4a 機能の公開モジュール制限 */
const stage4aExternalImportPatterns = [
  taskEditExternalImportPattern,
  hierarchyEditExternalImportPattern,
  catalogsExternalImportPattern,
  settingsExternalImportPattern,
  appUpdateExternalImportPattern,
  onboardingExternalImportPattern,
];

/** 他機能が読む 4a 機能の公開 model 制限 */
const stage4aCrossFeatureImportPatterns = [
  taskEditCrossFeatureImportPattern,
  hierarchyEditCrossFeatureImportPattern,
  catalogsCrossFeatureImportPattern,
  settingsCrossFeatureImportPattern,
  appUpdateCrossFeatureImportPattern,
  onboardingCrossFeatureImportPattern,
];

/** 段階 3 までに載せた機能のクロス制限。4a 機能ブロックが相手の公開 model だけを読むために使う */
const priorCrossFeatureImportPatterns = [
  speechBubbleCrossFeatureImportPattern,
  milestoneCrossFeatureImportPattern,
  rowCrossFeatureImportPattern,
  barCrossFeatureImportPattern,
  sidebarCrossFeatureImportPattern,
  summaryBarCrossFeatureImportPattern,
  lightningLineCrossFeatureImportPattern,
  dependencyLineCrossFeatureImportPattern,
  filterCrossFeatureImportPattern,
  diffCrossFeatureImportPattern,
  exportCrossFeatureImportPattern,
  explainCrossFeatureImportPattern,
  mcpCrossFeatureImportPattern,
];

function stage4aCrossFeatureImportPatternsExcept(featureSlug) {
  return stage4aCrossFeatureImportPatterns.filter(
    (pattern) => !pattern.regex.includes(`${featureSlug}/`),
  );
}

/** 機能外から import してよい schedule-file モジュール（拡張子なし・パスは features/schedule-file/ 以降） */
const scheduleFilePublicImportPath =
  "(?:model/browserFileBridge|model/constants|model/droppedScheduleExternalDispatch|model/droppedScheduleMessages|model/droppedScheduleOpenGate|model/droppedScheduleOpenRoute|model/droppedSchedulePaths|model/hashTextSha256|model/parseScheduleText|model/recentFiles|model/recentFilesMenu|model/scheduleExternalReload|model/scheduleFileErrors|model/scheduleFileLimits|model/scheduleFileName|model/schedulePathKey|model/scheduleRecovery|model/serializeScheduleDocument|model/validateSchedule|io/browserFileDropGuard|io/recentFilesAppData|io/scheduleFileIo|hooks/applyOpenedFileOptions|hooks/pollGate|hooks/recoveryApply|hooks/saveFlight|hooks/scheduleOpenDiscardScope|hooks/scheduleWindowCloseIntent|hooks/useRecentFiles|hooks/useScheduleDropOpen|hooks/useScheduleExternalReload|hooks/useScheduleRecoveryDraft|hooks/useScheduleSave|hooks/useScheduleStartupRecovery|hooks/useWindowUiPersistence|components/DiscardChangesDialog|components/ExternalChangeDialog|components/ExternalReloadDialog|components/JsonDialog|components/MissingScheduleFileDialog|components/RecoveryConflictDialog|components/RecoveryInvalidDialog|components/ScheduleErrorDialog)";

/** 他機能から import してよい schedule-file の公開 model のみ */
const scheduleFilePublicModelImportPath =
  "(?:model/browserFileBridge|model/constants|model/droppedScheduleExternalDispatch|model/droppedScheduleMessages|model/droppedScheduleOpenGate|model/droppedScheduleOpenRoute|model/droppedSchedulePaths|model/hashTextSha256|model/parseScheduleText|model/recentFiles|model/recentFilesMenu|model/scheduleExternalReload|model/scheduleFileErrors|model/scheduleFileLimits|model/scheduleFileName|model/schedulePathKey|model/scheduleRecovery|model/serializeScheduleDocument|model/validateSchedule)";

/** 機能外から import してよい window モジュール（拡張子なし・パスは features/window/ 以降） */
const windowPublicImportPath =
  "(?:model/windowCloseCoordination|model/windowDisplayDesktopBridge|model/windowDisplayState|model/windowDisplayTypes|model/windowSessionTypes|model/windowTitle|model/windowUiStateApply|model/windowUiStateTypes|hooks/useWindowDisplayPersistence|hooks/useWindowTitle|io/windowCloseIo|io/windowDisplayIo|io/windowSessionIo|io/windowUiStateIo)";

/** 他機能から import してよい window の公開 model のみ */
const windowPublicModelImportPath =
  "(?:model/windowCloseCoordination|model/windowDisplayDesktopBridge|model/windowDisplayState|model/windowDisplayTypes|model/windowSessionTypes|model/windowTitle|model/windowUiStateApply|model/windowUiStateTypes)";

/** 機能外から import してよい workspace モジュール（拡張子なし・パスは features/workspace/ 以降） */
const workspacePublicImportPath =
  "(?:model/workspaceBindingDisplay|model/workspaceDisplay|model/workspaceFieldExtensionExport|model/workspaceJson|model/workspacePath|model/workspaceReloadOnWindowFocus|model/workspaceSave|hooks/useWorkspaceBinding|io/collectWorkspaceSaveSlots|io/workspaceExport|io/workspaceLoad|io/workspaceSaveAppData)";

/** 他機能から import してよい workspace の公開 model のみ */
const workspacePublicModelImportPath =
  "(?:model/workspaceBindingDisplay|model/workspaceDisplay|model/workspaceFieldExtensionExport|model/workspaceJson|model/workspacePath|model/workspaceReloadOnWindowFocus|model/workspaceSave)";

const scheduleFileExternalImportPattern = featureExternalImportPattern("schedule-file", scheduleFilePublicImportPath, "features/schedule-file の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const scheduleFileCrossFeatureImportPattern = featureCrossFeatureImportPattern("schedule-file", scheduleFilePublicModelImportPath, "他機能から schedule-file/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const windowExternalImportPattern = featureExternalImportPattern("window", windowPublicImportPath, "features/window の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const windowCrossFeatureImportPattern = featureCrossFeatureImportPattern("window", windowPublicModelImportPath, "他機能から window/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");
const workspaceExternalImportPattern = featureExternalImportPattern("workspace", workspacePublicImportPath, "features/workspace の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const workspaceCrossFeatureImportPattern = featureCrossFeatureImportPattern("workspace", workspacePublicModelImportPath, "他機能から workspace/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");

/** 機能外から import してよい document モジュール（拡張子なし・パスは features/document/ 以降） */
const documentPublicImportPath =
  "(?:model/documentSnapshot|model/scheduleViewPrune|hooks/useScheduleDocumentCommit|hooks/useScheduleDocumentState|hooks/useScheduleSelection|hooks/useScheduleBubbleSelection|hooks/useScheduleTitleCommit)";

/** 他機能から import してよい document の公開 model のみ */
const documentPublicModelImportPath = "(?:model/documentSnapshot|model/scheduleViewPrune)";

const documentExternalImportPattern = featureExternalImportPattern("document", documentPublicImportPath, "features/document の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）");
const documentCrossFeatureImportPattern = featureCrossFeatureImportPattern("document", documentPublicModelImportPath, "他機能から document/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）");

/** 組み立て側が読む 4b 機能の公開モジュール制限 */
const stage4bExternalImportPatterns = [
  scheduleFileExternalImportPattern,
  windowExternalImportPattern,
  workspaceExternalImportPattern,
  documentExternalImportPattern,
];

/** 他機能が読む 4b 機能の公開 model 制限 */
const stage4bCrossFeatureImportPatterns = [
  scheduleFileCrossFeatureImportPattern,
  windowCrossFeatureImportPattern,
  workspaceCrossFeatureImportPattern,
  documentCrossFeatureImportPattern,
];

function stage4bCrossFeatureImportPatternsExcept(featureSlug) {
  return stage4bCrossFeatureImportPatterns.filter(
    (pattern) => !pattern.regex.includes(`${featureSlug}/`),
  );
}

/**
 * 5b の機能 hooks が他機能の hooks / io / components を読まない。
 * 同じ機能の相対 import（`./`）はパスに機能名が無いので対象外。
 * 組み立ての `src/hooks` と `src/components` は機能名が無いので対象外。
 */
const stage5bHookCrossLayerImportPattern = {
  regex:
    "(?:^|/)(?:features/)?(?:document|task-edit|hierarchy-edit|row|milestone|dependency-line|speech-bubble|filter|bar|sidebar|summary-bar|lightning-line|diff|export|explain|mcp|catalogs|settings|app-update|onboarding|schedule-file|window|workspace)/(?:hooks|io|components)(?:/|\\.|$)",
  message:
    "5b の機能 hooks は他機能の hooks・io・components を import しない（document の hooks を含む。例外は置かない）",
};

/**
 * commands の各層が他機能の hooks / io / components を読まない。
 * 同じ機能の相対 import（`./`）はパスに機能名が無いので対象外。
 * 組み立ての `src/hooks` と `src/components` は機能名が無いので対象外。
 * commands の組み立てが公開 operations を読む許可は、この制限とは別である。
 */
const stage5cCommandsCrossLayerImportPattern = {
  regex:
    "(?:^|/)(?:features/)?(?:document|task-edit|hierarchy-edit|row|milestone|dependency-line|speech-bubble|filter|bar|sidebar|summary-bar|lightning-line|diff|export|explain|mcp|catalogs|settings|app-update|onboarding|schedule-file|window|workspace)/(?:hooks|io|components)(?:/|\\.|$)",
  message:
    "commands の hooks・components・model・io・operations は他機能の hooks・io・components を import しない（例外は置かない）",
};



/** src/shared が src/shared 以外のアプリモジュールを import しない。パッケージは対象外 */
const sharedOutsideImportMessage =
  "src/shared は src/shared 以外を import しない（internal-spec「コードの境界」）";

/** src/shared 直下と date / design / ui、chart-space 直下。`../../` 以上で shared を出る */
const sharedOutsideImportPattern = {
  regex: "^(?:\\.\\./){2,}|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/**
 * chart-space model。`../../date` は shared 内。
 * hooks / components / operations は既存制限に任せ、同じ import を二重に出さない。
 */
const sharedChartSpaceModelOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3,}(?!(?:hooks|components|operations)(?:/|$))|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/**
 * chart-space components。`../../date` は shared 内。
 * hooks / components / operations と src/model は既存制限に任せ、同じ import を二重に出さない。
 */
const sharedChartSpaceComponentsOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3,}(?!(?:hooks|components|operations|model)(?:/|$))|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/** src/core が src/core と src/shared 以外のアプリモジュールを import しない。パッケージは対象外 */
const coreOutsideImportMessage =
  "src/core は src/core と src/shared 以外を import しない（internal-spec「コードの境界」）";

/**
 * src/core 直下。`../shared` は shared。`../core` は core。
 * `../` で core と shared を出る。
 */
const coreRootOutsideImportPattern = {
  regex:
    "^(?:\\.\\./)(?!(?:shared|core)(?:/|$))|^(?:\\.\\./){2,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/**
 * schedule / catalog / validation 直下。
 * `../../shared` は shared。`../../` で core と shared を出る。
 */
const coreOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){2}(?!shared(?:/|$))|^(?:\\.\\./){3,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/**
 * validation/generated。`../../../shared` は shared。
 * `../../../` で core と shared を出る。
 */
const coreValidationGeneratedOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3}(?!shared(?:/|$))|^(?:\\.\\./){4,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/** src/features は src/app を import しない。相対パスと src/app の両方を止める */
const featureMustNotImportAppPattern = {
  regex: "^(?:\\.\\./)+app(?:/|$)|^src/app(?:/|$)",
  message: "src/features は src/app を import しない（internal-spec「コードの境界」）",
};

/** 共有層が機能の hooks / components / operations を import しない */
const sharedLayerFeatureUiImportGroup = [
  "../features/*/hooks",
  "../features/*/hooks/**",
  "../features/*/components",
  "../features/*/components/**",
  "../features/*/operations",
  "../features/*/operations/**",
  "../../features/*/hooks",
  "../../features/*/hooks/**",
  "../../features/*/components",
  "../../features/*/components/**",
  "../../features/*/operations",
  "../../features/*/operations/**",
  "../../../features/*/hooks",
  "../../../features/*/hooks/**",
  "../../../features/*/components",
  "../../../features/*/components/**",
  "../../../features/*/operations",
  "../../../features/*/operations/**",
];

export default tseslint.config(
  { ignores: ["dist", "src-tauri", "mockup", ".cursor"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ["src/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
              ],
              message:
                "model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
            ...stage4aExternalImportPatterns,
            ...stage4bExternalImportPatterns,
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/chart-space/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "chart-space model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "chart-space model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            sharedChartSpaceModelOutsideImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/chart-space/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "chart-space components は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
                "../../../model",
                "../../../model/**",
              ],
              message:
                "chart-space components は hooks / components / operations と src/model を import しない（internal-spec「段 8 の自動検査」）",
            },
            sharedChartSpaceComponentsOutsideImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/shared/*.{ts,tsx}",
      "src/shared/date/**/*.{ts,tsx}",
      "src/shared/design/**/*.{ts,tsx}",
      "src/shared/operations/**/*.{ts,tsx}",
      "src/shared/ui/**/*.{ts,tsx}",
      "src/shared/chart-space/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [sharedOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/core/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreRootOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: [
      "src/core/schedule/**/*.{ts,tsx}",
      "src/core/catalog/**/*.{ts,tsx}",
      "src/core/validation/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/core/validation/generated/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreValidationGeneratedOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/hooks/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
                "../features/*/components",
                "../features/*/components/**",
                "../../features/*/components",
                "../../features/*/components/**",
                "../../../features/*/components",
                "../../../features/*/components/**",
              ],
              message:
                "hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
            ...stage4aExternalImportPatterns,
            ...stage4bExternalImportPatterns,
          ],
        },
      ],
    },
  },
  {
    files: ["src/operations/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../features/*/hooks",
                "../features/*/hooks/**",
                "../features/*/components",
                "../features/*/components/**",
                "../../features/*/hooks",
                "../../features/*/hooks/**",
                "../../features/*/components",
                "../../features/*/components/**",
              ],
              message:
                "operations は hooks / components を import しない（internal-spec「コードの境界」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
            ...stage4aExternalImportPatterns,
            ...stage4bExternalImportPatterns,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/*.{ts,tsx}",
      "src/app/**/*.{ts,tsx}",
      "src/test-support/**/*.{ts,tsx}",
      "src/hooks/**/*.tsx",
      "e2e/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
            ...stage4aExternalImportPatterns,
            ...stage4bExternalImportPatterns,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/speech-bubble/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            milestoneCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/milestone/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/row/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/bar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/sidebar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/summary-bar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/lightning-line/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/dependency-line/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/filter/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/diff/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/export/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/explain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/mcp/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/task-edit/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("task-edit"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/hierarchy-edit/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("hierarchy-edit"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/catalogs/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("catalogs"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/settings/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("settings"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/app-update/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("app-update"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/onboarding/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatternsExcept("onboarding"),
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/schedule-file/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatternsExcept("schedule-file"),
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/window/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatternsExcept("window"),
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/workspace/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatternsExcept("workspace"),
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/document/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...priorCrossFeatureImportPatterns,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatternsExcept("document"),
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/bar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/summary-bar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/lightning-line/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/dependency-line/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/row/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/sidebar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/*/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "機能 model は hooks / components / operations（機能・共有）を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/diff/model/**/*.ts",
      "src/features/schedule-file/model/**/*.ts",
      "src/features/window/model/**/*.ts",
      "src/features/workspace/model/**/*.ts",
      "src/features/mcp/model/**/*.ts",
      "src/features/settings/model/**/*.ts",
      "src/features/app-update/model/**/*.ts",
      "src/features/catalogs/model/**/*.ts",
      "src/features/filter/model/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "機能 model は hooks / components / operations（機能・共有）を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: ["@tauri-apps", "@tauri-apps/**"],
              message:
                "5a の機能 model は Tauri を呼ばない（Tauri 呼び出しは同じ機能の io/）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/hooks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/commands/model/**/*.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "機能 model は hooks / components / operations（機能・共有）を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
            stage5cCommandsCrossLayerImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/document/hooks/**/*.{ts,tsx}",
      "src/features/task-edit/hooks/**/*.{ts,tsx}",
      "src/features/hierarchy-edit/hooks/**/*.{ts,tsx}",
      "src/features/row/hooks/**/*.{ts,tsx}",
      "src/features/milestone/hooks/**/*.{ts,tsx}",
      "src/features/dependency-line/hooks/**/*.{ts,tsx}",
      "src/features/speech-bubble/hooks/**/*.{ts,tsx}",
      "src/features/filter/hooks/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
            stage5bHookCrossLayerImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/commands/hooks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
            stage5cCommandsCrossLayerImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/commands/components/**/*.{ts,tsx}",
      "src/features/commands/io/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            stage5cCommandsCrossLayerImportPattern,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/operations/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 operations は hooks / components（機能・共有）を import しない（internal-spec「コードの境界」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            ...stage4aCrossFeatureImportPatterns,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/commands/operations/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 operations は hooks / components（機能・共有）を import しない（internal-spec「コードの境界」）",
            },
            commandsAssemblyCrossFeatureImportPattern(
              "speech-bubble",
              speechBubblePublicModelImportPath,
              "operations/speechBubbleAddMenu|operations/speechBubbleContextMenu",
              "commands の組み立ては speech-bubble の公開 model と公開 operations だけを読む（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
            ),
            commandsAssemblyCrossFeatureImportPattern(
              "milestone",
              milestonePublicModelImportPath,
              "operations/milestoneContextMenu",
              "commands の組み立ては milestone の公開 model と公開 operations だけを読む（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
            ),
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            commandsAssemblyCrossFeatureImportPattern(
              "dependency-line",
              dependencyLinePublicModelImportPath,
              "operations/dependencyLineContextMenu",
              "commands の組み立ては dependency-line の公開 model と公開 operations だけを読む（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
            ),
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
            commandsAssemblyCrossFeatureImportPattern(
              "task-edit",
              taskEditPublicModelImportPath,
              "operations/taskContextMenu",
              "commands の組み立ては task-edit の公開 model と公開 operations だけを読む（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
            ),
            commandsAssemblyCrossFeatureImportPattern(
              "hierarchy-edit",
              hierarchyEditPublicModelImportPath,
              "operations/hierarchyContextMenu",
              "commands の組み立ては hierarchy-edit の公開 model と公開 operations だけを読む（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
            ),
            catalogsCrossFeatureImportPattern,
            settingsCrossFeatureImportPattern,
            appUpdateCrossFeatureImportPattern,
            onboardingCrossFeatureImportPattern,
            ...stage4bCrossFeatureImportPatterns,
            featureMustNotImportAppPattern,
            stage5cCommandsCrossLayerImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/eslint-rules/speech-bubble/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-speech-bubble-guards.test.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-rules/chart-space/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-chart-space-guards.test.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: [
      "src/shared/chart-space/**/*.{ts,tsx}",
      "src/features/milestone/**/*.{ts,tsx}",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/bubbleSnapAnchor.ts",
      "src/features/speech-bubble/model/chartBubbleRetarget.ts",
      "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
      "src/features/speech-bubble/components/SidebarBubbles.tsx",
      "src/features/speech-bubble/operations/speechBubbleAddMenu.ts",
    ],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-snap-kind-branch": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/bubbleLayout.ts",
      "src/features/speech-bubble/model/chartLinkBubbleLayout.ts",
      "src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts",
      "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
      "src/features/speech-bubble/model/chartBubbleRetarget.ts",
      "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
      "src/features/speech-bubble/components/ChartBarBubbles.tsx",
      "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-px-per-day-date-math": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
      "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
      "src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts",
      "src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-chart-get-bounding-client-rect": "error",
    },
  },
  {
    files: ["src/app/App.tsx"],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-scroll-x-math-outside-helper": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
      "src/features/speech-bubble/components/SidebarBubbles.tsx",
      "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
      "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
    ],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-fill-on-body": "error",
    },
  },
);
