import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type Konva from "konva";
import { DeleteMilestoneDialog } from "../features/milestone/components/DeleteMilestoneDialog";
import { DeleteTaskDialog } from "../features/task-edit/components/DeleteTaskDialog";
import { DiscardChangesDialog } from "../features/schedule-file/components/DiscardChangesDialog";
import { ExternalChangeDialog } from "../features/schedule-file/components/ExternalChangeDialog";
import { ExternalReloadDialog } from "../features/schedule-file/components/ExternalReloadDialog";
import { MissingScheduleFileDialog } from "../features/schedule-file/components/MissingScheduleFileDialog";
import { RecoveryConflictDialog } from "../features/schedule-file/components/RecoveryConflictDialog";
import { RecoveryInvalidDialog } from "../features/schedule-file/components/RecoveryInvalidDialog";
import { DiffStrip } from "../features/diff/components/DiffStrip";
import { JsonDialog } from "../features/schedule-file/components/JsonDialog";
import { ScheduleErrorDialog } from "../features/schedule-file/components/ScheduleErrorDialog";
import { MilestoneAddDialog } from "../features/milestone/components/MilestoneAddDialog";
import { DeleteHierarchyDialog } from "../features/hierarchy-edit/components/DeleteHierarchyDialog";
import { HierarchyNameDialog } from "../features/hierarchy-edit/components/HierarchyNameDialog";
import { OutlineHeadingAddDialog } from "../features/hierarchy-edit/components/OutlineHeadingAddDialog";
import { MilestoneEditDialog } from "../features/milestone/components/MilestoneEditDialog";
import { TaskAddDialog } from "../features/task-edit/components/TaskAddDialog";
import { Sidebar } from "../features/sidebar/components/Sidebar";
import { BulkTaskDetailPanel } from "../components/BulkTaskDetailPanel";
import {
  TaskDetailPanel,
  type TaskDetailPanelHandle,
} from "../components/TaskDetailPanel";
import { speechBubblePaletteTargetRow } from "../features/speech-bubble/model/bubbles";
import {
  bubbleSpeechBubbleAddOffer,
  sidebarBubbleLayoutEnvForVisibleRows,
} from "../features/speech-bubble/model/bubbleLayout";
import {
  singleBubbleActionAllowed,
  soleSelectedBubbleId,
} from "../features/speech-bubble/model/speechBubbleSelection";
import {
  visibleSpeechBubbleCount,
  visibleSpeechBubbleIdSet,
} from "../features/speech-bubble/model/speechBubbleVisibility";
import { emptyTaskSelection, visibleTaskIds } from "../features/task-edit/model/taskSelection";
import { TaskEditDialog } from "../components/TaskEditDialog";
import { TaskNoteDialog } from "../features/task-edit/components/TaskNoteDialog";
import { Timeline } from "../components/Timeline";
import { SettingsDialog } from "../components/SettingsDialog";
import { ExportFormatDialog } from "../features/export/components/ExportFormatDialog";
import { ActiveFilterBar } from "../features/filter/components/ActiveFilterBar";
import { AppToast } from "../shared/ui/AppToast";
import { GuideDialog } from "../features/onboarding/components/GuideDialog";
import { FirstRunHintCard } from "../features/onboarding/components/FirstRunHintCard";
import { HierarchyLevelsDialog } from "../features/hierarchy-edit/components/HierarchyLevelsDialog";
import { ShortcutsDialog } from "../features/onboarding/components/ShortcutsDialog";
import { CommandPalette } from "../features/commands/components/CommandPalette";
import type { CommandPaletteRunTarget } from "../features/commands/model/commandPalette";
import { StatusBar } from "../components/StatusBar";
import { Toolbar } from "../components/Toolbar";
import type { ScheduleToolbarTitleHandle } from "../features/task-edit/components/ScheduleToolbarTitle";
import { ContextMenu } from "../features/commands/components/ContextMenu";
import { buildContextMenuItems } from "../features/commands/operations/contextMenuItems";
import {
  dispatchCommandPaletteRunTarget,
  type PaletteCommandDispatchHandlers,
} from "../features/commands/model/dispatchPaletteCommand";
import {
  barSpeechBubbleAddOffer,
  chartBarBubbleLayoutEnvFromTimeline,
} from "../features/speech-bubble/model/chartBarBubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvFromBand,
  milestoneSpeechBubbleAddOffer,
} from "../features/speech-bubble/model/chartMilestoneBubbleLayout";
import { linkSpeechBubbleAddOffer } from "../features/speech-bubble/model/chartLinkBubbleLayout";
import { connectionPairKey } from "../features/dependency-line/model/connectionGraph";
import { buildTimelineTaskAnchors } from "../model/timelineLiveAnchors";
import {
  contextMenuTarget,
  type ContextMenuState,
  type ContextMenuTaskSurface,
} from "../features/commands/model/contextMenuTypes";
import {
  usesCommandKey,
} from "../features/commands/model/shortcuts";
import { useAppKeyboard } from "../features/commands/hooks/useAppKeyboard";
import { useTextSelectionLock } from "../shared/ui/useTextSelectionLock";
import { useSpeechBubblePointerTrace } from "../features/speech-bubble/hooks/useSpeechBubblePointerTrace";
import { isSpeechBubbleDragInteractionLocked } from "../features/speech-bubble/hooks/useSpeechBubbleDragInteractionLock";
import { useMacOSAppMenu } from "../features/commands/hooks/useMacOSAppMenu";
import { useRecentFiles } from "../features/schedule-file/hooks/useRecentFiles";
import { useWindowTitle } from "../features/window/hooks/useWindowTitle";
import { useMemberCatalog } from "../features/catalogs/hooks/useMemberCatalog";
import { useStatusCatalog } from "../features/catalogs/hooks/useStatusCatalog";
import { useStatusCatalogEditorOverlay } from "../features/catalogs/hooks/useStatusCatalogEditorOverlay";
import { StatusCatalogEditorOverlay } from "../features/catalogs/components/StatusCatalogEditorOverlay";
import { useColorCatalog } from "../features/catalogs/hooks/useColorCatalog";
import { useColorCatalogEditorOverlay } from "../features/catalogs/hooks/useColorCatalogEditorOverlay";
import { useMemberCatalogEditorOverlay } from "../features/catalogs/hooks/useMemberCatalogEditorOverlay";
import { MemberCatalogEditorOverlay } from "../features/catalogs/components/MemberCatalogEditorOverlay";
import type { MemberCatalogEditorPanelHandle } from "../features/catalogs/components/MemberCatalogEditorPanel";
import { ColorCatalogEditorOverlay } from "../features/catalogs/components/ColorCatalogEditorOverlay";
import {
  FieldExtensionEditorOverlay,
  type FieldExtensionEditorOverlayHandle,
} from "../features/catalogs/components/FieldExtensionEditorOverlay";
import { useFieldExtensionEditorOverlay } from "../features/catalogs/hooks/useFieldExtensionEditorOverlay";
import {
  clearWorkspaceEditableFieldExtension,
  createWorkspaceEditableFieldExtension,
  deleteWorkspaceEditableFieldExtension,
  saveFieldExtensionJson,
} from "../features/catalogs/io/fieldExtensionAppData";
import {
  fieldExtensionDocumentToJson,
  newEmptyExtensionDocument,
  nextFieldExtensionCatalogId,
} from "../features/catalogs/model/fieldExtensionEdit";
import type { StatusCatalogEditorPanelHandle } from "../features/catalogs/components/StatusCatalogEditorPanel";
import type { ColorCatalogEditorPanelHandle } from "../features/catalogs/components/ColorCatalogEditorPanel";
import { starterColorCatalogDocument } from "../core/catalog/colorCatalog";
import { createWorkspaceColorsCatalog } from "../features/catalogs/io/colorAppData";
import { colorsToJson } from "../features/catalogs/model/colorEdit";
import { useAppCalendar } from "../features/catalogs/hooks/useAppCalendar";
import { useWorkspaceBinding } from "../features/workspace/hooks/useWorkspaceBinding";
import { listen } from "@tauri-apps/api/event";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { exportWorkspaceBundleViaTauri } from "../features/workspace/io/workspaceExport";
import { collectWorkspaceSaveSlots } from "../features/workspace/io/collectWorkspaceSaveSlots";
import { executeMcpCalendarAction } from "../features/mcp/model/mcpCalendarAction";
import {
  assessWorkspaceSaveReady,
  planWorkspaceSave,
  WORKSPACE_SAVE_BIND_FAILED_PREFIX,
  WORKSPACE_SAVE_ERROR_TITLE,
  WORKSPACE_SAVE_MCP_SUCCESS,
  WORKSPACE_SAVE_SUCCESS_TOAST,
} from "../features/workspace/model/workspaceSave";
import {
  pickWorkspaceSavePathViaTauri,
  saveWorkspaceAtPathViaTauri,
} from "../features/workspace/io/workspaceSaveAppData";
import {
  workspaceSaveDefaultDirectory,
  workspaceSaveDefaultSuggestedName,
} from "../features/workspace/model/workspacePath";
import {
  acceptOpenedWorkspaceViaTauri,
  loadWorkspaceBinding,
} from "../features/workspace/io/workspaceLoad";
import { recordRecentWorkspaceViaTauri } from "../features/schedule-file/io/recentFilesAppData";
import {
  buildFieldExtensionExportFiles,
  fieldExtensionExportTooLargeMessage,
  type FieldExtensionExportFile,
} from "../features/workspace/model/workspaceFieldExtensionExport";
import { SCHEDULE_FILE_NOT_FOUND } from "../features/schedule-file/model/scheduleFileErrors";
import { MAX_SCHEDULE_BYTES } from "../features/schedule-file/model/scheduleFileLimits";
import {
  safeScheduleJsonFilename,
  scheduleJsonFilename,
} from "../features/schedule-file/model/scheduleFileName";
import {
  REPLACE_SCHEDULE_APPLIED_BASELINE_SAME_TOAST,
  REPLACE_SCHEDULE_APPLIED_TOAST,
  assessMcpReplaceUiBlocking,
  type ReplaceScheduleDocumentResult,
} from "../features/mcp/model/replaceSchedule";
import { assessMcpUiBlocking } from "../features/mcp/model/mcpOperationGate";
import type { McpActionEnvelope } from "../features/mcp/model/mcpOperationGate";
import {
  catalogContentsFromEnvelope,
  validateMcpCatalogContents,
  type McpCatalogKind,
} from "../features/mcp/model/mcpCatalogAction";
import { writeMembersAtPath } from "../features/catalogs/io/memberAppData";
import { writeStatusesAtPath } from "../features/catalogs/io/statusAppData";
import { writeColorsAtPath } from "../features/catalogs/io/colorAppData";
import { writeFieldExtensionAtPath } from "../features/catalogs/io/fieldExtensionAppData";
import type { McpActionResult } from "../features/mcp/model/mcpActionExecutor";
import { useMcpActionExecutor } from "../features/mcp/hooks/useMcpActionExecutor";
import {
  createScheduleWindowViaTauri,
  focusScheduleWindowViaTauri,
  isAnyScheduleWindowFocusedViaTauri,
  listOpenWindowLabelsViaTauri,
  readDroppedScheduleFileViaTauri,
  readFocusedWindowLabelViaTauri,
  reportStartupSettledViaTauri,
  requestApplicationQuitViaTauri,
} from "../features/window/io/windowSessionIo";
import { errorMessage } from "../model/errors";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import {
  acceptOpenedScheduleViaTauri,
  checkScheduleFileChangedViaTauri,
  readOpenScheduleFileViaTauri,
  resolveScheduleComparisonPath,
  saveScheduleAtPathViaTauri,
} from "../features/schedule-file/io/scheduleFileIo";
import type { McpSetViewPatch } from "../features/mcp/model/mcpSetView";
import { cloneDocumentForMcpEditPlan } from "../features/mcp/model/mcpEditPlan";
import {
  writeRowDensity,
  writeShowLightning,
  writeSidebarColumns,
} from "../features/settings/io/viewPreferences";
import { writeColorSchemePreference } from "../features/settings/model/colorScheme";
import {
  desktopFirstRunVisibility,
  isDesktopFirstRunRuntime,
} from "../features/onboarding/model/firstRunGuidance";
import { useDesktopFirstRunSession } from "../features/onboarding/hooks/useDesktopFirstRunSession";
import {
  clearPrepareLlmStepsVisible,
  markPrepareLlmStepsVisible,
  readPrepareLlmStepsVisible,
} from "../features/onboarding/model/firstRunLlmSteps";
import { hasRecentMenuItems } from "../features/schedule-file/model/recentFilesMenu";
import { memberMapFromList } from "../features/catalogs/model/assigneeDisplay";
import { mcpMembersForReadTools } from "../features/mcp/model/screenContext";
import {
  catalogMismatchBannerText,
  catalogMismatchFlags,
  CATALOG_MISMATCH_CLEARED_ANNOUNCEMENT,
  type CatalogMismatchFlags,
} from "../features/catalogs/model/catalogMismatch";
import { useFieldExtensionCatalog } from "../features/catalogs/hooks/useFieldExtensionCatalog";
import {
  firstFieldKeyCollision,
  formatFieldKeyCollisionMessage,
  knownFieldKeysFromDefs,
  mergeExtensionFieldDefs,
} from "../core/catalog/fieldExtensionMerge";
import { parseFieldExtensionCatalogText } from "../features/catalogs/model/fieldExtensionCatalogText";
import { readFieldExtensionDocumentsForIds } from "../features/catalogs/io/fieldExtensionAppData";
import {
  chartCalendarForDisplay,
  chartMembersForDisplay,
} from "../features/catalogs/model/chartCatalogDisplay";
import { BUILTIN_STATUS_ITEMS } from "../core/catalog/statusCatalog";
import {
  fileBoundWindowUiRestores,
  scrollAfterWindowUiRestore,
  shouldBumpTimelinePathEpochOnOpen,
  type SchedulePathOpenContext,
} from "../features/window/model/windowUiStateApply";
import {
  workspaceCalendarError,
  workspaceMemberCatalogLabel,
  workspaceMemberError,
  workspaceStatusesForDisplay,
  workspaceColorsForDisplay,
  workspaceColorsError,
  workspaceEditableFieldExtensionError,
  workspaceFieldExtensionsError,
  workspaceFieldExtensionsForDisplay,
  workspaceMergedFieldExtensionsForDisplay,
  workspacePinnedFieldExtensionPluginIds,
} from "../features/workspace/model/workspaceBindingDisplay";
import {
  readJsonFileLimitedViaTauri,
  WORKSPACE_CALENDAR_MAX_BYTES,
  WORKSPACE_COLORS_MAX_BYTES,
  WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES,
  WORKSPACE_MEMBERS_MAX_BYTES,
  WORKSPACE_STATUSES_MAX_BYTES,
} from "../features/workspace/io/workspaceLoad";
import { useSchedule } from "./useSchedule";
import { useAppUpdateFlow } from "../features/app-update/hooks/useAppAutoUpdate";
import { readStoreDistribution } from "../model/storeDistribution";
import { UpdateOfferNotice } from "../components/UpdateOfferNotice";
import { getVersion } from "@tauri-apps/api/app";
import { pickSaveableBetaVersion } from "../model/betaRelease";
import { normalizeVersionLabel } from "../model/releaseNotes";
import {
  fetchBetaReleaseTagsViaTauri,
  saveBetaInstallerViaTauri,
} from "../features/app-update/io/applicationUpdate";
import { useScheduleFile } from "../hooks/useScheduleFile";
import {
  addTopLevelMenuLabel as addTopLevelMenuLabelFromLayout,
  LEGACY_THREE_LEVEL_COUNT,
  LEGACY_THREE_LEVEL_DEFS,
  legacyCategoryParentSelectOptions,
  collectTasksFromDocument,
  findTaskInDocument,
  listTaskRefsFromDocument,
  HIERARCHY_MISMATCH_MESSAGE,
} from "../core/schedule/hierarchy";
import { useSharedSettingsRevision } from "../features/settings/hooks/useSharedSettingsRevision";
import { useWindowDisplayPersistence } from "../features/window/hooks/useWindowDisplayPersistence";
import {
  getDesktopWindowDisplayCache,
  registerWindowDisplayPersistListener,
} from "../features/window/model/windowDisplayDesktopBridge";
import type { WindowDisplayState } from "../features/window/model/windowDisplayTypes";
import { useTimelineView } from "../hooks/useTimelineView";
import { NO_OPEN_SCHEDULE_FILE_MESSAGE } from "../features/diff/model/scheduleDiff";
import { loadScheduleDiffText as loadScheduleDiffTextCore } from "../features/diff/model/scheduleDiffLoad";
import {
  emptyDiffNavigationMark,
  resolveDiffNavigation,
  type DiffNavigationMark,
  type DiffRevealPlan,
} from "../features/diff/model/diffNavigation";
import type { ScheduleDiffEntry } from "../features/diff/model/scheduleDiffEntry";
import {
  collapsedSetFromIds,
  defaultScheduleFilterViewState,
} from "../features/filter/model/scheduleFilterPersistence";
import type { TaskBarAnchor } from "../model/chartTextMetrics";
import {
  scrollXToPreserveVisibleBarSpan,
  scrollXToRevealTask,
  visibleBarSpanInChart,
} from "../model/chartScroll";
import {
  type DiffStripContentKind,
  type DiffStripView,
  diffStripAriaStatus,
  resolveStripAfterAutoLoad,
  resolveStripAfterExplicitLoad,
  shouldDeferBodyUpdate,
} from "../features/diff/model/diffStripVisibility";
import { useMcpScreenBridge } from "../features/mcp/hooks/useMcpScreenBridge";
import { serializeScheduleDocument } from "../features/schedule-file/model/serializeScheduleDocument";
import {
  dependencyCountFromTasks,
  successorIdsFromTasks,
  visibleLinksFromTasks,
} from "../features/dependency-line/model/dependencyGraph";
import {
  connectionAddCandidatesForAnchor,
  connectionPairRejection,
  visibleConnectionsFromTasks,
  connectionsForTask,
} from "../features/dependency-line/model/connectionGraph";
import {
  chartLinkChartStateAfterSelectionChange,
  requestChartLink,
  type ChartLinkKind,
} from "../features/dependency-line/model/chartLinkMode";
import { AddConnectionDialog } from "../features/dependency-line/components/AddConnectionDialog";
import { milestoneLinkedByAnyTask } from "../features/milestone/model/milestones";
import {
  ScheduleExportTooLargeError,
  type ScheduleExportFormat,
} from "../features/export/model/exportHtml";
import {
  exportSchedule,
  exportScheduleExcel,
  exportScheduleExcelToPath,
  exportScheduleToPath,
} from "../features/export/io/scheduleExportFile";
import {
  type ExcelExportColumnsPreference,
  type ExcelExportFieldColumnsPreference,
} from "../features/export/model/excelExportColumns";
import {
  readExcelExportColumns,
  readExcelExportFieldColumns,
} from "../features/export/io/excelExportColumnsStore";
import {
  describeActiveFilters,
  exportTimelineRange,
  milestonesForExport,
} from "../features/export/model/exportView";
import { parseDate, todayIso } from "../shared/date/dates";
import { addDays } from "../shared/date/utcDays";
import { isoDateAtChartX } from "../shared/chart-space/model/chartScrollMap";
import {
  createChartSpace,
  dateToContentX,
} from "../shared/chart-space/model/chartDateScale";
import {
  clientOffsetInRect,
  clientToStage,
} from "../shared/chart-space/model/chartClientMap";
import { resizeEndIso, resizeStartIso } from "../features/bar/model/dragDates";
import {
  layoutMilestoneBand,
  milestoneBandHeightPx,
  milestoneGroupIdAtBandY,
  toggleMilestoneGuideLinesForGroup,
  type MilestoneBandLayout,
} from "../features/milestone/model/milestoneBandLayout";
import { milestoneBandStageYFromAccumulated } from "../features/milestone/model/milestoneBandY";
import type { ChartPointer } from "../model/chartHitTest";
import { useStickyRowLayout } from "../features/row/hooks/useStickyRowLayout";
import { useSidebarRowReorder } from "../features/row/hooks/useSidebarRowReorder";
import {
  scrollYToRevealTask,
  scrollYToShowSelectedTask,
} from "../features/row/model/stickyRows";
import {
  findTaskPlace,
} from "../features/task-edit/model/tasks";
import {
  LAYOUT_HEADER_HEIGHT,
  scaledLayoutSizes,
} from "../model/layoutSizes";
import {
  computeTimelineRange,
  gridTier,
  taskBarWidthPx,
} from "../model/timeline";
import { extraTimelineDaysForRightEdge } from "../model/timelineRightPadding";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type ScheduleId,
  type Task,
} from "../core/schedule/types";
import {
  AUTO_UPDATE_LS_KEY,
  readAutoUpdateEnabled,
  writeAutoUpdateEnabled,
} from "../features/app-update/model/autoUpdate";
import {
  applyResolvedColorScheme,
  COLOR_SCHEME_LS_KEY,
  readColorSchemePreference,
  resolveColorScheme,
  subscribeSystemColorScheme,
  type ColorSchemePreference,
} from "../features/settings/model/colorScheme";
import type { ResolvedColorScheme } from "../shared/design/palette";
import {
  readDisplayScalePreference,
  readUiScale,
  writeDisplayScalePreference,
} from "../features/settings/io/uiScale";
import {
  resolveUiScale,
  stepDisplayScale,
  type DisplayScalePreference,
} from "../features/settings/model/uiScale";
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MIN,
  TIMELINE_MIN_WIDTH,
  adjustSidebarWidth,
  appliedSidebarWidth,
  nudgeSidebarWidth,
} from "../features/settings/model/sidebarWidth";
import {
  readSidebarWidth,
  writeSidebarWidth,
} from "../features/settings/io/sidebarWidth";
import {
  readBubbleBorderWidth,
  readRowDensity,
  readShowLightning,
  readSidebarColumns,
} from "../features/settings/io/viewPreferences";
import type {
  BubbleBorderWidth,
  RowDensity,
  SidebarColumnsPreference,
} from "../features/settings/model/viewPreferences";
import { SETTINGS_REVISION_KEY } from "../features/settings/model/sharedSettingsRevision";
import { bumpSharedSettingsRevision } from "../features/settings/io/sharedSettingsRevision";
import {
  adoptMemberCatalogIfPlainUnset,
  seedSampleMemberCatalogOnce,
} from "../features/catalogs/io/memberAppData";
import {
  SAMPLE_MEMBERS_CATALOG_ID,
} from "../sample/ids";
import { sampleMembersJson } from "../sample/members";
import {
  SAMPLE_PROJECT_TITLE,
  sampleScheduleDocument,
  sampleScheduleParts,
} from "../sample/schedule";

function initialSampleAtOpen(openToday: string) {
  const parts = sampleScheduleParts(openToday);
  return {
    openToday,
    ...parts,
    baselineJson: serializeScheduleDocument(
      SAMPLE_PROJECT_TITLE,
      parts.categories,
      parts.milestoneGroups,
      parts.milestones,
    ),
  };
}

const initialSample = initialSampleAtOpen(todayIso());
const INITIAL_BASELINE_JSON = initialSample.baselineJson;

