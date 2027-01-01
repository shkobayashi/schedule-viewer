import { invoke } from "@tauri-apps/api/core";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { ColorItem } from "../../core/catalog/colorCatalog";
import {
  firstFieldKeyCollision,
  formatFieldKeyCollisionMessage,
} from "../../core/catalog/fieldExtensionMerge";
import type { Member, MemberId } from "../../core/catalog/memberTypes";
import type { StatusItem } from "../../core/catalog/statusCatalog";
import type { WorkspaceWindowBinding } from "../../core/catalog/workspaceTypes";
import {
  findTaskInDocument,
  LEGACY_THREE_LEVEL_COUNT,
  LEGACY_THREE_LEVEL_DEFS,
  legacyCategoryParentSelectOptions,
} from "../../core/schedule/hierarchy";
import type { ScheduleFieldDef, ScheduleId, Task } from "../../core/schedule/types";
import type { TaskRef } from "../../core/schedule/taskRef";
import { writeAutoUpdateEnabled } from "../../features/app-update/model/autoUpdate";
import type { useAppUpdateFlow } from "../../features/app-update/hooks/useAppAutoUpdate";
import type { useAppCalendar } from "../../features/catalogs/hooks/useAppCalendar";
import type { useColorCatalog } from "../../features/catalogs/hooks/useColorCatalog";
import type { useColorCatalogEditorOverlay } from "../../features/catalogs/hooks/useColorCatalogEditorOverlay";
import type { useFieldExtensionCatalog } from "../../features/catalogs/hooks/useFieldExtensionCatalog";
import type { useFieldExtensionEditorOverlay } from "../../features/catalogs/hooks/useFieldExtensionEditorOverlay";
import type { useMemberCatalog } from "../../features/catalogs/hooks/useMemberCatalog";
import type { useMemberCatalogEditorOverlay } from "../../features/catalogs/hooks/useMemberCatalogEditorOverlay";
import type { useStatusCatalog } from "../../features/catalogs/hooks/useStatusCatalog";
import type { useStatusCatalogEditorOverlay } from "../../features/catalogs/hooks/useStatusCatalogEditorOverlay";
import { ColorCatalogEditorOverlay } from "../../features/catalogs/components/ColorCatalogEditorOverlay";
import type { ColorCatalogEditorPanelHandle } from "../../features/catalogs/components/ColorCatalogEditorPanel";
import {
  FieldExtensionEditorOverlay,
  type FieldExtensionEditorOverlayHandle,
} from "../../features/catalogs/components/FieldExtensionEditorOverlay";
import { MemberCatalogEditorOverlay } from "../../features/catalogs/components/MemberCatalogEditorOverlay";
import type { MemberCatalogEditorPanelHandle } from "../../features/catalogs/components/MemberCatalogEditorPanel";
import { StatusCatalogEditorOverlay } from "../../features/catalogs/components/StatusCatalogEditorOverlay";
import type { StatusCatalogEditorPanelHandle } from "../../features/catalogs/components/StatusCatalogEditorPanel";
import { readFieldExtensionDocumentsForIds } from "../../features/catalogs/io/fieldExtensionAppData";
import { parseFieldExtensionCatalogText } from "../../features/catalogs/model/fieldExtensionCatalogText";
import { CommandPalette } from "../../features/commands/components/CommandPalette";
import { ContextMenu } from "../../features/commands/components/ContextMenu";
import type {
  CommandPaletteContext,
  CommandPaletteRunTarget,
} from "../../features/commands/model/commandPalette";
import type {
  ContextMenuItem,
  ContextMenuState,
} from "../../features/commands/model/contextMenuTypes";
import { AddConnectionDialog } from "../../features/dependency-line/components/AddConnectionDialog";
import { connectionAddCandidatesForAnchor } from "../../features/dependency-line/model/connectionGraph";
import { dependencyCountFromTasks } from "../../features/dependency-line/model/dependencyGraph";
import { ExportFormatDialog } from "../../features/export/components/ExportFormatDialog";
import type {
  ExcelExportColumnsPreference,
  ExcelExportFieldColumnsPreference,
} from "../../features/export/model/excelExportColumns";
import type { ScheduleExportFormat } from "../../features/export/model/exportHtml";
import { DeleteHierarchyDialog } from "../../features/hierarchy-edit/components/DeleteHierarchyDialog";
import { HierarchyLevelsDialog } from "../../features/hierarchy-edit/components/HierarchyLevelsDialog";
import { HierarchyNameDialog } from "../../features/hierarchy-edit/components/HierarchyNameDialog";
import { OutlineHeadingAddDialog } from "../../features/hierarchy-edit/components/OutlineHeadingAddDialog";
import { DeleteMilestoneDialog } from "../../features/milestone/components/DeleteMilestoneDialog";
import { MilestoneAddDialog } from "../../features/milestone/components/MilestoneAddDialog";
import { MilestoneEditDialog } from "../../features/milestone/components/MilestoneEditDialog";
import { milestoneLinkedByAnyTask } from "../../features/milestone/model/milestones";
import { GuideDialog } from "../../features/onboarding/components/GuideDialog";
import { ShortcutsDialog } from "../../features/onboarding/components/ShortcutsDialog";
import type { FirstRunChecklistId } from "../../features/onboarding/model/firstRunGuidance";
import { DiscardChangesDialog } from "../../features/schedule-file/components/DiscardChangesDialog";
import { ExternalChangeDialog } from "../../features/schedule-file/components/ExternalChangeDialog";
import { ExternalReloadDialog } from "../../features/schedule-file/components/ExternalReloadDialog";
import { JsonDialog } from "../../features/schedule-file/components/JsonDialog";
import { MissingScheduleFileDialog } from "../../features/schedule-file/components/MissingScheduleFileDialog";
import { RecoveryConflictDialog } from "../../features/schedule-file/components/RecoveryConflictDialog";
import { RecoveryInvalidDialog } from "../../features/schedule-file/components/RecoveryInvalidDialog";
import { ScheduleErrorDialog } from "../../features/schedule-file/components/ScheduleErrorDialog";
import type {
  BubbleBorderWidth,
  RowDensity,
  SidebarColumnsPreference,
} from "../../features/settings/model/viewPreferences";
import type { ColorSchemePreference } from "../../features/settings/model/colorScheme";
import type { DisplayScalePreference } from "../../features/settings/model/uiScale";
import { DeleteTaskDialog } from "../../features/task-edit/components/DeleteTaskDialog";
import { TaskAddDialog } from "../../features/task-edit/components/TaskAddDialog";
import { TaskNoteDialog } from "../../features/task-edit/components/TaskNoteDialog";
import { findTaskPlace } from "../../features/task-edit/model/tasks";
import { workspaceColorsError } from "../../features/workspace/model/workspaceBindingDisplay";
import type { ResolvedColorScheme } from "../../shared/design/resolvedColorScheme";
import type { useSchedule } from "../useSchedule";
import type { useScheduleFile } from "../useScheduleFile";
import { SettingsDialog, type SettingsSection } from "./SettingsDialog";
import { TaskEditDialog } from "./TaskEditDialog";

