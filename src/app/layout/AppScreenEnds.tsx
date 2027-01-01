import { isTauri } from "@tauri-apps/api/core";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { StatusItem } from "../../core/catalog/statusCatalog";
import type { WorkspaceWindowBinding } from "../../core/catalog/workspaceTypes";
import { findTaskInDocument } from "../../core/schedule/hierarchy";
import type { ScheduleFieldDef, ScheduleId } from "../../core/schedule/types";
import type { ChartLinkKind } from "../../features/dependency-line/model/chartLinkMode";
import type { DiffNavigationMark } from "../../features/diff/model/diffNavigation";
import { ActiveFilterBar } from "../../features/filter/components/ActiveFilterBar";
import type { FirstRunChecklistState } from "../../features/onboarding/model/firstRunGuidance";
import { FirstRunHintCard } from "../../features/onboarding/components/FirstRunHintCard";
import type { RecentFilesStore } from "../../features/schedule-file/model/recentFiles";
import type { ScheduleTitleCommitResult } from "../../features/task-edit/model/scheduleTitleEdit";
import type { ScheduleToolbarTitleHandle } from "../../features/task-edit/components/ScheduleToolbarTitle";
import type { GridTier } from "../../core/schedule/timeline";
import { AppToast } from "../../shared/ui/AppToast";
import type { useSchedule } from "../useSchedule";
import type { useScheduleFile } from "../useScheduleFile";
import { StatusBar } from "./StatusBar";
import { Toolbar } from "./Toolbar";
import { UpdateOfferNotice } from "./UpdateOfferNotice";

type SettingsSection =
  | "display"
  | "members"
  | "fieldExtensions"
  | "statuses"
  | "colors"
  | "calendar"
  | "updates"
  | "mcp"
  | "jsonSkills";

type AppScreenTopProps = {
  showScheduleBody: boolean;
  schedule: ReturnType<typeof useSchedule>;
  diffNavigationMark: DiffNavigationMark;
  displayStatuses: readonly StatusItem[];
  editableFieldDefs: readonly ScheduleFieldDef[];
  tier: GridTier;
  linkSourceId: ScheduleId | null;
  linkKind: ChartLinkKind | null;
  onLinkMainButton: () => void;
  applyChartLinkRequest: (kind: ChartLinkKind) => void;
  scrollToToday: () => void;
  setTierZoom: (tier: GridTier) => void;
  fitToWidth: () => void;
  undo: () => void;
  redo: () => void;
  openGuide: () => void;
  openShortcuts: () => void;
  flushTitleEdit: () => void;
  setJsonOpen: Dispatch<SetStateAction<boolean>>;
  showScheduleDiff: () => void;
  copyScheduleDiff: () => void;
  scheduleFile: ReturnType<typeof useScheduleFile>;
  recentFilesStore: RecentFilesStore;
  refreshRecentFiles: () => void;
  requestOpenFromRecentWithTitleFlush: (path: string) => void;
  handleClearRecentHistory: () => void;
  onCommitTitle: (raw: string) => ScheduleTitleCommitResult;
  setTitleEditing: Dispatch<SetStateAction<boolean>>;
  showTitleBlankNotice: () => void;
  titleEditHandleRef: RefObject<ScheduleToolbarTitleHandle | null>;
  titleEditRequestToken: number;
  hierarchyButtonRef: RefObject<HTMLButtonElement | null>;
  setHierarchyHadDocumentLevels: Dispatch<SetStateAction<boolean>>;
  setHierarchyLevelsOpen: Dispatch<SetStateAction<boolean>>;
  filterPanelOpen: boolean;
  setFilterPanelOpen: Dispatch<SetStateAction<boolean>>;
  setSettingsSection: Dispatch<SetStateAction<SettingsSection>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  storeDistribution: boolean;
  handleCheckForUpdates: (inSettings?: boolean) => void;
  workspaceBinding: WorkspaceWindowBinding | null;
  handleExportWorkspace: () => void;
  handleSaveWorkspace: () => void;
  setExportOpen: Dispatch<SetStateAction<boolean>>;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
  setAddMilestoneInitialDate: Dispatch<SetStateAction<string | null>>;
  setAddMilestoneInitialGroupId: Dispatch<SetStateAction<ScheduleId | null>>;
  setAddMilestoneOpen: Dispatch<SetStateAction<boolean>>;
  addTopLevelMenuLabel: string | null;
  setDeleteOpen: Dispatch<SetStateAction<boolean>>;
  recentFilesMenuEmptyHint: string | null;
  taskSearchRef: RefObject<HTMLInputElement | null>;
  filterAssigneeLabel: string | null;
};