function App() {
  const timelineAreaRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const [timelineWidth, setTimelineWidth] = useState(520);
  const timelineWidthRef = useRef(timelineWidth);
  timelineWidthRef.current = timelineWidth;
  const [timelineSlotHeight, setTimelineSlotHeight] = useState(440);
  const [mainWidth, setMainWidth] = useState(0);
  const [preferredSidebarWidth, setPreferredSidebarWidth] = useState(readSidebarWidth);
  const preferredSidebarWidthRef = useRef(preferredSidebarWidth);
  preferredSidebarWidthRef.current = preferredSidebarWidth;
  const [displayScalePreference, setDisplayScalePreference] = useState(
    readDisplayScalePreference,
  );
  const displayScalePreferenceRef = useRef(displayScalePreference);
  displayScalePreferenceRef.current = displayScalePreference;
  const [colorSchemePreference, setColorSchemePreference] = useState(
    readColorSchemePreference,
  );
  const [resolvedColorScheme, setResolvedColorScheme] = useState(
    (): ResolvedColorScheme => resolveColorScheme(readColorSchemePreference()),
  );
  const [uiScale, setUiScale] = useState(readUiScale);
  const uiScaleRef = useRef(uiScale);
  uiScaleRef.current = uiScale;
  useSpeechBubblePointerTrace(uiScale);
  const statusEditorOverlayRef = useRef<
    ReturnType<typeof useStatusCatalogEditorOverlay> | null
  >(null);
  const colorEditorOverlayRef = useRef<
    ReturnType<typeof useColorCatalogEditorOverlay> | null
  >(null);
  const memberEditorOverlayRef = useRef<
    ReturnType<typeof useMemberCatalogEditorOverlay> | null
  >(null);
  const statusCatalogEditorPanelRef = useRef<StatusCatalogEditorPanelHandle | null>(
    null,
  );
  const colorCatalogEditorPanelRef = useRef<ColorCatalogEditorPanelHandle | null>(
    null,
  );
  const memberCatalogEditorPanelRef = useRef<MemberCatalogEditorPanelHandle | null>(
    null,
  );
  const fieldExtensionEditorPanelRef =
    useRef<FieldExtensionEditorOverlayHandle | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openColorCatalogEditorAfterWorkspaceCreate, setOpenColorCatalogEditorAfterWorkspaceCreate] =
    useState(false);
  const [settingsSection, setSettingsSection] = useState<
    | "display"
    | "members"
    | "fieldExtensions"
    | "statuses"
    | "colors"
    | "calendar"
    | "updates"
    | "mcp"
    | "jsonSkills"
  >("display");
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState(
    readAutoUpdateEnabled,
  );
  const [rowDensity, setRowDensity] = useState<RowDensity>(readRowDensity);
  const rowDensityRef = useRef(rowDensity);
  rowDensityRef.current = rowDensity;
  const [bubbleBorderWidth, setBubbleBorderWidth] =
    useState<BubbleBorderWidth>(readBubbleBorderWidth);
  const bubbleBorderWidthRef = useRef(bubbleBorderWidth);
  bubbleBorderWidthRef.current = bubbleBorderWidth;
  const [showLightningLine, setShowLightningLine] = useState(readShowLightning);
  const showLightningLineRef = useRef(showLightningLine);
  showLightningLineRef.current = showLightningLine;
  const [sidebarColumns, setSidebarColumns] = useState<SidebarColumnsPreference>(
    readSidebarColumns,
  );
  const sidebarColumnsRef = useRef(sidebarColumns);
  sidebarColumnsRef.current = sidebarColumns;
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [updateOfferHeight, setUpdateOfferHeight] = useState(0);
  const [betaInstallerStatusLine, setBetaInstallerStatusLine] = useState<
    string | null
  >(null);
  const [storeDistribution, setStoreDistribution] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const {
    dismissed: firstRunDismissed,
    checklist: firstRunChecklist,
    saveHintCompleted,
    dismiss: dismissFirstRunHintCard,
    markSaved: markSaveHintCompleted,
    markStep: markFirstRunStep,
  } = useDesktopFirstRunSession();
  const [prepareLlmStepsVisible, setPrepareLlmStepsVisible] = useState(() =>
    readPrepareLlmStepsVisible(),
  );
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const openGuide = useCallback(() => {
    setShortcutsOpen(false);
    setGuideOpen(true);
  }, []);
  const openFirstRunMcpSettings = useCallback(() => {
    setSettingsSection("mcp");
    setSettingsOpen(true);
  }, []);
  const revealPrepareLlmSteps = useCallback(() => {
    markPrepareLlmStepsVisible();
    setPrepareLlmStepsVisible(true);
  }, []);
  const openFirstRunJsonSkills = useCallback(() => {
    revealPrepareLlmSteps();
    if (isTauri()) {
      setSettingsSection("jsonSkills");
      setSettingsOpen(true);
      return;
    }
    openGuide();
  }, [openGuide, revealPrepareLlmSteps]);
  const openShortcuts = useCallback(() => {
    setGuideOpen(false);
    setShortcutsOpen(true);
  }, []);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [diffStrip, setDiffStrip] = useState<DiffStripView>({ visible: false });
  const [diffPanelExpanded, setDiffPanelExpanded] = useState(false);
  const [diffLiveStatus, setDiffLiveStatus] = useState<string | null>(null);
  const [diffFocusListOnMount, setDiffFocusListOnMount] = useState(false);
  const [diffEntries, setDiffEntries] = useState<ScheduleDiffEntry[]>([]);
  const [diffActiveIndex, setDiffActiveIndex] = useState(0);
  const [diffRowStatus, setDiffRowStatus] = useState<string | null>(null);
  const [diffNavigationMark, setDiffNavigationMark] =
    useState<DiffNavigationMark>(emptyDiffNavigationMark());
  const clearDiffNavigationMark = useCallback(() => {
    setDiffNavigationMark(emptyDiffNavigationMark());
    setDiffRowStatus(null);
  }, []);
  const [explicitEmptyPinned, setExplicitEmptyPinned] = useState(false);
  const explicitEmptyPinnedRef = useRef(false);
  explicitEmptyPinnedRef.current = explicitEmptyPinned;
  const [diffError, setDiffError] = useState<string | null>(null);
  const diffRequestRef = useRef(0);
  const diffStripFocusedRef = useRef(false);
  const pendingDiffBodyRef = useRef<string | null>(null);
  const pendingDiffEntriesRef = useRef<ScheduleDiffEntry[] | null>(null);
  const diffListRef = useRef<HTMLDivElement>(null);
  const prevDiffStripKindRef = useRef<DiffStripContentKind | null>(null);
  const diffStripRef = useRef<DiffStripView>({ visible: false });
  diffStripRef.current = diffStrip;
  const [addOpen, setAddOpen] = useState(false);
  const [addMilestoneOpen, setAddMilestoneOpen] = useState(false);
  const [addMilestoneInitialDate, setAddMilestoneInitialDate] = useState<
    string | null
  >(null);
  const [addMilestoneInitialGroupId, setAddMilestoneInitialGroupId] = useState<
    ScheduleId | null
  >(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteMilestoneId, setDeleteMilestoneId] = useState<ScheduleId | null>(
    null,
  );
  const [focusTaskId, setFocusTaskId] = useState<ScheduleId | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [linkSourceId, setLinkSourceId] = useState<ScheduleId | null>(null);
  const [linkKind, setLinkKind] = useState<ChartLinkKind | null>(null);
  const [chartConnectionOtherId, setChartConnectionOtherId] =
    useState<ScheduleId | null>(null);
  const [milestoneGuideLineIds, setMilestoneGuideLineIds] = useState<
    ReadonlySet<ScheduleId>
  >(() => new Set());
  const toggleMilestoneGuideLine = useCallback((id: ScheduleId) => {
    setMilestoneGuideLineIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const [linkError, setLinkError] = useState<string | null>(null);
  const chartTopBannersRef = useRef<HTMLDivElement>(null);
  const [chartTopBannerHeight, setChartTopBannerHeight] = useState(0);
  const hoveredBubbleIdRef = useRef<ScheduleId | null>(null);
  const chartPointerRef = useRef<ChartPointer>({
    overTask: false,
    overMilestone: false,
    link: null,
    hoverTaskId: null,
  });
  const [hoveredTaskId, setHoveredTaskId] = useState<ScheduleId | null>(null);
  const [detailPanelEditing, setDetailPanelEditing] = useState(false);
  const [connectionAddDialogOpen, setConnectionAddDialogOpen] = useState(false);
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleEditRequestToken, setTitleEditRequestToken] = useState(0);
  const [titleBlankNotice, setTitleBlankNotice] = useState<string | null>(null);
  const titleEditHandleRef = useRef<ScheduleToolbarTitleHandle | null>(null);
  const hierarchyButtonRef = useRef<HTMLButtonElement | null>(null);
  const [hierarchyLevelsOpen, setHierarchyLevelsOpen] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [hierarchyHadDocumentLevels, setHierarchyHadDocumentLevels] =
    useState(false);
  const [sidebarReorderDragging, setSidebarReorderDragging] = useState(false);
  const sidebarViewportRef = useRef<HTMLDivElement>(null);
  const [bulkDiscardNotice, setBulkDiscardNotice] = useState<string | null>(null);
  const detailPanelRef = useRef<TaskDetailPanelHandle>(null);
  const bulkHadDraftRef = useRef(false);
  const bulkPanelHadFocusRef = useRef(false);
  const prevSelectionCountRef = useRef(0);
  const taskSearchRef = useRef<HTMLInputElement>(null);
  const commandKey = usesCommandKey(
    typeof navigator !== "undefined"
      ? navigator.platform || navigator.userAgent
      : "",
  );

  const baseLayout = scaledLayoutSizes(uiScale, rowDensity);
  const rowHeight = baseLayout.rowHeight;
  const headerHeight = baseLayout.headerHeight;
  const barHeight = baseLayout.barHeight;
  const milestoneLaneHeight = baseLayout.milestoneLaneHeight;
  const milestoneFontSize = Math.round(11 * uiScale);
  const milestoneDiamondSize = Math.max(8, Math.round(11 * uiScale));
  const refreshUiScale = useCallback(() => {
    setUiScale(
      resolveUiScale(
        window.innerWidth,
        window.innerHeight,
        displayScalePreference,
      ),
    );
  }, [displayScalePreference]);

  useEffect(() => {
    applyResolvedColorScheme(resolvedColorScheme);
  }, [resolvedColorScheme]);

  useEffect(() => {
    if (colorSchemePreference !== "system") return;
    return subscribeSystemColorScheme(() => {
      setResolvedColorScheme(resolveColorScheme("system"));
    });
  }, [colorSchemePreference]);

  const handleColorSchemeChange = useCallback(
    (preference: ColorSchemePreference) => {
      setColorSchemePreference(preference);
      setResolvedColorScheme(resolveColorScheme(preference));
    },
    [],
  );

  useEffect(() => {
    refreshUiScale();
    window.addEventListener("resize", refreshUiScale);
    return () => window.removeEventListener("resize", refreshUiScale);
  }, [refreshUiScale]);

  const handleDisplayScaleChange = useCallback(
    (preference: DisplayScalePreference) => {
      setDisplayScalePreference(preference);
      setUiScale(
        resolveUiScale(
          window.innerWidth,
          window.innerHeight,
          preference,
        ),
      );
    },
    [],
  );

  useEffect(() => {
    document.documentElement.style.setProperty("--s", String(uiScale));
    document.documentElement.style.setProperty(
      "--chart-header-height",
      `${headerHeight}px`,
    );
  }, [uiScale, headerHeight]);

  useEffect(() => {
    const node = timelineAreaRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setTimelineWidth(entry.contentRect.width);
      setTimelineSlotHeight(entry.contentRect.height);
    });
    observer.observe(node);
    setTimelineWidth(node.clientWidth);
    setTimelineSlotHeight(node.clientHeight);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = mainRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setMainWidth(entry.contentRect.width);
    });
    observer.observe(node);
    setMainWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  const sidebarWidth = appliedSidebarWidth(
    preferredSidebarWidth,
    mainWidth,
    uiScale,
  );
  const sidebarWidthCeiling =
    uiScale > 0 ? Math.floor((mainWidth - TIMELINE_MIN_WIDTH) / uiScale) : 0;
  const sidebarWidthMax =
    mainWidth > 0 && uiScale > 0 && sidebarWidthCeiling >= SIDEBAR_WIDTH_MIN
      ? sidebarWidthCeiling
      : null;

  const handleSidebarWidthChange = useCallback(
    (requested: number) => {
      const next = adjustSidebarWidth(
        preferredSidebarWidthRef.current,
        requested,
        mainWidth,
        uiScale,
      );
      preferredSidebarWidthRef.current = next;
      setPreferredSidebarWidth(next);
    },
    [mainWidth, uiScale],
  );

  const handleSidebarWidthCommit = useCallback(() => {
    writeSidebarWidth(preferredSidebarWidthRef.current);
  }, []);

  const handleSidebarWidthReset = useCallback(() => {
    preferredSidebarWidthRef.current = SIDEBAR_WIDTH_DEFAULT;
    setPreferredSidebarWidth(SIDEBAR_WIDTH_DEFAULT);
    writeSidebarWidth(SIDEBAR_WIDTH_DEFAULT);
  }, []);

  const handleSidebarWidthNudge = useCallback(
    (delta: number) => {
      const next = nudgeSidebarWidth(
        preferredSidebarWidthRef.current,
        delta,
        mainWidth,
        uiScale,
      );
      preferredSidebarWidthRef.current = next;
      setPreferredSidebarWidth(next);
      writeSidebarWidth(next);
    },
    [mainWidth, uiScale],
  );

  const memberCatalogState = useMemberCatalog(bumpSharedSettingsRevision);
  const fieldExtensionCatalogState = useFieldExtensionCatalog(
    bumpSharedSettingsRevision,
  );
  const statusCatalogState = useStatusCatalog(bumpSharedSettingsRevision);
  const colorCatalogState = useColorCatalog(bumpSharedSettingsRevision);
  const appCalendarState = useAppCalendar(bumpSharedSettingsRevision);
  const {
    workspaceBinding,
    setWorkspaceBinding,
    applyWorkspaceFile,
    clearWorkspaceBinding,
    reloadWorkspaceBinding,
  } = useWorkspaceBinding();
  const workspaceBindingRef = useRef(workspaceBinding);
  workspaceBindingRef.current = workspaceBinding;

  const displayMembers = useMemo(
    () => chartMembersForDisplay(workspaceBinding, memberCatalogState.members),
    [workspaceBinding, memberCatalogState.members],
  );

  const displayMemberMap = useMemo(
    () => memberMapFromList(displayMembers),
    [displayMembers],
  );

  const displayCalendar = useMemo(
    () => chartCalendarForDisplay(workspaceBinding, appCalendarState.calendar),
    [workspaceBinding, appCalendarState.calendar],
  );

  const membersCatalogLabel = workspaceBinding
    ? workspaceMemberCatalogLabel(workspaceBinding.members)
    : memberCatalogState.selectedCatalogLabel;

  const membersCatalogError = workspaceBinding
    ? workspaceMemberError(workspaceBinding.members)
    : memberCatalogState.error;

  const calendarDisplayError = workspaceBinding
    ? workspaceCalendarError(workspaceBinding.calendar)
    : appCalendarState.error;

  const displayStatuses = useMemo(() => {
    if (!workspaceBinding) return statusCatalogState.statuses;
    const fromFile = workspaceStatusesForDisplay(workspaceBinding.statuses);
    if (fromFile) return fromFile;
    return BUILTIN_STATUS_ITEMS;
  }, [workspaceBinding, statusCatalogState.statuses]);

  const displayColors = useMemo(() => {
    if (workspaceBinding) {
      return workspaceColorsForDisplay(workspaceBinding.colors);
    }
    return colorCatalogState.items;
  }, [workspaceBinding, workspaceBinding?.colors, colorCatalogState.items]);

  const colorsCatalogError = workspaceBinding
    ? workspaceColorsError(workspaceBinding.colors)
    : colorCatalogState.error;

  const statusesReady = workspaceBinding ? true : !statusCatalogState.loading;

  const fieldExtensionCatalogSettled =
    workspaceBinding != null || !fieldExtensionCatalogState.loading;

  const extensionFieldDefs = useMemo(() => {
    if (workspaceBinding) {
      const docs = workspaceMergedFieldExtensionsForDisplay(
        workspaceBinding.fieldExtensions,
        workspaceBinding.editableFieldExtension,
      );
      return mergeExtensionFieldDefs(docs);
    }
    return fieldExtensionCatalogState.extensionFieldDefs;
  }, [
    fieldExtensionCatalogState.extensionFieldDefs,
    workspaceBinding,
  ]);

  const fieldExtensionsCatalogError = workspaceBinding
    ? workspaceFieldExtensionsError(workspaceBinding.fieldExtensions)
    : fieldExtensionCatalogState.error;

  const workspaceEditableFieldExtensionErrorMessage = workspaceBinding
    ? workspaceEditableFieldExtensionError(workspaceBinding.editableFieldExtension)
    : null;

  const workspaceStatusEditTarget = useMemo(() => {
    if (!workspaceBinding) return null;
    if (workspaceBinding.statuses.kind !== "loaded") return null;
    if (!workspaceBinding.resolved.statusesPath) return null;
    return {
      statusesPath: workspaceBinding.resolved.statusesPath,
      workspacePath: workspaceBinding.workspacePath,
      items: workspaceBinding.statuses.items,
      fileLabel: workspaceBinding.statuses.label,
    };
  }, [workspaceBinding]);

  const workspaceColorEditTarget = useMemo(() => {
    if (!workspaceBinding) return null;
    if (workspaceBinding.colors.kind !== "loaded") return null;
    if (!workspaceBinding.resolved.colorsPath) return null;
    return {
      colorsPath: workspaceBinding.resolved.colorsPath,
      workspacePath: workspaceBinding.workspacePath,
      items: workspaceBinding.colors.items,
      fileLabel: workspaceBinding.colors.label,
    };
  }, [workspaceBinding]);

  const workspaceMemberEditTarget = useMemo(() => {
    if (!workspaceBinding) return null;
    if (workspaceBinding.members.kind !== "loaded") return null;
    if (!workspaceBinding.resolved.membersPath) return null;
    return {
      membersPath: workspaceBinding.resolved.membersPath,
      workspacePath: workspaceBinding.workspacePath,
      items: workspaceBinding.members.members,
      fileLabel: workspaceBinding.members.label,
    };
  }, [workspaceBinding]);

  const mcpMembers = useMemo(() => {
    return mcpMembersForReadTools({
      inWorkspace: workspaceBinding != null,
      workspaceMembers: workspaceBinding?.members ?? null,
      workspaceMembersPath: workspaceBinding?.resolved.membersPath ?? null,
      appMembers: memberCatalogState.members,
    });
  }, [workspaceBinding, memberCatalogState.members]);

  const workspaceFieldExtensionEditTarget = useMemo(() => {
    if (!workspaceBinding) return null;
    if (workspaceBinding.editableFieldExtension.kind !== "loaded") return null;
    const { document, path } = workspaceBinding.editableFieldExtension;
    return {
      pluginId: document.id,
      path,
      workspacePath: workspaceBinding.workspacePath,
      document,
      fileLabel: document.name,
    };
  }, [workspaceBinding]);

  const workspacePinnedFieldExtensionDocuments = useMemo(() => {
    if (!workspaceBinding) return [];
    return workspaceFieldExtensionsForDisplay(workspaceBinding.fieldExtensions) ?? [];
  }, [workspaceBinding]);

  const fieldExtensionEditorOverlay = useFieldExtensionEditorOverlay({
    settings: fieldExtensionCatalogState.settings,
    selectedDocuments: fieldExtensionCatalogState.documents,
    workspacePinnedDocuments: workspacePinnedFieldExtensionDocuments,
    saveCatalog: fieldExtensionCatalogState.saveCatalog,
    removeCatalog: fieldExtensionCatalogState.removeCatalog,
    refreshCatalogs: fieldExtensionCatalogState.refresh,
    workspaceTarget: workspaceFieldExtensionEditTarget,
    onWorkspaceWritten: async () => {
      await reloadWorkspaceBinding();
    },
    exportJson: saveFieldExtensionJson,
    onClosedByUser: () => {
      setSettingsSection("fieldExtensions");
      setSettingsOpen(true);
    },
    focusScheduleWindow: focusScheduleWindowViaTauri,
    bumpSharedSettingsRevision,
  });

  const refreshMemberCatalog = memberCatalogState.refresh;
  const refreshStatusCatalog = statusCatalogState.refresh;
  const refreshColorCatalog = colorCatalogState.refresh;
  const refreshAppCalendar = appCalendarState.refresh;
  const refreshSharedSettings = useCallback((key: string | null) => {
    const all = key == null;
    if (all || key === SETTINGS_REVISION_KEY) {
      void refreshMemberCatalog().then(() => {
        const overlay = memberEditorOverlayRef.current;
        if (overlay?.open && overlay.editingCatalogId) {
          overlay.notifyExternalCatalogImport(overlay.editingCatalogId);
        }
      });
      void refreshStatusCatalog().then(() => {
        const overlay = statusEditorOverlayRef.current;
        if (overlay?.open && overlay.editingCatalogId) {
          overlay.notifyExternalCatalogImport(overlay.editingCatalogId);
        }
      });
      void refreshColorCatalog().then(() => {
        const overlay = colorEditorOverlayRef.current;
        if (overlay?.open && overlay.editingCatalogId) {
          overlay.notifyExternalCatalogImport(overlay.editingCatalogId);
        }
      });
      void refreshAppCalendar();
      void fieldExtensionCatalogState.refresh();
    }
    if (all || key === COLOR_SCHEME_LS_KEY) {
      const preference = readColorSchemePreference();
      setColorSchemePreference(preference);
      setResolvedColorScheme(resolveColorScheme(preference));
    }
    if (all || key === AUTO_UPDATE_LS_KEY) {
      setAutoUpdateEnabled(readAutoUpdateEnabled());
    }
  }, [
    fieldExtensionCatalogState.refresh,
    refreshAppCalendar,
    refreshMemberCatalog,
    refreshStatusCatalog,
    refreshColorCatalog,
  ]);

  useSharedSettingsRevision(refreshSharedSettings);

  useEffect(() => {
    void (async () => {
      try {
        await seedSampleMemberCatalogOnce(
          SAMPLE_MEMBERS_CATALOG_ID,
          sampleMembersJson(),
        );
      } catch (error) {
        console.warn("サンプルメンバー一覧の初期投入に失敗しました。", error);
        if (isTauri()) {
          void (async () => {
            try {
              await invoke("mcp_harness_gui_trace", {
                label: getCurrentWindow().label,
                phase: "member_seed",
                detail: `err=${error instanceof Error ? error.message : String(error)}`,
              });
            } catch {
              // 診断行の失敗は起動処理に影響させない
            }
          })();
        }
      }
      await adoptMemberCatalogIfPlainUnset(SAMPLE_MEMBERS_CATALOG_ID);
      await memberCatalogState.refresh();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 初回のみサンプルカタログを用意
  }, []);

  const blockDocumentEditsRef = useRef(false);
  const applyMergedDocumentRef = useRef<
    (
      document: ScheduleDocument,
    ) => { before: import("../core/schedule/history").DocumentSnapshot; after: import("../core/schedule/history").DocumentSnapshot } | null
  >(() => null);
  const externalReloadHistoryUndoRef = useRef<
    (landed: import("../core/schedule/history").DocumentSnapshot) => void
  >(() => {});
  const externalReloadHistoryRedoRef = useRef<
    (landed: import("../core/schedule/history").DocumentSnapshot) => void
  >(() => {});
  const explainOverlayRuntimeRef = useRef<{
    getPlanInput: () => import("../features/explain/model/explainOverlayLayout").PlanExplanationScrollInput | null;
    applyScroll: (
      plan: import("../features/explain/model/explainOverlayLayout").ExplanationScrollPlan,
    ) => void;
  } | null>(null);
  const explainOverlayLiveAnchorsRef = useRef<
    Map<ScheduleId, TaskBarAnchor>
  >(new Map());
  const bubbleMeasuredHeightsRef = useRef<Map<ScheduleId, number>>(new Map());
  const linkPolylinesRef = useRef<
    readonly import("../features/dependency-line/model/timelineLinkPolylines").TimelineLinkPolyline[]
  >([]);
  const schedule = useSchedule(
    SAMPLE_PROJECT_TITLE,
    initialSample.categories,
    initialSample.milestoneGroups,
    initialSample.milestones,
    rowHeight,
    displayMembers,
    !memberCatalogState.loading,
    blockDocumentEditsRef,
    (landed) => externalReloadHistoryUndoRef.current(landed),
    (landed) => externalReloadHistoryRedoRef.current(landed),
    displayStatuses,
    statusesReady,
    extensionFieldDefs,
    fieldExtensionCatalogSettled,
    explainOverlayRuntimeRef,
  );
  applyMergedDocumentRef.current = schedule.applyMergedDocument;
  const replaceScheduleDocumentRef = useRef(schedule.replaceScheduleDocument);
  replaceScheduleDocumentRef.current = schedule.replaceScheduleDocument;

  useEffect(() => {
    if (import.meta.env.MODE !== "manual-screenshot") return;
    const loadSample = (today: string) => {
      replaceScheduleDocumentRef.current(sampleScheduleDocument(today));
    };
    (
      window as Window & {
        __manualScreenshotLoadSampleForToday?: (today: string) => void;
      }
    ).__manualScreenshotLoadSampleForToday = loadSample;
    return () => {
      delete (
        window as Window & {
          __manualScreenshotLoadSampleForToday?: (today: string) => void;
        }
      ).__manualScreenshotLoadSampleForToday;
    };
  }, []);

  const {
    redo,
    undo,
    commitTitle,
    getCanonicalJson,
    getDocumentTitle,
    setTaskStart,
    setTaskEnd,
    visibleRows,
    moveTaskByDays,
    shiftTaskEndByDays,
    openAddCategoryAfter,
    openAddGroupToCategory,
    openAddGroupAfter,
    openDeleteHierarchy,
    setMilestoneGroupVisible,
    showOnlyMilestoneGroup,
    visibleMilestoneGroupIds,
    hiddenMilestoneIdSet,
    setMilestoneMarkVisible,
    showOnlyMilestoneMark,
  } = schedule;

  const [mcpPngUsesDocumentRows, setMcpPngUsesDocumentRows] = useState(false);
  const chartVisibleRows = mcpPngUsesDocumentRows
    ? schedule.visibleRows
    : schedule.displayVisibleRows;
  const prepareMcpPngCapture = useCallback(() => {
    flushSync(() => setMcpPngUsesDocumentRows(true));
  }, []);
  const finalizeMcpPngCapture = useCallback(() => {
    flushSync(() => setMcpPngUsesDocumentRows(false));
  }, []);

  useEffect(() => {
    const ids = new Set(schedule.milestones.map((milestone) => milestone.id));
    setMilestoneGuideLineIds((prev) => {
      let changed = false;
      const next = new Set<ScheduleId>();
      for (const id of prev) {
        if (ids.has(id)) next.add(id);
        else changed = true;
      }
      if (!changed && next.size === prev.size) return prev;
      return next;
    });
  }, [schedule.milestones]);

  const editableFieldDefs = extensionFieldDefs;

  const knownFieldKeys = useMemo(
    () => knownFieldKeysFromDefs(editableFieldDefs),
    [editableFieldDefs],
  );

  const catalogMismatch = useMemo(() => {
    const tasks = collectTasksFromDocument({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: schedule.title,
      categories: schedule.categories,
      milestoneGroups: schedule.milestoneGroups,
      milestones: schedule.milestones,
      levels: schedule.levels,
      outline: schedule.outline,
    });
    return catalogMismatchFlags(
      tasks,
      displayStatuses,
      displayMemberMap,
      knownFieldKeys,
      displayColors,
    );
  }, [
    displayColors,
    displayMemberMap,
    displayStatuses,
    knownFieldKeys,
    schedule.categories,
    schedule.levels,
    schedule.milestoneGroups,
    schedule.milestones,
    schedule.outline,
    schedule.title,
  ]);

  const catalogMismatchText = catalogMismatchBannerText(catalogMismatch);

  const catalogMismatchPrevRef = useRef<CatalogMismatchFlags | undefined>(
    undefined,
  );
  const [catalogMismatchAnnouncement, setCatalogMismatchAnnouncement] = useState<
    string | null
  >(null);

  useEffect(() => {
    const prev = catalogMismatchPrevRef.current;
    const prevActive =
      prev != null &&
      (prev.status || prev.assignee || prev.color || prev.fieldValues);
    const active =
      catalogMismatch.status ||
      catalogMismatch.assignee ||
      catalogMismatch.color ||
      catalogMismatch.fieldValues;
    if (
      prev?.status === catalogMismatch.status &&
      prev?.assignee === catalogMismatch.assignee &&
      prev?.color === catalogMismatch.color &&
      prev?.fieldValues === catalogMismatch.fieldValues
    ) {
      return;
    }
    catalogMismatchPrevRef.current = catalogMismatch;
    if (active) {
      setCatalogMismatchAnnouncement(catalogMismatchBannerText(catalogMismatch));
      return;
    }
    if (prevActive) {
      setCatalogMismatchAnnouncement(CATALOG_MISMATCH_CLEARED_ANNOUNCEMENT);
      return;
    }
    setCatalogMismatchAnnouncement(null);
  }, [catalogMismatch]);

  const hierarchyTopBanner =
    schedule.levels != null &&
    schedule.levels.length > 0 &&
    !schedule.hierarchyLayout.aligned
      ? "mismatch"
      : schedule.hierarchyLevelBanner
        ? "levels"
        : null;

  const showChartTopBanners =
    catalogMismatchText != null ||
    linkSourceId != null ||
    hierarchyTopBanner != null ||
    schedule.explanationSessionActive;

  useLayoutEffect(() => {
    const node = chartTopBannersRef.current;
    if (!node) {
      setChartTopBannerHeight(0);
      return;
    }
    const measure = () => {
      setChartTopBannerHeight(node.getBoundingClientRect().height);
    };
    measure();
    const observer = new ResizeObserver(() => measure());
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    showChartTopBanners,
    catalogMismatchText,
    hierarchyTopBanner,
    schedule.hierarchyLevelBanner,
    linkSourceId,
    linkError,
    schedule.explanationSessionActive,
  ]);

  const range = useMemo(
    () =>
      computeTimelineRange(
        schedule.categories,
        schedule.milestones,
        schedule.today,
        schedule.outline,
      ),
    [schedule.categories, schedule.milestones, schedule.today, schedule.outline],
  );

  const monthHeaderFontSize = 12 * (headerHeight / LAYOUT_HEADER_HEIGHT);

  const extraDaysForPxPerDay = useCallback(
    (px: number) =>
      extraTimelineDaysForRightEdge({
        timelineStart: range.timelineStart,
        baseTotalDays: range.totalDays,
        pxPerDay: px,
        tier: gridTier(px),
        milestoneGroups: schedule.milestoneGroups,
        milestones: schedule.milestonesForBandLayout,
        visibleGroupIds: schedule.visibleMilestoneGroupIds,
        hiddenMilestoneIds: schedule.hiddenMilestoneIdSet,
        milestoneFontSize,
        milestoneDiamondSize,
        monthHeaderFontSize,
        mode: "screen",
      }),
    [
      milestoneDiamondSize,
      milestoneFontSize,
      monthHeaderFontSize,
      range.timelineStart,
      range.totalDays,
      schedule.milestoneGroups,
      schedule.milestonesForBandLayout,
      schedule.visibleMilestoneGroupIds,
      schedule.hiddenMilestoneIdSet,
    ],
  );

  const [timelinePathEpoch, setTimelinePathEpoch] = useState(0);
  const view = useTimelineView(
    {
      timelineStart: range.timelineStart,
      baseTotalDays: range.totalDays,
    },
    timelineWidth,
    (pxPerDay) => {
      const band = milestoneBandHeightPx(
        schedule.milestoneGroups,
        schedule.milestonesForBandLayout,
        schedule.visibleMilestoneGroupIds,
        pxPerDay,
        milestoneFontSize,
        milestoneDiamondSize,
        milestoneLaneHeight,
        "screen",
        schedule.hiddenMilestoneIdSet,
      );
      const body = Math.max(
        120,
        timelineSlotHeight - headerHeight - band - chartTopBannerHeight,
      );
      const rows = chartVisibleRows;
      const contentHeight =
        rows.length === 0 ? 0 : rows[rows.length - 1].y + rowHeight;
      return Math.max(0, contentHeight - body);
    },
    schedule.today,
    timelinePathEpoch,
    schedule.diskEpoch,
    extraDaysForPxPerDay,
  );

  const milestoneBandLayout: MilestoneBandLayout = useMemo(
    () =>
      layoutMilestoneBand(
        schedule.milestoneGroups,
        schedule.milestonesForBandLayout,
        schedule.visibleMilestoneGroupIds,
        view.pxPerDay,
        milestoneFontSize,
        milestoneDiamondSize,
        milestoneLaneHeight,
        "screen",
        schedule.hiddenMilestoneIdSet,
      ),
    [
      milestoneDiamondSize,
      milestoneFontSize,
      milestoneLaneHeight,
      schedule.hiddenMilestoneIdSet,
      schedule.milestoneGroups,
      schedule.milestonesForBandLayout,
      schedule.visibleMilestoneGroupIds,
      view.pxPerDay,
    ],
  );
  const milestoneBandHeight = milestoneBandLayout.totalHeight;
  const toggleMilestoneGroupGuideLines = useCallback(
    (groupId: ScheduleId) => {
      const block = milestoneBandLayout.blocks.find(
        (item) => item.group.id === groupId,
      );
      if (block == null) return;
      setMilestoneGuideLineIds((prev) =>
        toggleMilestoneGuideLinesForGroup(
          prev,
          block.milestones.map((milestone) => milestone.id),
        ),
      );
    },
    [milestoneBandLayout.blocks],
  );
  const bodyHeight = Math.max(
    120,
    timelineSlotHeight -
      headerHeight -
      milestoneBandHeight -
      chartTopBannerHeight,
  );

  const {
    fitToWidth,
    setTierZoom,
    scrollToToday,
    panBy,
    scrollBy,
    tierLabel,
    handleWheel,
    xToDate,
    reveal,
    applyScrollPosition,
    pxPerDay,
    scrollX,
    scrollY,
    tier,
    dateToX,
    timelineStart: viewStart,
    totalDays: viewTotalDays,
    timelineEnd: viewTimelineEnd,
  } = view;

  useEffect(() => {
    if (import.meta.env.MODE !== "manual-screenshot") return;
    (
      window as Window & {
        __manualScreenshotScrollToToday?: () => void;
      }
    ).__manualScreenshotScrollToToday = () => {
      scrollToToday();
    };
    return () => {
      delete (
        window as Window & {
          __manualScreenshotScrollToToday?: () => void;
        }
      ).__manualScreenshotScrollToToday;
    };
  }, [scrollToToday]);

  const runExplainOverlayActionRef = useRef(schedule.runExplainOverlayAction);
  runExplainOverlayActionRef.current = schedule.runExplainOverlayAction;

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (
      window as Window & {
        __browserRegressionRunExplainOverlay?: (
          envelope: Record<string, unknown>,
        ) => { ok: true; text: string } | { ok: false; message: string };
      }
    ).__browserRegressionRunExplainOverlay = (envelope) =>
      runExplainOverlayActionRef.current(envelope);
    return () => {
      delete (
        window as Window & {
          __browserRegressionRunExplainOverlay?: unknown;
        }
      ).__browserRegressionRunExplainOverlay;
    };
  }, []);

  explainOverlayRuntimeRef.current = {
    getPlanInput: () => ({
      marks: [],
      visibleRows: chartVisibleRows,
      dateToX,
      pxPerDay,
      scrollX,
      scrollY,
      rowHeight,
      barHeight,
      bodyHeight,
      chartWidth: Math.max(200, timelineWidth),
      timelineStart: viewStart,
      totalDays: viewTotalDays,
      liveAnchors: explainOverlayLiveAnchorsRef.current,
      bubbles: schedule.bubbles,
    }),
    applyScroll: (plan) =>
      applyScrollPosition(plan.scrollX, plan.scrollY),
  };

  const filterAssigneeLabel = useMemo(
    () =>
      schedule.assigneeFilterOptions.find(
        (option) => option.id === schedule.filters.assignee,
      )?.label ?? null,
    [schedule.assigneeFilterOptions, schedule.filters.assignee],
  );

  const bumpWindowDisplayEpochRef = useRef(async () => {});
  const onSchedulePathOpened = useCallback((ctx: SchedulePathOpenContext) => {
    if (shouldBumpTimelinePathEpochOnOpen(ctx)) {
      setTimelinePathEpoch((epoch) => epoch + 1);
    }
    void bumpWindowDisplayEpochRef.current();
  }, []);

  const getWindowUiSnapshot = useCallback(
    () => ({
      pxPerDay: view.pxPerDay,
      scrollX: view.scrollX,
      scrollY: view.scrollY,
      selectedTaskIds: [...schedule.selectedTaskIds],
      lineageTaskId: schedule.lineageTaskId,
    }),
    [
      schedule.lineageTaskId,
      schedule.selectedTaskIds,
      view.pxPerDay,
      view.scrollX,
      view.scrollY,
    ],
  );

  const applyWindowUiState = useCallback(
    (
      state: import("../features/window/model/windowUiStateTypes").WindowUiStateRead,
      ctx: { previousPath: string | null; nextPath: string | null },
    ) => {
      const restores = fileBoundWindowUiRestores(ctx);
      const scroll = scrollAfterWindowUiRestore(
        { scrollX: state.scrollX ?? 0, scrollY: state.scrollY ?? 0 },
        ctx,
      );
      view.applyPersistedTimeline({
        pxPerDay: state.pxPerDay,
        scrollX: scroll.scrollX,
        scrollY: scroll.scrollY,
      });
      if (!restores) return;
      if (state.selectedTaskIds.length === 0) {
        schedule.clearSelection();
      } else {
        const anchor = state.selectedTaskIds[0]!;
        schedule.setTaskSelection({
          ids: state.selectedTaskIds,
          anchorId: anchor,
          activeId: anchor,
        });
      }
      schedule.setLineageTaskId(state.lineageTaskId);
    },
    [schedule, view],
  );

  const resetFileBoundView = useCallback(() => {
    schedule.setFilterViewState(defaultScheduleFilterViewState());
    schedule.clearSelection();
    schedule.clearLineage();
  }, [schedule.clearLineage, schedule.clearSelection, schedule.setFilterViewState]);

  const flushTitleEdit = useCallback(() => {
    titleEditHandleRef.current?.commitIfEditing();
  }, []);

  const showTitleBlankNotice = useCallback(() => {
    setTitleBlankNotice(null);
    requestAnimationFrame(() =>
      setTitleBlankNotice("タイトルは変更していません"),
    );
  }, []);

  const onCommitTitle = useCallback(
    (raw: string) => commitTitle(raw),
    [commitTitle],
  );

  const handleScheduleSaved = useCallback(() => {
    schedule.clearExplanationView();
    markSaveHintCompleted();
  }, [markSaveHintCompleted, schedule.clearExplanationView]);

  const windowAliveRef = useRef(true);
  const flushWindowDisplayOnQuitRef = useRef(async () => {});
  const cancelWindowDisplayPendingRef = useRef(async () => {});

  const getWindowDisplaySnapshot = useCallback((): WindowDisplayState => {
    const cache = getDesktopWindowDisplayCache();
    return {
      displayScale: displayScalePreferenceRef.current,
      rowDensity: rowDensityRef.current,
      bubbleBorderWidth: bubbleBorderWidthRef.current,
      showLightning: showLightningLineRef.current,
      sidebarColumns: sidebarColumnsRef.current,
      sidebarWidth: preferredSidebarWidthRef.current,
      excelColumns: cache?.excelColumns ?? readExcelExportColumns(),
      excelFieldColumns: cache?.excelFieldColumns ?? {},
    };
  }, []);

  const applyWindowDisplaySnapshot = useCallback(
    (state: WindowDisplayState) => {
      displayScalePreferenceRef.current = state.displayScale;
      setDisplayScalePreference(state.displayScale);
      setUiScale(
        resolveUiScale(
          window.innerWidth,
          window.innerHeight,
          state.displayScale,
        ),
      );
      rowDensityRef.current = state.rowDensity;
      setRowDensity(state.rowDensity);
      bubbleBorderWidthRef.current = state.bubbleBorderWidth;
      setBubbleBorderWidth(state.bubbleBorderWidth);
      showLightningLineRef.current = state.showLightning;
      setShowLightningLine(state.showLightning);
      sidebarColumnsRef.current = state.sidebarColumns;
      setSidebarColumns(state.sidebarColumns);
      preferredSidebarWidthRef.current = state.sidebarWidth;
      setPreferredSidebarWidth(state.sidebarWidth);
    },
    [],
  );

  const reportFileErrorRef = useRef<(message: string) => void>(() => {});
  const {
    recentFilesStore,
    setRecentFilesStore,
    refreshRecentFiles,
    clearRecentHistory,
  } = useRecentFiles((message) => reportFileErrorRef.current(message));

  const scheduleFile = useScheduleFile({
    title: schedule.title,
    categories: schedule.categories,
    milestoneGroups: schedule.milestoneGroups,
    milestones: schedule.milestones,
    levels: schedule.levels,
    outline: schedule.outline,
    connections: schedule.connections,
    bubbles: schedule.bubbles,
    replaceDocument: schedule.replaceDocument,
    applyMergedDocument: (document) => applyMergedDocumentRef.current(document),
    reloadDocumentFromDisk: schedule.reloadDocumentFromDisk,
    onSchedulePathOpened,
    getWindowUiSnapshot,
    applyWindowUiState,
    initialBaselineJson: INITIAL_BASELINE_JSON,
    hasOpenEditDialog:
      titleEditing ||
      detailPanelEditing ||
      connectionAddDialogOpen ||
      chartConnectionOtherId != null ||
      hierarchyLevelsOpen ||
      fieldExtensionEditorOverlay.open ||
      (statusEditorOverlayRef.current?.open ?? false) ||
      (colorEditorOverlayRef.current?.open ?? false) ||
      (memberEditorOverlayRef.current?.open ?? false) ||
      schedule.editingNoteTask != null ||
      schedule.editingMilestone != null ||
      schedule.editingHierarchyTarget != null ||
      schedule.addingHierarchyTarget != null ||
      schedule.outlineHeadingAddOpen ||
      schedule.deletingHierarchyTarget != null,
    blockDocumentEditsRef,
    setFilterViewState: schedule.setFilterViewState,
    getFilterViewState: schedule.getFilterViewState,
    knownMemberIds: schedule.knownMemberIds,
    memberCatalogSettled: !memberCatalogState.loading,
    fieldExtensionCatalogSettled,
    extraFieldDefs: extensionFieldDefs,
    sidebarReorderDragging,
    getCanonicalJson,
    getDocumentTitle,
    onRecentFilesStoreUpdated: setRecentFilesStore,
    onWorkspaceBindingChange: (binding) => {
      if (binding) setWorkspaceBinding(binding);
      else clearWorkspaceBinding();
    },
    getWorkspacePath: () => workspaceBindingRef.current?.workspacePath ?? null,
    onScheduleSaved: handleScheduleSaved,
    resetFileBoundView,
    onWindowCloseDisplayPersist: async ({ quitting }) => {
      if (quitting) {
        windowAliveRef.current = true;
        await flushWindowDisplayOnQuitRef.current();
      } else {
        windowAliveRef.current = false;
        await cancelWindowDisplayPendingRef.current();
      }
    },
  });

  const windowDisplayPersistence = useWindowDisplayPersistence({
    getSnapshot: getWindowDisplaySnapshot,
    applySnapshot: applyWindowDisplaySnapshot,
    setErrorMessageText: (message) => {
      if (message) scheduleFile.showError(message);
    },
    windowAliveRef,
  });
  flushWindowDisplayOnQuitRef.current = windowDisplayPersistence.flushOnQuit;
  cancelWindowDisplayPendingRef.current =
    windowDisplayPersistence.cancelPending;
  bumpWindowDisplayEpochRef.current =
    windowDisplayPersistence.invalidatePendingWrites;
  const scheduleWindowDisplayPersistRef = useRef(
    windowDisplayPersistence.schedulePersist,
  );
  scheduleWindowDisplayPersistRef.current =
    windowDisplayPersistence.schedulePersist;

  useEffect(() => {
    registerWindowDisplayPersistListener(() => {
      scheduleWindowDisplayPersistRef.current();
    });
    return () => registerWindowDisplayPersistListener(null);
  }, []);
  reportFileErrorRef.current = scheduleFile.showError;
  externalReloadHistoryUndoRef.current = scheduleFile.onHistoryUndoApplied;
  externalReloadHistoryRedoRef.current = scheduleFile.onHistoryRedoApplied;

  const handleWorkspaceBindingReloadRef = useRef(
    scheduleFile.handleWorkspaceBindingReload,
  );
  handleWorkspaceBindingReloadRef.current =
    scheduleFile.handleWorkspaceBindingReload;

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void listen<string>("workspace-reload", (event) => {
      if (workspaceBindingRef.current?.workspacePath !== event.payload) return;
      void handleWorkspaceBindingReloadRef.current(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, []);

  useWindowTitle(
    scheduleFile.displayFileName,
    scheduleFile.isDirty,
    isTauri() && !scheduleFile.startupContentReady,
  );

  const showScheduleBody = scheduleFile.startupContentReady;

  const showingBuiltInSample =
    scheduleFile.filePath == null &&
    scheduleFile.displayFileName === "サンプルデータ";
  const firstRunChrome = desktopFirstRunVisibility({
    desktopRuntime: isDesktopFirstRunRuntime(isTauri(), import.meta.env.MODE),
    dismissed: firstRunDismissed,
    checklist: firstRunChecklist,
    startupSettled: scheduleFile.startupSettled,
    saveHintCompleted,
    isDirty: scheduleFile.isDirty,
    commandKey,
    recentMenuEmpty: !hasRecentMenuItems(recentFilesStore),
  });
  const showFirstRunHintCard = firstRunChrome.showCard;
  const statusBarSaveHint = firstRunChrome.saveHint;
  const recentFilesMenuEmptyHint = firstRunChrome.recentEmptyHint;

  const onFirstRunOpenFile = useCallback(() => {
    flushTitleEdit();
    scheduleFile.requestOpen();
  }, [flushTitleEdit, scheduleFile]);

  const onFirstRunOpenGuide = useCallback(() => {
    openGuide();
  }, [openGuide]);

  const onFirstRunOpenMcpSettings = useCallback(() => {
    openFirstRunMcpSettings();
  }, [openFirstRunMcpSettings]);

  useEffect(() => {
    if (!scheduleFile.startupSettled) return;
    if (scheduleFile.filePath == null) {
      return;
    }
    markFirstRunStep("prepareSchedule");
    clearPrepareLlmStepsVisible();
    setPrepareLlmStepsVisible(false);
  }, [markFirstRunStep, scheduleFile.filePath, scheduleFile.startupSettled]);

  useEffect(() => {
    if (!guideOpen) return;
    markFirstRunStep("guide");
  }, [guideOpen, markFirstRunStep]);

  useEffect(() => {
    if (!settingsOpen || settingsSection !== "mcp") return;
    markFirstRunStep("mcp");
  }, [markFirstRunStep, settingsOpen, settingsSection]);

  const showUpdateToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => setToastMessage(null), 4000);
  }, []);

  const statusEditorOverlay = useStatusCatalogEditorOverlay({
    settings: statusCatalogState.settings,
    appliedCatalogId: workspaceBinding
      ? null
      : statusCatalogState.settings.selectedCatalogId,
    saveCatalog: statusCatalogState.saveCatalog,
    removeCatalog: statusCatalogState.removeCatalog,
    workspaceTarget: workspaceStatusEditTarget,
    onWorkspaceStatusesWritten: async () => {
      await reloadWorkspaceBinding();
    },
    onRemovedWhileEditing: () => {
      showUpdateToast(
        "編集していた一覧が設定で外されたため、編集を閉じました。",
      );
    },
    focusScheduleWindow: focusScheduleWindowViaTauri,
  });
  statusEditorOverlayRef.current = statusEditorOverlay;

  const colorEditorOverlay = useColorCatalogEditorOverlay({
    settings: colorCatalogState.settings,
    appliedCatalogId: workspaceBinding
      ? null
      : colorCatalogState.settings.selectedCatalogId,
    saveCatalog: colorCatalogState.saveCatalog,
    removeCatalog: colorCatalogState.removeCatalog,
    workspaceTarget: workspaceColorEditTarget,
    onWorkspaceColorsWritten: async () => {
      await reloadWorkspaceBinding();
    },
    onRemovedWhileEditing: () => {
      showUpdateToast(
        "編集していた一覧が設定で外されたため、編集を閉じました。",
      );
    },
    focusScheduleWindow: focusScheduleWindowViaTauri,
  });
  colorEditorOverlayRef.current = colorEditorOverlay;

  const memberEditorOverlay = useMemberCatalogEditorOverlay({
    settings: memberCatalogState.settings,
    appliedCatalogId: workspaceBinding
      ? null
      : memberCatalogState.settings.selectedCatalogId,
    saveCatalog: memberCatalogState.saveCatalog,
    removeCatalog: memberCatalogState.removeCatalog,
    workspaceTarget: workspaceMemberEditTarget,
    onWorkspaceMembersWritten: async () => {
      await reloadWorkspaceBinding();
    },
    onRemovedWhileEditing: () => {
      showUpdateToast(
        "編集していた一覧が設定で外されたため、編集を閉じました。",
      );
    },
    focusScheduleWindow: focusScheduleWindowViaTauri,
  });
  memberEditorOverlayRef.current = memberEditorOverlay;

  useEffect(() => {
    if (!openColorCatalogEditorAfterWorkspaceCreate) return;
    if (!workspaceColorEditTarget) return;
    setOpenColorCatalogEditorAfterWorkspaceCreate(false);
    setSettingsOpen(false);
    colorEditorOverlay.openEditor();
  }, [
    colorEditorOverlay.openEditor,
    openColorCatalogEditorAfterWorkspaceCreate,
    workspaceColorEditTarget,
  ]);

  const handleStatusCatalogImport = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await statusCatalogState.importCatalog(catalogId, contents, overwrite);
      statusEditorOverlayRef.current?.notifyExternalCatalogImport(catalogId);
    },
    [statusCatalogState.importCatalog],
  );

  const handleCreateWorkspaceEditableFieldExtension = useCallback(async () => {
    if (!workspaceBinding) return;
    if (workspaceBinding.editableFieldExtension.kind !== "unset") return;
    const usedIds = [
      ...workspacePinnedFieldExtensionPluginIds(workspaceBinding.fieldExtensions),
    ];
    const pluginId = nextFieldExtensionCatalogId(usedIds);
    const document = newEmptyExtensionDocument(pluginId);
    const relativeFileName = `${pluginId}.fields.json`;
    await createWorkspaceEditableFieldExtension(
      workspaceBinding.workspacePath,
      relativeFileName,
      fieldExtensionDocumentToJson(document),
    );
    await reloadWorkspaceBinding();
  }, [reloadWorkspaceBinding, workspaceBinding]);

  const handleDeleteWorkspaceEditableFieldExtension = useCallback(async () => {
    if (!workspaceBinding) return;
    await deleteWorkspaceEditableFieldExtension(workspaceBinding.workspacePath);
    await reloadWorkspaceBinding();
  }, [reloadWorkspaceBinding, workspaceBinding]);

  const handleClearWorkspaceEditableFieldExtension = useCallback(async () => {
    if (!workspaceBinding) return;
    await clearWorkspaceEditableFieldExtension(workspaceBinding.workspacePath);
    await reloadWorkspaceBinding();
  }, [reloadWorkspaceBinding, workspaceBinding]);

  const handleStatusCatalogDelete = useCallback(
    async (catalogId: string) => {
      await statusCatalogState.removeCatalog(catalogId);
      statusEditorOverlayRef.current?.notifyExternalCatalogRemoved(catalogId);
    },
    [statusCatalogState.removeCatalog],
  );

  const handleColorCatalogImport = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await colorCatalogState.importCatalog(catalogId, contents, overwrite);
      colorEditorOverlayRef.current?.notifyExternalCatalogImport(catalogId);
    },
    [colorCatalogState.importCatalog],
  );

  const handleColorCatalogDelete = useCallback(
    async (catalogId: string) => {
      await colorCatalogState.removeCatalog(catalogId);
      colorEditorOverlayRef.current?.notifyExternalCatalogRemoved(catalogId);
    },
    [colorCatalogState.removeCatalog],
  );

  const handleMemberCatalogImport = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await memberCatalogState.importCatalog(catalogId, contents, overwrite);
      memberEditorOverlayRef.current?.notifyExternalCatalogImport(catalogId);
    },
    [memberCatalogState.importCatalog],
  );

  const handleMemberCatalogDelete = useCallback(
    async (catalogId: string) => {
      await memberCatalogState.removeCatalog(catalogId);
      memberEditorOverlayRef.current?.notifyExternalCatalogRemoved(catalogId);
    },
    [memberCatalogState.removeCatalog],
  );

  const handleCreateWorkspaceColorsCatalog = useCallback(async () => {
    if (!workspaceBinding) return;
    if (workspaceBinding.document.colors != null) return;
    if (workspaceColorsError(workspaceBinding.colors)) return;
    const doc = starterColorCatalogDocument();
    const contents = colorsToJson(doc.colors);
    await createWorkspaceColorsCatalog(
      workspaceBinding.workspacePath,
      "colors.json",
      contents,
    );
    await reloadWorkspaceBinding();
    setOpenColorCatalogEditorAfterWorkspaceCreate(true);
  }, [reloadWorkspaceBinding, workspaceBinding]);

  const collectWorkspaceExportBundle = useCallback(async () => {
    const scheduleContents = getCanonicalJson();
    const scheduleFileName = safeScheduleJsonFilename(scheduleFile.filePath);

    const readSidecar = async (
      path: string | null,
      maxBytes: number,
    ): Promise<string | null> => {
      if (!path || !isTauri()) return null;
      try {
        const text = await readJsonFileLimitedViaTauri(path, maxBytes);
        return text.endsWith("\n") ? text : `${text}\n`;
      } catch {
        return null;
      }
    };
    const sidecarFileName = (path: string | null, fallback: string) =>
      path ? (scheduleJsonFilename(path) ?? fallback) : fallback;

    if (workspaceBinding) {
      let membersContents: string | null = null;
      let membersFileName: string | null = null;
      if (
        workspaceBinding.members.kind === "loaded" &&
        workspaceBinding.resolved.membersPath
      ) {
        membersContents = await readSidecar(
          workspaceBinding.resolved.membersPath,
          WORKSPACE_MEMBERS_MAX_BYTES,
        );
        membersFileName = sidecarFileName(
          workspaceBinding.resolved.membersPath,
          "members.json",
        );
      }
      let calendarContents: string | null = null;
      let calendarFileName: string | null = null;
      if (
        workspaceBinding.calendar.kind === "loaded" &&
        workspaceBinding.resolved.calendarPath
      ) {
        calendarContents = await readSidecar(
          workspaceBinding.resolved.calendarPath,
          WORKSPACE_CALENDAR_MAX_BYTES,
        );
        calendarFileName = sidecarFileName(
          workspaceBinding.resolved.calendarPath,
          "calendar.json",
        );
      }
      let statusesContents: string | null = null;
      let statusesFileName: string | null = null;
      if (
        workspaceBinding.statuses.kind === "loaded" &&
        workspaceBinding.resolved.statusesPath
      ) {
        statusesContents = await readSidecar(
          workspaceBinding.resolved.statusesPath,
          WORKSPACE_STATUSES_MAX_BYTES,
        );
        statusesFileName = sidecarFileName(
          workspaceBinding.resolved.statusesPath,
          "statuses.json",
        );
      }
      let colorsContents: string | null = null;
      let colorsFileName: string | null = null;
      if (
        workspaceBinding.colors.kind === "loaded" &&
        workspaceBinding.resolved.colorsPath
      ) {
        colorsContents = await readSidecar(
          workspaceBinding.resolved.colorsPath,
          WORKSPACE_COLORS_MAX_BYTES,
        );
        colorsFileName = sidecarFileName(
          workspaceBinding.resolved.colorsPath,
          "colors.json",
        );
      }
      const fieldExtensions: FieldExtensionExportFile[] = [];
      if (workspaceBinding.fieldExtensions.kind === "loaded") {
        const paths = workspaceBinding.resolved.fieldExtensionPaths;
        for (let i = 0; i < workspaceBinding.fieldExtensions.documents.length; i++) {
          const doc = workspaceBinding.fieldExtensions.documents[i];
          const path = paths[i];
          if (!path) continue;
          const contents = await readSidecar(
            path,
            WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES,
          );
          if (!contents) continue;
          const tooLarge = fieldExtensionExportTooLargeMessage(contents);
          if (tooLarge) throw tooLarge;
          fieldExtensions.push({
            fileName: sidecarFileName(path, `${doc.id}.fields.json`),
            contents,
          });
        }
      }
      if (workspaceBinding.editableFieldExtension.kind === "loaded") {
        const path = workspaceBinding.resolved.editableFieldExtensionPath;
        if (path) {
          const contents = await readSidecar(
            path,
            WORKSPACE_FIELD_EXTENSIONS_MAX_BYTES,
          );
          if (contents) {
            const tooLarge = fieldExtensionExportTooLargeMessage(contents);
            if (tooLarge) throw tooLarge;
            fieldExtensions.push({
              fileName: sidecarFileName(
                path,
                `${workspaceBinding.editableFieldExtension.document.id}.fields.json`,
              ),
              contents,
            });
          }
        }
      }
      return {
        scheduleContents,
        scheduleFileName,
        membersContents,
        membersFileName,
        calendarContents,
        calendarFileName,
        statusesContents,
        statusesFileName,
        colorsContents,
        colorsFileName,
        fieldExtensions,
      };
    }

    let membersContents: string | null = null;
    let membersFileName: string | null = null;
    const selectedId = memberCatalogState.settings.selectedCatalogId;
    if (selectedId) {
      const text = await invoke<string | null>("read_member_catalog", {
        catalogId: selectedId,
      });
      if (text) {
        membersContents = text.endsWith("\n") ? text : `${text}\n`;
        const label = memberCatalogState.selectedCatalogLabel ?? selectedId;
        membersFileName = `${label}.members.json`;
      }
    }
    let calendarContents: string | null = null;
    let calendarFileName: string | null = null;
    const selectedCalendarId = appCalendarState.settings.selectedCatalogId;
    if (selectedCalendarId) {
      const text = await invoke<string | null>("read_calendar_catalog", {
        catalogId: selectedCalendarId,
      });
      if (text) {
        calendarContents = text.endsWith("\n") ? text : `${text}\n`;
        const label =
          appCalendarState.selectedCatalogLabel ?? selectedCalendarId;
        calendarFileName = label.endsWith(".json")
          ? label
          : `${label}.calendar.json`;
      }
    }
    let statusesContents: string | null = null;
    let statusesFileName: string | null = null;
    const selectedStatusId = statusCatalogState.settings.selectedCatalogId;
    if (selectedStatusId) {
      const text = await invoke<string | null>("read_status_catalog", {
        catalogId: selectedStatusId,
      });
      if (text) {
        statusesContents = text.endsWith("\n") ? text : `${text}\n`;
        const label = statusCatalogState.selectedCatalogLabel ?? selectedStatusId;
        statusesFileName = label.endsWith(".json")
          ? label
          : `${label}.statuses.json`;
      }
    }
    let colorsContents: string | null = null;
    let colorsFileName: string | null = null;
    const selectedColorId = colorCatalogState.settings.selectedCatalogId;
    if (selectedColorId) {
      const text = await invoke<string | null>("read_color_catalog", {
        catalogId: selectedColorId,
      });
      if (text) {
        colorsContents = text.endsWith("\n") ? text : `${text}\n`;
        const label = colorCatalogState.selectedCatalogLabel ?? selectedColorId;
        colorsFileName = label.endsWith(".json")
          ? label
          : `${label}.colors.json`;
      }
    }
    const selectedExtensionIds =
      fieldExtensionCatalogState.settings.selectedCatalogIds;
    const extensionContentsById: Record<string, string | null> = {};
    for (const catalogId of selectedExtensionIds) {
      const text = await invoke<string | null>("read_field_extension_catalog", {
        catalogId,
      });
      extensionContentsById[catalogId] = text;
    }
    const fieldExtensions = buildFieldExtensionExportFiles(
      selectedExtensionIds,
      extensionContentsById,
    );
    for (const entry of fieldExtensions) {
      const tooLarge = fieldExtensionExportTooLargeMessage(entry.contents);
      if (tooLarge) {
        throw tooLarge;
      }
    }
    return {
      scheduleContents,
      scheduleFileName,
      membersContents,
      membersFileName,
      calendarContents,
      calendarFileName,
      statusesContents,
      statusesFileName,
      colorsContents,
      colorsFileName,
      fieldExtensions,
    };
  }, [
    appCalendarState.settings.selectedCatalogId,
    appCalendarState.selectedCatalogLabel,
    colorCatalogState.selectedCatalogLabel,
    colorCatalogState.settings.selectedCatalogId,
    fieldExtensionCatalogState.settings.selectedCatalogIds,
    getCanonicalJson,
    memberCatalogState.selectedCatalogLabel,
    memberCatalogState.settings.selectedCatalogId,
    scheduleFile.filePath,
    statusCatalogState.selectedCatalogLabel,
    statusCatalogState.settings.selectedCatalogId,
    workspaceBinding,
  ]);

  const handleExportWorkspace = useCallback(async () => {
    if (!isTauri() || workspaceBinding) return;
    try {
      const bundle = await collectWorkspaceExportBundle();
      await exportWorkspaceBundleViaTauri(bundle);
      const parts = [
        "設定ファイルを書き出しました。このウィンドウはアプリの設定のままです。",
      ];
      if (!bundle.membersContents) {
        parts.push("メンバーは未選択のため書いていません。");
      }
      if (!bundle.calendarContents) {
        parts.push("稼働日は未設定のため書いていません。");
      }
      if (!bundle.statusesContents) {
        parts.push("ステータスは組み込みの三件のため書いていません。");
      }
      if (!bundle.colorsContents) {
        parts.push("色は未選択のため書いていません。");
      }
      if (bundle.fieldExtensions.length === 0) {
        parts.push("拡張項目は選んでいないため書いていません。");
      }
      showUpdateToast(parts.join(" "));
    } catch (error) {
      const message =
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "書き出しに失敗しました。";
      scheduleFile.showError(message, "書き出しに失敗しました");
    }
  }, [collectWorkspaceExportBundle, scheduleFile.showError, showUpdateToast, workspaceBinding]);

  const setScheduleFileBusy = scheduleFile.setFileBusy;

  const catalogDraftBlocksWorkspaceSave = useCallback(() => {
    return (
      (memberEditorOverlay.open && memberEditorOverlay.dirty) ||
      (statusEditorOverlay.open && statusEditorOverlay.dirty) ||
      (colorEditorOverlay.open && colorEditorOverlay.dirty) ||
      (fieldExtensionEditorOverlay.open && fieldExtensionEditorOverlay.dirty)
    );
  }, [
    colorEditorOverlay.dirty,
    colorEditorOverlay.open,
    fieldExtensionEditorOverlay.dirty,
    fieldExtensionEditorOverlay.open,
    memberEditorOverlay.dirty,
    memberEditorOverlay.open,
    statusEditorOverlay.dirty,
    statusEditorOverlay.open,
  ]);

  const saveCurrentWindowWorkspace = useCallback(
    async (absolutePath: string | null): Promise<{ ok: boolean; text?: string; message?: string }> => {
      if (!isTauri()) {
        return { ok: false, message: "ブラウザ版では設定ファイルを保存できません。" };
      }
      const schedulePath = scheduleFile.filePath;
      const ready = assessWorkspaceSaveReady({
        filePath: schedulePath,
        isDirty: scheduleFile.isDirty,
        statusTag:
          schedulePath == null && !scheduleFile.isDirty ? "sample" : "saved",
        catalogDraftOpen: catalogDraftBlocksWorkspaceSave(),
      });
      if (!ready.ok) {
        return { ok: false, message: ready.message };
      }
      if (!schedulePath) {
        return {
          ok: false,
          message:
            "スケジュールがまだファイルに保存されていないため、設定ファイルを保存できません。先にスケジュールを保存してください。",
        };
      }
      setScheduleFileBusy(true);
      try {
        let workspacePath = absolutePath;
        if (!workspacePath) {
          const suggested = workspaceSaveDefaultSuggestedName(
            workspaceBinding != null,
            workspaceBinding?.workspacePath ?? null,
          );
          const directory = workspaceSaveDefaultDirectory(
            workspaceBinding != null,
            workspaceBinding?.workspacePath ?? null,
            schedulePath,
          );
          workspacePath = await pickWorkspaceSavePathViaTauri({
            suggestedName: suggested,
            directory,
          });
          if (!workspacePath) {
            return { ok: true, text: "" };
          }
        }
        const slots = await collectWorkspaceSaveSlots({
          workspaceBinding,
          selectedMemberCatalogId:
            memberCatalogState.settings.selectedCatalogId,
          selectedStatusCatalogId:
            statusCatalogState.settings.selectedCatalogId,
          selectedColorCatalogId: colorCatalogState.settings.selectedCatalogId,
          selectedCalendarCatalogId:
            appCalendarState.settings.selectedCatalogId,
          selectedFieldExtensionIds:
            fieldExtensionCatalogState.settings.selectedCatalogIds,
        });
        const readFileText = async (path: string) => {
          try {
            return await readJsonFileLimitedViaTauri(path, MAX_SCHEDULE_BYTES);
          } catch (error) {
            if (errorMessage(error, "") === SCHEDULE_FILE_NOT_FOUND) {
              return null;
            }
            throw error;
          }
        };
        const planned = await planWorkspaceSave({
          workspaceAbsolutePath: workspacePath,
          scheduleAbsolutePath: schedulePath,
          ...slots,
          readFileText,
        });
        if (!planned.ok) {
          return { ok: false, message: planned.message };
        }
        const wasBound = workspaceBinding != null;
        try {
          await saveWorkspaceAtPathViaTauri({
            workspacePath: planned.workspaceAbsolutePath,
            workspaceText: planned.workspaceText,
            schedulePath: planned.scheduleAbsolutePath,
            copies: planned.copies.map((copy) => ({
              path: copy.absolutePath,
              contents: copy.contents,
            })),
            wasBound,
          });
        } catch (error) {
          return {
            ok: false,
            message: errorMessage(error, "設定ファイルを保存できませんでした。"),
          };
        }
        const loaded = await loadWorkspaceBinding(
          planned.workspaceAbsolutePath,
          planned.workspaceText,
        );
        if (!loaded.ok) {
          return {
            ok: false,
            message: `${WORKSPACE_SAVE_BIND_FAILED_PREFIX}${loaded.message}`,
          };
        }
        let scheduleBytes: string;
        try {
          scheduleBytes = await readJsonFileLimitedViaTauri(
            planned.scheduleAbsolutePath,
            MAX_SCHEDULE_BYTES,
          );
        } catch (error) {
          return {
            ok: false,
            message: `${WORKSPACE_SAVE_BIND_FAILED_PREFIX}${errorMessage(error, "")}`,
          };
        }
        try {
          await acceptOpenedWorkspaceViaTauri(
            planned.workspaceAbsolutePath,
            planned.scheduleAbsolutePath,
            scheduleBytes,
          );
        } catch (error) {
          return {
            ok: false,
            message: `${WORKSPACE_SAVE_BIND_FAILED_PREFIX}${errorMessage(error, "")}`,
          };
        }
        setWorkspaceBinding(loaded.binding);
        void recordRecentWorkspaceViaTauri(planned.workspaceAbsolutePath).catch(
          () => undefined,
        );
        showUpdateToast(WORKSPACE_SAVE_SUCCESS_TOAST);
        return { ok: true, text: WORKSPACE_SAVE_MCP_SUCCESS };
      } finally {
        setScheduleFileBusy(false);
      }
    },
    [
      appCalendarState.settings.selectedCatalogId,
    appCalendarState.selectedCatalogLabel,
      catalogDraftBlocksWorkspaceSave,
      colorCatalogState.settings.selectedCatalogId,
      fieldExtensionCatalogState.settings.selectedCatalogIds,
      memberCatalogState.settings.selectedCatalogId,
      scheduleFile.filePath,
      scheduleFile.isDirty,
      setScheduleFileBusy,
      setWorkspaceBinding,
      showUpdateToast,
      statusCatalogState.settings.selectedCatalogId,
      workspaceBinding,
    ],
  );

  const showFileError = scheduleFile.showError;
  const handleSaveWorkspace = useCallback(async () => {
    const result = await saveCurrentWindowWorkspace(null);
    if (!result.ok && result.message) {
      showFileError(result.message, WORKSPACE_SAVE_ERROR_TITLE);
    }
  }, [saveCurrentWindowWorkspace, showFileError]);

  const showReplaceScreenToast = useCallback(() => {
    setToastMessage("画面を置き換えました");
    window.setTimeout(() => setToastMessage(null), 4000);
  }, []);

  const completeReplaceDuringConflictReloadRef = useRef(
    scheduleFile.completeReplaceDuringConflictReload,
  );
  completeReplaceDuringConflictReloadRef.current =
    scheduleFile.completeReplaceDuringConflictReload;

  const [chartBarDragging, setChartBarDragging] = useState(false);
  const [speechBubbleTextEditing, setSpeechBubbleTextEditing] = useState(false);
  const [speechBubbleDragging, setSpeechBubbleDragging] = useState(false);
  const speechBubbleDiscardInProgressRef = useRef<(() => void) | null>(null);

  const mcpUiBlocking = useCallback(() => {
    const assessment = scheduleFile.externalReloadAssessment;
    const externalReloadConflictDialogOpen =
      scheduleFile.externalReloadOpen &&
      assessment?.kind === "blocked" &&
      assessment.conflictLines.length > 0;
    return assessMcpUiBlocking({
      fileBusy: scheduleFile.fileBusy,
      titleEditing,
      detailPanelEditing,
      scheduleInlineEditing:
        schedule.editingNoteTask != null ||
        schedule.editingMilestone != null ||
        schedule.editingHierarchyTarget != null ||
        schedule.addingHierarchyTarget != null ||
        schedule.outlineHeadingAddOpen ||
        schedule.deletingHierarchyTarget != null,
      reorderDragging: schedule.reorderPreview != null,
      sidebarReorderDragging,
      chartBarDragging,
      speechBubbleTextEditing,
      speechBubbleDragging,
      modalDialogOpen:
        settingsOpen ||
        exportOpen ||
        guideOpen ||
        shortcutsOpen ||
        connectionAddDialogOpen ||
        chartConnectionOtherId != null ||
        hierarchyLevelsOpen ||
        commandPaletteOpen ||
        fieldExtensionEditorOverlay.open ||
        (statusEditorOverlayRef.current?.open ?? false) ||
        (colorEditorOverlayRef.current?.open ?? false) ||
        (memberEditorOverlayRef.current?.open ?? false) ||
        schedule.duplicatingTask != null,
      externalReloadConflictDialogOpen,
    });
  }, [
    detailPanelEditing,
    titleEditing,
    schedule.addingHierarchyTarget,
    schedule.outlineHeadingAddOpen,
    schedule.deletingHierarchyTarget,
    schedule.editingHierarchyTarget,
    schedule.editingMilestone,
    schedule.editingNoteTask,
    schedule.reorderPreview,
    scheduleFile.externalReloadAssessment,
    scheduleFile.externalReloadOpen,
    scheduleFile.fileBusy,
    sidebarReorderDragging,
    chartBarDragging,
    speechBubbleDragging,
    speechBubbleTextEditing,
  ]);

  const mcpReplaceUiBlocking = useCallback(() => {
    const assessment = scheduleFile.externalReloadAssessment;
    const externalReloadConflictDialogOpen =
      scheduleFile.externalReloadOpen &&
      assessment?.kind === "blocked" &&
      assessment.conflictLines.length > 0;
    return assessMcpReplaceUiBlocking({
      fileBusy: scheduleFile.fileBusy,
      titleEditing,
      detailPanelEditing,
      scheduleInlineEditing:
        schedule.editingNoteTask != null ||
        schedule.editingMilestone != null ||
        schedule.editingHierarchyTarget != null ||
        schedule.addingHierarchyTarget != null ||
        schedule.outlineHeadingAddOpen ||
        schedule.deletingHierarchyTarget != null,
      reorderDragging: schedule.reorderPreview != null,
      sidebarReorderDragging,
      chartBarDragging,
      speechBubbleTextEditing,
      speechBubbleDragging,
      modalDialogOpen:
        settingsOpen ||
        exportOpen ||
        guideOpen ||
        shortcutsOpen ||
        connectionAddDialogOpen ||
        chartConnectionOtherId != null ||
        hierarchyLevelsOpen ||
        commandPaletteOpen ||
        fieldExtensionEditorOverlay.open ||
        (statusEditorOverlayRef.current?.open ?? false) ||
        (colorEditorOverlayRef.current?.open ?? false) ||
        (memberEditorOverlayRef.current?.open ?? false) ||
        schedule.duplicatingTask != null,
      externalReloadConflictDialogOpen,
    });
  }, [
    detailPanelEditing,
    titleEditing,
    schedule.addingHierarchyTarget,
    schedule.outlineHeadingAddOpen,
    schedule.deletingHierarchyTarget,
    schedule.editingHierarchyTarget,
    schedule.editingMilestone,
    schedule.editingNoteTask,
    schedule.reorderPreview,
    scheduleFile.externalReloadAssessment,
    scheduleFile.externalReloadOpen,
    scheduleFile.fileBusy,
    sidebarReorderDragging,
    chartBarDragging,
    speechBubbleDragging,
    speechBubbleTextEditing,
  ]);

  const onReplaceScheduleApplied = useCallback(
    (result: ReplaceScheduleDocumentResult) => {
      if (result.outcome !== "applied") return;
      const assessment = scheduleFile.externalReloadAssessment;
      const conflictOpen =
        scheduleFile.externalReloadOpen &&
        assessment?.kind === "blocked" &&
        assessment.conflictLines.length > 0;
      if (conflictOpen) {
        completeReplaceDuringConflictReloadRef.current({
          before: result.before,
          after: result.after,
        });
        const sameAsBaseline = result.screenJson === scheduleFile.baselineJson;
        setToastMessage(
          sameAsBaseline
            ? REPLACE_SCHEDULE_APPLIED_BASELINE_SAME_TOAST
            : REPLACE_SCHEDULE_APPLIED_TOAST,
        );
        window.setTimeout(() => setToastMessage(null), 4000);
        return;
      }
      showReplaceScreenToast();
    },
    [
      scheduleFile.baselineJson,
      scheduleFile.externalReloadAssessment,
      scheduleFile.externalReloadOpen,
      showReplaceScreenToast,
    ],
  );

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const {
    uiState: updateUiState,
    showCornerNotice,
    requestManualUpdateCheck,
    onLater: onUpdateLater,
    beginInstall: onUpdateInstall,
    dismissUpdateInfo,
    offerLiveAnnouncementKey,
    registerOfferAnnouncement,
    markOfferAnnounced,
  } = useAppUpdateFlow({
    startupSettled: scheduleFile.startupSettled,
    settingsOpen,
    settingsSection,
    storeDistribution,
    onCloseSettings: closeSettings,
    onUpdateToast: showUpdateToast,
    prepareForApplicationUpdate: scheduleFile.prepareForApplicationUpdate,
    onUpdatePromptCancel: scheduleFile.onUpdatePromptCancel,
    readFocusedWindowLabel: readFocusedWindowLabelViaTauri,
    isAnyScheduleWindowFocused: isAnyScheduleWindowFocusedViaTauri,
    listOpenWindowLabels: listOpenWindowLabelsViaTauri,
    reportStartupSettled: reportStartupSettledViaTauri,
  });

  const handleSettingsClose = useCallback(() => {
    if (
      settingsSection === "updates" &&
      updateUiState.phase === "info" &&
      !updateUiState.infoEphemeral
    ) {
      dismissUpdateInfo();
    }
    setSettingsOpen(false);
  }, [dismissUpdateInfo, settingsSection, updateUiState]);

  useEffect(() => {
    if (!isTauri()) return;
    void readStoreDistribution().then(setStoreDistribution);
  }, []);

  const handleCheckForUpdates = useCallback(
    (inSettings = false) => {
      requestManualUpdateCheck(inSettings);
    },
    [requestManualUpdateCheck],
  );

  const handleSaveBetaInstaller = useCallback(async () => {
    if (!isTauri() || storeDistribution) return;
    if (updateUiState.phase === "installing") return;
    const previousLine = betaInstallerStatusLine;
    setBetaInstallerStatusLine(null);
    try {
      const raw = await getVersion();
      const installed =
        normalizeVersionLabel(raw) ?? raw.replace(/^[vV]/, "");
      const tags = await fetchBetaReleaseTagsViaTauri();
      const version = pickSaveableBetaVersion(installed, tags);
      if (!version) {
        setBetaInstallerStatusLine("公開中の Pre-release はありません");
        return;
      }
      const saved = await saveBetaInstallerViaTauri(version);
      if (saved) {
        setBetaInstallerStatusLine(saved);
      } else {
        setBetaInstallerStatusLine(previousLine);
      }
    } catch {
      setBetaInstallerStatusLine("Pre-release の取得に失敗しました");
    }
  }, [betaInstallerStatusLine, storeDistribution, updateUiState.phase]);

  const updateCornerMessage =
    updateUiState.phase === "checking"
      ? "確認しています"
      : updateUiState.message ?? "";

  const updateCornerMode =
    updateUiState.phase === "offer"
      ? "offer"
      : updateUiState.phase === "installing"
        ? "installing"
        : "info";

  useEffect(() => {
    if (!scheduleFile.reloadNotice) return;
    setToastMessage("ファイルを反映しました");
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [scheduleFile.reloadNotice]);

  useEffect(() => {
    if (!scheduleFile.mergeNotice) return;
    setToastMessage("両方の変更を画面へ反映しました");
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [scheduleFile.mergeNotice]);

  const peerNoticeMessage = useMemo(() => {
    const notice = scheduleFile.peerNotice.peerNotice;
    if (!notice) return null;
    const statusLabel = notice.status === "applied" ? "反映した" : "確認待ち";
    return `${notice.fileName} — ${statusLabel}`;
  }, [scheduleFile.peerNotice.peerNotice]);

  const ephemeralToastBottom =
    showCornerNotice && updateOfferHeight > 0
      ? `calc(36px * var(--s) + ${updateOfferHeight}px + 8px * var(--s))`
      : showCornerNotice
        ? `calc(110px * var(--s))`
        : peerNoticeMessage
          ? `calc(72px * var(--s))`
          : undefined;

  const peerToastBottom =
    showCornerNotice && updateOfferHeight > 0 && toastMessage
      ? `calc(36px * var(--s) + ${updateOfferHeight}px + 8px * var(--s) + 40px * var(--s))`
      : showCornerNotice
        ? `calc(110px * var(--s))`
        : `calc(72px * var(--s))`;

  const diffPanelInset =
    !diffStrip.visible
      ? "0px"
      : diffPanelExpanded || diffStrip.kind === "empty"
        ? `calc(320px * var(--s))`
        : `calc(28px * var(--s))`;

  const { visibleTaskCount, totalTaskCount } = useMemo(() => {
    const total = collectTasksFromDocument({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: schedule.title,
      categories: schedule.categories,
      milestoneGroups: schedule.milestoneGroups,
      milestones: schedule.milestones,
      levels: schedule.levels,
      outline: schedule.outline,
    }).length;
    const visible = chartVisibleRows.filter(
      (row) => row.type === "task" && row.explanationTrial == null,
    ).length;
    return { visibleTaskCount: visible, totalTaskCount: total };
  }, [
    schedule.categories,
    schedule.levels,
    schedule.milestoneGroups,
    schedule.milestones,
    schedule.outline,
    schedule.title,
    chartVisibleRows,
  ]);

  const documentTasks = useMemo(
    () =>
      collectTasksFromDocument({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: schedule.title,
        categories: schedule.categories,
        milestoneGroups: schedule.milestoneGroups,
        milestones: schedule.milestones,
        levels: schedule.levels,
        outline: schedule.outline,
      }),
    [
      schedule.categories,
      schedule.levels,
      schedule.milestoneGroups,
      schedule.milestones,
      schedule.outline,
      schedule.title,
    ],
  );

  const {
    categories,
    selectedTaskId,
    openEditDialog,
    openDuplicateDialog,
    milestones,
    openMilestoneEdit,
    openTaskNoteDialog,
    clearLineage,
    showLineage,
    lineageTask,
    addPredecessorLink,
    removePredecessorLink,
    addTaskConnection,
    updateTaskConnectionLabel,
    removeTaskConnection,
    setTaskConfidence,
    setMilestoneConfidence,
    openAddOutlineSiblingAfter,
    openAddOutlineChild,
    canDeleteOutlineBranch,
    levels,
    outline,
    hierarchyLayout,
  } = schedule;

  const addTopLevelMenuLabel = useMemo(
    () => addTopLevelMenuLabelFromLayout(schedule.hierarchyLayoutForMenus),
    [schedule.hierarchyLayoutForMenus],
  );
  const {
    fileBusy,
    requestOpen,
    requestOpenFromRecent,
    requestOpenInNewWindow,
    save,
  } = scheduleFile;

  const requestOpenWithTitleFlush = useCallback(() => {
    flushTitleEdit();
    requestOpen();
  }, [flushTitleEdit, requestOpen]);

  const requestOpenFromRecentWithTitleFlush = useCallback(
    (path: string) => {
      flushTitleEdit();
      requestOpenFromRecent(path);
    },
    [flushTitleEdit, requestOpenFromRecent],
  );

  const requestOpenInNewWindowWithTitleFlush = useCallback(() => {
    flushTitleEdit();
    requestOpenInNewWindow();
  }, [flushTitleEdit, requestOpenInNewWindow]);

  const handleClearRecentHistory = useCallback(() => {
    void clearRecentHistory();
  }, [clearRecentHistory]);

  const saveWithTitleFlush = useCallback(
    (saveAs: boolean) => {
      flushTitleEdit();
      void save(saveAs);
    },
    [flushTitleEdit, save],
  );

  useEffect(() => {
    const next = chartLinkChartStateAfterSelectionChange(
      {
        linkSourceId,
        linkKind,
        linkError,
        chartConnectionOtherId,
      },
      selectedTaskId,
    );
    if (next.linkSourceId !== linkSourceId) setLinkSourceId(next.linkSourceId);
    if (next.linkKind !== linkKind) setLinkKind(next.linkKind);
    if (next.linkError !== linkError) setLinkError(next.linkError);
    if (next.chartConnectionOtherId !== chartConnectionOtherId) {
      setChartConnectionOtherId(next.chartConnectionOtherId);
    }
  }, [
    chartConnectionOtherId,
    linkError,
    linkKind,
    linkSourceId,
    selectedTaskId,
  ]);

  const applyChartLinkRequest = useCallback(
    (requestedKind: ChartLinkKind, sourceTaskId?: ScheduleId | null) => {
      const next = requestChartLink(
        { linkSourceId, linkKind },
        requestedKind,
        sourceTaskId ?? schedule.selectedTaskId,
      );
      setLinkSourceId(next.linkSourceId);
      setLinkKind(next.linkKind);
      setLinkError(next.linkError);
      if (next.linkKind !== "connection") {
        setChartConnectionOtherId(null);
      }
    },
    [linkKind, linkSourceId, schedule.selectedTaskId],
  );
  const toggleLinkMode = useCallback(() => {
    applyChartLinkRequest("predecessor");
  }, [applyChartLinkRequest]);
  const toggleConnectionLinkMode = useCallback(() => {
    applyChartLinkRequest("connection");
  }, [applyChartLinkRequest]);
  const onLinkMainButton = useCallback(() => {
    if (linkKind === "connection" && linkSourceId != null) {
      setLinkSourceId(null);
      setLinkKind(null);
      setLinkError(null);
      setChartConnectionOtherId(null);
      return;
    }
    applyChartLinkRequest("predecessor");
  }, [applyChartLinkRequest, linkKind, linkSourceId]);
  const startConnectionLink = useCallback(
    (taskId: ScheduleId) => {
      applyChartLinkRequest("connection", taskId);
    },
    [applyChartLinkRequest],
  );
  const clearLinkMode = useCallback(() => {
    setLinkSourceId(null);
    setLinkKind(null);
    setLinkError(null);
    setChartConnectionOtherId(null);
  }, []);
  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);
  const closeFloatingMenus = useCallback(() => {
    setContextMenu(null);
    document.dispatchEvent(new Event("schedule-viewer:close-menus"));
  }, []);
  const requestDeleteTask = useCallback(() => {
    if (schedule.selectedTaskIds.length === 0) return;
    setDeleteOpen(true);
  }, [schedule.selectedTaskIds.length]);

  const revealTaskRow = useCallback(
    (taskId: ScheduleId, options?: { adjustScrollX?: boolean }) => {
      const row = chartVisibleRows.find(
        (item) => item.type === "task" && item.task.id === taskId,
      );
      if (!row || row.type !== "task") return;
      const nextY = scrollYToShowSelectedTask(
        chartVisibleRows,
        row.y,
        rowHeight,
        bodyHeight,
        scrollY,
      );
      if (options?.adjustScrollX === false) {
        view.scrollBy(0, nextY - scrollY);
        return;
      }
      reveal(
        parseDate(row.task.start),
        nextY,
        taskBarWidthPx(row.task, dateToX, pxPerDay),
      );
    },
    [
      bodyHeight,
      chartVisibleRows,
      dateToX,
      pxPerDay,
      reveal,
      rowHeight,
      scrollY,
      view,
    ],
  );

  const chartVisibleRowsRef = useRef(chartVisibleRows);
  chartVisibleRowsRef.current = chartVisibleRows;
  const dateToXRef = useRef(dateToX);
  dateToXRef.current = dateToX;
  const timelineViewFitRef = useRef({
    scrollX: view.scrollX,
    pxPerDay: view.pxPerDay,
    timelineStart: view.timelineStart,
    totalDays: view.totalDays,
    scrollBy: view.scrollBy,
  });
  timelineViewFitRef.current = {
    scrollX: view.scrollX,
    pxPerDay: view.pxPerDay,
    timelineStart: view.timelineStart,
    totalDays: view.totalDays,
    scrollBy: view.scrollBy,
  };
  const pendingBarSpanRef = useRef<{
    taskId: ScheduleId;
    visLeft: number;
    visRight: number;
    chartWidthBefore: number;
    pxPerDay: number;
    scrollXAtCapture: number;
  } | null>(null);

  const captureBarVisibleSpanForPreserve = useCallback(
    (taskId: ScheduleId): boolean => {
      const row = chartVisibleRowsRef.current.find(
        (item) => item.type === "task" && item.task.id === taskId,
      );
      if (row?.type !== "task") {
        pendingBarSpanRef.current = null;
        return false;
      }
      const chartWidth = timelineWidthRef.current;
      const timeline = timelineViewFitRef.current;
      const barLeft = dateToContentX(
        timeline.timelineStart,
        parseDate(row.task.start),
        timeline.pxPerDay,
      );
      const barRight =
        barLeft +
        taskBarWidthPx(row.task, dateToXRef.current, timeline.pxPerDay);
      const span = visibleBarSpanInChart(
        barLeft,
        barRight,
        timeline.scrollX,
        chartWidth,
      );
      if (span == null) {
        pendingBarSpanRef.current = null;
        return false;
      }
      pendingBarSpanRef.current = {
        taskId,
        ...span,
        chartWidthBefore: chartWidth,
        pxPerDay: timeline.pxPerDay,
        scrollXAtCapture: timeline.scrollX,
      };
      return true;
    },
    [],
  );

  useLayoutEffect(() => {
    const pending = pendingBarSpanRef.current;
    if (pending == null) return;

    const selectionCount = schedule.selectedTaskIds.length;
    const taskId = schedule.selectedTaskId;

    if (chartBarDragging) {
      pendingBarSpanRef.current = null;
      return;
    }

    if (selectionCount !== 1 || taskId !== pending.taskId) {
      pendingBarSpanRef.current = null;
      return;
    }

    const timeline = timelineViewFitRef.current;
    if (Math.abs(timeline.pxPerDay - pending.pxPerDay) > 1e-6) {
      pendingBarSpanRef.current = null;
      return;
    }

    if (Math.abs(timeline.scrollX - pending.scrollXAtCapture) > 0.5) {
      pendingBarSpanRef.current = null;
      return;
    }

    const measured = timelineAreaRef.current?.clientWidth ?? 0;
    if (measured <= 0 || timelineWidth <= 0) {
      return;
    }

    if (measured >= pending.chartWidthBefore - 0.5) {
      pendingBarSpanRef.current = null;
      return;
    }

    if (Math.abs(timelineWidth - measured) > 0.5) {
      return;
    }

    const chartWidth = Math.max(0, timelineWidth);
    const maxScrollX = Math.max(
      0,
      timeline.totalDays * timeline.pxPerDay - chartWidth,
    );
    const nextX = scrollXToPreserveVisibleBarSpan(
      pending.visLeft,
      pending.visRight,
      timeline.scrollX,
      chartWidth,
      maxScrollX,
    );
    if (Math.abs(nextX - timeline.scrollX) > 0.5) {
      timeline.scrollBy(nextX - timeline.scrollX, 0);
    }
    pendingBarSpanRef.current = null;
  }, [
    chartBarDragging,
    schedule.selectedTaskId,
    schedule.selectedTaskIds.length,
    timelineWidth,
    view.pxPerDay,
  ]);

  const focusDetailName = useCallback(() => {
    detailPanelRef.current?.focusName();
  }, []);

  const openTaskForEdit = useCallback(
    (task: Task) => {
      openEditDialog(task);
      requestAnimationFrame(() => focusDetailName());
    },
    [focusDetailName, openEditDialog],
  );

  const onWheelBody = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      const pointerX =
        e.target.getStage()?.getPointerPosition()?.x ?? timelineWidth / 2;
      handleWheel(e.evt, pointerX, "body");
    },
    [handleWheel, timelineWidth],
  );

  const onWheelBodyDom = useCallback(
    (evt: WheelEvent) => {
      handleWheel(evt, timelineWidth / 2, "body");
    },
    [handleWheel, timelineWidth],
  );

  const onWheelHeader = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      const pointerX =
        e.target.getStage()?.getPointerPosition()?.x ?? timelineWidth / 2;
      handleWheel(e.evt, pointerX, "header");
    },
    [handleWheel, timelineWidth],
  );

  const onWheelSidebar = useCallback(
    (event: WheelEvent) => {
      handleWheel(event, 0, "body");
    },
    [handleWheel],
  );

  const taskRefs = useMemo(
    () =>
      listTaskRefsFromDocument({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: schedule.title,
        categories: schedule.categories,
        milestoneGroups: schedule.milestoneGroups,
        milestones: schedule.milestones,
        levels: schedule.levels,
        outline: schedule.outline,
      }),
    [
      schedule.categories,
      schedule.levels,
      schedule.milestoneGroups,
      schedule.milestones,
      schedule.outline,
      schedule.title,
    ],
  );
  const selectedTaskIdSet = useMemo(
    () => new Set(schedule.selectedTaskIds),
    [schedule.selectedTaskIds],
  );
  const selectedDetailTask = useMemo(
    () =>
      schedule.selectedTaskId == null
        ? null
        : findTaskInDocument(
            schedule.categories,
            schedule.outline,
            schedule.selectedTaskId,
          ),
    [schedule.categories, schedule.outline, schedule.selectedTaskId],
  );
  const bulkDetailTasks = useMemo(() => {
    if (schedule.selectedTaskIds.length <= 1) return [];
    return schedule.selectedTaskIds
      .map((id) =>
        findTaskInDocument(schedule.categories, schedule.outline, id),
      )
      .filter((task): task is NonNullable<typeof task> => task != null);
  }, [schedule.categories, schedule.outline, schedule.selectedTaskIds]);

  useEffect(() => {
    setConnectionAddDialogOpen(false);
  }, [schedule.selectedTaskId, schedule.selectedTaskIds.length]);

  const handleBulkEditingChange = useCallback((editing: boolean) => {
    bulkHadDraftRef.current = editing;
    setDetailPanelEditing(editing);
  }, []);

  useEffect(() => {
    const count = schedule.selectedTaskIds.length;
    const prev = prevSelectionCountRef.current;
    if (prev > 1 && count <= 1) {
      if (bulkHadDraftRef.current) {
        setBulkDiscardNotice("入力は破棄しました");
        bulkHadDraftRef.current = false;
        window.setTimeout(() => setBulkDiscardNotice(null), 5000);
      }
      if (bulkPanelHadFocusRef.current) {
        bulkPanelHadFocusRef.current = false;
        requestAnimationFrame(() => {
          if (count === 1) detailPanelRef.current?.focusPanelHeading();
          else timelineAreaRef.current?.focus();
        });
      }
    }
    prevSelectionCountRef.current = count;
  }, [schedule.selectedTaskIds.length]);

  const handleSelectTask = useCallback(
    (
      taskId: ScheduleId,
      mod: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
    ) => {
      clearDiffNavigationMark();
      captureBarVisibleSpanForPreserve(taskId);
      if (!mod.shiftKey && !mod.ctrlKey && !mod.metaKey) {
        schedule.setSelectedBubbleId(null);
      }
      schedule.selectTaskWithClick(
        taskId,
        mod,
        visibleTaskIds(visibleRows),
        commandKey,
      );
      revealTaskRow(taskId);
    },
    [
      captureBarVisibleSpanForPreserve,
      clearDiffNavigationMark,
      commandKey,
      revealTaskRow,
      schedule,
      visibleRows,
    ],
  );

  const handleMoveTask = useCallback(
    (_taskId: ScheduleId, deltaDays: number, taskIds: readonly ScheduleId[]) => {
      schedule.moveSelectedTasksByDays(taskIds, deltaDays);
    },
    [schedule],
  );

  const navigateTaskSelection = useCallback(
    (
      rows: typeof visibleRows,
      direction: "prev" | "next",
      extend: boolean,
      onAfter?: (activeId: ScheduleId | null) => void,
    ) => {
      schedule.navigateTaskSelection(rows, direction, extend, (next) => {
        onAfter?.(next.activeId);
      });
    },
    [schedule],
  );

  const openTaskFromChart = useCallback(
    (task: Task) => {
      if (schedule.selectedTaskIds.length > 1) return;
      openTaskForEdit(task);
    },
    [openTaskForEdit, schedule.selectedTaskIds.length],
  );

  const selectedDetailSuccessors = useMemo(() => {
    if (!selectedDetailTask) return [];
    const tasks = collectTasksFromDocument({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: schedule.title,
      categories: schedule.categories,
      milestoneGroups: schedule.milestoneGroups,
      milestones: schedule.milestones,
      levels: schedule.levels,
      outline: schedule.outline,
    });
    return successorIdsFromTasks(tasks, selectedDetailTask.id);
  }, [
    selectedDetailTask,
    schedule.categories,
    schedule.levels,
    schedule.milestoneGroups,
    schedule.milestones,
    schedule.outline,
    schedule.title,
  ]);
  const links = useMemo(() => {
    const visibleIds = new Set(
      chartVisibleRows.flatMap((row) =>
        row.type === "task" && row.explanationTrial == null
          ? [row.task.id]
          : [],
      ),
    );
    const tasks = collectTasksFromDocument({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title: schedule.title,
      categories: schedule.categories,
      milestoneGroups: schedule.milestoneGroups,
      milestones: schedule.milestones,
      levels: schedule.levels,
      outline: schedule.outline,
    });
    const links = visibleLinksFromTasks(tasks, visibleIds);
    if (schedule.filters.relation !== "broken") return links;
    return links.filter((link) => link.broken);
  }, [
    schedule.categories,
    schedule.filters.relation,
    schedule.levels,
    schedule.milestoneGroups,
    schedule.milestones,
    schedule.outline,
    schedule.title,
    chartVisibleRows,
  ]);

  const taskConnections = useMemo(() => {
    const visibleIds = new Set(
      chartVisibleRows.flatMap((row) =>
        row.type === "task" && row.explanationTrial == null
          ? [row.task.id]
          : [],
      ),
    );
    return visibleConnectionsFromTasks(schedule.connections, visibleIds);
  }, [chartVisibleRows, schedule.connections]);

  const handleResizeStart = useCallback(
    (taskId: ScheduleId, groupX: number) => {
      setTaskStart(taskId, resizeStartIso(viewStart, xToDate, groupX));
    },
    [viewStart, setTaskStart, xToDate],
  );

  const stickyLayout = useStickyRowLayout({
    rows: chartVisibleRows,
    scrollY,
    rowHeight,
    viewportHeight: bodyHeight,
  });

  const {
    beginRowDrag,
    reorderAllowed,
    dragGhost,
    isRowHiddenByDragGhost,
    onViewportLostPointerCapture,
  } = useSidebarRowReorder({
    viewportRef: sidebarViewportRef,
    categories: showScheduleBody ? schedule.categories : [],
    outline: showScheduleBody ? schedule.outline : undefined,
    levelCount: schedule.hierarchyLayout.levelCount,
    usesOutlineStorage: schedule.usesOutlineStorage,
    allowCrossParentTaskMove: schedule.allowCrossParentTaskMove,
    rows: showScheduleBody ? chartVisibleRows : [],
    reorderBaseRows: showScheduleBody ? schedule.baseVisibleRows : [],
    scrollY,
    rowHeight,
    canEditDocument: scheduleFile.startupSettled,
    onPreviewTaskReorder: schedule.previewTaskReorder,
    onCommitTaskReorder: schedule.commitTaskReorder,
    onPreviewCategoryReorder: schedule.previewCategoryReorder,
    onCommitCategoryReorder: schedule.commitCategoryReorder,
    onPreviewGroupReorder: schedule.previewGroupReorder,
    onCommitGroupReorder: schedule.commitGroupReorder,
    onCancelReorder: schedule.cancelReorder,
    onReorderDragActiveChange: setSidebarReorderDragging,
  });

  const sidebarBubbleLayoutEnv = useMemo(
    () =>
      sidebarBubbleLayoutEnvForVisibleRows(chartVisibleRows, {
        collapsedBubbleIds: schedule.displayedCollapsedBubbleIdSet,
        bubblesHidden: schedule.bubblesHidden,
        scrollY,
        viewportHeight: bodyHeight,
        rowHeight,
        hiddenIndexes: stickyLayout.hiddenIndexes,
        stickyDraws: stickyLayout.draws,
        sidebarWidth,
        scale: uiScale,
      }),
    [
      bodyHeight,
      chartVisibleRows,
      rowHeight,
      schedule.bubblesHidden,
      schedule.displayedCollapsedBubbleIdSet,
      scrollY,
      sidebarWidth,
      stickyLayout.draws,
      stickyLayout.hiddenIndexes,
      uiScale,
    ],
  );

  const visibleSpeechBubbleIds = useMemo(
    () => visibleSpeechBubbleIdSet(schedule.bubbles, sidebarBubbleLayoutEnv),
    [schedule.bubbles, sidebarBubbleLayoutEnv],
  );

  useLayoutEffect(() => {
    if (focusTaskId == null) return;
    const row = chartVisibleRows.find(
      (item) => item.type === "task" && item.task.id === focusTaskId,
    );
    if (!row || row.type !== "task") return;
    reveal(
      parseDate(row.task.start),
      scrollYToRevealTask(chartVisibleRows, row.y, rowHeight, bodyHeight),
      taskBarWidthPx(row.task, dateToX, pxPerDay),
    );
    setFocusTaskId(null);
  }, [
    bodyHeight,
    chartVisibleRows,
    dateToX,
    focusTaskId,
    pxPerDay,
    reveal,
    rowHeight,
  ]);

  const handleResizeEnd = useCallback(
    (taskId: ScheduleId, groupX: number, barWidth: number) => {
      setTaskEnd(
        taskId,
        resizeEndIso(viewStart, xToDate, groupX, barWidth),
      );
    },
    [viewStart, setTaskEnd, xToDate],
  );

  const runScheduleExport = useCallback(
    async (
      format: ScheduleExportFormat,
      excelColumns?: ExcelExportColumnsPreference,
      excelFieldColumns?: ExcelExportFieldColumnsPreference,
      exportPath?: string,
    ) => {
      flushTitleEdit();
      const milestones = milestonesForExport(
        schedule.filters.milestone,
        schedule.milestoneGroups,
        schedule.visibleMilestoneGroupIds,
        schedule.milestones,
        schedule.visibleRows,
        schedule.hiddenMilestoneIdSet,
      );
      const baseExportedRange = exportTimelineRange(
        schedule.visibleRows,
        milestones,
        schedule.today,
      );
      const exportedGroups = schedule.milestoneGroups.filter((group) =>
        schedule.visibleMilestoneGroupIds.has(group.id),
      );
      const exportExtraDays = extraTimelineDaysForRightEdge({
        timelineStart: baseExportedRange.timelineStart,
        baseTotalDays: baseExportedRange.totalDays,
        pxPerDay,
        tier: gridTier(pxPerDay),
        milestoneGroups: exportedGroups,
        milestones,
        visibleGroupIds: schedule.visibleMilestoneGroupIds,
        hiddenMilestoneIds: schedule.hiddenMilestoneIdSet,
        milestoneFontSize,
        milestoneDiamondSize,
        monthHeaderFontSize,
        mode: "export",
      });
      const exportedTotalDays = baseExportedRange.totalDays + exportExtraDays;
      const exportedRange = {
        timelineStart: baseExportedRange.timelineStart,
        timelineEnd: addDays(
          baseExportedRange.timelineStart,
          exportedTotalDays,
        ),
        totalDays: exportedTotalDays,
      };
      const exportedBandLayout = layoutMilestoneBand(
        exportedGroups,
        milestones,
        schedule.visibleMilestoneGroupIds,
        pxPerDay,
        milestoneFontSize,
        milestoneDiamondSize,
        milestoneLaneHeight,
        "export",
      );
      const exportedBandHeight = exportedBandLayout.totalHeight;
      const assigneeLabel =
        schedule.assigneeFilterOptions.find(
          (option) => option.id === schedule.filters.assignee,
        )?.label ?? null;
      const exportInput = {
        title: getDocumentTitle(),
        tierLabel,
        lineageName: schedule.lineageTask?.name ?? null,
        visibleRows: schedule.visibleRows,
        milestones: schedule.milestones,
        milestoneBandLayout: exportedBandLayout,
        links,
        timelineStart: exportedRange.timelineStart,
        timelineEnd: exportedRange.timelineEnd,
        totalDays: exportedRange.totalDays,
        pxPerDay,
        tier,
        headerHeight,
        rowHeight,
        barHeight,
        milestoneBandHeight: exportedBandHeight,
        milestoneLaneHeight,
        milestoneDiamondSize,
        milestoneFontSize,
        labelScale: uiScale,
        today: schedule.today,
        statuses: displayStatuses,
        memberCatalog: displayMemberMap,
        calendar: displayCalendar,
        filterSummary: describeActiveFilters(
          schedule.filters,
          schedule.milestones,
          assigneeLabel,
          schedule.milestoneGroups,
          schedule.hiddenMilestoneGroupIds,
          schedule.hiddenMilestoneIds,
          schedule.scheduleTags,
          displayStatuses,
        ),
        colorScheme: resolvedColorScheme,
        colors: displayColors,
        showLightningLine,
        milestoneGuideLineIds,
        bubbles: schedule.bubbles,
        bubblesHidden: schedule.bubblesHidden,
        collapsedBubbleIds: schedule.collapsedBubbleIdSet,
      };
      const onExportError = (error: unknown) => {
        if (error instanceof ScheduleExportTooLargeError) {
          setExportError(error.message);
          return;
        }
        setExportError(errorMessage(error, "書き出せませんでした。"));
      };
      if (format === "xlsx") {
        const exportTasks = collectTasksFromDocument({
          schemaVersion: SCHEDULE_SCHEMA_VERSION,
          title: schedule.title,
          categories: schedule.categories,
          milestoneGroups: schedule.milestoneGroups,
          milestones: schedule.milestones,
          levels: schedule.levels,
          outline: schedule.outline,
        });
        const taskNames = new Map(
          exportTasks.map((task) => [task.id, task.name]),
        );
        const excelInput = {
          ...exportInput,
          exportMilestones: milestones,
          milestoneGroups: schedule.milestoneGroups,
          taskNames,
          connections: schedule.connections,
          exportedAtIso: new Date().toISOString(),
          excelColumns: excelColumns ?? readExcelExportColumns(),
          fieldDefs: editableFieldDefs,
          excelFieldColumns:
            excelFieldColumns ??
            readExcelExportFieldColumns(editableFieldDefs),
        };
        if (exportPath) {
          await exportScheduleExcelToPath(excelInput, exportPath);
          return;
        }
        await exportScheduleExcel(excelInput).catch(onExportError);
        return;
      }
      if (exportPath) {
        await exportScheduleToPath(exportInput, format, exportPath);
        return;
      }
      await exportSchedule(exportInput, format).catch(onExportError);
    },
    [
      displayCalendar,
      displayColors,
      displayStatuses,
      headerHeight,
      links,
      displayMemberMap,
      milestoneDiamondSize,
      milestoneFontSize,
      milestoneLaneHeight,
      milestoneGuideLineIds,
      monthHeaderFontSize,
      pxPerDay,
      rowHeight,
      barHeight,
      schedule,
      tier,
      tierLabel,
      uiScale,
      resolvedColorScheme,
      flushTitleEdit,
      getDocumentTitle,
      showLightningLine,
      editableFieldDefs,
    ],
  );

  const loadScheduleDiffText = useCallback(async (): Promise<
    | { ok: true; text: string; entries: ScheduleDiffEntry[] }
    | { ok: false; message: string; showDialog: boolean }
  > => {
    const result = await loadScheduleDiffTextCore(
      scheduleFile.filePath,
      getCanonicalJson(),
      editableFieldDefs,
      {
        resolveComparisonPath: resolveScheduleComparisonPath,
        readOpenFile: readOpenScheduleFileViaTauri,
      },
    );
    if (result.ok) {
      return { ok: true, text: result.text, entries: result.entries };
    }
    return {
      ok: false,
      message: result.message,
      showDialog:
        !result.isError &&
        result.message === NO_OPEN_SCHEDULE_FILE_MESSAGE,
    };
  }, [editableFieldDefs, getCanonicalJson, scheduleFile.filePath]);

  const onMcpDiscardInProgress = useCallback(() => {
    setDetailPanelEditing(false);
    setTitleEditing(false);
    schedule.cancelReorder();
    setChartBarDragging(false);
    setSidebarReorderDragging(false);
    setCommandPaletteOpen(false);
    setSettingsOpen(false);
    setExportOpen(false);
    setHierarchyLevelsOpen(false);
    setConnectionAddDialogOpen(false);
    fieldExtensionEditorOverlay.forceClose();
    colorEditorOverlay.forceClose();
    memberEditorOverlay.forceClose();
    statusEditorOverlay.forceClose();
    schedule.closeDuplicateDialog();
    schedule.closeTaskNoteDialog();
    schedule.closeMilestoneEdit();
    schedule.closeHierarchyEdit();
    schedule.closeAddingHierarchy();
    schedule.closeDeleteHierarchy();
    speechBubbleDiscardInProgressRef.current?.();
  }, [
    colorEditorOverlay,
    fieldExtensionEditorOverlay,
    memberEditorOverlay,
    schedule,
    statusEditorOverlay,
  ]);

  const runMcpCatalogAction = useCallback(
    async (
      catalog: McpCatalogKind,
      envelope: McpActionEnvelope,
    ): Promise<McpActionResult> => {
      const contents = catalogContentsFromEnvelope(envelope);
      if (!contents.ok) return contents;
      const validated = validateMcpCatalogContents(catalog, contents.text);
      if (!validated.ok) return validated;
      if (envelope.save !== true) {
        return { ok: true, text: "内容を確認しました。ファイルは変えていません。" };
      }
      const overwrite = envelope.overwrite === true;
      try {
        if (catalog === "members") {
          if (workspaceMemberEditTarget) {
            await writeMembersAtPath(
              workspaceMemberEditTarget.membersPath,
              validated.canonical,
              workspaceMemberEditTarget.workspacePath,
            );
            await reloadWorkspaceBinding();
            return { ok: true, text: workspaceMemberEditTarget.membersPath };
          }
          const catalogId =
            typeof envelope.catalogId === "string"
              ? envelope.catalogId
              : memberCatalogState.settings.selectedCatalogId;
          if (!catalogId) {
            return { ok: false, message: "保存するメンバー一覧が選ばれていません。" };
          }
          await memberCatalogState.saveCatalog(
            catalogId,
            validated.canonical,
            overwrite,
          );
          return { ok: true, text: catalogId };
        }
        if (catalog === "statuses") {
          if (workspaceStatusEditTarget) {
            await writeStatusesAtPath(
              workspaceStatusEditTarget.statusesPath,
              validated.canonical,
              workspaceStatusEditTarget.workspacePath,
            );
            await reloadWorkspaceBinding();
            return { ok: true, text: workspaceStatusEditTarget.statusesPath };
          }
          const catalogId =
            typeof envelope.catalogId === "string"
              ? envelope.catalogId
              : statusCatalogState.settings.selectedCatalogId;
          if (!catalogId) {
            return { ok: false, message: "保存するステータス一覧が選ばれていません。" };
          }
          await statusCatalogState.saveCatalog(
            catalogId,
            validated.canonical,
            overwrite,
          );
          return { ok: true, text: catalogId };
        }
        if (catalog === "colors") {
          if (workspaceColorEditTarget) {
            await writeColorsAtPath(
              workspaceColorEditTarget.colorsPath,
              validated.canonical,
              workspaceColorEditTarget.workspacePath,
            );
            const reloaded = await reloadWorkspaceBinding();
            if (!reloaded.ok) {
              return { ok: false, message: reloaded.message };
            }
            const colorLoadError = workspaceColorsError(reloaded.binding.colors);
            if (colorLoadError) {
              return { ok: false, message: colorLoadError };
            }
            return { ok: true, text: workspaceColorEditTarget.colorsPath };
          }
          if (workspaceBinding?.colors.kind === "error") {
            return { ok: false, message: workspaceBinding.colors.message };
          }
          const catalogId =
            typeof envelope.catalogId === "string"
              ? envelope.catalogId
              : colorCatalogState.settings.selectedCatalogId;
          if (!catalogId) {
            return { ok: false, message: "保存する色の一覧が選ばれていません。" };
          }
          await colorCatalogState.saveCatalog(
            catalogId,
            validated.canonical,
            overwrite,
          );
          return { ok: true, text: catalogId };
        }
        if (workspaceFieldExtensionEditTarget) {
          await writeFieldExtensionAtPath(
            workspaceFieldExtensionEditTarget.path,
            validated.canonical,
            workspaceFieldExtensionEditTarget.workspacePath,
          );
          await reloadWorkspaceBinding();
          return { ok: true, text: workspaceFieldExtensionEditTarget.path };
        }
        const catalogId =
          typeof envelope.catalogId === "string"
            ? envelope.catalogId
            : fieldExtensionCatalogState.settings.selectedCatalogIds[0] ?? null;
        if (!catalogId) {
          return { ok: false, message: "保存する拡張項目が選ばれていません。" };
        }
        const nextId = await fieldExtensionCatalogState.saveCatalog(
          catalogId,
          validated.canonical,
        );
        return { ok: true, text: nextId };
      } catch (error) {
        return {
          ok: false,
          message:
            error instanceof Error ? error.message : "一覧を保存できませんでした。",
        };
      }
    },
    [
      colorCatalogState,
      fieldExtensionCatalogState,
      memberCatalogState,
      reloadWorkspaceBinding,
      statusCatalogState,
      workspaceColorEditTarget,
      workspaceFieldExtensionEditTarget,
      workspaceMemberEditTarget,
      workspaceStatusEditTarget,
      workspaceBinding,
    ],
  );

  const mcpActionExecutor = useMcpActionExecutor({
    levels: schedule.levels,
    visibleRows: schedule.visibleRows,
    getDocument: () => {
      return cloneDocumentForMcpEditPlan({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title: schedule.title,
        categories: schedule.categories,
        milestoneGroups: schedule.milestoneGroups,
        milestones: schedule.milestones,
        levels: schedule.levels,
        outline: schedule.outline,
        connections: schedule.connections,
        bubbles: schedule.bubbles,
      });
    },
    replaceScheduleDocument: (document) =>
      replaceScheduleDocumentRef.current(document),
    scheduleFilePath: scheduleFile.filePath,
    getScheduleFilePath: scheduleFile.getFilePath,
    fields: editableFieldDefs,
    getCanonicalJson,
    documentTitle: schedule.title,
    setBaselineAfterSave: scheduleFile.markSavedAtPath,
    isDirty: scheduleFile.isDirty,
    getIsDirty: scheduleFile.getIsDirty,
    openPathWithoutDialog: async (path, discardUnsaved) => {
      if (scheduleFile.getIsDirty() && !discardUnsaved) {
        return {
          ok: false,
          message: "未保存の変更があります。discardUnsaved を true にしてください。",
        };
      }
      try {
        const contents = await readDroppedScheduleFileViaTauri(path);
        const parsed = parseScheduleText(contents);
        if (!parsed.ok) {
          return { ok: false, message: parsed.message };
        }
        await acceptOpenedScheduleViaTauri(path, contents);
        await scheduleFile.applyOpenedFile(
          { path, contents },
          { recordRecent: false },
        );
        return { ok: true, text: path };
      } catch (error) {
        return {
          ok: false,
          message:
            error instanceof Error ? error.message : "ファイルを開けませんでした。",
        };
      }
    },
    getCollapsed: () => schedule.getCollapsedForMcp(),
    getFilterViewState: () => schedule.getFilterViewState(),
    clearExplanationOnSetView: schedule.clearExplanationView,
    runExplainViewAction: schedule.runExplainViewAction,
    runExplainOverlayAction: schedule.runExplainOverlayAction,
    getExplanationOverlay: () => schedule.explanationOverlayRef.current,
    applyPartialFilterViewState: schedule.applyPartialFilterViewState,
    clearSpeechBubbleSelection: () => schedule.setSelectedBubbleId(null),
    applyMcpSetViewLineage: (lineage) => {
      if (lineage.taskId === null) {
        schedule.clearLineage();
        return;
      }
      if (lineage.includesConnections) {
        schedule.showLineageWithConnections(lineage.taskId);
        return;
      }
      schedule.showLineage(lineage.taskId);
    },
    applySetViewPreferences: (patch: McpSetViewPatch) => {
      if (patch.displayScale !== undefined) {
        setDisplayScalePreference(patch.displayScale);
        writeDisplayScalePreference(patch.displayScale);
      }
      if (patch.rowDensity !== undefined) {
        setRowDensity(patch.rowDensity);
        writeRowDensity(patch.rowDensity);
      }
      if (patch.showLightningLine !== undefined) {
        setShowLightningLine(patch.showLightningLine);
        writeShowLightning(patch.showLightningLine);
      }
      if (patch.sidebarColumns !== undefined) {
        setSidebarColumns(patch.sidebarColumns);
        writeSidebarColumns(patch.sidebarColumns);
      }
      if (patch.colorScheme !== undefined) {
        setColorSchemePreference(patch.colorScheme);
        setResolvedColorScheme(resolveColorScheme(patch.colorScheme));
        writeColorSchemePreference(patch.colorScheme);
      }
    },
    applySetViewTimeline: (patch: McpSetViewPatch) => {
      if (patch.zoomTier !== undefined) {
        view.setTierZoom(patch.zoomTier);
      }
      if (patch.fitToWidth) {
        view.fitToWidth();
      }
      if (patch.scrollX !== undefined) {
        view.scrollBy(patch.scrollX - view.scrollX, 0);
      }
      if (patch.scrollY !== undefined) {
        view.scrollBy(0, patch.scrollY - view.scrollY);
      }
    },
    applyCalendarAction: async (action) =>
      executeMcpCalendarAction(
        {
          workspaceBinding,
          scheduleFilePath: scheduleFile.filePath,
          catalogSelection: {
            selectedMemberCatalogId:
              memberCatalogState.settings.selectedCatalogId,
            selectedStatusCatalogId:
              statusCatalogState.settings.selectedCatalogId,
            selectedColorCatalogId:
              colorCatalogState.settings.selectedCatalogId,
            selectedCalendarCatalogId:
              appCalendarState.settings.selectedCatalogId,
            selectedFieldExtensionIds:
              fieldExtensionCatalogState.settings.selectedCatalogIds,
          },
          collectWorkspaceSaveSlots,
          selectCatalog: appCalendarState.selectCatalog,
          importCatalog: appCalendarState.importCatalog,
          readDroppedCalendarFile: readDroppedScheduleFileViaTauri,
          readFileText: async (path: string) => {
            try {
              return await readJsonFileLimitedViaTauri(path, MAX_SCHEDULE_BYTES);
            } catch (error) {
              if (errorMessage(error, "") === SCHEDULE_FILE_NOT_FOUND) {
                return null;
              }
              throw error;
            }
          },
          saveWorkspace: async (input) => {
            await saveWorkspaceAtPathViaTauri({
              workspacePath: input.workspacePath,
              workspaceText: input.workspaceText,
              schedulePath: input.schedulePath,
              copies: input.copies,
              wasBound: true,
            });
          },
          applyWorkspaceFile: async (workspacePath, workspaceText) => {
            const applied = await applyWorkspaceFile(workspacePath, workspaceText);
            return applied.ok
              ? { ok: true as const, text: "" }
              : { ok: false as const, message: applied.message };
          },
        },
        action,
      ),
    runExport: async (format, path, excelColumns, excelFieldColumns) => {
      try {
        await runScheduleExport(
          format,
          excelColumns,
          excelFieldColumns,
          path,
        );
        return { ok: true, text: path };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(error, "書き出せませんでした。"),
        };
      }
    },
    undo: schedule.undo,
    redo: schedule.redo,
    memberCatalogSave: (envelope) => runMcpCatalogAction("members", envelope),
    colorCatalogSave: (envelope) => runMcpCatalogAction("colors", envelope),
    statusCatalogSave: (envelope) => runMcpCatalogAction("statuses", envelope),
    fieldCatalogSave: (envelope) => runMcpCatalogAction("fields", envelope),
    exportWorkspaceToFolder: async (folder) => {
      try {
        const bundle = await collectWorkspaceExportBundle();
        await exportWorkspaceBundleViaTauri({ ...bundle, folder });
        return { ok: true, text: folder };
      } catch (error) {
        return {
          ok: false,
          message: errorMessage(
            error,
            "設定ファイルを書き出せませんでした。",
          ),
        };
      }
    },
    saveWorkspaceAtPath: async (path) => {
      const result = await saveCurrentWindowWorkspace(path);
      if (!result.ok) {
        return { ok: false, message: result.message ?? "保存できませんでした。" };
      }
      return { ok: true, text: result.text ?? "" };
    },
    mcpUiBlocking,
    readExcelExportColumns,
    readExcelExportFieldColumns,
    scheduleFileAccess: {
      resolveComparisonPath: resolveScheduleComparisonPath,
      readOpenFile: readOpenScheduleFileViaTauri,
      checkChanged: checkScheduleFileChangedViaTauri,
      saveAtPath: saveScheduleAtPathViaTauri,
    },
    windowAccess: {
      createScheduleWindowViaTauri,
      focusScheduleWindowViaTauri,
      readDroppedScheduleFileViaTauri,
    },
  });

  useMcpScreenBridge({
    statuses: displayStatuses,
    colors: displayColors,
    colorsCatalogError,
    categories: schedule.categories,
    outline: schedule.outline,
    title: schedule.title,
    milestones: schedule.milestones,
    milestoneGroups: schedule.milestoneGroups,
    filters: schedule.filters,
    lineageTaskId: schedule.lineageTaskId,
    lineageIncludesConnections: schedule.lineageIncludesConnections,
    lineageIds: schedule.lineageIds,
    hiddenMilestoneGroupIds: schedule.hiddenMilestoneGroupIds,
    hiddenMilestoneIds: schedule.hiddenMilestoneIds,
    selectedTaskId: schedule.selectedTaskId,
    selectedTaskIds: schedule.selectedTaskIds,
    selectedBubbleIds: schedule.selectedBubbleIds,
    bubbles: schedule.bubbles,
    today: schedule.today,
    memberMap: displayMemberMap,
    mcpMembers,
    levels: schedule.levels,
    fields: editableFieldDefs,
    collapsed: schedule.getDisplayedCollapsedForMcp(),
    userCollapsed: schedule.getCollapsedForMcp(),
    explanationView: schedule.explanationView,
    explanationOverlay: schedule.explanationOverlay,
    displayScalePreference,
    effectiveUiScale: uiScale,
    rowDensity,
    showLightningLine,
    sidebarColumns,
    colorSchemePreference,
    resolvedColorScheme,
    calendar: displayCalendar,
    milestoneGuideLineIds,
    milestoneGuideCenterYById: showScheduleBody
      ? milestoneBandLayout.centerYById
      : new Map(),
    getScheduleFilePath: scheduleFile.getFilePath,
    getCanonicalJson,
    scheduleCurrentJson: scheduleFile.currentJson,
    scheduleBaselineJson: scheduleFile.baselineJson,
    startupSettled: scheduleFile.startupSettled,
    startupRecoveryDialogOpen:
      scheduleFile.recoveryConflictOpen ||
      scheduleFile.missingScheduleLabel != null ||
      scheduleFile.recoveryInvalidOpen,
    fileBusy: scheduleFile.fileBusy,
    mcpReplaceUiBlocking,
    mcpUiBlocking,
    onDiscardInProgress: onMcpDiscardInProgress,
    mcpActionExecutor,
    replaceScheduleDocument: (document) =>
      replaceScheduleDocumentRef.current(document),
    onReplaceScheduleApplied,
    visibleRows: chartVisibleRows,
    prepareMcpPngCapture,
    finalizeMcpPngCapture,
    viewStart,
    viewTotalDays,
    scrollX,
    pxPerDay,
    chartWidth: timelineWidth,
    scrollY,
    rowHeight,
    bodyHeight,
    dateToX,
    headerHeight: headerHeight,
    milestoneBandHeight,
    milestoneBandLayout,
    bandMilestones: schedule.milestonesForBandLayout,
    milestoneDiamondSize,
    barHeight,
    sidebarWidth,
    stickyHiddenIndexes: stickyLayout.hiddenIndexes,
    stickyDraws: stickyLayout.draws,
    mainElement: mainRef.current,
    explainOverlayLiveAnchorsRef,
    bubbleMeasuredHeightsRef,
    linkPolylinesRef,
    collapsedBubbleIds: schedule.getDisplayedCollapsedBubbleIdsForMcp(),
    userCollapsedBubbleIds: schedule.getCollapsedBubbleIdsForMcp(),
    bubblesHidden: schedule.bubblesHidden,
    openScheduleFileRead: {
      resolveComparisonPath: resolveScheduleComparisonPath,
      readOpenFile: readOpenScheduleFileViaTauri,
    },
  });

  const announceDiffStrip = useCallback((kind: DiffStripContentKind, text: string) => {
    const message = diffStripAriaStatus(kind, text);
    setDiffLiveStatus(null);
    window.requestAnimationFrame(() => setDiffLiveStatus(message));
  }, []);

  const applyDiffReveal = useCallback(
    (plan: DiffRevealPlan) => {
      switch (plan.kind) {
        case "task":
          reveal(plan.scrollXDate, plan.scrollY, plan.barWidthPx);
          break;
        case "category":
        case "group":
          view.scrollBy(0, plan.scrollY - view.scrollY);
          break;
        case "milestoneGroup":
          break;
        case "milestone": {
          const nextX = scrollXToRevealTask(
            plan.scrollXDate,
            12,
            view.scrollX,
            view.timelineStart,
            view.totalDays,
            view.pxPerDay,
            timelineWidth,
          );
          view.scrollBy(nextX - view.scrollX, 0);
          break;
        }
        case "title":
          break;
        default:
          break;
      }
    },
    [reveal, timelineWidth, view],
  );

  const commitDiffStripView = useCallback(
    (
      next: DiffStripView,
      announce: boolean,
      entries?: ScheduleDiffEntry[],
      source: "auto" | "explicit" = "auto",
    ) => {
      if (!next.visible) {
        if (!diffStripRef.current.visible) {
          return;
        }
        setDiffStrip({ visible: false });
        setDiffPanelExpanded(false);
        prevDiffStripKindRef.current = null;
        pendingDiffBodyRef.current = null;
        pendingDiffEntriesRef.current = null;
        setDiffEntries([]);
        clearDiffNavigationMark();
        return;
      }
      if (
        shouldDeferBodyUpdate(
          diffStripRef.current,
          next,
          diffStripFocusedRef.current,
          source,
        )
      ) {
        pendingDiffBodyRef.current = next.text;
        if (entries != null) {
          pendingDiffEntriesRef.current = entries;
        }
        return;
      }
      if (source === "explicit") {
        pendingDiffBodyRef.current = null;
        pendingDiffEntriesRef.current = null;
      }
      const prev = diffStripRef.current;
      const wasVisible = prev.visible;
      const prevStatus =
        prev.visible ? diffStripAriaStatus(prev.kind, prev.text) : null;
      const nextStatus = diffStripAriaStatus(next.kind, next.text);
      if (
        prev.visible &&
        prev.kind === next.kind &&
        prev.text === next.text &&
        prev.showClose === next.showClose
      ) {
        return;
      }
      if (next.kind === "empty") {
        setDiffPanelExpanded(true);
      }
      if (entries != null) {
        setDiffEntries(entries);
        setDiffActiveIndex(0);
      }
      setDiffStrip(next);
      prevDiffStripKindRef.current = next.kind;
      if (announce && (!wasVisible || prevStatus !== nextStatus)) {
        announceDiffStrip(next.kind, next.text);
      }
    },
    [announceDiffStrip, clearDiffNavigationMark],
  );

  const closeDiffStrip = useCallback(() => {
    setExplicitEmptyPinned(false);
    commitDiffStripView({ visible: false }, false);
  }, [commitDiffStripView]);

  const copyDiffStripText = useCallback(async () => {
    if (scheduleFile.fileBusy) return;
    const strip = diffStripRef.current;
    if (!strip.visible) return;
    try {
      await navigator.clipboard.writeText(strip.text);
      setToastMessage("差分をコピーしました");
      window.setTimeout(() => setToastMessage(null), 3000);
    } catch {
      setDiffPanelExpanded(true);
      setDiffFocusListOnMount(true);
      diffListRef.current?.focus();
    }
  }, [scheduleFile.fileBusy]);

  const onDiffActiveIndexChange = useCallback(
    (index: number, navigate: boolean) => {
      setDiffActiveIndex(index);
      if (!navigate) {
        const entry = diffEntries[index];
        if (entry?.nav.kind === "title") {
          setDiffNavigationMark({
            sidebar: null,
            chartMilestoneId: null,
            milestoneGroupId: null,
            title: true,
          });
        } else {
          clearDiffNavigationMark();
        }
        setDiffRowStatus(null);
        return;
      }
      const entry = diffEntries[index];
      if (!entry) return;
      const filterState = schedule.getFilterViewState();
      const collapsed = collapsedSetFromIds(
        filterState.collapsedCategoryIds,
        filterState.collapsedGroupIds,
      );
      const outcome = resolveDiffNavigation(entry, {
        visibleRows: chartVisibleRows,
        categories: schedule.categories,
        outline: schedule.outline,
        collapsed,
        filters: schedule.filters,
        today: schedule.today,
        memberMap: displayMemberMap,
        lineageIds: schedule.lineageIds,
        hiddenMilestoneGroupIds: new Set(schedule.hiddenMilestoneGroupIds),
        hiddenMilestoneIds: schedule.hiddenMilestoneIdSet,
        milestones: schedule.milestones,
        scrollY: view.scrollY,
        rowHeight,
        bodyHeight,
        dateToX: view.dateToX,
        pxPerDay: view.pxPerDay,
        taskBarWidthPx: (task) =>
          taskBarWidthPx(task, view.dateToX, view.pxPerDay),
      });
      if (outcome.status === "blocked") {
        clearDiffNavigationMark();
        setDiffRowStatus(outcome.message || null);
        return;
      }
      setDiffRowStatus(null);
      setDiffNavigationMark(outcome.mark);
      applyDiffReveal(outcome.reveal);
    },
    [
      applyDiffReveal,
      bodyHeight,
      clearDiffNavigationMark,
      diffEntries,
      displayMemberMap,
      rowHeight,
      schedule,
      view,
    ],
  );

  const processDiffLoadResult = useCallback(
    (
      result:
        | { ok: true; text: string; entries: ScheduleDiffEntry[] }
        | { ok: false; message: string; showDialog: boolean },
      source: "auto" | "explicit",
    ) => {
      if (!result.ok) {
        if (result.showDialog) {
          if (source === "auto") return;
          setDiffError(null);
          setExplicitEmptyPinned(true);
          setDiffPanelExpanded(true);
          commitDiffStripView(
            resolveStripAfterExplicitLoad(result.message),
            true,
            undefined,
            "explicit",
          );
          return;
        }
        if (source === "auto") return;
        setDiffError(result.message);
        return;
      }
      setDiffError(null);
      if (source === "auto") {
        const wasVisible = diffStripRef.current.visible;
        const view = resolveStripAfterAutoLoad(
          result.text,
          explicitEmptyPinnedRef.current,
        );
        if (view == null) {
          return;
        }
        if (view.visible && view.kind === "body") {
          setExplicitEmptyPinned(false);
          if (!wasVisible) {
            setDiffPanelExpanded(false);
          }
        }
        commitDiffStripView(view, true, result.entries, "auto");
        return;
      }
      const explicitView = resolveStripAfterExplicitLoad(result.text);
      const strip = diffStripRef.current;
      if (
        strip.visible &&
        strip.kind === "body" &&
        explicitView.kind === "body" &&
        result.text === strip.text
      ) {
        pendingDiffBodyRef.current = null;
        pendingDiffEntriesRef.current = null;
        return;
      }
      const view = explicitView;
      setExplicitEmptyPinned(view.kind === "empty");
      setDiffPanelExpanded(true);
      if (view.kind === "body") {
        setDiffFocusListOnMount(true);
      }
      commitDiffStripView(view, true, result.entries, "explicit");
    },
    [commitDiffStripView],
  );

  useEffect(() => {
    setExplicitEmptyPinned(false);
    commitDiffStripView({ visible: false }, false);
  }, [commitDiffStripView, scheduleFile.filePath]);

  useEffect(() => {
    if (!scheduleFile.isDirty) {
      commitDiffStripView({ visible: false }, false);
      setExplicitEmptyPinned(false);
    }
  }, [commitDiffStripView, scheduleFile.isDirty]);

  useEffect(() => {
    if (scheduleFile.filePath || explicitEmptyPinned) return;
    commitDiffStripView({ visible: false }, false);
  }, [commitDiffStripView, explicitEmptyPinned, scheduleFile.filePath]);

  useEffect(() => {
    if (scheduleFile.fileBusy || !scheduleFile.isDirty || !scheduleFile.filePath) {
      diffRequestRef.current += 1;
      return;
    }
    const requestId = diffRequestRef.current + 1;
    diffRequestRef.current = requestId;
    void loadScheduleDiffText().then((result) => {
      if (diffRequestRef.current !== requestId) return;
      processDiffLoadResult(result, "auto");
    });
  }, [
    loadScheduleDiffText,
    processDiffLoadResult,
    scheduleFile.currentJson,
    scheduleFile.fileBusy,
    scheduleFile.filePath,
    scheduleFile.isDirty,
  ]);

  const showScheduleDiff = useCallback(() => {
    if (scheduleFile.fileBusy) return;
    flushTitleEdit();
    setDiffPanelExpanded(true);
    if (
      diffStripRef.current.visible &&
      diffStripRef.current.kind === "body"
    ) {
      setDiffFocusListOnMount(true);
    }
    const requestId = diffRequestRef.current + 1;
    diffRequestRef.current = requestId;
    const stillCurrent = () => diffRequestRef.current === requestId;
    void loadScheduleDiffText().then((result) => {
      if (!stillCurrent()) return;
      processDiffLoadResult(result, "explicit");
    });
  }, [
    flushTitleEdit,
    loadScheduleDiffText,
    processDiffLoadResult,
    scheduleFile.fileBusy,
  ]);

  const copyScheduleDiff = useCallback(() => {
    if (scheduleFile.fileBusy) return;
    flushTitleEdit();
    void loadScheduleDiffText().then(async (result) => {
      if (!result.ok) {
        if (result.showDialog) {
          setDiffError(null);
          setExplicitEmptyPinned(true);
          setDiffPanelExpanded(true);
          commitDiffStripView(
            resolveStripAfterExplicitLoad(result.message),
            true,
            undefined,
            "explicit",
          );
        } else {
          setDiffError(result.message);
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(result.text);
        setToastMessage("差分をコピーしました");
        window.setTimeout(() => setToastMessage(null), 3000);
      } catch {
        setDiffError(null);
        const view = resolveStripAfterExplicitLoad(result.text);
        setDiffPanelExpanded(true);
        if (view.kind === "body") {
          setDiffFocusListOnMount(true);
        }
        commitDiffStripView(view, false, result.entries, "explicit");
      }
    });
  }, [
    commitDiffStripView,
    flushTitleEdit,
    loadScheduleDiffText,
    scheduleFile.fileBusy,
  ]);

  const onDiffStripFocus = useCallback(() => {
    diffStripFocusedRef.current = true;
  }, []);

  const onDiffStripBlur = useCallback(() => {
    diffStripFocusedRef.current = false;
    const pending = pendingDiffBodyRef.current;
    const pendingEntries = pendingDiffEntriesRef.current;
    if (pending == null && pendingEntries == null) return;
    pendingDiffBodyRef.current = null;
    pendingDiffEntriesRef.current = null;
    if (pending == null) return;
    commitDiffStripView(
      {
        visible: true,
        text: pending,
        kind: "body",
        showClose: false,
      },
      false,
      pendingEntries ?? undefined,
    );
  }, [commitDiffStripView]);

  const collapseDiffPanel = useCallback(() => {
    setDiffPanelExpanded(false);
    timelineAreaRef.current?.focus();
  }, []);

  const expandDiffPanelFromPointer = useCallback(() => {
    setDiffPanelExpanded(true);
    timelineAreaRef.current?.focus();
  }, []);

  const expandDiffPanelFromKeyboard = useCallback(() => {
    setDiffPanelExpanded(true);
    window.requestAnimationFrame(() => {
      diffListRef.current?.focus();
    });
  }, []);

  const speechBubblePaletteFields = useMemo(() => {
    const snapshot = schedule.getDocumentSnapshot();
    const doc: ScheduleDocument = {
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      ...snapshot,
    };
    const selectedBubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
    const target = speechBubblePaletteTargetRow({
      doc,
      selectedTaskId: schedule.selectedTaskId,
      selectedTaskCount: schedule.selectedTaskIds.length,
      selectedBubbleId,
      bubbles: schedule.bubbles,
    });
    return {
      selectedBubbleId,
      speechBubbleTextEditing: schedule.speechBubbleEditingId != null,
      speechBubbleTargetRowId: target?.rowId ?? null,
      speechBubbleTargetRowKind: target?.kind ?? null,
      visibleSpeechBubbleCount: visibleSpeechBubbleCount(
        schedule.bubbles,
        sidebarBubbleLayoutEnv,
        chartVisibleRows,
      ),
      bubblesHidden: schedule.bubblesHidden,
    };
  }, [chartVisibleRows, schedule, sidebarBubbleLayoutEnv]);

  const commandPaletteContext = useMemo(
    () => ({
      fileBusy: scheduleFile.fileBusy || !scheduleFile.startupSettled,
      isTauriDesktop: isTauri(),
      recentFilesStore,
      refreshRecentFiles: isTauri() ? refreshRecentFiles : undefined,
      storeDistribution,
      canUndo: schedule.canUndo,
      canRedo: schedule.canRedo,
      selectedTaskId: schedule.selectedTaskId,
      selectedTaskCount: schedule.selectedTaskIds.length,
      linkSourceId,
      linkKind,
      lineageActive:
        schedule.lineageTask?.id != null &&
        schedule.lineageTask.id === schedule.selectedTaskId,
      ...speechBubblePaletteFields,
      filterPanelOpen,
    }),
    [
      filterPanelOpen,
      linkKind,
      linkSourceId,
      schedule.canRedo,
      schedule.canUndo,
      schedule.lineageTask,
      schedule.selectedTaskId,
      schedule.selectedTaskIds.length,
      scheduleFile.fileBusy,
      scheduleFile.startupSettled,
      recentFilesStore,
      refreshRecentFiles,
      speechBubblePaletteFields,
      storeDistribution,
    ],
  );

  const paletteCommandDispatchHandlers = useMemo(
    (): PaletteCommandDispatchHandlers => ({
      onOpen: () => {
        flushTitleEdit();
        scheduleFile.requestOpen();
      },
      onOpenInNewWindow: () => {
        flushTitleEdit();
        scheduleFile.requestOpenInNewWindow();
      },
      onSave: () => {
        flushTitleEdit();
        void scheduleFile.save(false);
      },
      onSaveAs: () => {
        flushTitleEdit();
        void scheduleFile.save(true);
      },
      onSaveWorkspace: () => {
        flushTitleEdit();
        void handleSaveWorkspace();
      },
      onExportHtml: () => {
        flushTitleEdit();
        setExportOpen(true);
      },
      onExportWorkspace: workspaceBinding
        ? undefined
        : () => {
            flushTitleEdit();
            void handleExportWorkspace();
          },
      onShowJson: () => {
        flushTitleEdit();
        setJsonOpen(true);
      },
      onShowDiff: showScheduleDiff,
      onCopyDiff: copyScheduleDiff,
      onClearRecentHistory: handleClearRecentHistory,
      onOpenRecent: requestOpenFromRecentWithTitleFlush,
      onEditTitle: () => setTitleEditRequestToken((token) => token + 1),
      onFocusSearch: () => {
        taskSearchRef.current?.focus();
        taskSearchRef.current?.select();
      },
      onToggleFilterPanel: () => setFilterPanelOpen((open) => !open),
      onOpenGuide: openGuide,
      onOpenShortcuts: openShortcuts,
      onOpenSettings: () => {
        setSettingsSection("display");
        setSettingsOpen(true);
      },
      onCheckForUpdates: storeDistribution
        ? undefined
        : () => handleCheckForUpdates(false),
      onGoToday: scrollToToday,
      onSetTier: setTierZoom,
      onFit: fitToWidth,
      onUndo: undo,
      onRedo: redo,
      onAdjustDisplayScale: (direction) => {
        const next = stepDisplayScale(
          displayScalePreferenceRef.current,
          uiScaleRef.current,
          direction,
        );
        if (next == null) return;
        displayScalePreferenceRef.current = next;
        uiScaleRef.current = resolveUiScale(
          window.innerWidth,
          window.innerHeight,
          next,
        );
        writeDisplayScalePreference(next);
        handleDisplayScaleChange(next);
      },
      onFocusEditTask: focusDetailName,
      onDeleteTask: requestDeleteTask,
      onToggleLinkMode: toggleLinkMode,
      onToggleConnectionLinkMode: toggleConnectionLinkMode,
      onOpenTaskNote: (taskId) => schedule.openTaskNoteDialog(taskId),
      onToggleLineage: () => schedule.toggleLineage(),
      onAddTask: () => setAddOpen(true),
      onAddMilestone: () => {
        setAddMilestoneInitialDate(null);
        setAddMilestoneInitialGroupId(null);
        setAddMilestoneOpen(true);
      },
      onDuplicateTask: (taskId) => openDuplicateDialog(taskId),
      selectedTaskId: schedule.selectedTaskId,
      onCreateSpeechBubbleForRow: (rowId) =>
        schedule.createSpeechBubbleForRow(rowId),
      onEditSpeechBubble: () => schedule.requestSpeechBubbleEdit(),
      onDeleteSpeechBubble: () => {
        if (
          !singleBubbleActionAllowed(
            schedule.selectedBubbleIds,
            schedule.selectedTaskIds,
          )
        )
          return;
        const bubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
        if (bubbleId == null) return;
        schedule.deleteSpeechBubble(bubbleId);
      },
      onToggleSpeechBubbleBold: () => {
        if (
          !singleBubbleActionAllowed(
            schedule.selectedBubbleIds,
            schedule.selectedTaskIds,
          )
        )
          return;
        const bubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
        if (bubbleId == null) return;
        const bubble = schedule.bubbles?.find((item) => item.id === bubbleId);
        schedule.commitSpeechBubbleStyle(bubbleId, {
          bold: bubble?.bold === true ? false : true,
        });
      },
      onSetSpeechBubbleFontSizeSm: () => {
        if (
          !singleBubbleActionAllowed(
            schedule.selectedBubbleIds,
            schedule.selectedTaskIds,
          )
        )
          return;
        const bubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
        if (bubbleId == null) return;
        schedule.commitSpeechBubbleStyle(bubbleId, { fontSize: "sm" });
      },
      onSetSpeechBubbleFontSizeMd: () => {
        if (
          !singleBubbleActionAllowed(
            schedule.selectedBubbleIds,
            schedule.selectedTaskIds,
          )
        )
          return;
        const bubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
        if (bubbleId == null) return;
        schedule.commitSpeechBubbleStyle(bubbleId, { fontSize: "md" });
      },
      onSetSpeechBubbleFontSizeLg: () => {
        if (
          !singleBubbleActionAllowed(
            schedule.selectedBubbleIds,
            schedule.selectedTaskIds,
          )
        )
          return;
        const bubbleId = soleSelectedBubbleId(schedule.selectedBubbleIds);
        if (bubbleId == null) return;
        schedule.commitSpeechBubbleStyle(bubbleId, { fontSize: "lg" });
      },
      onSelectPreviousSpeechBubble: () =>
        schedule.stepSpeechBubbleSelection(
          chartVisibleRows,
          visibleSpeechBubbleIds,
          "prev",
        ),
      onSelectNextSpeechBubble: () =>
        schedule.stepSpeechBubbleSelection(
          chartVisibleRows,
          visibleSpeechBubbleIds,
          "next",
        ),
      onToggleBubblesHidden: () => schedule.toggleSpeechBubblesHidden(),
      speechBubbleAddRowId: speechBubblePaletteFields.speechBubbleTargetRowId,
      selectedBubbleId: speechBubblePaletteFields.selectedBubbleId,
    }),
    [
      chartVisibleRows,
      copyScheduleDiff,
      fitToWidth,
      flushTitleEdit,
      focusDetailName,
      handleCheckForUpdates,
      handleClearRecentHistory,
      handleDisplayScaleChange,
      handleExportWorkspace,
      handleSaveWorkspace,
      openDuplicateDialog,
      openGuide,
      openShortcuts,
      redo,
      requestDeleteTask,
      requestOpenFromRecentWithTitleFlush,
      schedule,
      scheduleFile,
      scrollToToday,
      setTierZoom,
      showScheduleDiff,
      speechBubblePaletteFields.selectedBubbleId,
      speechBubblePaletteFields.speechBubbleTargetRowId,
      visibleSpeechBubbleIds,
      storeDistribution,
      toggleConnectionLinkMode,
      toggleLinkMode,
      undo,
      workspaceBinding,
    ],
  );

  const runCommandPalette = useCallback(
    (target: CommandPaletteRunTarget) => {
      dispatchCommandPaletteRunTarget(target, paletteCommandDispatchHandlers);
    },
    [paletteCommandDispatchHandlers],
  );

  useTextSelectionLock();

  useAppKeyboard({
    rowHeight,
    scrollBy,
    fileBusy,
    save: saveWithTitleFlush,
    requestOpen: requestOpenWithTitleFlush,
    requestOpenInNewWindow: requestOpenInNewWindowWithTitleFlush,
    categories,
    selectedTaskId,
    linkSourceId,
    linkKind,
    startupSettled: scheduleFile.startupSettled,
    toggleLinkMode,
    toggleConnectionLinkMode,
    openTaskNote: schedule.openTaskNoteDialog,
    clearLinkMode,
    removePredecessorLink,
    removeTaskConnection,
    chartPointerRef,
    closeFloatingMenus,
    requestDeleteTask,
    undo,
    redo,
    taskSearchRef,
    displayScalePreferenceRef,
    uiScaleRef,
    onDisplayScaleChange: handleDisplayScaleChange,
    writeDisplayScalePreference,
    requestApplicationQuit: () => {
      void requestApplicationQuitViaTauri();
    },
    isSpeechBubbleDragInteractionLocked,
    onOpenShortcuts: openShortcuts,
    commandPaletteOpen,
    onOpenCommandPalette: () => setCommandPaletteOpen(true),
    onCloseCommandPalette: () => setCommandPaletteOpen(false),
    visibleRows,
    selectTask: (taskId) => {
      clearDiffNavigationMark();
      schedule.selectTask(taskId);
      revealTaskRow(taskId);
    },
    selectedTaskIds: schedule.selectedTaskIds,
    navigateTaskSelection: (rows, direction, extend, onAfter) => {
      clearDiffNavigationMark();
      navigateTaskSelection(rows, direction, extend, onAfter);
    },
    moveTaskByDays,
    moveSelectedTasksByDays: schedule.moveSelectedTasksByDays,
    shiftTaskEndByDays,
    focusDetailName,
    revealTaskRow,
    copyScheduleDiff,
    onAddTask: () => setAddOpen(true),
    onAddMilestone: () => {
      setAddMilestoneInitialDate(null);
      setAddMilestoneInitialGroupId(null);
      setAddMilestoneOpen(true);
    },
    onDuplicateTask: openDuplicateDialog,
    commitTaskReorder: schedule.commitTaskReorder,
    filterPanelOpen,
    onOpenSettings: () => {
      setSettingsSection("display");
      setSettingsOpen(true);
    },
    onGoToday: scrollToToday,
    onSetViewTier: (tier) => {
      if (tier === "fit") fitToWidth();
      else setTierZoom(tier);
    },
    onToggleLineage: () => schedule.toggleLineage(),
    onToggleFilterPanel: () => setFilterPanelOpen((open) => !open),
    onToggleTaskConfidence: () => {
      for (const taskId of schedule.selectedTaskIds) {
        const task = findTaskInDocument(
          schedule.categories,
          schedule.outline,
          taskId,
        );
        if (!task) continue;
        schedule.setTaskConfidence(
          taskId,
          task.confidence === "tentative" ? "committed" : "tentative",
        );
      }
    },
    selectedBubbleId: speechBubblePaletteFields.selectedBubbleId,
    selectedBubbleIds: schedule.selectedBubbleIds,
    hoveredBubbleIdRef,
    speechBubbleTextEditing: speechBubblePaletteFields.speechBubbleTextEditing,
    visibleSpeechBubbleCount:
      speechBubblePaletteFields.visibleSpeechBubbleCount,
    onEditSpeechBubble: (bubbleId) =>
      schedule.requestSpeechBubbleEdit(bubbleId),
    onSelectSpeechBubblePrev: () =>
      schedule.stepSpeechBubbleSelection(
        chartVisibleRows,
        visibleSpeechBubbleIds,
        "prev",
      ),
    onSelectSpeechBubbleNext: () =>
      schedule.stepSpeechBubbleSelection(
        chartVisibleRows,
        visibleSpeechBubbleIds,
        "next",
      ),
    isSpeechBubbleCollapsed: (bubbleId) =>
      schedule.collapsedBubbleIdSet.has(bubbleId),
    onToggleSpeechBubbleCollapse: () => {
      const bubbleId =
        speechBubblePaletteFields.selectedBubbleId ??
        hoveredBubbleIdRef.current;
      if (bubbleId != null) schedule.toggleSpeechBubbleCollapsed(bubbleId);
    },
    onExpandSpeechBubble: (bubbleId) => schedule.expandSpeechBubble(bubbleId),
  });

  useMacOSAppMenu(
    {
    fileBusy: () => scheduleFile.fileBusy || !scheduleFile.startupSettled,
    onOpen: requestOpenWithTitleFlush,
    onOpenRecent: requestOpenFromRecentWithTitleFlush,
    onClearRecentHistory: handleClearRecentHistory,
    onOpenInNewWindow: requestOpenInNewWindowWithTitleFlush,
    onSave: () => saveWithTitleFlush(false),
    onSaveAs: () => saveWithTitleFlush(true),
    onSaveWorkspace: () => {
      flushTitleEdit();
      void handleSaveWorkspace();
    },
    onExportHtml: () => {
      flushTitleEdit();
      setExportOpen(true);
    },
    onExportWorkspace: workspaceBinding ? undefined : () => {
      flushTitleEdit();
      void handleExportWorkspace();
    },
    onShowJson: () => {
      flushTitleEdit();
      setJsonOpen(true);
    },
    onShowDiff: showScheduleDiff,
    onCopyDiff: () => {
      flushTitleEdit();
      copyScheduleDiff();
    },
    onOpenGuide: openGuide,
    onOpenShortcuts: openShortcuts,
    onOpenSettings: () => {
      setSettingsSection("display");
      setSettingsOpen(true);
    },
    onCheckForUpdates: storeDistribution
      ? undefined
      : () => handleCheckForUpdates(false),
    onGoToday: scrollToToday,
    onSetTier: setTierZoom,
    onFit: fitToWidth,
    statusCatalogEditorBlocksDocumentUndo: () =>
      (statusEditorOverlayRef.current?.open ?? false) ||
      (colorEditorOverlayRef.current?.open ?? false) ||
      (memberEditorOverlayRef.current?.open ?? false) ||
      fieldExtensionEditorOverlay.open,
    onUndo: () => {
      if (fieldExtensionEditorOverlay.open) {
        if (fieldExtensionEditorOverlay.discardPrompt) {
          return;
        }
        fieldExtensionEditorPanelRef.current?.undo();
        return;
      }
      const colorOverlay = colorEditorOverlayRef.current;
      if (colorOverlay?.open) {
        if (
          colorOverlay.discardPrompt ||
          colorOverlay.copyConfirmOpen ||
          colorOverlay.removeConfirmOpen
        ) {
          return;
        }
        colorCatalogEditorPanelRef.current?.undo();
        return;
      }
      const memberOverlay = memberEditorOverlayRef.current;
      if (memberOverlay?.open) {
        if (
          memberOverlay.discardPrompt ||
          memberOverlay.copyConfirmOpen ||
          memberOverlay.removeConfirmOpen
        ) {
          return;
        }
        memberCatalogEditorPanelRef.current?.undo();
        return;
      }
      const overlay = statusEditorOverlayRef.current;
      if (overlay?.open) {
        if (
          overlay.discardPrompt ||
          overlay.copyConfirmOpen ||
          overlay.removeConfirmOpen
        ) {
          return;
        }
        statusCatalogEditorPanelRef.current?.undo();
        return;
      }
      undo();
    },
    onRedo: () => {
      if (fieldExtensionEditorOverlay.open) {
        if (fieldExtensionEditorOverlay.discardPrompt) {
          return;
        }
        fieldExtensionEditorPanelRef.current?.redo();
        return;
      }
      const colorOverlay = colorEditorOverlayRef.current;
      if (colorOverlay?.open) {
        if (
          colorOverlay.discardPrompt ||
          colorOverlay.copyConfirmOpen ||
          colorOverlay.removeConfirmOpen
        ) {
          return;
        }
        colorCatalogEditorPanelRef.current?.redo();
        return;
      }
      const memberOverlay = memberEditorOverlayRef.current;
      if (memberOverlay?.open) {
        if (
          memberOverlay.discardPrompt ||
          memberOverlay.copyConfirmOpen ||
          memberOverlay.removeConfirmOpen
        ) {
          return;
        }
        memberCatalogEditorPanelRef.current?.redo();
        return;
      }
      const overlay = statusEditorOverlayRef.current;
      if (overlay?.open) {
        if (
          overlay.discardPrompt ||
          overlay.copyConfirmOpen ||
          overlay.removeConfirmOpen
        ) {
          return;
        }
        statusCatalogEditorPanelRef.current?.redo();
        return;
      }
      redo();
    },
    onToggleSpeechBubblesHidden: () => schedule.toggleSpeechBubblesHidden(),
    onQuitApplication: () => {
      void requestApplicationQuitViaTauri();
    },
    },
    recentFilesStore,
    schedule.bubblesHidden,
  );

  useEffect(() => {
    if (contextMenu == null) return;
    const closeIfDialog = () => {
      if (document.querySelector('[role="dialog"]') != null) {
        setContextMenu(null);
      }
    };
    closeIfDialog();
    const observer = new MutationObserver(closeIfDialog);
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, [contextMenu]);

  const openTaskContextMenu = useCallback(
    (
      taskId: ScheduleId,
      x: number,
      y: number,
      surface: ContextMenuTaskSurface,
    ) => {
      if (linkSourceId != null) return;
      captureBarVisibleSpanForPreserve(taskId);
      schedule.selectTaskFromContextMenu(taskId);
      revealTaskRow(taskId);
      setContextMenu({ kind: "task", taskId, x, y, surface });
    },
    [captureBarVisibleSpanForPreserve, linkSourceId, revealTaskRow, schedule],
  );

  const openTaskContextMenuFromSidebar = useCallback(
    (taskId: ScheduleId, x: number, y: number) => {
      openTaskContextMenu(taskId, x, y, "sidebar");
    },
    [openTaskContextMenu],
  );

  const openTaskContextMenuFromChart = useCallback(
    (taskId: ScheduleId, x: number, y: number) => {
      openTaskContextMenu(taskId, x, y, "chart");
    },
    [openTaskContextMenu],
  );

  const createSpeechBubbleForTaskContextMenu = useCallback(
    (
      taskId: ScheduleId,
      surface: ContextMenuTaskSurface,
      clientX: number,
      clientY: number,
    ) => {
      if (surface === "sidebar") {
        schedule.createSpeechBubbleForRow(taskId);
        return;
      }
      const overlayEl =
        mainRef.current?.querySelector(".chart-bar-bubbles-overlay") ??
        mainRef.current?.querySelector(".timeline-body");
      const overlayRect =
        overlayEl instanceof HTMLElement
          ? overlayEl.getBoundingClientRect()
          : null;
      const liveAnchors = buildTimelineTaskAnchors({
        visibleRows: chartVisibleRows,
        scrollY,
        rowHeight,
        barHeight,
        pxPerDay,
        dateToX,
      });
      const env = chartBarBubbleLayoutEnvFromTimeline({
        rows: chartVisibleRows,
        scrollX,
        scrollY,
        viewportWidth: Math.max(200, timelineWidth),
        viewportHeight: bodyHeight,
        rowHeight,
        barHeight,
        hiddenIndexes: stickyLayout.hiddenIndexes,
        stickyDraws: stickyLayout.draws,
        scale: uiScale,
        liveAnchors,
        collapsedBubbleIds: schedule.collapsedBubbleIdSet,
        bubblesHidden: schedule.bubblesHidden,
      });
      const { attach } = barSpeechBubbleAddOffer({
        env,
        taskId,
        overlayRect,
        clientX,
        clientY,
      });
      schedule.createSpeechBubbleForBar(taskId, attach);
    },
    [
      barHeight,
      bodyHeight,
      chartVisibleRows,
      dateToX,
      pxPerDay,
      rowHeight,
      schedule,
      scrollX,
      scrollY,
      stickyLayout.draws,
      stickyLayout.hiddenIndexes,
      timelineWidth,
      uiScale,
    ],
  );

  const createSpeechBubbleForLinkContextMenu = useCallback(
    (
      fromId: ScheduleId,
      toId: ScheduleId,
      linkKind: "predecessor" | "connection",
      clientX: number,
      clientY: number,
    ) => {
      const overlay =
        mainRef.current?.querySelector(".chart-bar-bubbles-overlay") ??
        mainRef.current?.querySelector(".timeline-body");
      if (!(overlay instanceof HTMLElement)) return;
      const overlayRect = overlay.getBoundingClientRect();
      const pointer = clientOffsetInRect(clientX, clientY, overlayRect);
      const polylines = linkPolylinesRef.current;
      const link =
        linkKind === "predecessor"
          ? polylines.find(
              (item) =>
                (item.kind ?? "predecessor") === "predecessor" &&
                item.fromId === fromId &&
                item.toId === toId,
            )
          : polylines.find(
              (item) =>
                item.kind === "connection" &&
                connectionPairKey(item.fromId, item.toId) ===
                  connectionPairKey(fromId, toId),
            );
      if (link == null) return;
      const offer = linkSpeechBubbleAddOffer(link, pointer);
      if (offer == null) return;
      schedule.createSpeechBubbleFromOffer(offer);
    },
    [schedule],
  );

  const createSpeechBubbleForBubbleContextMenu = useCallback(
    (bubbleId: ScheduleId, clientX: number, clientY: number) => {
      if (schedule.displayedCollapsedBubbleIdSet.has(bubbleId)) {
        const offer = bubbleSpeechBubbleAddOffer({
          bubbleId,
          collapsed: true,
          box: null,
          pointer: null,
        });
        if (offer == null) return;
        schedule.createSpeechBubbleFromOffer(offer);
        return;
      }
      const element = document.querySelector(
        `.sidebar-bubble[data-bubble-id="${bubbleId}"]`,
      );
      if (!(element instanceof HTMLElement)) return;
      const elementRect = element.getBoundingClientRect();
      const offsetParent = element.offsetParent;
      const originRect =
        offsetParent instanceof HTMLElement
          ? offsetParent.getBoundingClientRect()
          : elementRect;
      const pointer = clientOffsetInRect(clientX, clientY, originRect);
      const elementAtOrigin = clientOffsetInRect(
        elementRect.left,
        elementRect.top,
        originRect,
      );
      const box = {
        left: elementAtOrigin.x,
        top: elementAtOrigin.y,
        width: elementRect.width,
        height: elementRect.height,
      };
      const offer = bubbleSpeechBubbleAddOffer({
        bubbleId,
        collapsed: false,
        box,
        pointer,
      });
      if (offer == null) return;
      schedule.createSpeechBubbleFromOffer(offer);
    },
    [schedule],
  );

  const createSpeechBubbleForMilestoneContextMenu = useCallback(
    (milestoneId: ScheduleId, clientX: number, clientY: number) => {
      const host = mainRef.current?.querySelector(
        ".timeline-milestone-band-host",
      );
      if (!(host instanceof HTMLElement)) return;
      const hostRect = host.getBoundingClientRect();
      const pointer = clientToStage(clientX, clientY, hostRect);
      const msChartSpace = createChartSpace({
        origin: viewStart,
        pxPerDay,
        scrollX,
      });
      const env = chartMilestoneBubbleLayoutEnvFromBand({
        bandLayout: milestoneBandLayout,
        milestones,
        origin: viewStart,
        scrollX,
        viewportWidth: Math.max(200, timelineWidth),
        scale: uiScale,
        pxPerDay,
        dateToViewportX: msChartSpace.dateToViewportX,
        diamondSize: milestoneDiamondSize,
        collapsedBubbleIds: schedule.collapsedBubbleIdSet,
        bubblesHidden: schedule.bubblesHidden,
        bandVisible: milestoneBandHeight > 0,
      });
      const offer = milestoneSpeechBubbleAddOffer(env, milestoneId, pointer);
      if (offer == null) return;
      schedule.createSpeechBubbleFromOffer(offer);
    },
    [
      milestoneBandHeight,
      milestoneBandLayout,
      milestoneDiamondSize,
      milestones,
      pxPerDay,
      schedule,
      scrollX,
      timelineWidth,
      uiScale,
      viewStart,
    ],
  );

  const openMilestoneContextMenu = useCallback(
    (milestoneId: ScheduleId, x: number, y: number) => {
      if (linkSourceId != null) return;
      setContextMenu({ kind: "milestone", milestoneId, x, y });
    },
    [linkSourceId],
  );

  const openMilestoneGroupContextMenu = useCallback(
    (groupId: ScheduleId, x: number, y: number) => {
      if (linkSourceId != null) return;
      setContextMenu({ kind: "milestoneGroup", groupId, x, y });
    },
    [linkSourceId],
  );

  const openSpeechBubbleContextMenu = useCallback(
    (bubbleId: ScheduleId, x: number, y: number) => {
      if (linkSourceId != null) return;
      setContextMenu({ kind: "speechBubble", bubbleId, x, y });
    },
    [linkSourceId],
  );

  const openHierarchyContextMenu = useCallback(
    (
      kind: "category" | "group" | "outline",
      id: ScheduleId,
      x: number,
      y: number,
    ) => {
      if (linkSourceId != null) return;
      if (kind === "outline") {
        setContextMenu({ kind: "hierarchy", id, x, y });
        return;
      }
      setContextMenu({ kind, id, x, y });
    },
    [linkSourceId],
  );

  const openHierarchyEdit = useCallback(
    (kind: "category" | "group" | "outline", id: ScheduleId) => {
      if (linkSourceId != null) return;
      schedule.openHierarchyEdit(kind, id);
    },
    [linkSourceId, schedule],
  );

  const openLinkContextMenu = useCallback(
    (
      fromId: ScheduleId,
      toId: ScheduleId,
      x: number,
      y: number,
      linkKind: "predecessor" | "connection",
    ) => {
      setContextMenu({ kind: "link", fromId, toId, linkKind, x, y });
    },
    [],
  );

  const openAddMilestoneContextMenu = useCallback(
    (chartX: number, clientX: number, clientY: number, bandY?: number) => {
      if (linkSourceId != null) return;
      const date = isoDateAtChartX(
        viewStart,
        scrollX,
        pxPerDay,
        chartX,
        viewTotalDays,
      );
      if (date == null) return;
      const groupId =
        bandY != null
          ? milestoneGroupIdAtBandY(
              milestoneBandLayout.blocks,
              milestoneBandStageYFromAccumulated(bandY),
            )
          : null;
      setContextMenu({
        kind: "addMilestone",
        date,
        groupId,
        x: clientX,
        y: clientY,
      });
    },
    [
      linkSourceId,
      milestoneBandLayout,
      pxPerDay,
      viewStart,
      viewTotalDays,
      scrollX,
    ],
  );

  const onLinkTargetClick = useCallback(
    (taskId: ScheduleId) => {
      if (linkSourceId == null || linkKind == null) return;
      if (taskId === linkSourceId) {
        clearLinkMode();
        return;
      }
      if (linkKind === "predecessor") {
        setLinkError(addPredecessorLink(linkSourceId, taskId));
        return;
      }
      const rejection = connectionPairRejection(
        schedule.connections,
        linkSourceId,
        taskId,
      );
      if (rejection != null) {
        setLinkError(rejection);
        return;
      }
      setLinkError(null);
      setChartConnectionOtherId(taskId);
    },
    [
      addPredecessorLink,
      clearLinkMode,
      linkKind,
      linkSourceId,
      schedule.connections,
    ],
  );

  useEffect(() => {
    if (import.meta.env.MODE !== "manual-screenshot") return;
    const openForCapture = () => {
      const row =
        document.querySelector<HTMLElement>(
          ".sidebar-row.task.selected:not(.sidebar-row--explanation-trial)",
        ) ??
        document.querySelector<HTMLElement>(
          ".sidebar-row.task:not(.sidebar-row--explanation-trial)",
        );
      const taskId = row?.dataset.taskId ?? null;
      if (taskId == null) return;
      openTaskContextMenu(taskId as ScheduleId, 520, 360, "sidebar");
    };
    (
      window as Window & {
        __manualScreenshotOpenTaskContextMenu?: () => void;
      }
    ).__manualScreenshotOpenTaskContextMenu = openForCapture;
    return () => {
      delete (
        window as Window & {
          __manualScreenshotOpenTaskContextMenu?: () => void;
        }
      ).__manualScreenshotOpenTaskContextMenu;
    };
  }, [openTaskContextMenu]);

  const contextMenuItemHandlers = useMemo(
    () => ({
      setMilestoneMarkVisible,
      showOnlyMilestoneMark,
      openMilestoneEdit,
      setMilestoneConfidence,
      setDeleteMilestoneId,
      removeTaskConnection,
      removePredecessorLink,
      openAddMilestone: (date: string, groupId: ScheduleId | null) => {
        setAddMilestoneInitialDate(date);
        setAddMilestoneInitialGroupId(groupId);
        setAddMilestoneOpen(true);
      },
      setMilestoneGroupVisible,
      showOnlyMilestoneGroup,
      openHierarchyEdit,
      openAddCategoryAfter,
      openAddGroupToCategory,
      openAddGroupAfter,
      openAddOutlineSiblingAfter,
      openAddOutlineChild,
      openDeleteHierarchy,
      setDeleteOpen,
      openTaskForEdit,
      openDuplicateDialog,
      setTaskConfidence,
      openTaskNoteDialog,
      clearLineage,
      showLineage,
      startConnectionLink,
      createSpeechBubbleForRow: schedule.createSpeechBubbleForRow,
      createSpeechBubbleForTaskContextMenu,
      createSpeechBubbleForLinkContextMenu,
      createSpeechBubbleForMilestoneContextMenu,
      createSpeechBubbleForBubbleContextMenu,
      deleteSpeechBubble: schedule.deleteSpeechBubble,
      toggleSpeechBubbleCollapsed: schedule.toggleSpeechBubbleCollapsed,
      commitSpeechBubbleStyle: schedule.commitSpeechBubbleStyle,
    }),
    [
      setMilestoneMarkVisible,
      showOnlyMilestoneMark,
      openMilestoneEdit,
      setMilestoneConfidence,
      removeTaskConnection,
      removePredecessorLink,
      setMilestoneGroupVisible,
      showOnlyMilestoneGroup,
      openHierarchyEdit,
      openAddCategoryAfter,
      openAddGroupToCategory,
      openAddGroupAfter,
      openAddOutlineSiblingAfter,
      openAddOutlineChild,
      openDeleteHierarchy,
      openTaskForEdit,
      openDuplicateDialog,
      setTaskConfidence,
      openTaskNoteDialog,
      clearLineage,
      showLineage,
      startConnectionLink,
      schedule.createSpeechBubbleForRow,
      createSpeechBubbleForTaskContextMenu,
      createSpeechBubbleForLinkContextMenu,
      createSpeechBubbleForMilestoneContextMenu,
      createSpeechBubbleForBubbleContextMenu,
      schedule.deleteSpeechBubble,
      schedule.toggleSpeechBubbleCollapsed,
      schedule.commitSpeechBubbleStyle,
    ],
  );

  const contextMenuItems = useMemo(() => {
    if (contextMenu == null) return [];
    const speechBubbleCollapsed =
      contextMenu.kind === "speechBubble" &&
      schedule.displayedCollapsedBubbleIdSet.has(contextMenu.bubbleId);
    return buildContextMenuItems({
      target: contextMenuTarget(contextMenu),
      taskContextMenu:
        contextMenu.kind === "task"
          ? {
              surface: contextMenu.surface,
              clientX: contextMenu.x,
              clientY: contextMenu.y,
            }
          : undefined,
      linkContextMenu:
        contextMenu.kind === "link"
          ? { clientX: contextMenu.x, clientY: contextMenu.y }
          : undefined,
      milestoneContextMenu:
        contextMenu.kind === "milestone"
          ? { clientX: contextMenu.x, clientY: contextMenu.y }
          : undefined,
      speechBubbleContextMenu:
        contextMenu.kind === "speechBubble"
          ? { clientX: contextMenu.x, clientY: contextMenu.y }
          : undefined,
      categories,
      outline,
      levels,
      milestones,
      hierarchyAligned: hierarchyLayout.aligned,
      visibleMilestoneGroupIds,
      hiddenMilestoneIdSet,
      selectedTaskCount: schedule.selectedTaskIds.length,
      lineageTaskId: lineageTask?.id,
      commandKey: usesCommandKey(navigator.platform || navigator.userAgent),
      canDeleteOutlineBranch,
      bubbles: schedule.bubbles,
      speechBubbleTextEditing: schedule.speechBubbleEditingId != null,
      speechBubbleCollapsed,
      colorScheme: resolvedColorScheme,
      handlers: contextMenuItemHandlers,
    });
  }, [
    categories,
    contextMenu,
    contextMenuItemHandlers,
    hierarchyLayout.aligned,
    hiddenMilestoneIdSet,
    levels,
    resolvedColorScheme,
    schedule.bubbles,
    schedule.speechBubbleEditingId,
    schedule.displayedCollapsedBubbleIdSet,
    lineageTask?.id,
    milestones,
    outline,
    schedule.selectedTaskIds.length,
    visibleMilestoneGroupIds,
    canDeleteOutlineBranch,
  ]);


  return (
    <div
      className="app"
      style={{
        ["--s" as string]: uiScale,
        ["--chart-header-height" as string]: `${headerHeight}px`,
        ["--sidebar-w" as string]: sidebarWidth,
        ["--diff-panel-inset" as string]: diffPanelInset,
        userSelect: "none",
      }}
    >
      <style data-text-selection-lock>{`
.app {
  user-select: none;
}
.settings-app-version {
  user-select: none;
}
textarea,
input:not([type]),
input[type="text"],
input[type="search"],
input[type="url"],
input[type="tel"],
input[type="password"],
input[type="email"],
input[type="number"],
input[type="date"],
input[type="datetime-local"],
input[type="time"],
input[type="month"],
input[type="week"],
[contenteditable="true"],
[contenteditable=""] {
  user-select: text;
}
`}</style>
      <p className="filter-panel-sr-only" role="status" aria-live="polite">
        {titleBlankNotice}
      </p>
      <div className="app-workspace">
        <div
          className="app-workspace-content"
          inert={
            statusEditorOverlay.open ||
            colorEditorOverlay.open ||
            memberEditorOverlay.open ||
            fieldExtensionEditorOverlay.open
              ? true
              : undefined
          }
        >
      <Toolbar
        title={showScheduleBody ? schedule.title : ""}
        titleDiffMarked={diffNavigationMark.title}
        statuses={displayStatuses}
        filters={schedule.filters}
        searchField={schedule.searchField}
        onSearchFieldChange={schedule.setSearchField}
        milestones={schedule.milestones}
        milestoneGroups={schedule.milestoneGroups}
        hiddenMilestoneGroupIds={schedule.hiddenMilestoneGroupIds}
        hiddenMilestoneIds={schedule.hiddenMilestoneIds}
        onMilestoneGroupVisible={schedule.setMilestoneGroupVisible}
        onMilestoneMarkVisible={schedule.setMilestoneMarkVisible}
        onShowAllMilestoneMarks={schedule.showAllMilestoneMarks}
        assigneeFilterOptions={schedule.assigneeFilterOptions}
        scheduleTags={schedule.scheduleTags}
        scheduleFields={editableFieldDefs}
        tier={tier}
        lineageName={schedule.lineageTask?.name ?? null}
        canStartLineage={schedule.selectedTaskId != null}
        canStartLineageWithConnections={schedule.selectedTaskIds.length === 1}
        onToggleLineage={schedule.toggleLineage}
        onShowLineageWithConnections={() => {
          const id = schedule.selectedTaskIds[0];
          if (id != null) schedule.showLineageWithConnections(id);
        }}
        linkSourceName={
          linkSourceId == null
            ? null
            : (findTaskInDocument(
                schedule.categories,
                schedule.outline,
                linkSourceId,
              )?.name ?? null)
        }
        linkKind={linkKind}
        canStartLink={schedule.selectedTaskId != null || linkSourceId != null}
        onLinkMainButton={onLinkMainButton}
        onRequestChartLink={applyChartLinkRequest}
        onFiltersChange={schedule.updateFilters}
        onPatchFieldFilter={schedule.patchFieldFilter}
        onUpdateFieldFilters={schedule.updateFieldFilters}
        onGoToday={scrollToToday}
        onSetTier={setTierZoom}
        onFit={fitToWidth}
        onUndo={undo}
        onRedo={redo}
        canUndo={schedule.canUndo}
        canRedo={schedule.canRedo}
        onOpenGuide={openGuide}
        onOpenShortcuts={openShortcuts}
        onShowJson={() => {
          flushTitleEdit();
          setJsonOpen(true);
        }}
        onShowDiff={showScheduleDiff}
        onCopyDiff={() => {
          flushTitleEdit();
          copyScheduleDiff();
        }}
        onOpen={() => {
          flushTitleEdit();
          scheduleFile.requestOpen();
        }}
        recentFilesStore={recentFilesStore}
        onRefreshRecentFiles={refreshRecentFiles}
        onOpenRecent={requestOpenFromRecentWithTitleFlush}
        onClearRecentHistory={handleClearRecentHistory}
        onOpenInNewWindow={() => {
          flushTitleEdit();
          scheduleFile.requestOpenInNewWindow();
        }}
        onSave={() => {
          flushTitleEdit();
          void scheduleFile.save(false);
        }}
        onSaveAs={() => {
          flushTitleEdit();
          void scheduleFile.save(true);
        }}
        onCommitTitle={onCommitTitle}
        onTitleEditingChange={setTitleEditing}
        onTitleBlankCommit={showTitleBlankNotice}
        titleEditHandleRef={titleEditHandleRef}
        titleEditRequestToken={titleEditRequestToken}
        hierarchyEditDisabled={
          scheduleFile.fileBusy || !scheduleFile.startupSettled
        }
        hierarchyButtonRef={hierarchyButtonRef}
        onOpenHierarchy={() => {
          flushTitleEdit();
          setHierarchyHadDocumentLevels(schedule.documentHasExplicitLevels());
          setHierarchyLevelsOpen(true);
        }}
        filterPanelOpen={filterPanelOpen}
        onFilterPanelOpenChange={setFilterPanelOpen}
        onOpenSettings={() => {
          setSettingsSection("display");
          setSettingsOpen(true);
        }}
        onCheckForUpdates={
          isTauri() && !storeDistribution
            ? () => handleCheckForUpdates(false)
            : undefined
        }
        bubblesHidden={schedule.bubblesHidden}
        onToggleSpeechBubblesHidden={() => schedule.toggleSpeechBubblesHidden()}
        onExportHtml={() => {
          flushTitleEdit();
          setExportOpen(true);
        }}
        onExportWorkspace={
          isTauri() && !workspaceBinding ? handleExportWorkspace : undefined
        }
        onSaveWorkspace={isTauri() ? handleSaveWorkspace : undefined}
        canDelete={schedule.selectedTaskIds.length > 0}
        onAdd={() => setAddOpen(true)}
        onAddMilestone={() => {
          setAddMilestoneInitialDate(null);
          setAddMilestoneInitialGroupId(null);
          setAddMilestoneOpen(true);
        }}
        addTopLevelMenuLabel={addTopLevelMenuLabel}
        onAddTopLevel={() => {
          if (
            schedule.hierarchyLayout.useLegacyCategoryRows ||
            schedule.usesOutlineStorage
          ) {
            schedule.openAddOutlineHeadingFromToolbar();
          }
        }}
        onDelete={() => {
          if (schedule.selectedTaskIds.length > 0) setDeleteOpen(true);
        }}
        fileBusy={scheduleFile.fileBusy}
        startupSettled={scheduleFile.startupSettled}
        recentFilesEmptyHint={recentFilesMenuEmptyHint}
        taskSearchRef={taskSearchRef}
      />
      <ActiveFilterBar
        statuses={displayStatuses}
        filters={schedule.filters}
        milestones={schedule.milestones}
        milestoneGroups={schedule.milestoneGroups}
        hiddenMilestoneGroupIds={schedule.hiddenMilestoneGroupIds}
        hiddenMilestoneIds={schedule.hiddenMilestoneIds}
        assigneeLabel={filterAssigneeLabel}
        lineageName={schedule.lineageTask?.name ?? null}
        lineageIncludesConnections={schedule.lineageIncludesConnections}
        onFiltersChange={schedule.updateFilters}
        onClearLineage={schedule.clearLineage}
        onMilestoneGroupVisible={schedule.setMilestoneGroupVisible}
        onMilestoneMarkVisible={schedule.setMilestoneMarkVisible}
        onShowAllMilestoneGroups={schedule.showAllMilestoneGroups}
        onShowAllMilestoneMarks={schedule.showAllMilestoneMarks}
        scheduleTags={schedule.scheduleTags}
        scheduleFields={editableFieldDefs}
      />
      <div ref={mainRef} className="main">
        <Sidebar
          viewportRef={sidebarViewportRef}
          beginRowDrag={beginRowDrag}
          reorderAllowed={reorderAllowed}
          dragGhost={dragGhost}
          isRowHiddenByDragGhost={isRowHiddenByDragGhost}
          onViewportLostPointerCapture={onViewportLostPointerCapture}
          statuses={displayStatuses}
          rowColors={displayColors}
          colorScheme={resolvedColorScheme}
          rows={showScheduleBody ? chartVisibleRows : []}
          scrollY={scrollY}
          viewportHeight={bodyHeight}
          rowHeight={rowHeight}
          selectedTaskIds={selectedTaskIdSet}
          hoveredTaskId={hoveredTaskId}
          diffMarkedSidebar={diffNavigationMark.sidebar}
          diffMarkedMilestoneGroupId={diffNavigationMark.milestoneGroupId}
          onSelectTask={handleSelectTask}
          reorderingTaskId={
            schedule.reorderPreview?.kind === "task"
              ? schedule.reorderPreview.taskId
              : null
          }
          reorderingCategoryId={
            schedule.reorderPreview?.kind === "category"
              ? schedule.reorderPreview.categoryId
              : null
          }
          reorderingGroupId={
            schedule.reorderPreview?.kind === "group"
              ? schedule.reorderPreview.groupId
              : null
          }
          reorderMarkerY={schedule.reorderInsertMarkerY}
          milestoneBandHeight={showScheduleBody ? milestoneBandHeight : 0}
          milestoneBandLayout={milestoneBandLayout}
          milestones={showScheduleBody ? schedule.milestones : []}
          onToggleCollapse={schedule.toggleCollapsed}
          onOpenTaskNote={schedule.openTaskNoteDialog}
          onTaskContextMenu={openTaskContextMenuFromSidebar}
          onHierarchyContextMenu={openHierarchyContextMenu}
          onMilestoneGroupContextMenu={openMilestoneGroupContextMenu}
          onToggleMilestoneGroupGuideLines={toggleMilestoneGroupGuideLines}
          chartLinkKind={linkKind}
          onChartLinkTargetClick={onLinkTargetClick}
          onHierarchyDoubleClick={openHierarchyEdit}
          today={schedule.today}
          memberCatalog={displayMemberMap}
          uiScale={uiScale}
          sidebarWidth={sidebarWidth}
          preferredSidebarWidth={preferredSidebarWidth}
          sidebarWidthMax={sidebarWidthMax}
          onSidebarWidthChange={handleSidebarWidthChange}
          onSidebarWidthCommit={handleSidebarWidthCommit}
          onSidebarWidthReset={handleSidebarWidthReset}
          onSidebarWidthNudge={handleSidebarWidthNudge}
          onWheelRows={onWheelSidebar}
          sticky={stickyLayout}
          sidebarColumns={sidebarColumns}
          chartTopBannerHeight={chartTopBannerHeight}
          explanationOverlay={schedule.explanationOverlay}
        />
        <div className="chart-detail">
        {bulkDiscardNotice ? (
          <p className="filter-panel-sr-only" role="status" aria-live="polite">
            {bulkDiscardNotice}
          </p>
        ) : null}
        <div
          ref={timelineAreaRef}
          className="timeline-slot"
          tabIndex={-1}
          aria-label="スケジュールチャート"
        >
          <p
            className="filter-panel-sr-only"
            aria-live="polite"
            aria-atomic="true"
          >
            {catalogMismatchAnnouncement ?? ""}
          </p>
          {showChartTopBanners ? (
            <div ref={chartTopBannersRef} className="chart-top-banners">
              {hierarchyTopBanner === "mismatch" ? (
                <div className="hierarchy-banner hierarchy-banner-mismatch" role="status">
                  <div>{HIERARCHY_MISMATCH_MESSAGE}</div>
                </div>
              ) : hierarchyTopBanner === "levels" ? (
                <div className="hierarchy-banner" role="status">
                  <div>{schedule.hierarchyLevelBanner}</div>
                </div>
              ) : null}
              {catalogMismatchText ? (
                <div className="catalog-mismatch-banner">
                  <div>{catalogMismatchText}</div>
                </div>
              ) : null}
              {linkSourceId != null ? (
                <div className="link-banner" role="status">
                  <div>
                    {linkKind === "connection"
                      ? "次にクリックしたタスクと繋がりを足します。Esc で中止"
                      : "次にクリックしたタスクを後続にします。Esc で中止"}
                  </div>
                  {linkError ? (
                    <div className="hint-error">{linkError}</div>
                  ) : null}
                </div>
              ) : null}
              {schedule.explanationSessionActive ? (
                <div className="explanation-banner" role="status">
                  <div className="explanation-banner-text">
                    <div style={{ userSelect: "none" }}>説明を表示しています</div>
                    {schedule.explanationOverlay?.summary?.trim() ? (
                      <div
                        className="explanation-banner-summary"
                        data-explanation-overlay=""
                        style={{ userSelect: "none" }}
                      >
                        {schedule.explanationOverlay.summary}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="explanation-banner-dismiss"
                    onClick={() => {
                      schedule.clearExplanationView();
                      timelineAreaRef.current?.focus();
                    }}
                  >
                    説明を消す
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          <Timeline
            statuses={displayStatuses}
            rowColors={displayColors}
            visibleRows={showScheduleBody ? chartVisibleRows : []}
            width={Math.max(200, timelineWidth)}
            rowHeight={rowHeight}
            barHeight={barHeight}
            headerHeight={headerHeight}
            bodyHeight={bodyHeight}
            pxPerDay={pxPerDay}
            scrollX={scrollX}
            scrollY={scrollY}
            tier={tier}
            timelineStart={viewStart}
            timelineEnd={viewTimelineEnd}
            totalDays={viewTotalDays}
            dateToX={view.dateToX}
            xToDate={view.xToDate}
            selectedTaskIds={selectedTaskIdSet}
            selectedTaskId={schedule.selectedTaskId}
            onSelectTask={handleSelectTask}
            onClearSelection={schedule.clearSelection}
            onMoveTask={handleMoveTask}
            onResizeStart={handleResizeStart}
            onResizeEnd={handleResizeEnd}
            links={links}
            connections={taskConnections}
            onOpenEdit={openTaskFromChart}
            onTaskContextMenu={openTaskContextMenuFromChart}
            onWheelBody={onWheelBody}
            onWheelHeader={onWheelHeader}
            onPan={panBy}
            milestones={showScheduleBody ? schedule.milestonesForBandLayout : []}
            milestoneBandLayout={milestoneBandLayout}
            milestoneBandHeight={showScheduleBody ? milestoneBandHeight : 0}
            milestoneLaneHeight={milestoneLaneHeight}
            milestoneDiamondSize={milestoneDiamondSize}
            milestoneFontSize={milestoneFontSize}
            onMoveMilestone={schedule.moveMilestoneByDays}
            onOpenMilestone={schedule.openMilestoneEdit}
            onMilestoneContextMenu={openMilestoneContextMenu}
            milestoneGuideLineIds={milestoneGuideLineIds}
            onToggleMilestoneGuideLine={toggleMilestoneGuideLine}
            diffMarkedMilestoneId={diffNavigationMark.chartMilestoneId}
            diffMarkStrokeWidth={Math.max(2, Math.round(3 * uiScale))}
            today={schedule.today}
            memberCatalog={displayMemberMap}
            calendar={displayCalendar}
            colorScheme={resolvedColorScheme}
            linkSourceId={linkSourceId}
            chartLinkKind={linkKind}
            onLinkTargetClick={onLinkTargetClick}
            onLinkContextMenu={openLinkContextMenu}
            onAddMilestoneContextMenu={openAddMilestoneContextMenu}
            onChartPointer={(pointer) => {
              chartPointerRef.current = pointer;
              if (!isSpeechBubbleDragInteractionLocked()) {
                setHoveredTaskId(pointer.hoverTaskId);
              }
            }}
            sticky={stickyLayout}
            showLightningLine={showLightningLine}
            onBarDragActiveChange={setChartBarDragging}
            explanationOverlay={schedule.explanationOverlay}
            explainOverlayCategories={schedule.categories}
            explainOverlayOutline={schedule.outline}
            explainOverlayLiveAnchorsRef={explainOverlayLiveAnchorsRef}
            uiScale={uiScale}
            sidebarWidth={sidebarWidth}
            canEditDocument={scheduleFile.startupSettled}
            bubbles={schedule.bubbles}
            onCommitSpeechBubbleText={schedule.commitSpeechBubbleText}
            onCommitSpeechBubbleMove={schedule.commitSpeechBubbleMove}
            onCommitSpeechBubbleRetarget={schedule.commitSpeechBubbleRetarget}
            onCommitSpeechBubbleWidth={schedule.commitSpeechBubbleWidth}
            onDeleteSpeechBubble={schedule.deleteSpeechBubble}
            onSpeechBubbleContextMenu={openSpeechBubbleContextMenu}
            speechBubbleAutoEditId={schedule.speechBubbleAutoEditId}
            onSpeechBubbleAutoEditConsumed={schedule.clearSpeechBubbleAutoEdit}
            selectedBubbleId={soleSelectedBubbleId(schedule.selectedBubbleIds)}
            selectedBubbleIds={schedule.selectedBubbleIds}
            selectedTaskIdsForBubbles={schedule.selectedTaskIds}
            setSelectedBubbleIds={schedule.setSelectedBubbleIds}
            clearTaskSelection={schedule.clearSelection}
            restoreTaskSelection={(ids) => {
              schedule.setTaskSelection(
                ids.length === 0
                  ? emptyTaskSelection()
                  : {
                      ids: [...ids],
                      anchorId: ids[ids.length - 1]!,
                      activeId: ids[ids.length - 1]!,
                    },
              );
            }}
            commandKey={commandKey}
            onSelectedBubbleIdChange={schedule.setSelectedBubbleId}
            speechBubbleRequestEditId={schedule.speechBubbleRequestEditId}
            onSpeechBubbleRequestEditConsumed={
              schedule.clearSpeechBubbleRequestEdit
            }
            speechBubbleEditingId={schedule.speechBubbleEditingId}
            onSpeechBubbleEditingIdChange={schedule.setSpeechBubbleEditingId}
            hoveredBubbleIdRef={hoveredBubbleIdRef}
            onWheelBodyDom={onWheelBodyDom}
            onSpeechBubbleTextEditingChange={setSpeechBubbleTextEditing}
            onSpeechBubbleDraggingChange={setSpeechBubbleDragging}
            speechBubbleDiscardInProgressRef={speechBubbleDiscardInProgressRef}
            skipBubbleAutoSelectIdsRef={schedule.skipBubbleAutoSelectIdsRef}
            bubbleMeasuredHeightsRef={bubbleMeasuredHeightsRef}
            linkPolylinesRef={linkPolylinesRef}
            collapsedBubbleIds={schedule.displayedCollapsedBubbleIdSet}
            onToggleSpeechBubbleCollapsed={schedule.toggleSpeechBubbleCollapsed}
            bubblesHidden={schedule.bubblesHidden}
            bubbleBorderWidth={bubbleBorderWidth}
          />
        </div>
        {selectedDetailTask ? (
          <TaskDetailPanel
            statuses={displayStatuses}
            colors={displayColors}
            colorScheme={resolvedColorScheme}
            key={`${selectedDetailTask.id}:${schedule.diskEpoch}`}
            panelRef={detailPanelRef}
            task={selectedDetailTask}
            members={displayMembers ?? []}
            memberCatalog={displayMemberMap}
            tasks={taskRefs}
            milestones={schedule.milestones}
            successorIds={selectedDetailSuccessors}
            onPatch={(patch) =>
              schedule.applyTaskPatch(selectedDetailTask.id, patch)
            }
            documentTags={schedule.scheduleTags}
            onAddTag={(tag) => schedule.appendTaskTag(selectedDetailTask.id, tag)}
            onRemoveTag={(tag) => schedule.dropTaskTag(selectedDetailTask.id, tag)}
            onUpdateTodos={(items) =>
              schedule.setTaskTodos(selectedDetailTask.id, items)
            }
            scheduleFields={editableFieldDefs}
            onSetTaskField={(fieldKey, raw) =>
              schedule.setTaskFieldValue(selectedDetailTask.id, fieldKey, raw)
            }
            onEditingChange={setDetailPanelEditing}
            connections={connectionsForTask(
              schedule.connections,
              selectedDetailTask.id,
            )}
            onAddConnection={(otherTaskId, label) =>
              addTaskConnection(selectedDetailTask.id, otherTaskId, label)
            }
            onUpdateConnectionLabel={(otherTaskId, label) =>
              updateTaskConnectionLabel(
                selectedDetailTask.id,
                otherTaskId,
                label,
              )
            }
            onRemoveConnection={(otherTaskId) =>
              removeTaskConnection(selectedDetailTask.id, otherTaskId)
            }
            connectionAddDialogOpen={connectionAddDialogOpen}
            onConnectionAddDialogOpenChange={setConnectionAddDialogOpen}
          />
        ) : bulkDetailTasks.length > 1 ? (
          <BulkTaskDetailPanel
            statuses={displayStatuses}
            colors={displayColors}
            colorScheme={resolvedColorScheme}
            key={`bulk:${schedule.selectedTaskIds.join(",")}:${schedule.diskEpoch}`}
            tasks={bulkDetailTasks}
            selectedIds={schedule.selectedTaskIds}
            members={displayMembers ?? []}
            memberCatalog={displayMemberMap}
            taskRefs={taskRefs}
            milestones={schedule.milestones}
            documentTags={schedule.scheduleTags}
            onApply={schedule.applyBulkTaskDraft}
            onEditingChange={handleBulkEditingChange}
            onPanelFocus={() => {
              bulkPanelHadFocusRef.current = true;
            }}
          />
        ) : null}
        {diffStrip.visible ? (
          <DiffStrip
            view={diffStrip}
            entries={diffEntries}
            expanded={diffPanelExpanded || diffStrip.kind === "empty"}
            activeIndex={diffActiveIndex}
            rowStatus={diffRowStatus}
            onExpandFromPointer={expandDiffPanelFromPointer}
            onExpandFromKeyboard={expandDiffPanelFromKeyboard}
            onCollapse={collapseDiffPanel}
            onClose={closeDiffStrip}
            onCopy={() => void copyDiffStripText()}
            copyDisabled={scheduleFile.fileBusy}
            listRef={diffListRef}
            onFocus={onDiffStripFocus}
            onBlur={onDiffStripBlur}
            onActiveIndexChange={onDiffActiveIndexChange}
            focusListOnMount={diffFocusListOnMount}
            onFocusListDone={() => setDiffFocusListOnMount(false)}
            rowHeight={rowHeight}
          />
        ) : null}
        </div>
      </div>
        </div>
        <FieldExtensionEditorOverlay
          ref={fieldExtensionEditorPanelRef}
          state={fieldExtensionEditorOverlay}
        />
        {statusEditorOverlay.open ? (
          <StatusCatalogEditorOverlay
            mode={statusEditorOverlay.mode}
            catalogs={statusEditorOverlay.catalogs}
            editingCatalogId={statusEditorOverlay.editingCatalogId}
            editingItems={statusEditorOverlay.editingItems}
            itemsRevision={statusEditorOverlay.itemsRevision}
            appliedCatalogId={statusEditorOverlay.appliedCatalogId}
            workspaceFileLabel={statusEditorOverlay.workspaceFileLabel}
            workspaceAppliedNote={statusEditorOverlay.workspaceAppliedNote}
            busy={statusEditorOverlay.busy}
            message={statusEditorOverlay.message}
            setMessage={statusEditorOverlay.setMessage}
            onDirtyChange={statusEditorOverlay.setDirty}
            discardPrompt={statusEditorOverlay.discardPrompt}
            copyConfirmOpen={statusEditorOverlay.copyConfirmOpen}
            removeConfirmOpen={statusEditorOverlay.removeConfirmOpen}
            dirty={statusEditorOverlay.dirty}
            onConfirmDiscard={() => void statusEditorOverlay.confirmDiscard()}
            onCancelDiscard={statusEditorOverlay.cancelDiscard}
            onConfirmCopy={statusEditorOverlay.confirmCopy}
            onCancelCopy={statusEditorOverlay.cancelCopy}
            onRequestRemoveCatalog={statusEditorOverlay.requestRemoveCatalog}
            onConfirmRemoveCatalog={() =>
              void statusEditorOverlay.confirmRemoveCatalog()
            }
            onCancelRemoveCatalog={statusEditorOverlay.cancelRemoveCatalog}
            onSelectCatalog={statusEditorOverlay.selectCatalog}
            onRequestClose={statusEditorOverlay.requestClose}
            onRequestNewList={statusEditorOverlay.requestNewList}
            onRequestCopyList={statusEditorOverlay.requestCopyList}
            onSaveApp={statusEditorOverlay.save}
            onSaveWorkspace={statusEditorOverlay.saveWorkspace}
            editorPanelRef={statusCatalogEditorPanelRef}
          />
        ) : null}
        {colorEditorOverlay.open ? (
          <ColorCatalogEditorOverlay
            mode={colorEditorOverlay.mode}
            catalogs={colorEditorOverlay.catalogs}
            editingCatalogId={colorEditorOverlay.editingCatalogId}
            editingItems={colorEditorOverlay.editingItems}
            itemsRevision={colorEditorOverlay.itemsRevision}
            appliedCatalogId={colorEditorOverlay.appliedCatalogId}
            workspaceFileLabel={colorEditorOverlay.workspaceFileLabel}
            workspaceAppliedNote={colorEditorOverlay.workspaceAppliedNote}
            busy={colorEditorOverlay.busy}
            message={colorEditorOverlay.message}
            setMessage={colorEditorOverlay.setMessage}
            onDirtyChange={colorEditorOverlay.setDirty}
            discardPrompt={colorEditorOverlay.discardPrompt}
            copyConfirmOpen={colorEditorOverlay.copyConfirmOpen}
            removeConfirmOpen={colorEditorOverlay.removeConfirmOpen}
            dirty={colorEditorOverlay.dirty}
            onConfirmDiscard={() => void colorEditorOverlay.confirmDiscard()}
            onCancelDiscard={colorEditorOverlay.cancelDiscard}
            onConfirmCopy={colorEditorOverlay.confirmCopy}
            onCancelCopy={colorEditorOverlay.cancelCopy}
            onRequestRemoveCatalog={colorEditorOverlay.requestRemoveCatalog}
            onConfirmRemoveCatalog={() =>
              void colorEditorOverlay.confirmRemoveCatalog()
            }
            onCancelRemoveCatalog={colorEditorOverlay.cancelRemoveCatalog}
            onSelectCatalog={colorEditorOverlay.selectCatalog}
            onRequestClose={colorEditorOverlay.requestClose}
            onRequestNewList={colorEditorOverlay.requestNewList}
            onRequestCopyList={colorEditorOverlay.requestCopyList}
            onSaveApp={colorEditorOverlay.save}
            onSaveWorkspace={colorEditorOverlay.saveWorkspace}
            editorPanelRef={colorCatalogEditorPanelRef}
          />
        ) : null}
        {memberEditorOverlay.open ? (
          <MemberCatalogEditorOverlay
            mode={memberEditorOverlay.mode}
            catalogs={memberEditorOverlay.catalogs}
            editingCatalogId={memberEditorOverlay.editingCatalogId}
            editingItems={memberEditorOverlay.editingItems}
            itemsRevision={memberEditorOverlay.itemsRevision}
            appliedCatalogId={memberEditorOverlay.appliedCatalogId}
            workspaceFileLabel={memberEditorOverlay.workspaceFileLabel}
            workspaceAppliedNote={memberEditorOverlay.workspaceAppliedNote}
            busy={memberEditorOverlay.busy}
            message={memberEditorOverlay.message}
            setMessage={memberEditorOverlay.setMessage}
            onDirtyChange={memberEditorOverlay.setDirty}
            discardPrompt={memberEditorOverlay.discardPrompt}
            copyConfirmOpen={memberEditorOverlay.copyConfirmOpen}
            removeConfirmOpen={memberEditorOverlay.removeConfirmOpen}
            dirty={memberEditorOverlay.dirty}
            onConfirmDiscard={() => void memberEditorOverlay.confirmDiscard()}
            onCancelDiscard={memberEditorOverlay.cancelDiscard}
            onConfirmCopy={memberEditorOverlay.confirmCopy}
            onCancelCopy={memberEditorOverlay.cancelCopy}
            onRequestRemoveCatalog={memberEditorOverlay.requestRemoveCatalog}
            onConfirmRemoveCatalog={() =>
              void memberEditorOverlay.confirmRemoveCatalog()
            }
            onCancelRemoveCatalog={memberEditorOverlay.cancelRemoveCatalog}
            onSelectCatalog={memberEditorOverlay.selectCatalog}
            onRequestClose={memberEditorOverlay.requestClose}
            onRequestNewList={memberEditorOverlay.requestNewList}
            onRequestCopyList={memberEditorOverlay.requestCopyList}
            onSaveApp={memberEditorOverlay.save}
            onSaveWorkspace={memberEditorOverlay.saveWorkspace}
            editorPanelRef={memberCatalogEditorPanelRef}
          />
        ) : null}
      </div>
      <p className="filter-panel-sr-only" role="status" aria-live="polite">
        {diffLiveStatus ?? ""}
      </p>
      <StatusBar
        fileName={scheduleFile.displayFileName}
        saveStatus={scheduleFile.saveStatusLabel}
        saveStatusClickable={scheduleFile.isDirty}
        onSaveStatusClick={showScheduleDiff}
        membersCatalogLabel={membersCatalogLabel}
        membersCatalogError={membersCatalogError}
        statusesCatalogError={
          workspaceBinding ? null : statusCatalogState.error
        }
        fieldExtensionsCatalogError={
          workspaceBinding ? null : fieldExtensionsCatalogError
        }
        calendarError={calendarDisplayError}
        colorsCatalogError={colorsCatalogError}
        tier={tier}
        visibleTaskCount={visibleTaskCount}
        totalTaskCount={totalTaskCount}
        showDeferredReload={scheduleFile.showDeferredReload}
        onDeferredReload={scheduleFile.requestDeferredConfirm}
        onOpenSettingsMembers={() => {
          setSettingsSection("members");
          setSettingsOpen(true);
        }}
        onOpenSettingsCalendar={() => {
          setSettingsSection("calendar");
          setSettingsOpen(true);
        }}
        onOpenShortcuts={openShortcuts}
        saveHint={statusBarSaveHint}
      />
      {showFirstRunHintCard ? (
        <FirstRunHintCard
          commandKey={commandKey}
          showingSample={showingBuiltInSample}
          checklist={firstRunChecklist}
          showPrepareLlmSteps={prepareLlmStepsVisible}
          hasOpenedScheduleFile={scheduleFile.filePath != null}
          openExistingJsonDisabled={
            scheduleFile.fileBusy || !scheduleFile.startupSettled
          }
          onDismiss={dismissFirstRunHintCard}
          onPrepareWithLlm={openFirstRunJsonSkills}
          onOpenExistingJson={onFirstRunOpenFile}
          onOpenGuide={onFirstRunOpenGuide}
          onOpenMcpSettings={onFirstRunOpenMcpSettings}
        />
      ) : null}
      {showCornerNotice && updateCornerMessage ? (
        updateCornerMode === "offer" || updateCornerMode === "installing" ? (
          <UpdateOfferNotice
            message={updateCornerMessage}
            mode={updateCornerMode}
            onLater={onUpdateLater}
            onInstall={() => void onUpdateInstall()}
            onHeightChange={setUpdateOfferHeight}
            liveAnnouncementKey={offerLiveAnnouncementKey}
            shouldAnnounceOffer={registerOfferAnnouncement}
            onOfferAnnounced={markOfferAnnounced}
          />
        ) : (
          <p
            className="app-update-offer app-update-offer--status"
            role="status"
            aria-live="polite"
          >
            {updateCornerMessage}
          </p>
        )
      ) : null}
      <AppToast
        message={toastMessage}
        style={
          ephemeralToastBottom ? { bottom: ephemeralToastBottom } : undefined
        }
      />
      <AppToast
        message={peerNoticeMessage}
        onClick={() => void scheduleFile.peerNotice.focusPeerTarget()}
        style={peerNoticeMessage ? { bottom: peerToastBottom } : undefined}
      />
      {contextMenu ? (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      ) : null}
      {schedule.editingNoteTask ? (
        <TaskNoteDialog
          key={`note-${schedule.editingNoteTask.id}:${schedule.diskEpoch}`}
          task={schedule.editingNoteTask}
          onClose={schedule.closeTaskNoteDialog}
          onSave={(note) => {
            const task = schedule.editingNoteTask;
            if (task) schedule.saveTaskNote(task.id, note);
          }}
        />
      ) : null}
      {schedule.duplicatingTask ? (
        <TaskEditDialog
          statuses={displayStatuses}
          colors={displayColors}
          colorScheme={resolvedColorScheme}
          key={`duplicate-${schedule.duplicatingTask.id}:${schedule.diskEpoch}`}
          mode="duplicate"
          task={schedule.duplicatingTask}
          members={displayMembers ?? []}
          memberCatalog={displayMemberMap}
          tasks={taskRefs}
          milestones={schedule.milestones}
          successorIds={[]}
          excludeTaskId={null}
          onClose={schedule.closeDuplicateDialog}
          onSave={(patch) => {
            const result = schedule.duplicateTask(patch);
            if (!result.ok) return result.error;
            setFocusTaskId(result.id);
            return null;
          }}
        />
      ) : null}
      {schedule.editingMilestone ? (
        <MilestoneEditDialog
          key={`${schedule.editingMilestone.id}:${schedule.diskEpoch}`}
          milestone={schedule.editingMilestone}
          milestoneGroups={schedule.milestoneGroups}
          onClose={schedule.closeMilestoneEdit}
          onSave={schedule.saveMilestoneEdit}
        />
      ) : null}
      {schedule.editingHierarchyTarget ? (
        <HierarchyNameDialog
          key={`${schedule.editingHierarchyTarget.title}:${schedule.editingHierarchyTarget.name}:${schedule.diskEpoch}`}
          title={schedule.editingHierarchyTarget.title}
          initialName={schedule.editingHierarchyTarget.name}
          onClose={schedule.closeHierarchyEdit}
          onSave={schedule.saveHierarchyName}
        />
      ) : null}
      {schedule.addingHierarchyTarget ? (
        <HierarchyNameDialog
          key={`add:${schedule.addingHierarchyTarget.title}:${schedule.diskEpoch}`}
          title={schedule.addingHierarchyTarget.title}
          initialName={schedule.addingHierarchyTarget.initialName}
          primaryLabel="追加"
          onClose={schedule.closeAddingHierarchy}
          onSave={schedule.saveHierarchyAdd}
        />
      ) : null}
      {schedule.outlineHeadingAddOpen &&
      (schedule.hierarchyLayout.useLegacyCategoryRows ||
        (schedule.outline != null && schedule.levels != null)) ? (
        <OutlineHeadingAddDialog
          key={`outline-heading:${schedule.diskEpoch}`}
          levels={
            schedule.hierarchyLayout.useLegacyCategoryRows
              ? LEGACY_THREE_LEVEL_DEFS
              : schedule.levels!
          }
          outline={schedule.outline}
          categoryParentOptions={
            schedule.hierarchyLayout.useLegacyCategoryRows
              ? legacyCategoryParentSelectOptions(schedule.categories)
              : undefined
          }
          levelCount={
            schedule.hierarchyLayout.useLegacyCategoryRows
              ? LEGACY_THREE_LEVEL_COUNT
              : schedule.levels!.length
          }
          onClose={schedule.closeAddingHierarchy}
          onSave={schedule.saveOutlineHeadingAdd}
        />
      ) : null}
      {schedule.deletingHierarchyTarget ? (
        <DeleteHierarchyDialog
          label={schedule.deletingHierarchyTarget.label}
          name={schedule.deletingHierarchyTarget.name}
          onClose={schedule.closeDeleteHierarchy}
          onConfirm={schedule.confirmDeleteHierarchy}
        />
      ) : null}
      {addMilestoneOpen ? (
        <MilestoneAddDialog
          initialDate={addMilestoneInitialDate ?? schedule.today}
          initialGroupId={addMilestoneInitialGroupId}
          milestoneGroups={schedule.milestoneGroups}
          onClose={() => {
            setAddMilestoneOpen(false);
            setAddMilestoneInitialDate(null);
            setAddMilestoneInitialGroupId(null);
          }}
          onSave={(input) => {
            const message = schedule.addMilestone(input);
            if (message == null) {
              setAddMilestoneOpen(false);
              setAddMilestoneInitialDate(null);
              setAddMilestoneInitialGroupId(null);
            }
            return message;
          }}
        />
      ) : null}
      {addOpen ? (
        <TaskAddDialog
          categories={schedule.categories}
          parentBranches={
            schedule.taskParentBranches.length > 0
              ? schedule.taskParentBranches
              : undefined
          }
          initialParentBranchId={schedule.taskParentBranches[0]?.id ?? null}
          initialCategory={
            (schedule.selectedTaskId
              ? findTaskPlace(schedule.categories, schedule.selectedTaskId)
              : null
            )?.category ??
            schedule.categories[0]?.name ??
            ""
          }
          initialGroup={
            (schedule.selectedTaskId
              ? findTaskPlace(schedule.categories, schedule.selectedTaskId)
              : null
            )?.group ??
            schedule.categories[0]?.groups[0]?.name ??
            ""
          }
          initialStart={
            findTaskInDocument(
              schedule.categories,
              schedule.outline,
              schedule.selectedTaskId,
            )?.start ?? schedule.today
          }
          initialEnd={
            findTaskInDocument(
              schedule.categories,
              schedule.outline,
              schedule.selectedTaskId,
            )?.end ?? schedule.today
          }
          onClose={() => setAddOpen(false)}
          onSave={(input) => {
            const id = schedule.addTask({
              ...input,
              parentBranchId: input.parentBranchId,
            });
            setAddOpen(false);
            if (id != null) setFocusTaskId(id);
          }}
        />
      ) : null}
      {deleteMilestoneId != null ? (
        <DeleteMilestoneDialog
          milestoneName={
            schedule.milestones.find((item) => item.id === deleteMilestoneId)
              ?.name ?? "このマイルストン"
          }
          hasLinkedTasks={milestoneLinkedByAnyTask(
            schedule.categories,
            deleteMilestoneId,
          )}
          onClose={() => setDeleteMilestoneId(null)}
          onConfirm={() => {
            schedule.deleteMilestone(deleteMilestoneId);
            setDeleteMilestoneId(null);
          }}
        />
      ) : null}
      {chartConnectionOtherId != null &&
      linkSourceId != null &&
      findTaskInDocument(
        schedule.categories,
        schedule.outline,
        linkSourceId,
      ) != null ? (
        <AddConnectionDialog
          key={`${linkSourceId}:${chartConnectionOtherId}`}
          anchorTaskId={linkSourceId}
          anchorTaskName={
            findTaskInDocument(
              schedule.categories,
              schedule.outline,
              linkSourceId,
            )!.name
          }
          initialOtherTaskId={chartConnectionOtherId}
          candidates={connectionAddCandidatesForAnchor(
            taskRefs,
            linkSourceId,
            schedule.connections,
          )}
          tasks={taskRefs}
          onConfirm={(otherTaskId, label) => {
            const error = addTaskConnection(linkSourceId, otherTaskId, label);
            if (error) return error;
            clearLinkMode();
            return null;
          }}
          onClose={clearLinkMode}
        />
      ) : null}
      {deleteOpen && schedule.selectedTaskIds.length > 0 ? (
        <DeleteTaskDialog
          taskName={
            schedule.selectedTaskIds.length === 1
              ? (findTaskInDocument(
                  schedule.categories,
                  schedule.outline,
                  schedule.selectedTaskIds[0]!,
                )?.name ?? "このタスク")
              : undefined
          }
          bulkCount={
            schedule.selectedTaskIds.length > 1
              ? schedule.selectedTaskIds.length
              : undefined
          }
          hasDependencies={schedule.selectedTaskIds.some(
            (id) => dependencyCountFromTasks(documentTasks, id) > 0,
          )}
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => {
            if (schedule.selectedTaskIds.length === 1) {
              schedule.deleteTask(schedule.selectedTaskIds[0]!);
            } else {
              schedule.deleteTasks(schedule.selectedTaskIds);
            }
            setDeleteOpen(false);
          }}
        />
      ) : null}
      {settingsOpen ? (
        <SettingsDialog
          open={settingsOpen}
          statusCatalog={{
            settings: statusCatalogState.settings,
            selectedCatalogLabel: statusCatalogState.selectedCatalogLabel,
            onImport: handleStatusCatalogImport,
            onSelectCatalog: statusCatalogState.selectCatalog,
            onDeleteCatalog: handleStatusCatalogDelete,
            onOpenEditor: () => {
              setSettingsOpen(false);
              statusEditorOverlay.openEditor();
            },
          }}
          colorCatalog={{
            settings: colorCatalogState.settings,
            selectedCatalogLabel: colorCatalogState.selectedCatalogLabel,
            onImport: handleColorCatalogImport,
            onSelectCatalog: colorCatalogState.selectCatalog,
            onDeleteCatalog: handleColorCatalogDelete,
            onOpenEditor: () => {
              setSettingsOpen(false);
              colorEditorOverlay.openEditor();
            },
          }}
          memberCatalog={{
            settings: memberCatalogState.settings,
            selectedCatalogLabel: memberCatalogState.selectedCatalogLabel,
            onImport: handleMemberCatalogImport,
            onSelectCatalog: memberCatalogState.selectCatalog,
            onDeleteCatalog: handleMemberCatalogDelete,
            onOpenEditor: () => {
              setSettingsOpen(false);
              memberEditorOverlay.openEditor();
            },
          }}
          displayScalePreference={displayScalePreference}
          onDisplayScaleChange={handleDisplayScaleChange}
          colorSchemePreference={colorSchemePreference}
          onColorSchemeChange={handleColorSchemeChange}
          rowDensity={rowDensity}
          onRowDensityChange={setRowDensity}
          bubbleBorderWidth={bubbleBorderWidth}
          onBubbleBorderWidthChange={setBubbleBorderWidth}
          showLightningLine={showLightningLine}
          onShowLightningLineChange={setShowLightningLine}
          sidebarColumns={sidebarColumns}
          onSidebarColumnsChange={setSidebarColumns}
          initialSection={settingsSection}
          onClose={handleSettingsClose}
          calendarCatalog={{
            settings: appCalendarState.settings,
            selectedCatalogLabel: appCalendarState.selectedCatalogLabel,
            loadError: appCalendarState.error,
            onImport: appCalendarState.importCatalog,
            onSelectCatalog: appCalendarState.selectCatalog,
            onDeleteCatalog: appCalendarState.removeCatalog,
            onCreateBlank: (catalogId, contents) =>
              appCalendarState.saveCatalog(catalogId, contents, false),
            onCopySelected: (catalogId, contents) =>
              appCalendarState.saveCatalog(catalogId, contents, false),
            readSelectedBody: async () => {
              const id = appCalendarState.settings.selectedCatalogId;
              if (!id) return null;
              return invoke<string | null>("read_calendar_catalog", {
                catalogId: id,
              });
            },
          }}
          workspaceBinding={workspaceBinding}
          workspaceStatusEditor={
            workspaceStatusEditTarget
              ? {
                  onOpenEditor: () => {
                    setSettingsOpen(false);
                    statusEditorOverlay.openEditor();
                  },
                }
              : undefined
          }
          workspaceColorEditor={
            workspaceColorEditTarget
              ? {
                  onOpenEditor: () => {
                    setSettingsOpen(false);
                    colorEditorOverlay.openEditor();
                  },
                }
              : undefined
          }
          workspaceMemberEditor={
            workspaceMemberEditTarget
              ? {
                  onOpenEditor: () => {
                    setSettingsOpen(false);
                    memberEditorOverlay.openEditor();
                  },
                }
              : undefined
          }
          onCreateWorkspaceColorsCatalog={
            workspaceBinding &&
            workspaceBinding.document.colors == null &&
            !workspaceColorsError(workspaceBinding.colors)
              ? () => handleCreateWorkspaceColorsCatalog()
              : undefined
          }
          autoUpdateEnabled={autoUpdateEnabled}
          onAutoUpdateChange={(enabled) => {
            writeAutoUpdateEnabled(enabled);
            setAutoUpdateEnabled(enabled);
          }}
          onCheckForUpdates={() => handleCheckForUpdates(true)}
          updateUiPhase={updateUiState.phase}
          updateUiMessage={updateUiState.message ?? null}
          onUpdateLater={onUpdateLater}
          onUpdateInstall={() => void onUpdateInstall()}
          updateOfferLiveAnnouncementKey={offerLiveAnnouncementKey}
          registerOfferAnnouncement={registerOfferAnnouncement}
          markOfferAnnounced={markOfferAnnounced}
          onSaveBetaInstaller={() => void handleSaveBetaInstaller()}
          betaInstallerStatusLine={betaInstallerStatusLine}
          storeDistribution={storeDistribution}
          fieldExtensionSettings={fieldExtensionCatalogState.settings}
          fieldExtensionSelectedLabels={fieldExtensionCatalogState.selectedLabels}
          fieldExtensionsError={fieldExtensionsCatalogError}
          onImportFieldExtension={async (contents, overwrite) => {
            const doc = parseFieldExtensionCatalogText(contents);
            const current =
              fieldExtensionCatalogState.settings.selectedCatalogIds;
            const nextSelected = current.includes(doc.id)
              ? current
              : [...current, doc.id];
            const documents = await readFieldExtensionDocumentsForIds(
              nextSelected.filter((id) => id !== doc.id),
            );
            documents.push(doc);
            const collision = firstFieldKeyCollision(documents);
            if (collision != null) {
              throw new Error(formatFieldKeyCollisionMessage(collision));
            }
            await fieldExtensionCatalogState.importCatalog(contents, overwrite);
          }}
          onToggleFieldExtension={async (catalogId, selected) => {
            const current = fieldExtensionCatalogState.settings.selectedCatalogIds;
            const next = selected
              ? [...current, catalogId]
              : current.filter((id) => id !== catalogId);
            if (selected) {
              const documents = await readFieldExtensionDocumentsForIds(next);
              const collision = firstFieldKeyCollision(documents);
              if (collision != null) {
                throw new Error(formatFieldKeyCollisionMessage(collision));
              }
            }
            await fieldExtensionCatalogState.setSelectedCatalogIds(next);
          }}
          onDeleteFieldExtension={fieldExtensionCatalogState.removeCatalog}
          workspaceEditableFieldExtensionError={
            workspaceEditableFieldExtensionErrorMessage
          }
          onCreateWorkspaceEditableFieldExtension={
            workspaceBinding &&
            workspaceBinding.editableFieldExtension.kind === "unset"
              ? () => handleCreateWorkspaceEditableFieldExtension()
              : undefined
          }
          onDeleteWorkspaceEditableFieldExtension={
            workspaceBinding &&
            workspaceBinding.editableFieldExtension.kind === "loaded"
              ? () => handleDeleteWorkspaceEditableFieldExtension()
              : undefined
          }
          onClearWorkspaceEditableFieldExtension={
            workspaceBinding &&
            workspaceBinding.document.editableFieldExtension != null &&
            workspaceBinding.editableFieldExtension.kind === "error"
              ? () => handleClearWorkspaceEditableFieldExtension()
              : undefined
          }
          workspaceFieldExtensionEditor={
            workspaceFieldExtensionEditTarget
              ? {
                  onOpenEditor: () => {
                    setSettingsOpen(false);
                    void fieldExtensionEditorOverlay.openEditor();
                  },
                }
              : undefined
          }
          fieldExtensionEditor={
            !workspaceBinding
              ? {
                  onOpenEditor: () => {
                    setSettingsOpen(false);
                    void fieldExtensionEditorOverlay.openEditor();
                  },
                }
              : undefined
          }
          onMcpConfigCopied={() => markFirstRunStep("mcp")}
          onJsonSkillsInstalled={() => {
            revealPrepareLlmSteps();
            markFirstRunStep("prepareSchedule");
          }}
        />
      ) : null}
      <HierarchyLevelsDialog
        open={hierarchyLevelsOpen}
        initialLevels={schedule.levelDefsForEditor()}
        hadDocumentLevels={hierarchyHadDocumentLevels}
        snapshot={schedule.getDocumentSnapshot()}
        onClose={() => {
          setHierarchyLevelsOpen(false);
          hierarchyButtonRef.current?.focus();
        }}
        onCommit={(levels) => {
          schedule.commitLevelDefinitions(levels, hierarchyHadDocumentLevels);
        }}
      />
      <GuideDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onOpenShortcuts={openShortcuts}
      />
      <ShortcutsDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      <CommandPalette
        open={commandPaletteOpen}
        context={commandPaletteContext}
        onClose={() => setCommandPaletteOpen(false)}
        onRun={runCommandPalette}
      />
      <JsonDialog
        json={jsonOpen ? getCanonicalJson() : ""}
        open={jsonOpen}
        onClose={() => setJsonOpen(false)}
      />
      {scheduleFile.discardPromptOpen ? (
        <DiscardChangesDialog
          onConfirm={scheduleFile.confirmDiscardAndOpen}
          onCancel={scheduleFile.cancelDiscard}
        />
      ) : null}
      {scheduleFile.closePromptOpen ? (
        <DiscardChangesDialog
          title="未保存の変更があります"
          message={
            scheduleFile.closePromptForUpdate
              ? "サンプルの変更は保存されていません。更新を入れると失われます。入れ直しますか？"
              : "サンプルの変更は保存されていません。閉じると失われます。ウィンドウを閉じますか？"
          }
          confirmLabel={
            scheduleFile.closePromptForUpdate ? "入れ直す" : "閉じる"
          }
          onConfirm={scheduleFile.confirmDiscardAndClose}
          onCancel={scheduleFile.cancelClose}
        />
      ) : null}
      {scheduleFile.recoveryConflictOpen &&
      scheduleFile.recoveryConflictLabel ? (
        <RecoveryConflictDialog
          fileLabel={scheduleFile.recoveryConflictLabel}
          missing={scheduleFile.recoveryConflictMissing}
          onOpenDisk={scheduleFile.confirmRecoveryOpenDisk}
          onRestoreEdits={scheduleFile.confirmRecoveryRestoreEdits}
        />
      ) : null}
      {scheduleFile.missingScheduleLabel ? (
        <MissingScheduleFileDialog
          fileLabel={scheduleFile.missingScheduleLabel}
          onClose={scheduleFile.dismissMissingSchedule}
        />
      ) : null}
      {scheduleFile.recoveryInvalidOpen &&
      scheduleFile.recoveryInvalidMessage ? (
        <RecoveryInvalidDialog
          message={scheduleFile.recoveryInvalidMessage}
          onClose={scheduleFile.dismissRecoveryInvalid}
          onDiscard={scheduleFile.discardRecoveryDraft}
        />
      ) : null}
      {scheduleFile.externalChangeOpen ? (
        <ExternalChangeDialog
          onOverwrite={scheduleFile.confirmExternalOverwrite}
          onSaveAs={scheduleFile.confirmExternalSaveAs}
          onCancel={scheduleFile.cancelExternalChange}
        />
      ) : null}
      {scheduleFile.externalReloadOpen && scheduleFile.externalReloadAssessment ? (
        <ExternalReloadDialog
          assessment={scheduleFile.externalReloadAssessment}
          review={scheduleFile.externalReloadReview}
          conflictReview={scheduleFile.externalReloadConflictReview}
          hasOpenEditDialog={
            titleEditing ||
            detailPanelEditing ||
            connectionAddDialogOpen ||
            chartConnectionOtherId != null ||
            hierarchyLevelsOpen ||
            fieldExtensionEditorOverlay.open ||
            statusEditorOverlay.open ||
            colorEditorOverlay.open ||
            memberEditorOverlay.open ||
            schedule.editingNoteTask != null ||
            schedule.editingMilestone != null ||
            schedule.editingHierarchyTarget != null ||
            schedule.addingHierarchyTarget != null ||
            schedule.outlineHeadingAddOpen ||
            schedule.deletingHierarchyTarget != null
          }
          diskUpdatedAgain={scheduleFile.diskUpdatedAgain}
          onReload={() => {
            setHierarchyLevelsOpen(false);
            setConnectionAddDialogOpen(false);
            fieldExtensionEditorOverlay.forceClose();
            colorEditorOverlay.forceClose();
            memberEditorOverlay.forceClose();
            scheduleFile.confirmExternalReload();
          }}
          onKeepLocal={scheduleFile.keepLocalEditsOnExternalReload}
          onApplyMerge={() => {
            setDetailPanelEditing(false);
            setConnectionAddDialogOpen(false);
            setHierarchyLevelsOpen(false);
            fieldExtensionEditorOverlay.forceClose();
            colorEditorOverlay.forceClose();
            memberEditorOverlay.forceClose();
            scheduleFile.confirmBaselineMerge();
          }}
        />
      ) : null}
      {scheduleFile.errorMessage ? (
        <ScheduleErrorDialog
          title={scheduleFile.errorDialogTitle}
          message={scheduleFile.errorMessage}
          onClose={scheduleFile.dismissError}
        />
      ) : null}
      {exportOpen ? (
        <ExportFormatDialog
          fieldDefs={editableFieldDefs}
          onCancel={() => setExportOpen(false)}
          onExport={(format, excelColumns, excelFieldColumns) => {
            setExportOpen(false);
            void runScheduleExport(format, excelColumns, excelFieldColumns);
          }}
        />
      ) : null}
      {exportError ? (
        <ScheduleErrorDialog
          title="書き出しに失敗しました"
          message={exportError}
          onClose={() => setExportError(null)}
        />
      ) : null}
      {diffError ? (
        <ScheduleErrorDialog
          message={diffError}
          onClose={() => setDiffError(null)}
        />
      ) : null}
    </div>
  );
}

export default App;