type AppCatalogOverlaysProps = {
  fieldExtensionEditorPanelRef: RefObject<FieldExtensionEditorOverlayHandle | null>;
  fieldExtensionEditorOverlay: ReturnType<typeof useFieldExtensionEditorOverlay>;
  statusEditorOverlay: ReturnType<typeof useStatusCatalogEditorOverlay>;
  statusCatalogEditorPanelRef: RefObject<StatusCatalogEditorPanelHandle | null>;
  colorEditorOverlay: ReturnType<typeof useColorCatalogEditorOverlay>;
  colorCatalogEditorPanelRef: RefObject<ColorCatalogEditorPanelHandle | null>;
  memberEditorOverlay: ReturnType<typeof useMemberCatalogEditorOverlay>;
  memberCatalogEditorPanelRef: RefObject<MemberCatalogEditorPanelHandle | null>;
};

type AppDialogsProps = {
  contextMenu: ContextMenuState | null;
  contextMenuItems: ContextMenuItem[];
  closeContextMenu: () => void;
  schedule: ReturnType<typeof useSchedule>;
  scheduleFile: ReturnType<typeof useScheduleFile>;
  displayStatuses: readonly StatusItem[];
  displayColors: readonly ColorItem[] | null;
  resolvedColorScheme: ResolvedColorScheme;
  displayMembers: Member[] | null;
  displayMemberMap: Map<MemberId, Member> | null;
  taskRefs: TaskRef[];
  setFocusTaskId: Dispatch<SetStateAction<ScheduleId | null>>;
  addMilestoneOpen: boolean;
  addMilestoneInitialDate: string | null;
  addMilestoneInitialGroupId: ScheduleId | null;
  setAddMilestoneOpen: Dispatch<SetStateAction<boolean>>;
  setAddMilestoneInitialDate: Dispatch<SetStateAction<string | null>>;
  setAddMilestoneInitialGroupId: Dispatch<SetStateAction<ScheduleId | null>>;
  addOpen: boolean;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
  deleteMilestoneId: ScheduleId | null;
  setDeleteMilestoneId: Dispatch<SetStateAction<ScheduleId | null>>;
  chartConnectionOtherId: ScheduleId | null;
  linkSourceId: ScheduleId | null;
  addTaskConnection: (
    taskId: ScheduleId,
    otherTaskId: ScheduleId,
    label: string,
  ) => string | null;
  clearLinkMode: () => void;
  deleteOpen: boolean;
  setDeleteOpen: Dispatch<SetStateAction<boolean>>;
  documentTasks: Task[];
  settingsOpen: boolean;
  statusCatalogState: ReturnType<typeof useStatusCatalog>;
  colorCatalogState: ReturnType<typeof useColorCatalog>;
  memberCatalogState: ReturnType<typeof useMemberCatalog>;
  appCalendarState: ReturnType<typeof useAppCalendar>;
  fieldExtensionCatalogState: ReturnType<typeof useFieldExtensionCatalog>;
  handleStatusCatalogImport: (
    catalogId: string,
    contents: string,
    overwrite: boolean,
  ) => Promise<void>;
  handleStatusCatalogDelete: (catalogId: string) => Promise<void>;
  handleColorCatalogImport: (
    catalogId: string,
    contents: string,
    overwrite: boolean,
  ) => Promise<void>;
  handleColorCatalogDelete: (catalogId: string) => Promise<void>;
  handleMemberCatalogImport: (
    catalogId: string,
    contents: string,
    overwrite: boolean,
  ) => Promise<void>;
  handleMemberCatalogDelete: (catalogId: string) => Promise<void>;
  statusEditorOverlay: ReturnType<typeof useStatusCatalogEditorOverlay>;
  colorEditorOverlay: ReturnType<typeof useColorCatalogEditorOverlay>;
  memberEditorOverlay: ReturnType<typeof useMemberCatalogEditorOverlay>;
  fieldExtensionEditorOverlay: ReturnType<typeof useFieldExtensionEditorOverlay>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  displayScalePreference: DisplayScalePreference;
  handleDisplayScaleChange: (preference: DisplayScalePreference) => void;
  colorSchemePreference: ColorSchemePreference;
  handleColorSchemeChange: (preference: ColorSchemePreference) => void;
  rowDensity: RowDensity;
  setRowDensity: Dispatch<SetStateAction<RowDensity>>;
  bubbleBorderWidth: BubbleBorderWidth;
  setBubbleBorderWidth: Dispatch<SetStateAction<BubbleBorderWidth>>;
  showLightningLine: boolean;
  setShowLightningLine: Dispatch<SetStateAction<boolean>>;
  sidebarColumns: SidebarColumnsPreference;
  setSidebarColumns: Dispatch<SetStateAction<SidebarColumnsPreference>>;
  settingsSection: SettingsSection;
  handleSettingsClose: () => void;
  workspaceBinding: WorkspaceWindowBinding | null;
  workspaceStatusEditTarget: object | null;
  workspaceColorEditTarget: object | null;
  workspaceMemberEditTarget: object | null;
  workspaceFieldExtensionEditTarget: object | null;
  handleCreateWorkspaceColorsCatalog: () => Promise<void>;
  autoUpdateEnabled: boolean;
  setAutoUpdateEnabled: Dispatch<SetStateAction<boolean>>;
  handleCheckForUpdates: (inSettings?: boolean) => void;
  updateUiState: ReturnType<typeof useAppUpdateFlow>["uiState"];
  onUpdateLater: () => void;
  onUpdateInstall: () => Promise<void>;
  offerLiveAnnouncementKey: string | undefined;
  registerOfferAnnouncement: (key: string) => boolean;
  markOfferAnnounced: (key: string) => void;
  handleSaveBetaInstaller: () => Promise<void>;
  betaInstallerStatusLine: string | null;
  storeDistribution: boolean;
  fieldExtensionsCatalogError: string | null;
  workspaceEditableFieldExtensionErrorMessage: string | null;
  handleCreateWorkspaceEditableFieldExtension: () => Promise<void>;
  handleDeleteWorkspaceEditableFieldExtension: () => Promise<void>;
  handleClearWorkspaceEditableFieldExtension: () => Promise<void>;
  markFirstRunStep: (step: FirstRunChecklistId) => void;
  revealPrepareLlmSteps: () => void;
  hierarchyLevelsOpen: boolean;
  hierarchyHadDocumentLevels: boolean;
  hierarchyButtonRef: RefObject<HTMLButtonElement | null>;
  setHierarchyLevelsOpen: Dispatch<SetStateAction<boolean>>;
  guideOpen: boolean;
  setGuideOpen: Dispatch<SetStateAction<boolean>>;
  openShortcuts: () => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: Dispatch<SetStateAction<boolean>>;
  commandPaletteOpen: boolean;
  commandPaletteContext: CommandPaletteContext;
  setCommandPaletteOpen: Dispatch<SetStateAction<boolean>>;
  runCommandPalette: (target: CommandPaletteRunTarget) => void;
  jsonOpen: boolean;
  getCanonicalJson: () => string;
  setJsonOpen: Dispatch<SetStateAction<boolean>>;
  titleEditing: boolean;
  detailPanelEditing: boolean;
  connectionAddDialogOpen: boolean;
  setConnectionAddDialogOpen: Dispatch<SetStateAction<boolean>>;
  setDetailPanelEditing: Dispatch<SetStateAction<boolean>>;
  exportOpen: boolean;
  setExportOpen: Dispatch<SetStateAction<boolean>>;
  editableFieldDefs: readonly ScheduleFieldDef[];
  runScheduleExport: (
    format: ScheduleExportFormat,
    excelColumns?: ExcelExportColumnsPreference,
    excelFieldColumns?: ExcelExportFieldColumnsPreference,
  ) => Promise<void>;
  exportError: string | null;
  setExportError: Dispatch<SetStateAction<string | null>>;
  diffError: string | null;
  setDiffError: Dispatch<SetStateAction<string | null>>;
};