type AppScreenBottomProps = {
  scheduleFile: ReturnType<typeof useScheduleFile>;
  showScheduleDiff: () => void;
  membersCatalogLabel: string | null;
  membersCatalogError: string | null;
  workspaceBinding: WorkspaceWindowBinding | null;
  statusCatalogState: { error: string | null };
  fieldExtensionsCatalogError: string | null;
  calendarDisplayError: string | null;
  colorsCatalogError: string | null;
  tier: GridTier;
  visibleTaskCount: number;
  totalTaskCount: number;
  setSettingsSection: Dispatch<SetStateAction<SettingsSection>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  openShortcuts: () => void;
  statusBarSaveHint: string | null;
  showFirstRunHintCard: boolean;
  commandKey: boolean;
  showingBuiltInSample: boolean;
  firstRunChecklist: FirstRunChecklistState;
  prepareLlmStepsVisible: boolean;
  dismissFirstRunHintCard: () => void;
  openFirstRunJsonSkills: () => void;
  onFirstRunOpenFile: () => void;
  onFirstRunOpenGuide: () => void;
  onFirstRunOpenMcpSettings: () => void;
  showCornerNotice: boolean;
  updateCornerMessage: string;
  updateCornerMode: "offer" | "installing" | "info";
  onUpdateLater: () => void;
  onUpdateInstall: () => Promise<void>;
  setUpdateOfferHeight: Dispatch<SetStateAction<number>>;
  offerLiveAnnouncementKey: string | undefined;
  registerOfferAnnouncement: (key: string) => boolean;
  markOfferAnnounced: (key: string) => void;
  toastMessage: string | null;
  ephemeralToastBottom: string | undefined;
  peerNoticeMessage: string | null;
  peerToastBottom: string;
};

export function AppScreenTop({
  showScheduleBody,
  schedule,
  diffNavigationMark,
  displayStatuses,
  editableFieldDefs,
  tier,
  linkSourceId,
  linkKind,
  onLinkMainButton,
  applyChartLinkRequest,
  scrollToToday,
  setTierZoom,
  fitToWidth,
  undo,
  redo,
  openGuide,
  openShortcuts,
  flushTitleEdit,
  setJsonOpen,
  showScheduleDiff,
  copyScheduleDiff,
  scheduleFile,
  recentFilesStore,
  refreshRecentFiles,
  requestOpenFromRecentWithTitleFlush,
  handleClearRecentHistory,
  onCommitTitle,
  setTitleEditing,
  showTitleBlankNotice,
  titleEditHandleRef,
  titleEditRequestToken,
  hierarchyButtonRef,
  setHierarchyHadDocumentLevels,
  setHierarchyLevelsOpen,
  filterPanelOpen,
  setFilterPanelOpen,
  setSettingsSection,
  setSettingsOpen,
  storeDistribution,
  handleCheckForUpdates,
  workspaceBinding,
  handleExportWorkspace,
  handleSaveWorkspace,
  setExportOpen,
  setAddOpen,
  setAddMilestoneInitialDate,
  setAddMilestoneInitialGroupId,
  setAddMilestoneOpen,
  addTopLevelMenuLabel,
  setDeleteOpen,
  recentFilesMenuEmptyHint,
  taskSearchRef,
  filterAssigneeLabel,
}: AppScreenTopProps) {
  return (
    <>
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
    </>
  );
}

export function AppScreenBottom({
  scheduleFile,
  showScheduleDiff,
  membersCatalogLabel,
  membersCatalogError,
  workspaceBinding,
  statusCatalogState,
  fieldExtensionsCatalogError,
  calendarDisplayError,
  colorsCatalogError,
  tier,
  visibleTaskCount,
  totalTaskCount,
  setSettingsSection,
  setSettingsOpen,
  openShortcuts,
  statusBarSaveHint,
  showFirstRunHintCard,
  commandKey,
  showingBuiltInSample,
  firstRunChecklist,
  prepareLlmStepsVisible,
  dismissFirstRunHintCard,
  openFirstRunJsonSkills,
  onFirstRunOpenFile,
  onFirstRunOpenGuide,
  onFirstRunOpenMcpSettings,
  showCornerNotice,
  updateCornerMessage,
  updateCornerMode,
  onUpdateLater,
  onUpdateInstall,
  setUpdateOfferHeight,
  offerLiveAnnouncementKey,
  registerOfferAnnouncement,
  markOfferAnnounced,
  toastMessage,
  ephemeralToastBottom,
  peerNoticeMessage,
  peerToastBottom,
}: AppScreenBottomProps) {
  return (
    <>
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
    </>
  );
}