export function AppCatalogOverlays({
  fieldExtensionEditorPanelRef,
  fieldExtensionEditorOverlay,
  statusEditorOverlay,
  statusCatalogEditorPanelRef,
  colorEditorOverlay,
  colorCatalogEditorPanelRef,
  memberEditorOverlay,
  memberCatalogEditorPanelRef,
}: AppCatalogOverlaysProps) {
  return (
    <>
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
    </>
  );
}

export function AppDialogs({
  contextMenu,
  contextMenuItems,
  closeContextMenu,
  schedule,
  scheduleFile,
  displayStatuses,
  displayColors,
  resolvedColorScheme,
  displayMembers,
  displayMemberMap,
  taskRefs,
  setFocusTaskId,
  addMilestoneOpen,
  addMilestoneInitialDate,
  addMilestoneInitialGroupId,
  setAddMilestoneOpen,
  setAddMilestoneInitialDate,
  setAddMilestoneInitialGroupId,
  addOpen,
  setAddOpen,
  deleteMilestoneId,
  setDeleteMilestoneId,
  chartConnectionOtherId,
  linkSourceId,
  addTaskConnection,
  clearLinkMode,
  deleteOpen,
  setDeleteOpen,
  documentTasks,
  settingsOpen,
  statusCatalogState,
  colorCatalogState,
  memberCatalogState,
  appCalendarState,
  fieldExtensionCatalogState,
  handleStatusCatalogImport,
  handleStatusCatalogDelete,
  handleColorCatalogImport,
  handleColorCatalogDelete,
  handleMemberCatalogImport,
  handleMemberCatalogDelete,
  statusEditorOverlay,
  colorEditorOverlay,
  memberEditorOverlay,
  fieldExtensionEditorOverlay,
  setSettingsOpen,
  displayScalePreference,
  handleDisplayScaleChange,
  colorSchemePreference,
  handleColorSchemeChange,
  rowDensity,
  setRowDensity,
  bubbleBorderWidth,
  setBubbleBorderWidth,
  showLightningLine,
  setShowLightningLine,
  sidebarColumns,
  setSidebarColumns,
  settingsSection,
  handleSettingsClose,
  workspaceBinding,
  workspaceStatusEditTarget,
  workspaceColorEditTarget,
  workspaceMemberEditTarget,
  workspaceFieldExtensionEditTarget,
  handleCreateWorkspaceColorsCatalog,
  autoUpdateEnabled,
  setAutoUpdateEnabled,
  handleCheckForUpdates,
  updateUiState,
  onUpdateLater,
  onUpdateInstall,
  offerLiveAnnouncementKey,
  registerOfferAnnouncement,
  markOfferAnnounced,
  handleSaveBetaInstaller,
  betaInstallerStatusLine,
  storeDistribution,
  fieldExtensionsCatalogError,
  workspaceEditableFieldExtensionErrorMessage,
  handleCreateWorkspaceEditableFieldExtension,
  handleDeleteWorkspaceEditableFieldExtension,
  handleClearWorkspaceEditableFieldExtension,
  markFirstRunStep,
  revealPrepareLlmSteps,
  hierarchyLevelsOpen,
  hierarchyHadDocumentLevels,
  hierarchyButtonRef,
  setHierarchyLevelsOpen,
  guideOpen,
  setGuideOpen,
  openShortcuts,
  shortcutsOpen,
  setShortcutsOpen,
  commandPaletteOpen,
  commandPaletteContext,
  setCommandPaletteOpen,
  runCommandPalette,
  jsonOpen,
  getCanonicalJson,
  setJsonOpen,
  titleEditing,
  detailPanelEditing,
  connectionAddDialogOpen,
  setConnectionAddDialogOpen,
  setDetailPanelEditing,
  exportOpen,
  setExportOpen,
  editableFieldDefs,
  runScheduleExport,
  exportError,
  setExportError,
  diffError,
  setDiffError,
}: AppDialogsProps) {
  return (
    <>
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
    </>
  );
}
